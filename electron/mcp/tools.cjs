// The tools Claude / ChatGPT / other MCP clients can call.
const cp = require("child_process");
const fs = require("fs");
const path = require("path");
const { z } = require("zod");
const crypto = require("crypto");
const { checkpoint } = require("./checkpoint.cjs");
const { resolveInWorkspace, blockedReason, isInside, samePath } = require("./workspace.cjs");

const fsp = fs.promises;
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "release", "__pycache__", ".venv", "venv"]);
const MAX_FILE = 2 * 1024 * 1024;
const MAX_OUTPUT = 60000;

async function readText(abs, rel) {
  const stat = await fsp.stat(abs);
  if (!stat.isFile()) throw new Error(`Not a file: ${rel}`);
  if (stat.size > MAX_FILE) throw new Error(`File is larger than 2 MB: ${rel}`);
  const buffer = await fsp.readFile(abs);
  if (buffer.subarray(0, 8000).includes(0)) throw new Error(`Binary file, cannot read as text: ${rel}`);
  return buffer.toString("utf8");
}

async function walk(root, start, maxDepth, limit, visit) {
  let count = 0;
  async function step(dir, depth) {
    const entries = await fsp.readdir(dir, { withFileTypes: true }).catch(() => []);
    entries.sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (count >= limit) return;
      if (entry.isSymbolicLink() || blockedReason(entry.name)) continue;
      if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue;
      const abs = path.join(dir, entry.name);
      const used = await visit(abs, path.relative(root, abs).replace(/\\/g, "/"), entry.isDirectory());
      count += used;
      if (entry.isDirectory() && depth < maxDepth) await step(abs, depth + 1);
    }
  }
  await step(start, 1);
  return count >= limit;
}

function runShell(command, cwd, timeoutMs) {
  return new Promise((resolve) => {
    const win = process.platform === "win32";
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    const child = cp.spawn(win ? "powershell.exe" : "/bin/sh", win ? ["-NoProfile", "-NonInteractive", "-Command", command] : ["-c", command], { cwd, env, windowsHide: true, detached: !win, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    let timedOut = false;
    const collect = (d) => { output = (output + d.toString()).slice(-MAX_OUTPUT); };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        if (win) cp.execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
        else process.kill(-child.pid, "SIGKILL");
      } catch {}
    }, timeoutMs);
    child.on("error", (e) => { clearTimeout(timer); resolve(`Could not start: ${e.message}`); });
    child.on("close", (code) => { clearTimeout(timer); resolve(`${timedOut ? "Timed out and was stopped." : `Exit code ${code}`}\n${output}`); });
  });
}

/**
 * host: { getSettings(), getContext(), notify(event), confirmCommand(command, cwd), trash(path), log(entry), backups, source, group? }
 * settings: { access: "read"|"write", commands: boolean, read?: boolean, remove?: boolean }
 */
