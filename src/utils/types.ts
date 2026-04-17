export type HostToWebview =
  | { type: 'tree'; payload: WorkspaceTree[] }
  | { type: 'prompt'; payload: { prompt: string; bytes: number; truncated: TruncatedNote[] } }
  | { type: 'saved'; payload: { ok: boolean; path?: string; error?: string } }
  | { type: 'settings:loaded'; payload: Settings }
  | { type: 'settings:loadedMain'; payload: Settings };

export type WebviewToHost =
  | { type: 'ready' }
  | { type: 'refresh' }
  | { type: 'generate'; payload: GeneratePayload }
  | { type: 'savePrompt'; payload: { content: string } }
  | { type: 'openSettings' }
  | { type: 'settings:load' }
  | { type: 'settings:save'; payload: Settings };

export interface WorkspaceTree {
  root: string;
  basePath: string;
  tree: Record<string, TreeNode>;
}

export type TreeNode = { type: 'folder' | 'file'; name: string; children: Record<string, TreeNode> };

export type TruncationMode = 'none' | 'head' | 'tail' | 'headtail';

export interface GenerateOptions {
  perFileKB: number;
  totalMB: number;
  lang: string;
  truncation: TruncationMode;
  headKB: number;
  tailKB: number;
  useGitignore: boolean;
  extensions?: string[];
}

export interface GeneratePayload {
  selectedPaths: string[];
  extraContext: string;
  options: GenerateOptions;
  includeProjectDescription: boolean;
  selectedLinks: string[];
}

export interface TruncatedNote {
  path: string;
  mode: TruncationMode;
  keptKB: number;
}

export interface Settings {
  version: number;
  lang: string;
  theme: 'auto' | 'dark' | 'light';
  limits: {
    perFileKB: number;
    totalMB: number;
    truncation: TruncationMode;
    headKB: number;
    tailKB: number;
  };
  projectDescription: string;
  useGitignore: boolean;
  links?: string[];
  extensions?: string[];
}
