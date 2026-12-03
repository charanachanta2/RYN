const { app, BrowserWindow, ipcMain, dialog, Menu, shell, safeStorage, net } = require("electron");
const os = require("os");
const cp = require("child_process");
const path = require("path");
const fs = require("fs");
const fsp = fs.promises;
const { setupMcp } = require("./mcp/index.cjs");
const { migrateProfile } = require("./migrate.cjs");

// Must run before Electron starts using the profile folder
migrateProfile(app);

const isDev = process.argv.includes("--dev");
const terminals = new Map();
const recentFiles = [];
let autoSave = false;

function rememberRecent(filePath) {
  const normalized = path.resolve(filePath);
  const next = [normalized, ...recentFiles.filter(p => p !== normalized)].slice(0, 10);
  recentFiles.splice(0, recentFiles.length, ...next);
  rebuildMenu();
}

async function readTree(root, rel = "", depth = 0) {
  const dir = path.join(root, rel);
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  entries.sort((a, b) => {
    if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  const result = [];
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "dist") continue;
    const childRel = path.join(rel, entry.name);
    if (entry.isDirectory()) {
      result.push({ name: entry.name, type: "folder", rel: childRel.replace(/\\/g, "/"), children: depth < 5 ? await readTree(root, childRel, depth + 1) : [] });
    } else {
      result.push({ name: entry.name, type: "file", rel: childRel.replace(/\\/g, "/") });
    }
  }
  return result;
}

function sendCommand(command, payload) {
  const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
  if (win && !win.isDestroyed()) win.webContents.send("menu:command", command, payload);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1500,
    height: 950,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: "#0b0f14",
    title: "RYN",
    icon: path.join(__dirname, "../build/icon.png"),
    webPreferences: { contextIsolation: true, nodeIntegration: false, preload: path.join(__dirname, "preload.cjs") }
  });

  if (isDev) {
    win.loadURL("http://127.0.0.1:5173");
  } else {
    const indexPath = path.join(__dirname, "../dist/index.html");
    win.loadFile(indexPath).catch((err) => {
      win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(
        `<html><body style="margin:0;background:#0b0f14;color:#d7dde5;font-family:Segoe UI,Arial;padding:40px">
        <h2>RYN could not load</h2>
        <p>The production build was not found.</p>
        <p>Run <code>npm run build</code> first, then run <code>npm start</code>.</p>
        <pre>${String(err).replace(/</g,"&lt;")}</pre></body></html>`
      ));
    });
  }
  // Links never navigate/open inside the IDE window; http(s) goes to the default browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (/^https?:\/\//i.test(url) && !url.startsWith("http://127.0.0.1:5173")) { e.preventDefault(); shell.openExternal(url); }
  });
  installShortcuts(win);
  return win;
}

async function openFileDialog() {
  const r = await dialog.showOpenDialog({ properties: ["openFile"] });
  if (r.canceled || !r.filePaths[0]) return;
  try {
    const filePath = r.filePaths[0];
    const content = await fsp.readFile(filePath, "utf8");
    rememberRecent(filePath);
    sendCommand("open-file", { path: filePath, content });
  } catch (e) { dialog.showErrorBox("Open File", `Could not read the file.\n\n${e.message}`); }
}

async function openFolderDialog() {
  const r = await dialog.showOpenDialog({ properties: ["openDirectory"] });
  if (r.canceled || !r.filePaths[0]) return;
  try {
    const root = r.filePaths[0];
    const tree = await readTree(root);
    sendCommand("open-folder", { path: root, name: path.basename(root), tree });
  } catch (e) { dialog.showErrorBox("Open Folder", `Could not open the folder.\n\n${e.message}`); }
}

async function newFileDialog() {
  const r = await dialog.showSaveDialog({ title: "Create New File", defaultPath: path.join(app.getPath("documents"), "untitled.txt"), properties: ["createDirectory"] });
  if (!r.canceled && r.filePath) sendCommand("new-file", { path: r.filePath });
}

// VS Code style shortcuts, handled before the page/menu see them:
//   Ctrl+K Ctrl+O  Open Folder      Ctrl+K F  Close Folder
//   Ctrl+W         Close Editor
function installShortcuts(win) {
  let chordUntil = 0;
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    const key = (input.key || "").toLowerCase();
    if (["control", "shift", "alt", "meta"].includes(key)) return;
    const ctrl = input.control || input.meta;

    if (Date.now() < chordUntil) {
      chordUntil = 0;
      if (key === "o") { event.preventDefault(); openFolderDialog(); return; }
      if (key === "f") { event.preventDefault(); sendCommand("close-folder"); return; }
      if (key === "n") { event.preventDefault(); newFileDialog(); return; }
      return; // other keys (e.g. Z for Zen Mode) fall through to the page
    }
    if (ctrl && !input.shift && !input.alt && key === "k") { chordUntil = Date.now() + 1500; return; }
    if (ctrl && !input.shift && !input.alt && key === "w") { event.preventDefault(); sendCommand("close-editor"); }
  });
}

