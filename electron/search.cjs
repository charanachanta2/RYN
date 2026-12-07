// Folder scanning shared by the Explorer, Quick Open (Ctrl+P) and Search in Files.
const fs = require("fs");
const path = require("path");
const fsp = fs.promises;

// Folders that are huge and never what you are looking for
const SKIP_DIRS = new Set([
  "node_modules", ".git", "dist", "build", "out", ".next", ".nuxt", ".svelte-kit", ".turbo", ".cache", ".parcel-cache",
  "venv", ".venv", "env", "__pycache__", ".pytest_cache", ".mypy_cache", "target", ".gradle", "coverage", ".idea", "release",
]);
const MAX_FILE_BYTES = 1024 * 1024; // files bigger than this are not searched
const BINARY_EXT = /\.(png|jpe?g|gif|webp|avif|ico|bmp|pdf|zip|gz|tgz|7z|rar|exe|dll|so|dylib|bin|woff2?|ttf|otf|eot|mp[34]|wav|webm|mov|wasm|class|jar|pyc|lock|map|asar|node)$/i;

/** The Explorer tree. Folders are read in parallel, so large projects open much faster. */
async function readTree(root, rel = "", depth = 0, maxDepth = 5) {
  const dir = path.join(root, rel);
  let entries;
  try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch (e) { if (depth === 0) throw e; return []; }
  entries = entries.filter((e) => !(e.isDirectory() && SKIP_DIRS.has(e.name)));
  entries.sort((a, b) => {
    if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return Promise.all(entries.map(async (entry) => {
    const childRel = path.join(rel, entry.name);
    const relPosix = childRel.replace(/\\/g, "/");
    if (entry.isDirectory()) {
      return { name: entry.name, type: "folder", rel: relPosix, children: depth < maxDepth ? await readTree(root, childRel, depth + 1, maxDepth) : [] };
    }
    return { name: entry.name, type: "file", rel: relPosix };
  }));
}

/** Every file path under root (relative, forward slashes), up to a cap. */
async function listFiles(root, cap = 30000) {
  const out = [];
  async function walk(rel) {
    if (out.length >= cap) return;
    let entries;
    try { entries = await fsp.readdir(path.join(root, rel), { withFileTypes: true }); } catch { return; }
    const dirs = [];
    for (const e of entries) {
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) dirs.push(path.join(rel, e.name)); }
      else if (out.length < cap) out.push(path.join(rel, e.name).replace(/\\/g, "/"));
    }
    await Promise.all(dirs.map(walk));
  }
  await walk("");
  return out;
}

/**
 * Search text in files. options: { caseSensitive, wholeWord, regex, include }.
 * Returns { results: [{ file, matches: [{ line, col, text }] }], truncated }.
 */
async function searchText(root, query, options = {}, shouldCancel = () => false) {
  const MAX_MATCHES = 1000;
  if (!query) return { results: [], truncated: false };
  let re;
  try {
    let src = options.regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (options.wholeWord) src = `\\b(?:${src})\\b`;
    re = new RegExp(src, options.caseSensitive ? "g" : "gi");
  } catch (e) { return { results: [], truncated: false, error: "Invalid regular expression" }; }

  const globs = String(options.include || "").split(",").map((s) => s.trim()).filter(Boolean).map((g) => {
    const rx = g.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*").replace(/\?/g, ".");
    return new RegExp(g.includes("/") ? "^" + rx + "$" : "(^|/)" + rx + "$", "i");
  });

  const files = (await listFiles(root)).filter((f) => !BINARY_EXT.test(f) && (!globs.length || globs.some((g) => g.test(f))));
  const results = [];
  let total = 0;
  let truncated = false;
  let index = 0;

  async function worker() {
    while (index < files.length && !truncated) {
      if (shouldCancel()) return;
      const rel = files[index++];
      const full = path.join(root, rel);
      let text;
      try {
        const st = await fsp.stat(full);
        if (st.size > MAX_FILE_BYTES) continue;
        const buf = await fsp.readFile(full);
        if (buf.includes(0)) continue; // binary
        text = buf.toString("utf8");
      } catch { continue; }
      const matches = [];
      const lines = text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        re.lastIndex = 0;
        const m = re.exec(lines[i]);
        if (!m) continue;
        matches.push({ line: i + 1, col: m.index + 1, text: lines[i].slice(0, 300) });
        total++;
        if (total >= MAX_MATCHES) { truncated = true; break; }
        if (matches.length >= 100) break;
      }
      if (matches.length) results.push({ file: rel, matches });
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  results.sort((a, b) => a.file.localeCompare(b.file));
  return { results, truncated };
}

module.exports = { readTree, listFiles, searchText, SKIP_DIRS };
