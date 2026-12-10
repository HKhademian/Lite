import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { formatCodeView } from './code-view.ts';
import { heroSample, sampleGroups, showcaseSamples } from './groups.ts';
import { verifyGymCorpus } from './gym-verify.ts';
import { highlightLite, highlightWat } from './highlight.ts';
import { playGroups, playSamples } from './play-samples.ts';
import { deriveLibraryTags } from './playground-library.ts';
import { compileLiteWithWasm, runLiteWasm } from './compile.ts';
import { closeCompilePool, runCompilePoolTasks } from './compile-pool.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

function listSampleFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listSampleFiles(full));
    else if (entry.name.endsWith('.lts')) out.push(relative(root, full).split(sep).join('/'));
  }
  return out;
}

test('highlightWat, formatCodeView(wat), compileLiteWithWasm, and runLiteWasm work end-to-end', async () => {
  const src = 'io := import "core/io";\nname := io.inputLine().trim();\nio.outputLine("hi " + name);\n';
  const [wasmRes, watRes, cRes] = await Promise.all([
    compileLiteWithWasm({ source: src, file: 'greet.lts', emit: 'wasm' }),
    compileLiteWithWasm({ source: src, file: 'greet.lts', emit: 'wat' }),
    compileLiteWithWasm({ source: src, file: 'greet.lts', emit: 'c' }),
  ]);
  assert.equal(wasmRes.ok, true, wasmRes.stderr);
  assert(wasmRes.bytes && wasmRes.bytes.length > 0);
  assert.equal(watRes.ok, true, watRes.stderr);
  assert(watRes.text.includes('(module'));
  assert.equal(cRes.ok, true, cRes.stderr);
  assert(cRes.text.includes('int main('));

  const watHtml = highlightWat(watRes.text);
  assert(watHtml.includes('<span class="tok-keyword">module</span>'));
  const watProgram = formatCodeView(watRes.text, 'wat', 'program');
  assert(watProgram.includes('(func'));

  const run = await runLiteWasm(wasmRes.bytes, { stdin: 'Lite\n' });
  assert.equal(run.ok, true, run.error);
  assert.equal(run.exitCode, 0);
  assert.equal(run.stdout, 'hi Lite\n');
});

