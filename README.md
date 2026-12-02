# LocalGPT IDE

A desktop IDE inspired by modern developer tools, with a Monaco editor and a Local GPT panel that talks to OpenAI-compatible local servers.

## Features

- Monaco code editor
- File explorer with nested folders
- Multiple editor tabs
- Python, JavaScript, JSON, Markdown and plaintext examples
- Search panel
- Source-control UI foundation
- Run/debug foundation
- Extensions UI foundation
- Integrated terminal UI foundation
- Local GPT chat panel
- Configurable OpenAI-compatible base URL, model and optional API key
- Current-file context is automatically sent with AI requests

## Requirements

- Windows 10/11
- Node.js 20+ recommended
- A local OpenAI-compatible LLM server if you want AI features

## Install

```powershell
npm install
```

## Run in development

```powershell
npm run dev
```

Do not use `npm start` for development.

## Build

```powershell
npm run build
npm start
```

## Local GPT

Open the AI activity icon and set:

- Base URL: `http://localhost:8080/v1`
- Model: the model name exposed by your server
- API key: optional for local servers

The IDE calls:

`POST <base-url>/chat/completions`

This works with local servers that expose the OpenAI Chat Completions API, including llama.cpp server and other compatible runtimes.

### Example llama.cpp

Start your local server with an OpenAI-compatible API, then set the IDE base URL to the server's `/v1` address. The exact command depends on your llama.cpp build and model.

### Example request shape

```json
{
  "model": "local-model",
  "messages": [
    {"role": "system", "content": "You are a coding assistant."},
    {"role": "user", "content": "Explain this file..."}
  ]
}
```

## Architecture

- Electron: desktop shell
- React + TypeScript: IDE UI
- Monaco: editor
- Vite: frontend build
- Local GPT: OpenAI-compatible HTTP API

## Current foundation

The project intentionally keeps the desktop shell and AI protocol simple so filesystem, PTY terminal, Git operations, LSP, debugger adapters, and an extension API can be added without replacing the UI.

## Important

This is an original IDE implementation inspired by common developer-tool layouts. It does not ship VS Code proprietary branding or assets.


### Formatting
- Built-in extension: **Prettier - Code formatter**.
- `Ctrl+Shift+I` formats the current document.
- Format on Save can be enabled from the Extensions panel.
- JavaScript/TypeScript/JSX/TSX, JSON, CSS/SCSS/Less, HTML, Markdown, YAML and GraphQL use bundled Prettier plugins.
- Python is intentionally not formatted by Prettier; use a Python formatter such as Black.

### Editor diagnostics
Monaco language diagnostics are disabled by default so the editor does not paint large red diagnostic blocks. Syntax highlighting, editing, minimap and themes remain enabled.

## Explorer, shortcuts and settings (v1.3)

- Explorer toolbar: New File, New Folder, Refresh, Collapse All. With no folder open, New File/New Folder ask where to save.
- Shortcuts: Ctrl+O open file, Ctrl+K Ctrl+O open folder, Ctrl+K F close folder, Ctrl+W close tab, Ctrl+Shift+E/F/G/D/X switch sidebar views.
- Settings (gear icon): system info, detected tools (Node, npm, Python, pip, Git, Java, Go, Rust, .NET, GCC, Docker, PowerShell 7, VS Code) with versions and paths, PATH entries, and per-tool custom path overrides.
- After updating, fully close the IDE and run `npm run dev` again (the main process must restart to load the new file-creation handlers).

## v1.4
- Terminal: Ctrl+Click (Cmd+Click on Mac) any http/https link, such as Flask's http://127.0.0.1:5000, to open it in your default browser.
- Local GPT: endpoint and model are remembered; the API key is stored encrypted (Electron safeStorage) in your user profile.
- Note: Local GPT currently only receives the text of the open file. It cannot read other files, run commands or edit the project on its own.

## Build the Windows .exe (v1.5)

On a Windows PC with Node.js 20+ installed:

1. Double-click `build-exe.bat` (or run `npm install` then `npm run dist` in PowerShell).
2. Wait 3-8 minutes the first time (it downloads Electron and the installer tools).
3. Open the `release` folder:
   - `LocalGPT-IDE-<version>-nsis.exe`      -> installer (Start menu + desktop shortcut)
   - `LocalGPT-IDE-<version>-portable.exe`  -> single file, no install, run from anywhere

