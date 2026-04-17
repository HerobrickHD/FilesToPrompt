window.VIBE_I18N = (() => {
  const dict = {
    de: {
      'app.tagline': 'Viel Spaß mit <strong>FilesToPrompt</strong>',
      'btn.settings': 'Einstellungen',
      'btn.refresh': 'Neu laden',
      'tree.expandAll': 'Aufklappen',
      'tree.collapseAll': 'Zuklappen',
      'tree.selectAll': 'Alle',
      'tree.selectNone': 'Keine',
      'tree.filterPlaceholder': 'Dateinamen suchen … (Teilwörter ok: n.vie → Main.view.xml)',
      'context.label': 'Zusätzlicher Kontext',
      'context.placeholder': 'Ziele, Annahmen, offene Fragen …',
      'context.includeProjectDescription': 'Projektbeschreibung aus Einstellungen einbeziehen',
      'prompt.title': 'Prompt',
      'prompt.generate': 'Prompt generieren',
      'prompt.copy': 'Kopieren',
      'prompt.download': 'Export .txt',
      'status.treeLoaded': 'Baum geladen',
      'status.promptCreated': 'Prompt erstellt',
      'status.saved': 'Gespeichert ✓',
      'status.copied': 'Kopiert ✓',
      'status.saveFailed': 'Speichern fehlgeschlagen: ',
      'status.noPrompt': 'Kein Prompt zum Exportieren',
      'counts.files': (n) => `${n} Dateien`,
      'truncate.note': (path, mode, keptKB) => `⚠️ <code>${path}</code> gekürzt (${mode}, ${keptKB} KB)`,

      // Settings-Labels (für Settings-View)
      'settings.linksTitle': 'Referenz-Links',
      'settings.linksLabel': 'Eine URL pro Zeile (http/https).',

      // Links
      'chip.projectDesc': 'Projektbeschreibung einfügen',
      'chip.links': 'Links einfügen',
      'links.title': 'Links (aus Einstellungen)',
      'links.selectAll': 'Alle',
      'links.selectNone': 'Keine',
      'links.openSettings': 'In Einstellungen öffnen',
    },
    en: {
      'app.tagline': 'Have fun with <strong>FilesToPrompt</strong>',
      'btn.settings': 'Settings',
      'btn.refresh': 'Reload',
      'tree.expandAll': 'Expand',
      'tree.collapseAll': 'Collapse',
      'tree.selectAll': 'All',
      'tree.selectNone': 'None',
      'tree.filterPlaceholder': 'Search filenames … (substrings ok: n.vie → Main.view.xml)',
      'context.label': 'Additional context',
      'context.placeholder': 'Goals, assumptions, open questions …',
      'context.includeProjectDescription': 'Include project description from settings',
      'prompt.title': 'Prompt',
      'prompt.generate': 'Generate prompt',
      'prompt.copy': 'Copy',
      'prompt.download': 'Export .txt',
      'status.treeLoaded': 'Tree loaded',
      'status.promptCreated': 'Prompt created',
      'status.saved': 'Saved ✓',
      'status.copied': 'Copied ✓',
      'status.saveFailed': 'Save failed: ',
      'status.noPrompt': 'No prompt to export',
      'counts.files': (n) => `${n} files`,
      'truncate.note': (path, mode, keptKB) => `⚠️ <code>${path}</code> truncated (${mode}, ${keptKB} KB)`,

      'settings.linksTitle': 'Reference links',
      'settings.linksLabel': 'One URL per line (http/https).',

      'chip.projectDesc': 'Include project description',
      'chip.links': 'Include links',
      'links.title': 'Links (from settings)',
      'links.selectAll': 'All',
      'links.selectNone': 'None',
      'links.openSettings': 'Open settings',
    }
  };

  const t = (lang, key) => {
    const entry = dict[lang]?.[key] ?? dict.en[key];
    return typeof entry === 'function' ? entry : () => entry;
  };
  const apply = (lang) => {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      el.innerHTML = t(lang, key)();
    });
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      el.title = t(lang, key)();
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      el.placeholder = t(lang, key)();
    });
  };
  return { dict, t, apply };
})();
