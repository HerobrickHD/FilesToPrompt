import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as path from 'path';
import type { WorkspaceTree, TreeNode } from './types';
import { parseGitignore, isGitIgnoredByEntries, GitignoreEntry } from './gitignore';

export async function buildWorkspaceTree(useGitignore = true): Promise<WorkspaceTree[]> {
  const folders = vscode.workspace.workspaceFolders || [];
  const config = vscode.workspace.getConfiguration();
  const filesExclude = config.get<Record<string, boolean>>('files.exclude') || {};
  const searchExclude = config.get<Record<string, boolean>>('search.exclude') || {};
  const combinedExcludes = { ...filesExclude, ...searchExclude };

  const excludeGlob = buildExcludeGlob(combinedExcludes);

  const roots = await Promise.all(
    folders.map(async (f) => {
      const gitignoreEntries: GitignoreEntry[] = [];
      if (useGitignore) {
        const giUris = await vscode.workspace.findFiles(
          new vscode.RelativePattern(f, '**/.gitignore')
        );
        for (const giUri of giUris) {
          try {
            const raw = await fs.readFile(giUri.fsPath, 'utf8');
            const patterns = parseGitignore(raw);
            if (patterns.length) {
              const dir = path.relative(f.uri.fsPath, path.dirname(giUri.fsPath));
              gitignoreEntries.push({ dir: dir === '.' ? '' : dir, patterns });
            }
          } catch { /* unreadable — skip */ }
        }
      }

      const include = new vscode.RelativePattern(f, '**/*');
      const files = await vscode.workspace.findFiles(include, excludeGlob || undefined);
      let rels = files.map((uri) => path.relative(f.uri.fsPath, uri.fsPath));
      if (gitignoreEntries.length) {
        rels = rels.filter(r => !isGitIgnoredByEntries(r, gitignoreEntries));
      }
      return { root: f.name, basePath: f.uri.fsPath, files: rels.sort() };
    })
  );

  return roots.map((r) => ({
    root: r.root,
    basePath: r.basePath,
    tree: toTree(r.files),
  }));
}

/** Sicherer Baumaufbau: Map-Struktur intern, danach in prototyplose Plain Objects konvertieren */
function toTree(files: string[]): Record<string, TreeNode> {
  type MNode = { type: 'folder' | 'file'; name: string; children: Map<string, MNode> };
  const root: MNode = { type: 'folder', name: '', children: new Map() };

  for (const file of files) {
    // robustes Splitten (Windows/Unix)
    const parts = file.split(/[\\/]+/).filter(Boolean);
    let node = root;

    parts.forEach((seg, idx) => {
      const isFile = idx === parts.length - 1;

      // Kind holen/erzeugen
      let child = node.children.get(seg);
      if (!child) {
        child = { type: isFile ? 'file' : 'folder', name: seg, children: new Map() };
        node.children.set(seg, child);
      } else {
        // falls zuvor als folder angelegt wurde und nun letzter Teil ist, markiere als file (kommt selten vor)
        if (isFile) child.type = 'file';
      }
      node = child;
    });
  }

  const toPlain = (m: MNode): TreeNode => {
    const objChildren: Record<string, TreeNode> = Object.create(null);
    for (const [k, v] of m.children.entries()) {
      objChildren[k] = toPlain(v);
    }
    return { type: m.type, name: m.name, children: objChildren };
  };

  // nur Kinder der Wurzel ausgeben
  const out: Record<string, TreeNode> = Object.create(null);
  for (const [k, v] of root.children.entries()) {
    out[k] = toPlain(v);
  }
  return out;
}

/**
 * Baut aus VS-Code-Exclude-Keys ein Glob für findFiles:
 * { "**node_modules": true, ".git": true } -> "{**node_modules/**,**.git/**}"
 */
function buildExcludeGlob(patterns: Record<string, boolean>): string | null {
  const enabled = Object.entries(patterns)
    .filter(([, on]) => on)
    .map(([k]) => k.trim())
    .filter(Boolean);
  if (!enabled.length) return null;

  const normalized = enabled.map((p) => normalizeToDirGlob(p));
  return normalized.length === 1 ? normalized[0] : `{${normalized.join(',')}}`;
}

function normalizeToDirGlob(p: string): string {
  if (p.includes('*')) return p; // Datei/Pattern-Globs unverändert lassen
  p = p.replace(/^\.\/+/, '');
  if (!p.startsWith('**/')) p = `**/${p}`;
  if (!p.endsWith('/**') && !p.includes('.')) p = `${p}/**`;
  return p;
}
