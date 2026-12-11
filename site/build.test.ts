import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { academyClientJs } from './academy-state.ts';
import { buildSite, computeSampleCacheSalt, formatBuildInfo, parseBuildArgs } from './build.ts';
import { discoverDocsPayload } from './docs-pages.ts';
import { renderPage } from './chrome.ts';
import { formatCodeView } from './code-view.ts';
import {
  bindCodeModeButtons,
  bindLiteEditor,
  bindSplitPane,
  computeAutoIndent,
  computeCursorLineCol,
  computeOutdent,
  decodeSharePayload,
  decodeSharePayloadBest,
  encodeSharePayload,
  encodeSharePayloadBest,
  parseErrorLines,
  renderLineNumbersHtml,
} from './editor-client.ts';
import { heroSample, sampleGroups, showcaseSamples } from './groups.ts';
import { escapeHtml, highlightC, highlightLite, highlightTs, highlightWat } from './highlight.ts';
import { extractLiteUrisFromMarkdown, LiteAcademyGraph, parseLiteUri, relativeWebHref, rewriteLiteUriHtml, validateBuiltSiteReferences } from './lite-uri.ts';
import { createPlayStage, createWorkerClient, mapPointerToCell, renderFrameToImageData } from './play-stage.ts';
import { playGroups, playSamples } from './play-samples.ts';
import { renderPlaygroundClientScript } from './playground-client.ts';
import { renderCodeEditorBlock, renderCodeModeBar, renderGeneratedToolbar, renderSplitHandle } from './ui-blocks.ts';
import { seed as bootstrapSeed } from '../bootstrap/seed.ts';
import {
  checkTrackedSeedStdlibCompat,
  compileLiteWithWasm,
  computeCompilerSourceSha256,
  computeStdlibVfsSha256,
  getStdlibVfsFiles,
  getStdlibVfsSha256,
  inspectLiteWithWasm,
  isCompilerSourceMatchingSeed,
  resolveCompilerWasmPath,
  runLiteWasm,
  tryReadCachedHeadCompilerWasm,
} from './compile.ts';
import {
  closeCompilePool,
  resolveSiteWorkerCount,
  runCompilePoolTasks,
  type CompileTaskInput,
} from './compile-pool.ts';

const root = dirname(import.meta.dirname);

test('showcase sample groups and files are valid and unique', () => {
  const groupIds = new Set(sampleGroups.map(g => g.id));
  const sampleIds = new Set<string>();
  assert(groupIds.has(heroSample.group));

  for (const sample of showcaseSamples) {
    assert(!sampleIds.has(sample.id), `duplicate sample id: ${sample.id}`);
    sampleIds.add(sample.id);
    assert(groupIds.has(sample.group), `unknown group ${sample.group} for ${sample.id}`);
    assert(existsSync(resolve(root, sample.file)), `missing sample file: ${sample.file}`);
  }
  assert(sampleIds.has(heroSample.id), 'hero sample must be included in showcaseSamples');
});

test('syntax highlighter escapes HTML and marks keywords, strings, and comments', () => {
  assert.equal(escapeHtml('<a & "b">'), '&lt;a &amp; &quot;b&quot;&gt;');
  const liteHtml = highlightLite('/* hi */ fn(x: Int) { "ok" < 1 }');
  assert(liteHtml.includes('<span class="tok-comment">/* hi */</span>'));
  assert(liteHtml.includes('<span class="tok-keyword">fn</span>'));
  assert(liteHtml.includes('<span class="tok-type">Int</span>'));
  assert(liteHtml.includes('<span class="tok-string">&quot;ok&quot;</span>'));
  assert(liteHtml.includes('&lt;'));
  const modHtml = highlightLite('pub m := module { pub x := 1; }; pub t := module<W: Int> {}; module := 2;');
  assert(modHtml.includes('<span class="tok-keyword">pub</span> m <span class="tok-op">:=</span> <span class="tok-keyword">module</span> {'));
  assert(modHtml.includes('<span class="tok-keyword">pub</span> t <span class="tok-op">:=</span> <span class="tok-keyword">module</span>&lt;'));
  assert(modHtml.includes('}; module <span class="tok-op">:=</span>'));

  const tsHtml = highlightTs('const x: bigint = 1n;');
  assert(tsHtml.includes('<span class="tok-keyword">const</span>'));
  assert(tsHtml.includes('<span class="tok-type">bigint</span>'));

  const cHtml = highlightC('#include <stdio.h>\nint main(void) { return 0; }');
  assert(cHtml.includes('<span class="tok-keyword">#include &lt;stdio.h&gt;</span>'));
  assert(cHtml.includes('<span class="tok-type">int</span>'));
  assert(cHtml.includes('<span class="tok-keyword">return</span>'));
});