test('highlightLite highlights newer built-in types and operators', () => {
  const html = highlightLite('pub f := fn(a: Int8, b: Int16, c: Int32, d: Int64, e: Float32, g: Float64, h: SignedInt64): Unit { var x := a ** 2; x += 1; } match { x > 0 { x } _ { 0 } }');
  for (const typeName of ['Int8', 'Int16', 'Int32', 'Int64', 'Float32', 'Float64', 'SignedInt64', 'Unit']) {
    assert(html.includes(`<span class="tok-type">${typeName}</span>`), `missing type highlight: ${typeName}`);
  }
  assert(html.includes('<span class="tok-keyword">match</span>'), 'missing keyword highlight: match');
  assert(highlightLite('User := record { name: String; };').includes('<span class="tok-keyword">record</span>'), 'missing keyword highlight: record');
  assert(highlightLite('State := enum { Ready; Done; };').includes('<span class="tok-keyword">enum</span>'), 'missing keyword highlight: enum');
  assert(highlightLite('mut scores: Map<String, Int>;').includes('<span class="tok-type">Map</span>'), 'missing type highlight: Map');
  assert(highlightLite('mut tags: Set<String>;').includes('<span class="tok-type">Set</span>'), 'missing type highlight: Set');
  const opHtml = highlightLite('a ** b += c :/= d :%= e <!= f >!= g <! h >! i');
  for (const op of ['**', '+=', ':/=', ':%=', '&lt;!=', '&gt;!=', '&lt;!', '&gt;!']) {
    assert(opHtml.includes(`<span class="tok-op">${op}</span>`), `missing operator highlight: ${op}`);
  }
  const flowHtml = highlightLite('@outer loop items { if .count > 0 then { .value } finally { outputLine("done"); } return @outer .item; }');
  for (const kw of ['@outer', 'then', 'finally']) {
    assert(flowHtml.includes(`<span class="tok-keyword">${kw}</span>`), `missing control-flow highlight: ${kw}`);
  }
  assert(highlightLite('fail := fn(): Never { exit(1); }').includes('<span class="tok-type">Never</span>'));
  const typeOpHtml = highlightLite('pub List<T>.pushBack := fn(values: mut Self, v: T): Unit; pub Array<T, N>.length := fn(a: Self): Int;');
  assert(typeOpHtml.includes('<span class="tok-type">Self</span>'), 'missing type highlight: Self');
  assert(typeOpHtml.includes('<span class="tok-type">Array</span>'), 'missing type highlight: Array');

  const modernHtml = highlightLite('@packed Show := interface { f: fn(s: Slice<Nibble>, d: Show) context(x: Int4): Option<Float16> ! Error; }; impl X as Show; v := do { comptime { cast<Simd<Float8, 4>>(1 ..= 4) } };');
  for (const kw of ['interface', 'impl', 'as', 'context', 'do', 'comptime', 'cast', '@packed']) {
    assert(modernHtml.includes(`<span class="tok-keyword">${kw}</span>`), `missing Phase 5-18 keyword highlight: ${kw}`);
  }
  for (const ty of ['Slice', 'Nibble', 'Int4', 'Option', 'Float16', 'Error', 'Simd', 'Float8']) {
    assert(modernHtml.includes(`<span class="tok-type">${ty}</span>`), `missing Phase 5-18 type highlight: ${ty}`);
  }
  for (const op of ['..=']) {
    assert(modernHtml.includes(`<span class="tok-op">${op}</span>`), `missing Phase 5-18 operator highlight: ${op}`);
  }

  const wave5Html = highlightLite('impl Entity as Show via base; fn<M: Module<C>>(d: T): Int ! Panic { defer cleanup(); try { { ...d, x = 1 } } }');
  for (const kw of ['via', 'defer', 'try']) {
    assert(wave5Html.includes(`<span class="tok-keyword">${kw}</span>`), `missing Wave 5 keyword highlight: ${kw}`);
  }
  for (const ty of ['Module', 'Panic']) {
    assert(wave5Html.includes(`<span class="tok-type">${ty}</span>`), `missing Wave 5 type highlight: ${ty}`);
  }
  assert(wave5Html.includes('<span class="tok-op">...</span>'), 'missing Wave 5 operator highlight: ...');

  const programView = formatCodeView([
    'export function main(): string {',
    '    const lite$out: string[] = [];',
    '    let lite$val1: bigint = 0n;',
    '    void lite$val1;',
    '    lite$val1 = 5n;',
    '    lite$emit(String(lite$val1) + "\\n");',
    '    return lite$out.join("");',
    '}',
  ].join('\n'), 'ts', 'program');
  assert(!programView.includes('void lite$'));
  assert(programView.includes('let val1: bigint = 0n;'));
});

test('highlightLite handles contextual resumable keywords, negative lookaheads, postfix .await/.yieldAll/.result, and sugar interfaces', () => {
  const resumablePos = highlightLite([
    'pub nums := gen fn[seed](): Int { yield seed; };',
    'pub run := async fn(t: Task<Int>, f: Flow<Int>): Int { x := sync t; y := t.await; f.yieldAll; x + y };',
    'g := gen { yield 42; };',
    'tk := async { 7 };',
    'lam := async (n: Int): Int { n + 1 };',
    'capLam := flow [a](n: Int): Int { yield a + n; };',
    'r := loop nums() { } then { .result };',
  ].join('\n'));
  assert(resumablePos.includes('<span class="tok-keyword">gen</span> <span class="tok-keyword">fn</span>'));
  assert(resumablePos.includes('<span class="tok-keyword">async</span> <span class="tok-keyword">fn</span>'));
  assert(resumablePos.includes('<span class="tok-keyword">sync</span> t'));
  assert(resumablePos.includes('<span class="tok-keyword">gen</span> {'));
  assert(resumablePos.includes('<span class="tok-keyword">async</span> {'));
  assert(resumablePos.includes('<span class="tok-keyword">async</span> (n:'));
  assert(resumablePos.includes('<span class="tok-keyword">flow</span> [a](n:'));
  assert(resumablePos.includes('.<span class="tok-type">await</span>'));
  assert(resumablePos.includes('.<span class="tok-type">yieldAll</span>'));
  assert(resumablePos.includes('.<span class="tok-type">result</span>'));
  assert(resumablePos.includes('<span class="tok-type">Task</span>'));
  assert(resumablePos.includes('<span class="tok-type">Flow</span>'));

  const negCases = [
    'if sync and ready { 1 }',
    'if sync or done { 1 }',
    'res := async(x);',
    'if async(x) { 1 }',
    'first := flow[0];',
    'gen := 1; async := 2; sync := 3; flow := 4;',
  ];
  for (const snippet of negCases) {
    const html = highlightLite(snippet);
    assert(!html.includes('<span class="tok-keyword">sync</span>'), `sync should not be keyword in: ${snippet}`);
    assert(!html.includes('<span class="tok-keyword">async</span>'), `async should not be keyword in: ${snippet}`);
    assert(!html.includes('<span class="tok-keyword">gen</span>'), `gen should not be keyword in: ${snippet}`);
    assert(!html.includes('<span class="tok-keyword">flow</span>'), `flow should not be keyword in: ${snippet}`);
  }

  const sugarLine = 'T := (TaskSugar, GenSugar, FlowSugar, ArraySugar, SliceSugar, OptionSugar, ResultSugar, PanicSugar);';
  const sugarHtml = highlightLite(sugarLine);
  for (const ty of ['TaskSugar', 'GenSugar', 'FlowSugar', 'ArraySugar', 'SliceSugar', 'OptionSugar', 'ResultSugar', 'PanicSugar']) {
    assert(sugarHtml.includes(`<span class="tok-type">${ty}</span>`), `missing sugar interface highlight: ${ty}`);
  }
});

