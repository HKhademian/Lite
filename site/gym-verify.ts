#!/usr/bin/env node
/** Verifies every Gym exercise's canonical solution and expected starter failure across all visible & hidden cases via Direct `.wasm`. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { rootDir } from './chrome.ts';
import { getCompilerWasmSha256, getStdlibVfsSha256 } from './compile.ts';
import { atomicWriteJsonFile, closeCompilePool, runCompilePoolTasks, type GymTaskInput } from './compile-pool.ts';

export type GymBelt = 'white' | 'amber' | 'emerald' | 'obsidian';
export type GymMode = 'drill' | 'kata';

export type GymTestCase = Readonly<{
  name: string;
  stdin: string;
  args: readonly string[];
  expectedStdout: string;
}>;

export type GymExerciseSpec = Readonly<{
  id: string;
  slug: string;
  title: string;
  mode: GymMode;
  belt: GymBelt;
  domain: string;
  subGroup: string;
  promptFile: string;
  starterFile: string;
  solutionFile: string;
  brokenStarterSyntax: boolean;
  expectedStarterFailure: 'compile-error' | 'wrong-output';
  hints: readonly string[];
  relatedDocs: readonly string[];
  relatedLessons: readonly string[];
  visibleCases: readonly GymTestCase[];
  hiddenCases: readonly GymTestCase[];
}>;

export type GymCatalog = Readonly<{
  schemaVersion: number;
  title: string;
  description: string;
  exercises: readonly GymExerciseSpec[];
}>;

export async function verifyGymCorpus(): Promise<Readonly<{
  exerciseCount: number;
  drillCount: number;
  kataCount: number;
  caseCount: number;
  compiledSolutions: ReadonlyMap<string, Readonly<{ starterSource: string; solutionSource: string }>>;
}>> {
  const catalogPath = join(rootDir, 'language', 'gym', 'catalog.json');
  const catalogRaw = readFileSync(catalogPath, 'utf8');
  const catalog = JSON.parse(catalogRaw) as GymCatalog;

  let gymCacheFile: string | undefined;
  if (process.env['LITE_SITE_NO_CACHE'] !== '1') {
    const h = createHash('sha256')
      .update('gym-v2-wasm\0')
      .update(getCompilerWasmSha256())
      .update('\0')
      .update(getStdlibVfsSha256())
      .update('\0')
      .update(catalogRaw);
    let allExist = true;
    for (const ex of catalog.exercises) {
      for (const rel of [ex.promptFile, ex.starterFile, ex.solutionFile, ...ex.relatedDocs]) {
        if (!existsSync(resolve(rootDir, rel))) { allExist = false; break; }
      }
      if (!allExist) break;
      h.update('\0').update(readFileSync(resolve(rootDir, ex.starterFile)));
      h.update('\0').update(readFileSync(resolve(rootDir, ex.solutionFile)));
    }
    if (allExist) {
      const key = h.digest('hex').slice(0, 32);
      gymCacheFile = join(rootDir, 'dist', 'cache', 'site-gym', `${key}.json`);
      if (existsSync(gymCacheFile)) {
        try {
          const cached = JSON.parse(readFileSync(gymCacheFile, 'utf8')) as {
            exerciseCount: number;
            drillCount: number;
            kataCount: number;
            caseCount: number;
            entries: [string, { starterSource: string; solutionSource: string }][];
          };
          return {
            exerciseCount: cached.exerciseCount,
            drillCount: cached.drillCount,
            kataCount: cached.kataCount,
            caseCount: cached.caseCount,
            compiledSolutions: new Map(cached.entries),
          };
        } catch {
          /* ignore corrupt cache entry and rebuild */
        }
      }
    }
  }
  const failures: string[] = [];
  const compiledSolutions = new Map<string, Readonly<{ starterSource: string; solutionSource: string }>>();

  let drillCount = 0;
  let kataCount = 0;
  let caseCount = 0;
  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();

  const gymTasks: GymTaskInput[] = [];
  const taskExercises: GymExerciseSpec[] = [];
  const exerciseSources = new Map<string, Readonly<{ starterSource: string; solutionSource: string }>>();
  const preFailuresByIdx = new Map<number, string[]>();

  for (let i = 0; i < catalog.exercises.length; i += 1) {
    const ex = catalog.exercises[i]!;
    const exPreFailures: string[] = [];
    if (seenIds.has(ex.id)) exPreFailures.push(`duplicate gym id: ${ex.id}`);
    seenIds.add(ex.id);
    if (seenSlugs.has(ex.slug)) exPreFailures.push(`duplicate gym slug: ${ex.slug}`);
    seenSlugs.add(ex.slug);

    if (ex.mode === 'drill') drillCount += 1;
    else kataCount += 1;

    for (const rel of [ex.promptFile, ex.starterFile, ex.solutionFile, ...ex.relatedDocs]) {
      if (!existsSync(resolve(rootDir, rel))) {
        exPreFailures.push(`${ex.id}: missing referenced file ${rel}`);
      }
    }
    if (exPreFailures.length > 0) preFailuresByIdx.set(i, exPreFailures);

    const starterSource = readFileSync(resolve(rootDir, ex.starterFile), 'utf8');
    const solutionSource = readFileSync(resolve(rootDir, ex.solutionFile), 'utf8');
    const allCases = [...ex.visibleCases, ...ex.hiddenCases];
    caseCount += allCases.length;
    exerciseSources.set(ex.id, { starterSource, solutionSource });

    taskExercises.push(ex);
    gymTasks.push({
      kind: 'gym',
      id: ex.id,
      starterFile: ex.starterFile,
      solutionFile: ex.solutionFile,
      starterSource,
      solutionSource,
      expectedStarterFailure: ex.expectedStarterFailure,
      cases: allCases,
    });
  }

  const taskResults = await runCompilePoolTasks(gymTasks);
  for (let i = 0; i < taskExercises.length; i += 1) {
    const pre = preFailuresByIdx.get(i);
    if (pre !== undefined) failures.push(...pre);
    const ex = taskExercises[i]!;
    const res = taskResults[i]!;
    if (res.compiledSolution) {
      compiledSolutions.set(ex.id, exerciseSources.get(ex.id)!);
    }
    if (res.failures.length > 0) {
      failures.push(...res.failures);
    }
  }

  if (failures.length > 0) {
    throw new Error(`Gym corpus verification failed (${String(failures.length)} issues):\n${failures.join('\n')}`);
  }

  if (gymCacheFile !== undefined) {
    atomicWriteJsonFile(gymCacheFile, {
      exerciseCount: catalog.exercises.length,
      drillCount,
      kataCount,
      caseCount,
      entries: Array.from(compiledSolutions.entries()),
    });
  }

  return {
    exerciseCount: catalog.exercises.length,
    drillCount,
    kataCount,
    caseCount,
    compiledSolutions,
  };
}

if (import.meta.main) {
  try {
    const result = await verifyGymCorpus();
    console.log(
      `Verified Gym corpus: ${String(result.exerciseCount)} exercises (${String(result.drillCount)} drills, ${String(result.kataCount)} katas, ${String(result.caseCount)} test cases)`,
    );
  } finally {
    await closeCompilePool();
  }
}
