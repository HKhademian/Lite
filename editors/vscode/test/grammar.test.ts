/// <reference lib="dom" />
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
import { test } from 'node:test';
import textmate from 'vscode-textmate';
import type { IToken } from 'vscode-textmate';
const { Registry, parseRawGrammar, INITIAL } = textmate;
import oniguruma from 'vscode-oniguruma';

const root = fileURLToPath(new URL('../', import.meta.url));
type Row = { line: string; tokens: IToken[] };
const registry = new Registry({
  onigLib: oniguruma.loadWASM(readFileSync(require.resolve('vscode-oniguruma/release/onig.wasm'))).then(() => ({
    createOnigScanner: patterns => new oniguruma.OnigScanner(patterns),
    createOnigString: text => new oniguruma.OnigString(text),
  })),
  loadGrammar: async scope => scope === 'source.lite'
    ? parseRawGrammar(readFileSync(path.join(root, 'syntaxes/lite.tmLanguage.json'), 'utf8'), 'lite.json') : null,
});
const ready = registry.loadGrammar('source.lite');

async function tokenize(source: string): Promise<Row[]> {
  const grammar = await ready;
  assert.ok(grammar);
  let state = INITIAL;
  return source.split('\n').map(line => {
    const result = grammar.tokenizeLine(line, state);
    assert.equal(result.stoppedEarly, false);
    state = result.ruleStack;
    return { line, tokens: result.tokens };
  });
}
function scopesAt(rows: Row[], line: number, needle: string) {
  const row = rows[line];
  assert.ok(row);
  const start = row.line.indexOf(needle);
  assert.notEqual(start, -1, needle);
  const token = row.tokens.find(token => token.startIndex <= start && start < token.endIndex);
  assert.ok(token, needle);
  return token.scopes;
}
function has(rows: Row[], line: number, needle: string, scope: string) { assert.ok(scopesAt(rows, line, needle).includes(scope), `${needle}: ${scope}`); }
function lacks(rows: Row[], line: number, needle: string, scope: string) { assert.ok(!scopesAt(rows, line, needle).includes(scope), `${needle}: unexpected ${scope}`); }