test('buildSite generates static pages and metadata in dist/site', async () => {
  const out = join(root, 'dist', 'site');
  if (!(process.env['LITE_SITE_PREBUILT'] === '1' && existsSync(join(out, 'index.html')) && existsSync(join(out, 'build.json')))) {
    await buildSite();
  }
  for (const rel of [
    'index.html',
    'style.css',
    'favicon.svg',
    'build.json',
    'link-graph.json',
    'search-index.json',
    'runtime/compiler.wasm',
    'runtime/wasm-runtime.js',
    'playground/compiler.wasm',
    'playground/wasm-runtime.js',
    'runtime/worker.js',
    'playground/worker.js',
    'runtime/stdlib.json',
    'playground/stdlib.json',
    'runtime/search.js',
    'runtime/snips.js',
    'runtime/academy.js',
    'runtime/play-stage.js',
    'playground/play-stage.js',
    'runtime/highlight.js',
    'runtime/code-view.js',
    'learn/index.html',
    'gym/index.html',
    'docs/index.html',
    'modules/index.html',
    'tools/index.html',
    'gallery/index.html',
    'playground/index.html',
  ]) {
    assert(existsSync(join(out, rel)), `missing generated site file: ${rel}`);
  }
  for (const legacyRel of [
    'runtime/compiler.js',
    'runtime/compiler-c.js',
    'runtime/strip-ts.js',
    'runtime/play-keepalive.js',
    'runtime/play-runtime.js',
    'playground/compiler.js',
    'playground/compiler-c.js',
    'playground/strip-ts.js',
    'playground/play-keepalive.js',
    'playground/play-runtime.js',
  ]) {
    assert(!existsSync(join(out, legacyRel)), `unexpected legacy asset emitted: ${legacyRel}`);
  }
  const searchIndex = JSON.parse(readFileSync(join(out, 'search-index.json'), 'utf8')) as Array<{ kind: string; title: string; href: string; keywords: string; subtitle: string; badge?: string }>;
  assert(searchIndex.length > showcaseSamples.length + 100);
  assert(searchIndex.some((entry) => entry.kind === 'module' && entry.href === 'modules/type/string.html'));
  assert(searchIndex.some((entry) => entry.kind === 'symbol' && entry.title === 'gfx/canvas.fillRect'));
  assert(searchIndex.some((entry) => entry.kind === 'tool' && entry.title === 'lite fmt'));
  const quickstartEntry = searchIndex.find(entry => entry.href === 'docs/design/start-here.html');
  assert(quickstartEntry !== undefined);
  assert(quickstartEntry.subtitle.includes('Quickstart, local setup'));
  assert.equal(quickstartEntry.badge, 'Guide');
  for (const sid of ['persian-bookshelf', 'unicode-scripts', 'utf8-char-inspector']) {
    const entry = searchIndex.find((e) => e.kind === 'gallery' && e.href === `playground/?sample=${sid}`);
    assert(entry, `missing search-index entry for ${sid}`);
    for (const kw of ['unicode', 'utf8', 'language', 'persian', 'char', 'character']) {
      assert(entry.keywords.includes(kw), `expected ${sid} search-index keywords to include ${kw}`);
    }
  }

  for (const modRel of [
    'modules/core/crypto.html',
    'modules/core/diag.html',
    'modules/core/file.html',
    'modules/type/int.html',
    'modules/core/io.html',
    'modules/type/list.html',
    'modules/core/path.html',
    'modules/core/process.html',
    'modules/core/source.html',
    'modules/core/test.html',
    'modules/type/string.html',
    'modules/core/time.html',
    'modules/media/audio.html',
    'modules/gfx/board.html',
    'modules/gfx/canvas.html',
  ]) {
    assert(existsSync(join(out, modRel)), `missing module detail page: ${modRel}`);
  }
  const modulesIndex = readFileSync(join(out, 'modules/index.html'), 'utf8');
  assert(modulesIndex.includes('Standard &amp; Play Modules'));
  assert(modulesIndex.includes('Module APIs are provisional.'));
  assert(modulesIndex.includes('href="core/io.html"><code>core/io</code></a> for input and output'));
  assert(modulesIndex.includes('href="../docs/handbook/imports-visibility-and-io.html">how imports work</a>'));
  assert(modulesIndex.includes('Browser + CLI'));
  assert(modulesIndex.includes('Lite Play'));
  assert(modulesIndex.includes('CLI / Host OS'));
  const coreTextHtml = readFileSync(join(out, 'modules/type/string.html'), 'utf8');
  assert(!coreTextHtml.includes('Host-backed'));
  assert(coreTextHtml.includes('<span class="tok-keyword">pub</span>'));
  assert(coreTextHtml.includes('Browser + CLI'));
  assert(coreTextHtml.includes('Used Across Lite Academy'));
  const coreIoHtml = readFileSync(join(out, 'modules/core/io.html'), 'utf8');
  assert(!coreIoHtml.includes('Host-backed'));
  assert(coreIoHtml.includes('Used in Showcases &amp; Gallery'));
  const coreTimeHtml = readFileSync(join(out, 'modules/core/time.html'), 'utf8');
  assert(coreTimeHtml.includes('Host-backed'));
  const coreProcessHtml = readFileSync(join(out, 'modules/core/process.html'), 'utf8');
  assert(coreProcessHtml.includes('CLI / Host OS'));
  const vectorHtml = readFileSync(join(out, 'modules/math/vector.html'), 'utf8');
  for (const [symbol, label] of [
    ['Vec2.of', 'Static type function'],
    ['Vec.from', 'Static type function'],
    ['Vec.dim', 'Property'],
    ['Vec.set', 'Instance type function'],
  ]) {
    const card = vectorHtml.split(`id="${symbol}"`)[1]?.split('</article>')[0];
    assert(card?.includes(`<span class="status-pill">${label}</span>`), `incorrect function kind for ${symbol}`);
  }
  const coreFileHtml = readFileSync(join(out, 'modules/core/file.html'), 'utf8');
  assert(coreFileHtml.includes('CLI / Host OS'));
  const extraCanvasHtml = readFileSync(join(out, 'modules/gfx/canvas.html'), 'utf8');
  assert(extraCanvasHtml.includes('Lite Play'));
  assert(extraCanvasHtml.includes('id="fillRect"'));
  assert(extraCanvasHtml.includes('Used in Showcases &amp; Gallery'));
  const coreListHtml = readFileSync(join(out, 'modules/type/list.html'), 'utf8');
  assert(coreListHtml.includes('Used Across Lite Academy'));
  assert(coreListHtml.includes('data-drawer-toggle="sidebar"'));
  assert(coreTextHtml.includes('utf8-roundtrip-count'));

  const toolsHtml = readFileSync(join(out, 'tools/index.html'), 'utf8');
  assert(toolsHtml.includes('./bin/lite run'));
  assert(toolsHtml.includes('./bin/lite fmt'));
  assert(toolsHtml.includes('editors/vscode'));
  assert(toolsHtml.includes('./bin/lite bootstrap verify'));
  assert(toolsHtml.includes('onCanvasUpdate'));
  assert(toolsHtml.includes('href="../docs/design/start-here.html#prepare-the-checkout">local setup</a>'));

  for (const docRel of [
    'docs/index.html',
    'docs/spec/index.html',
    'docs/handbook/single-page.html',
    'docs/handbook/overview-and-setup.html',
    'docs/handbook/bindings-and-mutability.html',
    'docs/handbook/numbers-operators-and-strings.html',
    'docs/handbook/conditionals-match-and-loops.html',
    'docs/handbook/tuples-arrays-lists-and-aliases.html',
    'docs/handbook/blocks-wiring-and-closures.html',
    'docs/handbook/imports-visibility-and-io.html',
    'docs/handbook/graphics-surfaces-and-play.html',
    'docs/handbook/math-vectors-and-matrices.html',
    'docs/handbook/data-structures-and-memory.html',
    'docs/handbook/native-c11-and-optimization.html',
    'docs/handbook/unions-fallibles-and-errors.html',
    'docs/handbook/interfaces-contexts-and-overloading.html',
    'docs/handbook/slices-simd-and-layout.html',
    'docs/handbook/comptime-defaults-and-variance.html',
    'docs/handbook/inline-parameterized-and-comptime-modules.html',
    'docs/handbook/resumables-async-and-flows.html',
    'docs/handbook/standard-abstract-io-and-contexts.html',
    'docs/design/overview.html',
    'docs/design/start-here.html',
    'docs/proposals/LP-0001-operation-specific-panic-recovery.html',
    'docs/compiler/overview.html',
    'docs/brand/overview.html',
    'docs/brand/name.html',
    'docs/brand/investigation.html',
    'brand/lite-wordmark.svg',
  ]) {
    assert(existsSync(join(out, docRel)), `missing docs page: ${docRel}`);
  }
  const docsIndex = readFileSync(join(out, 'docs/index.html'), 'utf8');
  assert(docsIndex.includes('class="btn btn-primary" href="design/start-here.html">Start here</a>'));
  assert(docsIndex.includes('href="design/tour.html">Take the syntax tour</a>'));
  assert(docsIndex.includes('href="../learn/">Tutorial</a>'));
  assert(docsIndex.includes('href="reference.html">Language Reference</a>'));
  assert(docsIndex.includes('href="../modules/">Library API</a>'));
  assert(docsIndex.includes('href="../gallery/#start-with-these">Samples</a>'));
  assert(docsIndex.includes('href="design/spec-overview.html">Specification</a>'));
  assert(docsIndex.includes('href="../tools/#cli">CLI reference</a>'));
  const languageReference = readFileSync(join(out, 'docs/reference.html'), 'utf8');
  assert.equal(languageReference.match(/class="portal-card reference-chapter"/g)?.length, 18);
  assert(languageReference.includes('href="handbook/numbers-operators-and-strings.html#utf-8-round-trip"'));
  assert(languageReference.includes('href="handbook/inline-parameterized-and-comptime-modules.html"'));
  assert(languageReference.includes('href="handbook/resumables-async-and-flows.html"'));
  assert(languageReference.includes('href="handbook/standard-abstract-io-and-contexts.html"'));
  const handbookSingle = readFileSync(join(out, 'docs/handbook/single-page.html'), 'utf8');
  assert(handbookSingle.includes('The Lite Handbook (Single-Page Edition)'));
  assert(handbookSingle.includes('All 18 Handbook chapters on one page'));
  assert(handbookSingle.includes('id="chapter-bindings-and-mutability"'));
  assert(handbookSingle.includes('id="chapter-inline-parameterized-and-comptime-modules"'));
  assert(handbookSingle.includes('id="chapter-resumables-async-and-flows"'));
  assert(handbookSingle.includes('id="chapter-standard-abstract-io-and-contexts"'));
  assert(handbookSingle.includes('Continue to <a href="#chapter-bindings-and-mutability"'));
  assert(handbookSingle.includes('Continue to <a href="#chapter-inline-parameterized-and-comptime-modules"'));
  assert(handbookSingle.includes('Continue to <a href="#chapter-resumables-async-and-flows"'));
  assert(handbookSingle.includes('Continue to <a href="#chapter-standard-abstract-io-and-contexts"'));
  assert(handbookSingle.includes('#h5-nominal-record-types--field-shorthand'));
  assert(handbookSingle.includes('data-play-href="../../playground/?piece=bindings-and-mutability-0"'));
  const bindingsHbHtml = readFileSync(join(out, 'docs/handbook/bindings-and-mutability.html'), 'utf8');
  assert(bindingsHbHtml.includes('data-play-href="../../playground/?piece=bindings-and-mutability-0"'));
  const playLibItems = JSON.parse(readFileSync(join(out, 'playground/library.json'), 'utf8')) as Array<{ category: string; slug: string }>;
  const libraryTargets = new Set(playLibItems.map(it => it.category + '=' + it.slug));
  for (const hbFile of [...readdirSync(join(out, 'docs/handbook')).filter(f => f.endsWith('.html')).map(f => join(out, 'docs/handbook', f))]) {
    const hbHtml = readFileSync(hbFile, 'utf8');
    const preMatches = [...hbHtml.matchAll(/<pre class="code-block"([^>]*)>/g)];
    for (const pm of preMatches) {
      if (pm[1]!.includes('data-runnable="true"')) {
        const hrefMatch = /data-play-href="([^"]+)"/.exec(pm[1]!);
        assert(hrefMatch, `missing data-play-href on runnable block in ${hbFile}`);
        const query = /\?(piece|example)=([a-z0-9-]+)/.exec(hrefMatch[1]!);
        assert(query && libraryTargets.has(query[1]! + '=' + query[2]!), `unmapped Playground target ${hrefMatch[1]} in ${hbFile}`);
      }
    }
  }
  const startHereHtml = readFileSync(join(out, 'docs/design/start-here.html'), 'utf8');
  assert(startHereHtml.includes('Docs</a> / Getting started'));
  assert(startHereHtml.includes('href="../../learn/getting-started/hello-lite.html" data-lite-kind="learn">Hello Lite</a>'));
  assert(startHereHtml.includes('id="prepare-the-checkout"'));
  assert(startHereHtml.includes('Open in Play &rarr;'));
  assert(startHereHtml.includes('href="../../playground/?sample=double-sum"'));
  assert(startHereHtml.includes('implementation-status.html#verified-examples'));
  assert(startHereHtml.includes('Verified example'));
  assert.doesNotMatch(bindingsHbHtml, /<a class="status-pill status-pill-shipped"[^>]*>Verified example<\/a>/);
  const stringsHbHtml = readFileSync(join(out, 'docs/handbook/numbers-operators-and-strings.html'), 'utf8');
  assert(stringsHbHtml.includes('aria-label="Documentation sections"'));
  assert(stringsHbHtml.includes('href="../../docs/reference.html">Language Reference</a>'));
  assert(stringsHbHtml.includes('href="../design/strings.html#string-properties"'));
  assert(stringsHbHtml.includes('implementation-status.html#verified-examples'));
  assert(stringsHbHtml.includes('showcase-strings-and-unicode'));
  const textModule = readFileSync(join(out, 'modules/type/string.html'), 'utf8');
  assert(textModule.includes('data-lite-kind="handbook">UTF-8 round trip</a>'));
  const supportHtml = readFileSync(join(out, 'docs/design/implementation-status.html'), 'utf8');
  assert(supportHtml.includes('id="verified-examples"'));
  const tourHtml = readFileSync(join(out, 'docs/design/tour.html'), 'utf8');
  assert(tourHtml.includes('href="../../playground/?case=mutable-accumulator"'));
  assert(tourHtml.includes('Open in Play &rarr;'));
  const modPkgHtml = readFileSync(join(out, 'docs/design/modules-and-packages.html'), 'utf8');
  assert(modPkgHtml.includes('data-runnable="false"'));
  assert(!modPkgHtml.includes('data-play-href='));
  const lpHtml = readFileSync(join(out, 'docs/proposals/LP-0001-operation-specific-panic-recovery.html'), 'utf8');
  assert(lpHtml.includes('Working Proposal'));
  const tuplesHbHtml = readFileSync(join(out, 'docs/handbook/tuples-arrays-lists-and-aliases.html'), 'utf8');
  assert(tuplesHbHtml.includes('<body class="docs-page"'));
  assert(tuplesHbHtml.includes('id="handbook-sidebar-filter"'));
  assert(tuplesHbHtml.includes('id="hb-toggle-topics"'));
  assert(tuplesHbHtml.includes('id="hb-progress-label"'));
  assert(tuplesHbHtml.includes('conditionals-match-and-loops.html#subjectless-boolean-match'));
  assert(tuplesHbHtml.includes('bindings-and-mutability.html#reserved-storage'));
  assert(tuplesHbHtml.includes('class="hb-roadmap"'));
  assert(tuplesHbHtml.includes('class="docs-pager-card'));
  assert(tuplesHbHtml.includes('data-pager-prev'));
  assert(tuplesHbHtml.includes('data-pager-next'));
  assert(tuplesHbHtml.includes('data-handbook-slug="tuples-arrays-lists-and-aliases"'));
  assert(tuplesHbHtml.includes('data-handbook-nav-slug="tuples-arrays-lists-and-aliases"'));
  assert(tuplesHbHtml.includes('data-runnable="true"'));
  assert(tuplesHbHtml.includes('class="md-heading-anchor"'));
  assert(tuplesHbHtml.includes('class="docs-crosslinks"'));
  const tocMatch = tuplesHbHtml.match(/<aside class="portal-toc"[\s\S]*?<\/aside>/);
  assert(tocMatch && tocMatch[0].includes('<code>'), 'expected inline code rendering inside handbook TOC');
  assert(tocMatch && !tocMatch[0].includes('`'), 'unexpected raw backtick inside handbook TOC');
  assert(tocMatch && !tocMatch[0].includes('Next Chapter'), 'redundant Next Chapter should be omitted from handbook TOC');
  const hbTreeMatch = tuplesHbHtml.match(/<div id="hb-nav-tree"[\s\S]*?<div class="hb-sidebar-foot">/);
  assert(hbTreeMatch && !hbTreeMatch[0].includes('Next Chapter'), 'redundant Next Chapter should be omitted from handbook sidebar topics');
  const designOverviewHtml = readFileSync(join(out, 'docs/design/overview.html'), 'utf8');
  assert(designOverviewHtml.includes('id="docs-sidebar-filter"'));
  assert(designOverviewHtml.includes('id="docs-sidebar-count"'));

  const collectHtml = (dir: string): string[] => {
    const outFiles: string[] = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) outFiles.push(...collectHtml(full));
      else if (entry.name.endsWith('.html')) outFiles.push(full);
    }
    return outFiles;
  };
  for (const htmlFile of [...collectHtml(join(out, 'docs')), ...collectHtml(join(out, 'learn')), ...collectHtml(join(out, 'gym')), ...collectHtml(join(out, 'modules'))]) {
    const content = readFileSync(htmlFile, 'utf8');
    assert(!content.includes(' data-md-href='), `unresolved data-md-href in ${htmlFile}`);
    assert(!content.includes(' data-lite-uri='), `unresolved data-lite-uri in ${htmlFile}`);
    assert(!content.includes('playground?'), `missing trailing slash before ? in playground href in ${htmlFile}`);
    const hrefRe = /href="([^"]+)"/g;
    for (let m = hrefRe.exec(content); m !== null; m = hrefRe.exec(content)) {
      const raw = m[1]!;
      if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('data:')) {
        continue;
      }
      const noFrag = raw.split('#')[0]!.split('?')[0]!;
      if (noFrag === '') continue;
      const resolvedTarget = resolve(dirname(htmlFile), noFrag);
      const fileCandidate = noFrag.endsWith('/') ? join(resolvedTarget, 'index.html') : resolvedTarget;
      assert(existsSync(fileCandidate), `broken local href "${raw}" in ${htmlFile}`);
    }
  }
  const learnIndex = readFileSync(join(out, 'learn/index.html'), 'utf8');
  assert(learnIndex.includes('0 / 32 completed'));
  assert(learnIndex.includes('Track 0 — Getting Started'));
  assert(learnIndex.includes('Track 7 — Standalone Project Tutorials'));
  assert(learnIndex.includes('Track 8 — Modern Systems: Slices, Interfaces, Fallibles &amp; Comptime'));
  assert(learnIndex.includes('id="learn-search"'));
  assert(learnIndex.includes('data-learn-env="play"'));
  for (const learnRel of [
    'learn/getting-started/hello-lite.html',
    'learn/foundations/bindings-and-mutability.html',
    'learn/control/subject-match-and-patterns.html',
    'learn/types/typed-maps.html',
    'learn/types/typed-sets.html',
    'learn/types/value-enums.html',
    'learn/types/records-and-patterns.html',
    'learn/modules/modules-and-visibility.html',
    'learn/tutorials/expression-evaluator.html',
    'learn/tutorials/text-manifest-digest.html',
    'learn/tutorials/orb-catcher-game.html',
    'learn/payloads/hello-lite.json',
    'learn/payloads/modules-and-visibility.json',
    'learn/payloads/orb-catcher-game.json',
  ]) {
    assert(existsSync(join(out, learnRel)), `missing learn artifact: ${learnRel}`);
  }
  const orbPage = readFileSync(join(out, 'learn/tutorials/orb-catcher-game.html'), 'utf8');
  assert(orbPage.includes('id="ln-canvas"'));
  assert(orbPage.includes('../../runtime/worker.js'));
  assert(orbPage.includes('../../runtime/play-stage.js'));
  assert(orbPage.includes('id="ln-editor-gutter"'));
  assert(orbPage.includes('id="ln-split"'));
  assert(orbPage.includes('id="ln-copy"'));
  assert(orbPage.includes('class="docs-crosslinks"'));
  const helloLearnHtml = readFileSync(join(out, 'learn/getting-started/hello-lite.html'), 'utf8');
  assert(helloLearnHtml.includes('id="ln-open-play" class="btn" href="../../playground/?piece=hello-lite"'));
  assert(helloLearnHtml.includes('href="../../docs/design/start-here.html#prepare-the-checkout" data-lite-kind="doc">local setup</a>'));

  const gymIndex = readFileSync(join(out, 'gym/index.html'), 'utf8');
  assert(gymIndex.includes('0 / 64 solved'));
  assert(gymIndex.includes('>Drills (31)</button>'));
  assert(gymIndex.includes('>Workouts (33)</button>'));
  assert(gymIndex.includes('Export JSON'));
  assert(gymIndex.includes('Import JSON'));
  assert(gymIndex.includes('id="gym-search"'));
  assert(gymIndex.includes('aria-label="Browse Gym exercises"'));
  assert(gymIndex.includes('class="gym-exercise-list"'));
  assert(gymIndex.includes('<summary>More filters</summary>'));
  assert(gymIndex.includes('data-filter-domain='));
  assert(!gymIndex.includes('42 browser-graded'));
  for (const gymRel of [
    'gym/drills/immutable-vs-var.html',
    'gym/drills/map-mut-grant.html',
    'gym/drills/set-mut-grant.html',
    'gym/drills/enum-exhaustive-match.html',
    'gym/drills/subject-match-guard.html',
    'gym/drills/record-shorthand-destructure.html',
    'gym/drills/named-tuple-and-array-destructure.html',
    'gym/workouts/word-frequency-counter.html',
    'gym/workouts/unique-visitor-count.html',
    'gym/workouts/traffic-signal-cycle.html',
    'gym/workouts/order-invoice-summary.html',
    'gym/workouts/ticket-pricing-router.html',
    'gym/workouts/expression-ast-eval.html',
    'gym/payloads/immutable-vs-var.json',
    'gym/payloads/expression-ast-eval.json',
  ]) {
    assert(existsSync(join(out, gymRel)), `missing gym artifact: ${gymRel}`);
  }
  const astDojo = readFileSync(join(out, 'gym/workouts/expression-ast-eval.html'), 'utf8');
  assert(astDojo.includes('Check all tests'));
  assert(astDojo.includes('aria-controls="gym-switcher" aria-expanded="false"'));
  assert(astDojo.includes('aria-controls="gym-scratch"'));
  assert(astDojo.includes('href="#gym-workbench-editor">Jump to the editor'));
  assert(astDojo.includes('../../runtime/worker.js'));
  assert(astDojo.includes('../../runtime/play-stage.js'));
  assert(astDojo.includes('class="md-prose doc-prose"'));
  assert(astDojo.includes('id="gym-editor-gutter"'));
  assert(astDojo.includes('id="gym-split"'));
  assert(astDojo.includes('id="gym-tab-scratch"'));
  assert(astDojo.includes('gym-sidebar'));
  assert(astDojo.includes('Reveal Reference Solution'));
  const drillDojo = readFileSync(join(out, 'gym/drills/immutable-vs-var.html'), 'utf8');
  assert(drillDojo.includes('<textarea id="gym-editor" class="pg-editor-input"'));
  assert.equal(drillDojo.match(/ id="gym-editor"/g)?.length, 1);
  assert(drillDojo.includes('<pre id="gym-editor-pre" class="pg-editor-pre"'));
  assert(drillDojo.includes('id="gym-open-play" class="pg-copy-btn" href="../../playground/?piece=gym-immutable-vs-var"'));
  assert(!drillDojo.includes('?draft=gym'));
  assert(!drillDojo.includes('class="pg-editor"'));
  assert(!drillDojo.includes('class="pg-pane"'));
  assert(!drillDojo.includes('class="pg-pane-head"'));
  const gallery = readFileSync(join(out, 'gallery/index.html'), 'utf8');
  assert(gallery.includes('<title>Gallery — Lite</title>'));
  assert(gallery.includes('class="gallery-jumps"'));
  assert(gallery.includes('id="start-with-these"'));
  assert(gallery.includes('href="../playground/?example=showcase-modules-and-visibility">Open in Play</a>'));
  assert(gallery.includes('Play &rarr;'));
  assert(gallery.includes('<details class="gallery-code">'));
  assert(!gallery.includes('<details class="gallery-code" open>'));
  const index = readFileSync(join(out, 'index.html'), 'utf8');
  assert(index.includes('is light.'));
  assert(index.includes('class="btn btn-primary" href="learn/getting-started/hello-lite.html">Run your first program</a>'));
  assert(index.includes('href="docs/design/start-here.html#prepare-the-checkout">Set up locally</a>'));
  assert(index.includes('run language/examples/foundations/io/double-sum.lts</span></code>'));
  assert(index.includes("printf</span> '7\\n5\\n' | "));
  assert.equal(index.match(/id="sample-double-sum"/g)?.length, 1);
  assert(index.includes('id="sample-type-aliases"'));
  assert(index.includes('Lite Academy'));
  assert(index.includes('Start Learning'));
  assert(index.includes('Enter Gym'));
  assert(index.includes('References &rarr;'));
  assert(index.includes('<meta name="color-scheme" content="light dark">'));
  const buildMeta = JSON.parse(readFileSync(join(out, 'build.json'), 'utf8')) as {
    samples: number;
    lessons: number;
    tutorials: number;
    gymExercises: number;
    docsPages: number;
    modules: number;
  };
  assert.equal(buildMeta.samples, showcaseSamples.length);
  assert.equal(buildMeta.lessons, 29);
  assert.equal(buildMeta.tutorials, 3);
  assert.equal(buildMeta.gymExercises, 64);
  const modulePages = readdirSync(join(out, 'modules'), { recursive: true })
    .filter((file): file is string => typeof file === 'string' && file !== 'index.html' && file.endsWith('.html'));
  assert.equal(buildMeta.modules, modulePages.length);
  assert(buildMeta.docsPages >= 200);
  assert(existsSync(join(out, 'docs/design/site-architecture.html')));
  assert(existsSync(join(out, 'docs/design/maps.html')));
  assert(existsSync(join(out, 'docs/design/sets.html')));
  assert(existsSync(join(out, 'modules/type/array.html')));
  assert(existsSync(join(out, 'modules/type/map.html')));
  assert(existsSync(join(out, 'modules/type/option.html')));
  assert(existsSync(join(out, 'modules/type/rc.html')));
  assert(existsSync(join(out, 'modules/type/set.html')));
  assert(existsSync(join(out, 'modules/type/simd.html')));
  assert(existsSync(join(out, 'modules/type/slice.html')));
  assert(existsSync(join(out, 'modules/type/soa.html')));
  assert(existsSync(join(out, 'modules/math/scalar.html')));
  assert(existsSync(join(out, 'modules/math/random.html')));
  assert(existsSync(join(out, 'modules/math/vector.html')));
  assert(existsSync(join(out, 'modules/math/geom.html')));
  assert(existsSync(join(out, 'modules/ds/arena.html')));
  assert(existsSync(join(out, 'modules/ds/spatial.html')));
  assert(existsSync(join(out, 'modules/data/json.html')));
  assert(existsSync(join(out, 'modules/data/csv.html')));
  assert(readFileSync(join(out, 'modules/type/array.html'), 'utf8').includes('Array.length'));
  assert(readFileSync(join(out, 'modules/type/list.html'), 'utf8').includes('List.pushBack'));
  assert(readFileSync(join(out, 'modules/type/string.html'), 'utf8').includes('String.trim'));
  const refReport = validateBuiltSiteReferences(out);
  assert.deepEqual(refReport.violations, []);
  assert(refReport.htmlFiles >= 300);
  assert(refReport.localLinksChecked >= 10000);
  assert(refReport.fragmentsChecked >= 5000);
  assert(refReport.searchEntriesChecked >= 2000);
  assert(refReport.graphNodesChecked >= 500);
  assert(refReport.graphEdgesChecked >= 3000);
  assert(index.includes('<meta name="description"'));
  assert(index.includes('Play &rarr;'));
  assert(!index.includes('Inspect generated TypeScript'));
  assert(index.includes('commit-hash'));
  assert(index.includes('title="Committed '));
  assert(index.includes('class="theme-toggle theme-toggle-shine"'));
  assert(index.includes('class="theme-icon icon-auto"'));
  assert(index.includes('class="theme-icon icon-sun"'));
  assert(index.includes('class="theme-icon icon-moon"'));
  assert(index.includes('Auto mode (system: '));
  assert(index.includes('class="quickstart-head"'));
  assert(index.includes('class="shell-line"'));
  assert(index.includes('id="quickstart-copy"'));
  assert(!index.includes('cd</span> LiteScript'));
  for (const navLabel of ['Overview', 'Learn', 'Gym', 'Docs', 'Modules', 'Tools', 'Gallery', 'Play']) {
    assert(index.includes(`>${navLabel}</a>`), `missing nav link ${navLabel}`);
  }
  assert(index.includes('id="site-search-btn"'));
  assert(index.includes('id="mobile-nav-toggle"'));
  assert(index.includes('class="nav-academy-group"'));
  assert(index.includes('id="academy-resume-bar"'));
  assert(index.includes('class="academy-pillar-grid"'));
  assert(index.includes('class="academy-ref-strip"'));
  assert(index.includes('runtime/search.js'));
  assert(index.includes('runtime/academy.js'));
  const searchJs = readFileSync(join(out, 'runtime', 'search.js'), 'utf8');
  assert(searchJs.includes('data-search-kind'));
  const academyJs = readFileSync(join(out, 'runtime', 'academy.js'), 'utf8');
  assert(academyJs.includes('window.LiteAcademy'));
  const styleCss = readFileSync(join(out, 'style.css'), 'utf8');
  assert(styleCss.includes('.theme-toggle.theme-toggle-shine'));
  assert(styleCss.includes('.shell-line::before'));
  assert(styleCss.includes('.quickstart-copy'));
  assert(!styleCss.includes('var(--bg-elev)'));
  assert(styleCss.includes('scroll-margin-top: 76px;'));
  assert(styleCss.includes('@media (max-width: 640px)'));
  assert(styleCss.includes('.pg-panel { min-height: 240px; }'));
  const playground = readFileSync(join(out, 'playground/index.html'), 'utf8');
  assert(playground.includes('playground-page'));
  assert(playground.includes('id="pg-workbench"'));
  assert(playground.includes('id="pg-split"'));
  assert(playground.includes('bindLiteEditor('));
  assert(playground.includes('bindCodeModeButtons('));
  assert(playground.includes('id="tab-console"'));
  assert(playground.includes('id="tab-canvas"'));
  assert(playground.includes('id="tab-output"'));
  assert(playground.includes('id="tab-generated"'));
  assert(playground.includes('id="tab-canvas" class="pg-tab" role="tab" data-tab="canvas" aria-selected="false" type="button">Canvas</button>'));
  assert(playground.includes('id="pg-canvas-empty"'));
  assert(!playground.includes('id="pg-fullscreen"'), 'duplicate inspector header fullscreen button must be removed');
  assert(!playground.includes('id="pg-canvas-try-scene"'), 'empty canvas must not include destructive code-overwriting buttons');
  assert(playground.includes('class="pg-twin-btn"'));
  assert(playground.includes('id="pg-share-modal"'));
  assert(playground.includes('id="pg-share-url"'));
  assert(playground.includes('id="pg-share-copy"'));
  assert(playground.includes('id="pg-sketches-tags"'));
  assert(playground.includes('class="pg-seg-group"'));
  assert(playground.includes('id="pg-console"'));
  assert(playground.includes('id="pg-eof"'));
  assert(playground.includes('id="pg-kill"'));
  assert(playground.includes('id="pg-output-cards"'));
  assert(playground.includes('id="pg-generated-code"'));
  assert(playground.includes('id="pg-format"'));
  assert(playground.includes('id="pg-engine"'));
  assert(playground.includes('id="gen-lang-tokens"'));
  assert(playground.includes('id="gen-lang-ast"'));
  assert(playground.includes('id="gen-lang-lmir"'));
  assert(playground.includes('id="gen-lang-lvm"'));
  assert(playground.includes('id="gen-lang-wat"'));
  assert(playground.includes('id="gen-lang-c"'));
  assert(playground.includes('id="gen-lang-h"'));
  assert(playground.includes('id="pg-lmir-preopt"'));
  assert(playground.includes('id="pg-download-ltbc"'));
  assert(playground.includes('id="pg-gen-meta"'));
  assert(playground.includes('id="pg-compiler-opts-btn"'));
  assert(playground.includes('id="pg-compiler-opts-modal"'));
  assert(playground.includes('id="pg-opts-reset"'));
  assert(existsSync(join(out, 'playground', 'coi-serviceworker.js')));
  assert(playground.includes('id="pg-compile"'));
  assert(playground.includes('id="pg-play"'));
  assert(playground.includes('id="pg-save-snip"'));
  assert(playground.includes('id="pg-sketches-btn"'));
  assert(playground.includes('id="pg-sketches-modal"'));
  assert(playground.includes('id="pg-sketches-cat-tabs"'));
  assert(playground.includes('data-cat="piece"'));
  assert(playground.includes('id="pg-copy"'));
  assert(index.includes('runtime/snips.js'));
  assert(existsSync(join(out, 'playground', 'library.json')));
  const lib = JSON.parse(readFileSync(join(out, 'playground', 'library.json'), 'utf8')) as Array<{ id: string; slug: string; category: string; sampleId?: string; tags?: string[] }>;
  const libCats = new Set(lib.map(item => item.category));
  for (const cat of ['sample', 'example', 'case', 'piece']) {
    assert(libCats.has(cat), `missing library.json category: ${cat}`);
  }
  const allTags = new Set(lib.flatMap(item => item.tags ?? []));
  for (const expectedTag of ['canvas', 'audio', 'play', 'input', 'output', 'unicode', 'utf8', 'persian', 'char', 'character', 'language']) {
    assert(allTags.has(expectedTag), `expected library.json to include tag: ${expectedTag}`);
  }
  const unicodeScriptsLib = lib.find(item => item.sampleId === 'unicode-scripts');
  assert(unicodeScriptsLib, 'missing unicode-scripts in playground/library.json');
  for (const expectedSearchTok of [
    'unicode', 'utf8', 'language', 'persian', 'english', 'german', 'french',
    'chinese', 'greek', 'russian', 'cyrillic', 'armenian', 'georgian', 'char', 'character',
  ]) {
    assert((unicodeScriptsLib.tags ?? []).includes(expectedSearchTok), `expected unicode-scripts library tags to include: ${expectedSearchTok}`);
  }
  const persianLib = lib.find(item => item.sampleId === 'persian-bookshelf');
  assert(persianLib && (persianLib.tags ?? []).includes('persian') && (persianLib.tags ?? []).includes('unicode'));
  const charInspectorLib = lib.find(item => item.sampleId === 'utf8-char-inspector');
  assert(charInspectorLib && (charInspectorLib.tags ?? []).includes('utf8') && (charInspectorLib.tags ?? []).includes('character'));
  for (const item of lib) {
    assert.match(item.slug, /^[a-z0-9._-]+$/, `invalid slug for ${item.id}: ${item.slug}`);
  }
  assert(lib.some(item => item.category === 'piece' && item.slug === 'hello-lite'));
  const editorClientJs = readFileSync(join(out, 'playground', 'editor-client.js'), 'utf8');
  assert(editorClientJs.includes('highlight(editor.value)'));
  assert(editorClientJs.includes("event.key === 'Tab'"));
  assert(playground.includes('id="pg-generated-code"'));
  assert(playground.includes('id="pg-share"'));
  assert(!playground.includes('id="pg-opt-level"'), 'redundant toolbar opt-level dropdown should be removed in favor of Options dialog');
  assert(playground.includes('id="pg-opts-preset"'));
  assert(playground.includes('<optgroup label="Development &amp; Debug">'));
  assert(playground.includes('<option value="7">-Odev (Fast dev/test)</option>'));
  assert(playground.includes('<option value="0">-O0 (Debug / unoptimized)</option>'));
  assert(playground.includes('<optgroup label="Balanced &amp; Speed">'));
  assert(playground.includes('<option value="1" selected>-O1 (Default balanced)</option>'));
  assert(playground.includes('<option value="2">-O2 (Peak speed &amp; full inline)</option>'));
  assert(playground.includes('<option value="3">-O3 (Aggressive + inline)</option>'));
  assert(playground.includes('<optgroup label="Compact Size">'));
  assert(playground.includes('<option value="4">-Os (Size-balanced / ABI-shared)</option>'));
  assert(playground.includes('<option value="6">-Oz (Ultra-compact / stack-erased)</option>'));
  assert(playground.includes('<optgroup label="Legacy">'));
  assert(playground.includes('<option value="5">-Oc (Legacy custom zero baseline)</option>'));
  assert(playground.includes('id="pg-opts-advanced"'));
  assert(playground.includes('Advanced <code>OptConfig</code> overrides'));
  assert(playground.includes('id="pg-opts-generics"') && playground.includes('--generics='));
  assert(playground.includes('id="pg-opts-inline"') && playground.includes('--inline='));
  assert(playground.includes('id="pg-opts-compact-c"') && playground.includes('--compact-c='));
  assert(playground.includes('id="pg-opts-icf"') && playground.includes('--icf='));
  assert(playground.includes('id="pg-opts-wasm-coalesce"') && playground.includes('--wasm-coalesce='));
  assert(playground.includes('Compile to WASM & C'));
  assert(!playground.includes('Compile to TS & C'), 'stale "Compile to TS & C" help text must be removed');
  assert(playground.includes('formatPipelineSizeReadout'));
  const workerJs = readFileSync(join(out, 'playground', 'worker.js'), 'utf8');
  assert(workerJs.includes("compileWithWasm("));
  assert(workerJs.includes("['--dump-lmir-pre', ...optFlags, '--root', '/project']"), 'lmir-pre inspect must forward optFlags');
  assert(playground.includes('id="pg-editor-gutter"'));
  assert(playground.includes('id="pg-canvas-theater"'));
  assert(playground.includes('id="pg-canvas-fullscreen"'));
  assert(playground.includes('id="mode-program"'));
  assert(playground.includes('id="mode-portable"'));
  assert(playground.includes('id="mode-full"'));
  assert(playground.includes('createWorkerClient("./worker.js"'));
  assert(readFileSync(join(out, 'playground', 'play-stage.js'), 'utf8').includes("new ctor(workerUrl, { type: 'module' })"));
  assert(existsSync(join(out, 'playground', 'code-view.js')));
  assert(existsSync(join(out, 'playground', 'editor-client.js')));
  assert(existsSync(join(out, 'runtime', 'editor-client.js')));
  assert(existsSync(join(out, 'playground', 'highlight.js')));
  assert(playground.includes('id="tab-canvas"'));
  assert(playground.includes('id="pg-pause"'));
  assert(playground.includes('id="pg-canvas-title"'));
  assert(playground.includes('id="pg-canvas-size"'));
  assert(playground.includes('id="pg-mute"'));
  assert(playground.includes('class="pg-sound-wave"'));
  assert(playground.includes('class="pg-sound-slash"'));
  assert(playground.includes('id="pg-fps"'));
  const sizePos = playground.indexOf('id="pg-canvas-size"');
  const fpsPos = playground.indexOf('id="pg-fps"');
  const mutePos = playground.indexOf('id="pg-mute"');
  assert(fpsPos > 0 && fpsPos < sizePos && sizePos < mutePos, 'canvas tools order must be fps · size · mute');
  for (const group of playGroups) {
    assert(gallery.includes(`id="group-${group.id}"`), `missing gallery play category ${group.id}`);
  }
  assert(gallery.includes('class="play-preview-svg"'), 'missing gallery SVG preview thumbnails');
  const stdlib = JSON.parse(readFileSync(join(out, 'playground', 'stdlib.json'), 'utf8')) as Record<string, unknown>;
  assert('gfx/canvas' in stdlib);
  assert('gfx/board' in stdlib);
  assert('gfx/camera' in stdlib);
  assert('gfx/scene' in stdlib);
  assert('math/transform' in stdlib);
  assert('ui/im' in stdlib);
  assert('media/audio' in stdlib);
  assert(existsSync(join(out, 'modules', 'ui', 'im.html')), 'missing modules/ui/im.html');
  assert(existsSync(join(out, 'modules', 'gfx', 'camera.html')), 'missing modules/gfx/camera.html');
  assert(existsSync(join(out, 'modules', 'gfx', 'scene.html')), 'missing modules/gfx/scene.html');
  assert(existsSync(join(out, 'modules', 'math', 'transform.html')), 'missing modules/math/transform.html');
  for (const sample of showcaseSamples) {
    assert(existsSync(join(out, 'playground', 'samples', `${sample.id}.json`)), `missing playground payload for ${sample.id}`);
  }
  assert(!playground.includes('id="pg-samples"'), 'playground should not render redundant sample <select> dropdown');
  for (const sample of playSamples) {
    assert(existsSync(join(out, 'playground', 'samples', `${sample.id}.json`)), `missing play payload for ${sample.id}`);
    assert(playground.includes(`"id":"${sample.id}"`), `missing playground sample metadata for ${sample.id}`);
    assert(gallery.includes(`sample-${sample.id}`), `missing gallery card for ${sample.id}`);
  }
  const buildInfo = JSON.parse(readFileSync(join(out, 'build.json'), 'utf8')) as { samples: number; shortCommit: string; timestamp: string; lightSwitchShine: boolean };
  assert.equal(buildInfo.samples, showcaseSamples.length);
  assert.equal(buildInfo.shortCommit.length, 12);
  assert(buildInfo.timestamp.length > 0);
  assert.equal(buildInfo.lightSwitchShine, true);
});

