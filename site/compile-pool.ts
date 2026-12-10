/** Shared `worker_threads` compilation pool sharing a pre-compiled `WebAssembly.Module` and stdlib VFS snapshot. */
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname } from 'node:path';
import { Worker } from 'node:worker_threads';
import {
  getCompilerRuntime,
  getCompilerWasmModule,
  getStdlibVfsFiles,
  materializeWasmRuntimeFile,
  type CompileWasmResult,
} from './compile.ts';
import {
  executeCompilePoolTask,
  type CompilePoolTask,
  type CompilePoolTaskResult,
  type CompileTaskInput,
  type CompileWorkerData,
  type GymTaskInput,
  type GymTaskResult,
  type SampleTaskInput,
  type SampleTaskResult,
} from './compile-worker.ts';

export type {
  CompilePoolTask,
  CompilePoolTaskResult,
  CompileTaskInput,
  GymTaskInput,
  GymTaskResult,
  SampleTaskInput,
  SampleTaskResult,
};

type TaskResultFor<T extends CompilePoolTask> =
  T extends CompileTaskInput ? CompileWasmResult :
  T extends SampleTaskInput ? SampleTaskResult :
  T extends GymTaskInput ? GymTaskResult :
  CompilePoolTaskResult;

type WorkerSlot = {
  worker: Worker;
  busy: boolean;
  inFlight: {
    id: number;
    resolve: (res: CompilePoolTaskResult) => void;
    reject: (err: Error) => void;
  } | null;
};

type QueuedJob = {
  task: CompilePoolTask;
  resolve: (res: CompilePoolTaskResult) => void;
  reject: (err: Error) => void;
};

let poolSlots: WorkerSlot[] = [];
let poolTargetSize = 0;
let poolInitPromise: Promise<void> | null = null;
let nextMessageId = 1;
let atomicWriteCounter = 0;
const pendingQueue: QueuedJob[] = [];

/** Resolves effective site worker count: `LITE_SITE_WORKERS` clamped to `1..4`, default `min(2, availableParallelism)`. */
export function resolveSiteWorkerCount(): number {
  const raw = process.env['LITE_SITE_WORKERS'];
  if (raw !== undefined && raw.trim() !== '') {
    const parsed = Number.parseInt(raw.trim(), 10);
    if (Number.isFinite(parsed)) {
      return Math.max(1, Math.min(4, parsed));
    }
  }
  const cpus = typeof availableParallelism === 'function' ? availableParallelism() : 2;
  return Math.max(1, Math.min(2, cpus));
}

/** Atomically writes a JSON payload on the main thread using a unique `.tmp` file + `renameSync`. */
export function atomicWriteJsonFile(targetPath: string, value: unknown): void {
  mkdirSync(dirname(targetPath), { recursive: true });
  atomicWriteCounter += 1;
  const tmpPath = `${targetPath}.${String(process.pid)}.${String(atomicWriteCounter)}.tmp`;
  writeFileSync(tmpPath, JSON.stringify(value));
  renameSync(tmpPath, targetPath);
}

function dispatchPending(): void {
  for (const slot of poolSlots) {
    if (slot.busy) continue;
    const next = pendingQueue.shift();
    if (!next) {
      slot.worker.unref();
      continue;
    }
    const id = nextMessageId++;
    slot.busy = true;
    slot.inFlight = { id, resolve: next.resolve, reject: next.reject };
    slot.worker.ref();
    slot.worker.postMessage({ id, task: next.task });
  }
}

function buildWorkerExecArgv(): string[] {
  const out: string[] = [];
  for (const arg of process.execArgv) {
    if (arg === '--experimental-strip-types' || arg === '--no-experimental-strip-types' || arg === '--experimental-transform-types') {
      out.push(arg);
    }
  }
  return out;
}

