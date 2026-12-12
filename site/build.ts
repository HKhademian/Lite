#!/usr/bin/env node
/** Build the static public showcase site and playground into dist/site/. */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { spawnTool } from '../igniter/artifacts.ts';
import { academyClientJs } from './academy-state.ts';
import { extractModules } from './docs-client.ts';
import {
  brandWordmark,
  proseLite,
  readRepositoryUrl,
  readSourceRevision,
  renderPage,
} from './chrome.ts';
import { buildDocsSection, discoverDocsPayload } from './docs-pages.ts';
import { heroSample, playgroundDefaultSample, sampleGroups, showcaseSamples, type ShowcaseSample } from './groups.ts';
import { highlightLite } from './highlight.ts';
import { buildGymSection } from './gym-pages.ts';
import type { GymCatalog } from './gym-verify.ts';
import { buildLearnSection, type LearnCatalog } from './learn-pages.ts';
import { buildLiteAcademyGraph, collectHtmlIds, validateBuiltSiteReferences } from './lite-uri.ts';
import { buildModulesSection } from './modules-pages.ts';
import { playGroups, playSamples, type PlaySample } from './play-samples.ts';
import { renderPlaygroundClientScript } from './playground-client.ts';
import { collectPlaygroundLibrary } from './playground-library.ts';
import { coiServiceWorkerJs, playgroundWorkerJs } from './playground-worker.ts';
import { wasmRuntimeJs } from './wasm-runtime.ts';
import { renderCodeEditorBlock, renderGeneratedToolbar } from './ui-blocks.ts';
import { searchClientJs, type SearchEntry } from './search.ts';
import { snipsClientJs } from './snips.ts';
import { siteCss } from './styles.ts';
import { buildToolsSection } from './tools-page.ts';
import {
  computeStdlibVfsSha256,
  getCompilerWasmSha256,
  getStdlibVfsSha256,
  resolveCompilerWasmPath,
} from './compile.ts';
import {
  atomicWriteJsonFile,
  closeCompilePool,
  resolveSiteWorkerCount,
  runCompilePoolTasks,
  type SampleTaskInput,
} from './compile-pool.ts';

type AnySample = ShowcaseSample | PlaySample;

type RenderedSample = AnySample & Readonly<{
  source: string;
  sourceHtml: string;
  generatedWat: string;
  watHtml: string;
  output: string;
  previewSvg?: string;
  badge?: string;
}>;

export type BuildSiteOptions = Readonly<{
  lightSwitchShine?: boolean;
  verbose?: boolean;
}>;

const root = dirname(import.meta.dirname);
const outputDir = join(root, 'dist', 'site');

function coreModuleIdentity(relPath: string): string {
  switch (relPath) {
    case 'lib/core/io.lt': return 'lite.core.io.v1';
    case 'lib/type/unit.lt': return 'lite.type.unit.v1';
    case 'lib/type/ops.lt': return 'lite.type.ops.v1';
    case 'lib/type/int.lt': return 'lite.type.int.v1';
    case 'lib/type/uint.lt': return 'lite.type.uint.v1';
    case 'lib/type/float.lt': return 'lite.type.float.v1';
    case 'lib/type/number.lt': return 'lite.type.number.v1';
    case 'lib/type/scalar.lt': return 'lite.type.scalar.v1';
    case 'lib/type/bool.lt': return 'lite.type.bool.v1';
    case 'lib/type/string.lt': return 'lite.type.string.v1';
    case 'lib/type/list.lt': return 'lite.type.list.v1';
    case 'lib/type/array.lt': return 'lite.type.array.v1';
    case 'lib/type/map.lt': return 'lite.type.map.v1';
    case 'lib/type/set.lt': return 'lite.type.set.v1';
    case 'lib/type/collection.lt': return 'lite.type.collection.v1';
    case 'lib/type/rc.lt': return 'lite.type.rc.v1';
    case 'lib/type/slice.lt': return 'lite.type.slice.v1';
    case 'lib/type/simd.lt': return 'lite.type.simd.v1';
    case 'lib/type/soa.lt': return 'lite.type.soa.v1';
    case 'lib/type/option.lt': return 'lite.type.option.v1';
    case 'lib/type/error.lt': return 'lite.type.error.v1';
    case 'lib/core/file.lt': return 'lite.core.file.v1';
    case 'lib/core/process.lt': return 'lite.core.process.v1';
    case 'lib/core/crypto.lt': return 'lite.core.crypto.v1';
    case 'lib/core/time.lt': return 'lite.core.time.v1';
    case 'lib/gfx/surface.lt': return 'lite.gfx.surface.v1';
    default: return '';
  }
}

