/** Worker thread entrypoint for parallel Lite compiler.wasm compilation and Direct `.wasm` verification. */
import { pathToFileURL } from 'node:url';
import { parentPort, workerData } from 'node:worker_threads';
import { renderCanvasPreviewFromSession } from './canvas-preview.ts';
import {
  compileLiteWithWasmLoaded,
  type CompilerRuntimeExports,
  type CompileWasmEmit,
  type CompileWasmResult,
  type VfsExtraModule,
} from './compile.ts';

export type CompileTaskInput = Readonly<{
  kind: 'compile';
  source: string;
  file?: string;
  emit: CompileWasmEmit;
  opt?: string;
  optFlags?: readonly string[];
  extraModules?: Readonly<Record<string, VfsExtraModule>>;
}>;

export type SampleTaskInput = Readonly<{
  kind: 'sample';
  source: string;
  file: string;
  title: string;
  stdin: string;
  args: readonly string[];
  extraModules?: Readonly<Record<string, VfsExtraModule>>;
}>;

export type SampleTaskResult = Readonly<{
  ok: boolean;
  stdout: string;
  previewSvg?: string;
  error?: string;
}>;

export type GymCaseInput = Readonly<{
  name: string;
  stdin: string;
  args: readonly string[];
  expectedStdout: string;
}>;

export type GymTaskInput = Readonly<{
  kind: 'gym';
  id: string;
  starterFile: string;
  solutionFile: string;
  starterSource: string;
  solutionSource: string;
  expectedStarterFailure: 'compile-error' | 'wrong-output';
  cases: readonly GymCaseInput[];
}>;

export type GymTaskResult = Readonly<{
  compiledSolution: boolean;
  failures: readonly string[];
}>;

export type CompilePoolTask = CompileTaskInput | SampleTaskInput | GymTaskInput;

export type CompilePoolTaskResult = CompileWasmResult | SampleTaskResult | GymTaskResult;

export type CompileWorkerData = Readonly<{
  compilerMod: WebAssembly.Module;
  stdlibVfs: Map<string, Uint8Array>;
  runtimeModulePath: string;
}>;

export async function executeCompilePoolTask(
  rt: CompilerRuntimeExports,
  mod: WebAssembly.Module,
  stdlibVfs: ReadonlyMap<string, Uint8Array>,
  task: CompilePoolTask,
): Promise<CompilePoolTaskResult> {
  if (task.kind === 'compile') {
    return compileLiteWithWasmLoaded(rt, mod, stdlibVfs, task);
  }

  if (task.kind === 'sample') {
    const compiledWasm = await compileLiteWithWasmLoaded(rt, mod, stdlibVfs, {
      source: task.source,
      file: task.file,
      emit: 'wasm',
      ...(task.extraModules !== undefined ? { extraModules: task.extraModules } : {}),
    });
    if (!compiledWasm.ok || !compiledWasm.bytes) {
      return {
        ok: false,
        stdout: '',
        error: `failed to compile ${task.file}:\n${compiledWasm.stderr}`,
      };
    }
    const run = await rt.createDirectWasmSession(compiledWasm.bytes, {
      entry: '_start',
      stdin: task.stdin,
      args: task.args,
      env: { LITE_CANVAS_HEADLESS: '1' },
    });
    if (!run.ok || run.exitCode !== 0) {
      return {
        ok: false,
        stdout: '',
        error: `failed to run ${task.file} (exit ${String(run.exitCode)}):\n${run.error || run.stderr}`,
      };
    }
    const previewSession = await rt.createDirectWasmSession(compiledWasm.bytes, {
      entry: '_start',
      interactiveSurface: true,
    });
    const previewSvg = renderCanvasPreviewFromSession(previewSession, task.title);
    return {
      ok: true,
      stdout: run.stdout,
      ...(previewSvg !== undefined ? { previewSvg } : {}),
    };
  }

  const failures: string[] = [];
  const solCompile = await compileLiteWithWasmLoaded(rt, mod, stdlibVfs, {
    source: task.solutionSource,
    file: task.solutionFile,
    emit: 'wasm',
  });
  if (!solCompile.ok || !solCompile.bytes) {
    failures.push(`${task.id} solution compile failed:\n${solCompile.stderr}`);
    return { compiledSolution: false, failures };
  }

  for (const tc of task.cases) {
    const res = await rt.createDirectWasmSession(solCompile.bytes, {
      entry: '_start',
      stdin: tc.stdin,
      args: tc.args,
    });
    if (!res.ok || res.exitCode !== 0 || res.stdout !== tc.expectedStdout) {
      failures.push(
        `${task.id} solution failed case "${tc.name}": exit=${String(res.exitCode)} expected=${JSON.stringify(tc.expectedStdout)} actual=${JSON.stringify(res.stdout)} stderr=${JSON.stringify(res.error || res.stderr)}`,
      );
    }
  }

  const starterCompile = await compileLiteWithWasmLoaded(rt, mod, stdlibVfs, {
    source: task.starterSource,
    file: task.starterFile,
    emit: 'wasm',
  });
  if (task.expectedStarterFailure === 'compile-error') {
    if (starterCompile.ok) {
      failures.push(`${task.id} starter was expected to fail compilation, but succeeded`);
    }
  } else if (!starterCompile.ok || !starterCompile.bytes) {
    failures.push(`${task.id} starter was expected to compile with wrong-output, but failed compilation:\n${starterCompile.stderr}`);
  } else {
    let anyFail = false;
    for (const tc of task.cases) {
      const res = await rt.createDirectWasmSession(starterCompile.bytes, {
        entry: '_start',
        stdin: tc.stdin,
        args: tc.args,
      });
      if (!res.ok || res.exitCode !== 0 || res.stdout !== tc.expectedStdout) {
        anyFail = true;
        break;
      }
    }
    if (!anyFail) {
      failures.push(`${task.id} starter passed all cases unexpectedly (expected wrong-output)`);
    }
  }

  return { compiledSolution: true, failures };
}

if (parentPort !== null && workerData !== null && typeof workerData === 'object' && 'compilerMod' in workerData) {
  const data = workerData as CompileWorkerData;
  const rtPromise = import(pathToFileURL(data.runtimeModulePath).href) as Promise<CompilerRuntimeExports>;
  parentPort.on('message', (msg: Readonly<{ id: number; task: CompilePoolTask }>) => {
    void (async () => {
      try {
        const rt = await rtPromise;
        const result = await executeCompilePoolTask(rt, data.compilerMod, data.stdlibVfs, msg.task);
        parentPort!.postMessage({ id: msg.id, ok: true, result });
      } catch (err) {
        parentPort!.postMessage({
          id: msg.id,
          ok: false,
          error: err instanceof Error ? (err.stack ?? err.message) : String(err),
        });
      }
    })();
  });
}