test('showcaseSamples includes examples covering named calls, tuples, arrays, and lists', () => {
  const ids = new Set(showcaseSamples.map(sample => sample.id));
  for (const expected of [
    'numeric-widths',
    'subjectless-match',
    'subject-match',
    'fixed-tuples',
    'named-arguments',
    'named-tuples',
    'fixed-arrays',
    'mixed-tuples',
    'tuple-label-conversion',
    'growable-lists',
    'typed-maps',
    'typed-sets',
    'value-enums',
    'nominal-records',
    'aggregate-destructuring',
    'integer-calculator',
    'persian-bookshelf',
    'unicode-scripts',
    'utf8-char-inspector',
  ]) {
    assert(ids.has(expected), `missing showcase sample: ${expected}`);
  }
});

test('all site showcase and play sample sources live outside site/ and match samples/ folders 1:1', () => {
  const folderByGroup = new Map<string, string>();
  for (const group of sampleGroups) {
    if (group.folder) folderByGroup.set(group.id, group.folder);
  }
  for (const group of playGroups) {
    folderByGroup.set(group.id, group.folder);
  }

  const all = [heroSample, ...showcaseSamples, ...playSamples];
  for (const sample of all) {
    assert(!sample.file.startsWith('site/'), `sample source should not live in site/: ${sample.file}`);
    assert(existsSync(join(root, sample.file)), `missing sample file: ${sample.file}`);
  }

  const catalogFiles = [...showcaseSamples, ...playSamples]
    .filter(s => s.file.startsWith('samples/'))
    .map(s => s.file);
  assert.equal(new Set(catalogFiles).size, catalogFiles.length, 'duplicate samples/ entry in catalog');
  const browserSampleFiles = listSampleFiles(join(root, 'samples'))
    .filter(f => !f.startsWith('samples/programs/gui/') && !f.startsWith('samples/embedding/'));
  assert.deepEqual([...catalogFiles].sort(), browserSampleFiles.sort());

  for (const sample of [...showcaseSamples, ...playSamples]) {
    const expectedFolder = folderByGroup.get(sample.group);
    if (expectedFolder !== undefined) {
      assert(
        sample.file.startsWith(`${expectedFolder}/`),
        `${sample.id} (${sample.file}) should live under ${expectedFolder}/`,
      );
    } else {
      assert(
        sample.file.startsWith('language/examples/') && sample.file.slice('language/examples/'.length).includes('/'),
        `${sample.id} should reference a domain-grouped language/examples/ file`,
      );
    }
  }
});

test('verifyGymCorpus compiles and executes all 64 Gym starters and solutions', async () => {
  const result = await verifyGymCorpus();
  assert.equal(result.exerciseCount, 64);
  assert.equal(result.drillCount, 31);
  assert.equal(result.kataCount, 33);
  assert(result.caseCount >= 256, `expected at least 256 test cases, got ${String(result.caseCount)}`);
});