export function computeSampleCacheSalt(vfsOverride?: ReadonlyMap<string, Uint8Array>): string {
  const h = createHash('sha256');
  h.update('site-samples-v4-wasm\0');
  h.update(getCompilerWasmSha256());
  h.update('\0');
  h.update(vfsOverride !== undefined ? computeStdlibVfsSha256(vfsOverride) : getStdlibVfsSha256());
  for (const rel of ['bootstrap/lite-wasm-host-core.ts', 'site/wasm-runtime.ts', 'site/canvas-preview.ts']) {
    const p = resolve(root, rel);
    if (existsSync(p)) { h.update('\0' + rel + '\0'); h.update(readFileSync(p)); }
  }
  return h.digest('hex').slice(0, 24);
}

type PreparedSampleJob = Readonly<{
  sample: AnySample;
  isPlay: boolean;
  badge?: string;
  source: string;
  cacheFile?: string;
  cached?: RenderedSample;
}>;

function prepareSampleJob(sample: AnySample, isPlay: boolean, badge?: string, cacheSalt?: string): PreparedSampleJob {
  const fullPath = resolve(root, sample.file);
  const source = readFileSync(fullPath, 'utf8');
  let cacheFile: string | undefined;
  if (cacheSalt !== undefined && process.env['LITE_SITE_NO_CACHE'] !== '1') {
    const key = createHash('sha256')
      .update(cacheSalt)
      .update('\0').update(sample.id)
      .update('\0').update(sample.file)
      .update('\0').update(source)
      .update('\0').update(JSON.stringify(sample.args))
      .update('\0').update(sample.stdin)
      .update('\0').update(badge ?? '')
      .digest('hex').slice(0, 32);
    const cacheDir = join(root, 'dist', 'cache', 'site-samples');
    cacheFile = join(cacheDir, `${key}.json`);
    if (existsSync(cacheFile)) {
      try {
        const cached = JSON.parse(readFileSync(cacheFile, 'utf8')) as RenderedSample;
        return { sample, isPlay, ...(badge !== undefined ? { badge } : {}), source, cacheFile, cached };
      } catch {
        /* ignore corrupt cache entry and rebuild */
      }
    }
  }
  return { sample, isPlay, ...(badge !== undefined ? { badge } : {}), source, ...(cacheFile !== undefined ? { cacheFile } : {}) };
}

type EcosystemCounts = Readonly<{
  lessons: number;
  tutorials: number;
  drills: number;
  workouts: number;
  docsPages: number;
  modules: number;
}>;

