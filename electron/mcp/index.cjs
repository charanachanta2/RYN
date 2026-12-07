// Connects the MCP server to Electron: windows, dialogs and the renderer.
const path = require("path");
const { createMcpHost } = require("./server.cjs");
const { createBackups } = require("./backup.cjs");
const { createRunner } = require("./airun.cjs");
const { setupClaude } = require("../claude/index.cjs");
const { samePath, isInside } = require("./workspace.cjs");
const { announceMcp } = require("../account/index.cjs");

function setupMcp({ app, BrowserWindow, ipcMain, dialog, shell, safeStorage, net, account }) {
  const pending = new Map();
  let nextId = 0;
  let lastFocused = null;
  const activity = [];

  app.on("browser-window-focus", (_, win) => { lastFocused = win; });

  function targetWindow() {
    if (lastFocused && !lastFocused.isDestroyed()) return lastFocused;
    const win = BrowserWindow.getAllWindows()[0];
    if (!win) throw new Error("No IDE window is open.");
    return win;
  }

  function broadcast(channel, data) {
    for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) win.webContents.send(channel, data);
  }

  // Ask the window for its state / tell it about a change, and wait for the reply
  function ask(message, win = targetWindow()) {
    return new Promise((resolve, reject) => {
      const id = ++nextId;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error("The IDE window did not respond.")); }, 8000);
      pending.set(id, { sender: win.webContents, done: (data) => { clearTimeout(timer); pending.delete(id); resolve(data); } });
      win.webContents.send("mcp:request", id, message);
    });
  }
  ipcMain.on("mcp:reply", (event, id, data) => {
    const entry = pending.get(id);
    if (entry && entry.sender === event.sender) entry.done(data);
  });

  let asking = Promise.resolve();
  function confirmCommand(command, cwd) {
    // One dialog at a time
    const result = asking.then(async () => {
      const win = targetWindow();
      win.show();
      const r = await dialog.showMessageBox(win, {
        type: "warning", title: "MCP command request",
        message: "An AI client wants to run this command on your computer:",
        detail: `${command}\n\nFolder: ${cwd}`,
        buttons: ["Deny", "Run once"], defaultId: 0, cancelId: 0, noLink: true
      });
      return r.response === 1;
    });
    asking = result.catch(() => {});
    return result;
  }

  const backups = createBackups(path.join(app.getPath("userData"), "backups"), () => broadcast("backup:changed"));
  ipcMain.handle("backup:list", () => backups.list());
  ipcMain.handle("backup:restore", async (event, target) => {
    try {
      const win = BrowserWindow.fromWebContents(event.sender);
      const context = await ask({ type: "context" }, win);
      const affected = backups.paths(target);
      const dirty = context.openFiles.find((f) => f.dirty && affected.some((p) => samePath(p, f.path) || isInside(p, path.resolve(f.path))));
      if (dirty) throw new Error(`Save or revert your unsaved changes first: ${dirty.path}`);
      for (const e of await backups.restore(target)) await ask({ type: "event", event: e }, win);
      return { ok: true };
    } catch (e) { return { ok: false, error: e.message }; }
  });

  const runner = createRunner({ ipcMain });
  const showActivity = (win, entry, who) => { if (!win.isDestroyed()) win.webContents.send("ai:activity", { ...entry, who }); };

  setupClaude({ app, BrowserWindow, ipcMain, dialog, shell, safeStorage, net, ask, backups, runner, showActivity });

  const mcp = createMcpHost({
    dir: path.join(app.getPath("userData"), "mcp"),
    version: app.getVersion(),
    account,
    onState: (url) => announceMcp(url),
    host: {
      backups,
      source: "MCP",
      runCommand: (command, cwd, timeoutMs) => runner.run(targetWindow(), { command, cwd, timeoutMs, who: mcp.clientName() }),
      activity: (entry) => { try { showActivity(targetWindow(), entry, mcp.clientName()); } catch {} },
      getContext: () => ask({ type: "context" }),
      notify: (event) => ask({ type: "event", event }),
      confirmCommand,
      trash: (p) => shell.trashItem(p),
      log: (entry) => {
        activity.unshift({ ...entry, target: String(entry.target).slice(0, 120), time: Date.now() });
        activity.length = Math.min(activity.length, 30);
        broadcast("mcp:activity", activity);
      }
    }
  });

  ipcMain.handle("mcp:status", () => ({ ...mcp.status(), activity }));
  ipcMain.handle("mcp:update", async (_, patch) => {
    const status = await mcp.update(patch && typeof patch === "object" ? patch : {});
    broadcast("mcp:changed", status);
    return status;
  });

  app.on("will-quit", () => { void mcp.stop(); });
  return mcp;
}

module.exports = { setupMcp };
