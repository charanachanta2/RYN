// The app was called "LocalGPT IDE" before it became RYN. On the first start,
// copy the old profile (settings, themes, photos, MCP token, Claude key, backups).
const fs = require("fs");
const path = require("path");

const OLD_NAME = "localgpt-ide";
// "Local State" holds the key that protects the saved API key on Windows
const ITEMS = ["Local State", "Local Storage", "IndexedDB", "mcp", "claude", "backups"];

function migrateProfile(app) {
  const target = app.getPath("userData");
  const source = path.join(app.getPath("appData"), OLD_NAME);
  const marker = path.join(target, ".migrated");
  if (source === target || fs.existsSync(marker) || !fs.existsSync(source)) return;
  // A profile that RYN has already used is never overwritten
  if (fs.existsSync(path.join(target, "Local Storage")) || fs.existsSync(path.join(target, "mcp"))) return;
  fs.mkdirSync(target, { recursive: true });
  for (const item of ITEMS) {
    const from = path.join(source, item);
    if (!fs.existsSync(from)) continue;
    try { fs.cpSync(from, path.join(target, item), { recursive: true, filter: (p) => path.basename(p) !== "LOCK" }); }
    catch (e) { console.error(`[migrate] could not copy ${item}:`, e.message); }
  }
  fs.writeFileSync(marker, new Date().toISOString());
}

module.exports = { migrateProfile };