interface LearnHelperModule {
  spec: string;
  file: string;
}

interface LearnLesson {
  id: string;
  slug: string;
  title: string;
  kind: string;
  domain: string;
  subGroup: string;
  environment: string;
  guideFile: string;
  sourceFile: string;
  helperModules: LearnHelperModule[];
  stdin: string;
  args: string[];
  teaches: string[];
  docs: string[];
}

interface LearnTrack {
  id: string;
  order: number;
  title: string;
  summary: string;
  lessons: LearnLesson[];
}

interface LearnCatalog {
  schemaVersion: number;
  title: string;
  description: string;
  tracks: LearnTrack[];
}

interface GymCase {
  name: string;
  stdin: string;
  args: string[];
  expectedStdout: string;
}

interface GymExercise {
  id: string;
  slug: string;
  title: string;
  mode: string;
  belt: string;
  domain: string;
  subGroup: string;
  promptFile: string;
  starterFile: string;
  solutionFile: string;
  brokenStarterSyntax: boolean;
  expectedStarterFailure: string;
  hints: string[];
  relatedDocs: string[];
  relatedLessons: string[];
  visibleCases: GymCase[];
  hiddenCases: GymCase[];
}

interface GymCatalog {
  schemaVersion: number;
  title: string;
  description: string;
  exercises: GymExercise[];
}

function assertRecordKeys<T extends object>(obj: unknown, required: readonly string[], label: string): T {
  assert(obj !== null && typeof obj === 'object' && !Array.isArray(obj), `${label} must be an object`);
  const record = obj as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  assert.deepEqual(keys, [...required].sort(), `${label} keys mismatch`);
  return obj as T;
}

function assertNonEmptyString(val: unknown, label: string, pattern?: RegExp): string {
  assert.equal(typeof val, 'string', `${label} must be a string`);
  const text = val as string;
  assert(text.length > 0, `${label} must be non-empty`);
  if (pattern) assert(pattern.test(text), `${label} (${text}) must match ${pattern.source}`);
  return text;
}

function assertStringArray(val: unknown, label: string, minItems = 0, nonEmptyItems = false): string[] {
  assert(Array.isArray(val), `${label} must be an array`);
  const arr = val as unknown[];
  assert(arr.length >= minItems, `${label} must have at least ${String(minItems)} item(s)`);
  for (let i = 0; i < arr.length; i++) {
    assert.equal(typeof arr[i], 'string', `${label}[${String(i)}] must be a string`);
    if (nonEmptyItems) assert((arr[i] as string).length > 0, `${label}[${String(i)}] must be non-empty`);
  }
  return arr as string[];
}

function assertRepoFileExists(relPath: string, label: string): void {
  const full = join(root, relPath);
  assert(existsSync(full), `${label} missing on disk: ${relPath}`);
}

