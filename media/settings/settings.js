const vscode = acquireVsCodeApi();
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

const DEFAULT_EXTENSIONS = [
  'ts','tsx','js','jsx','json','md','txt','html','css','scss','sass','py','java','kt','go','rs',
  'c','h','hpp','cpp','cs','rb','php','sql','yml','yaml','toml','ini','env','sh','bash','zsh',
  'xml','gradle','properties','cfg','cds','csv','vue','svelte','tf','hcl','lock',
  'dockerfile','makefile','gemfile','procfile','jenkinsfile','rakefile','fastfile',
  'vagrantfile','brewfile','caddyfile','guardfile','berksfile',
  '.env','.gitignore','.gitattributes','.editorconfig','.npmrc','.nvmrc','.node-version',
  '.babelrc','.eslintrc','.prettierrc','.stylelintrc','.browserslistrc',
];

const i18nDict = {
  de: {
    'settings.title': 'FilesToPrompt – Einstellungen',
    'settings.save': 'Speichern',
    'settings.general': 'Allgemein',
    'settings.lang': 'Sprache',
    'settings.theme': 'Theme',
    'settings.theme.auto': 'Auto (VS Code)',
    'settings.theme.dark': 'Dark',
    'settings.theme.light': 'Light',
    'settings.gitignoreTitle': 'Gitignore',
    'settings.useGitignore': '.gitignore beim Generieren beachten',
    'settings.projectDescription': 'Projektbeschreibung',
    'settings.projectDescription.placeholder': 'Kurze Beschreibung des Projekts, Architekturhinweise, wichtige Konventionen …',
    'settings.linksTitle': 'Referenz-Links',
    'settings.linksLabel': 'Eine URL pro Zeile (http/https).',
    'settings.extensionsTitle': 'Datei-Typen',
    'settings.extensionsLabel': 'Eine Erweiterung oder Dateiname pro Zeile (z.B. ts, py, dockerfile, .env).',
    'settings.extensionsReset': 'Auf Standard zurücksetzen',
    'settings.limits': 'Limits & Optionen',
    'settings.perFile': 'Max/Datei (KB)',
    'settings.totalMb': 'Max gesamt (MB)',
    'settings.truncation': 'Truncation',
    'settings.trunc.none': 'Keine',
    'settings.trunc.head': 'Head',
    'settings.trunc.tail': 'Tail',
    'settings.trunc.headtail': 'Head + Tail',
    'settings.headKb': 'Head (KB)',
    'settings.tailKb': 'Tail (KB)',
    'status.saving': 'Speichern …',
    'status.saved': 'Gespeichert ✓',
    'status.failed': 'Speichern fehlgeschlagen: '
  },
  en: {
    'settings.title': 'FilesToPrompt – Settings',
    'settings.save': 'Save',
    'settings.general': 'General',
    'settings.lang': 'Language',
    'settings.theme': 'Theme',
    'settings.theme.auto': 'Auto (VS Code)',
    'settings.theme.dark': 'Dark',
    'settings.theme.light': 'Light',
    'settings.gitignoreTitle': 'Gitignore',
    'settings.useGitignore': 'Respect .gitignore when generating',
    'settings.projectDescription': 'Project description',
    'settings.projectDescription.placeholder': 'Short description, architecture notes, important conventions …',
    'settings.linksTitle': 'Reference links',
    'settings.linksLabel': 'One URL per line (http/https).',
    'settings.extensionsTitle': 'File types',
    'settings.extensionsLabel': 'One extension or filename per line (e.g. ts, py, dockerfile, .env).',
    'settings.extensionsReset': 'Reset to defaults',
    'settings.limits': 'Limits & Options',
    'settings.perFile': 'Max/file (KB)',
    'settings.totalMb': 'Max total (MB)',
    'settings.truncation': 'Truncation',
    'settings.trunc.none': 'None',
    'settings.trunc.head': 'Head',
    'settings.trunc.tail': 'Tail',
    'settings.trunc.headtail': 'Head + Tail',
    'settings.headKb': 'Head (KB)',
    'settings.tailKb': 'Tail (KB)',
    'status.saving': 'Saving …',
    'status.saved': 'Saved ✓',
    'status.failed': 'Save failed: '
  }
};

