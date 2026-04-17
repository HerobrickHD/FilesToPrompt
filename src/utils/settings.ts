import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as path from 'path';
import type { Settings, TruncationMode } from './types';

const FILENAME = '.files-to-prompt';

export const DEFAULT_EXTENSIONS: readonly string[] = [
  // extensions
  'ts','tsx','js','jsx','json','md','txt','html','css','scss','sass','py','java','kt','go','rs',
  'c','h','hpp','cpp','cs','rb','php','sql','yml','yaml','toml','ini','env','sh','bash','zsh',
  'xml','gradle','properties','cfg','cds','csv','vue','svelte','tf','hcl','lock',
  // extensionless / dot-files
  'dockerfile','makefile','gemfile','procfile','jenkinsfile','rakefile','fastfile',
  'vagrantfile','brewfile','caddyfile','guardfile','berksfile',
  '.env','.gitignore','.gitattributes','.editorconfig','.npmrc','.nvmrc','.node-version',
  '.babelrc','.eslintrc','.prettierrc','.stylelintrc','.browserslistrc',
];

function defaultLang(): string {
  const locale = vscode.env.language ?? '';
  return locale.startsWith('de') ? 'de' : 'en';
}

const DEFAULTS: Settings = {
  version: 1,
  lang: defaultLang(),
  theme: 'auto',
  projectDescription: '',
  useGitignore: true,
  links: [],
  limits: {
    perFileKB: 200,
    totalMB: 1.5,
    truncation: 'none',
    headKB: 32,
    tailKB: 32,
  }
};

export async function loadSettings(): Promise<Settings> {
  const root = getPrimaryRoot();
  if (!root) return { ...DEFAULTS };

  const file = path.join(root.fsPath, FILENAME);
  try {
    const raw = await fs.readFile(file, 'utf8');
    const json = JSON.parse(raw);
    return normalizeSettings(json);
  } catch {
    return { ...DEFAULTS };
  }
}

export async function saveSettings(s: Settings): Promise<void> {
  const root = getPrimaryRoot();
  if (!root) throw new Error('No workspace open');

  const final = normalizeSettings(s);
  const file = path.join(root.fsPath, FILENAME);

  await fs.writeFile(file, JSON.stringify(final, null, 2) + '\n', 'utf8');

  // append .files-to-prompt to .gitignore if not already listed
  try {
    const gi = path.join(root.fsPath, '.gitignore');
    let content = '';
    try { content = await fs.readFile(gi, 'utf8'); } catch { /* no .gitignore present */ }
    const lines = content.split(/\r?\n/);
    if (!lines.some(l => l.trim() === FILENAME)) {
      if (content.length && !content.endsWith('\n')) content += '\n';
      content += FILENAME + '\n';
      await fs.writeFile(gi, content, 'utf8');
    }
  } catch { /* ignore */ }
}

function normalizeSettings(x: any): Settings {
  const truncOk: TruncationMode[] = ['none', 'head', 'tail', 'headtail'];
  const trunc = truncOk.includes(x?.limits?.truncation) ? x.limits.truncation : DEFAULTS.limits.truncation;

  return {
    version: 1,
    lang: typeof x?.lang === 'string' ? x.lang : DEFAULTS.lang,
    theme: (['auto','dark','light'] as const).includes(x?.theme) ? x.theme : DEFAULTS.theme,
    projectDescription: typeof x?.projectDescription === 'string' ? x.projectDescription : '',
    useGitignore: typeof x?.useGitignore === 'boolean' ? x.useGitignore : DEFAULTS.useGitignore,
    links: Array.isArray(x?.links) ? x.links.filter(isHttpUrl) : [],
    extensions: Array.isArray(x?.extensions)
      ? x.extensions.map((s: any) => String(s).trim()).filter(Boolean)
      : undefined,
    limits: {
      perFileKB: numOr(x?.limits?.perFileKB, DEFAULTS.limits.perFileKB),
      totalMB:   numOr(x?.limits?.totalMB,   DEFAULTS.limits.totalMB),
      truncation: trunc,
      headKB:    numOr(x?.limits?.headKB,    DEFAULTS.limits.headKB),
      tailKB:    numOr(x?.limits?.tailKB,    DEFAULTS.limits.tailKB),
    }
  };
}

function getPrimaryRoot(): vscode.Uri | null {
  const wf = vscode.workspace.workspaceFolders?.[0];
  return wf?.uri ?? null;
}

function numOr(v: any, d: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}

function isHttpUrl(s: any): s is string {
  if (typeof s !== 'string') return false;
  const t = s.trim();
  if (!t) return false;
  try {
    const u = new URL(t);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch { return false; }
}
