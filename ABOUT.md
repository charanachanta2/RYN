# About RYN

## A different way to build software.

RYN is an AI-powered desktop development environment designed around one central idea:

**AI should not just answer questions about your code. It should be able to work with your code.**

Traditional AI chat interfaces are disconnected from the environments where developers actually build software. Developers constantly move between their editor, terminal, browser and AI assistant.

RYN aims to bring these workflows together.

It combines a complete desktop code editor with an integrated AI workspace and external AI connectivity through the Model Context Protocol.

## The Vision

Imagine opening a project in RYN and asking your preferred AI assistant to:

- Understand the entire project structure.
- Find bugs across multiple files.
- Implement a new feature.
- Refactor existing components.
- Create new files and folders.
- Run development commands.
- Fix errors and iterate on the implementation.

Instead of manually copying code between applications, your AI assistant can interact with your actual development workspace through MCP.

Changes can appear directly in RYN as the assistant works.

This is the experience RYN is designed to provide.

## Your AI. Your Choice.

RYN is not built around a single AI provider.

It supports a model where developers can bring their own AI assistants and connect them to their local projects.

Depending on client support and account permissions, this includes:

- **Claude:** Claude Desktop and Claude Code.
- **ChatGPT:** Custom MCP connectivity through OpenAI Secure MCP Tunnel.
- **Gemini:** Gemini CLI and other compatible MCP clients.
- **Codex:** OpenAI Codex.
- **Cursor:** MCP-compatible Cursor integrations.
- **Others:** Clients supporting the MCP protocol.

RYN does not bundle or provide these providers' AI models.

Users connect using their own accounts, API keys or supported free-tier access.

This means RYN itself does not require a separate subscription for its external MCP workspace integration. Provider restrictions, usage quotas and connection requirements still apply.

## The AI Workspace

RYN's MCP integration is designed to bridge external AI applications with a developer's local environment.

### Workspace awareness

AI clients can access supported workspace information, discover files and inspect project content.

### Direct file operations

With appropriate permissions, connected assistants can:

- Read files.
- Search project files.
- Open files inside RYN.
- Create new files.
- Edit existing files.
- Create folders.
- Rename files and folders.
- Delete files.

### Terminal integration

Connected clients can request command execution when command permissions are enabled.

Commands can be configured to require user approval.

### Live editor integration

When external AI clients modify files, RYN can reflect those changes in its editor and refresh the project explorer.

### Change recovery

RYN provides backup and restoration functionality for supported AI-driven file changes.

This allows users to review and restore changes rather than treating AI modifications as irreversible.

## Development Environment

RYN is more than an AI connection layer.

It includes the essential tools developers need to work on projects.

### Code editor

- Monaco Editor.
- Multiple editor tabs.
- Syntax highlighting.
- File navigation.
- Search.
- Prettier formatting support.

### Integrated terminal

A real PowerShell terminal using xterm.js and a pseudo-terminal implementation.

It supports interactive commands, colors, progress indicators and development workflows.

### Customization

- Themes.
- Custom background photos.
- Background opacity and blur controls.
- Editor and workspace settings.

### Built-in AI

An integrated Claude panel provides an additional way to work with AI without leaving the IDE. It currently uses a separately billed Anthropic API key.

## Architecture

RYN is built using:

| Technology | Purpose |
|---|---|
| Electron | Desktop application |
| React | User interface |
| TypeScript | Application logic |
| Monaco Editor | Code editing |
| Vite | Development and frontend build |
| Node.js | Runtime and backend operations |
| xterm.js | Terminal interface |
| node-pty | Terminal process integration |
| MCP SDK | AI assistant connectivity |

### How the MCP architecture works

RYN runs an MCP server locally.

Compatible external AI clients connect through the configured transport or generated client bridge.

The MCP server exposes workspace tools and communicates with RYN's Electron process, allowing supported operations to interact with the open project.

For remote clients such as ChatGPT web, a secure tunnel is required because the web application cannot directly access a local computer.

## Privacy and Security

RYN is designed to keep workspace access under the developer's control.

- MCP is disabled until explicitly enabled.
- The MCP server listens locally.
- Authentication tokens protect connections.
- Workspace file access is restricted to opened folders.
- Sensitive files such as `.env` and private keys are excluded from file tools.
- File modification permissions can be controlled.
- Terminal command execution can require approval.
- Supported AI changes can be backed up and restored.

**An important consideration:** When an AI assistant reads your files, their contents are transmitted to that AI provider. Review the provider's privacy policies and avoid exposing confidential information.

Terminal commands and external side effects are not fully covered by file restoration.

## Who Is RYN For?

RYN is designed for:

- Students learning software development.
- Independent developers.
- AI-assisted programmers.
- Developers who prefer local development environments.
- Developers who use multiple AI providers.
- People who want their AI assistants to interact directly with their projects.

## The Bigger Picture

The goal is not to build another AI chatbot or another code editor.

The goal is to create a development environment where the developer chooses the AI, controls the workspace and brings the entire workflow together.

No forced AI ecosystem. No single-provider dependency.

Just one place to build.

---

# RYN

**Think. Build. Create.**

Your workspace. Your AI. Your way.