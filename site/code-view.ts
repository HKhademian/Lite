/** Filters generated TypeScript and C into Program, Portable, and Full views. */

export type CodeViewMode = 'program' | 'portable' | 'full';

const suppressedTsVoidPattern =
  /^void\s+(?:lite\$(?:emit|tuple(?:\$\d+)?|item(?:\$\d+)?|m\$[\p{XID_Continue}$]+|val\d+|cnt\d+|lidx\d+|litem\d+|iter\d+)|lite_[\p{XID_Continue}$]+|liteFn(?:\$|[\p{XID_Continue}])[\p{XID_Continue}$]*);$/u;

const UNI_IDENT_START_RE = /^[\p{XID_Start}_$]/u;
const UNI_IDENT_CONT_RE = /^[\p{XID_Continue}$]/u;

function identStartLen(source: string, index: number): number {
  const c = source.charCodeAt(index);
  if (c < 128) {
    return (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36 ? 1 : 0;
  }
  const cp = source.codePointAt(index)!;
  const ch = String.fromCodePoint(cp);
  return UNI_IDENT_START_RE.test(ch) ? ch.length : 0;
}

function consumeIdentEnd(source: string, index: number): number {
  let i = index;
  while (i < source.length) {
    const c = source.charCodeAt(i);
    if (c < 128) {
      if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 95 || c === 36) {
        i += 1;
        continue;
      }
      break;
    }
    const cp = source.codePointAt(i)!;
    if (cp === 0x200c || cp === 0x200d) break;
    const ch = String.fromCodePoint(cp);
    if (!UNI_IDENT_CONT_RE.test(ch)) break;
    i += ch.length;
  }
  return i;
}

function skipBraceBlock(lines: readonly string[], startIndex: number): number {
  let depth = 0;
  let sawOpen = false;
  for (let i = startIndex; i < lines.length; i += 1) {
    const line = lines[i]!;
    for (let j = 0; j < line.length; j += 1) {
      const ch = line[j]!;
      if (ch === '"' || ch === "'") {
        const quote = ch;
        j += 1;
        while (j < line.length) {
          if (line[j] === '\\') { j += 2; continue; }
          if (line[j] === quote) break;
          j += 1;
        }
        continue;
      }
      if (ch === '{') {
        depth += 1;
        sawOpen = true;
      } else if (ch === '}') {
        depth -= 1;
      }
    }
    if (sawOpen && depth <= 0) return i + 1;
  }
  return lines.length;
}

function dedent(line: string, spaces = 4): string {
  let i = 0;
  while (i < spaces && i < line.length && line[i] === ' ') i += 1;
  return line.slice(i);
}