test('light-switch shine build flag defaults to active and can be disabled', () => {
  assert.deepEqual(parseBuildArgs([]), { lightSwitchShine: true });
  assert.deepEqual(parseBuildArgs(['--light-switch-shine']), { lightSwitchShine: true });
  assert.deepEqual(parseBuildArgs(['--light-switch-shine=true']), { lightSwitchShine: true });
  assert.deepEqual(parseBuildArgs(['--no-light-switch-shine']), { lightSwitchShine: false });
  assert.deepEqual(parseBuildArgs(['--light-switch-shine=false']), { lightSwitchShine: false });
  assert.throws(() => parseBuildArgs(['--unknown-flag']), /unknown site build flag/);

  const rev = { commit: '0123456789abcdef0123456789abcdef01234567', timestamp: '2026-12-03T00:00:00Z' };
  const enabledHtml = renderPage({
    title: 'Lite',
    basePath: '',
    active: 'home',
    repoUrl: 'https://example.com/lite',
    rev,
    body: '<p>ok</p>',
    lightSwitchShine: true,
  });
  assert(enabledHtml.includes('class="theme-toggle theme-toggle-shine"'));
  const disabledHtml = renderPage({
    title: 'Lite',
    basePath: '',
    active: 'home',
    repoUrl: 'https://example.com/lite',
    rev,
    body: '<p>ok</p>',
    lightSwitchShine: false,
  });
  assert(disabledHtml.includes('class="theme-toggle"'));
  assert(!disabledHtml.includes('theme-toggle-shine'));

  const buildInfoDisabled = JSON.parse(formatBuildInfo({
    commit: rev.commit,
    timestamp: rev.timestamp,
    samples: showcaseSamples.length,
    lessons: 1,
    tutorials: 1,
    gymExercises: 1,
    docsPages: 1,
    modules: 1,
    lightSwitchShine: false,
  })) as { shortCommit: string; lightSwitchShine: boolean };
  assert.equal(buildInfoDisabled.shortCommit, '0123456789ab');
  assert.equal(buildInfoDisabled.lightSwitchShine, false);
});

test('compileLiteWithWasm and runLiteWasm match showcase sample outputs end-to-end', async () => {
  const out = join(root, 'dist', 'site');
  const liveParityIds = new Set<string>([
    heroSample.id,
    showcaseSamples[0]!.id,
    showcaseSamples[Math.floor(showcaseSamples.length / 2)]!.id,
    showcaseSamples[showcaseSamples.length - 1]!.id,
  ]);
  const liveTargets: Array<{
    sample: (typeof showcaseSamples)[number];
    payload: { stdin?: string; args?: string[]; output: string; source?: string; wat?: string };
    source: string;
  }> = [];
  for (const sample of showcaseSamples) {
    const payload = JSON.parse(
      readFileSync(join(out, 'playground', 'samples', `${sample.id}.json`), 'utf8')
    ) as { stdin?: string; args?: string[]; output: string; source?: string; wat?: string };
    assert(typeof payload.source === 'string' && payload.source.length > 0, `expected source in sample payload for ${sample.id}`);
    assert.equal(typeof payload.output, 'string', `expected output string in sample payload for ${sample.id}`);
    assert.equal(typeof payload.wat, 'string', `expected wat string field in sample payload for ${sample.id}`);
    if (!liveParityIds.has(sample.id)) continue;
    liveTargets.push({ sample, payload, source: readFileSync(resolve(root, sample.file), 'utf8') });
  }
  const tasks: CompileTaskInput[] = [
    ...liveTargets.map((t) => ({
      kind: 'compile' as const,
      source: t.source,
      file: t.sample.file,
      emit: 'wasm' as const,
      opt: 'Odev',
    })),
    {
      kind: 'compile' as const,
      source: liveTargets[0]!.source,
      file: liveTargets[0]!.sample.file,
      emit: 'wat' as const,
    },
  ];
  const compiledResults = await runCompilePoolTasks(tasks);
  for (let i = 0; i < liveTargets.length; i += 1) {
    const { sample, payload } = liveTargets[i]!;
    const compiled = compiledResults[i]!;
    assert.equal(compiled.ok, true, compiled.stderr);
    assert(compiled.bytes && compiled.bytes.length > 0);
    const run = await runLiteWasm(compiled.bytes, {
      stdin: payload.stdin ?? '',
      args: payload.args ?? [],
      env: { LITE_CANVAS_HEADLESS: '1' },
    });
    assert.equal(run.ok, true, `${sample.id}: ${run.error || run.stderr}`);
    assert.equal(run.exitCode, 0);
    assert.equal(run.stdout, payload.output, `Direct WASM parity mismatch for ${sample.id}`);
  }
  const heroWat = compiledResults[liveTargets.length]!;
  assert.equal(heroWat.ok, true, heroWat.stderr);
  assert(heroWat.text.includes('(module'), 'expected WAT output for representative showcase sample');
  assert(liveTargets.length >= 2, `expected live end-to-end WASM verification on representative showcase slice, got ${liveTargets.length}`);
});

test('emitted playground compiler.wasm, wasm-runtime.js, and stdlib.json compile and run Lite code', async () => {
  const out = join(root, 'dist', 'site');
  const compilerWasmPath = join(out, 'playground', 'compiler.wasm');
  const runtimeUrl = pathToFileURL(join(out, 'playground', 'wasm-runtime.js')).href;
  const stdlib = JSON.parse(readFileSync(join(out, 'playground', 'stdlib.json'), 'utf8')) as Record<string, { path: string; display: string; identity: string; text: string }>;
  assert(existsSync(compilerWasmPath));
  assert(existsSync(join(out, 'playground', 'wasm-runtime.js')));
  assert('core/io' in stdlib);

  const rt = await import(runtimeUrl) as {
    validateWasm: (b: Uint8Array) => boolean;
    runCompilerWasm: (
      mod: Uint8Array,
      vfs: Map<string, Uint8Array>,
      argv: string[],
      opts?: Record<string, unknown>,
    ) => Promise<{ exitCode: number; stdout: string; stderr: string; files: Map<string, Uint8Array> }>;
    createDirectWasmSession: (b: Uint8Array, opts?: Record<string, unknown>) => Promise<{ ok: boolean; exitCode: number; stdout: string; stderr: string }>;
  };

  const sample = JSON.parse(readFileSync(join(out, 'playground', 'samples', 'double-sum.json'), 'utf8')) as { source: string; stdin: string; output: string };
  const enc = new TextEncoder();
  const vfs = new Map<string, Uint8Array>();
  for (const entry of Object.values(stdlib)) {
    vfs.set(`/project/${entry.path}`, enc.encode(entry.text));
  }
  vfs.set('/project/playground.lts', enc.encode(sample.source));

  const compilerBytes = new Uint8Array(readFileSync(compilerWasmPath));
  const compRes = await rt.runCompilerWasm(
    compilerBytes,
    vfs,
    ['compiler.wasm', '--emit=wasm', '--root', '/project', '/project/playground.lts', '-o', '/project/out.wasm'],
    { cwd: '/project' },
  );
  assert.equal(compRes.exitCode, 0, compRes.stderr);
  const outWasm = compRes.files.get('/project/out.wasm');
  assert(outWasm && outWasm.length > 0 && rt.validateWasm(outWasm));

  const execRes = await rt.createDirectWasmSession(outWasm, { stdin: sample.stdin });
  assert.equal(execRes.ok, true, execRes.stderr);
  assert.equal(execRes.exitCode, 0);
  assert.equal(execRes.stdout, sample.output);
});

