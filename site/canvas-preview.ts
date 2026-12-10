/** Renders initial Play Canvas or Surface frames from compiled Direct `.wasm` into inline preview SVGs. */
import { deflateSync } from 'node:zlib';
import { escapeHtml } from './highlight.ts';
import { runLiteWasm, type DirectWasmRunResult } from './compile.ts';

function decodeArgb(packed: bigint): Readonly<{ fill: string; alphaAttr: string }> {
  const value = Number(packed & 0xffffffffn);
  const a = (value >>> 24) & 255;
  const r = (value >>> 16) & 255;
  const g = (value >>> 8) & 255;
  const b = value & 255;
  const fill = `rgb(${String(r)},${String(g)},${String(b)})`;
  const alphaAttr = a < 255 ? ` fill-opacity="${(a / 255).toFixed(3)}"` : '';
  return { fill, alphaAttr };
}

function renderOpsSvg(width: number, height: number, ops: readonly bigint[], title: string): string {
  if (width <= 0 || height <= 0) return '';
  let rects: string[] = [];
  let i = 0;
  while (i < ops.length) {
    const op = Number(ops[i]);
    if (op === 1 && i + 1 < ops.length) {
      const { fill, alphaAttr } = decodeArgb(ops[i + 1]!);
      rects = [`<rect width="${String(width)}" height="${String(height)}" fill="${fill}"${alphaAttr}/>`];
      i += 2;
    } else if (op === 2 && i + 5 < ops.length) {
      const x = Number(ops[i + 1]!);
      const y = Number(ops[i + 2]!);
      const w = Number(ops[i + 3]!);
      const h = Number(ops[i + 4]!);
      const { fill, alphaAttr } = decodeArgb(ops[i + 5]!);
      rects.push(`<rect x="${String(x)}" y="${String(y)}" width="${String(w)}" height="${String(h)}" fill="${fill}"${alphaAttr}/>`);
      i += 6;
    } else {
      break;
    }
  }
  return `<svg class="play-preview-svg" viewBox="0 0 ${String(width)} ${String(height)}" shape-rendering="crispEdges" role="img" aria-label="Initial frame preview for ${escapeHtml(title)}">${rects.join('')}</svg>`;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i += 1) {
    crc = CRC_TABLE[(crc ^ out[i]!) & 255]! ^ (crc >>> 8);
  }
  dv.setUint32(8 + data.length, (crc ^ 0xffffffff) >>> 0, false);
  return out;
}

function encodeRgbaPngBase64(width: number, height: number, pixels: Uint8Array): string {
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, width, false);
  dv.setUint32(4, height, false);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const rowLen = 1 + width * 4;
  const raw = new Uint8Array(height * rowLen);
  for (let y = 0; y < height; y += 1) {
    raw[y * rowLen] = 0;
    const srcOff = y * width * 4;
    raw.set(pixels.subarray(srcOff, srcOff + width * 4), y * rowLen + 1);
  }
  const idat = new Uint8Array(deflateSync(raw));
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const c1 = pngChunk('IHDR', ihdr);
  const c2 = pngChunk('IDAT', idat);
  const c3 = pngChunk('IEND', new Uint8Array(0));
  const png = new Uint8Array(sig.length + c1.length + c2.length + c3.length);
  png.set(sig, 0);
  png.set(c1, sig.length);
  png.set(c2, sig.length + c1.length);
  png.set(c3, sig.length + c1.length + c2.length);
  return Buffer.from(png).toString('base64');
}

/** Renders an inline preview SVG from an already-created interactive Direct `.wasm` session. */
export function renderCanvasPreviewFromSession(session: DirectWasmRunResult, title: string): string | undefined {
  if (!session.ok) return undefined;

  if (session.play) {
    const initial = session.play.frame();
    if (Array.isArray(initial.ops) || Array.isArray(initial.pixels)) {
      const ops = (initial.ops ?? []).map((v) => BigInt(Math.trunc(Number(v))));
      const svg = renderOpsSvg(Number(initial.width), Number(initial.height), ops, title);
      if (svg) {
        session.play.stop();
        return `<div class="play-preview">${svg}</div>`;
      }
      if (Array.isArray(initial.pixels) && initial.pixels.length > 0 && initial.width > 0 && initial.height > 0) {
        const w = Number(initial.width), h = Number(initial.height);
        const rgba = new Uint8Array(w * h * 4);
        const count = Math.min(initial.pixels.length, w * h);
        for (let i = 0; i < count; i += 1) {
          const c = Number(initial.pixels[i]) >>> 0;
          const off = i * 4;
          rgba[off] = (c >>> 16) & 255;
          rgba[off + 1] = (c >>> 8) & 255;
          rgba[off + 2] = c & 255;
          rgba[off + 3] = (c >>> 24) & 255;
        }
        session.play.stop();
        const b64 = encodeRgbaPngBase64(w, h, rgba);
        return `<div class="play-preview"><svg class="play-preview-svg" viewBox="0 0 ${String(w)} ${String(h)}" role="img" aria-label="Initial frame preview for ${escapeHtml(title)}"><image href="data:image/png;base64,${b64}" width="${String(w)}" height="${String(h)}"/></svg></div>`;
      }
      session.play.stop();
      return undefined;
    }
    if (initial.playing) {
      session.play.update(0.016);
      const stepped = session.play.frame();
      if (stepped.playing) session.play.update(0.016);
    }
    const finalFrame = session.play.frame();
    session.play.stop();
    if (finalFrame.rgba && finalFrame.width > 0 && finalFrame.height > 0) {
      const b64 = encodeRgbaPngBase64(finalFrame.width, finalFrame.height, finalFrame.rgba);
      return `<div class="play-preview"><svg class="play-preview-svg" viewBox="0 0 ${String(finalFrame.width)} ${String(finalFrame.height)}" role="img" aria-label="Initial frame preview for ${escapeHtml(title)}"><image href="data:image/png;base64,${b64}" width="${String(finalFrame.width)}" height="${String(finalFrame.height)}"/></svg></div>`;
    }
  }

  if (session.staticFrame?.rgba && session.staticFrame.width > 0 && session.staticFrame.height > 0) {
    const sf = session.staticFrame;
    const b64 = encodeRgbaPngBase64(sf.width, sf.height, sf.rgba!);
    return `<div class="play-preview"><svg class="play-preview-svg" viewBox="0 0 ${String(sf.width)} ${String(sf.height)}" role="img" aria-label="Initial frame preview for ${escapeHtml(title)}"><image href="data:image/png;base64,${b64}" width="${String(sf.width)}" height="${String(sf.height)}"/></svg></div>`;
  }
  return undefined;
}

/** Executes the initial Play Canvas or Surface setup of a compiled Direct `.wasm` module and returns an inline preview SVG. */
export async function captureCanvasPreviewFromWasm(wasmBytes: Uint8Array, title: string): Promise<string | undefined> {
  const session = await runLiteWasm(wasmBytes, { entry: '_start', interactiveSurface: true });
  return renderCanvasPreviewFromSession(session, title);
}