Troubleshooting
- "Cannot create symbolic link" during the first build: turn on Windows Developer Mode (Settings > System > For developers) or run PowerShell as Administrator, then build again.
- Windows SmartScreen shows "Unknown publisher" because the app is not code-signed. Click More info > Run anyway.
- `npm run pack` makes an unpacked app in `release/win-unpacked` for quick testing.

## v1.6 - real terminal + background photos

**Real terminal (xterm.js + a pseudo-terminal)**
- The terminal is now a real PowerShell session (Windows ConPTY), not a plain text box. Colors, progress bars, spinners, interactive prompts (arrow-key menus) and QR codes - for example the Expo QR from `npx expo start` - are drawn properly.
- Copy: select text, then Ctrl+C (with no selection Ctrl+C stops the running program). Paste: Ctrl+V. Ctrl+Click opens links in your browser.
- The terminal keeps running when you close the panel (Ctrl+J) and starts automatically in your project folder (or your home folder if none is open).
- If the native terminal module cannot load, the IDE falls back to the old basic text mode and prints a notice.
- Tip: make the terminal panel wide/tall enough for the Expo QR (drag the bar above it to resize).

**Background photos**
- Click the picture icon in the top bar (or the robot icon > Background Photos).
- Add one or many photos (or drag them in), click one to use it, click None to turn it off. Photos are stored locally in the app's profile.
- Sliders: panel opacity (lower = more photo), photo dimming, blur. Optional "Match accent colour to the photo".
- The photo shows behind the whole IDE - sidebar, editor, terminal and Local GPT panel - and works with every theme.

Build note: `npm install` now also installs `@lydell/node-pty` (prebuilt Windows binaries, no compiler needed). `build-exe.bat` works as before.


## v1.7 - MCP: let Claude, Codex, ChatGPT and others write in the IDE

The IDE includes an MCP server. An AI app connects to it and works on the folder you have open; changes appear live in the editor.

### Setup
1. `npm install` (new packages), then `npm run dev`.
2. Open a folder (Ctrl+K Ctrl+O).
3. Click the plug icon in the left bar and tick **Enable MCP server**.
4. Tick **Allow creating, editing and deleting files** (the default is read-only).
5. Pick your client under **Connect a client**, copy the snippet and follow the line above it.

Node.js must be installed and on PATH, because clients start `bridge.cjs` with `node`. Keep the IDE open while you use it.

Example prompt in Claude: "Use localgpt-ide. Look at my workspace and add input validation to the active file."

### Tools offered
get_workspace, list_files, read_file, search_files, open_file, write_file, edit_file, create_folder, rename_path, delete_path (to Recycle Bin), run_command

### Safety
- Off until you enable it. Listens on 127.0.0.1 only and needs a secret token.
- File tools are limited to the open folder(s). `.git` and `.env*` files (except example/sample/template) are blocked.
- Files with unsaved changes are never overwritten. Save first.
- Commands are off by default. When on, each one needs your approval. An approved command can do anything your user account can, including outside the folder.
- Whatever the AI reads is sent to that AI provider. With ChatGPT, traffic goes through OpenAI's tunnel.

### ChatGPT
ChatGPT cannot connect to localhost. It needs OpenAI's Secure MCP Tunnel (tunnel ID, runtime API key and `tunnel-client`):
https://developers.openai.com/api/docs/guides/secure-mcp-tunnels
Plan limits on write actions:
https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt


## v1.8 - Claude panel, per-folder access and restore
- The right-hand panel is now Claude. Add a Claude API key (console.anthropic.com, billed per use), open a folder and ask.
- **Allow all** (confirmed once per folder) lets Claude read, create, edit, delete and run commands. Commands that look risky still ask; that check is a safety net, not a guarantee.
- AI changes (panel and MCP) are backed up. Use **Undo all changes from this request**, or the clock icon to restore single changes.
- Restore limits: effects outside the open folder (installs, network, git, databases) cannot be undone. For commands, node_modules, dist, virtual environments, files over 2 MB and very large folders are not fully covered.
- Key and secret files (.env, secrets.toml, *.pem, *.key, SSH keys) are hidden from the file tools. A command can still read them.