function extractTsProgram(source: string): string {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const mainIndex = lines.findIndex((line) => line.startsWith('export function main('));
  if (mainIndex === -1) return source;

  const mainEnd = skipBraceBlock(lines, mainIndex);
  const body = lines.slice(mainIndex + 1, mainEnd - 1);
  const out: string[] = [];

  for (let i = 0; i < body.length; ) {
    const line = body[i]!;
    const trimmed = line.trim();

    if (
      trimmed === 'const lite$out: string[] = [];' ||
      trimmed === 'let lite$out = "";' ||
      trimmed === 'lite$out = [];' ||
      trimmed === 'return lite$out.join("");' ||
      (trimmed === 'return "";' && i === body.length - 1)
    ) {
      i += 1;
      continue;
    }
    if (trimmed.startsWith('function lite$emit(')) {
      i = skipBraceBlock(body, i);
      continue;
    }
    if (suppressedTsVoidPattern.test(trimmed)) {
      i += 1;
      continue;
    }
    if (/^function\s+liteFn\$/.test(trimmed)) {
      i = skipBraceBlock(body, i);
      continue;
    }
    if (/^(?:(?:const|let)\s+)?lite\$m\$[a-zA-Z0-9_$]+(?:\s*:[^=]+)?\s*=/.test(trimmed)) {
      i = !trimmed.endsWith(';') && trimmed.includes('{') ? skipBraceBlock(body, i) : i + 1;
      continue;
    }
    if (/^lite\$abrupt(?:Active|HasFault|Stderr|Status)\s*=/.test(trimmed)) {
      i += 1;
      continue;
    }
    if (trimmed.startsWith('const lite$playContract = ')) {
      i += 1;
      continue;
    }
    if (trimmed === 'if (lite$playContract !== undefined) {') {
      i = skipBraceBlock(body, i);
      continue;
    }
    if (trimmed === 'try {') {
      const fullEnd = skipBraceBlock(body, i);
      let catchIdx = -1;
      for (let k = i + 1; k < fullEnd - 1; k += 1) {
        if (
          body[k] === '    } catch (lite$err) {' &&
          body[k + 1]?.trim().startsWith('if (lite$err === lite$abruptToken)')
        ) {
          catchIdx = k;
          break;
        }
      }
      if (catchIdx !== -1) {
        const inner = body.slice(i + 1, catchIdx).map((l) => dedent(l, 4));
        body.splice(i, fullEnd - i, ...inner);
        continue;
      }
    }

    out.push(dedent(line));
    i += 1;
  }

  while (out.length > 0 && out[0] === '') out.shift();
  while (out.length > 0 && out[out.length - 1] === '') out.pop();
  return out.length > 0 ? out.join('\n') : '// (empty program)';
}

function extractTsPortable(source: string): string {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];

  for (let i = 0; i < lines.length; ) {
    const line = lines[i]!;
    const trimmed = line.trim();

    if (trimmed.startsWith('declare ')) {
      if (trimmed.endsWith(';')) {
        i += 1;
        continue;
      }
      i = skipBraceBlock(lines, i);
      continue;
    }
    if (suppressedTsVoidPattern.test(trimmed)) {
      i += 1;
      continue;
    }
    out.push(line);
    i += 1;
  }

  while (out.length > 0 && out[0] === '') out.shift();
  return out.join('\n');
}

const C_SUPPRESSED_VOID_RE = /^\(void\)(?:lite_|lt_m_|lt_s\d+_)[a-zA-Z0-9_]+;$/;
const C_MODULE_INIT_RE = /^(?:[A-Za-z_][A-Za-z0-9_\s*]*\s+)?lt_m_[a-zA-Z0-9_]+\s*=.*;$/;
const C_LINE_DIRECTIVE_RE = /^#line\s+\d+\s+"/;