/** Generates `/`, `/gallery/`, and `/playground/` page bodies via `tools/src/site-pages.lts`. */
function buildSitePages(options: Readonly<{
  rendered: ReadonlyMap<string, RenderedSample>;
  renderedPlay: ReadonlyMap<string, RenderedSample>;
  repoUrl: string;
  counts: EcosystemCounts;
}>): Readonly<{ homeBody: string; galleryBody: string; playgroundBody: string }> {
  const { rendered, renderedPlay, repoUrl, counts } = options;
  if (!rendered.has(heroSample.id)) throw new Error("missing rendered hero sample");
  const pgPayload = [
    ...Array.from(rendered.values()).map(s => ({
      id: s.id,
      title: s.title,
      file: s.file,
      showOutput: s.showOutput === true,
      play: false,
    })),
    ...Array.from(renderedPlay.values()).map(s => ({
      id: s.id,
      title: s.title,
      file: s.file,
      showOutput: false,
      play: true,
    })),
  ];
  const serialized = JSON.stringify(pgPayload).replaceAll("<", "\\u003c");
  const pgScriptHtml = renderPlaygroundClientScript(serialized, playgroundDefaultSample.id);

  const mapSample = (s: RenderedSample) => ({
    id: s.id,
    group: s.group,
    title: s.title,
    note: s.note,
    file: s.file,
    args: s.args,
    stdin: s.stdin,
    showOutput: s.showOutput === true,
    sourceHtml: s.sourceHtml,
    output: s.output,
    badge: s.badge ?? "",
    previewSvg: s.previewSvg ?? "",
  });

  const result = spawnTool("site-pages", [], {
    cwd: root,
    input: JSON.stringify({
      repoUrl,
      brandWordmark,
      proseLite,
      heroSampleId: heroSample.id,
      heroSampleFile: heroSample.file,
      defaultSampleTitle: playgroundDefaultSample.title,
      counts,
      sampleGroups: sampleGroups.map(g => ({ id: g.id, title: g.title, description: g.description, folder: g.folder ?? "" })),
      playGroups: playGroups.map(g => ({ id: g.id, title: g.title, description: g.description, folder: g.folder })),
      renderedSamples: showcaseSamples.map(s => rendered.get(s.id)).filter((s): s is RenderedSample => s !== undefined).map(mapSample),
      renderedPlaySamples: playSamples.map(s => renderedPlay.get(s.id)).filter((s): s is RenderedSample => s !== undefined).map(mapSample),
      pgEditorBlockHtml: renderCodeEditorBlock({
        textareaId: "pg-editor",
        ariaLabel: "Lite source editor",
        preCodeId: "pg-source",
        gutterId: "pg-editor-gutter",
      }),
      pgCodeModeBarHtml: renderGeneratedToolbar({
        id: "pg-code-modes",
        buttonIdPrefix: "mode-",
        ariaLabel: "Portability view",
      }),
      pgScriptHtml,
    }),
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0 || result.signal !== null) {
    throw new Error(`lite site-pages failed (${result.status ?? result.signal}): ${result.stderr}`);
  }
  return JSON.parse(result.stdout) as { homeBody: string; galleryBody: string; playgroundBody: string };
}

export function parseBuildArgs(argv: readonly string[]): BuildSiteOptions {
  let lightSwitchShine = true;
  let verbose: boolean | undefined;
  for (const arg of argv) {
    if (arg === '--no-light-switch-shine' || arg === '--light-switch-shine=false') {
      lightSwitchShine = false;
    } else if (arg === '--light-switch-shine' || arg === '--light-switch-shine=true') {
      lightSwitchShine = true;
    } else if (arg === '--verbose' || arg === '-v') {
      verbose = true;
    } else if (arg === '--quiet' || arg === '-q') {
      verbose = false;
    } else {
      throw new Error(`unknown site build flag: ${arg}`);
    }
  }
  return verbose === undefined ? { lightSwitchShine } : { lightSwitchShine, verbose };
}

export function formatBuildInfo(info: Readonly<{
  commit: string;
  timestamp: string;
  samples: number;
  lessons: number;
  tutorials: number;
  gymExercises: number;
  docsPages: number;
  modules: number;
  lightSwitchShine: boolean;
}>): string {
  return JSON.stringify(
    {
      commit: info.commit,
      shortCommit: info.commit.slice(0, 12),
      timestamp: info.timestamp,
      samples: info.samples,
      lessons: info.lessons,
      tutorials: info.tutorials,
      gymExercises: info.gymExercises,
      docsPages: info.docsPages,
      modules: info.modules,
      lightSwitchShine: info.lightSwitchShine,
    },
    null,
    2,
  ) + '\n';
}

export async function buildSite(options?: BuildSiteOptions): Promise<void> {
  const buildStart = performance.now();
  const verbose =
    options?.verbose ??
    (process.env['CI'] === 'true' ||
      process.env['GITHUB_ACTIONS'] === 'true' ||
      process.env['LITE_SITE_VERBOSE'] === '1');
  const totalPhases = 12;
  let phaseIndex = 0;
  const phaseMs: string[] = [];
  const logProgress = (message: string): void => {
    if (!verbose) return;
    const elapsed = ((performance.now() - buildStart) / 1000).toFixed(1);
    const rssMb = (process.memoryUsage().rss / 1048576).toFixed(0);
    process.stdout.write(`[site +${elapsed}s | ${rssMb}MB] ${message}\n`);
  };
  const timePhase = async <T>(label: string, fn: () => T | Promise<T>, describeResult?: (value: T) => string): Promise<T> => {
    phaseIndex += 1;
    const stepTag = `[${String(phaseIndex)}/${String(totalPhases)}] ${label}`;
    logProgress(`${stepTag}: starting...`);
    const t0 = performance.now();
    const res = await fn();
    const elapsedMs = Math.round(performance.now() - t0);
    phaseMs.push(`${label}=${String(elapsedMs)}ms`);
    const extra = describeResult ? ` (${describeResult(res)})` : '';
    logProgress(`${stepTag}: done in ${(elapsedMs / 1000).toFixed(2)}s${extra}`);
    return res;
  };
  const lightSwitchShine = options?.lightSwitchShine ?? true;
  const repoUrl = readRepositoryUrl();
  const rev = readSourceRevision();
  logProgress(
    `Starting Lite site build (${String(showcaseSamples.length)} showcase + ${String(playSamples.length)} play samples, workers=${String(resolveSiteWorkerCount())}, rev=${rev.commit.slice(0, 12)})`,
  );
  try {
  const compWasmPath = timePhase('compiler-wasm', () => resolveCompilerWasmPath());
  const compWasmPathResolved = await compWasmPath;
  const rendered = new Map<string, RenderedSample>();
  const renderedPlay = new Map<string, RenderedSample>();

  const playBadgeByGroup = new Map(playGroups.map(group => [group.id, group.badge]));
  await timePhase(
    'samples',
    async () => {
      const sampleSalt = computeSampleCacheSalt();
      const jobs: PreparedSampleJob[] = [
        ...showcaseSamples.map((sample) => prepareSampleJob(sample, false, undefined, sampleSalt)),
        ...playSamples.map((sample) => prepareSampleJob(sample, true, playBadgeByGroup.get(sample.group), sampleSalt)),
      ];
      const totalSamples = jobs.length;
      let done = 0;
      let cacheHits = 0;
      const reportSample = (sampleFile: string, cached: boolean): void => {
        done += 1;
        if (cached) cacheHits += 1;
        if (done % 5 === 0 || done === totalSamples) {
          logProgress(
            `  samples ${String(done)}/${String(totalSamples)} (${String(cacheHits)} cached, ${String(done - cacheHits)} built; last=${sampleFile})`,
          );
        }
      };

      const uncachedJobs: PreparedSampleJob[] = [];
      const uncachedTasks: SampleTaskInput[] = [];
      for (const job of jobs) {
        if (job.cached !== undefined) {
          reportSample(job.sample.file, true);
        } else {
          uncachedJobs.push(job);
          uncachedTasks.push({
            kind: 'sample',
            source: job.source,
            file: job.sample.file,
            title: job.sample.title,
            stdin: job.sample.stdin,
            args: job.sample.args,
          });
        }
      }

      const poolResults = await runCompilePoolTasks(uncachedTasks, {
        onTaskDone: (idx) => {
          reportSample(uncachedJobs[idx]!.sample.file, false);
        },
      });
      const builtByJob = new Map<PreparedSampleJob, RenderedSample>();
      for (let i = 0; i < uncachedJobs.length; i += 1) {
        const job = uncachedJobs[i]!;
        const res = poolResults[i]!;
        if (!res.ok) {
          throw new Error(res.error ?? `failed to compile or run ${job.sample.file}`);
        }
        const renderedSample: RenderedSample = {
          ...job.sample,
          source: job.source,
          sourceHtml: highlightLite(job.source.trimEnd()),
          generatedWat: '',
          watHtml: '',
          output: res.stdout,
          ...(res.previewSvg !== undefined ? { previewSvg: res.previewSvg } : {}),
          ...(job.badge !== undefined ? { badge: job.badge } : {}),
        };
        if (job.cacheFile !== undefined) {
          atomicWriteJsonFile(job.cacheFile, renderedSample);
        }
        builtByJob.set(job, renderedSample);
      }

      for (const job of jobs) {
        const finalSample = job.cached ?? builtByJob.get(job)!;
        if (job.isPlay) renderedPlay.set(job.sample.id, finalSample);
        else rendered.set(job.sample.id, finalSample);
      }
      return { total: totalSamples, cached: cacheHits, built: totalSamples - cacheHits };
    },
    (s) => `${String(s.total)} total, ${String(s.cached)} cached, ${String(s.built)} built`,
  );

  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(join(outputDir, 'runtime'), { recursive: true });
  mkdirSync(join(outputDir, 'gallery'), { recursive: true });
  mkdirSync(join(outputDir, 'playground', 'samples'), { recursive: true });

  writeFileSync(join(outputDir, 'style.css'), siteCss);
  cpSync(join(root, 'brand', 'lite-favicon.svg'), join(outputDir, 'favicon.svg'));
  mkdirSync(join(outputDir, 'brand'), { recursive: true });
  for (const svgFile of ['lite-wordmark.svg', 'lite-mark.svg', 'lite-mark-minimal.svg', 'lite-favicon.svg', 'identity-in-use.svg']) {
    const srcSvg = join(root, 'brand', svgFile);
    if (existsSync(srcSvg)) cpSync(srcSvg, join(outputDir, 'brand', svgFile));
  }

  const codeViewJs = stripTypeScriptTypes(readFileSync(join(root, 'site', 'code-view.ts'), 'utf8'), { mode: 'strip' });
  const editorClientJs = stripTypeScriptTypes(readFileSync(join(root, 'site', 'editor-client.ts'), 'utf8'), { mode: 'strip' });
  const highlightJs = stripTypeScriptTypes(readFileSync(join(root, 'site', 'highlight.ts'), 'utf8'), { mode: 'strip' });
  const playStageJs = stripTypeScriptTypes(readFileSync(join(root, 'site', 'play-stage.ts'), 'utf8'), { mode: 'strip' });

  const stdlib: Record<string, Readonly<{ path: string; display: string; identity: string; text: string }>> = {};
  const collectStdlibDir = (ns: string, dir: string, modPrefix: string, relPrefix: string): void => {
    if (!existsSync(dir)) return;
    for (const ent of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (ent.isDirectory()) {
        collectStdlibDir(ns, join(dir, ent.name), `${modPrefix}/${ent.name}`, `${relPrefix}/${ent.name}`);
      } else if (ent.name.endsWith('.lt') || ent.name.endsWith('.c') || ent.name.endsWith('.h')) {
        const relPath = `${relPrefix}/${ent.name}`;
        const text = readFileSync(join(dir, ent.name), 'utf8');
        const modName = ent.name.endsWith('.lt') ? `${modPrefix}/${ent.name.slice(0, -3)}` : `${modPrefix}/${ent.name}`;
        stdlib[modName] = { path: relPath, display: relPath, identity: coreModuleIdentity(relPath), text };
      }
    }
  };
  for (const ns of ['lite/intrinsic', 'type', 'core', 'math', 'ds', 'data', 'external/internal/c', 'gfx', 'media', 'ui'] as const) {
    collectStdlibDir(ns, join(root, 'lib', ns), ns, `lib/${ns}`);
  }
  const preloadRelPath = 'lib/$preload.lt';
  stdlib['$preload'] = {
    path: preloadRelPath,
    display: preloadRelPath,
    identity: coreModuleIdentity(preloadRelPath),
    text: readFileSync(join(root, preloadRelPath), 'utf8')
  };
  const contextRelPath = 'lib/$context.lt';
  stdlib['$context'] = {
    path: contextRelPath,
    display: contextRelPath,
    identity: coreModuleIdentity(contextRelPath),
    text: readFileSync(join(root, contextRelPath), 'utf8')
  };
  const stdlibManifestRelPath = 'lib/lite.lt';
  stdlib['$manifest'] = {
    path: stdlibManifestRelPath,
    display: stdlibManifestRelPath,
    identity: coreModuleIdentity(stdlibManifestRelPath),
    text: readFileSync(join(root, stdlibManifestRelPath), 'utf8')
  };
  const stdlibJson = JSON.stringify(stdlib);

  for (const targetDir of [join(outputDir, 'runtime'), join(outputDir, 'playground')]) {
    writeFileSync(join(targetDir, 'code-view.js'), codeViewJs);
    writeFileSync(join(targetDir, 'editor-client.js'), editorClientJs);
    writeFileSync(join(targetDir, 'highlight.js'), highlightJs);
    writeFileSync(join(targetDir, 'play-stage.js'), playStageJs);
    writeFileSync(join(targetDir, 'worker.js'), playgroundWorkerJs);
    writeFileSync(join(targetDir, 'wasm-runtime.js'), wasmRuntimeJs);
    writeFileSync(join(targetDir, 'stdlib.json'), stdlibJson);
    cpSync(compWasmPathResolved, join(targetDir, 'compiler.wasm'));
  }
  writeFileSync(join(outputDir, 'playground', 'coi-serviceworker.js'), coiServiceWorkerJs);
  writeFileSync(join(outputDir, 'runtime', 'academy.js'), academyClientJs);
  writeFileSync(join(outputDir, 'runtime', 'search.js'), searchClientJs);
  writeFileSync(join(outputDir, 'runtime', 'snips.js'), snipsClientJs);

  const extractedModules = await timePhase('extract-modules', () => extractModules(root), (m) => `${String(m.length)} modules`);
  const playgroundLibrary = await timePhase('library', () => collectPlaygroundLibrary({
    rootDir: root,
    samples: [...showcaseSamples, ...playSamples],
  }), (lib) => `${String(lib.length)} entries`);
  const discoveredDocs = await timePhase('discover-docs', () => discoverDocsPayload(), (d) => `${String(d.rendered.length)} docs`);
  const renderedDocByPath = new Map(discoveredDocs.rendered.map((d) => [d.path, d]));
  const learnCatalog = JSON.parse(readFileSync(join(root, 'language', 'learn', 'catalog.json'), 'utf8')) as LearnCatalog;
  const gymCatalog = JSON.parse(readFileSync(join(root, 'language', 'gym', 'catalog.json'), 'utf8')) as GymCatalog;

  const graph = buildLiteAcademyGraph({
    rootDir: root,
    repoUrl,
    docs: discoveredDocs.metas.map((m) => {
      const ren = renderedDocByPath.get(m.sourcePath);
      return {
        ...m,
        title: ren?.title ?? m.navLabel,
        ...(ren ? { anchors: collectHtmlIds(ren.html) } : {}),
      };
    }),
    modules: extractedModules,
    learnLessons: learnCatalog.tracks.flatMap((tr) =>
      tr.lessons.map((l) => ({
        id: l.id,
        slug: l.slug,
        title: l.title,
        kind: l.kind,
        trackId: tr.id,
        trackTitle: tr.title,
        environment: l.environment,
        guideFile: l.guideFile,
        sourceFile: l.sourceFile,
        docs: l.docs,
      })),
    ),
    gymExercises: gymCatalog.exercises.map((e) => ({
      id: e.id,
      slug: e.slug,
      title: e.title,
      mode: e.mode,
      belt: e.belt,
      domain: e.domain,
      subGroup: e.subGroup,
      promptFile: e.promptFile,
      solutionFile: e.solutionFile,
      relatedDocs: e.relatedDocs,
      relatedLessons: e.relatedLessons,
    })),
    showcaseSamples,
    playSamples,
    playGroups,
    playgroundLibrary,
  });

  const toolsOut = await timePhase('tools', () => buildToolsSection({ repoUrl, rev, lightSwitchShine }));
  mkdirSync(join(outputDir, 'tools'), { recursive: true });
  writeFileSync(join(outputDir, 'tools', 'index.html'), toolsOut.html);

  const learnOut = await timePhase('learn', () => buildLearnSection({
    modules: extractedModules,
    showcaseSamples,
    playSamples,
    repoUrl,
    rev,
    lightSwitchShine,
    graph,
  }), (out) => `${String(out.lessonCount)} lessons, ${String(out.tutorialCount)} tutorials`);
  for (const [relPath, html] of learnOut.files) {
    const dest = join(outputDir, relPath);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, html);
  }

  const gymOut = await timePhase('gym', () => buildGymSection({
    modules: extractedModules,
    showcaseSamples,
    playSamples,
    repoUrl,
    rev,
    lightSwitchShine,
    graph,
  }), (out) => `${String(out.exerciseCount)} exercises`);
  for (const [relPath, content] of gymOut.files) {
    const dest = join(outputDir, relPath);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, content);
  }

  const docsOut = await timePhase('docs', () => buildDocsSection({
    showcaseSamples,
    playSamples,
    repoUrl,
    rev,
    lightSwitchShine,
    discovered: discoveredDocs,
    graph,
  }), (out) => `${String(out.files.size)} pages`);
  for (const [relPath, html] of docsOut.files) {
    const dest = join(outputDir, relPath);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, html);
  }

  const modulesOut = await timePhase('modules', () => buildModulesSection({
    modules: extractedModules,
    showcaseSamples,
    playSamples,
    playGroups,
    repoUrl,
    rev,
    lightSwitchShine,
    graph,
  }), (out) => `${String(out.files.size)} pages`);
  for (const [relPath, html] of modulesOut.files) {
    const dest = join(outputDir, relPath);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, html);
  }

  writeFileSync(join(outputDir, 'link-graph.json'), graph.toJson());

  const searchEntries: SearchEntry[] = [
    { kind: 'learn', title: 'Learn Lite', subtitle: 'Guided ability course, Quickstart, and project tutorials', href: 'learn/', keywords: 'learn course tour tutorials' },
    { kind: 'gym', title: 'Lite Gym', subtitle: 'Interactive drills and multi-test coding katas', href: 'gym/', keywords: 'gym exercises katas practice' },
    { kind: 'handbook', title: 'Lite Handbook & Docs', subtitle: 'Shipped language handbook, specification, and design reference', href: 'docs/', keywords: 'docs handbook reference spec' },
    { kind: 'module', title: 'Standard & Play Modules', subtitle: 'Core utilities and Play Canvas/Audio libraries', href: 'modules/', keywords: 'modules stdlib core extra api' },
    { kind: 'tool', title: 'Lite Tools & CLI', subtitle: 'CLI commands, formatter, VS Code extension, and self-hosting', href: 'tools/', keywords: 'tools cli fmt verify doctor vscode' },
    { kind: 'gallery', title: 'Sample & Play Gallery', subtitle: 'Verified language programs, canvas art, audio, and games', href: 'gallery/', keywords: 'gallery examples samples canvas audio games' },
    { kind: 'tool', title: 'Browser Playground', subtitle: 'Write, compile to WebAssembly or C, and run Lite in your browser', href: 'playground/', keywords: 'playground sandbox compile run' },
    ...learnOut.searchEntries,
    ...gymOut.searchEntries,
    ...docsOut.searchEntries,
    ...modulesOut.searchEntries,
    ...toolsOut.searchEntries,
  ];
  const tagsBySampleId = new Map<string, readonly string[]>();
  for (const item of playgroundLibrary) {
    if (item.sampleId && item.tags.length > 0) {
      tagsBySampleId.set(item.sampleId, item.tags);
    }
  }
  for (const sample of [...rendered.values(), ...renderedPlay.values()]) {
    const extraKeywords = new Set<string>([
      sample.id,
      sample.group,
      sample.file,
      ...(tagsBySampleId.get(sample.id) ?? []),
      ...('keywords' in sample && sample.keywords ? sample.keywords : []),
    ]);
    searchEntries.push({
      kind: 'gallery',
      title: sample.title,
      subtitle: `${sample.note} (${sample.file})`,
      href: `playground/?sample=${encodeURIComponent(sample.id)}`,
      keywords: Array.from(extraKeywords).join(' '),
      badge: sample.badge ?? 'sample',
    });
  }
  writeFileSync(join(outputDir, 'search-index.json'), JSON.stringify(searchEntries));

  for (const sample of [...rendered.values(), ...renderedPlay.values()]) {
    writeFileSync(
      join(outputDir, 'playground', 'samples', `${sample.id}.json`),
      JSON.stringify({
        id: sample.id,
        args: sample.args,
        stdin: sample.stdin,
        source: sample.source,
        sourceHtml: sample.sourceHtml,
        wat: sample.generatedWat,
        watHtml: sample.watHtml,
        output: sample.output,
      }),
    );
  }
  writeFileSync(join(outputDir, 'playground', 'library.json'), JSON.stringify(playgroundLibrary));

  const sitePages = await timePhase('pages', () => buildSitePages({
    rendered,
    renderedPlay,
    repoUrl,
    counts: {
      lessons: learnOut.lessonCount,
      tutorials: learnOut.tutorialCount,
      drills: gymOut.drillCount,
      workouts: gymOut.kataCount,
      docsPages: docsOut.files.size,
      modules: extractedModules.length,
    },
  }));
  writeFileSync(
    join(outputDir, 'index.html'),
    renderPage({
      title: 'Lite — LiteLang & LiteScript',
      basePath: '',
      active: 'home',
      repoUrl,
      rev,
      body: sitePages.homeBody,
      lightSwitchShine,
    }),
  );
  writeFileSync(
    join(outputDir, 'gallery', 'index.html'),
    renderPage({
      title: 'Gallery — Lite',
      description: 'Verified Lite language examples and category-grouped canvas, audio, and game showcases.',
      basePath: '../',
      active: 'gallery',
      repoUrl,
      rev,
      body: sitePages.galleryBody,
      lightSwitchShine,
    }),
  );
  writeFileSync(
    join(outputDir, 'playground', 'index.html'),
    renderPage({
      title: 'Playground — Lite',
      description: 'Write, compile to WebAssembly or C, and run Lite programs in your browser.',
      basePath: '../',
      active: 'playground',
      repoUrl,
      rev,
      body: sitePages.playgroundBody,
      bodyClass: 'playground-page',
      mainClass: 'playground-main',
      lightSwitchShine,
    }),
  );
  writeFileSync(
    join(outputDir, 'build.json'),
    formatBuildInfo({
      commit: rev.commit,
      timestamp: rev.timestamp,
      samples: rendered.size,
      lessons: learnOut.lessonCount,
      tutorials: learnOut.tutorialCount,
      gymExercises: gymOut.exerciseCount,
      docsPages: docsOut.files.size,
      modules: extractedModules.length,
      lightSwitchShine,
    }),
  );

  const refReport = await timePhase(
    'validate',
    () => validateBuiltSiteReferences(outputDir),
    (r) => `${String(r.htmlFiles)} HTML files, ${String(r.localLinksChecked)} links, ${String(r.fragmentsChecked)} fragments`,
  );
  if (refReport.violations.length > 0) {
    const sample = refReport.violations
      .slice(0, 15)
      .map(v => `- [${v.reason}] ${v.source} -> ${v.target}`)
      .join('\n');
    throw new Error(
      `Built site reference validation failed (${String(refReport.violations.length)} violations across ${String(refReport.htmlFiles)} HTML files):\n${sample}`,
    );
  }

  const totalSec = ((performance.now() - buildStart) / 1000).toFixed(2);
  const rssMb = (process.memoryUsage().rss / 1048576).toFixed(1);
  console.log(
    `Built Lite site (${String(rendered.size)} verified samples, ${String(refReport.localLinksChecked)} local links, ${String(refReport.fragmentsChecked)} fragments verified) -> dist/site/ [${totalSec}s, rss=${rssMb}MB | ${phaseMs.join(' ')}]`,
  );
  } finally {
    await closeCompilePool();
  }
}

if (import.meta.main) {
  await buildSite(parseBuildArgs(process.argv.slice(2)));
}