function registerTools(server, host) {
  const context = () => host.getContext();
  const record = (label, change) => host.backups.add({ source: host.source, group: host.group || crypto.randomUUID(), label, ...change });
  // Every file below a folder, for backing it up before it is deleted
  async function filesBelow(dir) {
    const files = [], dirs = [dir];
    for (let i = 0; i < dirs.length; i++) {
      for (const entry of await fsp.readdir(dirs[i], { withFileTypes: true })) {
        const full = path.join(dirs[i], entry.name);
        if (entry.isDirectory()) dirs.push(full); else if (entry.isFile()) files.push(full);
        if (files.length + dirs.length > 3000) throw new Error("That folder is too large to back up. Delete smaller parts, or let the user delete it.");
      }
    }
    return { files, dirs };
  }
  const locate = async (input) => {
    if (host.getSettings().read === false) throw new Error("Read access has not been granted for this folder.");
    const ctx = await context();
    return { ctx, ...resolveInWorkspace(ctx.roots, input) };
  };
  const openBuffer = (ctx, abs) => ctx.openFiles.find((f) => samePath(f.path, abs));
  const requireWrite = () => {
    if (host.getSettings().access !== "write") throw new Error("Write access is turned off. The user can enable it in the IDE's MCP panel.");
  };
  const refuseIfUnsaved = (ctx, abs, isDir) => {
    const dirty = ctx.openFiles.find((f) => f.dirty && (samePath(f.path, abs) || (isDir && isInside(abs, path.resolve(f.path)))));
    if (dirty) throw new Error(`${dirty.path} has unsaved changes in the editor. Ask the user to save it (Ctrl+S) or revert it, then try again.`);
  };

  function tool(name, description, inputSchema, annotations, handler) {
    server.registerTool(name, { description, inputSchema, annotations }, async (args) => {
      const target = args.path || args.from || args.command || args.query || "";
      const activity = crypto.randomUUID();
      host.activity?.({ id: activity, phase: "start", tool: name, target: String(target) });
      try {
        const text = await handler(args);
        host.activity?.({ id: activity, phase: "end", tool: name, target: String(target), ok: true });
        host.log({ tool: name, target, ok: true });
        return { content: [{ type: "text", text }] };
      } catch (e) {
        host.activity?.({ id: activity, phase: "end", tool: name, target: String(target), ok: false });
        host.log({ tool: name, target, ok: false, error: e.message });
        return { content: [{ type: "text", text: e.message }], isError: true };
      }
    });
  }
  const readOnly = { readOnlyHint: true, openWorldHint: false };
  const writes = { readOnlyHint: false, destructiveHint: true, openWorldHint: false };

  tool("get_workspace", "Show what the user has open in RYN: workspace folders, the active file, the current selection, unsaved files and permissions. Call this first.", {}, readOnly, async () => {
    const ctx = await context();
    const settings = host.getSettings();
    return JSON.stringify({
      workspaceFolders: ctx.roots,
      activeFile: ctx.activeFile || null,
      selection: ctx.selection || null,
      openFiles: ctx.openFiles.map((f) => ({ path: f.path, unsaved: f.dirty })),
      permissions: { write: settings.access === "write", runCommands: settings.commands }
    }, null, 2);
  });

  tool("list_files", "List files and folders. Paths are relative to the first workspace folder. Skips node_modules, .git, dist and virtual environments.",
    { path: z.string().optional(), depth: z.number().int().min(1).max(8).optional() }, readOnly, async (a) => {
      const at = await locate(a.path);
      const lines = [];
      const cut = await walk(at.abs, at.abs, a.depth || 3, 1000, (_, rel, isDir) => { lines.push(isDir ? rel + "/" : rel); return 1; });
      return (lines.join("\n") || "(empty)") + (cut ? "\n... list truncated, pass a sub folder in 'path'" : "");
    });

  tool("read_file", "Read a text file. If the user has unsaved edits in the editor, those are returned. Optionally limit to a line range (1-based, inclusive).",
    { path: z.string(), start_line: z.number().int().min(1).optional(), end_line: z.number().int().min(1).optional() }, readOnly, async (a) => {
      const at = await locate(a.path);
      const buffer = openBuffer(at.ctx, at.abs);
      const unsaved = buffer && buffer.dirty;
      let text = unsaved ? buffer.content : await readText(at.abs, at.rel);
      if (a.start_line || a.end_line) text = text.split("\n").slice((a.start_line || 1) - 1, a.end_line).join("\n");
      if (text.length > 200000) throw new Error("Too much text for one call. Use start_line and end_line.");
      return (unsaved ? "[Note: this is the editor content with unsaved changes]\n" : "") + text;
    });

  tool("search_files", "Case-insensitive plain-text search across the workspace. Returns path:line: text.",
    { query: z.string().min(1), path: z.string().optional(), max_results: z.number().int().min(1).max(500).optional() }, readOnly, async (a) => {
      const at = await locate(a.path);
      const needle = a.query.toLowerCase();
      const limit = a.max_results || 100;
      const hits = [];
      await walk(at.root, at.abs, 12, limit, async (abs, rel, isDir) => {
        if (isDir) return 0;
        let text;
        try { text = await readText(abs, rel); } catch { return 0; }
        const before = hits.length;
        const lines = text.split(/\r?\n/);
        for (let i = 0; i < lines.length && hits.length < limit; i++) {
          if (lines[i].toLowerCase().includes(needle)) hits.push(`${rel}:${i + 1}: ${lines[i].trim().slice(0, 200)}`);
        }
        return hits.length - before;
      });
      return hits.join("\n") || "No matches.";
    });

  tool("write_file", "Create a file or replace its whole content. It is saved to disk and shown in the editor. For small changes prefer edit_file.",
    { path: z.string(), content: z.string() }, writes, async (a) => {
      requireWrite();
      const at = await locate(a.path);
      refuseIfUnsaved(at.ctx, at.abs);
      const existed = fs.existsSync(at.abs);
      const previousText = existed ? await readText(at.abs, at.rel).catch(() => "") : "";
      const before = await host.backups.keep(at.abs);
      await fsp.mkdir(path.dirname(at.abs), { recursive: true });
      await fsp.writeFile(at.abs, a.content, "utf8");
      record(`${existed ? "Edited" : "Created"} ${at.rel}`, { items: [{ path: at.abs, before, after: await host.backups.hashOf(at.abs) }] });
      await host.notify({ kind: "changed", path: at.abs, content: a.content, previous: previousText });
      return `${existed ? "Updated" : "Created"} ${at.rel} (${a.content.split("\n").length} lines).`;
    });

  tool("edit_file", "Replace an exact piece of text in a file. old_text must match exactly once unless replace_all is true.",
    { path: z.string(), old_text: z.string().min(1), new_text: z.string(), replace_all: z.boolean().optional() }, writes, async (a) => {
      requireWrite();
      const at = await locate(a.path);
      refuseIfUnsaved(at.ctx, at.abs);
      const text = await readText(at.abs, at.rel);
      // Clients usually send LF; match Windows files that use CRLF
      const eol = (s) => (text.includes("\r\n") ? s.replace(/\r?\n/g, "\r\n") : s);
      const oldText = eol(a.old_text);
      const parts = text.split(oldText);
      if (parts.length === 1) throw new Error(`old_text was not found in ${at.rel}. Read the file again and copy the text exactly.`);
      if (parts.length > 2 && !a.replace_all) throw new Error(`old_text matches ${parts.length - 1} places in ${at.rel}. Include more surrounding lines or set replace_all.`);
      const next = parts.join(eol(a.new_text));
      const before = await host.backups.keep(at.abs);
      await fsp.writeFile(at.abs, next, "utf8");
      record(`Edited ${at.rel}`, { items: [{ path: at.abs, before, after: await host.backups.hashOf(at.abs) }] });
      await host.notify({ kind: "changed", path: at.abs, content: next, previous: text });
      return `Edited ${at.rel} (${parts.length - 1} replacement${parts.length > 2 ? "s" : ""}).`;
    });

  tool("create_folder", "Create a folder (and any missing parents).", { path: z.string() }, { ...writes, destructiveHint: false }, async (a) => {
    requireWrite();
    const at = await locate(a.path);
    await fsp.mkdir(at.abs, { recursive: true });
    await host.notify({ kind: "tree" });
    return `Folder ready: ${at.rel}`;
  });

  tool("rename_path", "Rename or move a file or folder inside the workspace. Fails if the destination exists.", { from: z.string(), to: z.string() }, writes, async (a) => {
    requireWrite();
    const from = await locate(a.from);
    const to = resolveInWorkspace(from.ctx.roots, a.to);
    if (from.ctx.roots.some((r) => samePath(r, from.abs))) throw new Error("A workspace folder itself cannot be renamed.");
    const isDir = (await fsp.stat(from.abs)).isDirectory();
    refuseIfUnsaved(from.ctx, from.abs, isDir);
    if (fs.existsSync(to.abs)) throw new Error(`Destination already exists: ${to.rel}`);
    await fsp.mkdir(path.dirname(to.abs), { recursive: true });
    await fsp.rename(from.abs, to.abs);
    record(`Moved ${from.rel} to ${to.rel}`, { rename: { from: from.abs, to: to.abs } });
    await host.notify({ kind: "removed", path: from.abs });
    return `Moved ${from.rel} to ${to.rel}.`;
  });

  tool("delete_path", "Move a file or folder to the Recycle Bin / Trash.", { path: z.string() }, writes, async (a) => {
    requireWrite();
    if (host.getSettings().remove === false) throw new Error("Delete access has not been granted for this folder.");
    const at = await locate(a.path);
    if (at.ctx.roots.some((r) => samePath(r, at.abs))) throw new Error("A workspace folder itself cannot be deleted.");
    const isDir = (await fsp.stat(at.abs)).isDirectory();
    refuseIfUnsaved(at.ctx, at.abs, isDir);
    const below = isDir ? await filesBelow(at.abs) : { files: [at.abs], dirs: [] };
    const items = [];
    let bytes = 0;
    for (const file of below.files) {
      bytes += (await fsp.stat(file)).size;
      if (bytes > 200 * 1024 * 1024) throw new Error("That is too much data to back up. Let the user delete it.");
      items.push({ path: file, before: await host.backups.keep(file), after: null });
    }
    await host.trash(at.abs);
    record(`Deleted ${at.rel}`, { items, dirs: below.dirs });
    await host.notify({ kind: "removed", path: at.abs });
    return `Moved ${at.rel} to the trash.`;
  });

  tool("open_file", "Show a file in the user's editor, optionally scrolled to a line.", { path: z.string(), line: z.number().int().min(1).optional() }, { ...readOnly }, async (a) => {
    const at = await locate(a.path);
    const buffer = openBuffer(at.ctx, at.abs);
    const content = buffer && buffer.dirty ? buffer.content : await readText(at.abs, at.rel);
    await host.notify({ kind: "open", path: at.abs, content, line: a.line });
    return `Opened ${at.rel}.`;
  });

  tool("run_command", "Run a single-line shell command (PowerShell on Windows) in the workspace, shown live in the IDE's AI Terminal, and return its output. The user may be asked to approve it. Files it changes are backed up where possible. Not for long-running servers.",
    { command: z.string().min(1).max(1000), cwd: z.string().optional(), timeout_seconds: z.number().int().min(1).max(300).optional() }, { ...writes, openWorldHint: true }, async (a) => {
      if (!host.getSettings().commands) throw new Error("Running commands is turned off. The user can enable it in the IDE's MCP panel.");
      // Line breaks / control characters could hide part of a command in the approval box
      if (/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/.test(a.command)) throw new Error("Send one line with no control characters.");
      const at = await locate(a.cwd);
      if (!(await host.confirmCommand(a.command, at.abs))) throw new Error("The user did not approve this command.");
      const finish = await checkpoint(at.root, host.backups);
      const timeout = (a.timeout_seconds || 60) * 1000;
      const result = await (host.runCommand ? host.runCommand(a.command, at.abs, timeout) : runShell(a.command, at.abs, timeout));
      const changes = await finish();
      if (changes.items.length) record(`Command: ${a.command.slice(0, 60)} (${changes.items.length} file${changes.items.length > 1 ? "s" : ""})`, { items: changes.items });
      for (const item of changes.items.slice(0, 30)) {
        if (item.after === null) { await host.notify({ kind: "removed", path: item.path }); continue; }
        const text = await readText(item.path, item.path).catch(() => null);
        if (text !== null) await host.notify({ kind: "changed", path: item.path, content: text, quiet: true });
      }
      await host.notify({ kind: "tree" });
      return result + (changes.partial ? "\n[Note: the folder is large, so not every change from this command can be restored.]" : "");
    });
}

module.exports = { registerTools };