function extractCProgram(source: string): string {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const mainIndex = lines.findIndex((line) => line.startsWith('int main('));
  if (mainIndex === -1) return source;

  const userGlobals: string[] = [];
  const userFns: string[] = [];
  for (let i = 0; i < mainIndex; ) {
    const line = lines[i]!;
    const trimmed = line.trim();
    if (/^static\s+(?:const\s+)?[^;()=]+\b(?:lite_|lt_g_)[A-Za-z0-9_]+(?:\s+LT_UNUSED)?(?:\s*=[^;]+)?\s*;$/.test(trimmed)) {
      userGlobals.push(line);
      i += 1;
      continue;
    }
    if (
      /^(?:static\s+(?:LT_UNUSED\s+)?)?[^;]*\b(?:lt_fn__|lt_fn_|lt_entry_|__lite_play_on)[A-Za-z0-9_]*\s*\(/.test(trimmed) &&
      !trimmed.endsWith(';') &&
      trimmed.includes('{')
    ) {
      const fnEnd = skipBraceBlock(lines, i);
      const fnLines = lines.slice(i, fnEnd).filter((fnLine) => !C_SUPPRESSED_VOID_RE.test(fnLine.trim()));
      userFns.push(fnLines.join('\n'));
      i = fnEnd;
      continue;
    }
    i += 1;
  }

  const mainEnd = skipBraceBlock(lines, mainIndex);
  const mainOut: string[] = [];
  for (const line of lines.slice(mainIndex, mainEnd)) {
    const trimmed = line.trim();
    if (C_SUPPRESSED_VOID_RE.test(trimmed)) continue;
    if (C_MODULE_INIT_RE.test(trimmed)) {
      if (mainOut.length > 0 && C_LINE_DIRECTIVE_RE.test(mainOut[mainOut.length - 1]!.trim())) {
        mainOut.pop();
      }
      continue;
    }
    mainOut.push(line);
  }

  const sections: string[] = [];
  if (userGlobals.length > 0) sections.push(userGlobals.join('\n'));
  for (const fnBlock of userFns) sections.push(fnBlock);
  sections.push(mainOut.join('\n'));
  return sections.join('\n\n');
}

function extractCPortable(source: string): string {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  return lines
    .filter((line) => !C_SUPPRESSED_VOID_RE.test(line.trim()))
    .join('\n');
}

interface CodeToken {
  text: string;
  start: number;
  end: number;
  prevNonWs: string;
  nextNonWs: string;
}

const COMPILER_PREFIX_RE = /^(?:lite_|liteFn|lite\$|lt_)/;

const TS_RESERVED = new Set([
  'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete',
  'do', 'else', 'enum', 'export', 'extends', 'false', 'finally', 'for', 'function', 'if', 'import',
  'in', 'instanceof', 'new', 'null', 'return', 'super', 'switch', 'this', 'throw', 'true', 'try',
  'typeof', 'var', 'void', 'while', 'with', 'yield', 'let', 'static', 'implements', 'interface',
  'package', 'private', 'protected', 'public', 'as', 'async', 'of', 'type', 'declare', 'namespace',
  'bigint', 'string', 'boolean', 'number', 'never', 'readonly', 'unknown', 'any', 'object', 'symbol',
  'Boolean', 'Number', 'BigInt', 'String', 'Object', 'Array', 'Math', 'Error', 'RangeError', 'TypeError',
  'Uint8Array', 'Int8Array', 'Int16Array', 'Int32Array', 'Float32Array', 'Float64Array', 'BigInt64Array',
  'JSON', 'Promise', 'Map', 'Set', 'RegExp', 'Date', 'Symbol', 'Function', 'Reflect', 'Proxy',
  'console', 'process', 'Buffer', 'globalThis', 'Infinity', 'NaN', 'undefined', 'main', 'arguments', 'eval',
]);

const C_RESERVED = new Set([
  'auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'do', 'double', 'else', 'enum',
  'extern', 'float', 'for', 'goto', 'if', 'inline', 'int', 'long', 'register', 'restrict', 'return',
  'short', 'signed', 'sizeof', 'static', 'struct', 'switch', 'typedef', 'union', 'unsigned', 'void',
  'volatile', 'while', '_Alignas', '_Alignof', '_Atomic', '_Bool', '_Complex', '_Generic', '_Imaginary',
  '_Noreturn', '_Static_assert', '_Thread_local', 'bool', 'true', 'false', 'NULL', 'size_t',
  'int8_t', 'int16_t', 'int32_t', 'int64_t', 'uint8_t', 'uint16_t', 'uint32_t', 'uint64_t',
  'INT64_MIN', 'INT64_MAX', 'INT64_C', 'INT8_MIN', 'INT8_MAX', 'INT16_MIN', 'INT16_MAX', 'INT32_MIN', 'INT32_MAX',
  'PRId64', 'INFINITY', 'NAN', 'EOF', 'FILE', 'stdin', 'stdout', 'stderr', 'printf', 'fprintf', 'snprintf',
  'puts', 'fputs', 'putchar', 'getchar', 'fread', 'fwrite', 'fflush', 'malloc', 'calloc', 'realloc', 'free',
  'memcpy', 'memmove', 'memset', 'memcmp', 'strlen', 'strcmp', 'strncmp', 'strcpy', 'strtod', 'strtoll',
  'exit', 'abort', 'fabs', 'fabsf', 'fmod', 'pow', 'sqrt', 'isnan', 'isinf', 'isfinite', 'main', 'argc',
  'argv', 'status', 'errno',
]);

const C_RUNTIME_HELPERS = new Set([
  'lite_divide_int',
  'lite_remainder_int',
  'lite_floor_divide_int',
  'lite_floor_modulo_int',
  'lite_concat',
]);

function peekNextNonWs(source: string, index: number): string {
  let i = index;
  while (i < source.length) {
    const ch = source[i]!;
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i += 1;
      continue;
    }
    if (ch === '/' && source[i + 1] === '/') {
      i += 2;
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && source[i + 1] === '*') {
      i += 2;
      while (i + 1 < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    return ch;
  }
  return '';
}

function scanCodeTokens(source: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  let lastNonWs = '';
  for (let i = 0; i < source.length; ) {
    const ch = source[i]!;
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i += 1;
      continue;
    }
    if (ch === '/' && source[i + 1] === '/') {
      i += 2;
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && source[i + 1] === '*') {
      i += 2;
      while (i + 1 < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      while (i < source.length) {
        if (source[i] === '\\') { i += 2; continue; }
        if (source[i] === quote) { i += 1; break; }
        i += 1;
      }
      lastNonWs = quote;
      continue;
    }
    if (ch >= '0' && ch <= '9') {
      while (i < source.length && /[A-Za-z0-9_.]/.test(source[i]!)) i += 1;
      lastNonWs = '0';
      continue;
    }
    const startLen = identStartLen(source, i);
    if (startLen > 0) {
      const start = i;
      i = consumeIdentEnd(source, i + startLen);
      const text = source.slice(start, i);
      const prevNonWs = lastNonWs;
      const nextNonWs = peekNextNonWs(source, i);
      lastNonWs = text[text.length - 1]!;
      if (prevNonWs === '.') continue;
      if ((prevNonWs === '{' || prevNonWs === ',' || prevNonWs === ';') && nextNonWs === ':' && !COMPILER_PREFIX_RE.test(text)) {
        continue;
      }
      tokens.push({ text, start, end: i, prevNonWs, nextNonWs });
      continue;
    }
    lastNonWs = ch;
    i += 1;
  }
  return tokens;
}

function decodeModuleLeaf(slug: string, target: 'ts' | 'c'): string {
  const sep = target === 'ts' ? '$' : '_s_';
  const raw = slug.split(sep).filter(Boolean).pop() ?? 'mod';
  let leaf = raw.replace(
    target === 'ts' ? /_u_|__|_p_|_a\d+_|_z_/g : /_u_|_d_|_p_|_a\d+_|_z_/g,
    '_',
  );
  if (!leaf) leaf = 'mod';
  if (/^[0-9]/.test(leaf)) leaf = `_${leaf}`;
  return leaf;
}

function allocateName(base: string, used: Set<string>, startSuffix = 2, preferBare = true): string {
  if (preferBare && !used.has(base)) {
    used.add(base);
    return base;
  }
  let k = startSuffix;
  while (used.has(`${base}_${k}`)) k += 1;
  const allocated = `${base}_${k}`;
  used.add(allocated);
  return allocated;
}

function applyTokenMap(source: string, tokens: readonly CodeToken[], map: ReadonlyMap<string, string>): string {
  if (map.size === 0) return source;
  const out: string[] = [];
  let cursor = 0;
  for (const token of tokens) {
    const replacement = map.get(token.text);
    if (replacement === undefined) continue;
    out.push(source.slice(cursor, token.start), replacement);
    cursor = token.end;
  }
  if (cursor === 0) return source;
  out.push(source.slice(cursor));
  return out.join('');
}

function allocateProgramNames(
  source: string,
  tokens: readonly CodeToken[],
  used: Set<string>,
  seen: readonly string[],
  primary: ReadonlyMap<string, string>,
  shadowed: readonly { raw: string; base: string; suffix: number }[],
  modules: readonly { raw: string; leafBase: string }[],
): string {
  const map = new Map<string, string>();
  for (const name of seen) {
    const base = primary.get(name);
    if (base !== undefined) map.set(name, allocateName(base, used, 2, true));
  }
  for (const item of shadowed) {
    map.set(item.raw, allocateName(item.base, used, item.suffix, false));
  }
  for (const item of modules) {
    map.set(item.raw, allocateName(item.leafBase, used, 2, true));
  }
  return applyTokenMap(source, tokens, map);
}

/** Rewrites TS runtime identifiers into concise, collision-free Program view names. */
function simplifyTsProgramNames(source: string): string {
  const tokens = scanCodeTokens(source);
  const used = new Set(TS_RESERVED);
  const visited = new Set<string>();
  const seen: string[] = [];
  const primary = new Map<string, string>();
  const shadowed: Array<{ raw: string; base: string; suffix: number }> = [];
  const modules: Array<{ raw: string; leafBase: string }> = [];

  for (const token of tokens) {
    const name = token.text;
    if (used.has(name) || visited.has(name)) continue;
    visited.add(name);

    const fnMatch = /^liteFn_([\p{XID_Continue}_]+)$/u.exec(name);
    if (fnMatch) {
      seen.push(name);
      primary.set(name, fnMatch[1]!);
      continue;
    }
    const localMatch = /^lite_([\p{XID_Continue}_]+)$/u.exec(name);
    if (localMatch) {
      seen.push(name);
      primary.set(name, localMatch[1]!);
      continue;
    }
    const tempMatch = /^lite\$((?:val|cnt|lidx|litem|iter)\d+)$/.exec(name);
    if (tempMatch) {
      seen.push(name);
      primary.set(name, tempMatch[1]!);
      continue;
    }
    const shadowMatch = /^lite_([\p{XID_Continue}_]+)\$(\d+)$/u.exec(name);
    if (shadowMatch) {
      shadowed.push({ raw: name, base: shadowMatch[1]!, suffix: Math.max(2, Number(shadowMatch[2]!)) });
      continue;
    }
    const modFnMatch = /^liteFn\$(.+)\$([\p{XID_Continue}_]+)$/u.exec(name);
    if (modFnMatch) {
      modules.push({ raw: name, leafBase: `${decodeModuleLeaf(modFnMatch[1]!, 'ts')}$${modFnMatch[2]!}` });
      continue;
    }
    const modValMatch = /^lite\$m\$(.+)\$([\p{XID_Continue}_]+)$/u.exec(name);
    if (modValMatch) {
      modules.push({ raw: name, leafBase: `${decodeModuleLeaf(modValMatch[1]!, 'ts')}$${modValMatch[2]!}` });
      continue;
    }
    used.add(name);
  }

  return allocateProgramNames(source, tokens, used, seen, primary, shadowed, modules);
}

/** Rewrites C runtime identifiers into concise, collision-free Program view names. */
function simplifyCProgramNames(source: string): string {
  const declaredLiteLocals = new Set<string>();
  const declRe = /(?:int64_t\s+|const char\s*\*\s*|double\s+|bool\s+)(lite_[A-Za-z0-9_]+)\b/g;
  for (let m = declRe.exec(source); m !== null; m = declRe.exec(source)) {
    declaredLiteLocals.add(m[1]!);
  }

  const tokens = scanCodeTokens(source);
  const used = new Set(C_RESERVED);
  const visited = new Set<string>();
  const seen: string[] = [];
  const primary = new Map<string, string>();
  const shadowed: Array<{ raw: string; base: string; suffix: number }> = [];
  const modules: Array<{ raw: string; leafBase: string }> = [];

  for (const token of tokens) {
    const name = token.text;
    if (used.has(name) || visited.has(name)) continue;
    visited.add(name);

    if (C_RUNTIME_HELPERS.has(name) && !declaredLiteLocals.has(name)) {
      used.add(name);
      continue;
    }
    const fnMatch = /^lt_fn__([A-Za-z0-9_]+)$/.exec(name) ?? /^lt_fn_([A-Za-z0-9_]+)$/.exec(name) ?? /^__lite_play_([A-Za-z0-9_]+)$/.exec(name);
    if (fnMatch) {
      seen.push(name);
      primary.set(name, fnMatch[1]!);
      continue;
    }
    const localMatch = /^lite_([A-Za-z0-9_]+)$/.exec(name) ?? /^lt_v_([A-Za-z0-9_]+)$/.exec(name);
    if (localMatch) {
      seen.push(name);
      primary.set(name, localMatch[1]!);
      continue;
    }
    const shadowMatch = /^lt_s(\d+)_([A-Za-z0-9_]+)$/.exec(name);
    if (shadowMatch) {
      shadowed.push({ raw: name, base: shadowMatch[2]!, suffix: Math.max(2, Number(shadowMatch[1]!)) });
      continue;
    }
    const modMatch = /^lt_(?:fn|m)_((?:[A-Za-z0-9]|_(?:s|d|u|p|z|a\d+)_)+)__([A-Za-z_][A-Za-z0-9_]*)$/.exec(name)
      ?? /^lt_(?:fn|m)_(.+)__([A-Za-z0-9_]+)$/.exec(name);
    if (modMatch) {
      modules.push({ raw: name, leafBase: `${decodeModuleLeaf(modMatch[1]!, 'c')}_${modMatch[2]!}` });
      continue;
    }
    used.add(name);
  }

  return allocateProgramNames(source, tokens, used, seen, primary, shadowed, modules);
}

function simplifyTsDisplay(source: string): string {
  // Replace outside string literals by splitting on quoted strings first.
  const parts = source.split(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g);
  for (let i = 0; i < parts.length; i += 2) {
    let chunk = parts[i]!;
    chunk = chunk.replace(/\bBoolean\((true|false)\)/g, '$1');
    // Unwrap `(atom)` only when NOT preceded by an identifier/call (so `fn(x)` stays `fn(x)`)
    chunk = chunk.replace(/(^|[^\p{XID_Continue}_$.)\]])(\(([\p{XID_Start}_$][\p{XID_Continue}$]*|\d+n?)\))(?=\s*(?:===|!==|<=|>=|<|>|\+|-|\*|\/|%|\)|&&|\|\||\.toString\b))/gu, '$1$3');
    // Collapse redundant double parens in if ((...)) / while ((...))
    let prev: string;
    do {
      prev = chunk;
      chunk = chunk.replace(/\b(if|while)\s*\(\(([^()\n]+)\)\)/g, '$1 ($2)');
    } while (chunk !== prev);
    parts[i] = chunk;
  }
  // Format `lite$emit(expr + "\n")` -> `lite$emit(expr, "\n")`
  return parts.join('').replace(/lite\$emit\(([^\n;]+?)\s*\+\s*"\\n"\)/g, 'lite$emit($1, "\\n")');
}

function extractWatProgram(source: string): string {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const t = lines[i]!.trim();
    if (t.startsWith('(import ') || t.startsWith('(type ')) continue;
    out.push(lines[i]!);
  }
  return out.join('\n').trim() || source;
}

/** Formats generated WAT, TypeScript, or C according to the selected playground view mode. */
export function formatCodeView(source: string, lang: 'wat' | 'c' | 'ts', mode: CodeViewMode): string {
  if (!source || mode === 'full') return source;
  if (lang === 'wat') {
    return mode === 'program' ? extractWatProgram(source) : source;
  }
  if (lang === 'c') {
    return mode === 'program' ? simplifyCProgramNames(extractCProgram(source)) : extractCPortable(source);
  }
  return mode === 'program'
    ? simplifyTsDisplay(simplifyTsProgramNames(extractTsProgram(source)))
    : simplifyTsDisplay(extractTsPortable(source));
}
