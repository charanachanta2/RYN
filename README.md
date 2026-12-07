# RYN

### Your workspace. Your AI. Your way.

RYN is a desktop development environment built to bring coding, AI assistance and project management into one place.

More than an editor, RYN gives AI assistants a way to interact with your actual development workspace. Connect compatible AI tools, let them understand your project, make changes to files, and see those changes reflected directly inside your IDE.

**One workspace. Multiple AI assistants. Complete control.**

## What makes RYN different?

Most AI coding tools keep the assistant and your development environment separate.

RYN brings them together.

With its built-in Model Context Protocol (MCP) server, RYN allows compatible AI assistants to interact with your locally opened projects.

Connect assistants such as:

- Claude
- ChatGPT
- Gemini CLI
- OpenAI Codex
- Cursor
- Other MCP-compatible clients

Use supported assistants with their existing accounts and available free or paid plans. RYN does not require a separate RYN AI subscription for external MCP connections.

*AI availability, usage limits, MCP support and write permissions depend on the provider, client and subscription plan.*

## Features

### A complete development environment
- Monaco-powered code editor
- File explorer and project navigation
- Multiple editor tabs
- Integrated PowerShell terminal
- Syntax highlighting and code formatting
- Search functionality
- Custom themes and background photos

### AI-powered workspace
- Integrated Claude assistant panel
- Connect external AI assistants through MCP
- Project and file context sharing
- Read, create, edit and delete workspace files with appropriate permissions
- Run terminal commands with configurable approval
- Changes reflected directly in the editor
- Restore and undo supported AI file changes

### AI connectivity
- Claude Desktop and Claude Code
- ChatGPT through OpenAI Secure MCP Tunnel
- OpenAI Codex
- Gemini CLI
- Cursor
- Generic MCP-compatible clients

## Two ways to work with AI

**1. Integrated AI panel**

Use the built-in Claude panel to interact with your project directly inside RYN. This currently requires your own Anthropic API key, and API usage is billed separately.

### Ask LocalGPT (questions only)

The panel's **LocalGPT** button switches to a chat with your own LocalGPT. Create an API key in LocalGPT under **API keys** (give it the Chat permission), paste it into the panel's settings and ask. The key is stored encrypted on your PC.

This is for questions only: LocalGPT sees what you type, never your files, and it cannot change anything or run commands. Use the Claude panel for work on your project.

### Let LocalGPT save files here

LocalGPT can write a reply into the open folder ("write a script in RYN, save it as app.py"). Sign in to RYN with your LocalGPT account, then in the plug panel turn on **Enable MCP server** and **Allow creating, editing and deleting files**. Every change is backed up and can be restored.

**2. Bring your own AI assistant**

Connect compatible external AI applications through RYN's MCP server. Use your existing provider accounts and supported subscription features.

## Documentation

- [Getting Started — Installation and Setup](GETTING_STARTED.md)
- [About RYN — Product, Architecture and Vision](ABOUT.md)

## Technology

- Electron
- React
- TypeScript
- Monaco Editor
- Vite
- Node.js
- xterm.js
- Model Context Protocol (MCP)

## Requirements

- Windows 10/11 (64-bit)
- Node.js 20 or newer for development
- An MCP-compatible AI client for external AI integration

## Quick Start

```powershell
git clone https://github.com/charanachanta2/RYN.git
cd RYN
npm install
npm run dev
```

For a detailed installation guide, see [GETTING_STARTED.md](GETTING_STARTED.md).

## Build for Windows

```powershell
npm run dist
```

Alternatively, run `build-exe.bat`.

Generated installers and portable executables are placed in the `release` directory.

## Philosophy

RYN is built around a simple idea:

**Your AI should work where your code lives.**

You choose your tools, your AI assistants, your models and how much access they receive.

---

Built with curiosity. Designed for developers.

**RYN — Think. Build. Create.**
## What's new

- **Auto Save toggle** in the title bar and File menu (On/Off, remembered between launches).
- **Reopens your last folder**, open tabs and active file on start. Open Recent includes folders.
- **Much faster startup**: the editor and heavy modules load on demand; the window appears almost instantly.
- **29 themes** (dark and light) plus an accent colour override, and many editor settings (font, ligatures, sticky scroll, bracket colours, cursor style and more).
- **Command Palette** (Ctrl+Shift+P), **Go to File** (Ctrl+P), **Search in Files** (Ctrl+Shift+F), real **Git** status and commit, and **Run Current File** (Ctrl+F5).
- **Go Live** (Alt+L): local live server for HTML/CSS/JS with auto reload, CSS hot-swap, unsaved-edit preview, device sizes and a console drawer. Bound to 127.0.0.1 only.
- **Badges and levels**: 35 badges across Bronze, Silver, Gold, Platinum and Diamond. Code on 7 days in a row for the Beginner badge, 30 for Dedicated, 100 for Unstoppable. Progress stays on your computer.
- **Privacy Policy and Terms** (Help menu, and shown once on first run).
- **No sign-in for RYN.** Sign-in exists only inside the optional LocalGPT panel.

Legal text lives in `src/legal.ts` (single source of truth). It is a template: have a lawyer review it and fill in your contact details before release.
