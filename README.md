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