function t(lang, key){
  const entry = i18nDict[lang]?.[key] ?? i18nDict.en[key];
  return typeof entry === 'function' ? entry : () => entry;
}
function applyI18n(lang){
  $$('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.innerHTML = t(lang, key)();
  });
  $$('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    el.placeholder = t(lang, key)();
  });
}

function updateTruncVisibility(){
  const mode = $('#truncation')?.value || 'none';
  const showHead = mode === 'head' || mode === 'headtail';
  const showTail = mode === 'tail' || mode === 'headtail';
  $$('.trunc-head-only').forEach(el => el.style.display = showHead ? '' : 'none');
  $$('.trunc-tail-only').forEach(el => el.style.display = showTail ? '' : 'none');
}

function applyTheme(theme){
  document.body.removeAttribute('data-theme');
  if (theme === 'dark') document.body.setAttribute('data-theme', 'dark');
  if (theme === 'light') document.body.setAttribute('data-theme', 'light');
}

const statusEl = $('#status');
function status(msg){ if (statusEl) { statusEl.textContent = msg; setTimeout(()=> statusEl.textContent = '', 2500); } }

function toLines(str){
  return (str || '')
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(Boolean);
}
function isUrl(s){
  try { const u = new URL(s); return u.protocol === 'http:' || u.protocol === 'https:'; }
  catch { return false; }
}

window.addEventListener('message', (e) => {
  const msg = e.data;
  if (msg.type === 'settings:loaded') {
    const s = msg.payload;
    applyI18n(s.lang || 'de');
    $('#lang').value = s.lang;
    $('#theme').value = s.theme;
    $('#projectDescription').value = s.projectDescription || '';
    $('#perFileKB').value = s.limits.perFileKB;
    $('#totalMB').value = s.limits.totalMB;
    $('#truncation').value = s.limits.truncation;
    $('#headKB').value = s.limits.headKB;
    $('#tailKB').value = s.limits.tailKB;
    if ($('#useGitignore')) $('#useGitignore').checked = s.useGitignore ?? true;
    if ($('#links')) $('#links').value = Array.isArray(s.links) ? s.links.join('\n') : '';
    if ($('#extensions')) {
      const exts = Array.isArray(s.extensions) ? s.extensions : DEFAULT_EXTENSIONS;
      $('#extensions').value = exts.join('\n');
    }
    updateTruncVisibility();
    applyTheme(s.theme);
    document.title = t(s.lang || 'de', 'settings.title')();
  }
});

$('#truncation')?.addEventListener('change', updateTruncVisibility);

$('#save')?.addEventListener('click', () => {
  const payload = {
    version: 1,
    lang: $('#lang').value,
    theme: $('#theme').value,
    projectDescription: $('#projectDescription').value,
    useGitignore: $('#useGitignore') ? $('#useGitignore').checked : true,
    limits: {
      perFileKB: Number($('#perFileKB').value || 200),
      totalMB: Number($('#totalMB').value || 1.5),
      truncation: $('#truncation').value,
      headKB: Number($('#headKB').value || 32),
      tailKB: Number($('#tailKB').value || 32),
    },
    links: ($('#links') ? toLines($('#links').value).filter(isUrl) : []),
    extensions: $('#extensions') ? toLines($('#extensions').value) : undefined,
  };
  const lang = $('#lang').value || 'de';
  status(t(lang,'status.saving')());
  vscode.postMessage({ type: 'settings:save', payload });
});

$('#resetExtensions')?.addEventListener('click', () => {
  if ($('#extensions')) $('#extensions').value = DEFAULT_EXTENSIONS.join('\n');
});

window.addEventListener('load', () => {
  vscode.postMessage({ type: 'settings:load' });
  updateTruncVisibility();
});