test('emitted playground worker.js compiles and runs edited Lite code', async () => {
  const out = join(root, 'dist', 'site');
  const workerPath = join(out, 'playground', 'worker.js');
  const stdlibPath = join(out, 'playground', 'stdlib.json');
  const compilerWasmPath = join(out, 'playground', 'compiler.wasm');
  assert(existsSync(workerPath));
  assert(existsSync(join(out, 'playground', 'wasm-runtime.js')));
  assert(existsSync(compilerWasmPath));

  const messages: Array<{ id: number; ok: boolean; wat?: string; wasmBytes?: Uint8Array | null; c?: string; stdout?: string; stderr: string }> = [];
  let waiter: (() => void) | undefined;
  const prevSelf = (globalThis as unknown as { self?: unknown }).self;
  const prevFetch = globalThis.fetch;

  const mockSelf: { onmessage?: (e: { data: unknown }) => Promise<void>; postMessage: (msg: { id: number; ok: boolean; wat?: string; wasmBytes?: Uint8Array | null; c?: string; stdout?: string; stderr: string }) => void } = {
    postMessage(msg) {
      messages.push(msg);
      waiter?.();
    },
  };
  (globalThis as unknown as { self: unknown }).self = mockSelf;
  globalThis.fetch = (async (url: string | URL) => {
    const target = String(url);
    if (target.endsWith('stdlib.json')) {
      return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(stdlibPath, 'utf8')) };
    }
    if (target.endsWith('compiler.wasm')) {
      const buf = readFileSync(compilerWasmPath);
      return { ok: true, status: 200, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
    }
    return { ok: false, status: 404 };
  }) as unknown as typeof fetch;

  try {
    await import(pathToFileURL(workerPath).href);
    assert(typeof mockSelf.onmessage === 'function');

    const send = async (data: unknown) => {
      const done = new Promise<void>((resolve) => { waiter = resolve; });
      await mockSelf.onmessage!({ data });
      await done;
      return messages.at(-1)!;
    };

    const runRes = await send({
      id: 1,
      action: 'run',
      source: 'io := import "core/io";\nio.outputLine(21 * 2);',
      stdin: '',
      args: [],
    });
    assert.equal(runRes.id, 1);
    assert.equal(runRes.ok, true);
    assert(runRes.wat?.includes('(module'));
    assert(runRes.wasmBytes && runRes.wasmBytes.length > 0);
    assert.equal(runRes.stdout, '42\n');
    assert.equal(runRes.stderr, '');

    const cRes = await send({
      id: 2,
      action: 'compile-c',
      source: 'io := import "core/io";\nio.outputLine(21 * 2);',
      stdin: '',
      args: [],
    });
    assert.equal(cRes.id, 2);
    assert.equal(cRes.ok, true);
    assert(cRes.c?.includes('#include <stdio.h>'));
    assert(cRes.c?.includes('int main(void)') || cRes.c?.includes('int main(int argc, char **argv)'));

    const playCSrc = [
      'canvas := import "gfx/canvas";',
      'ctx := canvas.play(16, 12, "WorkerC");',
      'helper := fn(v: Int): Int { v + 1 };',
      'onCanvasUpdate := fn(dt: Float): Int #export("__lite_play_onCanvasUpdate") {',
      '  canvas.clear(canvas.rgb(helper(1), 2, 3));',
      '  0',
      '};',
    ].join('\n');
    const playCRes = await send({
      id: 201,
      action: 'compile-c',
      source: playCSrc,
      stdin: '',
      args: [],
    });
    assert.equal(playCRes.id, 201);
    assert.equal(playCRes.ok, true);
    assert.match(playCRes.c ?? '', /static\s+(?:LT_UNUSED\s+)?int64_t\s+lt_fn_helper\(/);
    assert.match(playCRes.c ?? '', /\bint64_t\s+__lite_play_onCanvasUpdate\(/);
    assert(!(playCRes.c ?? '').includes('litePlayKeepalive99'), 'worker compile-c leaked litePlayKeepalive99');

    const playBothRes = await send({
      id: 202,
      action: 'compile',
      source: playCSrc,
      stdin: '',
      args: [],
    });
    assert.equal(playBothRes.id, 202);
    assert.equal(playBothRes.ok, true);
    assert(playBothRes.wat?.includes('(module'));
    assert.match(playBothRes.c ?? '', /static\s+(?:LT_UNUSED\s+)?int64_t\s+lt_fn_helper\(/);
    assert.match(playBothRes.c ?? '', /\bint64_t\s+__lite_play_onCanvasUpdate\(/);
    assert(!(playBothRes.c ?? '').includes('litePlayKeepalive99'), 'worker compile action leaked litePlayKeepalive99');

    const errRes = await send({
      id: 3,
      action: 'compile',
      source: 'io := import "core/io";\nio.outputLine(unknownVar);',
      stdin: '',
      args: [],
    });
    assert.equal(errRes.id, 3);
    assert.equal(errRes.ok, false);
    assert(errRes.stderr.includes('unknownVar'));

    const staticRes = await send({
      id: 4,
      action: 'run',
      source: [
        'canvas := import "gfx/canvas";',
        'ctx := canvas.create(width = 8, height = 6, title = "Static");',
        'canvas.clear(canvas.rgba(10, 20, 30, 128));',
        'canvas.setPixel(2, 3, canvas.rgb(255, 0, 0));',
      ].join('\n'),
      stdin: '',
      args: [],
    }) as unknown as {
      ok: boolean;
      play: unknown;
      canvas: { width: number; height: number; title: string; rgba?: Uint8Array | null } | null;
    };
    assert.equal(staticRes.ok, true);
    assert.equal(staticRes.play, null);
    assert(staticRes.canvas !== null && staticRes.canvas.rgba instanceof Uint8Array);
    assert.equal(staticRes.canvas.width, 8);
    assert.equal(staticRes.canvas.height, 6);
    assert.equal(staticRes.canvas.title, 'Static');
    assert.equal(staticRes.canvas.rgba[0], 10);
    assert.equal(staticRes.canvas.rgba[1], 20);
    assert.equal(staticRes.canvas.rgba[2], 30);
    assert.equal(staticRes.canvas.rgba[(3 * 8 + 2) * 4 + 0], 255);

    const playRes = await send({
      id: 5,
      action: 'run',
      source: [
        'audio := import "media/audio";',
        'canvas := import "gfx/canvas";',
        'ctx := canvas.play(width = 16, height = 12, title = "Live");',
        'bg := canvas.rgb(0, 0, 0);',
        'var x := 1;',
        'onCanvasInit := fn(): Unit #export("__lite_play_onCanvasInit") { canvas.clear(bg); }',
        'onCanvasUpdate := fn(dt: Float): Int #export("__lite_play_onCanvasUpdate") { voidDt := dt; canvas.clear(bg); canvas.setPixel(x, 2, canvas.rgb(255, 255, 255)); 0 }',
        'onCanvasKeyDown := fn(key: String): Unit #export("__lite_play_onCanvasKeyDown") { if key == "ArrowRight" { x += 1; audio.tone(440, 100, 20); } }',
        'onCanvasPointerDown := fn(col: Int, row: Int, button: Int): Unit #export("__lite_play_onCanvasPointerDown") { voidBtn := button; canvas.setPixel(col, row, canvas.rgba(0, 255, 0, 180)); audio.tone(523, 80, 15); }',
      ].join('\n'),
      stdin: '',
      args: [],
    }) as unknown as {
      ok: boolean;
      play: { width: number; height: number; title: string; hasUpdate: boolean; status: number; rgba?: Uint8Array | null } | null;
      tones: number[];
    };
    assert.equal(playRes.ok, true);
    assert(playRes.play !== null);
    assert.equal(playRes.play.width, 16);
    assert.equal(playRes.play.height, 12);
    assert.equal(playRes.play.hasUpdate, true);
    assert.equal(playRes.play.status, 0);

    const stepRes = await send({ id: 6, action: 'step', dt: 0.016 }) as unknown as {
      ok: boolean;
      action: string;
      status: number;
      frame: { rgba?: Uint8Array | null };
    };
    assert.equal(stepRes.ok, true);
    assert.equal(stepRes.action, 'step');
    assert.equal(stepRes.status, 0);
    assert(stepRes.frame.rgba instanceof Uint8Array);
    assert.equal(stepRes.frame.rgba[(2 * 16 + 1) * 4 + 0], 255);

    const keyRes = await send({ id: 7, action: 'keydown', key: 'ArrowRight' }) as unknown as {
      ok: boolean;
      tones: number[];
    };
    assert.equal(keyRes.ok, true);
    assert.deepEqual(keyRes.tones, [440, 100, 20]);

    const ptrRes = await send({ id: 8, action: 'pointerdown', x: 5, y: 4, button: 0 }) as unknown as {
      ok: boolean;
      frame: { rgba?: Uint8Array | null };
      tones: number[];
    };
    assert.equal(ptrRes.ok, true);
    assert(ptrRes.frame.rgba instanceof Uint8Array);
    assert(ptrRes.frame.rgba[(4 * 16 + 5) * 4 + 1]! > 150);
    assert.deepEqual(ptrRes.tones, [523, 80, 15]);

    await mockSelf.onmessage!({ data: { action: 'stop' } });

    const aliasRes = await send({
      id: 9,
      action: 'run',
      source: [
        'canvas := import "gfx/canvas";',
        'ctx := canvas.play(width = 4, height = 4, title = "Alias");',
        'canvas_onUpdate := fn(dt: Float): Int #export("__lite_play_canvas_onUpdate") { voidDt := dt; canvas.clear(canvas.rgb(1, 2, 3)); 0 }',
      ].join('\n'),
      stdin: '',
      args: [],
    }) as unknown as { ok: boolean; play: { hasUpdate: boolean; rgba?: Uint8Array | null } | null };
    assert.equal(aliasRes.ok, true);
    assert.equal(aliasRes.play?.hasUpdate, true);
    const aliasStep = await send({ id: 10, action: 'step', dt: 0.016 }) as unknown as {
      ok: boolean;
      frame: { rgba?: Uint8Array | null };
    };
    assert.equal(aliasStep.ok, true);
    assert(aliasStep.frame.rgba instanceof Uint8Array);
    assert.deepEqual([aliasStep.frame.rgba[0], aliasStep.frame.rgba[1], aliasStep.frame.rgba[2]], [1, 2, 3]);
    await mockSelf.onmessage!({ data: { action: 'stop' } });

    const surfStaticRes = await send({
      id: 11,
      action: 'run',
      source: [
        'color := import "gfx/color";',
        'surf := import "gfx/surface";',
        'win := surf.Surface.open("StaticSurf", 4, 4);',
        'win.clear(color.Color.RED);',
        'win.present();',
        'win.close();',
      ].join('\n'),
      stdin: '',
      args: [],
    }) as unknown as {
      ok: boolean;
      play: unknown;
      canvas: { width: number; height: number; title: string; rgba?: Uint8Array } | null;
    };
    assert.equal(surfStaticRes.ok, true);
    assert.equal(surfStaticRes.play, null);
    assert(surfStaticRes.canvas !== null && surfStaticRes.canvas.rgba instanceof Uint8Array);
    assert.equal(surfStaticRes.canvas.width, 4);
    assert.equal(surfStaticRes.canvas.height, 4);
    assert.equal(surfStaticRes.canvas.title, 'StaticSurf');
    assert.equal(surfStaticRes.canvas.rgba[0], 255);
    assert.equal(surfStaticRes.canvas.rgba[1], 0);
    assert.equal(surfStaticRes.canvas.rgba[3], 255);

    const surfRunRes = await send({
      id: 11,
      action: 'run',
      source: [
        'color := import "gfx/color";',
        'surf := import "gfx/surface";',
        'win := surf.Surface.open("LiveSurf", 8, 6);',
        'var x := 1.0;',
        'win.run(fn(inp: surf.FrameInput): Bool {',
        '  if not inp.open { return false; }',
        '  if inp.key == "ArrowRight" { x = x + 2.0; win.playTone(660, 50, 30); }',
        '  if inp.key == "q" { return false; }',
        '  win.clear(color.Color.BLACK);',
        '  win.fillRect(surf.Rect.of(x, 1.0, 2.0, 2.0), color.Color.GREEN);',
        '  x = x + 1.0;',
        '  true',
        '});',
        'win.close();',
      ].join('\n'),
      stdin: '',
      args: [],
    }) as unknown as {
      ok: boolean;
      play: { width: number; height: number; title: string; hasUpdate: boolean; status: number; rgba?: Uint8Array } | null;
      tones: number[];
    };
    assert.equal(surfRunRes.ok, true);
    assert(surfRunRes.play !== null && surfRunRes.play.rgba instanceof Uint8Array);
    assert.equal(surfRunRes.play.width, 8);
    assert.equal(surfRunRes.play.height, 6);
    assert.equal(surfRunRes.play.hasUpdate, true);
    assert.equal(surfRunRes.play.status, 0);
    assert.equal(surfRunRes.play.rgba[((1 * 8) + 1) * 4 + 1], 255);

    const surfStepRes = await send({ id: 12, action: 'step', dt: 0.016 }) as unknown as {
      ok: boolean;
      status: number;
      frame: { rgba?: Uint8Array };
    };
    assert.equal(surfStepRes.ok, true);
    assert.equal(surfStepRes.status, 0);
    assert(surfStepRes.frame.rgba instanceof Uint8Array);
    assert.equal(surfStepRes.frame.rgba[((1 * 8) + 2) * 4 + 1], 255);

    const surfKeyRes = await send({ id: 13, action: 'keydown', key: 'ArrowRight' }) as unknown as {
      ok: boolean;
      frame: { rgba?: Uint8Array };
      tones: number[];
    };
    assert.equal(surfKeyRes.ok, true);
    assert(surfKeyRes.frame.rgba instanceof Uint8Array);
    assert.equal(surfKeyRes.frame.rgba[((1 * 8) + 5) * 4 + 1], 255);
    assert.deepEqual(surfKeyRes.tones, [660, 50, 30]);

    await mockSelf.onmessage!({ data: { action: 'stop' } });

    const cvShowRes = await send({
      id: 14,
      action: 'run',
      source: [
        'cv := import "gfx/canvas";',
        '_c := cv.create(width = 4, height = 4, title = "ShowPixel");',
        'cv.clear(cv.rgb(10, 20, 30));',
        'cv.setPixel(1, 0, cv.rgb(255, 0, 0));',
        'cv.setPixel(2, 0, cv.rgb(0, 255, 0));',
        'cv.unsetPixel(2, 0);',
        'cv.show();',
      ].join('\n'),
      stdin: '',
      args: [],
    }) as unknown as {
      ok: boolean;
      play: unknown;
      canvas: { width: number; height: number; title: string; rgba?: Uint8Array } | null;
    };
    assert.equal(cvShowRes.ok, true);
    assert.equal(cvShowRes.play, null);
    assert(cvShowRes.canvas !== null && cvShowRes.canvas.rgba instanceof Uint8Array);
    assert.equal(cvShowRes.canvas.width, 12);
    assert.equal(cvShowRes.canvas.height, 12);
    assert.equal(cvShowRes.canvas.title, 'ShowPixel');
    // Pixel (1, 0) scaled 3x -> x=3, y=0 is red
    assert.equal(cvShowRes.canvas.rgba[(3) * 4 + 0], 255);
    assert.equal(cvShowRes.canvas.rgba[(3) * 4 + 1], 0);
    // Pixel (2, 0) was unset back to bg (10, 20, 30) -> x=6, y=0
    assert.equal(cvShowRes.canvas.rgba[(6) * 4 + 0], 10);
    assert.equal(cvShowRes.canvas.rgba[(6) * 4 + 1], 20);
    assert.equal(cvShowRes.canvas.rgba[(6) * 4 + 2], 30);

    const cvStartRes = await send({
      id: 15,
      action: 'run',
      source: [
        'cv := import "gfx/canvas";',
        '_c := cv.play(width = 4, height = 4, title = "StartPixel");',
        'var x := 0;',
        'cv.start(fn(dt: Float): Int {',
        '  _d := dt;',
        '  cv.clear(cv.rgb(0, 0, 0));',
        '  cv.setPixel(x, 0, cv.rgb(0, 255, 0));',
        '  x = x + 1;',
        '  0',
        '});',
      ].join('\n'),
      stdin: '',
      args: [],
    }) as unknown as {
      ok: boolean;
      play: { width: number; height: number; hasUpdate: boolean; rgba?: Uint8Array } | null;
    };
    assert.equal(cvStartRes.ok, true);
    assert(cvStartRes.play !== null && cvStartRes.play.rgba instanceof Uint8Array);
    assert.equal(cvStartRes.play.hasUpdate, true);
    // Pixel (0, 0) -> green
    assert.equal(cvStartRes.play.rgba[1], 255);

    const cvStepRes = await send({ id: 16, action: 'step', dt: 0.016 }) as unknown as {
      ok: boolean;
      frame: { rgba?: Uint8Array };
    };
    assert.equal(cvStepRes.ok, true);
    assert(cvStepRes.frame.rgba instanceof Uint8Array);
    // Pixel (1, 0) scaled 3x -> x=3 -> green
    assert.equal(cvStepRes.frame.rgba[3 * 4 + 1], 255);
    await mockSelf.onmessage!({ data: { action: 'stop' } });

    const stdinRes = await send({
      id: 60,
      action: 'play',
      source: 'io := import "core/io";\nname := io.inputLine();\nio.outputLine("Hi " + name);',
      stdin: 'Lite\n',
      args: [],
    }) as unknown as { ok: boolean; stdout: string };
    assert.equal(stdinRes.ok, true);
    assert.equal(stdinRes.stdout, 'Hi Lite\n');

    const vfsWriteRes = await send({
      id: 61,
      action: 'play',
      source: 'fs := import "core/file";\n_w := fs.writeText("out.json", "{\\"ok\\":true}");\n',
      stdin: '',
      args: [],
    }) as unknown as { ok: boolean; files?: Array<{ path: string; size: number; isText: boolean; textPreview?: string }> };
    assert.equal(vfsWriteRes.ok, true);
    assert(Array.isArray(vfsWriteRes.files) && vfsWriteRes.files.length === 1);
    assert.equal(vfsWriteRes.files[0]!.path, 'out.json');
    assert.equal(vfsWriteRes.files[0]!.isText, true);
    assert.equal(vfsWriteRes.files[0]!.textPreview, '{"ok":true}');

    const watCompRes = await send({
      id: 62,
      action: 'compile',
      source: 'io := import "core/io";\nio.outputLine(42);\n',
      stdin: '',
      args: [],
      optLevel: 6,
      compilerFlags: ['--icf=on', '--wasm-coalesce=on'],
    }) as unknown as { ok: boolean; wat: string; c: string; wasmByteLength: number; cByteLength: number };
    assert.equal(watCompRes.ok, true);
    assert(watCompRes.wat.includes('(module'), 'expected WAT output from compile action');
    assert(watCompRes.c.includes('lt_entry_main'), 'expected v2 C11 output from compile action');
    assert(watCompRes.wasmByteLength > 0, 'expected emitted wasmByteLength from compile action');
    assert(watCompRes.cByteLength > 0, 'expected emitted cByteLength from compile action');

    const lmirPreDev = await send({
      id: 63,
      action: 'inspect',
      view: 'lmir-pre',
      source: 'io := import "core/io";\nanswerVal := 42;\nio.outputLine(answerVal);\n',
      optLevel: 7,
      compilerFlags: ['--generics=mono'],
    }) as unknown as { ok: boolean; text: string };
    assert.equal(lmirPreDev.ok, true);
    assert(lmirPreDev.text.includes('lmir') || lmirPreDev.text.includes('fn '), 'expected lmir-pre output with optFlags');

    const modPayload = JSON.parse(readFileSync(join(out, 'learn/payloads/modules-and-visibility.json'), 'utf8')) as {
      source: string;
      output: string;
      extraModules: Record<string, unknown>;
    };
    const modRes = await send({
      id: 10,
      action: 'run',
      source: modPayload.source,
      stdin: '',
      args: [],
      extraModules: modPayload.extraModules,
    }) as unknown as { ok: boolean; stdout?: string; stderr: string };
    assert.equal(modRes.ok, true, modRes.stderr);
    assert.equal(modRes.stdout, modPayload.output);

    const gradePass = await send({
      id: 11,
      action: 'grade',
      source: 'io := import "core/io";\nn := io.inputInt();\nio.outputLine(n * 2);',
      cases: [
        { name: 'vis-5', stdin: '5\n', args: [], expectedStdout: '10\n', hidden: false },
        { name: 'hid-neg3', stdin: '-3\n', args: [], expectedStdout: '-6\n', hidden: true },
      ],
    }) as unknown as {
      ok: boolean;
      action: string;
      allPassed: boolean;
      results: Array<{ passed: boolean; hidden: boolean; expectedStdout?: string; actualStdout?: string }>;
    };
    assert.equal(gradePass.ok, true);
    assert.equal(gradePass.action, 'grade');
    assert.equal(gradePass.allPassed, true);
    assert.equal(gradePass.results.length, 2);
    assert.equal(gradePass.results[0]?.passed, true);
    assert.equal(gradePass.results[0]?.expectedStdout, '10\n');
    assert.equal(gradePass.results[0]?.actualStdout, '10\n');
    assert.equal(gradePass.results[1]?.passed, true);
    assert.equal(gradePass.results[1]?.hidden, true);
    assert(!('expectedStdout' in (gradePass.results[1] ?? {})));
    assert(!('actualStdout' in (gradePass.results[1] ?? {})));

    const gradeFail = await send({
      id: 12,
      action: 'grade',
      source: 'io := import "core/io";\nn := io.inputInt();\nio.outputLine(n * 2);',
      cases: [
        { name: 'vis-wrong', stdin: '5\n', args: [], expectedStdout: '99\n', hidden: false },
      ],
    }) as unknown as { ok: boolean; allPassed: boolean; results: Array<{ passed: boolean; actualStdout?: string }> };
    assert.equal(gradeFail.ok, true);
    assert.equal(gradeFail.allPassed, false);
    assert.equal(gradeFail.results[0]?.passed, false);
    assert.equal(gradeFail.results[0]?.actualStdout, '10\n');

    const gradeErr = await send({
      id: 13,
      action: 'grade',
      source: 'io := import "core/io";\nio.outputLine(nope);',
      cases: [
        { name: 'vis-err', stdin: '', args: [], expectedStdout: '0\n', hidden: false },
      ],
    }) as unknown as { ok: boolean; allPassed: boolean; stderr: string };
    assert.equal(gradeErr.ok, false);
    assert.equal(gradeErr.allPassed, false);
    assert(gradeErr.stderr.includes('nope'));
  } finally {
    (globalThis as unknown as { self?: unknown }).self = prevSelf;
    globalThis.fetch = prevFetch;
  }
});

test('formatCodeView filters WAT and C output for Program, Portable, and Full modes', async () => {
  const out = join(root, 'dist', 'site');
  const sample = JSON.parse(readFileSync(join(out, 'playground', 'samples', 'scan-arithmetic.json'), 'utf8')) as { source: string };
  const watRes = await compileLiteWithWasm({ source: sample.source, file: 'scan-arithmetic.lts', emit: 'wat' });
  assert.equal(watRes.ok, true, watRes.stderr);

  const programWat = formatCodeView(watRes.text, 'wat', 'program');
  assert(programWat.includes('(func'));
  assert.equal(formatCodeView(watRes.text, 'wat', 'full'), watRes.text);

  const sampleTs = [
    'declare const process: { exit(code: number): never };',
    'export function main(): string {',
    '    let lite$out = "";',
    '    function liteFn$lib$core$int$Int__checkedAdd(a: bigint, b: bigint): bigint { return a + b; }',
    '    function liteFn_isDigit(ch: string): boolean { return ch >= "0"; }',
    '    const lite_line = "1+2";',
    '    return lite$out;',
    '}',
  ].join('\n');
  const programTs = formatCodeView(sampleTs, 'ts', 'program');
  assert(!programTs.includes('declare const process'));
  assert(!programTs.includes('liteFn$lib$core$int$Int__checkedAdd'));
  assert(!programTs.includes('let lite$out = "";'));
  assert(programTs.includes('function isDigit('));
  assert(programTs.includes('const line'));
  const portableTs = formatCodeView(sampleTs, 'ts', 'portable');
  assert(portableTs.includes('export function main'));
  assert.equal(formatCodeView(sampleTs, 'ts', 'full'), sampleTs);

  const sampleC = [
    '#include <stdio.h>',
    'static const size_t lt_int_lines[] = {0, 10};',
    'static const char *lt_int_source = "a.lts:";',
    'int main(void) {',
    '    int64_t lite_x = INT64_C(42);',
    '    (void)lite_x;',
    '    return 0;',
    '}',
  ].join('\n');
  const programC = formatCodeView(sampleC, 'c', 'program');
  assert(!programC.includes('#include'));
  assert(!programC.includes('(void)lite_x;'));
  assert(programC.startsWith('int main(void) {'));
  assert(programC.includes('int64_t x = INT64_C(42);'));

  const portableC = formatCodeView(sampleC, 'c', 'portable');
  assert(portableC.includes('#include <stdio.h>'));
  assert(!portableC.includes('(void)lite_x;'));
  assert(portableC.includes('int64_t lite_x = INT64_C(42);'));
  assert.equal(formatCodeView(sampleC, 'c', 'full'), sampleC);
});

test('formatCodeView simplifies Program identifiers without collisions on TS and C', () => {
  const tsSource = [
    'declare const process: { exit(code: number): never };',
    'function liteFn$left$util$tag(): string { return "L"; }',
    'function liteFn$right$util$tag(): string { return "R"; }',
    'export function main(lite$write?: (text: string) => void): string {',
    '    let lite$out = "";',
    '    function lite$emit(text: string): void {',
    '        if (lite$write === undefined) lite$out += text;',
    '        else lite$write(text);',
    '    }',
    '    void lite$emit;',
    '    const lite$m$left$util$val = 10n;',
    '    void lite$m$left$util$val;',
    '    const lite$m$right$util$val = 20n;',
    '    void lite$m$right$util$val;',
    '    function liteFn$left$util$tag(): string { return "L"; }',
    '    void liteFn$left$util$tag;',
    '    const lite_x = 1n;',
    '    const lite_x_2 = 2n;',
    '    const lite_class = 3n;',
    '    const lite_Number = 4n;',
    '    const lite_pair = { x: lite_x, y: 1n };',
    '    {',
    '        const lite_x$2 = 5n;',
    '        const lite_msg = "lite_x liteFn_foo lt_s2_x";',
    '        lite$emit((lite_x$2 + lite_x_2 + lite_class + lite_Number + lite_pair.x + lite$m$left$util$val + lite$m$right$util$val).toString() + liteFn$left$util$tag() + liteFn$right$util$tag() + lite_msg + "\\n");',
    '    }',
    '    return lite$out.join("");',
    '}',
  ].join('\n');

  const tsProgram = formatCodeView(tsSource, 'ts', 'program');
  assert(!tsProgram.includes('lite$m$left$util$val = 10n'));
  assert(!tsProgram.includes('lite$m$right$util$val = 20n'));
  assert(tsProgram.includes('const x = 1n;'));
  assert(tsProgram.includes('const x_2 = 2n;'));
  assert(tsProgram.includes('const x_3 = 5n;'));
  assert(tsProgram.includes('const class_2 = 3n;'));
  assert(tsProgram.includes('const Number_2 = 4n;'));
  assert(tsProgram.includes('const pair = { x: x, y: 1n };'));
  assert(tsProgram.includes('const msg = "lite_x liteFn_foo lt_s2_x";'));
  assert(tsProgram.includes('util$val + util$val_2'));
  assert(tsProgram.includes('util$tag() + util$tag_2()'));
  assert(tsProgram.includes('pair.x'));

  const tsPortable = formatCodeView(tsSource, 'ts', 'portable');
  assert(tsPortable.includes('const lite$m$left$util$val = 10n;'));
  assert(tsPortable.includes('const lite_x = 1n;'));
  assert(tsPortable.includes('const lite_x$2 = 5n;'));

  const cSource = [
    '#include <stdio.h>',
    'static int64_t lite_divide_int(int64_t left, int64_t right, size_t at) { (void)at; return left / right; }',
    'static const char *lite_concat(const char *left, const char *right) { (void)left; return right; }',
    'int main(void) {',
    '    int status = 0;',
    '    int64_t lt_m_left_s_util__val = INT64_C(10);',
    '    (void)lt_m_left_s_util__val;',
    '    int64_t lt_m_right_s_util__val = INT64_C(20);',
    '    (void)lt_m_right_s_util__val;',
    '    int64_t lite_x = INT64_C(1);',
    '    int64_t lite_x_2 = INT64_C(2);',
    '    int64_t lite_double = INT64_C(3);',
    '    int64_t lite_status = INT64_C(4);',
    '    int64_t lite_printf = INT64_C(5);',
    '    {',
    '        int64_t lt_s2_x = INT64_C(6);',
    '        const char *lite_msg = "lite_x liteFn_foo lt_s2_x";',
    '        const char *lite_concat = lite_concat("a", lite_msg);',
    '        printf("%" PRId64 "%s\\n", lite_divide_int(lt_s2_x + lite_x_2 + lite_double + lite_status + lite_printf + lt_m_left_s_util__val + lt_m_right_s_util__val, 2, 10), lite_concat);',
    '    }',
    '    return status;',
    '}',
  ].join('\n');

  const cProgram = formatCodeView(cSource, 'c', 'program');
  assert(!cProgram.includes('lt_m_left_s_util__val ='));
  assert(!cProgram.includes('lt_m_right_s_util__val ='));
  assert(cProgram.includes('int64_t x = INT64_C(1);'));
  assert(cProgram.includes('int64_t x_2 = INT64_C(2);'));
  assert(cProgram.includes('int64_t x_3 = INT64_C(6);'));
  assert(cProgram.includes('int64_t double_2 = INT64_C(3);'));
  assert(cProgram.includes('int64_t status_2 = INT64_C(4);'));
  assert(cProgram.includes('int64_t printf_2 = INT64_C(5);'));
  assert(cProgram.includes('util_val + util_val_2'));
  assert(cProgram.includes('"lite_x liteFn_foo lt_s2_x"'));
  assert(cProgram.includes('lite_divide_int(x_3'));

  const cDivHelperOnly = [
    'int main(void) {',
    '    int status = 0;',
    '    int64_t lite_a = lite_divide_int(INT64_C(6), INT64_C(2), 10);',
    '    (void)lite_a;',
    '    const char *lite_b = lite_concat("x", "y");',
    '    (void)lite_b;',
    '    return status;',
    '}',
  ].join('\n');
  const cHelperProgram = formatCodeView(cDivHelperOnly, 'c', 'program');
  assert(cHelperProgram.includes('int64_t a = lite_divide_int('));
  assert(cHelperProgram.includes('const char *b = lite_concat('));

  const cPortable = formatCodeView(cSource, 'c', 'portable');
  assert(cPortable.includes('int64_t lt_m_left_s_util__val = INT64_C(10);'));
  assert(cPortable.includes('int64_t lt_s2_x = INT64_C(6);'));

  const cWithUserFns = [
    '#include <stdio.h>',
    'static int64_t lt_m_foo__bar;',
    'static int64_t lite_total;',
    'static int64_t lt_fn__doubleIt(int64_t lite_n);',
    'static int64_t lt_fn__doubleIt(int64_t lite_n) {',
    '    (void)lite_n;',
    '    return lite_n * INT64_C(2);',
    '}',
    'int main(void) {',
    '    int status = 0;',
    '#line 1 "lib/foo.lt"',
    '    lt_s_123 lt_m_foo__bar = lt_fn_foo__make();',
    '    (void)lt_m_foo__bar;',
    '    lite_total = lt_fn__doubleIt(INT64_C(21));',
    '    (void)lite_total;',
    '    return status;',
    '}',
  ].join('\n');
  const userFnProgramC = formatCodeView(cWithUserFns, 'c', 'program');
  assert(userFnProgramC.includes('static int64_t total;'));
  assert(userFnProgramC.includes('static int64_t doubleIt(int64_t n) {'));
  assert(!userFnProgramC.includes('lt_fn__doubleIt'));
  assert(!userFnProgramC.includes('lt_m_foo__bar ='));
  assert(!userFnProgramC.includes('lib/foo.lt'));
  assert(!userFnProgramC.includes('(void)n;'));
  assert(!userFnProgramC.includes('(void)total;'));
  assert(!userFnProgramC.includes('(void)lite_'));
});

test('playground inline module initializes without TDZ or ReferenceError', async () => {
  const html = readFileSync(join(root, 'dist', 'site', 'playground', 'index.html'), 'utf8');
  const scriptMatch = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert(scriptMatch, 'missing playground inline module script');
  const scriptBody = (scriptMatch[1] ?? '')
    .replace(/^\s*import\s+\{[^}]+\}\s+from\s+"\.\/code-view\.js";\s*/m, '')
    .replace(/^\s*import\s+\{[^}]+\}\s+from\s+"\.\/editor-client\.js";\s*/m, '')
    .replace(/^\s*import\s+\{[^}]+\}\s+from\s+"\.\/highlight\.js";\s*/m, '')
    .replace(/^\s*import\s+\{[^}]+\}\s+from\s+"\.\/play-stage\.js";\s*/m, '');

  const makeEl = (id = '') => {
    const attrs = new Map<string, string>();
    const classes = new Set<string>();
    const listeners = new Map<string, Array<(ev: unknown) => void>>();
    const el = {
      id,
      value: '',
      hidden: false,
      disabled: false,
      className: '',
      type: '',
      textContent: '',
      innerHTML: '',
      title: '',
      width: 320,
      height: 200,
      scrollTop: 0,
      scrollHeight: 0,
      scrollLeft: 0,
      selectionStart: 0,
      selectionEnd: 0,
      dataset: { tab: 'console', mode: 'program', lang: 'ts' } as Record<string, string>,
      style: { setProperty() {} },
      children: [] as unknown[],
      appendChild(child: unknown) { this.children.push(child); return child; },
      classList: {
        add(c: string) { classes.add(c); },
        remove(c: string) { classes.delete(c); },
        contains(c: string) { return classes.has(c); },
        toggle(c: string, force?: boolean) {
          const next = force ?? !classes.has(c);
          if (next) classes.add(c); else classes.delete(c);
          return next;
        },
      },
      setAttribute(k: string, v: string) { attrs.set(k, String(v)); },
      getAttribute(k: string) { return attrs.get(k) ?? null; },
      addEventListener(type: string, fn: (ev: unknown) => void) {
        const list = listeners.get(type) ?? [];
        list.push(fn);
        listeners.set(type, list);
      },
      trigger(type: string, ev: unknown = {}) {
        for (const fn of listeners.get(type) ?? []) fn(ev);
      },
      focus() {},
      click() {},
      setSelectionRange() {},
      closest() { return makeEl('closest'); },
      querySelector() { return makeEl('qs'); },
      querySelectorAll() { return []; },
      getBoundingClientRect() { return { left: 0, top: 0, width: 640, height: 400 }; },
      getContext() {
        return {
          createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          putImageData() {},
        };
      },
      setPointerCapture() {},
      hasPointerCapture() { return false; },
      releasePointerCapture() {},
      setRangeText() {},
    };
    return el;
  };

  const els = new Map<string, ReturnType<typeof makeEl>>();
  const docEl = {
    body: makeEl('body'),
    getElementById(id: string) {
      let el = els.get(id);
      if (!el) { el = makeEl(id); els.set(id, el); }
      return el;
    },
    createElement(tag: string) { return makeEl(tag); },
    createTextNode(text: string) { return { textContent: String(text) }; },
    addEventListener() {},
    querySelector() { return makeEl('doc-qs'); },
    querySelectorAll(sel: string) {
      if (sel === '.pg-tab') return ['console', 'canvas', 'output', 'generated'].map(tab => {
        const el = this.getElementById(`tab-${tab}`);
        el.dataset = { tab };
        return el;
      });
      if (sel === '.code-lang-btn') return ['wat', 'c'].map(lang => {
        const el = this.getElementById(`gen-lang-${lang}`);
        el.dataset = { lang };
        return el;
      });
      if (sel === '.code-mode-btn') return ['program', 'portable', 'full'].map(mode => {
        const el = this.getElementById(`mode-${mode}`);
        el.dataset = { mode };
        return el;
      });
      return [];
    },
  };

  const sampleJsonPath = join(root, 'dist', 'site', 'playground', 'samples');
  const firstSampleId = showcaseSamples[0]!.id;
  const replacedUrls: string[] = [];
  const storedSnips: Array<{ id: string; title: string; code: string; stdin: string; args: string; origin: string }> = [];
  const mockWin = {
    location: { href: `https://example.test/playground/?sample=${firstSampleId}`, search: `?sample=${firstSampleId}`, hash: '' },
    history: {
      replaceState(_state: unknown, _title: string, url: URL | string) {
        replacedUrls.push(String(url));
      },
    },
    localStorage: { getItem: () => null, setItem() {} },
    LiteSnips: {
      list: () => storedSnips,
      get: (id: string) => storedSnips.find(s => s.id === id) ?? null,
      saveNew: (d: { title: string; code: string; stdin?: string; args?: string; origin?: string }) => {
        const entry = {
          id: '019335a1-0000-7000-8000-000000000001',
          title: d.title,
          code: d.code,
          stdin: d.stdin ?? '',
          args: d.args ?? '',
          origin: d.origin ?? 'playground',
        };
        storedSnips.unshift(entry);
        return entry;
      },
      update: (id: string, p: { title?: string; code?: string; stdin?: string; args?: string }) => {
        const hit = storedSnips.find(s => s.id === id);
        if (!hit) return null;
        if (p.title !== undefined) hit.title = p.title;
        if (p.code !== undefined) hit.code = p.code;
        if (p.stdin !== undefined) hit.stdin = p.stdin;
        if (p.args !== undefined) hit.args = p.args;
        return hit;
      },
      remove: () => false,
      clear: () => { storedSnips.length = 0; },
    },
    navigator: {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    setTimeout,
    clearTimeout,
  };

  const sandbox = {
    bindCodeModeButtons,
    bindLiteEditor,
    bindSplitPane,
    encodeSharePayload,
    encodeSharePayloadBest,
    decodeSharePayload,
    decodeSharePayloadBest,
    createPlayStage,
    createWorkerClient,
    formatCodeView,
    highlightLite,
    highlightWat,
    highlightC,
    document: docEl,
    window: mockWin,
    navigator: mockWin.navigator,
    URL,
    URLSearchParams,
    Map,
    Set,
    Array,
    Number,
    String,
    Boolean,
    Math,
    Object,
    Promise,
    Error,
    BigInt,
    Uint8ClampedArray,
    Uint32Array,
    performance: { now: () => 0 },
    requestAnimationFrame: mockWin.requestAnimationFrame,
    cancelAnimationFrame: mockWin.cancelAnimationFrame,
    setTimeout,
    clearTimeout,
    Worker: class { addEventListener() {} postMessage() {} },
    fetch: async (url: string) => {
      const m = String(url).match(/\/([^/]+\.json)$/);
      const sampleFile = m?.[1];
      if (sampleFile !== undefined && existsSync(join(sampleJsonPath, sampleFile))) {
        return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(join(sampleJsonPath, sampleFile), 'utf8')) };
      }
      return { ok: false, status: 404 };
    },
  };

  runInNewContext(`(async () => {\n${scriptBody}\n})()`, sandbox);
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal(els.get('pg-pause')?.getAttribute('aria-pressed'), 'false');
  const saveBtn = els.get('pg-save-snip');
  const resetBtnEl = els.get('pg-reset');
  const editor = els.get('pg-editor');
  assert(saveBtn && resetBtnEl && editor);
  assert.equal(saveBtn.hidden, true, 'Save button should stay hidden when editor matches loaded sample');
  assert.equal(resetBtnEl.hidden, true, 'Reset button should stay hidden when editor matches loaded sample');
  editor.value += '\n/* edited */\n';
  editor.trigger('input');
  assert.equal(saveBtn.hidden, false, 'Save button should appear once code is modified');
  assert.equal(resetBtnEl.hidden, false, 'Reset button should appear once code is modified');
  saveBtn.trigger('click');
  assert.equal(saveBtn.hidden, true, 'Save button should hide again right after saving');
  assert.equal(resetBtnEl.hidden, true, 'Reset button should hide again right after saving');
  assert.equal(storedSnips.length, 1);
  assert(
    replacedUrls.at(-1)?.includes('?snip=019335a1-0000-7000-8000-000000000001'),
    `expected URL to switch to saved UUIDv7 snip, got ${replacedUrls.at(-1)}`,
  );
  const urlCountBeforeShare = replacedUrls.length;
  els.get('pg-share')?.trigger('click');
  assert.equal(replacedUrls.length, urlCountBeforeShare, 'Share button must open dialog instead of mutating browser URL');
  assert.equal(els.get('pg-share-modal')?.hidden, false, 'Share dialog should open on Share click');
  assert(els.get('pg-share-url')?.value.includes('#code='), `expected share dialog URL to contain #code=, got ${els.get('pg-share-url')?.value}`);
});

