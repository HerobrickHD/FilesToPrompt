# FilesToPrompt

**Select files from your workspace and generate structured, context-rich prompts for ChatGPT, Claude, and other LLMs — without leaving VS Code.**



---

## Features

- **Interactive file tree** — browse your workspace with checkboxes, expand/collapse folders, and a live search filter
- **Smart file handling** — automatically detects binary files, skips them, and supports 50+ text formats including extensionless files like `Dockerfile`, `Makefile`, and `.env`
- **Size management** — per-file and total size limits with configurable truncation modes (head, tail, or head+tail)
- **Context fields** — add a project description and a free-form context/question that gets included in the prompt
- **Reference links** — store and selectively include HTTP/HTTPS links (e.g. API docs, wiki pages) in your prompt
- **Copy & export** — copy to clipboard or save as `.txt` / `.md`
- **Respects your workspace** — honors `files.exclude`, `search.exclude`, and `.gitignore`
- **Multilingual** — German and English UI, auto-detects VS Code language
- **Dark / Light / Auto theme** support

---

## Usage

1. Open the Command Palette (`Ctrl+Shift+P`) and run **`FilesToPrompt`**
2. A panel opens beside your editor — select the files you want to include
3. Optionally add context in the text field on the right
4. Click **Generate Prompt**
5. Copy to clipboard or export as a file

---

## Settings

Open the settings panel via the gear icon in the top right of the FilesToPrompt panel, or run **`FilesToPrompt: Settings`** from the Command Palette.

| Setting | Description | Default |
|---------|-------------|---------|
| Language | `de` or `en` | `de` |
| Theme | `auto`, `dark`, or `light` | `auto` |
| Project Description | Included at the top of every prompt | — |
| Reference Links | HTTP/HTTPS URLs, one per line | — |
| Max per file | File size limit in KB | 200 KB |
| Max total | Total prompt size limit in MB | 1.5 MB |
| Truncation | How to handle oversized files: `none`, `head`, `tail`, `head+tail` | `none` |

Settings are saved to a `.promptify` file in your workspace root (automatically added to `.gitignore`).

---

## Requirements

- VS Code **1.90.0** or newer

---

## Development

```bash
npm install
npm run compile
```

Press **F5** to launch the Extension Development Host, then open **FilesToPrompt** from the Command Palette.

Use `npm run watch` for continuous compilation during development.

---

## License

MIT — see [LICENSE.md](LICENSE.md)
"# FilesToPrompt" 
"# FilesToPrompt" 
