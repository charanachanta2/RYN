# AGENTS.md

Guidance for AI coding agents working in this repository.

## Project overview

RYN is a Windows desktop IDE built with Electron, React and TypeScript. It embeds a Monaco editor, an xterm.js terminal, a built-in Claude panel, and an MCP (Model Context Protocol) server so external AI assistants can read and edit the opened workspace.

- Version: see `package.json`
- Platform: Windows 10/11 (64-bit); the integrated terminal is PowerShell
- Node.js 20+ required for development

## Repository layout

```
electron/           Electron main process (CommonJS, .cjs)
  main.cjs          App entry, windows, IPC, file and terminal handling
  preload.cjs       Context bridge exposed to the renderer
  migrate.cjs       Settings/data migration
  claude/           Built-in Claude integration (main process side)
  mcp/              MCP server implementation
src/                Renderer (React + TypeScript, bundled by Vite)
  App.tsx           Main UI shell
  ClaudePanel.tsx   Integrated Claude assistant panel
  McpPanel.tsx      MCP connection/settings UI
  AiTerminal.tsx    Terminal view for AI-run commands
  TerminalPane.tsx  User terminal (xterm.js)
  mcpBridge.ts      Renderer-side bridge for MCP events
  aiCursor.ts, AiPresence.tsx   AI activity indicators in the editor
  electron.d.ts     Types for the preload API (window.*)
build/              Icons and build resources
index.html, vite.config.ts   Vite entry and config
```

## Commands

```powershell
npm install        # install dependencies
npm run dev        # Vite dev server + Electron in dev mode
npm run build      # vite build only (outputs dist/)
npm run start      # run Electron against the built app
npm run pack       # unpacked Windows build (release/)
npm run dist       # NSIS installer + portable exe (release/)
```

`build-exe.bat` and `run-dev.bat` are convenience wrappers for the same flows.

There is no test suite or linter configured. Prettier is available as a dev dependency; match the existing code style.

## Conventions

- Main process code in `electron/` is CommonJS (`.cjs`). Do not convert it to ESM.
- Renderer code in `src/` is TypeScript with React function components and hooks.
- The renderer must not use Node APIs directly. Anything needing the filesystem, shell or OS goes through `preload.cjs` (contextBridge) and an IPC handler in `main.cjs`. When adding an IPC channel, update `preload.cjs`, the handler in `main.cjs`, and the types in `src/electron.d.ts` together.
- Icons come from `lucide-react`.
- Keep changes focused. Avoid unrelated refactors or reformatting of untouched files.

## Safety notes

- Workspace file operations and terminal commands run with the user's permissions. Preserve the existing approval and permission checks for AI-initiated writes and commands; do not weaken or bypass them.
- AI file changes are backed up so they can be restored/undone. Keep that behavior intact when touching file-write code paths.
- Never commit secrets. API keys belong in a local `.env` (see `.env.example`), which is gitignored.
- Do not edit or commit generated artifacts: `dist/`, `release/`, `node_modules/`, or `RYN-*-portable.exe`.

## Before finishing a change

1. Run `npm run build` to confirm the renderer still compiles.
2. For changes touching Electron or IPC, launch with `npm run dev` and verify the affected feature manually.
3. Update `README.md`, `GETTING_STARTED.md` or `ABOUT.md` if user-facing behavior changed.