test('shared UI blocks and editor client bind highlighting, scroll sync, Tab indentation, and mode buttons', () => {
  const blockHtml = renderCodeEditorBlock({
    textareaId: 'demo-editor',
    ariaLabel: 'Demo editor',
    preId: 'demo-pre',
    preCodeId: 'demo-code',
    minHeight: '290px',
    initialSource: 'x := 1 < 2',
    initialHtml: highlightLite('x := 1 < 2'),
  });
  assert(blockHtml.includes('class="pg-editor-wrap" style="min-height: 290px;"'));
  assert(blockHtml.includes('<pre id="demo-pre" class="pg-editor-pre" aria-hidden="true"><code id="demo-code">'));
  assert(blockHtml.includes('<textarea id="demo-editor" class="pg-editor-input" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Demo editor">x := 1 &lt; 2</textarea>'));

  const modesHtml = renderCodeModeBar({ id: 'demo-modes', buttonIdPrefix: 'demo-' });
  assert(modesHtml.includes('id="demo-modes" class="code-modes" hidden'));
  assert(modesHtml.includes('id="demo-program"'));
  assert(modesHtml.includes('data-mode="portable" aria-pressed="false"'));
  assert(modesHtml.includes('id="demo-full"'));

  const genToolbarHtml = renderGeneratedToolbar({ id: 'demo-gen', buttonIdPrefix: 'demo-' });
  assert(genToolbarHtml.includes('id="gen-lang-wat"'));
  assert(genToolbarHtml.includes('id="gen-lang-c"'));
  assert(genToolbarHtml.includes('id="demo-program"'));
  assert(genToolbarHtml.includes('id="demo-portable"'));
  assert(genToolbarHtml.includes('id="demo-full"'));

  const listeners = new Map<string, Array<(ev: unknown) => void>>();
  const preParent = { scrollTop: 0, scrollLeft: 0 };
  const preCode = { innerHTML: '', parentElement: preParent };
  const editor = {
    value: 'x := 1',
    scrollTop: 0,
    scrollLeft: 0,
    selectionStart: 6,
    selectionEnd: 6,
    setRangeText(rep: string, s: number, e: number) {
      this.value = this.value.slice(0, s) + rep + this.value.slice(e);
      this.selectionStart = s + rep.length;
      this.selectionEnd = this.selectionStart;
    },
    addEventListener(type: string, fn: (ev: unknown) => void) {
      const list = listeners.get(type) ?? [];
      list.push(fn);
      listeners.set(type, list);
    },
  };
  const emit = (type: string, ev: unknown = {}) => {
    for (const fn of listeners.get(type) ?? []) fn(ev);
  };

  let runs = 0;
  let shiftRuns = 0;
  let inputs: Array<[string, boolean]> = [];
  const ctrl = bindLiteEditor({
    editor,
    preCode,
    highlight: highlightLite,
    indent: '    ',
    onInput: (src, fromTab) => { inputs.push([src, fromTab]); },
    onRun: () => { runs += 1; },
    onShiftRun: () => { shiftRuns += 1; },
  });

  ctrl.setValue('a := 10');
  assert(preCode.innerHTML.includes('10'));
  editor.scrollTop = 42;
  editor.scrollLeft = 12;
  emit('scroll');
  assert.equal(preParent.scrollTop, 42);
  assert.equal(preParent.scrollLeft, 12);

  editor.selectionStart = 7;
  editor.selectionEnd = 7;
  let prevented = false;
  emit('keydown', { key: 'Tab', preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(editor.value, 'a := 10    ');
  assert.deepEqual(inputs, [['a := 10    ', true]]);

  emit('keydown', { key: 'Enter', metaKey: true, preventDefault() {} });
  emit('keydown', { key: 'Enter', ctrlKey: true, shiftKey: true, preventDefault() {} });
  assert.equal(runs, 1);
  assert.equal(shiftRuns, 1);

  const modeClicks = new Map<string, () => void>();
  const modeAttrs = new Map<string, Record<string, string>>();
  const buttons = ['program', 'portable', 'full'].map(mode => ({
    dataset: { mode },
    setAttribute(k: string, v: string) {
      const rec = modeAttrs.get(mode) ?? {};
      rec[k] = v;
      modeAttrs.set(mode, rec);
    },
    addEventListener(type: string, fn: () => void) {
      if (type === 'click') modeClicks.set(mode, fn);
    },
  }));
  let selectedMode = 'program';
  bindCodeModeButtons({ buttons, onChange: (m) => { selectedMode = m; } });
  modeClicks.get('portable')?.();
  assert.equal(selectedMode, 'portable');
  assert.equal(modeAttrs.get('portable')?.['aria-pressed'], 'true');
  assert.equal(modeAttrs.get('program')?.['aria-pressed'], 'false');
});

test('runtime/snips.js manages UUIDv7 localStorage sketches and enhances doc code blocks', () => {
  const snipsPath = join(root, 'dist', 'site', 'runtime', 'snips.js');
  const snipsJs = readFileSync(snipsPath, 'utf8');
  const storage = new Map<string, string>();
  const createdBars: Array<{ className: string; buttons: Array<{ tagName: string; href: string; textContent: string; className: string; click: () => void }> }> = [];

  const mockPre = {
    tagName: 'PRE',
    textContent: 'io := import "core/io";\nio.outputLine("Hi!");\n',
    dataset: {} as Record<string, string>,
    previousElementSibling: { tagName: 'H2', textContent: 'Your First Program' },
    parentElement: { tagName: 'DIV', previousElementSibling: null, querySelector: () => null, parentElement: { tagName: 'MAIN' } },
    getAttribute: (name: string) => (name === 'data-lang' ? 'lite' : null),
    closest: (sel: string) => (sel.includes('.doc-prose') ? { tagName: 'DIV' } : null),
    insertAdjacentElement: (_pos: string, bar: { className: string; buttons: Array<{ tagName: string; href: string; textContent: string; className: string; click: () => void }> }) => {
      createdBars.push(bar);
    },
  };

  const mockBuiltinPre = {
    tagName: 'PRE',
    textContent: 'course := "LiteLang";\n',
    dataset: {} as Record<string, string>,
    previousElementSibling: { tagName: 'H2', textContent: 'Immutable Bindings' },
    parentElement: { tagName: 'DIV', previousElementSibling: null, querySelector: () => null, parentElement: { tagName: 'MAIN' } },
    getAttribute: (name: string) => {
      if (name === 'data-lang') return 'lite';
      if (name === 'data-runnable') return 'true';
      if (name === 'data-play-href') return '../../playground/?piece=bindings-and-mutability-0';
      return null;
    },
    closest: (sel: string) => (sel.includes('.doc-prose') ? { tagName: 'DIV' } : null),
    insertAdjacentElement: (_pos: string, bar: { className: string; buttons: Array<{ tagName: string; href: string; textContent: string; className: string; click: () => void }> }) => {
      createdBars.push(bar);
    },
  };

  const mockNonRunnablePre = {
    tagName: 'PRE',
    textContent: 'math := import "./math";\n',
    dataset: {} as Record<string, string>,
    previousElementSibling: null,
    parentElement: { tagName: 'DIV', previousElementSibling: null, querySelector: () => null, parentElement: { tagName: 'MAIN' } },
    getAttribute: (name: string) => {
      if (name === 'data-lang') return 'lite';
      if (name === 'data-runnable') return 'false';
      return null;
    },
    closest: (sel: string) => (sel.includes('.doc-prose') ? { tagName: 'DIV' } : null),
    insertAdjacentElement: (_pos: string, bar: { className: string; buttons: Array<{ tagName: string; href: string; textContent: string; className: string; click: () => void }> }) => {
      createdBars.push(bar);
    },
  };

  const mockWin = {
    location: { href: 'https://example.test/docs/handbook/overview-and-setup.html', pathname: '/docs/handbook/overview-and-setup.html' },
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => { storage.set(k, v); },
      removeItem: (k: string) => { storage.delete(k); },
    },
    dispatchEvent() {},
    setTimeout,
    LiteSnips: undefined as unknown as {
      STORAGE_KEY: string;
      uuidv7: () => string;
      list: () => Array<{ id: string; title: string; code: string; origin: string; environment?: string; extraModules?: Record<string, { text: string }> }>;
      get: (id: string) => { id: string; title: string; code: string; origin: string; environment?: string; extraModules?: Record<string, { text: string }> } | null;
      saveNew: (d: { title: string; code: string; origin?: string; environment?: string; extraModules?: Record<string, unknown> | null }) => { id: string; title: string; environment?: string; extraModules?: Record<string, { text: string }> };
      update: (id: string, p: { title?: string; code?: string; environment?: string; extraModules?: Record<string, unknown> | null }) => { id: string; title: string; code: string; environment?: string; extraModules?: Record<string, { text: string }> } | null;
      remove: (id: string) => boolean;
      clear: () => void;
    },
  };

  const makeMockNode = (tag: string) => {
    const children: unknown[] = [];
    const listeners: Record<string, Array<() => void>> = {};
    const node = {
      tagName: tag.toUpperCase(),
      type: '',
      href: '',
      className: '',
      textContent: '',
      dataset: {} as Record<string, string>,
      buttons: children,
      classList: { add() {}, remove() {} },
      appendChild(ch: unknown) { children.push(ch); },
      addEventListener(ev: string, fn: () => void) {
        (listeners[ev] ??= []).push(fn);
      },
      click() {
        for (const fn of listeners['click'] ?? []) fn();
      },
    };
    return node;
  };

  const sessionMap = new Map<string, string>();
  const mockSessionStorage = {
    getItem: (k: string) => sessionMap.get(k) ?? null,
    setItem: (k: string, v: string) => { sessionMap.set(k, String(v)); },
    removeItem: (k: string) => { sessionMap.delete(k); },
  };
  const sandbox = {
    window: mockWin,
    sessionStorage: mockSessionStorage,
    document: {
      readyState: 'complete',
      title: 'Overview & Setup — Docs — Lite',
      body: { dataset: { basePath: '../../' } },
      querySelector: () => ({ textContent: 'Overview & Setup' }),
      querySelectorAll: (sel: string) => (sel === 'pre.code-block' ? [mockPre, mockBuiltinPre, mockNonRunnablePre] : []),
      createElement: (tag: string) => makeMockNode(tag),
      addEventListener() {},
    },
    navigator: {},
    crypto: globalThis.crypto,
    CustomEvent: class {
      type: string;
      init: unknown;
      constructor(type: string, init?: unknown) {
        this.type = type;
        this.init = init;
      }
    },
    URLSearchParams,
    Uint8Array,
    Date,
    Math,
    Array,
    String,
    JSON,
    setTimeout,
  };

  runInNewContext(snipsJs, sandbox);
  const api = mockWin.LiteSnips;
  assert(api, 'window.LiteSnips should be initialized');
  const id = api.uuidv7();
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

  const saved = api.saveNew({
    title: 'First',
    code: 'h := import "./helpers/math-stats.lts";',
    origin: 'learn:learn.modules.visibility.modules-and-visibility',
    environment: 'cli',
    extraModules: { './helpers/math-stats.lts': { path: 'helpers/math-stats.lts', display: 'helpers/math-stats.lts', identity: 'id1', text: 'pub X := 1;\n' } },
  });
  assert.match(saved.id, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(api.get(saved.id)?.environment, 'cli');
  assert.equal(api.get(saved.id)?.extraModules?.['./helpers/math-stats.lts']?.text, 'pub X := 1;\n');
  api.update(saved.id, { title: 'Renamed First', code: 'io.outputLine(1);' });
  assert.equal(api.get(saved.id)?.title, 'Renamed First');
  assert.equal(api.get(saved.id)?.code, 'io.outputLine(1);');
  assert.equal(api.get(saved.id)?.extraModules?.['./helpers/math-stats.lts']?.text, 'pub X := 1;\n');

  const libJson = JSON.parse(readFileSync(join(root, 'dist', 'site', 'playground', 'library.json'), 'utf8')) as Array<{
    slug: string;
    file: string;
    environment?: string;
    extraModules?: Record<string, unknown>;
  }>;
  const modEx = libJson.find(entry => entry.file === 'language/examples/modules/core/modules-and-hashing.lts');
  assert(modEx?.extraModules && './helpers/stats-module.lts' in modEx.extraModules, 'expected modules-and-hashing helper extraModules in library.json');
  const cliLesson = libJson.find(entry => entry.file === 'language/showcases/modules/filesystem/files-paths-and-cleanup.lts');
  assert.equal(cliLesson?.environment, 'cli', 'expected files-paths-and-cleanup to carry environment=cli in library.json');

  assert.equal(createdBars.length, 3);
  const runBtn = createdBars[0]!.buttons.find(b => b.textContent.includes('Run'));
  const copyBtn = createdBars[0]!.buttons.find(b => b.textContent === 'Copy');
  const saveBtn = createdBars[0]!.buttons.find(b => b.textContent === 'Save');
  const playBtn = createdBars[0]!.buttons.find(b => b.textContent.includes('Open in Play'));
  assert(runBtn, 'expected inline Run button on Lite code block');
  assert(copyBtn, 'expected Copy button on Lite code block');
  assert.equal(saveBtn, undefined, 'docs code blocks must not inject random Save buttons');
  assert(playBtn, 'expected Open in Play button on fallback Lite code block');
  assert.equal(playBtn.tagName, 'BUTTON');

  const builtinBar = createdBars[1]!;
  const builtinPlayLink = builtinBar.buttons.find(b => b.textContent.includes('Open in Play'));
  assert(builtinPlayLink, 'expected Open in Play link on builtin Docs/Handbook code block');
  assert.equal(builtinPlayLink.tagName, 'A');
  assert.equal(builtinPlayLink.href, '../../playground/?piece=bindings-and-mutability-0');
  assert.equal(api.list().length, 1, 'builtin Play link must not create localStorage ?snip= sketches');

  const nonRunnableBar = createdBars[2]!;
  assert.deepEqual(nonRunnableBar.buttons.map(b => b.textContent), ['Copy']);

  playBtn.click();
  assert.equal(mockWin.location.href, '../../playground/?draft=snippet');
  assert.equal(api.list().length, 1, 'Open in Play from docs must not auto-save a localStorage sketch');
  const draftPayload = JSON.parse(sessionMap.get('lite-playground-draft-v1') ?? '{}') as { title?: string; source?: string };
  assert.equal(draftPayload.title, 'Your First Program');
  assert(draftPayload.source?.includes('io.outputLine("Hi!");'));

  assert.equal(api.remove(saved.id), true);
  assert.equal(api.list().length, 0);
  api.clear();
  assert.equal(api.list().length, 0);
});

test('Direct WASM and formatCodeView handle construct-level finally and abrupt unwinding', async () => {
  const cleanupSource = readFileSync(join(root, 'language/verifications/features/control/unwinding/finally-cleanup.lts'), 'utf8');
  const cleanupWat = await compileLiteWithWasm({ source: cleanupSource, file: 'finally-cleanup.lts', emit: 'wat' });
  assert.equal(cleanupWat.ok, true, cleanupWat.stderr);
  assert(cleanupWat.text.length > 0);
  const cleanupWasm = await compileLiteWithWasm({ source: cleanupSource, file: 'finally-cleanup.lts', emit: 'wasm' });
  assert.equal(cleanupWasm.ok, true, cleanupWasm.stderr);
  assert(cleanupWasm.bytes !== null);
  const cleanupRes = await runLiteWasm(cleanupWasm.bytes);
  assert.equal(cleanupRes.exitCode, 0);
  assert.equal(cleanupRes.stdout, '1\n2\nthen\nfinally\ncond\n1\nreturn-cleanup\n5\n');
  assert.equal(cleanupRes.stderr, '');

  const faultSource = [
    'io := import "core/io";',
    'var zero := 0;',
    '{',
    '    { io.outputLine(1 / zero); } finally { io.outputLine("inner"); }',
    '} finally {',
    '    io.outputLine("outer");',
    '}',
    '',
  ].join('\n');
  const faultWat = await compileLiteWithWasm({ source: faultSource, file: 'fault.lts', emit: 'wat' });
  assert.equal(faultWat.ok, true, faultWat.stderr);
  const programView = formatCodeView(faultWat.text, 'wat', 'program');
  assert(!programView.includes('__lite_wasm_init'), programView);

  const faultWasm = await compileLiteWithWasm({ source: faultSource, file: 'fault.lts', emit: 'wasm' });
  assert.equal(faultWasm.ok, true, faultWasm.stderr);
  assert(faultWasm.bytes !== null);
  const faultRes = await runLiteWasm(faultWasm.bytes);
  assert.notEqual(faultRes.exitCode, 0);
  assert((faultRes.error || faultRes.stderr).length > 0, 'expected division by zero error');
});

test('editor-client helpers: line numbers, error parsing, auto-indent, outdent, share codec, and split pane', () => {
  assert.deepEqual(parseErrorLines('playground.lts:4:9: unknown name\nplayground.lts:12:1: mismatch\nplayground.lts:4:10: dup'), [4, 12]);
  assert.deepEqual(parseErrorLines('Syntax error on line 7'), [7]);
  assert.deepEqual(parseErrorLines(''), []);

  const gutterHtml = renderLineNumbersHtml(4, [3], 2);
  assert(gutterHtml.includes('<span class="ed-ln">1</span>'));
  assert(gutterHtml.includes('<span class="ed-ln is-active">2</span>'));
  assert(gutterHtml.includes('<span class="ed-ln is-error">3</span>'));
  assert(gutterHtml.includes('<span class="ed-ln">4</span>'));

  assert.deepEqual(computeCursorLineCol('ab\ncde\nf', 5), { line: 2, col: 3 });

  const openBrace = computeAutoIndent('main := fn() {}', 14, '    ');
  assert.equal(openBrace.text, '\n    \n');
  assert.equal(openBrace.cursorOffset, 5);

  const afterBrace = computeAutoIndent('    if ok {', 11, '    ');
  assert.equal(afterBrace.text, '\n        ');

  const outdented = computeOutdent('    a := 1;\n        b := 2;', 4, 18, '    ');
  assert(outdented !== null);
  assert.equal(outdented.value, 'a := 1;\n    b := 2;');

  const encoded = encodeSharePayload({ title: 'Demo Aé', code: 'io.outputLine("Hi!");', stdin: '1\n', args: 'x' });
  assert(!encoded.includes('+') && !encoded.includes('/') && !encoded.includes('='));
  assert.deepEqual(decodeSharePayload(encoded), { title: 'Demo Aé', code: 'io.outputLine("Hi!");', stdin: '1\n', args: 'x' });
  assert.equal(decodeSharePayload('!!!bad!!!'), null);

  const splitHandleHtml = renderSplitHandle({ id: 'demo-split', ariaLabel: 'Resize demo' });
  assert(splitHandleHtml.includes('id="demo-split"'));
  assert(splitHandleHtml.includes('role="separator"'));

  const listeners = new Map<string, Array<(ev: unknown) => void>>();
  const attrs = new Map<string, string>();
  const props = new Map<string, string>();
  const stored = new Map<string, string>([['demo.split', '62']]);
  const splitCtrl = bindSplitPane({
    splitEl: {
      classList: { add() {}, remove() {} },
      setAttribute(k, v) { attrs.set(k, v); },
      addEventListener(type, fn) { (listeners.get(type) ?? (() => { const a: Array<(ev: unknown) => void> = []; listeners.set(type, a); return a; })()).push(fn); },
    },
    containerEl: {
      style: { setProperty(k, v) { props.set(k, v); } },
      getBoundingClientRect: () => ({ left: 0, width: 1000 }),
    },
    storageKey: 'demo.split',
    storage: {
      getItem: (k) => stored.get(k) ?? null,
      setItem: (k, v) => { stored.set(k, v); },
    },
  });
  assert.equal(props.get('--pg-split'), '62%');
  assert.equal(attrs.get('aria-valuenow'), '62');
  splitCtrl.setPct(99, true);
  assert.equal(props.get('--pg-split'), '78%');
  assert.equal(stored.get('demo.split'), '78');
});

test('play-stage helpers: renderFrameToImageData and mapPointerToCell', () => {
  const buf = new Uint8ClampedArray(4 * 4 * 4);
  const frameRgba = new Uint8Array(4 * 4 * 4);
  for (let i = 0; i < frameRgba.length; i += 4) {
    frameRgba[i] = 0x11;
    frameRgba[i + 1] = 0x22;
    frameRgba[i + 2] = 0x33;
    frameRgba[i + 3] = 0xff;
  }
  frameRgba[20] = 0x44;
  frameRgba[21] = 0x55;
  frameRgba[22] = 0x66;
  frameRgba[23] = 0xff;
  renderFrameToImageData({ width: 4, height: 4, rgba: frameRgba }, buf, 4, 4);
  assert.deepEqual([buf[0], buf[1], buf[2], buf[3]], [0x11, 0x22, 0x33, 0xff]);
  assert.deepEqual([buf[20], buf[21], buf[22], buf[23]], [0x44, 0x55, 0x66, 0xff]);

  const cell = mapPointerToCell(150, 100, { left: 0, top: 0, width: 300, height: 200 }, 30, 20);
  assert.deepEqual(cell, { x: 15, y: 10 });
  const letterboxed = mapPointerToCell(100, 100, { left: 0, top: 0, width: 400, height: 200 }, 20, 20);
  assert.deepEqual(letterboxed, { x: 0, y: 10 });
});

test('play-stage preserves persisted canvas across empty frames and resets on new session (INC-20261210-04)', () => {
  const buf = new Uint8ClampedArray(4 * 4 * 4);
  const frameA = new Uint8Array(4 * 4 * 4);
  for (let i = 0; i < frameA.length; i += 4) {
    frameA[i] = 0x11;
    frameA[i + 1] = 0x22;
    frameA[i + 2] = 0x33;
    frameA[i + 3] = 0xff;
  }
  frameA[20] = 0x44;
  frameA[21] = 0x55;
  frameA[22] = 0x66;
  frameA[23] = 0xff;
  renderFrameToImageData({ width: 4, height: 4, rgba: frameA }, buf, 4, 4);
  assert.deepEqual([buf[0], buf[1], buf[2], buf[3]], [0x11, 0x22, 0x33, 0xff]);
  assert.deepEqual([buf[20], buf[21], buf[22], buf[23]], [0x44, 0x55, 0x66, 0xff]);

  // Empty frame (rgba: null when pure-Lite framebuffer was not modified) must preserve all pixels
  renderFrameToImageData({ width: 4, height: 4, rgba: null }, buf, 4, 4);
  assert.deepEqual([buf[0], buf[1], buf[2], buf[3]], [0x11, 0x22, 0x33, 0xff]);
  assert.deepEqual([buf[20], buf[21], buf[22], buf[23]], [0x44, 0x55, 0x66, 0xff]);

  let putCalls = 0;
  let lastBlit = new Uint8ClampedArray(0);
  const mockCanvas = {
    width: 0,
    height: 0,
    title: '',
    getContext() {
      return {
        createImageData(w: number, h: number) {
          return { data: new Uint8ClampedArray(w * h * 4) };
        },
        putImageData(img: { data: Uint8ClampedArray }) {
          putCalls += 1;
          lastBlit = new Uint8ClampedArray(img.data);
        },
      };
    },
    getBoundingClientRect() { return { left: 0, top: 0, width: 4, height: 4 }; },
    addEventListener() {},
  };
  const stage = createPlayStage({
    canvas: mockCanvas,
    workerClient: {
      call: async () => ({ ok: true }),
      post() {},
      terminate() {},
    },
  });

  stage.startSession({ width: 4, height: 4, title: 'Sample A', rgba: frameA, hasUpdate: false }, true);
  assert.equal(putCalls, 1);
  assert.deepEqual([lastBlit[0], lastBlit[1], lastBlit[2], lastBlit[3]], [0x11, 0x22, 0x33, 0xff]);
  assert.deepEqual([lastBlit[20], lastBlit[21], lastBlit[22], lastBlit[23]], [0x44, 0x55, 0x66, 0xff]);

  // Empty pointermove/pause reply at same dimensions must not blit or wipe
  stage.applyFrame({ width: 4, height: 4, title: 'Sample A', rgba: null });
  assert.equal(putCalls, 1);
  assert.deepEqual([lastBlit[20], lastBlit[21], lastBlit[22], lastBlit[23]], [0x44, 0x55, 0x66, 0xff]);

  // Switching to a fresh session with the same dimensions starts from a clean buffer
  const frameB = new Uint8Array(4 * 4 * 4);
  frameB[0] = 0xaa;
  frameB[1] = 0xbb;
  frameB[2] = 0xcc;
  frameB[3] = 0xff;
  stage.stop();
  stage.startSession({ width: 4, height: 4, title: 'Sample B', rgba: frameB, hasUpdate: false }, true);
  assert.equal(putCalls, 2);
  assert.deepEqual([lastBlit[0], lastBlit[1], lastBlit[2], lastBlit[3]], [0xaa, 0xbb, 0xcc, 0xff]);
  assert.deepEqual([lastBlit[20], lastBlit[21], lastBlit[22], lastBlit[23]], [0, 0, 0, 0]);
});

test('surface drawGlyphs renders integer-snapped crisp glyphs that fit ui/im HUD & button bounds (INC-20261210-06)', async () => {
  // Verify pure-Lite gfx/font.measureText integer scaling & ui/im layout budgets end-to-end in Direct WASM
  const metricsSrc = [
    'font := import "gfx/font";',
    'io := import "core/io";',
    'chk := fn(label: String, txt: String, sz: Float, wantW: Int, wantH: Int, wantS: Int): Unit {',
    '    m := font.measureText(txt, sz);',
    '    if m.width =!= wantW or m.height =!= wantH or m.scale =!= wantS {',
    '        io.outputLine("BAD:" + label + ":" + m.width.toText() + "x" + m.height.toText() + "@" + m.scale.toText());',
    '    }',
    '};',
    'chk("A8", "A", 8.0, 3, 5, 1);',
    'chk("A9", "A", 9.0, 5, 7, 1);',
    'chk("A10", "A", 10.0, 5, 7, 1);',
    'chk("A11", "A", 11.0, 5, 7, 1);',
    'chk("A12", "A", 12.0, 5, 7, 1);',
    'chk("colon10", ":", 10.0, 1, 7, 1);',
    'chk("A14", "A", 14.0, 10, 14, 2);',
    'fit := fn(txt: String, sz: Float, maxW: Int): Unit {',
    '    m := font.measureText(txt, sz);',
    '    if m.width <= 0 or m.width > maxW { io.outputLine("OVERFLOW:" + txt + ":" + m.width.toText()); }',
    '};',
    'fit("VOXEL TANK ARENA 3D", 10.0, 176);',
    'fit("WAVE 2   SCORE 0", 11.0, 176);',
    'fit("WASD: Drive  Mouse+Click/Space: Fire", 8.0, 176);',
    'fit("Restart [Space]", 10.0, 114);',
    'fit("STAR TUNNEL RACER", 10.0, 166);',
    'fit("SCORE 120   x1", 11.0, 166);',
    'fit("SHIELD", 8.0, 40);',
    'fit("Play Again [Space]", 10.0, 114);',
    'fit("Mesh: Dodecahedron", 10.0, 128);',
    'fit("[X] Pause Orbit [Space]", 10.0, 128);',
    'fit("Reset Cam", 10.0, 52);',
    'io.outputLine("FONT_OK");',
  ].join('\n');
  const mComp = await compileLiteWithWasm({ source: metricsSrc, file: 'font-metrics.lts', emit: 'wasm', opt: 'Odev' });
  assert.equal(mComp.ok, true, mComp.stderr);
  const mRun = await runLiteWasm(mComp.bytes!);
  assert.equal(mRun.ok, true, mRun.error || mRun.stderr);
  assert.equal(mRun.stdout, 'FONT_OK\n');

  // End-to-end Direct WASM ui/im render check: zero vertical overlap, zero button overflow, 1px crisp colon
  const src = [
    'color := import "gfx/color";',
    'surf := import "gfx/surface";',
    'ui := import "ui/im";',
    'win := surf.Surface.open("HUD Crisp Check", 320, 200);',
    'var mut u := ui.UiState.new();',
    'win.run(fn(inp: surf.FrameInput): Bool {',
    '    win.clear(color.Color.BLACK);',
    '    mut u.beginFrame(win, inp);',
    '    mut u.panel(win, surf.Rect.of(10.0, 10.0, 184.0, 74.0), "VOXEL TANK ARENA 3D");',
    '    u.label(win, "WAVE 2   SCORE 0", 18.0, 28.0, 11.0);',
    '    _ := mut u.button(win, 401, surf.Rect.of(176.0, 152.0, 128.0, 24.0), "Play Again [Space]");',
    '    win.drawText(":", surf.Point.of(20.0, 120.0), 10.0, color.Color.WHITE);',
    '    mut u.endFrame();',
    '    false',
    '});',
    'win.close();',
  ].join('\n');
  const compiled = await compileLiteWithWasm({ source: src, file: 'hud-crisp.lts', emit: 'wasm', opt: 'Odev' });
  assert.equal(compiled.ok, true, compiled.stderr);
  const runRes = await runLiteWasm(compiled.bytes!, { interactiveSurface: true });
  assert.equal(runRes.ok, true, runRes.error || runRes.stderr);
  const frame = runRes.play ? runRes.play.frame() : runRes.staticFrame;
  if (runRes.play) runRes.play.stop();
  assert(frame !== null && frame.rgba instanceof Uint8Array);
  const rgba = frame.rgba;
  const isBright = (x: number, y: number): boolean => {
    const off = (y * frame.width + x) * 4;
    return rgba[off]! > 150 || rgba[off + 1]! > 150 || rgba[off + 2]! > 150;
  };

  // Title (y=18..24) and WAVE label (y=30..36) must be cleanly separated by empty rows 25..29
  let titleBright = 0;
  let gapBright = 0;
  let labelBright = 0;
  for (let x = 18; x < 190; x += 1) {
    for (let y = 18; y <= 24; y += 1) if (isBright(x, y)) titleBright += 1;
    for (let y = 25; y <= 29; y += 1) if (isBright(x, y)) gapBright += 1;
    for (let y = 30; y <= 36; y += 1) if (isBright(x, y)) labelBright += 1;
  }
  assert(titleBright > 50, `expected rendered panel title pixels, got ${String(titleBright)}`);
  assert.equal(gapBright, 0, `expected zero vertical overlap between title and WAVE label, got ${String(gapBright)} pixels in gap rows 25..29`);
  assert(labelBright > 40, `expected rendered WAVE label pixels, got ${String(labelBright)}`);

  // Button "Play Again [Space]" inside Rect(176, 152, 128, 24) must have zero text overflow past x=302
  let btnInnerBright = 0;
  let btnOverflowBright = 0;
  for (let y = 154; y <= 174; y += 1) {
    for (let x = 182; x <= 302; x += 1) if (isBright(x, y)) btnInnerBright += 1;
    for (let x = 305; x < 320; x += 1) if (isBright(x, y)) btnOverflowBright += 1;
  }
  assert(btnInnerBright > 40, `expected rendered button label pixels, got ${String(btnInnerBright)}`);
  assert.equal(btnOverflowBright, 0, `expected zero button text overflow past right border, got ${String(btnOverflowBright)} pixels`);

  // Standalone ":" at (20, 120), sz=10 must render as exactly 2 crisp 1x1 pixels (zero fractional floor..ceil bloat)
  let colonPixels = 0;
  for (let y = 119; y <= 132; y += 1) {
    for (let x = 19; x <= 26; x += 1) {
      if (isBright(x, y)) colonPixels += 1;
    }
  }
  assert.equal(colonPixels, 2, `expected crisp 2-pixel colon at sz=10, got ${String(colonPixels)} pixels`);
});

test('academy-state runtime initializes window.LiteAcademy and aggregates progress', () => {
  const storage = new Map<string, string>([
    ['lite-learn-progress-v1', JSON.stringify({ 'learn.a': true, 'learn.b': false })],
    ['lite-gym-progress-v1', JSON.stringify({ solved: { 'gym.1': true, 'gym.2': true }, drafts: {} })],
    ['lite.snips.v1', JSON.stringify([{ id: '1', code: 'x' }])],
  ]);
  const hbNav = {
    attrs: new Map<string, string>([['data-handbook-nav-slug', 'tuples-arrays-lists-and-aliases']]),
    classes: new Set<string>(),
    getAttribute(k: string) { return this.attrs.get(k) ?? null; },
    classList: {
      add(c: string) { hbNav.classes.add(c); },
      remove(c: string) { hbNav.classes.delete(c); },
    },
    addEventListener() {},
  };
  const resumeBar = { hidden: true };
  const lessonsStat = { textContent: '' };
  const gymStat = { textContent: '' };
  const hbStat = { textContent: '' };
  const hbProgLabel = { textContent: '' };
  const hbProgFill = { style: { width: '' } };
  const snipsStat = { textContent: '' };
  const mockWin: Record<string, unknown> = {
    location: { href: 'https://example.test/docs/handbook/tuples-arrays-lists-and-aliases.html' },
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => { storage.set(k, v); },
    },
  };
  const mockDoc = {
    readyState: 'complete',
    title: 'Tuples',
    body: { dataset: { basePath: '../../' }, classList: { add() {}, remove() {}, contains: () => false } },
    querySelector(sel: string) {
      if (sel === '[data-handbook-slug]') {
        return {
          getAttribute: () => 'tuples-arrays-lists-and-aliases',
          querySelector: () => ({ textContent: 'Tuples, Arrays, Lists & Aliases' }),
        };
      }
      return null;
    },
    querySelectorAll(sel: string) {
      if (sel === '[data-handbook-nav-slug]') return [hbNav];
      return [];
    },
    getElementById(id: string) {
      if (id === 'academy-resume-bar') return resumeBar;
      if (id === 'academy-stat-lessons') return lessonsStat;
      if (id === 'academy-stat-gym') return gymStat;
      if (id === 'academy-stat-handbook') return hbStat;
      if (id === 'hb-progress-label') return hbProgLabel;
      if (id === 'hb-progress-fill') return hbProgFill;
      if (id === 'academy-stat-snips') return snipsStat;
      return null;
    },
    addEventListener() {},
  };
  runInNewContext(academyClientJs, {
    window: mockWin,
    document: mockDoc,
    navigator: {},
    Date,
    Array,
    JSON,
    Set,
    setTimeout,
  });
  const academy = mockWin['LiteAcademy'] as {
    getSummary: () => { lessonsDone: number; gymSolved: number; handbookReadCount: number; snipsCount: number };
  };
  assert(academy);
  const summary = academy.getSummary();
  assert.equal(summary.lessonsDone, 1);
  assert.equal(summary.gymSolved, 2);
  assert.equal(summary.handbookReadCount, 1);
  assert.equal(summary.snipsCount, 1);
  assert(hbNav.classes.has('is-completed'));
  assert.equal(resumeBar.hidden, false);
  assert.equal(lessonsStat.textContent, '1');
  assert.equal(gymStat.textContent, '2');
  assert.equal(hbStat.textContent, '1');
  assert.equal(hbProgLabel.textContent, '1 / 15 chapters read');
  assert.equal(hbProgFill.style.width, '7%');
});

test('lite:// internal URI parser, resolver, broken-link rejection, and link-graph.json integrity', () => {
  assert.deepEqual(parseLiteUri('lite://play/double-sum'), { raw: 'lite://play/double-sum', ns: 'play', target: 'double-sum', fragment: '' });
  assert.deepEqual(parseLiteUri('lite:/doc/handbook/tuples-arrays-lists-and-aliases#tuples-labels--name-shorthand'), {
    raw: 'lite:/doc/handbook/tuples-arrays-lists-and-aliases#tuples-labels--name-shorthand',
    ns: 'handbook',
    target: 'tuples-arrays-lists-and-aliases',
    fragment: 'tuples-labels--name-shorthand',
  });
  assert.deepEqual(parseLiteUri('lite://modules/type/list#pushBack'), { raw: 'lite://modules/type/list#pushBack', ns: 'module', target: 'type/list', fragment: 'pushBack' });
  assert.equal(parseLiteUri('lite://unknown/item'), null);

  assert.equal(
    relativeWebHref('docs/handbook/tuples-arrays-lists-and-aliases.html', 'playground/?sample=nominal-records'),
    '../../playground/?sample=nominal-records',
  );

  const g = new LiteAcademyGraph({ rootDir: root, repoUrl: 'https://github.com/example/Lite' });
  g.registerNode({ uri: 'lite://handbook/tuples-arrays-lists-and-aliases', kind: 'handbook', title: 'Tuples', outPath: 'docs/handbook/tuples-arrays-lists-and-aliases.html' });
  g.setDocAnchors('lite://handbook/tuples-arrays-lists-and-aliases', ['nominal-record-types--name-shorthand']);
  g.registerNode({ uri: 'lite://doc/spec-overview', kind: 'doc', title: 'Spec', outPath: 'docs/design/spec-overview.html' });
  g.setDocAnchors('lite://doc/spec-overview', ['ls-001--source-syntax-and-evaluation']);
  g.registerNode({ uri: 'lite://brand/name', kind: 'brand', title: 'The Lite name', outPath: 'docs/brand/name.html' });
  g.setDocAnchors('lite://brand/name', ['decision']);
  g.registerNode({ uri: 'lite://brand/lite-wordmark.svg', kind: 'brand', title: 'lite-wordmark.svg', outPath: 'brand/lite-wordmark.svg' });
  g.registerNode({ uri: 'lite://learn/records-and-patterns', kind: 'learn', title: 'Records', outPath: 'learn/types/records-and-patterns.html' });
  g.registerNode({ uri: 'lite://gym/record-shorthand-destructure', kind: 'gym', title: 'Drill', outPath: 'gym/drills/record-shorthand-destructure.html' });
  g.registerNode({ uri: 'lite://play/double-sum', kind: 'play', title: 'Double', outPath: 'playground/?sample=double-sum' });
  g.registerNode({ uri: 'lite://module/type/list', kind: 'module', title: 'type/list', outPath: 'modules/type/list.html' });
  g.setModuleSymbols('lite://module/type/list', ['List.pushBack']);
  g.registerNode({ uri: 'lite://tool/fmt', kind: 'tool', title: 'lite fmt', outPath: 'tools/#cmd-fmt' });

  const rewritten = rewriteLiteUriHtml({
    html: '<a href="lite://play/double-sum" data-lite-uri="lite://play/double-sum">Play</a> <a href="lite:/doc/handbook/tuples-arrays-lists-and-aliases#nominal-record-types--name-shorthand" data-lite-uri="lite:/doc/handbook/tuples-arrays-lists-and-aliases#nominal-record-types--name-shorthand">Hb</a> <a href="lite://module/type/list#List.pushBack" data-lite-uri="lite://module/type/list#List.pushBack">Mod</a> <a href="lite://spec#ls-001--source-syntax-and-evaluation" data-lite-uri="lite://spec#ls-001--source-syntax-and-evaluation">Spec</a> <a href="lite://brand/name#decision" data-lite-uri="lite://brand/name#decision">Brand</a> <a href="lite://brand/lite-wordmark.svg" data-lite-uri="lite://brand/lite-wordmark.svg">Svg</a> <a href="lite://repo/igniter/.node-version" data-lite-uri="lite://repo/igniter/.node-version">Node</a>',
    outPath: 'learn/types/records-and-patterns.html',
    graph: g,
    fromUri: 'lite://learn/records-and-patterns',
  });
  assert(rewritten.includes('href="../../playground/?sample=double-sum" data-lite-kind="play"'));
  assert(rewritten.includes('href="../../docs/handbook/tuples-arrays-lists-and-aliases.html#nominal-record-types--name-shorthand" data-lite-kind="handbook"'));
  assert(rewritten.includes('href="../../modules/type/list.html#List.pushBack" data-lite-kind="module"'));
  assert(rewritten.includes('href="../../docs/design/spec-overview.html#ls-001--source-syntax-and-evaluation" data-lite-kind="doc"'));
  assert(rewritten.includes('href="../../docs/brand/name.html#decision" data-lite-kind="brand"'));
  assert(rewritten.includes('href="../../brand/lite-wordmark.svg" data-lite-kind="brand"'));
  assert(rewritten.includes('href="https://github.com/example/Lite/blob/main/igniter/.node-version" data-lite-kind="repo" target="_blank" rel="noopener"'));
  assert.throws(() => g.resolveUri('lite://repo/does-not-exist.txt', 'docs/index.html'), /Unresolved lite:\/\/repo target/);
  assert.throws(() => g.resolveUri('lite://repo/../secret.txt', 'docs/index.html'), /Invalid lite:\/\/repo URI/);
  assert.throws(() => g.resolveUri('lite://brand/name#missing', 'docs/index.html'), /Missing heading fragment/);
  assert.equal(g.getBacklinks('lite://module/type/list').length, 1);

  assert.deepEqual(
    extractLiteUrisFromMarkdown([
      '```markdown',
      '[ignored-fence](lite://bogus/fence)',
      '```',
      '',
      'Inline `[ignored](lite://bogus/inline)` and [`./bin/lite check`](lite://tool/check).',
      'Angle <<lite://doc/overview>> wait no: [Doc](<lite://doc/overview#frag> "Title") and [Play](lite:/play/double-sum).',
    ].join('\n')),
    ['lite://tool/check', 'lite://doc/overview#frag', 'lite:/play/double-sum'],
  );

  g.registerNode({ uri: 'lite://learn/hello-lite', kind: 'learn', title: 'Hello', outPath: 'learn/getting-started/hello-lite.html' });
  g.recordLiteUrisFromMarkdown(
    'lite://learn/hello-lite',
    'Try [`double-sum`](lite://play/double-sum) and [`fmt`](lite://tool/fmt) then [`List.pushBack`](lite://module/type/list#List.pushBack).',
    'learn/getting-started/hello-lite.html',
  );
  assert.equal(g.getBacklinks('lite://tool/fmt').length, 1);
  assert.equal(g.getBacklinks('lite://module/type/list').length, 2);
  rewriteLiteUriHtml({
    html: '<a href="lite://tool/fmt" data-lite-uri="lite://tool/fmt">fmt</a>',
    outPath: 'learn/getting-started/hello-lite.html',
    graph: g,
    fromUri: 'lite://learn/hello-lite',
  });
  assert.equal(g.getBacklinks('lite://tool/fmt').length, 1);

  assert.throws(() => g.resolveUri('lite://bogus/x', 'docs/index.html'), /Invalid lite URI/);
  assert.throws(() => g.resolveUri('lite://learn/missing', 'docs/index.html'), /Unresolved lite URI target/);
  assert.throws(() => g.resolveUri('lite://handbook/tuples-arrays-lists-and-aliases#nope', 'docs/index.html'), /Missing heading fragment/);
  assert.throws(() => g.resolveUri('lite://module/type/list#missingFn', 'docs/index.html'), /Missing module symbol/);

  const builtGraph = JSON.parse(readFileSync(join(root, 'dist', 'site', 'link-graph.json'), 'utf8')) as {
    schemaVersion: number;
    stats: { nodes: number; edges: number; byKind: Record<string, number> };
    edges: Array<{ from: string; to: string; kind: string; fragment?: string }>;
  };
  assert.equal(builtGraph.schemaVersion, 1);
  for (const kind of ['handbook', 'doc', 'brand', 'learn', 'gym', 'play', 'module', 'tool', 'gallery']) {
    assert((builtGraph.stats.byKind[kind] ?? 0) >= 1, `expected nodes for ${kind} in link-graph.json`);
  }
  assert((builtGraph.stats.byKind['brand'] ?? 0) >= 3);
  assert.equal(builtGraph.edges.filter(e => e.kind === 'markdown-link').length, 0);
  assert(builtGraph.edges.filter(e => e.kind === 'lite-uri').length >= 3000);
  assert(builtGraph.edges.some(e => e.from === 'lite://brand/name' && e.to === 'lite://doc/versioning-and-naming' && e.kind === 'lite-uri' && e.fragment === '1-canonical-names'));
  assert(builtGraph.edges.some(e => e.from === 'lite://doc/versioning-and-naming' && e.to === 'lite://brand/name' && e.kind === 'lite-uri'));
  assert(builtGraph.edges.some(e => e.from === 'lite://brand' && e.to === 'lite://brand/lite-wordmark.svg' && e.kind === 'lite-uri'));
  assert(builtGraph.edges.some(e => e.from === 'lite://doc/spec-overview' && e.to === 'lite://doc/unambiguous-meaning' && e.kind === 'lite-uri'));
  assert(builtGraph.edges.some(e => e.from === 'lite://handbook/overview-and-setup' && e.to === 'lite://play/double-sum' && e.kind === 'lite-uri'));
  assert(builtGraph.edges.some(e => e.from === 'lite://handbook/overview-and-setup' && e.to === 'lite://tool/check' && e.kind === 'lite-uri'));
  assert(builtGraph.edges.some(e => e.from === 'lite://handbook/tuples-arrays-lists-and-aliases' && e.to === 'lite://module/type/list' && e.kind === 'lite-uri' && e.fragment === 'List.pushBack'));
  assert(builtGraph.edges.some(e => e.from === 'lite://learn/named-calls-and-recursion' && e.to === 'lite://module/type/string' && e.kind === 'lite-uri' && e.fragment === 'String.toInt'));
  assert(builtGraph.edges.some(e => e.from === 'lite://learn/arrays-and-lists' && e.to === 'lite://learn/records-and-patterns' && e.kind === 'lite-uri'));
  assert(builtGraph.edges.some(e => e.from === 'lite://learn/orb-catcher-game' && e.to === 'lite://play/play-paddle-pong' && e.kind === 'lite-uri'));
  assert(builtGraph.edges.some(e => e.from === 'lite://gym/utf8-roundtrip-count' && e.to === 'lite://module/type/string' && e.kind === 'lite-uri' && e.fragment === 'String.utf8Encode'));
  assert(builtGraph.edges.some(e => e.from === 'lite://handbook/tuples-arrays-lists-and-aliases' && e.to === 'lite://module/type/list' && e.kind === 'lite-uri'));
  assert(builtGraph.edges.some(e => e.from === 'lite://gym/record-shorthand-destructure' && e.to === 'lite://learn/records-and-patterns' && e.kind === 'catalog-ref'));
  assert(builtGraph.edges.some(e => e.from === 'lite://learn/records-and-patterns' && e.to === 'lite://handbook/tuples-arrays-lists-and-aliases' && e.kind === 'catalog-ref'));
});

test('validateBuiltSiteReferences catches broken files, missing fragments, unresolved attributes, search entries, and dangling graph edges', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'lite-site-refs-'));
  try {
    mkdirSync(join(scratch, 'docs'), { recursive: true });
    mkdirSync(join(scratch, 'playground'), { recursive: true });
    writeFileSync(
      join(scratch, 'index.html'),
      '<!doctype html><a href="docs/page.html#ok">Ok</a>',
    );
    writeFileSync(
      join(scratch, 'playground', 'index.html'),
      '<!doctype html><h1>Playground</h1>',
    );
    writeFileSync(
      join(scratch, 'playground', 'library.json'),
      JSON.stringify([
        { id: 'piece/valid-piece', slug: 'valid-piece', category: 'piece' },
      ]),
    );
    writeFileSync(
      join(scratch, 'docs', 'page.html'),
      '<!doctype html><h2 id="ok">Ok</h2>' +
        '<a href="../playground/?piece=valid-piece">Valid play</a>' +
        '<pre class="code-block" data-play-href="../playground/?piece=does-not-exist"></pre>' +
        '<a href="missing.html">Missing file</a>' +
        '<a href="#missing-id">Missing frag</a>' +
        '<a href="page.html#ok" data-lite-uri="lite://learn/nope">Unresolved</a>',
    );
    writeFileSync(
      join(scratch, 'search-index.json'),
      JSON.stringify([
        { kind: 'doc', title: 'Ok', subtitle: '', href: 'docs/page.html#ok', keywords: '' },
        { kind: 'doc', title: 'Bad', subtitle: '', href: 'docs/page.html#nope', keywords: '' },
      ]),
    );
    writeFileSync(
      join(scratch, 'link-graph.json'),
      JSON.stringify({
        schemaVersion: 1,
        nodes: [
          { uri: 'lite://doc/page', kind: 'doc', title: 'Page', outPath: 'docs/page.html' },
        ],
        edges: [
          { from: 'lite://doc/page', to: 'lite://doc/missing', kind: 'lite-uri' },
          { from: 'lite://doc/page', to: 'lite://doc/page', kind: 'lite-uri', fragment: 'bad-edge-frag' },
        ],
      }),
    );

    const report = validateBuiltSiteReferences(scratch);
    const reasons = report.violations.map(v => v.reason).sort();
    assert.deepEqual(
      reasons,
      [
        'dangling-graph-edge',
        'missing-file',
        'missing-fragment',
        'missing-fragment',
        'missing-graph-fragment',
        'missing-play-target',
        'unresolved-lite-uri',
      ],
    );
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('unified Markdown docs under brand, docs, compiler, language, and repo guides use zero raw relative file links', () => {
  const skipDirs = new Set(['node_modules', 'dist', '.git']);
  const skipPaths = new Set([join(root, 'docs', 'discussions')]);
  const collectMd = (dirAbs: string, out: string[] = []): string[] => {
    for (const entry of readdirSync(dirAbs, { withFileTypes: true })) {
      if (skipDirs.has(entry.name)) continue;
      const full = join(dirAbs, entry.name);
      if (skipPaths.has(full)) continue;
      if (entry.isDirectory()) collectMd(full, out);
      else if (entry.name.endsWith('.md')) out.push(full);
    }
    return out;
  };

  const skipCodeSpan = (input: string, pos: number): number => {
    let run = 1;
    while (pos + run < input.length && input.charAt(pos + run) === '`') run += 1;
    let scan = pos + run;
    while (scan < input.length) {
      if (input.charAt(scan) === '\n' && input.charAt(scan + 1) === '\n') return -1;
      if (input.charAt(scan) === '`') {
        let cRun = 1;
        while (scan + cRun < input.length && input.charAt(scan + cRun) === '`') cRun += 1;
        if (cRun === run) return scan + cRun;
        scan += cRun;
        continue;
      }
      scan += 1;
    }
    return -1;
  };

  const findBracketEnd = (input: string, openPos: number): number => {
    let i = openPos + 1;
    let depth = 1;
    while (i < input.length) {
      const ch = input.charAt(i);
      if (ch === '\\' && i + 1 < input.length) { i += 2; continue; }
      if (ch === '\n' && input.charAt(i + 1) === '\n') return -1;
      if (ch === '`') {
        const end = skipCodeSpan(input, i);
        if (end >= 0) { i = end; continue; }
        while (i < input.length && input.charAt(i) === '`') i += 1;
        continue;
      }
      if (ch === '[') { depth += 1; i += 1; continue; }
      if (ch === ']') {
        depth -= 1;
        if (depth === 0) return i;
        i += 1;
        continue;
      }
      i += 1;
    }
    return -1;
  };

  const extractRawRelativeLinks = (markdown: string): string[] => {
    const lines = markdown.split(/\r?\n/);
    const kept: string[] = [];
    let fenceChar = '';
    let fenceLen = 0;
    for (const line of lines) {
      if (fenceLen === 0) {
        const m = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
        if (m) {
          const marker = m[1] ?? '';
          const rest = m[2] ?? '';
          const ch = marker.charAt(0);
          if (ch === '~' || !rest.includes('`')) {
            fenceChar = ch;
            fenceLen = marker.length;
            continue;
          }
        }
        kept.push(line);
      } else {
        const cm = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);
        if (cm && (cm[1] ?? '').charAt(0) === fenceChar && (cm[1] ?? '').length >= fenceLen) {
          fenceChar = '';
          fenceLen = 0;
        }
      }
    }
    const prose = kept.join('\n');
    const rawRel: string[] = [];
    let i = 0;
    while (i < prose.length) {
      const ch = prose.charAt(i);
      if (ch === '\\' && i + 1 < prose.length) { i += 2; continue; }
      if (ch === '`') {
        const end = skipCodeSpan(prose, i);
        if (end >= 0) { i = end; continue; }
        while (i < prose.length && prose.charAt(i) === '`') i += 1;
        continue;
      }
      if (ch === '!' && prose.charAt(i + 1) === '[') {
        const imgEnd = findBracketEnd(prose, i + 1);
        if (imgEnd >= 0 && prose.charAt(imgEnd + 1) === '(') {
          i = imgEnd + 2;
          continue;
        }
        i += 2;
        continue;
      }
      if (ch === '[') {
        const labelEnd = findBracketEnd(prose, i);
        if (labelEnd >= 0 && prose.charAt(labelEnd + 1) === '(') {
          let p = labelEnd + 2;
          while (p < prose.length && (prose.charAt(p) === ' ' || prose.charAt(p) === '\t')) p += 1;
          let dest = '';
          if (prose.charAt(p) === '<') {
            p += 1;
            const start = p;
            while (p < prose.length && prose.charAt(p) !== '>' && prose.charAt(p) !== '\n') p += 1;
            dest = prose.slice(start, p);
          } else {
            const start = p;
            let depth = 0;
            while (p < prose.length) {
              const c = prose.charAt(p);
              if (c === '\\' && p + 1 < prose.length) { p += 2; continue; }
              if (c === '(') { depth += 1; p += 1; continue; }
              if (c === ')') {
                if (depth === 0) break;
                depth -= 1;
                p += 1;
                continue;
              }
              if (c === ' ' || c === '\t' || c === '\n' || c === '\r') break;
              p += 1;
            }
            dest = prose.slice(start, p);
          }
          if (
            dest !== '' &&
            !dest.startsWith('#') &&
            !dest.startsWith('lite://') &&
            !dest.startsWith('lite:/') &&
            !dest.startsWith('//') &&
            !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(dest)
          ) {
            rawRel.push(dest);
          }
          i = labelEnd + 1;
          continue;
        }
      }
      i += 1;
    }
    return rawRel;
  };

  const mdFiles = [
    ...collectMd(join(root, 'brand')),
    ...collectMd(join(root, 'docs')),
    ...collectMd(join(root, 'bootstrap')),
    ...collectMd(join(root, 'language')),
    ...collectMd(join(root, 'igniter')),
    join(root, 'samples', 'README.md'),
    join(root, 'lib', 'README.md'),
    join(root, 'editors', 'vscode', 'README.md'),
    join(root, 'CONTRIBUTING.md'),
  ].sort();

  const discussionsPrefix = `${join(root, 'docs', 'discussions')}`;
  assert.equal(existsSync(join(discussionsPrefix, 'README.md')), true, 'expected docs/discussions/README.md to exist');
  assert.equal(
    mdFiles.some(p => p.startsWith(discussionsPrefix)),
    false,
    'docs/discussions/ must be excluded from public-site lite:// link scan',
  );
  const discovered = discoverDocsPayload();
  assert.equal(
    discovered.metas.some(m => m.sourcePath.startsWith('docs/discussions/') || m.outPath.startsWith('docs/discussions/')),
    false,
    'discoverDocsPayload() must exclude internal docs/discussions/ entries',
  );
  assert.equal(
    existsSync(join(root, 'dist', 'site', 'docs', 'discussions')),
    false,
    'dist/site/docs/discussions must not be emitted',
  );

  const leftovers: string[] = [];
  for (const fullPath of mdFiles) {
    const rawRels = extractRawRelativeLinks(readFileSync(fullPath, 'utf8'));
    for (const dest of rawRels) {
      leftovers.push(`${fullPath.slice(root.length + 1)} -> ${dest}`);
    }
  }
  assert.deepEqual(leftovers, [], `Found non-lite:// relative links:\n${leftovers.join('\n')}`);
});

