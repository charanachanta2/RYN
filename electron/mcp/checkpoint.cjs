// Commands can change any file, so remember the folder before and compare after.
const fs = require("fs");
const path = require("path");

const fsp = fs.promises;
const SKIP = new Set(["node_modules", ".git", "dist", "release", "__pycache__", ".venv", "venv", ".pytest_cache"]);
const MAX_FILE = 2 * 1024 * 1024;
const MAX_TOTAL = 80 * 1024 * 1024;
const MAX_COUNT = 5000;

async function scan(root, readContents) {
  const files = new Map();
  let total = 0;
  let complete = true;
  async function step(dir) {
    for (const entry of await fsp.readdir(dir, { withFileTypes: true }).catch(() => [])) {
      if (entry.isSymbolicLink() || SKIP.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { await step(full); continue; }
      if (files.size >= MAX_COUNT) { complete = false; return; }
      const stat = await fsp.stat(full).catch(() => null);
      if (!stat) continue;
      const info = { stamp: `${stat.size}:${stat.mtimeMs}`, data: null };
      if (readContents) {
        if (stat.size <= MAX_FILE && total + stat.size <= MAX_TOTAL) { info.data = await fsp.readFile(full).catch(() => null); total += stat.size; }
        if (!info.data) complete = false;
      }
      files.set(full, info);
    }
  }
  await step(root);
  return { files, complete };
}

async function checkpoint(root, backups) {
  const before = await scan(root, true);
  return async function finish() {
    const after = await scan(root, false);
    const items = [];
    let missed = 0;
    for (const [file, old] of before.files) {
      const now = after.files.get(file);
      if (now && now.stamp === old.stamp) continue;
      if (!old.data) { missed++; continue; }
      const previous = await backups.keepBuffer(old.data);
      const current = now ? await backups.hashOf(file) : null;
      if (previous !== current) items.push({ path: file, before: previous, after: current });
    }
    // With a partial scan we cannot tell whether an unlisted file is really new
    if (before.complete || before.files.size < MAX_COUNT) {
      for (const file of after.files.keys()) if (!before.files.has(file)) items.push({ path: file, before: null, after: await backups.hashOf(file) });
    }
    return { items, partial: !before.complete || missed > 0 };
  };
}

module.exports = { checkpoint };