test('ordinary Lite declarations, calls, scalar types, literals and Unicode identifiers', async () => {
  const rows = await tokenize('double := fn(n: Int): Int { n * 2 }\nvar شمارنده := 1.25e-3;\noutputLine(double(4));\nif true and not false { return Unit; }');
  has(rows, 0, 'double', 'entity.name.function.lite');
  has(rows, 0, 'fn', 'storage.type.lite');
  has(rows, 0, 'Int', 'support.type.lite');
  has(rows, 1, 'var', 'storage.modifier.lite');
  has(rows, 1, 'شمارنده', 'variable.other.lite');
  has(rows, 1, '1.25e-3', 'constant.numeric.lite');
  has(rows, 2, 'outputLine', 'entity.name.function.call.lite');
  has(rows, 3, 'if', 'keyword.control.lite');
  has(rows, 3, 'and', 'keyword.operator.word.lite');
  has(rows, 3, 'Unit', 'constant.language.lite');
  const list = await tokenize('values: mut List<Int> = []; push_back(mut values, 1);');
  has(list, 0, 'List', 'support.type.lite');
  has(list, 0, 'mut', 'storage.modifier.lite');
  has(list, 0, 'push_back', 'entity.name.function.call.lite');
  const inferred = await tokenize('mut args := inputArgs();\nvar mut other := inputArgs();');
  has(inferred, 0, 'mut', 'storage.modifier.lite');
  has(inferred, 0, 'args', 'variable.other.lite');
  has(inferred, 1, 'var', 'storage.modifier.lite');
  has(inferred, 1, 'mut', 'storage.modifier.lite');
  has(inferred, 1, 'other', 'variable.other.lite');
  has(inferred, 0, 'inputArgs', 'entity.name.function.call.lite');
  const manifest = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { contributes: { languages: [{ extensions: string[]; icon: Record<string, string> }] } };
  assert.deepEqual(manifest.contributes.languages[0].extensions, ['.lt', '.lts', '.lite']);
  for (const icon of Object.values(manifest.contributes.languages[0].icon)) {
    assert.ok(existsSync(path.join(root, icon)), icon);
  }
});
test('multiline strings and escaped quotes keep comment/keyword text inside the string', async () => {
  const rows = await tokenize('message := "if /* not a comment\n\\"quoted\\" and // text"; outputLine(1);');
  has(rows, 0, 'if', 'string.quoted.double.lite');
  lacks(rows, 0, 'if', 'keyword.control.lite');
  has(rows, 1, '\\"', 'constant.character.escape.lite');
  has(rows, 1, '//', 'string.quoted.double.lite');
  has(rows, 1, 'outputLine', 'entity.name.function.call.lite');
});
test('ordinary comments nest; quotes do not shield inner delimiters', async () => {
  const rows = await tokenize('/* outer " /* inner */ still outer\nreturn 1; */ outputLine(2);');
  has(rows, 0, 'still', 'comment.block.lite');
  has(rows, 1, 'return', 'comment.block.lite');
  lacks(rows, 1, 'return', 'keyword.control.lite');
  has(rows, 1, 'outputLine', 'entity.name.function.call.lite');
});
test('raw fences use the exact hash count and ignore ordinary delimiters', async () => {
  const rows = await tokenize('/*## raw\n#*/ shorter\n###*/ longer\n/* " if */ remains raw\n##*/ outputLine(2);');
  for (const [line, text] of ([[1, 'shorter'], [2, 'longer'], [3, 'if']] as const)) has(rows, line, text, 'comment.block.raw.lite');
  has(rows, 4, 'outputLine', 'entity.name.function.call.lite');
  const one = await tokenize('/*# ##*/ still raw #*/ outputLine(1);');
  has(one, 0, 'still', 'comment.block.raw.lite');
  has(one, 0, 'outputLine', 'entity.name.function.call.lite');
});
test('raw comments nested in ordinary comments resume their enclosing comment', async () => {
  const rows = await tokenize('/* outer /*# unmatched /* and */ #*/ outer again */ outputLine(3);');
  has(rows, 0, 'unmatched', 'comment.block.raw.lite');
  has(rows, 0, 'again', 'comment.block.lite');
  lacks(rows, 0, 'again', 'comment.block.raw.lite');
  has(rows, 0, 'outputLine', 'entity.name.function.call.lite');
});
test('no line comments, invented builtin classification, or keyword matches within identifiers', async () => {
  const rows = await tokenize('// outputLine(1); returning := 2; if_نام := 3; trueValue := 4; textAt("a", 0);');
  has(rows, 0, 'outputLine', 'entity.name.function.call.lite');
  lacks(rows, 0, 'outputLine', 'comment.block.lite');
  for (const name of ['returning', 'if_نام', 'trueValue']) has(rows, 0, name, 'variable.other.lite');
  lacks(rows, 0, 'returning', 'keyword.control.lite');
  has(rows, 0, 'textAt', 'entity.name.function.call.lite');
  lacks(rows, 0, 'textAt', 'support.function.lite');
});
test('long operators stay intact; leading-dot access is not a fractional literal', async () => {
  const operators = ['=!=', '<!=', '>!=', '<!', '>!', '<=', '>=', '==', '<', '>', ':/=', ':%=', ':/', ':%', ':=', '**'];
  const rows = await tokenize(operators.join(' ') + ' @outer .5 0.5');
  const operatorTokens = rows[0]!.tokens.filter(t => t.scopes.includes('keyword.operator.lite'))
    .map(t => rows[0]!.line.slice(t.startIndex, t.endIndex));
  assert.deepEqual(operatorTokens, operators);
  has(rows, 0, '@outer', 'entity.name.label.lite');
  lacks(rows, 0, '5 0.5', 'constant.numeric.lite');
  has(rows, 0, '0.5', 'constant.numeric.lite');
});
test('unfinished comments and multiline strings stay open without guessing a terminator', async () => {
  for (const source of ['/* open\noutputLine(1);', '/*### open\n##*/ outputLine(1);']) {
    const rows = await tokenize(source);
    assert.ok(scopesAt(rows, 1, 'outputLine').some(scope => scope.startsWith('comment.block')));
  }
  const rows = await tokenize('"open\noutputLine(1);');
  has(rows, 1, 'outputLine', 'string.quoted.double.lite');
});
test('tokenize project samples and indexed examples using the real TextMate engine', async () => {
  let files = 0;
  async function visit(dir: string): Promise<void> {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) await visit(file);
      else if (entry.isFile() && /\.lts?$/.test(entry.name)) {
        const rows = await tokenize(readFileSync(file, 'utf8'));
        assert.ok(rows.length > 0, file);
        files++;
      }
    }
  }
  await visit(path.join(root, '../../language/examples'));
  await visit(path.join(root, '../../lib'));
  assert.ok(files >= 25, `expected lessons and examples, got ${files}`);
});
test('modules, self calls, sized numeric widths and aliases, loop as, and power operator highlight cleanly', async () => {
  const rows = await tokenize('pub countDown := fn(a: Int8, b: Int16, c: Int32, n: Int64, f: Float32, x: Float64, y: SignedInt64): Int { if n > 0 { return self(a, b, c, n - 1, f, x, y); } var s := 2 ** 3; loop items as item { break; } 0 }');
  has(rows, 0, 'pub', 'storage.modifier.lite');
  has(rows, 0, 'Int8', 'support.type.lite');
  has(rows, 0, 'Int16', 'support.type.lite');
  has(rows, 0, 'Int32', 'support.type.lite');
  has(rows, 0, 'Int64', 'support.type.lite');
  has(rows, 0, 'Float32', 'support.type.lite');
  has(rows, 0, 'Float64', 'support.type.lite');
  has(rows, 0, 'SignedInt64', 'support.type.lite');
  has(rows, 0, 'self', 'entity.name.function.call.lite');
  has(rows, 0, '**', 'keyword.operator.lite');
  has(rows, 0, 'as', 'keyword.control.lite');
});
test('type-attached operations, Self, Array, and index hooks highlight cleanly', async () => {
  const rows = await tokenize('pub List.pushBack := fn<T>(values: mut Self<T>, value: T): Unit;\npub Array.$getIndex := fn<T>(values: Self<T>, index: Int): T;');
  has(rows, 0, 'List', 'support.type.lite');
  has(rows, 0, 'pushBack', 'entity.name.function.lite');
  has(rows, 0, 'Self', 'support.type.lite');
  has(rows, 1, 'Array', 'support.type.lite');
  has(rows, 1, '$getIndex', 'entity.name.function.lite');
  has(rows, 1, 'Self', 'support.type.lite');
});
test('Phases 5-18 keywords, layout attributes, numeric types, and operators highlight cleanly', async () => {
  const rows = await tokenize('Header := record #packed { tag: Nibble; val: Float16; };\nShow := interface { show: fn(self: Self): String; };\nimpl Show for Header;\nrun := fn(s: mut Slice<Int4>, d: dyn Show) context(tag: String): Int! {\n  comptime { cast<Byte>(1).wrappingAdd(2).shiftLeft(1) }\n}\nxs := arr[0..=3];');
  has(rows, 0, '#packed', 'storage.modifier.directive.lite');
  has(rows, 0, 'Nibble', 'support.type.lite');
  has(rows, 0, 'Float16', 'support.type.lite');
  has(rows, 1, 'interface', 'storage.type.lite');
  has(rows, 2, 'impl', 'storage.type.lite');
  has(rows, 3, 'Slice', 'support.type.lite');
  has(rows, 3, 'Int4', 'support.type.lite');
  has(rows, 3, 'dyn', 'storage.modifier.lite');
  has(rows, 3, 'context', 'keyword.control.lite');
  has(rows, 4, 'comptime', 'keyword.control.lite');
  has(rows, 4, 'cast', 'keyword.operator.word.lite');
  has(rows, 4, 'Byte', 'support.type.lite');
  has(rows, 4, 'wrappingAdd', 'entity.name.function.call.lite');
  has(rows, 4, 'shiftLeft', 'entity.name.function.call.lite');
  has(rows, 6, '..=', 'keyword.operator.lite');
});
test('type-owned nominals, aliases, multi-segment ops, and Self member references highlight cleanly', async () => {
  const rows = await tokenize(
    'pub Box<T>.Entry := record<U: Type> { owner: T; item: U; };\n' +
    'pub Box<T>.Mode := enum { Fast, Safe };\n' +
    'pub Box<T>.Stats := alias<U: Type> Box<T>.Entry<U>;\n' +
    'pub Box<T>.Visitor := interface { visit: fn(self: Self): Self.Mode; };\n' +
    'pub Box<T>.Entry<U>.make := fn(o: T, x: U): Self.Entry<U> { Self.Entry<U> { owner = o, item = x } };',
  );
  has(rows, 0, 'Entry', 'entity.name.type.lite');
  has(rows, 0, 'record', 'storage.type.lite');
  has(rows, 1, 'Mode', 'entity.name.type.lite');
  has(rows, 1, 'enum', 'storage.type.lite');
  has(rows, 2, 'Stats', 'entity.name.type.lite');
  has(rows, 2, 'alias', 'storage.type.lite');
  has(rows, 3, 'Visitor', 'entity.name.type.lite');
  has(rows, 3, 'interface', 'storage.type.lite');
  has(rows, 3, 'Self', 'support.type.lite');
  has(rows, 4, 'make', 'entity.name.function.lite');
  has(rows, 4, 'Self', 'support.type.lite');
});
test('contextual inline and parameterized module declarations preserve module as a variable name', async () => {
  const rows = await tokenize(
    'pub math := module { pub x := 1; };\n' +
    'pub solverT := module<W: Int, T: Type<Number>> { pub Vec := alias [T; W]; };\n' +
    'module := 2;\n',
  );
  has(rows, 0, 'math', 'entity.name.type.lite');
  has(rows, 0, 'module', 'storage.type.lite');
  has(rows, 1, 'solverT', 'entity.name.type.lite');
  has(rows, 1, 'module', 'storage.type.lite');
  has(rows, 2, 'module', 'variable.other.lite');
  lacks(rows, 2, 'module', 'storage.type.lite');
});
test('resumable keywords, contextual async/sync/gen/flow prefixes, postfix .await/.yieldAll/.result, and concurrency types highlight cleanly', async () => {
  const rows = await tokenize(
    'pub nums := gen fn(): Int { yield 1; };\n' +
    'pub run := async fn(t: Task<Int>, f: Flow<Int>): Int { do _ := CancelScope.root() { x := sync t; y := t.await; f.yieldAll; } x + y };\n' +
    'g := gen { yield 42; };\n' +
    'tk := async { 7 };\n' +
    'gen := 1; async := 2; sync := 3; flow := 4; task := 5; r := loop nums() { } then { .result };\n' +
    'if sync and ready { v := async(x); w := flow[0]; }\n' +
    'pub capAsync := async fn[seed](n: Int): Int { seed + n };\n' +
    'pub capGen := gen fn [seed](): Int { yield seed; };\n' +
    'lam := async (n: Int): Int { n + 1 };\n' +
    'capLam := flow [a](n: Int): Int { yield a + n; };\n' +
    'S := (TaskSugar, GenSugar, FlowSugar, ArraySugar, SliceSugar, OptionSugar, ResultSugar, PanicSugar);\n',
  );
  has(rows, 0, 'nums', 'entity.name.function.lite');
  has(rows, 0, 'gen', 'keyword.control.lite');
  has(rows, 0, 'yield', 'keyword.control.lite');
  has(rows, 1, 'run', 'entity.name.function.lite');
  has(rows, 1, 'async', 'keyword.control.lite');
  has(rows, 1, 'sync', 'keyword.control.lite');
  has(rows, 1, 'Task', 'support.type.lite');
  has(rows, 1, 'Flow', 'support.type.lite');
  has(rows, 1, 'CancelScope', 'support.type.lite');
  has(rows, 1, 'await', 'support.variable.property.lite');
  has(rows, 1, 'yieldAll', 'support.variable.property.lite');
  has(rows, 2, 'gen', 'keyword.control.lite');
  has(rows, 3, 'async', 'keyword.control.lite');
  has(rows, 4, 'gen', 'variable.other.lite');
  lacks(rows, 4, 'gen', 'keyword.control.lite');
  has(rows, 4, 'async', 'variable.other.lite');
  lacks(rows, 4, 'async', 'keyword.control.lite');
  has(rows, 4, 'sync', 'variable.other.lite');
  lacks(rows, 4, 'sync', 'keyword.control.lite');
  has(rows, 4, 'flow', 'variable.other.lite');
  lacks(rows, 4, 'flow', 'keyword.control.lite');
  has(rows, 4, 'task', 'variable.other.lite');
  lacks(rows, 4, 'task', 'keyword.control.lite');
  has(rows, 4, 'result', 'support.variable.property.lite');
  has(rows, 5, 'sync', 'variable.other.lite');
  lacks(rows, 5, 'sync', 'keyword.control.lite');
  has(rows, 5, 'async', 'entity.name.function.call.lite');
  lacks(rows, 5, 'async', 'keyword.control.lite');
  has(rows, 5, 'flow', 'variable.other.lite');
  lacks(rows, 5, 'flow', 'keyword.control.lite');
  has(rows, 6, 'capAsync', 'entity.name.function.lite');
  has(rows, 6, 'async', 'keyword.control.lite');
  has(rows, 7, 'capGen', 'entity.name.function.lite');
  has(rows, 7, 'gen', 'keyword.control.lite');
  has(rows, 8, 'async', 'keyword.control.lite');
  has(rows, 9, 'flow', 'keyword.control.lite');
  for (const ty of ['TaskSugar', 'GenSugar', 'FlowSugar', 'ArraySugar', 'SliceSugar', 'OptionSugar', 'ResultSugar', 'PanicSugar']) {
    has(rows, 10, ty, 'support.type.lite');
  }
});

test('camelCase place aliases stay variable.other.lite while PascalCase type aliases stay entity.name.type.lite', async () => {
  const rows = await tokenize(
    'UserId := alias Int;\n' +
    'userAge := alias u.age;\n' +
    'slot := alias users[10];\n',
  );
  has(rows, 0, 'UserId', 'entity.name.type.lite');
  has(rows, 1, 'userAge', 'variable.other.lite');
  lacks(rows, 1, 'userAge', 'entity.name.type.lite');
  has(rows, 2, 'slot', 'variable.other.lite');
  lacks(rows, 2, 'slot', 'entity.name.type.lite');
});
