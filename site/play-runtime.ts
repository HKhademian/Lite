/** Explicit browser/Node runtime helpers and Play capability host for compiled Lite programs. */
import { stripLiteTs } from './strip-ts.ts';

export interface PlayCanvasCallbacks {
  readonly init?: (() => void) | null;
  readonly update?: ((dt: number) => unknown) | null;
  readonly keyDown?: ((key: string) => void) | null;
  readonly keyUp?: ((key: string) => void) | null;
  readonly pointerMove?: ((x: bigint, y: bigint) => void) | null;
  readonly pointerDown?: ((x: bigint, y: bigint, b: bigint) => void) | null;
  readonly pointerUp?: ((x: bigint, y: bigint, b: bigint) => void) | null;
}

export interface PlayCanvasSnapshot {
  readonly width: bigint | number;
  readonly height: bigint | number;
  readonly title: string;
  readonly playing: boolean;
  readonly drawCount: bigint;
}

export interface PlayCanvasContract {
  readonly snapshot: () => PlayCanvasSnapshot;
  readonly pixels: () => readonly (bigint | number)[];
  readonly takeOps: () => readonly (bigint | number)[];
  readonly callbacks?: PlayCanvasCallbacks | null;
}

export interface PlayCapabilities {
  readonly audioDrain?: (() => readonly (bigint | number)[]) | null;
  readonly canvas?: PlayCanvasContract | null;
}

/** Compiles emitted Lite TypeScript into a callable `main` runner with process and optional writer injection. */
export function createRunnableMain(
  tsSource: string,
): (proc: unknown, write?: (text: string) => void) => string | undefined {
  let js = stripLiteTs(tsSource);
  js = js.replace(/\nif\s*\(\s*\(?\s*import\.meta\b[\s\S]*$/, '');
  js = js.replace(/\bexport function main\b/, 'function main');
  return new Function('process', 'write', `${js}\nreturn main(write);`) as (
    proc: unknown,
    write?: (text: string) => void,
  ) => string | undefined;
}

/** Wraps a pre-stripped JS compiler bundle into a cached factory bound per `process` stub. */
export function createCompilerRunner(
  compilerJsSource: string,
): (proc: unknown) => (write?: (text: string) => void) => unknown {
  const runnable =
    compilerJsSource
      .replace(/\nif\s*\(\s*\(?\s*import\.meta\b[\s\S]*$/, '')
      .replace(/\bexport function main\b/, 'function main') + '\nreturn (w) => main(w);';
  return new Function('process', runnable) as (
    proc: unknown,
  ) => (write?: (text: string) => void) => unknown;
}

/** Installs the explicit `globalThis.__litePlayContract` receiver used by Play bridge programs. */
export function createPlayContractHost(): { cleanup(): void } {
  const g = globalThis as Record<string, unknown>;
  g.__litePlayContract = {
    register(rawCaps: unknown): void {
      const caps = (rawCaps ?? {}) as PlayCapabilities;
      g.__liteAudioDrain =
        typeof caps.audioDrain === 'function'
          ? () => Array.from(caps.audioDrain!(), Number)
          : null;

      const canvas = caps.canvas;
      if (canvas && !g.__litePlay && !g.__liteSurfaceActive) {
        let lastDrawCount: unknown = -1n;
        const cbs = canvas.callbacks ?? {};
        const normStatus = (v: unknown): number =>
          v === undefined ? 0 : typeof v === 'boolean' ? (v ? 0 : 1) : Number(v);
        const initFn = typeof cbs.init === 'function' ? cbs.init : null;
        const updateFn = typeof cbs.update === 'function' ? cbs.update : null;
        const keyDownFn = typeof cbs.keyDown === 'function' ? cbs.keyDown : null;
        const keyUpFn = typeof cbs.keyUp === 'function' ? cbs.keyUp : null;
        const pointerMoveFn = typeof cbs.pointerMove === 'function' ? cbs.pointerMove : null;
        const pointerDownFn = typeof cbs.pointerDown === 'function' ? cbs.pointerDown : null;
        const pointerUpFn = typeof cbs.pointerUp === 'function' ? cbs.pointerUp : null;

        const session = {
          hasUpdate: Boolean(updateFn),
          initialStatus: 0,
          init: initFn,
          update: updateFn ? (dt: number) => normStatus(updateFn(dt)) : null,
          keyDown: keyDownFn ? (k: string) => { keyDownFn(String(k)); } : null,
          keyUp: keyUpFn ? (k: string) => { keyUpFn(String(k)); } : null,
          pointerMove: pointerMoveFn
            ? (x: number, y: number) => { pointerMoveFn(BigInt(Math.trunc(x)), BigInt(Math.trunc(y))); }
            : null,
          pointerDown: pointerDownFn
            ? (x: number, y: number, b?: number) => {
                pointerDownFn(BigInt(Math.trunc(x)), BigInt(Math.trunc(y)), BigInt(Math.trunc(b ?? 0)));
              }
            : null,
          pointerUp: pointerUpFn
            ? (x: number, y: number, b?: number) => {
                pointerUpFn(BigInt(Math.trunc(x)), BigInt(Math.trunc(y)), BigInt(Math.trunc(b ?? 0)));
              }
            : null,
          frame() {
            const snap = canvas.snapshot();
            const pixelsChanged = snap.drawCount !== lastDrawCount;
            lastDrawCount = snap.drawCount;
            return {
              width: Number(snap.width),
              height: Number(snap.height),
              title: snap.title,
              playing: Boolean(snap.playing),
              pixels: pixelsChanged ? Array.from(canvas.pixels(), Number) : null,
              ops: Array.from(canvas.takeOps(), Number),
            };
          },
        };
        g.__litePlay = session;
        if (initFn && !g.__liteSurfaceActive) initFn();
        if (!g.__liteSurfaceActive && session.update && Boolean(canvas.snapshot().playing)) {
          session.initialStatus = session.update(0);
        }
      }
    },
  };
  return {
    cleanup(): void {
      if (g.__litePlayContract !== undefined) {
        g.__litePlayContract = null;
      }
    },
  };
}
