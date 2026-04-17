import * as vscode from 'vscode';
import { getWebviewHtml } from './utils/webview';
import { buildWorkspaceTree } from './utils/tree';
import { generatePrompt } from './utils/prompt';
import { getSettingsHtml } from './utils/settingsView';
import { loadSettings, saveSettings } from './utils/settings';
import type { WebviewToHost, Settings } from './utils/types';

const i18n = {
  de: {
    settingsTitle: 'FilesToPrompt – Einstellungen',
    saveLabel: 'Als Text speichern',
    cancelled: 'Abgebrochen',
    settingsSaved: 'FilesToPrompt: Einstellungen gespeichert ✓',
    settingsError: 'FilesToPrompt: Einstellungen konnten nicht gespeichert werden: ',
  },
  en: {
    settingsTitle: 'FilesToPrompt – Settings',
    saveLabel: 'Save as text',
    cancelled: 'Cancelled',
    settingsSaved: 'FilesToPrompt: Settings saved ✓',
    settingsError: 'FilesToPrompt: Could not save settings: ',
  },
} as const;

function t(lang: string): typeof i18n['en'] {
  return (i18n as any)[lang] ?? i18n.en;
}

export function activate(context: vscode.ExtensionContext) {
  let mainPanel: vscode.WebviewPanel | null = null;
  const applyThemeToWebview = (webview: vscode.Webview, s: Settings) => {
    webview.postMessage({ type: 'settings:loadedMain', payload: s });
  };

  const openMain = async () => {
    if (mainPanel) {
      mainPanel.reveal();
      return;
    }
    mainPanel = vscode.window.createWebviewPanel(
      'files-to-prompt',
      'FilesToPrompt',
      vscode.ViewColumn.Beside,
      { enableScripts: true, retainContextWhenHidden: true }
    );
    mainPanel.webview.html = getWebviewHtml(mainPanel.webview, context.extensionUri);

    const prime = async () => {
      const settings = await loadSettings();
      applyThemeToWebview(mainPanel!.webview, settings);
      const tree = await buildWorkspaceTree(settings.useGitignore);
      mainPanel!.webview.postMessage({ type: 'tree', payload: tree });
    };
    await prime();

    const fsWatcher = vscode.workspace.createFileSystemWatcher('**/.files-to-prompt');
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    const sendSettingsToMain = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(async () => {
        if (!mainPanel) return;
        const settings = await loadSettings();
        applyThemeToWebview(mainPanel.webview, settings);
      }, 300);
    };
    fsWatcher.onDidCreate(sendSettingsToMain);
    fsWatcher.onDidChange(sendSettingsToMain);

    mainPanel.onDidDispose(() => {
      fsWatcher.dispose();
      mainPanel = null;
    });

    mainPanel.webview.onDidReceiveMessage(async (msg: WebviewToHost) => {
      switch (msg.type) {
        case 'ready':
        case 'refresh': {
          await prime();
          break;
        }

        case 'generate': {
          const { selectedPaths, extraContext, options, includeProjectDescription, selectedLinks } = msg.payload;
          const s: Settings = await loadSettings();

          const projectDesc = includeProjectDescription ? s.projectDescription.trim() : '';

          const result = await generatePrompt(
            selectedPaths,
            extraContext,
            {
              perFileKB: s.limits.perFileKB,
              totalMB: s.limits.totalMB,
              lang: s.lang,
              truncation: s.limits.truncation,
              headKB: s.limits.headKB,
              tailKB: s.limits.tailKB,
              useGitignore: options.useGitignore,
              extensions: s.extensions,
            },
            projectDesc,
            selectedLinks,
            selectedLinks.length > 0
          );

          mainPanel!.webview.postMessage({ type: 'prompt', payload: result });
          break;
        }

        case 'savePrompt': {
          try {
            const content: string = msg.payload.content;
            const lang = (await loadSettings()).lang;
            const uri = await vscode.window.showSaveDialog({
              saveLabel: t(lang).saveLabel,
              filters: { Text: ['txt'], Markdown: ['md'] },
              defaultUri: vscode.Uri.file('prompt.txt')
            });
            if (!uri) {
              mainPanel!.webview.postMessage({ type: 'saved', payload: { ok: false, error: t(lang).cancelled } });
              return;
            }
            const enc = new TextEncoder().encode(content);
            await vscode.workspace.fs.writeFile(uri, enc);
            mainPanel!.webview.postMessage({ type: 'saved', payload: { ok: true, path: uri.fsPath } });
          } catch (err: any) {
            mainPanel!.webview.postMessage({ type: 'saved', payload: { ok: false, error: String(err?.message || err) } });
          }
          break;
        }

        case 'openSettings': {
          openSettingsPanel();
          break;
        }
      }
    });
  };

  const openSettingsPanel = async () => {
    const lang = (await loadSettings()).lang;
    const panel = vscode.window.createWebviewPanel(
      'files-to-promptSettings',
      t(lang).settingsTitle,
      vscode.ViewColumn.Active,
      { enableScripts: true, retainContextWhenHidden: false }
    );
    panel.webview.html = getSettingsHtml(panel.webview, context.extensionUri, lang);

    const s = await loadSettings();
    panel.webview.postMessage({ type: 'settings:loaded', payload: s });

    panel.webview.onDidReceiveMessage(async (msg: WebviewToHost) => {
      if (msg.type === 'settings:load') {
        const s2 = await loadSettings();
        panel.webview.postMessage({ type: 'settings:loaded', payload: s2 });
      } else if (msg.type === 'settings:save') {
        try {
          await saveSettings(msg.payload);
          const s3 = await loadSettings();
          panel.webview.postMessage({ type: 'settings:loaded', payload: s3 });
          if (mainPanel) applyThemeToWebview(mainPanel.webview, s3);
          vscode.window.setStatusBarMessage(t(s3.lang).settingsSaved, 2000);
        } catch (err: any) {
          const errLang = (await loadSettings()).lang;
          vscode.window.showErrorMessage(t(errLang).settingsError + (err?.message || err));
        }
      }
    });
  };

  context.subscriptions.push(
    vscode.commands.registerCommand('files-to-prompt.open', openMain),
    vscode.commands.registerCommand('files-to-prompt.settings', openSettingsPanel),
  );
}

export function deactivate() {}
