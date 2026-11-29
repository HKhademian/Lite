/** Injects and strips synthetic Play keepalive calls so compiler DCE preserves host-invoked Play exports and callbacks. */

const KEEPALIVE_VAR = 'litePlayKeepalive99';
const KEEPALIVE_TS_VAR = `lite_${KEEPALIVE_VAR}`;
const KEEPALIVE_TS_FN = `liteFn_${KEEPALIVE_VAR}`;
const KEEPALIVE_C_VAR = `lite_${KEEPALIVE_VAR}`;
const KEEPALIVE_C_FN = `lt_fn__${KEEPALIVE_VAR}`;

const CALLBACK_CALLS: Readonly<Record<string, string>> = {
  onCanvasInit: '()',
  canvas_onInit: '()',
  onCanvasUpdate: '(0.0)',
  canvas_onUpdate: '(0.0)',
  onCanvasKeyDown: '("")',
  canvas_onKeyDown: '("")',
  onCanvasKeyUp: '("")',
  canvas_onKeyUp: '("")',
  onCanvasPointerMove: '(0, 0)',
  canvas_onPointerMove: '(0, 0)',
  onCanvasPointerDown: '(0, 0, 0)',
  canvas_onPointerDown: '(0, 0, 0)',
  onCanvasPointerUp: '(0, 0, 0)',
  canvas_onPointerUp: '(0, 0, 0)',
};

function scanTopLevelSource(source: string): string {
  const out: string[] = [];
  let i = 0;
  let commentDepth = 0;
  let braceDepth = 0;

  while (i < source.length) {
    const ch = source[i]!;
    const next = source[i + 1] ?? '';

    if (commentDepth === 0 && ch === '/' && next === '/') {
      i += 2;
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }

    if (ch === '/' && next === '*') {
      if (commentDepth === 0 && braceDepth === 0) out.push(' ');
      commentDepth += 1;
      i += 2;
      continue;
    }

    if (commentDepth > 0) {
      if (ch === '*' && next === '/') {
        commentDepth -= 1;
        i += 2;
      } else {
        if (ch === '\n') out.push('\n');
        i += 1;
      }
      continue;
    }

    if (ch === '"') {
      const start = i;
      i += 1;
      while (i < source.length) {
        if (source[i] === '\\') {
          i += 2;
          continue;
        }
        if (source[i] === '"') {
          i += 1;
          break;
        }
        i += 1;
      }
      const lit = source.slice(start, i);
      if (braceDepth === 0 && (lit === '"gfx/canvas"' || lit === '"media/audio"')) {
        out.push(lit);
      } else if (braceDepth === 0) {
        out.push('""');
      }
      continue;
    }

    if (ch === '{') {
      if (braceDepth === 0) out.push('{');
      braceDepth += 1;
      i += 1;
      continue;
    }

    if (ch === '}') {
      if (braceDepth > 0) {
        braceDepth -= 1;
        if (braceDepth === 0) out.push('}');
      }
      i += 1;
      continue;
    }

    if (braceDepth === 0) {
      out.push(ch);
    }
    i += 1;
  }

  return out.join('');
}

function countBracesOutsideStrings(line: string): number {
  let delta = 0;
  let i = 0;
  while (i < line.length) {
    const ch = line[i]!;
    if (ch === '"' || ch === "'" || ch === '`') {
      i += 1;
      while (i < line.length) {
        if (line[i] === '\\') {
          i += 2;
          continue;
        }
        if (line[i] === ch) break;
        i += 1;
      }
      i += 1;
      continue;
    }
    if (ch === '/' && line[i + 1] === '/') break;
    if (ch === '{') delta += 1;
    else if (ch === '}') delta -= 1;
    i += 1;
  }
  return delta;
}

