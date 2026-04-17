import * as vscode from 'vscode';

export function getSettingsHtml(webview: vscode.Webview, extensionUri: vscode.Uri, lang = 'en'): string {
  const nonce = String(Date.now());
  const cssUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'media', 'settings', 'settings.css'));
  const jsUri  = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'media', 'settings', 'settings.js'));
  const csp = [
    "default-src 'none'",
    `style-src ${webview.cspSource}`,
    `img-src ${webview.cspSource} data:`,
    `font-src ${webview.cspSource}`,
    `script-src 'nonce-${nonce}' ${webview.cspSource}`
  ].join('; ');
  return /*html*/`
<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8"/>
  <meta http-equiv="Content-Security-Policy" content="${csp}"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title data-i18n="settings.title">FilesToPrompt – Einstellungen</title>
  <link rel="stylesheet" href="${cssUri}">
</head>
<body>
  <header class="appbar">
    <div class="title" data-i18n="settings.title">FilesToPrompt – Einstellungen</div>
    <div class="spacer"></div>
    <button id="save" class="btn primary" data-i18n="settings.save">Speichern</button>
  </header>

  <main class="container">
    <!-- Allgemein -->
    <section class="card">
      <h2 data-i18n="settings.general">Allgemein</h2>
      <div class="grid two">
        <label class="field">
          <span class="label" data-i18n="settings.lang">Sprache</span>
          <select id="lang" class="input">
            <option value="de">Deutsch</option>
            <option value="en">English</option>
          </select>
        </label>

        <label class="field">
          <span class="label" data-i18n="settings.theme">Theme</span>
          <select id="theme" class="input">
            <option value="auto" data-i18n="settings.theme.auto">Auto (VS Code)</option>
            <option value="dark" data-i18n="settings.theme.dark">Dark</option>
            <option value="light" data-i18n="settings.theme.light">Light</option>
          </select>
        </label>
      </div>
    </section>

    <!-- Gitignore -->
    <section class="card">
      <h2 data-i18n="settings.gitignoreTitle">Gitignore</h2>
      <label class="field row">
        <input id="useGitignore" type="checkbox"/>
        <span class="label" data-i18n="settings.useGitignore">.gitignore beim Generieren beachten</span>
      </label>
    </section>

    <!-- Projektbeschreibung -->
    <section class="card">
      <h2 data-i18n="settings.projectDescription">Projektbeschreibung</h2>
      <textarea id="projectDescription" class="input area"
                data-i18n-placeholder="settings.projectDescription.placeholder"
                placeholder="Kurze Beschreibung des Projekts, Architekturhinweise, wichtige Konventionen …"></textarea>
    </section>

    <!-- NEU: Referenz-Links -->
    <section class="card">
      <h2 data-i18n="settings.linksTitle">Referenz-Links</h2>
      <div class="field">
        <span class="label" data-i18n="settings.linksLabel">Eine URL pro Zeile (http/https).</span>
        <textarea id="links" class="input area"
          placeholder="https://example.com/docs/guide&#10;https://your.wiki/page"></textarea>
      </div>
    </section>

    <!-- Datei-Typen -->
    <section class="card">
      <h2 data-i18n="settings.extensionsTitle">Datei-Typen</h2>
      <div class="field">
        <span class="label" data-i18n="settings.extensionsLabel">Eine Erweiterung oder Dateiname pro Zeile (z.B. <code>ts</code>, <code>py</code>, <code>dockerfile</code>, <code>.env</code>).</span>
        <textarea id="extensions" class="input area" rows="6"
          placeholder="ts&#10;js&#10;py&#10;dockerfile&#10;.env"></textarea>
      </div>
      <button id="resetExtensions" class="btn secondary" style="margin-top:6px" data-i18n="settings.extensionsReset">Auf Standard zurücksetzen</button>
    </section>

    <!-- Limits & Optionen -->
    <section class="card">
      <h2 data-i18n="settings.limits">Limits & Optionen</h2>
      <div class="grid two">
        <label class="field">
          <span class="label" data-i18n="settings.perFile">Max/Datei (KB)</span>
          <input id="perFileKB" class="input" type="number" min="16" value="200"/>
        </label>
        <label class="field">
          <span class="label" data-i18n="settings.totalMb">Max gesamt (MB)</span>
          <input id="totalMB" class="input" type="number" step="0.1" min="0.1" value="1.5"/>
        </label>
        <label class="field">
          <span class="label" data-i18n="settings.truncation">Truncation</span>
          <select id="truncation" class="input">
            <option value="none" data-i18n="settings.trunc.none">Keine</option>
            <option value="head" data-i18n="settings.trunc.head">Head</option>
            <option value="tail" data-i18n="settings.trunc.tail">Tail</option>
            <option value="headtail" data-i18n="settings.trunc.headtail">Head + Tail</option>
          </select>
        </label>
        <label class="field trunc-head-only">
          <span class="label" data-i18n="settings.headKb">Head (KB)</span>
          <input id="headKB" class="input" type="number" min="0" value="32"/>
        </label>
        <label class="field trunc-tail-only">
          <span class="label" data-i18n="settings.tailKb">Tail (KB)</span>
          <input id="tailKB" class="input" type="number" min="0" value="32"/>
        </label>
      </div>
    </section>

    <section class="status muted" id="status"></section>
  </main>

  <script nonce="${nonce}" src="${jsUri}"></script>
</body>
</html>`;
}