test('play contract compiles Play callbacks to WASM and exposes canvas and audio bridge', async () => {
  const snake = playSamples.find(s => s.id === 'play-grid-snake');
  assert(snake !== undefined, 'missing play-grid-snake sample');
  const src = readFileSync(resolve(root, snake.file), 'utf8');
  const watRes = await compileLiteWithWasm({ source: src, file: snake.file, emit: 'wat' });
  assert.equal(watRes.ok, true, watRes.stderr);
  assert(watRes.text.includes('onCanvasInit') || watRes.text.includes('canvas'), 'expected Play canvas hooks in WAT');

  const wasmRes = await compileLiteWithWasm({ source: src, file: snake.file, emit: 'wasm' });
  assert.equal(wasmRes.ok, true, wasmRes.stderr);
  assert(wasmRes.bytes !== null);
  const runRes = await runLiteWasm(wasmRes.bytes, { interactiveSurface: true });
  assert.equal(runRes.exitCode, 0, runRes.stderr);
  assert(runRes.play !== null, 'expected interactive Play session');
  const frame = runRes.play.frame();
  assert(frame.width > 0 && frame.height > 0);
  assert(Array.isArray(runRes.play.drainTones()));
  runRes.play.stop();
});

test('play audio contract drains the same tones across import styles and leaves non-audio samples inert', async () => {
  const variants = [
    ['audio := import "media/audio";', 'audio.Note'],
    ['chime := import "media/audio";', 'chime.Note'],
    ['{ Note } := import "media/audio";', 'Note'],
    ['{ Note as ChimeNote } := import "media/audio";', 'ChimeNote'],
    ['{\n  Note,\n} := import /* chime */ "media/audio";', 'Note'],
  ] as const;
  for (const [importLine, noteType] of variants) {
    const source = `${importLine}\nnote := ${noteType}.of(392, 160, 28);\nnote.play();`;
    const compiled = await compileLiteWithWasm({ source, file: 'audio-chime.lts', emit: 'wasm' });
    assert.equal(compiled.ok, true, `${importLine}: ${compiled.stderr}`);
    assert(compiled.bytes !== null);
    const runRes = await runLiteWasm(compiled.bytes, { interactiveSurface: true });
    assert.equal(runRes.exitCode, 0, `${importLine}: ${runRes.stderr}`);
    assert.equal(runRes.play, null, importLine);
    assert.deepEqual(runRes.tones, [392, 160, 28], importLine);
  }

  const plainCompiled = await compileLiteWithWasm({
    source: 'io := import "core/io";\nio.outputLine(21 * 2);',
    file: 'plain-no-audio.lts',
    emit: 'wasm',
  });
  assert.equal(plainCompiled.ok, true, plainCompiled.stderr);
  assert(plainCompiled.bytes !== null);
  const plainRes = await runLiteWasm(plainCompiled.bytes, { interactiveSurface: true });
  assert.equal(plainRes.exitCode, 0, plainRes.stderr);
  assert.equal(plainRes.stdout, '42\n');
  assert.equal(plainRes.play, null);
  assert.deepEqual(plainRes.tones, []);
});