/** Appends a false-guarded keepalive block when `source` imports `gfx/canvas` or `media/audio`. */
export function appendPlayKeepalive(source: string): string | null {
  const topLevel = scanTopLevelSource(source);
  const importRe = /(?:^|[;\n}])\s*(?:pub\s+)?(?:[\p{L}_][\p{L}\p{M}\p{N}_]*|\{\s*\})\s*:=\s*import\s+"(gfx\/canvas|media\/audio)"/gu;
  const modules = new Set(Array.from(topLevel.matchAll(importRe), (match) => match[1]));
  if (modules.size === 0) return null;

  const imports: string[] = [];
  const calls: string[] = [];
  function keepModule(module: string, suffix: string, exports: readonly string[]): void {
    if (!modules.has(module)) return;
    let alias = KEEPALIVE_VAR + suffix;
    while (source.includes(alias)) alias += 'X';
    imports.push(`${alias} := import "${module}";`);
    for (const name of exports) calls.push(`${alias}.${name}();`);
  }
  keepModule('gfx/canvas', 'Canvas', ['litePlayCanvasSnapshot', 'litePlayCanvasPixels', 'litePlayCanvasTakeOps']);
  keepModule('media/audio', 'Audio', ['litePlayAudioDrain']);

  const seenCallbacks = new Set<string>();
  const callbackRe =
    /(?:^|[;\n}])\s*(?:pub\s+)?(onCanvasInit|canvas_onInit|onCanvasUpdate|canvas_onUpdate|onCanvasKeyDown|canvas_onKeyDown|onCanvasKeyUp|canvas_onKeyUp|onCanvasPointerMove|canvas_onPointerMove|onCanvasPointerDown|canvas_onPointerDown|onCanvasPointerUp|canvas_onPointerUp)\s*:=\s*fn\b/g;
  for (let m = callbackRe.exec(topLevel); m !== null; m = callbackRe.exec(topLevel)) {
    const cbName = m[1]!;
    if (seenCallbacks.has(cbName)) continue;
    seenCallbacks.add(cbName);
    const argsText = CALLBACK_CALLS[cbName];
    if (argsText !== undefined) calls.push(`${cbName}${argsText};`);
  }

  const body = calls.map((line) => `    ${line}`).join('\n');
  return `${source}\n${imports.join('\n')}\n${KEEPALIVE_VAR} := fn(): Bool {\n    var k := false;\n    if k { k = false; }\n    k\n};\nif ${KEEPALIVE_VAR}() {\n${body}\n}\n`;
}

/** Strips the synthetic Play keepalive guard and branch from emitted TypeScript. */
export function stripPlayKeepaliveTs(ts: string): string {
  const lines = ts.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let skippingBlock = false;
  let braceDepth = 0;

  for (const line of lines) {
    if (skippingBlock) {
      braceDepth += countBracesOutsideStrings(line);
      if (braceDepth <= 0) {
        skippingBlock = false;
        braceDepth = 0;
      }
      continue;
    }
    const trimmed = line.trim();
    if (
      trimmed.startsWith(`let ${KEEPALIVE_TS_VAR}`) ||
      trimmed === `void ${KEEPALIVE_TS_VAR};` ||
      trimmed === `void ${KEEPALIVE_TS_FN};`
    ) {
      continue;
    }
    if (
      (trimmed.startsWith(`function ${KEEPALIVE_TS_FN}(`) ||
        trimmed.startsWith(`if (${KEEPALIVE_TS_FN}())`) ||
        trimmed.startsWith(`if (${KEEPALIVE_TS_VAR})`)) &&
      trimmed.includes('{')
    ) {
      braceDepth = countBracesOutsideStrings(line);
      if (braceDepth > 0) skippingBlock = true;
      continue;
    }
    out.push(line);
  }
  return out.join('\n');
}

function dropPrecedingLineDirective(out: string[]): void {
  if (out.length > 0 && /^#line\s+\d+\s+"/.test(out[out.length - 1]!.trim())) {
    out.pop();
  }
}

/** Strips the synthetic Play keepalive guard and branch from emitted C. */
export function stripPlayKeepaliveC(c: string): string {
  const lines = c.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let skippingBlock = false;
  let braceDepth = 0;

  for (const line of lines) {
    if (skippingBlock) {
      braceDepth += countBracesOutsideStrings(line);
      if (braceDepth <= 0) {
        skippingBlock = false;
        braceDepth = 0;
      }
      continue;
    }
    const trimmed = line.trim();
    if (
      trimmed === `static bool ${KEEPALIVE_C_FN}(void);` ||
      trimmed === `(void)${KEEPALIVE_C_FN};` ||
      trimmed === `(void)${KEEPALIVE_C_VAR};` ||
      (trimmed.startsWith(`static bool ${KEEPALIVE_C_VAR}`) && trimmed.endsWith(';')) ||
      (trimmed.startsWith(`bool ${KEEPALIVE_C_VAR}`) && trimmed.endsWith(';'))
    ) {
      dropPrecedingLineDirective(out);
      continue;
    }
    if (
      (trimmed.startsWith(`static bool ${KEEPALIVE_C_FN}(`) ||
        trimmed.startsWith(`if (${KEEPALIVE_C_FN}())`) ||
        trimmed.startsWith(`if (${KEEPALIVE_C_VAR})`)) &&
      trimmed.includes('{')
    ) {
      dropPrecedingLineDirective(out);
      braceDepth = countBracesOutsideStrings(line);
      if (braceDepth > 0) skippingBlock = true;
      continue;
    }
    out.push(line);
  }
  return out.join('\n');
}