test('language/learn/catalog.json and language/gym/catalog.json satisfy their schemas and cross-links', () => {
  const learnSchema = JSON.parse(readFileSync(join(root, 'config/learn.schema.json'), 'utf8')) as {
    required: string[];
    properties: {
      tracks: { items: { required: string[]; properties: { lessons: { items: { required: string[] } } } } };
    };
  };
  const gymSchema = JSON.parse(readFileSync(join(root, 'config/gym.schema.json'), 'utf8')) as {
    required: string[];
    properties: { exercises: { items: { required: string[] } } };
    $defs: { testCase: { required: string[] } };
  };

  const learnCatalog = assertRecordKeys<LearnCatalog>(
    JSON.parse(readFileSync(join(root, 'language/learn/catalog.json'), 'utf8')),
    learnSchema.required,
    'learn catalog',
  );
  assert.equal(learnCatalog.schemaVersion, 1);
  assertNonEmptyString(learnCatalog.title, 'learn.title');
  assertNonEmptyString(learnCatalog.description, 'learn.description');
  assert(Array.isArray(learnCatalog.tracks) && learnCatalog.tracks.length >= 1, 'learn.tracks must be non-empty');

  const trackRequired = learnSchema.properties.tracks.items.required;
  const lessonRequired = learnSchema.properties.tracks.items.properties.lessons.items.required;
  const trackIds = new Set<string>();
  const trackOrders = new Set<number>();
  const lessonIds = new Set<string>();
  const lessonSlugs = new Set<string>();

  for (const rawTrack of learnCatalog.tracks) {
    const track = assertRecordKeys<LearnTrack>(rawTrack, trackRequired, 'learn track');
    const trackId = assertNonEmptyString(track.id, 'track.id', /^[a-z0-9-]+$/);
    assert(!trackIds.has(trackId), `duplicate track id: ${trackId}`);
    trackIds.add(trackId);
    assert(Number.isInteger(track.order) && track.order >= 0, `invalid track order on ${trackId}`);
    assert(!trackOrders.has(track.order), `duplicate track order: ${String(track.order)}`);
    trackOrders.add(track.order);
    assertNonEmptyString(track.title, `track(${trackId}).title`);
    assertNonEmptyString(track.summary, `track(${trackId}).summary`);
    assert(Array.isArray(track.lessons) && track.lessons.length >= 1, `track(${trackId}).lessons must be non-empty`);

    for (const rawLesson of track.lessons) {
      const lesson = assertRecordKeys<LearnLesson>(rawLesson, lessonRequired, `lesson in ${trackId}`);
      const id = assertNonEmptyString(lesson.id, 'lesson.id', /^[a-z0-9.-]+$/);
      const slug = assertNonEmptyString(lesson.slug, `lesson(${id}).slug`, /^[a-z0-9-]+$/);
      assert(!lessonIds.has(id), `duplicate lesson id: ${id}`);
      assert(!lessonSlugs.has(slug), `duplicate lesson slug: ${slug}`);
      lessonIds.add(id);
      lessonSlugs.add(slug);

      assertNonEmptyString(lesson.title, `lesson(${id}).title`);
      assert(['lesson', 'tutorial'].includes(lesson.kind), `invalid lesson.kind on ${id}`);
      assertNonEmptyString(lesson.domain, `lesson(${id}).domain`);
      assertNonEmptyString(lesson.subGroup, `lesson(${id}).subGroup`);
      assert(['universal', 'play', 'cli'].includes(lesson.environment), `invalid lesson.environment on ${id}`);

      assertRepoFileExists(assertNonEmptyString(lesson.guideFile, `lesson(${id}).guideFile`), `lesson(${id}).guideFile`);
      assertRepoFileExists(assertNonEmptyString(lesson.sourceFile, `lesson(${id}).sourceFile`), `lesson(${id}).sourceFile`);

      assert(Array.isArray(lesson.helperModules), `lesson(${id}).helperModules must be an array`);
      for (const rawHelper of lesson.helperModules) {
        const helper = assertRecordKeys<LearnHelperModule>(rawHelper, ['spec', 'file'], `lesson(${id}).helper`);
        assertNonEmptyString(helper.spec, `lesson(${id}).helper.spec`);
        assertRepoFileExists(assertNonEmptyString(helper.file, `lesson(${id}).helper.file`), `lesson(${id}).helper.file`);
      }

      assert.equal(typeof lesson.stdin, 'string', `lesson(${id}).stdin must be a string`);
      assertStringArray(lesson.args, `lesson(${id}).args`);
      assertStringArray(lesson.teaches, `lesson(${id}).teaches`);
      for (const docPath of assertStringArray(lesson.docs, `lesson(${id}).docs`, 0, true)) {
        assertRepoFileExists(docPath, `lesson(${id}).docs`);
      }
    }
  }

  const gymCatalog = assertRecordKeys<GymCatalog>(
    JSON.parse(readFileSync(join(root, 'language/gym/catalog.json'), 'utf8')),
    gymSchema.required,
    'gym catalog',
  );
  assert.equal(gymCatalog.schemaVersion, 1);
  assertNonEmptyString(gymCatalog.title, 'gym.title');
  assertNonEmptyString(gymCatalog.description, 'gym.description');
  assert(Array.isArray(gymCatalog.exercises) && gymCatalog.exercises.length >= 1, 'gym.exercises must be non-empty');

  const exerciseRequired = gymSchema.properties.exercises.items.required;
  const caseRequired = gymSchema.$defs.testCase.required;
  const exerciseIds = new Set<string>();
  const exerciseSlugs = new Set<string>();

  for (const rawEx of gymCatalog.exercises) {
    const ex = assertRecordKeys<GymExercise>(rawEx, exerciseRequired, 'gym exercise');
    const id = assertNonEmptyString(ex.id, 'exercise.id', /^[a-z0-9.-]+$/);
    const slug = assertNonEmptyString(ex.slug, `exercise(${id}).slug`, /^[a-z0-9-]+$/);
    assert(!exerciseIds.has(id), `duplicate exercise id: ${id}`);
    assert(!exerciseSlugs.has(slug), `duplicate exercise slug: ${slug}`);
    exerciseIds.add(id);
    exerciseSlugs.add(slug);

    assertNonEmptyString(ex.title, `exercise(${id}).title`);
    assert(['drill', 'kata'].includes(ex.mode), `invalid exercise.mode on ${id}`);
    assert(['white', 'amber', 'emerald', 'obsidian'].includes(ex.belt), `invalid exercise.belt on ${id}`);
    assertNonEmptyString(ex.domain, `exercise(${id}).domain`);
    assertNonEmptyString(ex.subGroup, `exercise(${id}).subGroup`);
    assertRepoFileExists(assertNonEmptyString(ex.promptFile, `exercise(${id}).promptFile`), `exercise(${id}).promptFile`);
    assertRepoFileExists(assertNonEmptyString(ex.starterFile, `exercise(${id}).starterFile`), `exercise(${id}).starterFile`);
    assertRepoFileExists(assertNonEmptyString(ex.solutionFile, `exercise(${id}).solutionFile`), `exercise(${id}).solutionFile`);
    assert.equal(typeof ex.brokenStarterSyntax, 'boolean', `exercise(${id}).brokenStarterSyntax must be boolean`);
    assert(['compile-error', 'wrong-output'].includes(ex.expectedStarterFailure), `invalid expectedStarterFailure on ${id}`);

    assertStringArray(ex.hints, `exercise(${id}).hints`, 1, true);
    for (const docPath of assertStringArray(ex.relatedDocs, `exercise(${id}).relatedDocs`, 0, true)) {
      assertRepoFileExists(docPath, `exercise(${id}).relatedDocs`);
    }
    for (const relatedLesson of assertStringArray(ex.relatedLessons, `exercise(${id}).relatedLessons`, 0, true)) {
      assert(lessonIds.has(relatedLesson), `exercise(${id}) references unknown relatedLesson: ${relatedLesson}`);
    }

    for (const field of ['visibleCases', 'hiddenCases'] as const) {
      const cases = ex[field];
      assert(Array.isArray(cases) && cases.length >= 1, `exercise(${id}).${field} must have at least 1 case`);
      for (let i = 0; i < cases.length; i++) {
        const tc = assertRecordKeys<GymCase>(cases[i], caseRequired, `exercise(${id}).${field}[${String(i)}]`);
        assertNonEmptyString(tc.name, `exercise(${id}).${field}[${String(i)}].name`);
        assert.equal(typeof tc.stdin, 'string');
        assertStringArray(tc.args, `exercise(${id}).${field}[${String(i)}].args`);
        assert.equal(typeof tc.expectedStdout, 'string');
      }
    }
  }
});