test('play C codegen emits Play callbacks and C Program/Portable views show function bodies', async () => {
  const hello = playSamples.find(s => s.id === 'play-hello');
  assert(hello !== undefined, 'missing play-hello sample');
  const src = readFileSync(resolve(root, hello.file), 'utf8');
  const res = await compileLiteWithWasm({ source: src, file: hello.file, emit: 'c' });
  assert.equal(res.ok, true, res.stderr);
  const cCode = res.text;
  assert.match(cCode, /\blt_fn_render\s*\(/, 'missing render in C output');
  assert.match(cCode, /\b__lite_play_onCanvasInit\s*\(/, 'missing onCanvasInit in C output');
  assert.match(cCode, /\b__lite_play_onCanvasUpdate\s*\(/, 'missing onCanvasUpdate in C output');
  assert.match(cCode, /\b__lite_play_onCanvasKeyDown\s*\(/, 'missing onCanvasKeyDown in C output');
  assert.match(cCode, /\b__lite_play_onCanvasPointerDown\s*\(/, 'missing onCanvasPointerDown in C output');

  const portableC = formatCodeView(cCode, 'c', 'portable');
  assert(portableC.includes('#include <stdio.h>'));
  assert.match(portableC, /\b__lite_play_onCanvasUpdate\s*\(/);

  const programC = formatCodeView(cCode, 'c', 'program');
  assert.match(programC, /\brender\s*\(/, 'Program C missing render');
  assert.match(programC, /\bonCanvasInit\s*\(/, 'Program C missing onCanvasInit');
  assert.match(programC, /\bonCanvasUpdate\s*\(/, 'Program C missing onCanvasUpdate');
  assert.match(programC, /\bonCanvasKeyDown\s*\(/, 'Program C missing onCanvasKeyDown');
  assert.match(programC, /\bonCanvasPointerDown\s*\(/, 'Program C missing onCanvasPointerDown');
  assert(programC.includes('main('), 'Program C missing main');
});

test('renderFrameToImageData copies direct rgba buffers and Direct WASM mounts surface.run with keyboard and audio', async () => {
  const rgbaOut = new Uint8ClampedArray(2 * 2 * 4);
  renderFrameToImageData(
    { width: 2, height: 2, rgba: new Uint8Array([10, 20, 30, 255, 40, 50, 60, 255, 0, 0, 0, 255, 1, 2, 3, 255]) },
    rgbaOut,
    2,
    2,
  );
  assert.deepEqual(Array.from(rgbaOut.slice(0, 8)), [10, 20, 30, 255, 40, 50, 60, 255]);

  const src = [
    'color := import "gfx/color";',
    'surf := import "gfx/surface";',
    'win := surf.Surface.open("MountTest", 6, 4);',
    'var x := 0.0;',
    'win.run(fn(inp: surf.FrameInput): Bool {',
    '  if not inp.open { return false; }',
    '  if inp.key == "ArrowRight" { x = x + 1.0; win.playTone(523, 60, 25); }',
    '  win.clear(color.Color.BLACK);',
    '  win.fillRect(surf.Rect.of(x, 0.0, 1.0, 1.0), color.Color.RED);',
    '  x < 2.0',
    '});',
    'win.close();',
  ].join('\n');
  const compiled = await compileLiteWithWasm({ source: src, file: 'mount-test.lts', emit: 'wasm' });
  assert.equal(compiled.ok, true, compiled.stderr);
  assert(compiled.bytes !== null);
  const res = await runLiteWasm(compiled.bytes, { interactiveSurface: true });
  assert.equal(res.exitCode, 0, res.stderr);
  assert(res.play !== null, 'expected interactive surface session');
  const initialFrame = res.play.frame();
  assert.equal(initialFrame.title, 'MountTest');
  assert.equal(initialFrame.width, 6);
  assert.equal(initialFrame.height, 4);
  const frameBuf = new Uint8ClampedArray(6 * 4 * 4);
  renderFrameToImageData(initialFrame, frameBuf, 6, 4);
  assert.equal(frameBuf[0], 255);
  assert.equal(frameBuf[1], 0);

  res.play.keyDown('ArrowRight');
  const nextFrame = res.play.frame();
  renderFrameToImageData(nextFrame, frameBuf, 6, 4);
  assert.equal(frameBuf[4], 255);
  assert.deepEqual(res.play.drainTones(), [523, 60, 25]);
  res.play.stop();
});

test('surface host exposes keysDown, edge transitions, wheelDelta, and playground-worker handles keyup/wheel', async () => {
  const src = [
    'io := import "core/io";',
    'surf := import "gfx/surface";',
    'win := surf.Surface.open("InputParity", 8, 8);',
    'mut log: List<String> = [];',
    'var f := 0;',
    'win.run(fn(inp: surf.FrameInput): Bool {',
    '  if not inp.open { return false; }',
    '  mut log.pushBack(',
    '    (if win.isKeyDown("w") { "1" } else { "0" }) +',
    '    (if win.isKeyPressed("w") { "1" } else { "0" }) +',
    '    (if win.isKeyReleased("w") { "1" } else { "0" }) +',
    '    (if win.isPointerPressed() { "1" } else { "0" }) +',
    '    (if win.isPointerReleased() { "1" } else { "0" }) +',
    '    ":" + win.wheelDelta().toText()',
    '  );',
    '  f += 1;',
    '  if f >= 4 { io.outputLine(log.join("|")); return false; }',
    '  true',
    '});',
    'win.close();',
  ].join('\n');
  const compiled = await compileLiteWithWasm({ source: src, file: 'input-parity.lts', emit: 'wasm' });
  assert.equal(compiled.ok, true, compiled.stderr);
  assert(compiled.bytes !== null);
  const res = await runLiteWasm(compiled.bytes, { interactiveSurface: true });
  assert.equal(res.exitCode, 0, res.stderr);
  assert(res.play !== null, 'expected interactive surface session');
  res.play.pointerDown(2, 3);
  res.play.keyDown('w');
  res.play.wheel(-120);
  res.play.pointerUp(2, 3);
  res.play.keyUp('w');
  res.play.stop();
  assert.equal(res.stdout.trim(), '00000:0|11010:0|10000:-120|00101:0');

  const workerSrc = readFileSync(join(root, 'site', 'playground-worker.ts'), 'utf8');
  const runtimeSrc = readFileSync(join(root, 'site', 'wasm-runtime.ts'), 'utf8');
  assert(workerSrc.includes("action === 'wheel'"), 'playground-worker should handle wheel messages');
  assert(workerSrc.includes("action === 'keyup'"), 'playground-worker should handle keyup messages');
  assert(runtimeSrc.includes('surfaceKeyDown') && runtimeSrc.includes('surfaceKeyUp'), 'wasm-runtime should track surface keysDown across keyDown/keyUp');
});

test('Stage V3: dual-mode v1r./v1z./legacy share codec and compiler.wasm pipeline inspector + format + run-lvm', async () => {
  /* 1. Legacy unprefixed base64url compatibility */
  const legacyRaw = Buffer.from(JSON.stringify({ title: 'Old', code: 'x := 1;' }), 'utf8')
    .toString('base64').replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  assert.deepEqual(decodeSharePayload(legacyRaw), { title: 'Old', code: 'x := 1;' });
  assert.deepEqual(await decodeSharePayloadBest(legacyRaw), { title: 'Old', code: 'x := 1;' });

  /* 2. Dual-mode v1r. vs v1z. compression on realistic sketch + view/engine metadata */
  const bigCode = Array.from({ length: 18 }, (_, i) => `step_${i} := fn(x: Int): Int { x + ${i} * 2 + 1 };`).join('\n');
  const draft = { title: 'Inspector Demo', code: bigCode, stdin: '1\n', args: 'a', view: 'lvm', engine: 'lvm' };
  const rawTok = encodeSharePayload(draft);
  const bestTok = await encodeSharePayloadBest(draft);
  assert(rawTok.startsWith('v1r.'));
  assert(bestTok.startsWith('v1z.'), `expected compressed v1z. token, got ${bestTok.slice(0, 8)}`);
  assert(bestTok.length < rawTok.length, `expected v1z. (${bestTok.length}) < v1r. (${rawTok.length})`);
  assert.deepEqual(decodeSharePayload(rawTok), draft);
  assert.deepEqual(await decodeSharePayloadBest(bestTok), draft);
  assert.equal(await decodeSharePayloadBest('v1z.!!!bad!!!'), null);

  /* 3. All Pipeline Inspector views + Format + Run on LiteVM via compiler.wasm */
  const demoSrc = 'io := import "core/io";\ncalc := fn(): Int{\nx := 2 + 3 * 4;\nx\n};\nio.outputLine("insp=" + calc().toText());\n';
  const rTok = await inspectLiteWithWasm({ source: demoSrc, view: 'tokens' });
  assert.equal(rTok.ok, true, rTok.stderr);
  assert(rTok.text.includes('Name') && rTok.text.includes('Keyword'));

  const rAst = await inspectLiteWithWasm({ source: demoSrc, view: 'ast' });
  assert.equal(rAst.ok, true, rAst.stderr);
  assert(rAst.text.includes('Module') || rAst.text.includes('Fn'));

  const rPre = await inspectLiteWithWasm({ source: demoSrc, view: 'lmir-pre' });
  const rPost = await inspectLiteWithWasm({ source: demoSrc, view: 'lmir' });
  assert.equal(rPre.ok, true, rPre.stderr);
  assert.equal(rPost.ok, true, rPost.stderr);
  assert(rPre.text.includes('*') || rPre.text.includes('intMulWrap'));
  assert(rPost.text.includes('14'));

  const rLvm = await inspectLiteWithWasm({ source: demoSrc, view: 'lvm' });
  assert.equal(rLvm.ok, true, rLvm.stderr);
  assert(rLvm.text.includes('fn $main'));
  assert(rLvm.bytes && rLvm.bytes.length >= 12 && rLvm.bytes[0] === 76 && rLvm.bytes[1] === 84);

  const rHdr = await inspectLiteWithWasm({ source: demoSrc, view: 'h' });
  assert.equal(rHdr.ok, true, rHdr.stderr);
  assert(rHdr.text.includes('LITE_GENERATED_H'));

  const rFmt = await inspectLiteWithWasm({ source: demoSrc, view: 'format' });
  assert.equal(rFmt.ok, true, rFmt.stderr);
  assert(rFmt.text.includes('fn(): Int {') && rFmt.text.includes('    x := 2 + 3 * 4;'));

  const rRun = await inspectLiteWithWasm({ source: demoSrc, view: 'run-lvm' });
  assert.equal(rRun.ok, true, rRun.stderr);
  assert.equal(rRun.text.trim(), 'insp=14');

  /* 4. Stage O6: Exact per-stage timings (Lex/Parse/Check/Lower/Opt/Emit) + LiteVM step/breakpoint/locals debugger */
  const rTim = await inspectLiteWithWasm({ source: demoSrc, view: 'timings' });
  assert.equal(rTim.ok, true, rTim.stderr);
  const tim = JSON.parse(rTim.text.trim()) as Record<string, number>;
  for (const k of ['lexUs', 'parseUs', 'checkUs', 'lowerUs', 'optUs', 'emitUs', 'totalUs']) {
    assert.equal(typeof tim[k], 'number', `missing timing key ${k}`);
    assert(tim[k]! >= 0, `negative timing ${k}`);
  }

  const rDbgStep = await inspectLiteWithWasm({ source: demoSrc, view: 'debug-lvm', steps: 2 });
  assert.equal(rDbgStep.ok, true, rDbgStep.stderr);
  const dbgStep = JSON.parse(rDbgStep.text.trim()) as { ok: boolean; steps: number; pc: number; fn: string; backtrace: string[] };
  assert.equal(dbgStep.ok, true);
  assert.equal(dbgStep.steps, 2);
  assert(Array.isArray(dbgStep.backtrace) && dbgStep.backtrace.length >= 1);

  const rDbgFull = await inspectLiteWithWasm({ source: demoSrc, view: 'debug-lvm', steps: 0 });
  assert.equal(rDbgFull.ok, true, rDbgFull.stderr);
  const dbgFull = JSON.parse(rDbgFull.text.trim()) as { ok: boolean; halted: boolean; stdout: string };
  assert.equal(dbgFull.ok, true);
  assert.equal(dbgFull.halted, true);
  assert.equal(dbgFull.stdout.trim(), 'insp=14');
});

test('STARTER_TEMPLATES and runnable library.json items compile cleanly', async () => {
  const out = join(root, 'dist', 'site');
  const library = JSON.parse(readFileSync(join(out, 'playground', 'library.json'), 'utf8')) as Array<{
    id: string;
    slug: string;
    badge: string;
    file: string;
    source: string;
    extraModules?: Record<string, { path: string; text: string }>;
  }>;

  const clientScript = renderPlaygroundClientScript('[]', '');
  const tplMatch = clientScript.match(/const STARTER_TEMPLATES = (\{[\s\S]*?\n  \});/);
  assert(tplMatch, 'STARTER_TEMPLATES object not found in renderPlaygroundClientScript');
  const starterTemplates = runInNewContext(`(${tplMatch[1]})`) as Record<string, { title: string; code: string }>;
  assert(Object.keys(starterTemplates).length >= 6, 'expected all playground starter templates');

  const tasks: CompileTaskInput[] = [];
  const taskLabels: string[] = [];
  const starterEntries = Object.entries(starterTemplates);
  for (const [key, tpl] of starterEntries) {
    tasks.push({
      kind: 'compile',
      source: tpl.code,
      file: `starter-${key}.lts`,
      emit: 'wasm',
      opt: 'Odev',
    });
    taskLabels.push(`starter-${key}`);
  }

  let checkedLibraryCount = 0;
  const newHandbookChapterCounts = new Map<string, number>([
    ['language/learn/handbook/modules/inline-parameterized-and-comptime-modules.md', 0],
    ['language/learn/handbook/execution/resumables-async-and-flows.md', 0],
    ['language/learn/handbook/io/standard-abstract-io-and-contexts.md', 0],
  ]);
  const dedupIndex = new Map<string, number>();
  const itemTaskIndex: Array<{ label: string; taskIdx: number }> = [];
  for (const item of library) {
    if (item.badge === 'Reject Case' || item.badge === 'Drill') continue;
    checkedLibraryCount += 1;
    if (newHandbookChapterCounts.has(item.file)) {
      newHandbookChapterCounts.set(item.file, (newHandbookChapterCounts.get(item.file) ?? 0) + 1);
    }
    const hasExtra = item.extraModules !== undefined && Object.keys(item.extraModules).length > 0;
    const dedupKey = createHash('sha256')
      .update(item.source)
      .update('\0')
      .update(hasExtra ? `${item.file || 'playground.lts'}\0${JSON.stringify(item.extraModules)}` : '')
      .digest('hex');
    let idx = dedupIndex.get(dedupKey);
    if (idx === undefined) {
      idx = tasks.length;
      dedupIndex.set(dedupKey, idx);
      tasks.push(
        item.extraModules !== undefined
          ? {
              kind: 'compile',
              source: item.source,
              file: item.file || 'playground.lts',
              emit: 'wasm',
              opt: 'Odev',
              extraModules: item.extraModules,
            }
          : {
              kind: 'compile',
              source: item.source,
              file: item.file || 'playground.lts',
              emit: 'wasm',
              opt: 'Odev',
            },
      );
      taskLabels.push(`library item ${item.id} (${item.file})`);
    }
    itemTaskIndex.push({ label: `library item ${item.id} (${item.file})`, taskIdx: idx });
  }

  try {
    const results = await runCompilePoolTasks(tasks);
    for (let i = 0; i < starterEntries.length; i += 1) {
      const res = results[i]!;
      assert.equal(res.ok, true, `${taskLabels[i]} compile failed: ${res.stderr}`);
    }
    for (const entry of itemTaskIndex) {
      const res = results[entry.taskIdx]!;
      assert.equal(res.ok, true, `${entry.label} failed: ${res.stderr}`);
    }
  } finally {
    await closeCompilePool();
  }
  assert(checkedLibraryCount >= 280, `expected >= 280 compiled library items, got ${checkedLibraryCount}`);
  for (const [chapterPath, count] of newHandbookChapterCounts) {
    assert(count >= 4, `expected >= 4 compiled \`\`\`lite snippets from ${chapterPath}, got ${String(count)}`);
  }
});

test('resolveSiteWorkerCount honors LITE_SITE_WORKERS clamping (1..4) and default cap', () => {
  const prev = process.env['LITE_SITE_WORKERS'];
  try {
    delete process.env['LITE_SITE_WORKERS'];
    const def = resolveSiteWorkerCount();
    assert(def >= 1 && def <= 2, `expected default worker count in 1..2, got ${String(def)}`);
    process.env['LITE_SITE_WORKERS'] = '0';
    assert.equal(resolveSiteWorkerCount(), 1);
    process.env['LITE_SITE_WORKERS'] = '1';
    assert.equal(resolveSiteWorkerCount(), 1);
    process.env['LITE_SITE_WORKERS'] = '3';
    assert.equal(resolveSiteWorkerCount(), 3);
    process.env['LITE_SITE_WORKERS'] = '99';
    assert.equal(resolveSiteWorkerCount(), 4);
  } finally {
    if (prev === undefined) delete process.env['LITE_SITE_WORKERS'];
    else process.env['LITE_SITE_WORKERS'] = prev;
  }
});

test('resolveCompilerWasmPath prefers checked-in bootstrap/compiler.wasm and runtime errors avoid data-URL truncation', async () => {
  const trackedWasm = join(root, 'bootstrap', 'compiler.wasm');
  const trackedShaBefore = createHash('sha256').update(readFileSync(trackedWasm)).digest('hex');
  assert.equal(trackedShaBefore, bootstrapSeed.wasmArtifactSha256, 'tracked bootstrap/compiler.wasm must match bootstrap/seed.ts wasmArtifactSha256');

  const sourceSha = computeCompilerSourceSha256(root);
  assert.match(sourceSha, /^[0-9a-f]{64}$/, 'computeCompilerSourceSha256 must return 64-hex SHA-256');
  assert.equal(sourceSha, bootstrapSeed.sourceSha256, 'HEAD compiler source SHA-256 must match bootstrap/seed.ts sourceSha256');
  assert.equal(isCompilerSourceMatchingSeed(root), true);

  /* S1 matching-seed fast path */
  const resolvedWasm = resolveCompilerWasmPath();
  assert.equal(resolvedWasm, trackedWasm, 'resolveCompilerWasmPath must prefer checked-in bootstrap/compiler.wasm when compiler sources match seed');

  /* S2 diverged-seed fallback path (isolated temp root with cached HEAD compiler.wasm under dist/compiler-cache/) */
  const scratchRoot = mkdtempSync(join(tmpdir(), 'lite-seed-skew-'));
  try {
    mkdirSync(join(scratchRoot, 'lib', 'lite', 'compiler'), { recursive: true });
    mkdirSync(join(scratchRoot, 'bootstrap'), { recursive: true });
    writeFileSync(join(scratchRoot, 'lib', 'lite', 'compiler', 'root.lts'), '/* diverged compiler source */\n', 'utf8');
    writeFileSync(join(scratchRoot, 'bootstrap', 'compiler.wasm'), Buffer.from('stale-seed-placeholder'));
    const divergedSrcSha = computeCompilerSourceSha256(scratchRoot);
    assert.notEqual(divergedSrcSha, bootstrapSeed.sourceSha256);
    assert.equal(isCompilerSourceMatchingSeed(scratchRoot), false);
    assert.equal(tryReadCachedHeadCompilerWasm(divergedSrcSha, scratchRoot), null);

    const cacheKey = createHash('sha256').update(`wasm:${divergedSrcSha}`, 'utf8').digest('hex');
    const cacheDir = join(scratchRoot, 'dist', 'compiler-cache', cacheKey);
    mkdirSync(cacheDir, { recursive: true });
    const fakeWasmBytes = Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);
    const fakeWasmPath = join(cacheDir, 'compiler.wasm');
    writeFileSync(fakeWasmPath, fakeWasmBytes);
    const fakeArtSha = createHash('sha256').update(fakeWasmBytes).digest('hex');
    writeFileSync(
      join(cacheDir, 'provenance.json'),
      JSON.stringify({
        target: 'wasm',
        sourceSha256: divergedSrcSha,
        builderSha256: bootstrapSeed.cArtifactSha256,
        artifactSha256: fakeArtSha,
      }),
      'utf8',
    );
    assert.equal(tryReadCachedHeadCompilerWasm(divergedSrcSha, scratchRoot), fakeWasmPath);
    const resolvedDiverged = resolveCompilerWasmPath({ root: scratchRoot });
    assert.equal(resolvedDiverged, fakeWasmPath, 'resolveCompilerWasmPath must route diverged compiler sources to dist/compiler-cache/ instead of stale bootstrap/compiler.wasm');
  } finally {
    rmSync(scratchRoot, { recursive: true, force: true });
  }

  const trackedShaAfter = createHash('sha256').update(readFileSync(trackedWasm)).digest('hex');
  assert.equal(trackedShaAfter, bootstrapSeed.wasmArtifactSha256, 'tracked bootstrap/compiler.wasm must remain untouched');

  /* Minimal valid .wasm module importing ("lite_host", "missing_fn_probe"): () -> () */
  const modName = Buffer.from('lite_host', 'utf8');
  const fldName = Buffer.from('missing_fn_probe', 'utf8');
  const importBody = [0x01, modName.length, ...modName, fldName.length, ...fldName, 0x00, 0x00];
  const badWasm = new Uint8Array([
    0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
    0x01, 0x04, 0x01, 0x60, 0x00, 0x00,
    0x02, importBody.length, ...importBody,
  ]);
  assert.equal(WebAssembly.validate(badWasm), true, 'probe wasm must be structurally valid');

  let caught: unknown;
  try {
    await runLiteWasm(badWasm);
  } catch (err) {
    caught = err;
  }
  assert(caught instanceof WebAssembly.LinkError, `expected WebAssembly.LinkError, got ${String(caught)}`);
  assert(caught.message.includes('missing_fn_probe'), `expected LinkError message to mention missing_fn_probe, got: ${caught.message}`);

  /* Verify uncaught LinkError in a subprocess prints the full LinkError rather than a 64 KiB truncated data: URL. */
  const probe = spawnSync(
    process.execPath,
    [
      '-e',
      `import('./site/compile.ts').then(async (m) => { await m.runLiteWasm(new Uint8Array(${JSON.stringify(Array.from(badWasm))})); });`,
    ],
    { cwd: root, encoding: 'utf8' },
  );
  assert.notEqual(probe.status, 0, 'uncaught LinkError probe must exit non-zero');
  assert(probe.stderr.includes('LinkError') && probe.stderr.includes('missing_fn_probe'), `expected readable LinkError in stderr, got:\n${probe.stderr.slice(0, 500)}`);
  assert(!probe.stderr.includes('data:text/javascript;base64,'), `stderr must not contain a >64 KiB data: URL:\n${probe.stderr.slice(0, 500)}`);
  assert(probe.stderr.length < 4096, `expected concise uncaught LinkError stderr, got ${probe.stderr.length} bytes`);
  const runtimeCacheDir = join(root, 'dist', 'cache', 'site-runtime');
  assert(
    existsSync(runtimeCacheDir) && readdirSync(runtimeCacheDir).some((f) => f.startsWith('wasm-runtime-') && f.endsWith('.mjs')),
    `expected materialized wasm-runtime-*.mjs under ${runtimeCacheDir}`,
  );
});

test('checkTrackedSeedStdlibCompat verifies tracked bootstrap/compiler.wasm compiles all live public stdlib modules', async () => {
  const sourceSha = computeCompilerSourceSha256(root);
  assert.match(sourceSha, /^[0-9a-f]{64}$/);
  assert.equal(sourceSha, bootstrapSeed.sourceSha256);

  const compat = await checkTrackedSeedStdlibCompat(root);
  assert.equal(compat.ok, true, `seed-compat failed: ${compat.error || compat.stderr}`);
  assert(compat.moduleCount >= 90, `expected >= 90 public stdlib modules tested, got ${compat.moduleCount}`);
  assert.equal(compat.seedPath, join(root, 'bootstrap', 'compiler.wasm'));
});

test('computeSampleCacheSalt hashes the exact live stdlib VFS file set and ignores lib/tests & compiler sources', () => {
  const vfs = getStdlibVfsFiles();
  for (const expected of [
    '/project/lib/type/soa.lt',
    '/project/lib/core/io.lt',
    '/project/lib/data/json.lt',
    '/project/lib/$preload.lt',
    '/project/lib/lite.lt',
  ]) {
    assert.equal(vfs.has(expected), true, `expected stdlib VFS to include ${expected}`);
  }
  for (const key of vfs.keys()) {
    assert.equal(key.startsWith('/project/lib/tests/'), false, `stdlib VFS must exclude lib/tests/: ${key}`);
    assert.equal(key.startsWith('/project/lib/lite/compiler/'), false, `stdlib VFS must exclude lib/lite/compiler/: ${key}`);
  }

  assert.equal(getStdlibVfsSha256(), computeStdlibVfsSha256(vfs));
  const baseSalt = computeSampleCacheSalt();
  assert.equal(baseSalt, computeSampleCacheSalt(vfs));

  /* Mutating any real stdlib file must invalidate computeSampleCacheSalt() */
  const mutatedStdlib = new Map(vfs);
  mutatedStdlib.set('/project/lib/type/soa.lt', Buffer.from(`${Buffer.from(vfs.get('/project/lib/type/soa.lt')!).toString('utf8')}\n/* salt probe */\n`, 'utf8'));
  assert.notEqual(computeSampleCacheSalt(mutatedStdlib), baseSalt, 'editing lib/type/soa.lt must invalidate sample cache salt');

  /* Injecting lib/tests/** or lib/lite/compiler/** must NOT invalidate computeSampleCacheSalt() */
  const withExcluded = new Map(vfs);
  withExcluded.set('/project/lib/tests/dummy.test.lts', Buffer.from('/* test */\n', 'utf8'));
  withExcluded.set('/project/lib/lite/compiler/dummy.lt', Buffer.from('/* compiler */\n', 'utf8'));
  assert.equal(computeSampleCacheSalt(withExcluded), baseSalt, 'lib/tests/** and lib/lite/compiler/** must not perturb stdlib VFS cache salt');
});

test('orb-catcher-game tutorial exports Play hooks, renders non-zero pixels, and all repo onCanvas* hooks carry #export (INC-20261211-01)', async () => {
  const tutorialRel = 'language/learn/tutorials/graphics/arcade/orb-catcher-game/main.lts';
  const tutorialSrc = readFileSync(join(root, tutorialRel), 'utf8');
  const compiled = await compileLiteWithWasm({
    source: tutorialSrc,
    file: tutorialRel,
    emit: 'wasm',
    opt: 'Odev',
  });
  assert.equal(compiled.ok, true, `${tutorialRel} wasm compile failed: ${compiled.stderr}`);
  assert(compiled.bytes !== null && compiled.bytes.length > 0, `${tutorialRel}: empty wasm bytes`);

  const mod = new WebAssembly.Module(compiled.bytes);
  const exportNames = new Set(WebAssembly.Module.exports(mod).map((e) => e.name));
  for (const required of [
    '__lite_play_onCanvasInit',
    '__lite_play_onCanvasUpdate',
    '__lite_play_onCanvasKeyDown',
    '__lite_play_onCanvasPointerMove',
  ]) {
    assert.equal(exportNames.has(required), true, `${tutorialRel}: missing required WASM export ${required}`);
  }

  const runRes = await runLiteWasm(compiled.bytes, { interactiveSurface: true });
  assert.equal(runRes.exitCode, 0, `${tutorialRel}: unexpected exitCode=${String(runRes.exitCode)} stderr=${runRes.stderr}`);
  assert(runRes.play !== null, `${tutorialRel}: expected active Play session`);
  try {
    const countNonZeroRgba = (frame: { width: number; height: number; ops?: number[]; pixels?: number[]; rgba?: Uint8Array | Uint8ClampedArray }): number => {
      assert(frame.width > 0 && frame.height > 0, `${tutorialRel}: invalid frame dimensions ${frame.width}x${frame.height}`);
      const rgba = new Uint8ClampedArray(frame.width * frame.height * 4);
      renderFrameToImageData(frame, rgba, frame.width, frame.height);
      let nonZero = 0;
      for (let i = 0; i < rgba.length; i += 4) {
        if ((rgba[i] ?? 0) !== 0 || (rgba[i + 1] ?? 0) !== 0 || (rgba[i + 2] ?? 0) !== 0 || (rgba[i + 3] ?? 0) !== 0) {
          nonZero += 1;
        }
      }
      return nonZero;
    };

    const initNonZero = countNonZeroRgba(runRes.play.frame());
    assert(initNonZero > 0, `${tutorialRel}: expected non-zero rendered pixels on init, got ${initNonZero}`);

    assert.equal(typeof runRes.play.update, 'function', `${tutorialRel}: expected play.update hook`);
    runRes.play.update(40);
    const updateNonZero = countNonZeroRgba(runRes.play.frame());
    assert(updateNonZero > 0, `${tutorialRel}: expected non-zero rendered pixels after update, got ${updateNonZero}`);
  } finally {
    runRes.play.stop();
  }

  /* Ensure zero .lt/.lts files under language/ or samples/ define onCanvas* hooks without #export("__lite_play_onCanvas*"). */
  const missingExports: string[] = [];
  const walk = (dir: string): void => {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full);
      } else if (ent.isFile() && (ent.name.endsWith('.lt') || ent.name.endsWith('.lts'))) {
        const text = readFileSync(full, 'utf8');
        const re = /\b(onCanvas(?:Init|Update|KeyDown|KeyUp|PointerDown|PointerMove|PointerUp))\s*:=\s*fn\b([^\n{]*)\{/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(text)) !== null) {
          const hook = m[1]!;
          const sig = m[2] ?? '';
          const expectedAttr = `#export("__lite_play_${hook}")`;
          if (!sig.includes(expectedAttr)) {
            missingExports.push(`${full.slice(root.length + 1)}: ${hook} missing ${expectedAttr}`);
          }
        }
      }
    }
  };
  walk(join(root, 'language'));
  walk(join(root, 'samples'));
  assert.deepEqual(missingExports, [], `Found onCanvas* definitions missing #export("__lite_play_onCanvas*"):\n${missingExports.join('\n')}`);
});

test('Wave 073 anti-regression guard: WASM host runtimes stay ABI-opaque and free of algorithmic JS shims', () => {
  const hostFiles = [
    join(root, 'site', 'wasm-runtime.ts'),
    join(root, 'bootstrap', 'lite-wasm-host-core.ts'),
    join(root, 'bootstrap', 'compiler-wasm-host.ts'),
  ];
  const bannedAlways = [
    'SHA256',
    'GLYPH_',
    'fill_triangle',
    'fill_circle',
    'drawGlyphs',
    'blendPixel',
    'packSsoOrExt',
    'allocLinearList',
    'readLinearList',
    'Math.random',
    'surf_fill_rect',
    'vm_arena_',
    'canvasOps',
    '__lite_play_canvas_pixels',
    '__lite_play_canvas_take_ops',
    '__lite_play_audio_drain',
    'time_local_date',
    'allocString',
    'allocConstString',
  ];
  for (const fp of hostFiles) {
    const src = readFileSync(fp, 'utf8');
    for (const tok of bannedAlways) {
      assert(!src.includes(tok), `${fp} must not contain banned Wave 073 token: ${tok}`);
    }
  }
  const siteRtSrc = readFileSync(join(root, 'site', 'wasm-runtime.ts'), 'utf8');
  assert(!siteRtSrc.includes('lt_wasm_'), 'site/wasm-runtime.ts must not contain legacy env.lt_wasm_* shims');

  const coreSrc = readFileSync(join(root, 'bootstrap', 'lite-wasm-host-core.ts'), 'utf8');
  for (const tok of ['__lite_alloc', 'attachLegacyCompilerShims', 'float_to_text', 'float32_to_text', 'proc_env_get_found', 'proc_env_get_val', 'proc_cwd(']) {
    assert(!coreSrc.includes(tok), `bootstrap/lite-wasm-host-core.ts must stay 100% ABI-opaque (found ${tok})`);
    assert(!siteRtSrc.includes(tok) || tok === '__lite_alloc', `site/wasm-runtime.ts must not contain retired shim token (${tok})`);
  }
  const nodeHostSrc = readFileSync(join(root, 'bootstrap', 'compiler-wasm-host.ts'), 'utf8');
  assert(!nodeHostSrc.includes('__lite_alloc') && !nodeHostSrc.includes('attachLegacyCompilerShims'), 'bootstrap/compiler-wasm-host.ts must not reference __lite_alloc or attachLegacyCompilerShims');
});

test('INC-20261211-02: 3D Surface samples run >= 60 frames with bounded WASM memory and zero traps', async () => {
  const sampleFiles = [
    'samples/3d/lit-polyhedra-studio.lts',
    'samples/games/3d/voxel-arena.lts',
    'samples/games/3d/tunnel-racer.lts',
    'samples/3d/terrain-flyover.lts',
  ];
  const tasks: CompileTaskInput[] = sampleFiles.map((file) => ({
    kind: 'compile' as const,
    source: readFileSync(resolve(root, file), 'utf8'),
    file,
    emit: 'wasm' as const,
    opt: 'Odev',
  }));
  const compiledResults = await runCompilePoolTasks(tasks);
  for (let i = 0; i < sampleFiles.length; i += 1) {
    const file = sampleFiles[i]!;
    const compiled = compiledResults[i]!;
    assert.equal(compiled.ok, true, `${file}: compile failed: ${compiled.stderr}`);
    assert(compiled.bytes && compiled.bytes.length > 0, `${file}: empty wasm bytes`);

    const sess = await runLiteWasm(compiled.bytes, { interactiveSurface: true }) as Awaited<ReturnType<typeof runLiteWasm>> & {
      memory?: WebAssembly.Memory | null;
    };
    assert.equal(sess.ok, true, `${file}: session failed: ${sess.error || sess.stderr}`);
    assert.equal(sess.exitCode, 0, `${file}: unexpected exitCode=${String(sess.exitCode)}`);
    assert(sess.play !== null, `${file}: expected interactive Surface play session`);
    assert(sess.memory && sess.memory.buffer, `${file}: expected exported WASM memory`);

    const countDrawn = (rgba: Uint8Array | null | undefined): { nonZero: number; colors: number } => {
      assert(rgba && rgba.length > 0, `${file}: missing RGBA framebuffer`);
      let nonZero = 0;
      const palette = new Set<number>();
      for (let p = 0; p < rgba.length; p += 4) {
        const r = rgba[p] ?? 0;
        const g = rgba[p + 1] ?? 0;
        const b = rgba[p + 2] ?? 0;
        if (r !== 0 || g !== 0 || b !== 0) nonZero += 1;
        palette.add((r << 16) | (g << 8) | b);
      }
      return { nonZero, colors: palette.size };
    };

    try {
      let m5 = 0;
      let m60 = 0;
      let f1Drawn = { nonZero: 0, colors: 0 };
      let f60Drawn = { nonZero: 0, colors: 0 };
      for (let frameIdx = 1; frameIdx <= 60; frameIdx += 1) {
        const st = sess.play.update(0.016);
        assert.equal(st, 0, `${file}: stopped or trapped on frame ${frameIdx} (st=${st})`);
        if (frameIdx === 1) {
          f1Drawn = countDrawn(sess.play.frame().rgba);
        } else if (frameIdx === 5) {
          m5 = sess.memory.buffer.byteLength;
        } else if (frameIdx === 60) {
          m60 = sess.memory.buffer.byteLength;
          f60Drawn = countDrawn(sess.play.frame().rgba);
        }
      }
      assert(f1Drawn.nonZero > 0 && f1Drawn.colors >= 4, `${file}: frame 1 did not render scene (nonZero=${f1Drawn.nonZero}, colors=${f1Drawn.colors})`);
      assert(f60Drawn.nonZero > 0 && f60Drawn.colors >= 4, `${file}: frame 60 did not render scene (nonZero=${f60Drawn.nonZero}, colors=${f60Drawn.colors})`);
      assert(
        m60 < 32 * 1024 * 1024,
        `${file}: WASM memory exceeded 32 MB at frame 60 (${(m60 / (1024 * 1024)).toFixed(2)} MB)`,
      );
      assert(
        m60 - m5 <= 2 * 1024 * 1024,
        `${file}: WASM memory grew > 2 MB from frame 5 to frame 60 (+${((m60 - m5) / (1024 * 1024)).toFixed(2)} MB)`,
      );
    } finally {
      sess.play.stop();
    }
  }
});