function rebuildMenu() {
  const recentSubmenu = recentFiles.length
    ? recentFiles.map(filePath => ({
        label: path.basename(filePath),
        sublabel: filePath,
        click: async () => {
          try {
            const content = await fsp.readFile(filePath, "utf8");
            rememberRecent(filePath);
            sendCommand("open-file", { path: filePath, content });
          } catch (e) {
            dialog.showErrorBox("Open Recent", `Could not open:\n${filePath}\n\n${e.message}`);
          }
        }
      }))
    : [{ label: "No Recent Files", enabled: false }];

  const template = [
    {
      label: "File",
      submenu: [
        { label: "New Text File", accelerator: "CmdOrCtrl+N", click: () => sendCommand("new-text-file") },
        { label: "New File...", accelerator: "Ctrl+Alt+N", click: () => newFileDialog() },
        { label: "New Window", accelerator: "CmdOrCtrl+Shift+N", click: () => createWindow() },
        { label: "New Window with Profile", click: () => createWindow() },
        { type: "separator" },
        { label: "Open File...", accelerator: "CmdOrCtrl+O", click: () => openFileDialog() },
        { label: "Open Folder...  (Ctrl+K Ctrl+O)", click: () => openFolderDialog() },
        { label: "Open Workspace from File...", click: async () => {
          const r = await dialog.showOpenDialog({ properties: ["openFile"], filters: [{ name: "Workspace", extensions: ["code-workspace"] }] });
          if (r.canceled || !r.filePaths[0]) return;
          try {
            const workspaceFile = r.filePaths[0];
            const json = JSON.parse(await fsp.readFile(workspaceFile, "utf8"));
            sendCommand("open-workspace", { path: workspaceFile, name: path.basename(workspaceFile, ".code-workspace"), data: json });
          } catch (e) { dialog.showErrorBox("Open Workspace", `Invalid workspace file.\n\n${e.message}`); }
        }},
        { label: "Open Recent", submenu: recentSubmenu },
        { type: "separator" },
        { label: "Add Folder to Workspace...", click: async () => {
          const r = await dialog.showOpenDialog({ properties: ["openDirectory"] });
          if (!r.canceled && r.filePaths[0]) {
            const root = r.filePaths[0];
            sendCommand("add-folder", { path: root, name: path.basename(root), tree: await readTree(root) });
          }
        }},
        { label: "Save Workspace As...", click: () => sendCommand("save-workspace-as") },
        { label: "Duplicate Workspace", click: () => sendCommand("duplicate-workspace") },
        { type: "separator" },
        { label: "Save", accelerator: "CmdOrCtrl+S", click: () => sendCommand("save") },
        { label: "Save As...", accelerator: "CmdOrCtrl+Shift+S", click: () => sendCommand("save-as") },
        { label: "Save All", accelerator: "CmdOrCtrl+Alt+S", click: () => sendCommand("save-all") },
        { type: "separator" },
        { label: "Share", submenu: [
          { label: "Copy File Path", click: () => sendCommand("copy-file-path") },
          { label: "Copy Workspace Path", click: () => sendCommand("copy-workspace-path") }
        ]},
        { type: "separator" },
        { label: "Auto Save", type: "checkbox", checked: autoSave, click: (item) => { autoSave = item.checked; sendCommand("auto-save", { enabled: autoSave }); } },
        { label: "Preferences", submenu: [
          { label: "Open Settings", click: () => sendCommand("settings") },
          { label: "Keyboard Shortcuts", click: () => sendCommand("keyboard-shortcuts") }
        ]},
        { type: "separator" },
        { label: "Revert File", click: () => sendCommand("revert") },
        { label: "Close Editor", accelerator: "CmdOrCtrl+F4", click: () => sendCommand("close-editor") },
        { label: "Close Folder", click: () => sendCommand("close-folder") },
        { label: "Close Window", accelerator: "Alt+F4", role: "close" },
        { type: "separator" },
        { label: "Exit", role: "quit" }
      ]
    },
    { label: "Edit", submenu: [{ role: "undo" }, { role: "redo" }, { type: "separator" }, { label: "Format Document", accelerator: "CmdOrCtrl+Shift+I", click: () => sendCommand("format-document") }, { label: "Format Selection", click: () => sendCommand("format-selection") }, { type: "separator" }, { role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "selectAll" }] },
    { label: "View", submenu: [{ role: "reload" }, { role: "toggleDevTools" }, { type: "separator" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }] },
    { label: "Terminal", submenu: [{ label: "New Terminal", click: () => sendCommand("new-terminal") }] },
    { label: "Help", submenu: [{ label: "About RYN", click: () => dialog.showMessageBox({ type: "info", title: "RYN", message: "RYN", detail: "Think. Build. Create." }) }] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.handle("file:read", async (_, filePath) => fsp.readFile(filePath, "utf8"));
function fsFail(e) {
  console.error("[fs]", e && e.code, e && e.message);
  // mkdir reports EEXIST when a path segment is a file; make that explicit
  if (e && e.syscall === "mkdir" && e.code === "EEXIST") e.code = "ENOTDIR";
  return { ok: false, code: (e && e.code) || "ERR", message: (e && e.message) || String(e) };
}
ipcMain.handle("fs:create-file", async (_, filePath) => {
  try {
    if (typeof filePath !== "string" || !filePath.trim()) return { ok: false, code: "EINVAL", message: "Empty path" };
    const target = path.resolve(filePath);
    await fsp.mkdir(path.dirname(target), { recursive: true });
    await fsp.writeFile(target, "", { flag: "wx" });
    return { ok: true, path: target };
  } catch (e) { return fsFail(e); }
});
ipcMain.handle("fs:create-folder", async (_, dirPath) => {
  try {
    if (typeof dirPath !== "string" || !dirPath.trim()) return { ok: false, code: "EINVAL", message: "Empty path" };
    const target = path.resolve(dirPath);
    if (fs.existsSync(target)) return { ok: false, code: "EEXIST", message: "Already exists" };
    await fsp.mkdir(target, { recursive: true });
    return { ok: true, path: target };
  } catch (e) { return fsFail(e); }
});
// Ask where to create something when no folder is open
ipcMain.handle("dialog:new-path", async (_, kind, suggested) => {
  const r = await dialog.showSaveDialog({
    title: kind === "folder" ? "Create New Folder" : "Create New File",
    defaultPath: path.join(app.getPath("documents"), suggested || (kind === "folder" ? "new-folder" : "untitled.txt")),
    buttonLabel: "Create",
    properties: ["createDirectory"]
  });
  return r.canceled || !r.filePath ? null : r.filePath;
});
const keyFile = () => path.join(app.getPath("userData"), "apikey.bin");
ipcMain.handle("secret:get", async () => {
  try {
    if (!fs.existsSync(keyFile()) || !safeStorage.isEncryptionAvailable()) return "";
    return safeStorage.decryptString(fs.readFileSync(keyFile()));
  } catch { return ""; }
});
ipcMain.handle("secret:set", async (_, value) => {
  try {
    if (!value) { if (fs.existsSync(keyFile())) fs.unlinkSync(keyFile()); return true; }
    if (!safeStorage.isEncryptionAvailable()) return false;
    fs.writeFileSync(keyFile(), safeStorage.encryptString(String(value)));
    return true;
  } catch { return false; }
});
ipcMain.handle("shell:open-external", async (_, url) => {
  try {
    const u = new URL(String(url));
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    await shell.openExternal(u.href);
    return true;
  } catch { return false; }
});
ipcMain.handle("shell:reveal", async (_, p) => { try { if (p && fs.existsSync(p)) shell.showItemInFolder(p); return true; } catch { return false; } });

// ---------- Environment detection (what is installed on this laptop) ----------
const TOOLS = [
  { id: "node",   name: "Node.js",       cmds: ["node"],                     args: ["--version"] },
  { id: "npm",    name: "npm",           cmds: ["npm"],                      args: ["--version"] },
  { id: "python", name: "Python",        cmds: ["python", "python3", "py"],  args: ["--version"] },
  { id: "pip",    name: "pip",           cmds: ["pip", "pip3"],              args: ["--version"] },
  { id: "git",    name: "Git",           cmds: ["git"],                      args: ["--version"] },
  { id: "java",   name: "Java",          cmds: ["java"],                     args: ["-version"] },
  { id: "go",     name: "Go",            cmds: ["go"],                       args: ["version"] },
  { id: "rustc",  name: "Rust (rustc)",  cmds: ["rustc"],                    args: ["--version"] },
  { id: "cargo",  name: "Cargo",         cmds: ["cargo"],                    args: ["--version"] },
  { id: "dotnet", name: ".NET SDK",      cmds: ["dotnet"],                   args: ["--version"] },
  { id: "gcc",    name: "GCC",           cmds: ["gcc"],                      args: ["--version"] },
  { id: "docker", name: "Docker",        cmds: ["docker"],                   args: ["--version"] },
  { id: "pwsh",   name: "PowerShell 7",  cmds: ["pwsh"],                     args: ["--version"] },
  { id: "code",   name: "VS Code",       cmds: ["code"],                     args: ["--version"] }
];

function runVersion(file, args) {
  return new Promise((resolve) => {
    const isScript = process.platform === "win32" && /\.(cmd|bat)$/i.test(file);
    const done = (err, stdout, stderr) => {
      const text = `${stdout || ""}\n${stderr || ""}`.split(/\r?\n/).map(s => s.trim()).filter(Boolean)[0] || "";
      resolve({ ok: !err && !!text, text });
    };
    try {
      if (isScript) cp.exec(`"${file}" ${args.join(" ")}`, { timeout: 7000, windowsHide: true }, done);
      else cp.execFile(file, args, { timeout: 7000, windowsHide: true }, done);
    } catch { resolve({ ok: false, text: "" }); }
  });
}

function locate(cmd) {
  return new Promise((resolve) => {
    const finder = process.platform === "win32" ? "where.exe" : "which";
    const args = process.platform === "win32" ? [cmd] : ["-a", cmd];
    cp.execFile(finder, args, { timeout: 5000, windowsHide: true }, (err, stdout) => {
      if (err) return resolve([]);
      resolve(String(stdout).split(/\r?\n/).map(s => s.trim()).filter(Boolean));
    });
  });
}

async function detectTool(tool, overridePath) {
  const candidates = [];
  if (overridePath && typeof overridePath === "string" && !/["&|<>^%]/.test(overridePath) && fs.existsSync(overridePath)) {
    candidates.push({ file: overridePath, custom: true });
  }
  for (const cmd of tool.cmds) {
    for (const p of await locate(cmd)) candidates.push({ file: p, custom: false });
  }
  const seen = new Set();
  const allPaths = [];
  for (const c of candidates) {
    if (seen.has(c.file.toLowerCase())) continue;
    seen.add(c.file.toLowerCase());
    allPaths.push(c.file);
    const r = await runVersion(c.file, tool.args); // skips broken stubs (e.g. Microsoft Store python alias)
    if (r.ok) return { id: tool.id, name: tool.name, found: true, path: c.file, version: r.text, custom: c.custom, otherPaths: allPaths.filter(x => x !== c.file) };
  }
  return { id: tool.id, name: tool.name, found: false, path: "", version: "", custom: false, otherPaths: allPaths };
}

ipcMain.handle("env:detect", async (_, overrides) => {
  const ov = overrides && typeof overrides === "object" ? overrides : {};
  return Promise.all(TOOLS.map(t => detectTool(t, ov[t.id])));
});

ipcMain.handle("env:info", async () => {
  const pathVar = process.env.PATH || process.env.Path || "";
  return {
    platform: process.platform, arch: process.arch, release: os.release(), hostname: os.hostname(),
    user: os.userInfo().username, home: os.homedir(),
    shell: process.platform === "win32" ? "powershell.exe" : (process.env.SHELL || "/bin/sh"),
    electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node,
    cwd: process.cwd(), userData: app.getPath("userData"), documents: app.getPath("documents"),
    memoryGB: Math.round(os.totalmem() / 1073741824 * 10) / 10, cpus: os.cpus().length,
    pathEntries: pathVar.split(path.delimiter).filter(Boolean)
  };
});

ipcMain.handle("workspace:read-dir", async (_, root) => readTree(root));

ipcMain.handle("file:save", async (_, filePath, content) => {
  await fsp.writeFile(filePath, content, "utf8");
  rememberRecent(filePath);
  return true;
});

ipcMain.handle("file:save-as", async (_, defaultPath, content) => {
  const r = await dialog.showSaveDialog({ title: "Save As", defaultPath, properties: ["createDirectory"] });
  if (r.canceled || !r.filePath) return null;
  await fsp.writeFile(r.filePath, content, "utf8");
  rememberRecent(r.filePath);
  return r.filePath;
});

ipcMain.handle("workspace:save-as", async (_, defaultPath, data) => {
  const r = await dialog.showSaveDialog({ title: "Save Workspace As", defaultPath, filters: [{ name: "Workspace", extensions: ["code-workspace"] }], properties: ["createDirectory"] });
  if (r.canceled || !r.filePath) return null;
  await fsp.writeFile(r.filePath, JSON.stringify(data, null, 2), "utf8");
  return r.filePath;
});

ipcMain.handle("clipboard:write", async (_, text) => { require("electron").clipboard.writeText(text || ""); return true; });

// ---------- Integrated terminal (real pseudo-terminal) ----------
// A real PTY (ConPTY on Windows) is what lets programs draw colors, QR codes
// (Expo), progress bars, spinners and full-screen UIs. If the native module is
// missing we fall back to plain pipes so the terminal still works (text only).
let ptyLib = null;
try { ptyLib = require("@lydell/node-pty"); } catch (e) { console.error("[terminal] node-pty unavailable, using plain pipes:", e && e.message); }

ipcMain.handle("terminal:start", async (event, cwd, cols, rows) => {
  const id = Math.random().toString(36).slice(2);
  const requestedCwd = typeof cwd === "string" ? cwd.trim() : "";
  const terminalCwd = requestedCwd && fs.existsSync(requestedCwd) && fs.statSync(requestedCwd).isDirectory()
    ? path.resolve(requestedCwd)
    : os.homedir();
  const shellPath = process.platform === "win32" ? "powershell.exe" : (process.env.SHELL || "/bin/sh");
  const c = Math.max(20, Math.min(500, Number(cols) || 100));
  const r = Math.max(5, Math.min(200, Number(rows) || 30));
  const env = { ...process.env, TERM: "xterm-256color", COLORTERM: "truecolor", FORCE_COLOR: "1", TERM_PROGRAM: "RYN" };
  delete env.ELECTRON_RUN_AS_NODE;
  const args = process.platform === "win32" ? ["-NoLogo", "-NoExit"] : [];
  const sendData = (data) => { if (!event.sender.isDestroyed()) event.sender.send("terminal:data", id, data); };
  const sendExit = (code) => { if (!event.sender.isDestroyed()) event.sender.send("terminal:exit", id, code ?? 0); terminals.delete(id); };

  if (ptyLib) {
    try {
      const term = ptyLib.spawn(shellPath, args, { name: "xterm-256color", cols: c, rows: r, cwd: terminalCwd, env });
      terminals.set(id, { kind: "pty", term, pid: term.pid });
      term.onData(sendData);
      term.onExit(({ exitCode }) => sendExit(exitCode));
      return id;
    } catch (e) {
      console.error("[terminal] pty spawn failed, falling back to pipes:", e && e.message);
    }
  }
  const child = cp.spawn(shellPath, args, { cwd: terminalCwd, env, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
  terminals.set(id, { kind: "pipe", child, pid: child.pid });
  child.stdout.on("data", d => sendData(d.toString()));
  child.stderr.on("data", d => sendData(d.toString()));
  child.on("exit", sendExit);
  child.stdin.on("error", () => {});
  sendData("[RYN] Real terminal module not available - running in basic text mode (no colors / QR codes).\r\n");
  return id;
});

ipcMain.on("terminal:write", (_, id, data) => {
  const t = terminals.get(id);
  if (!t) return;
  try {
    if (t.kind === "pty") t.term.write(String(data));
    else if (t.child.stdin.writable) t.child.stdin.write(String(data).replace(/\r/g, "\r\n"));
  } catch {}
});

ipcMain.handle("terminal:stop", async (_, id) => {
  const t = terminals.get(id);
  if (!t) return true;
  terminals.delete(id);
  if (process.platform === "win32" && t.pid) {
    try { cp.execFileSync("taskkill", ["/PID", String(t.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" }); } catch {}
  }
  try { if (t.kind === "pty") t.term.kill(); else t.child.kill("SIGTERM"); } catch {}
  return true;
});

ipcMain.on("terminal:resize", (_, id, cols, rows) => {
  const t = terminals.get(id);
  if (!t || t.kind !== "pty") return;
  try { t.term.resize(Math.max(2, Math.floor(cols)), Math.max(1, Math.floor(rows))); } catch {}
});

app.on("before-quit", () => {
  for (const [id, t] of terminals) {
    try { if (t.kind === "pty") t.term.kill(); else t.child.kill(); } catch {}
    terminals.delete(id);
  }
});

app.whenReady().then(async () => {
  const mcp = setupMcp({ app, BrowserWindow, ipcMain, dialog, shell, safeStorage, net });
  createWindow();
  rebuildMenu();
  await mcp.start(); // does nothing unless the user enabled it
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
