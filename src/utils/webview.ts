import * as vscode from 'vscode';

export function getWebviewHtml(webview: vscode.Webview, extensionUri: vscode.Uri): string {
  const nonce = String(Date.now());
  const cssUri  = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'media', 'main', 'style.css'));
  const i18nUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'media', 'i18n.js'));
  const treeUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'media', 'main', 'tree.js'));
  const mainUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'media', 'main', 'main.js'));

  const csp = [
    "default-src 'none'",
    `style-src ${webview.cspSource}`,
    `img-src ${webview.cspSource} data:`,
    `font-src ${webview.cspSource}`,
    `script-src 'nonce-${nonce}' ${webview.cspSource}`
  ].join('; ');

  return /* html */ `
<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>FilesToPrompt</title>
  <link rel="stylesheet" href="${cssUri}">
</head>
<body>
  <header class="appbar">
    <div class="brand">
      <span class="tagline" data-i18n="app.tagline">Viel Spaß beim <strong>VibeCoding</strong> <span class="palm">🌴</span></span>
    </div>
    <div class="appbar-actions">
      <button id="openSettings" class="btn ghost" title="" data-i18n-title="btn.settings">⚙️</button>
      <button id="refresh" class="btn ghost" title="" data-i18n-title="btn.refresh">↻</button>
    </div>
  </header>

  <main class="layout">
    <section class="pane pane-left">
      <div class="card">
        <div class="card-title card-title--stack">
          <div class="row gap">
            <button id="expandAll" class="btn ghost small" data-i18n="tree.expandAll">Aufklappen</button>
            <button id="collapseAll" class="btn ghost small" data-i18n="tree.collapseAll">Zuklappen</button>
            <span class="sep"></span>
            <button id="selectAll" class="btn ghost small" data-i18n="tree.selectAll">Alle</button>
            <button id="selectNone" class="btn ghost small" data-i18n="tree.selectNone">Keine</button>
          </div>

          <div class="search-row">
            <input id="filter" class="input input-compact" type="text"
                   placeholder="Dateinamen suchen … (Teilwörter ok: n.vie → Main.view.xml)"
                   data-i18n-placeholder="tree.filterPlaceholder"/>
            <button id="clearSearch" class="btn ghost small" title="Zurücksetzen">✖</button>
            <div id="searchResults" class="search-results"></div>
          </div>
        </div>

        <div id="tree" class="tree"></div>
      </div>
    </section>

    <section class="pane pane-right">
      <div class="card">
        <label class="field">
          <span class="label" data-i18n="context.label">Zusätzlicher Kontext</span>
          <textarea id="context" class="input area no-resize"
            placeholder="Ziele, Annahmen, offene Fragen …"
            data-i18n-placeholder="context.placeholder"></textarea>
        </label>
      </div>

      <div class="card">
        <div class="card-title" data-i18n="prompt.title">Prompt</div>

        <div class="toolbar toolbar--inside-card">
          <button id="generate" class="btn primary" data-i18n="prompt.generate">Prompt generieren</button>
          <button id="copy" class="btn secondary" data-i18n="prompt.copy">Kopieren</button>
          <button id="download" class="btn ghost" data-i18n="prompt.download">Export .txt</button>

          <button id="toggleProjectDesc" class="chip hidden" data-active="false">
            <span class="chip-dot" aria-hidden="true"></span>
            <span data-i18n="chip.projectDesc">Projektbeschreibung einfügen</span>
          </button>

          <button id="toggleLinks" class="chip hidden" data-active="false">
            <span class="chip-dot" aria-hidden="true"></span>
            <span data-i18n="chip.links">Links einfügen</span>
          </button>

          <span class="spacer"></span>
        </div>

        <div class="status-row meta muted" id="status" aria-live="polite"></div>

        <!-- Links-Auswahlpanel (ohne Einstellungs-Button) -->
        <div id="linksPanel" class="links-panel hidden">
          <div class="links-toolbar">
            <div class="links-title" data-i18n="links.title">Links (aus Einstellungen)</div>
            <div class="spacer"></div>
            <button id="linksSelectAll" class="btn ghost small" data-i18n="links.selectAll">Alle</button>
            <button id="linksSelectNone" class="btn ghost small" data-i18n="links.selectNone">Keine</button>
          </div>
          <div id="linksList" class="links-list"></div>
        </div>

        <div class="meta muted counts counts--tight">
          <span id="metaCounts">0</span>
          <span class="dot-sep">•</span>
          <span id="metaSize">0 KB</span>
        </div>

        <div id="truncateNotes" class="meta muted" style="margin-bottom:6px;"></div>

        <textarea id="prompt" class="editor no-resize" readonly spellcheck="false"></textarea>
      </div>
    </section>
  </main>

  <script nonce="${nonce}" src="${i18nUri}"></script>
  <script nonce="${nonce}" src="${treeUri}"></script>
  <script nonce="${nonce}" src="${mainUri}"></script>
</body>
</html>`;
}
