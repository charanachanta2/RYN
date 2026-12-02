// Keeps the previous version of everything an AI changes, so it can be restored.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const fsp = fs.promises;
const MAX_FILE = 20 * 1024 * 1024;
const KEEP = 300;

function createBackups(dir, onChange = () => {}) {
  const blobs = path.join(dir, "blobs");
  const indexFile = path.join(dir, "index.json");
  let entries = [];
  try { entries = JSON.parse(fs.readFileSync(indexFile, "utf8")); } catch {}

  // Store a file's bytes; returns its id, or null if the file does not exist
  async function keep(file) {
    let stat;
    try { stat = await fsp.stat(file); } catch (e) { if (e.code === "ENOENT") return null; throw e; }
    if (!stat.isFile()) return null;
    if (stat.size > MAX_FILE) throw new Error(`Too large to back up, so it was left unchanged: ${file}`);
    return keepBuffer(await fsp.readFile(file));
  }
  async function keepBuffer(buffer) {
    const id = crypto.createHash("sha256").update(buffer).digest("hex");
    await fsp.mkdir(blobs, { recursive: true });
    await fsp.writeFile(path.join(blobs, id), buffer);
    return id;
  }
  async function hashOf(file) {
    try { return crypto.createHash("sha256").update(await fsp.readFile(file)).digest("hex"); } catch { return null; }
  }

  function save() {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(indexFile + ".tmp", JSON.stringify(entries));
    fs.renameSync(indexFile + ".tmp", indexFile);
    onChange();
  }

  function prune() {
    if (entries.length <= KEEP) return;
    entries.length = KEEP;
    const used = new Set(entries.flatMap((e) => (e.items || []).flatMap((i) => [i.before, i.after])));
    for (const name of fs.existsSync(blobs) ? fs.readdirSync(blobs) : []) if (!used.has(name)) fs.rmSync(path.join(blobs, name), { force: true });
  }

  /** entry: { source, group, label, items: [{path, before, after}], rename?: {from,to}, dirs?: [] } */
  function add(entry) {
    const saved = { id: crypto.randomUUID(), time: Date.now(), restored: false, ...entry };
    entries.unshift(saved);
    prune();
    save();
    return saved;
  }

  async function put(file, id) {
    if (id === null) return fsp.rm(file, { force: true });
    await fsp.mkdir(path.dirname(file), { recursive: true });
    await fsp.writeFile(file, await fsp.readFile(path.join(blobs, id)));
  }

  const pathsOf = (e) => [...(e.items || []).map((i) => i.path), ...(e.rename ? [e.rename.from, e.rename.to] : [])];
  const select = ({ id, group }) => entries.filter((e) => !e.restored && (id ? e.id === id : e.group === group));

  // Newest first, so several edits to one file unwind in order
  async function restore(target) {
    const chosen = select(target);
    if (!chosen.length) throw new Error("Nothing to restore.");
    const events = [];
    const safety = [];
    for (const entry of chosen) {
      if (entry.rename) {
        const { from, to } = entry.rename;
        if (!fs.existsSync(to)) throw new Error(`Cannot undo the move, ${to} is gone.`);
        if (fs.existsSync(from)) throw new Error(`Cannot undo the move, ${from} exists again.`);
        await fsp.mkdir(path.dirname(from), { recursive: true });
        await fsp.rename(to, from);
        events.push({ kind: "removed", path: to });
      }
      for (const folder of entry.dirs || []) await fsp.mkdir(folder, { recursive: true });
      for (const item of entry.items || []) {
        const current = await hashOf(item.path);
        // Changed again since then: keep that version too, so restoring never loses work
        if (current !== item.after && current !== item.before) safety.push({ path: item.path, before: await keep(item.path), after: item.before });
        await put(item.path, item.before);
        if (item.before === null) events.push({ kind: "removed", path: item.path });
        else {
          const buffer = await fsp.readFile(item.path);
          events.push(buffer.subarray(0, 8000).includes(0) || buffer.length > 2e6 ? { kind: "tree" } : { kind: "changed", path: item.path, content: buffer.toString("utf8"), quiet: true });
        }
      }
      entry.restored = true;
    }
    if (safety.length) add({ source: "Restore", group: crypto.randomUUID(), label: `Versions replaced by a restore (${safety.length})`, items: safety });
    else save();
    events.push({ kind: "tree" });
    return events;
  }

  const list = () => entries.slice(0, 60).map((e) => ({ id: e.id, group: e.group, time: e.time, label: e.label, source: e.source, restored: e.restored }));

  return { keep, keepBuffer, hashOf, add, restore, list, paths: (target) => select(target).flatMap(pathsOf) };
}

module.exports = { createBackups };
