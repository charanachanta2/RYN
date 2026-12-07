# Getting Started with RYN

Everything you need to install RYN, configure your development environment and connect your AI assistants.

## 1. Requirements

Before installing RYN, make sure you have:

- Windows 10 or Windows 11 (64-bit)
- Node.js 20 or newer
- npm (included with Node.js)
- Git (recommended)

For AI functionality, you can optionally connect an MCP-compatible AI client.

## 2. Download or Clone RYN

Clone the repository:

```powershell
git clone https://github.com/charanachanta2/RYN.git
cd RYN
```

Or download the repository as a ZIP and extract it.

Repository: https://github.com/charanachanta2/RYN

## 3. Install Dependencies

Open PowerShell inside the RYN directory.

Run:

```powershell
npm install
```

This installs the application dependencies.

## 4. Start RYN

Run:

```powershell
npm run dev
```

This starts the Vite development server and launches the Electron desktop application.

Do not use `npm start` for development.

## 5. Open Your Project

Inside RYN:

1. Open the Explorer.
2. Select Open Folder.
3. Choose your project directory.
4. Start editing files using the integrated Monaco editor.

You can also use:

- `Ctrl + O` — Open File
- `Ctrl + K`, then `Ctrl + O` — Open Folder
- `Ctrl + W` — Close Tab

## 6. Connect Your AI Assistants

RYN includes an MCP server that allows supported AI clients to interact with your local workspace.

### Enable MCP

1. Open RYN.
2. Open a project folder.
3. Select the MCP connections icon.
4. Enable the MCP server.
5. Choose your desired permissions.
6. Select your AI client under Connect a Client.
7. Copy the generated configuration.
8. Follow the displayed client-specific instructions.

Keep RYN running while using the connection.

### Supported connection options

#### Claude Desktop

Select Claude Desktop in the RYN MCP panel.

1. Open Claude Desktop settings.
2. Navigate to Developer.
3. Open the configuration file.
4. Add the configuration copied from RYN.
5. Restart Claude Desktop.

#### Claude Code

Select Claude Code and copy the generated command.

Run it in your terminal.

#### OpenAI Codex

Select Codex in RYN and follow the generated MCP registration command.

#### ChatGPT

ChatGPT web cannot directly access a local MCP server running on your computer.

RYN provides a connection guide using OpenAI Secure MCP Tunnel.

General setup:

1. Configure an OpenAI Secure MCP Tunnel.
2. Install and configure `tunnel-client`.
3. Start the tunnel using the instructions displayed in RYN.
4. Add the resulting MCP connection in ChatGPT.
5. Select the available tools and permissions.

Custom MCP connections and write capabilities depend on ChatGPT plan availability and current platform restrictions.

Documentation: https://developers.openai.com/api/docs/guides/secure-mcp-tunnels

#### Gemini CLI

Select the Gemini CLI option in RYN's MCP connection panel and use the generated configuration in your Gemini CLI MCP settings.

Other Gemini products may have different MCP support.

#### Cursor and Other MCP Clients

For clients supporting standard MCP configurations, select the relevant option in RYN and copy the generated configuration.

RYN also provides an HTTP connection option for compatible clients.

## 7. Configure Permissions

RYN gives you control over how connected AI assistants interact with your workspace.

Available permissions include:

| Permission | Description |
|---|---|
| Read | Read workspace files |
| Write | Create and edit files |
| Delete | Delete workspace files |
| Commands | Execute terminal commands |

By default, MCP access is disabled and file access is read-only.

Enable write permissions when you want an assistant to modify your project.

Terminal commands can be enabled separately and configured to require approval.

**Important:** Approved terminal commands can perform actions with the permissions of your Windows account. Only approve commands you understand and trust.

## 8. Using the Integrated Claude Panel

RYN also provides a built-in Claude assistant.

To configure it:

1. Open the Claude panel.
2. Navigate to its API key settings.
3. Obtain an API key from Anthropic Console.
4. Add the key in RYN.
5. Select your preferred available model.
6. Open a project folder and start chatting.

API usage is billed separately by Anthropic. This is independent of a Claude Free subscription.

## 9. Build the Windows Application

To generate Windows installers and a portable executable:

```powershell
npm run dist
```

Or double-click:

```text
build-exe.bat
```

The generated files will be available in:

```text
release/
```

RYN currently supports:

- Windows installer (.exe)
- Portable Windows executable (.exe)

## 10. Troubleshooting

**Application does not launch**

- Check your Node.js installation.
- Run `npm install` again.
- Check the terminal for errors.

**MCP client cannot connect**

- Make sure RYN is running.
- Make sure the MCP server is enabled.
- Ensure a workspace folder is open.
- Verify the client configuration.
- Check that Node.js is available on PATH for clients using the generated stdio bridge.

**ChatGPT cannot connect**

- Check your Secure MCP Tunnel configuration.
- Verify your tunnel ID and API key.
- Check ChatGPT's current custom MCP availability and permissions.

**Windows build fails**

- Enable Windows Developer Mode if symbolic-link permissions are required.
- Try running PowerShell as Administrator.
- Run `npm install` before building.

---

For product details and architecture, see [ABOUT.md](ABOUT.md).

**RYN — Think. Build. Create.**
## Quick tips
- Toggle Auto Save from the title bar. Default is Off; to default to On change `autoSave` in the session defaults in `electron/main.cjs`.
- Go Live: open an HTML file, press Alt+L.
- Badges: Help > Badges or the trophy icon in the sidebar.