test('compileLiteWithWasm, highlightLite, formatCodeView, and deriveLibraryTags support Unicode identifiers and keywords', async () => {
  const unicodeSource = [
    'io := import "core/io";',
    'کتاب := record { عنوان: String; صفحه: Int; };',
    'توضیح := fn(مورد: کتاب): String { مورد.عنوان };',
    'قفسه := [کتاب { عنوان = "الگوریتم", صفحه = 240 }];',
    'مورد := قفسه[0];',
    'io.outputLine(مورد.صفحه, توضیح(مورد));',
  ].join('\n');
  const compiled = await compileLiteWithWasm({ source: unicodeSource, file: 'unicode.lts', emit: 'wasm' });
  assert.equal(compiled.ok, true, compiled.stderr);
  const execRes = await runLiteWasm(compiled.bytes!, {});
  assert.equal(execRes.ok, true, execRes.error);
  assert.equal(execRes.stdout, '240 الگوریتم\n');

  const liteHtml = highlightLite('@حلقه loop قفسه as مورد { break @حلقه; }\nHdr := record #packed { x: Byte; };');
  assert(liteHtml.includes('<span class="tok-keyword">@حلقه</span>'));
  assert(liteHtml.includes('<span class="tok-keyword">#packed</span>'));
  assert(liteHtml.includes('<span class="tok-keyword">loop</span>'));
  assert(liteHtml.includes('قفسه'));
  assert(liteHtml.includes('مورد'));

  const codeView = formatCodeView([
    'export function main(): string {',
    '    const lite$out: string[] = [];',
    '    let lite_پیام: string = "سلام";',
    '    void lite_پیام;',
    '    lite$emit((lite_پیام) + "\\n");',
    '    return lite$out.join("");',
    '}',
  ].join('\n'), 'ts', 'program');
  assert(!codeView.includes('void lite_'));
  assert(codeView.includes('let پیام: string = "سلام";'));

  const unicodeTags = new Set(deriveLibraryTags({
    id: 'sample/unicode-scripts',
    slug: 'unicode-scripts',
    category: 'sample',
    badge: 'Sample',
    title: 'Unicode scripts & UTF-8',
    file: 'samples/programs/text/unicode-scripts.lts',
    source: 'text := import "type/string";\nپیام := "سلام";\n问候 := "你好";\nλέξη := "γεια";\nслово := "привет";\nբառ := "բարև";\nსიტყვა := "სალამი";\n',
    stdin: '',
    args: [],
  }, ['english', 'german', 'french']));

  for (const expected of [
    'unicode', 'utf8', 'language', 'script', 'char', 'character',
    'english', 'german', 'french', 'persian', 'chinese', 'greek',
    'russian', 'cyrillic', 'armenian', 'georgian',
  ]) {
    assert(unicodeTags.has(expected), `expected derived Unicode tag: ${expected}`);
  }
});

