window.VIBE_TREE = (() => {
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const escapeHtml = (s) => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  let data = [];
  let expanded = new Set(); // `${root}:${path}`
  let selected = new Set(); // `${root}:${path}`
  let treeEl = null;
  let filterInput = null;

  function init(opts){
    treeEl = opts.treeEl;
    filterInput = opts.filterInput;
  }

  function setData(newData){
    data = newData || [];
    render();
  }

  function getSelectedPaths(){ return Array.from(selected); }
  function addSelection(keys, on){
    for (const k of keys) { if (on) selected.add(k); else selected.delete(k); }
    render();
  }

  function listAllFiles(){
    const files = [];
    for (const root of data) {
      walk(root.root, '', root.tree, (rel) => {
        const key = `${root.root}:${rel}`;
        files.push({
          key,
          root: root.root,
          rel,
          name: rel.split('/').pop(),
          path: `${root.root}/${rel}`
        });
      });
    }
    return files;
  }

  function render(){
    if (!treeEl) return;
    treeEl.innerHTML = '';
    data.forEach(root => {
      const container = document.createElement('div');
      container.appendChild(renderRoot(root));
      treeEl.appendChild(container);
    });
    updateFolderStates();
    if (typeof window.onVibeTreeChanged === 'function') window.onVibeTreeChanged();
  }

  function renderRoot(root){
    const wrap = document.createElement('div');
    const ul = document.createElement('ul');
    ul.className = 'tree-list';
    ul.appendChild(renderChildren(root.root, '', root.tree));
    wrap.appendChild(ul);
    return wrap;
  }

  function renderChildren(rootName, prefix, nodeObj){
    const frag = document.createDocumentFragment();
    Object.keys(nodeObj).sort((a,b)=>a.localeCompare(b)).forEach(name => {
      const node = nodeObj[name];
      const rel = prefix ? `${prefix}/${name}` : name;

      if (node.type === 'folder') {
        const li = document.createElement('li');
        li.className = 'node';
        const id = `${rootName}:${rel}`;
        const isOpen = expanded.has(id);

        const counts = countDescendantFiles(rootName, rel, node.children);
        const checkedState = counts.total > 0 && counts.selected === counts.total
          ? 'all' : counts.selected > 0 ? 'some' : 'none';

        const line = document.createElement('div');
        line.className = 'node-line';
        line.innerHTML = `
          <span class="toggle" role="button" tabindex="0" aria-label="toggle">${isOpen ? '▾' : '▸'}</span>
          <span class="icon icon-folder" aria-hidden="true">📁</span>
          <input type="checkbox" class="chk chk-folder" data-root="${rootName}" data-path="${rel}">
          <span class="name">${escapeHtml(name)}/</span>
        `;
        const folderChk = line.querySelector('.chk-folder');
        if (checkedState === 'all') { folderChk.checked = true; folderChk.indeterminate = false; }
        else if (checkedState === 'some') { folderChk.checked = false; folderChk.indeterminate = true; }
        else { folderChk.checked = false; folderChk.indeterminate = false; }

        line.querySelector('.toggle').addEventListener('click', () => toggleExpand(id));
        line.querySelector('.toggle').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleExpand(id); }});

        folderChk.addEventListener('change', () => {
          const on = folderChk.checked;
          walk(rootName, rel, node.children, (fileRel) => {
            const key = `${rootName}:${fileRel}`;
            if (on) selected.add(key); else selected.delete(key);
          });
          render();
        });

        li.appendChild(line);

        const ul = document.createElement('ul');
        ul.className = 'tree-list';
        if (!isOpen) ul.style.display = 'none';
        ul.appendChild(renderChildren(rootName, rel, node.children));
        li.appendChild(ul);

        frag.appendChild(li);
      } else {
        const li = document.createElement('li'); li.className = 'node';
        const line = document.createElement('div'); line.className = 'node-line';
        const fileId = `${rootName}:${rel}`;
        const checked = selected.has(fileId);

        line.innerHTML = `
          <span class="toggle" aria-hidden="true">•</span>
          <span class="icon icon-file" aria-hidden="true">📄</span>
          <input type="checkbox" class="chk chk-file" ${checked ? 'checked' : ''} data-root="${rootName}" data-path="${rel}">
          <span class="name">${escapeHtml(name)}</span>
        `;
        line.querySelector('.chk-file').addEventListener('change', (e) => {
          const on = e.currentTarget.checked;
          if (on) selected.add(fileId); else selected.delete(fileId);
          updateFolderStates();
          if (typeof window.onVibeTreeChanged === 'function') window.onVibeTreeChanged();
        });

        li.appendChild(line);
        frag.appendChild(li);
      }
    });
    return frag;
  }

  function toggleExpand(id){
    if (expanded.has(id)) expanded.delete(id); else expanded.add(id);
    render();
  }

  function walk(rootName, prefix, nodeObj, eachFile){
    Object.keys(nodeObj).forEach(name => {
      const node = nodeObj[name];
      const rel = prefix ? `${prefix}/${name}` : name;
      if (node.type === 'folder') walk(rootName, rel, node.children, eachFile);
      else eachFile(rel);
    });
  }

  function locateChildren(tree, rel){
    if (!rel) return tree;
    const parts = rel.split('/');
    let node = tree;
    for (const p of parts) {
      if (!node[p] || node[p].type !== 'folder') return null;
      node = node[p].children;
    }
    return node;
  }

  function countDescendantFiles(rootName, prefix, children){
    let total = 0, sel = 0;
    walk(rootName, prefix, children, (fileRel) => {
      total++;
      const key = `${rootName}:${fileRel}`;
      if (selected.has(key)) sel++;
    });
    return { total, selected: sel };
  }

  function updateFolderStates(){
    $$(`.chk-folder`).forEach(chk => {
      const root = chk.getAttribute('data-root');
      const rel  = chk.getAttribute('data-path') || '';
      const rootData = data.find(r => r.root === root);
      if (!rootData) return;
      const children = locateChildren(rootData.tree, rel);
      if (!children) return;
      const c = countDescendantFiles(root, rel, children);
      if (c.total > 0 && c.selected === c.total) { chk.checked = true; chk.indeterminate = false; }
      else if (c.selected > 0) { chk.checked = false; chk.indeterminate = true; }
      else { chk.checked = false; chk.indeterminate = false; }
    });
  }

  return {
    init, setData, getSelectedPaths, addSelection, listAllFiles,
    onExpandAll(){
      const add = (rootName, prefix, nodeObj) => {
        Object.keys(nodeObj).forEach(name => {
          const node = nodeObj[name];
          const rel = prefix ? `${prefix}/${name}` : name;
          if (node.type === 'folder') { expanded.add(`${rootName}:${rel}`); add(rootName, rel, node.children); }
        });
      };
      for (const root of data) add(root.root, '', root.tree);
      render();
    },
    onCollapseAll(){ expanded = new Set(); render(); },
    onSelectAll(){ // wählt alle Dateien aus
      for (const f of listAllFiles()) { selected.add(f.key); }
      render();
    },
    onSelectNone(){ selected = new Set(); render(); },
  };
})();
