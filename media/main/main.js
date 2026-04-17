const vscode = acquireVsCodeApi();
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

const { apply: applyI18n, t, dict } = window.VIBE_I18N;
const TREE = window.VIBE_TREE;

let currentSettings = null;
let debounceTimer = null;
let blurTimer = null;
let hasTreeData = false;

let linksFromSettings = [];
let selectedLinksSet = new Set();
let includeProjectDesc = false;
let includeLinks = false;

function applyTheme(theme){
  document.body.removeAttribute('data-theme');
  if (theme === 'dark') document.body.setAttribute('data-theme', 'dark');
  if (theme === 'light') document.body.setAttribute('data-theme', 'light');
}

function status(text){
  const el = $('#status');
  el.textContent = text ?? '';
  if (text) setTimeout(()=> el.textContent='', 2400);
}

window.onVibeTreeChanged = () => {
  const lang = currentSettings?.lang || 'de';
  const sel = TREE.getSelectedPaths();
  $('#metaCounts').textContent = dict[lang]['counts.files']?.(sel.length) ?? `${sel.length}`;
};

function setLinksFromSettingsArr(arr){
  linksFromSettings = Array.isArray(arr) ? arr.filter(x => typeof x === 'string' && x.trim()) : [];
  selectedLinksSet = new Set();
  const chip = $('#toggleLinks');
  if (chip) {
    if (linksFromSettings.length) {
      chip.classList.remove('hidden');
    } else {
      chip.classList.add('hidden');
      includeLinks = false;
      chip.setAttribute('data-active', 'false');
    }
  }
  renderLinksPanel();
}

function renderLinksPanel(){
  const panel = $('#linksPanel');
  const list = $('#linksList');
  if (!panel || !list) return;

  list.innerHTML = '';

  if (!linksFromSettings.length || !includeLinks){
    panel.classList.add('hidden');
    return;
  }

  panel.classList.remove('hidden');

  const frag = document.createDocumentFragment();
  linksFromSettings.forEach((url, idx) => {
    const id = `link-${idx}`;
    const wrapper = document.createElement('label');
    wrapper.className = 'link-item';
    wrapper.innerHTML = `
      <input type="checkbox" class="chk" id="${id}" data-url="${escapeHtml(url)}">
      <div class="link-url">${escapeHtml(url)}</div>
    `;
    const chk = wrapper.querySelector('.chk');
    chk.checked = selectedLinksSet.has(url);
    chk.addEventListener('change', (e) => {
      const u = unescapeHtml(e.currentTarget.getAttribute('data-url'));
      if (e.currentTarget.checked) selectedLinksSet.add(u);
      else selectedLinksSet.delete(u);
    });
    frag.appendChild(wrapper);
  });
  list.appendChild(frag);
}

