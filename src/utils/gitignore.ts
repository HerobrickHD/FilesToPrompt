export function parseGitignore(raw: string): RegExp[] {
  return raw
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('#'))
    .map(l => {
      if (l.startsWith('!')) return null; // negation patterns are not supported
      const anchored = l.startsWith('/');
      const pattern = l.replace(/^\//, '');
      const escaped = pattern
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*\*/g, '.+')
        .replace(/\*/g, '[^/]+')
        .replace(/\?/g, '[^/]');
      const re = anchored ? `^${escaped}(/|$)` : `(^|/)${escaped}(/|$)`;
      return new RegExp(re);
    })
    .filter(Boolean) as RegExp[];
}

export function isGitignored(rel: string, patterns: RegExp[]): boolean {
  const normalized = rel.replace(/\\/g, '/');
  return patterns.some(p => p.test(normalized));
}

export interface GitignoreEntry {
  dir: string; // path relative to workspace root, '' = root itself
  patterns: RegExp[];
}

export function isGitIgnoredByEntries(rel: string, entries: GitignoreEntry[]): boolean {
  const norm = rel.replace(/\\/g, '/');
  for (const entry of entries) {
    const prefix = entry.dir ? entry.dir.replace(/\\/g, '/') + '/' : '';
    if (!prefix || norm.startsWith(prefix)) {
      const relToDir = prefix ? norm.slice(prefix.length) : norm;
      if (isGitignored(relToDir, entry.patterns)) return true;
    }
  }
  return false;
}