function spawnWorkerSlot(data: CompileWorkerData): WorkerSlot {
  const worker = new Worker(new URL('./compile-worker.ts', import.meta.url), {
    workerData: data,
    execArgv: buildWorkerExecArgv(),
  });
  worker.unref();
  const slot: WorkerSlot = { worker, busy: false, inFlight: null };

  worker.on('message', (msg: Readonly<{ id: number; ok: boolean; result?: CompilePoolTaskResult; error?: string }>) => {
    const cur = slot.inFlight;
    slot.inFlight = null;
    slot.busy = false;
    if (cur !== null) {
      if (msg.ok) cur.resolve(msg.result!);
      else cur.reject(new Error(msg.error ?? 'compile worker task failed'));
    }
    dispatchPending();
  });

  const handleFatal = (err: Error): void => {
    const cur = slot.inFlight;
    slot.inFlight = null;
    slot.busy = false;
    const idx = poolSlots.indexOf(slot);
    if (idx !== -1) poolSlots.splice(idx, 1);
    if (cur !== null) cur.reject(err);
    while (pendingQueue.length > 0 && poolSlots.length === 0) {
      const q = pendingQueue.shift()!;
      q.reject(err);
    }
  };

  worker.on('error', (err) => {
    handleFatal(err instanceof Error ? err : new Error(String(err)));
  });

  worker.on('exit', (code) => {
    if (slot.inFlight !== null) {
      handleFatal(new Error(`compile worker exited unexpectedly with code ${String(code)}`));
    } else {
      const idx = poolSlots.indexOf(slot);
      if (idx !== -1) poolSlots.splice(idx, 1);
    }
  });

  return slot;
}

async function ensurePool(workerCount: number): Promise<void> {
  if (poolSlots.length >= workerCount && poolTargetSize === workerCount) return;
  if (poolInitPromise !== null) {
    await poolInitPromise;
    if (poolSlots.length >= workerCount) return;
  }
  poolInitPromise = (async () => {
    const [compilerMod] = await Promise.all([getCompilerWasmModule()]);
    const stdlibVfs = getStdlibVfsFiles();
    const runtimeModulePath = materializeWasmRuntimeFile();
    const data: CompileWorkerData = { compilerMod, stdlibVfs, runtimeModulePath };
    while (poolSlots.length < workerCount) {
      poolSlots.push(spawnWorkerSlot(data));
    }
    poolTargetSize = workerCount;
  })();
  try {
    await poolInitPromise;
  } finally {
    poolInitPromise = null;
  }
}

/** Runs an ordered batch of compile/verify tasks across the shared worker pool, preserving exact input order. */
export async function runCompilePoolTasks<T extends CompilePoolTask>(
  tasks: readonly T[],
  opts?: Readonly<{
    onTaskDone?: (index: number, result: TaskResultFor<T>) => void;
  }>,
): Promise<TaskResultFor<T>[]> {
  if (tasks.length === 0) return [];

  const workerCount = resolveSiteWorkerCount();
  if (workerCount <= 1 || tasks.length === 1) {
    const [rt, mod] = await Promise.all([getCompilerRuntime(), getCompilerWasmModule()]);
    const stdlibVfs = getStdlibVfsFiles();
    const out = new Array<TaskResultFor<T>>(tasks.length);
    for (let i = 0; i < tasks.length; i += 1) {
      const res = (await executeCompilePoolTask(rt, mod, stdlibVfs, tasks[i]!)) as TaskResultFor<T>;
      out[i] = res;
      opts?.onTaskDone?.(i, res);
    }
    return out;
  }

  const effectiveWorkers = Math.min(workerCount, tasks.length);
  await ensurePool(effectiveWorkers);

  const results = new Array<TaskResultFor<T>>(tasks.length);
  await Promise.all(
    tasks.map(
      (task, index) =>
        new Promise<void>((resolveJob, rejectJob) => {
          pendingQueue.push({
            task,
            resolve: (res) => {
              const typed = res as TaskResultFor<T>;
              results[index] = typed;
              opts?.onTaskDone?.(index, typed);
              resolveJob();
            },
            reject: rejectJob,
          });
          dispatchPending();
        }),
    ),
  );
  return results;
}

/** Terminates all pooled compile worker threads cleanly. */
export async function closeCompilePool(): Promise<void> {
  const slots = poolSlots.splice(0, poolSlots.length);
  poolTargetSize = 0;
  await Promise.all(slots.map((slot) => slot.worker.terminate()));
}
