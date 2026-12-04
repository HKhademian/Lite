/** Pure helper functions for the Lite VS Code extension. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export type ParsedDiagnostic = Readonly<{
  line: number;
  column: number;
  message: string;
}>;

/** Parses Lite compiler diagnostics (`path:line:col: message` or `line:col: message`). */
export function parseLiteDiagnostics(stderr: string): ParsedDiagnostic[] {
  const diagnostics: ParsedDiagnostic[] = [];
  for (const rawLine of stderr.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '') continue;
    const match = /^(?:.*?:)?(\d+):(\d+):\s*(.+)$/.exec(line);
    if (match === null) {
      diagnostics.push({ line: 0, column: 0, message: line });
      continue;
    }
    diagnostics.push({
      line: Math.max(0, Number(match[1]) - 1),
      column: Math.max(0, Number(match[2]) - 1),
      message: match[3]!,
    });
  }
  return diagnostics;
}

/** Resolves the Lite CLI executable from user settings or the active workspace `./bin/lite`. */
export function resolveLiteExecutable(workspaceRoot: string | undefined, configuredPath: string): string {
  const trimmed = configuredPath.trim();
  if (trimmed !== '') return trimmed;
  if (workspaceRoot !== undefined) {
    const localBin = join(workspaceRoot, 'bin', 'lite');
    if (existsSync(localBin)) return localBin;
  }
  return 'lite';
}

export type ParsedCompletionItem = Readonly<{
  label: string;
  kind: string;
  detail: string;
  file: string;
  line: number;
  column: number;
}>;

export type ParsedDefinition = Readonly<{
  found: boolean;
  name: string;
  kind: string;
  detail: string;
  file: string;
  line: number;
  column: number;
}>;

/** Parses JSON completion responses from `lite check --complete`. */
export function parseLiteCompletions(stdout: string): ParsedCompletionItem[] {
  const trimmed = stdout.trim();
  if (trimmed === '') return [];
  try {
    const parsed = JSON.parse(trimmed) as { ok?: unknown; items?: unknown };
    if (parsed?.ok !== true || !Array.isArray(parsed.items)) return [];
    const items: ParsedCompletionItem[] = [];
    for (const raw of parsed.items) {
      if (raw === null || typeof raw !== 'object') continue;
      const obj = raw as Record<string, unknown>;
      if (typeof obj['label'] !== 'string') continue;
      items.push({
        label: obj['label'],
        kind: typeof obj['kind'] === 'string' ? obj['kind'] : 'text',
        detail: typeof obj['detail'] === 'string' ? obj['detail'] : '',
        file: typeof obj['file'] === 'string' ? obj['file'] : '',
        line: typeof obj['line'] === 'number' ? obj['line'] : 0,
        column: typeof obj['column'] === 'number' ? obj['column'] : 0,
      });
    }
    return items;
  } catch {
    return [];
  }
}

/** Parses JSON definition responses from `lite check --definition`. */
export function parseLiteDefinition(stdout: string): ParsedDefinition | undefined {
  const trimmed = stdout.trim();
  if (trimmed === '') return undefined;
  try {
    const obj = JSON.parse(trimmed) as Record<string, unknown>;
    if (obj?.['ok'] !== true || obj['found'] !== true || typeof obj['file'] !== 'string' || obj['file'] === '') return undefined;
    return {
      found: true,
      name: typeof obj['name'] === 'string' ? obj['name'] : '',
      kind: typeof obj['kind'] === 'string' ? obj['kind'] : '',
      detail: typeof obj['detail'] === 'string' ? obj['detail'] : '',
      file: obj['file'],
      line: typeof obj['line'] === 'number' ? obj['line'] : 1,
      column: typeof obj['column'] === 'number' ? obj['column'] : 1,
    };
  } catch {
    return undefined;
  }
}
