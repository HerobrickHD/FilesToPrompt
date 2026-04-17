import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as path from 'path';
import type { GenerateOptions, TruncationMode, TruncatedNote } from './types';
import { parseGitignore, isGitIgnoredByEntries, GitignoreEntry } from './gitignore';
import { DEFAULT_EXTENSIONS } from './settings';

const i18n = {
  de: {
    projectDescription: '## Projektbeschreibung',
    links: '## Referenzen / Links',
    context: '## Kontext / Frage',
    structure: '## Projektstruktur (Auswahl)',
    files: '## Dateien',
    truncated: '(gekürzt)',
  },
  en: {
    projectDescription: '## Project Description',
    links: '## References / Links',
    context: '## Context / Question',
    structure: '## Project Structure (selected)',
    files: '## Files',
    truncated: '(truncated)',
  }
} as const;

export async function generatePrompt(
  selectedPaths: string[],
  extraContext: string,
  options?: Partial<GenerateOptions>,
  projectDescription?: string,
  links?: string[],
  includeLinks?: boolean
) {
  const opts: GenerateOptions = {
    perFileKB: options?.perFileKB ?? 200,
    totalMB:   options?.totalMB   ?? 1.5,
    lang:      options?.lang      ?? 'en',
    truncation: options?.truncation ?? 'none',
    headKB:    options?.headKB    ?? 32,
    tailKB:    options?.tailKB    ?? 32,
    useGitignore: options?.useGitignore ?? false,
    extensions: options?.extensions,
  };

  const t = (i18n as any)[opts.lang] ?? i18n.en;

  const allowedSet = new Set((opts.extensions ?? DEFAULT_EXTENSIONS).map(s => s.toLowerCase()));

  const MAX_FILE_BYTES  = Math.max(1, Math.floor(opts.perFileKB * 1024));
  const MAX_TOTAL_BYTES = Math.max(1, Math.floor(opts.totalMB  * 1024 * 1024));

  const folders = vscode.workspace.workspaceFolders || [];
  const rootByName = new Map(folders.map(f => [f.name, f.uri.fsPath] as const));

  const gitignoreEntries = new Map<string, GitignoreEntry[]>();
  if (opts.useGitignore) {
    for (const folder of folders) {
      const giUris = await vscode.workspace.findFiles(
        new vscode.RelativePattern(folder, '**/.gitignore')
      );
      const entries: GitignoreEntry[] = [];
      for (const giUri of giUris) {
        try {
          const raw = await fs.readFile(giUri.fsPath, 'utf8');
          const patterns = parseGitignore(raw);
          if (patterns.length) {
            const dir = path.relative(folder.uri.fsPath, path.dirname(giUri.fsPath));
            entries.push({ dir: dir === '.' ? '' : dir, patterns });
          }
        } catch { /* unreadable — skip */ }
      }
      gitignoreEntries.set(folder.name, entries);
    }
  }

  type FileEntry = { root: string; rel: string };
  const entries: FileEntry[] = selectedPaths.map((p: string) => {
    const [root, ...rest] = p.split(':');
    return { root, rel: rest.join(':') };
  });

  const truncatedNotes: TruncatedNote[] = [];
  let total = 0;
  const parts: string[] = [];

  if (projectDescription?.trim()) {
    parts.push(t.projectDescription);
    parts.push(projectDescription.trim());
    parts.push('');
  }

  const cleanLinks = (includeLinks ? (links ?? []) : []).map(s => s?.trim()).filter(Boolean);
  if (cleanLinks.length) {
    parts.push(t.links);
    for (const l of cleanLinks) parts.push(`- ${l}`);
    parts.push('');
  }

  if (extraContext?.trim()) {
    parts.push(t.context);
    parts.push(extraContext.trim());
    parts.push('');
  }

  const byRoot = new Map<string, string[]>();
  for (const e of entries) {
    const arr = byRoot.get(e.root) || [];
    arr.push(e.rel);
    byRoot.set(e.root, arr);
  }
  parts.push(t.structure);
  for (const [root, rels] of byRoot) {
    parts.push(`- ${root}/`);
    for (const rel of rels.sort()) parts.push(`  - ${rel}`);
  }
  parts.push('');

  parts.push(t.files);
  for (const e of entries) {
    const base = rootByName.get(e.root);
    if (!base) continue;
    const abs = path.join(base, e.rel);

    let stat: import('fs').Stats;
    try { stat = await fs.stat(abs); } catch { continue; }
    if (stat.isDirectory()) continue;

    const entries = gitignoreEntries.get(e.root);
    if (entries?.length && isGitIgnoredByEntries(e.rel, entries)) continue;

    const ext = path.extname(abs).replace('.', '').toLowerCase();
    const basename = path.basename(abs).toLowerCase();
    const isKnownText = ext ? allowedSet.has(ext) : allowedSet.has(basename);
    if (!isKnownText) continue;

    const buf = await fs.readFile(abs);
    if (isProbablyBinary(buf)) continue;

    const includeAs = (code: string, wasTruncated = false) => {
      const fence = ext || 'text';
      const truncatedLabel = wasTruncated ? ` ${t.truncated}` : '';
      parts.push(`### File: ${e.root}/${e.rel}${truncatedLabel}`);
      parts.push('```' + fence);
      parts.push(code);
      parts.push('```\n');
    };

    if (buf.length > MAX_FILE_BYTES) {
      if (opts.truncation === 'none') continue;
      const truncated = truncateBuffer(buf, MAX_FILE_BYTES, opts.truncation, opts.headKB * 1024, opts.tailKB * 1024);
      if (!truncated) continue;
      if (total + truncated.length > MAX_TOTAL_BYTES) break;
      total += truncated.length;
      includeAs(truncated.toString('utf8'), true);

      truncatedNotes.push({
        path: `${e.root}/${e.rel}`,
        mode: opts.truncation,
        keptKB: Math.round(truncated.length / 1024),
      });
      continue;
    }

    if (total + buf.length > MAX_TOTAL_BYTES) break;
    total += buf.length;
    includeAs(buf.toString('utf8'));
  }

  const prompt = parts.join('\n');
  const bytes = Buffer.byteLength(prompt, 'utf8');
  return { prompt, bytes, truncated: truncatedNotes };
}

function isProbablyBinary(buf: Buffer): boolean {
  const len = Math.min(buf.length, 4096);
  let nonPrintable = 0;
  for (let i = 0; i < len; i++) {
    const c = buf[i];
    if (c === 0) return true;
    if (c < 9 || (c > 13 && c < 32)) nonPrintable++;
  }
  return nonPrintable / len > 0.2;
}

function truncateBuffer(buf: Buffer, limit: number, mode: TruncationMode, headBytes: number, tailBytes: number): Buffer | null {
  if (buf.length <= limit) return buf;
  // decode to string first so truncation never splits a multi-byte UTF-8 character
  const text = buf.toString('utf8');
  switch (mode) {
    case 'head': {
      const n = Math.min(limit, headBytes || limit);
      return Buffer.from(text.slice(0, n));
    }
    case 'tail': {
      const n = Math.min(limit, tailBytes || limit);
      return Buffer.from(text.slice(-n));
    }
    case 'headtail': {
      const h = Math.max(0, Math.min(Math.floor(limit / 2), headBytes));
      const t = Math.max(0, Math.min(limit - h, tailBytes));
      return Buffer.from(text.slice(0, h) + '\n…\n' + text.slice(-t));
    }
    case 'none':
    default:
      return null;
  }
}