function escapeHtml(s){
  return (s || '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
function unescapeHtml(s){
  return (s || '')
    .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
}

function linksSelectAll(){
  linksFromSettings.forEach(u => selectedLinksSet.add(u));
  $$('#linksList .chk').forEach(chk => { chk.checked = true; });
}
function linksSelectNone(){
  selectedLinksSet.clear();
  $$('#linksList .chk').forEach(chk => { chk.checked = false; });
}
function getSelectedLinks(){
  return Array.from(selectedLinksSet);
}

window.addEventListener('message', (event) => {
  const msg = event.data;
  if (msg.type === 'settings:loadedMain') {
    currentSettings = msg.payload || null;
    applyTheme(currentSettings?.theme || 'auto');
    applyI18n(currentSettings?.lang || 'de');

    const descChip = $('#toggleProjectDesc');
    if (descChip) {
      const hasDesc = !!(currentSettings?.projectDescription?.trim());
      if (hasDesc) {
        descChip.classList.remove('hidden');
      } else {
        descChip.classList.add('hidden');
        includeProjectDesc = false;
        descChip.setAttribute('data-active', 'false');
      }
    }

    setLinksFromSettingsArr(currentSettings?.links || []);
  } else if (msg.type === 'tree') {
    hasTreeData = Array.isArray(msg.payload) && msg.payload.length > 0;
    TREE.setData(msg.payload || []);
    status(t(currentSettings?.lang || 'de','status.treeLoaded')());
    renderSearchResults([]); // initial leer
  } else if (msg.type === 'prompt') {
    const lang = currentSettings?.lang || 'de';
    $('#prompt').value = msg.payload.prompt;
$('#metaSize').textContent = `${Math.round(msg.payload.bytes/1024)} KB`;
    const trunc = msg.payload.truncated || [];
    $('#truncateNotes').innerHTML = trunc.length
      ? trunc.map(tt => t(lang,'truncate.note')(tt.path, tt.mode, tt.keptKB)).join('<br>')
      : '';
    status(t(lang, 'status.promptCreated')());
  } else if (msg.type === 'saved') {
    const lang = currentSettings?.lang || 'de';
    if (msg.payload.ok) status(t(lang,'status.saved')());
    else if (msg.payload.error !== 'Abgebrochen') status(t(lang,'status.saveFailed')() + (msg.payload.error || 'Unknown'));
  }
});

addEventListener('load', () => {
  TREE.init({ treeEl: $('#tree'), filterInput: $('#filter') });
  vscode.postMessage({ type: 'ready' });

  // Links-Panel Buttons
  $('#linksSelectAll')?.addEventListener('click', linksSelectAll);
  $('#linksSelectNone')?.addEventListener('click', linksSelectNone);

  const chip = $('#toggleProjectDesc');
  chip?.addEventListener('click', () => {
    includeProjectDesc = !includeProjectDesc;
    chip.setAttribute('data-active', includeProjectDesc ? 'true' : 'false');
  });

  const linksChip = $('#toggleLinks');
  linksChip?.addEventListener('click', () => {
    includeLinks = !includeLinks;
    linksChip.setAttribute('data-active', includeLinks ? 'true' : 'false');
    renderLinksPanel();
  });
});

function normalize(s){ return (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
function isSubsequence(q, t){
  if (!q) return true;
  let i = 0; for (let c of t){ if (c === q[i]) i++; if (i >= q.length) return true; }
  return false;
}
function fuzzyMatchFile(query, file){
  const q = normalize(query);
  const combos = [file.name, file.rel, file.path].map(normalize);
  return combos.some(t => isSubsequence(q, t));
}
function searchFiles(query){
  if (!hasTreeData) return [];
  const all = TREE.listAllFiles();
  if (!query || !query.trim()) return [];
  const q = query.trim();
  const results = all.filter(f => fuzzyMatchFile(q, f));
  results.sort((a,b) => (a.name.length - b.name.length) || (a.path.length - b.path.length));
  return results.slice(0, 200);
}

function renderSearchResults(results){
  const box = $('#searchResults');
  if (!box) return;
  const input = $('#filter');
  const show = results && results.length > 0 && document.activeElement === input;
  box.innerHTML = '';
  box.style.display = show ? '' : 'none';
  if (!show) return;

  const ul = document.createElement('ul');
  ul.className = 'search-list';
  for (const r of results){
    const li = document.createElement('li');
    const checked = TREE.getSelectedPaths().includes(r.key);
    li.innerHTML = `
      <label class="search-item">
        <span class="icon">📄</span>
        <input type="checkbox" class="chk" data-key="${r.key}" ${checked ? 'checked' : ''}/>
        <span class="file-name">${r.name}</span>
        <span class="file-path muted">(${r.path})</span>
      </label>
    `;
    li.querySelector('.chk')?.addEventListener('change', (e) => {
      const on = e.currentTarget.checked;
      TREE.addSelection([r.key], on);
    });
    ul.appendChild(li);
  }
  box.appendChild(ul);
}

function handleFilterInput(){
  const val = $('#filter').value;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    renderSearchResults(searchFiles(val));
  }, 120);
}
$('#filter')?.addEventListener('input', handleFilterInput);
$('#filter')?.addEventListener('focus', () => {
  const val = $('#filter').value;
  if (val && val.trim()) {
    renderSearchResults(searchFiles(val));
  }
});
function searchResultsHovered(){
  const box = $('#searchResults');
  return !!(box && box.matches(':hover'));
}
$('#filter')?.addEventListener('blur', () => {
  blurTimer = setTimeout(() => {
    if (!searchResultsHovered()) renderSearchResults([]);
  }, 150);
});
$('#searchResults')?.addEventListener('mouseenter', () => {
  if (blurTimer) { clearTimeout(blurTimer); blurTimer = null; }
});
document.addEventListener('click', (e) => {
  const inFilter = e.target.closest?.('#filter');
  const inResults = e.target.closest?.('#searchResults');
  if (!inFilter && !inResults) renderSearchResults([]);
});
$('#clearSearch')?.addEventListener('click', () => {
  $('#filter').value = '';
  renderSearchResults([]);
  $('#filter').focus();
});

document.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  switch (btn.id) {
    case 'openSettings': vscode.postMessage({ type: 'openSettings' }); break;
    case 'refresh': vscode.postMessage({ type: 'refresh' }); break;
    case 'expandAll': TREE.onExpandAll(); break;
    case 'collapseAll': TREE.onCollapseAll(); break;
    case 'selectAll': TREE.onSelectAll(); break;
    case 'selectNone': TREE.onSelectNone(); break;
    case 'linksSelectAll': linksSelectAll(); break;
    case 'linksSelectNone': linksSelectNone(); break;
    case 'generate': generate(); break;
    case 'copy': copyPrompt(); break;
    case 'download': downloadPrompt(); break;
  }
});

function generate(){
  if (!currentSettings) { status('No settings loaded'); return; }

  const selectedLinks = includeLinks ? getSelectedLinks() : [];

  vscode.postMessage({
    type: 'generate',
    payload: {
      selectedPaths: TREE.getSelectedPaths(),
      extraContext: $('#context').value,
      options: {
        perFileKB: currentSettings.limits.perFileKB,
        totalMB: currentSettings.limits.totalMB,
        lang: currentSettings.lang,
        truncation: currentSettings.limits.truncation,
        headKB: currentSettings.limits.headKB,
        tailKB: currentSettings.limits.tailKB,
        useGitignore: currentSettings.useGitignore ?? false
      },
      includeProjectDescription: includeProjectDesc,
      selectedLinks
    }
  });
}

async function copyPrompt(){
  try {
    await navigator.clipboard.writeText($('#prompt').value);
    status(dict[currentSettings?.lang||'de']['status.copied']);
  }
  catch { status('Clipboard not allowed'); }
}

function downloadPrompt(){
  const content = $('#prompt').value || '';
  const lang = currentSettings?.lang || 'de';
  if (!content.trim()) { status(dict[lang]['status.noPrompt']); return; }
  vscode.postMessage({ type: 'savePrompt', payload: { content } });
}