test('all Playground interactive, surface, animation, 3D, and game playSamples compile and execute frames post-opt', async () => {
  const checkedGroups = new Set(['play-art', 'play-animation', 'play-interactive', 'play-surface', 'play-audio', 'play-3d', 'play-games']);
  const targets = playSamples.filter((sample) => checkedGroups.has(sample.group));
  let interactiveCount = 0;
  try {
    const compiledList = await runCompilePoolTasks(
      targets.map((sample) => ({
        kind: 'compile' as const,
        source: readFileSync(join(root, sample.file), 'utf8'),
        file: sample.file,
        emit: 'wasm' as const,
      })),
    );
    for (let i = 0; i < targets.length; i += 1) {
      const sample = targets[i]!;
      const compiled = compiledList[i]!;
      assert.equal(compiled.ok, true, `${sample.id} (${sample.file}) wasm compile failed: ${compiled.stderr}`);
      assert(compiled.bytes !== null && compiled.bytes.length > 0, `${sample.id}: empty wasm bytes`);
      const runRes = await runLiteWasm(compiled.bytes, { interactiveSurface: true, stdin: sample.stdin, args: [...sample.args] });
      assert.equal(runRes.exitCode, 0, `${sample.id} (${sample.file}) runtime exit=${String(runRes.exitCode)}: ${runRes.stderr}`);
      if (runRes.play !== null) {
        interactiveCount += 1;
        const frame = runRes.play.frame();
        assert(frame.width > 0 && frame.height > 0, `${sample.id}: invalid play frame dimensions`);
        if (typeof runRes.play.update === 'function') runRes.play.update(16);
        if (typeof runRes.play.pointerDown === 'function') runRes.play.pointerDown(10, 10, 0);
        if (typeof runRes.play.pointerUp === 'function') runRes.play.pointerUp(10, 10, 0);
        if (typeof runRes.play.keyDown === 'function') runRes.play.keyDown('ArrowRight');
        if (typeof runRes.play.keyUp === 'function') runRes.play.keyUp('ArrowRight');
        runRes.play.stop();
      } else if (sample.group === 'play-art') {
        assert(runRes.staticFrame !== null && runRes.staticFrame.width > 0 && runRes.staticFrame.height > 0, `${sample.id}: expected static canvas output`);
      }
    }
  } finally {
    await closeCompilePool();
  }
  assert(interactiveCount >= 10, `expected at least 10 interactive/animated play samples, got ${String(interactiveCount)}`);
});
