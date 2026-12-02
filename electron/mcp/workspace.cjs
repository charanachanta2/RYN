// Path rules for MCP clients: stay inside the open folder(s), never touch
// Git internals or .env secrets.
const fs = require("fs");
const path = require("path");

const isWin = process.platform === "win32";
const fold = (p) => (isWin || process.platform === "darwin" ? p.toLowerCase() : p);

function isInside(root, target) {
  const rel = path.relative(fold(root), fold(target));
  return rel === "" || (rel !== ".." && !rel.startsWith(".." + path.sep) && !path.isAbsolute(rel));
}

function blockedReason(relPath) {
  for (const raw of relPath.split(/[\\/]+/)) {
    if (!raw || raw === "." || raw === "..") continue;
    // Windows ignores trailing dots/spaces and accepts ":stream" suffixes
    if (isWin && raw.includes(":")) return "Names containing ':' are not allowed.";
    const name = raw.replace(/[. ]+$/, "").toLowerCase();
    if (name === ".git" || /^git~\d+$/.test(name)) return "The .git folder is off limits to MCP clients.";
    if (/^(secrets\.(toml|json|ya?ml)|credentials\.json|\.npmrc|\.netrc|\.pypirc|id_(rsa|ed25519|ecdsa|dsa))$/.test(name) || /\.(pem|key|p12|pfx)$/.test(name)) return "Key and secret files are hidden from AI clients.";
    if (/^\.env(\..+)?$/.test(name) && !/\.(example|sample|template)$/.test(name)) return ".env files are hidden from MCP clients because they usually hold secrets.";
  }
  return "";
}

function lexists(p) {
  try { fs.lstatSync(p); return true; } catch { return false; }
}

// Resolve symlinks for the part of the path that exists
function realTarget(target) {
  let current = target;
  const rest = [];
  while (!lexists(current)) {
    const parent = path.dirname(current);
    if (parent === current) break;
    rest.unshift(path.basename(current));
    current = parent;
  }
  return path.join(fs.realpathSync.native(current), ...rest);
}

function resolveInWorkspace(roots, input) {
  if (!roots.length) throw new Error("No folder is open in the IDE. Ask the user to use File > Open Folder.");
  const text = String(input ?? "").trim() || ".";
  if (text.includes("\0")) throw new Error("Invalid path.");
  const target = path.resolve(roots[0], text);
  const root = roots.map((r) => path.resolve(r)).find((r) => isInside(r, target));
  if (!root) throw new Error(`Path is outside the open workspace: ${text}`);
  let real, realRoot;
  try { real = realTarget(target); realRoot = fs.realpathSync.native(root); }
  catch { throw new Error(`Cannot resolve path (broken link?): ${text}`); }
  if (!isInside(realRoot, real)) throw new Error(`Path leads outside the workspace through a link: ${text}`);
  const reason = blockedReason(path.relative(root, target)) || blockedReason(path.relative(realRoot, real));
  if (reason) throw new Error(reason);
  return { abs: target, root, rel: path.relative(root, target).replace(/\\/g, "/") || "." };
}

const samePath = (a, b) => fold(path.resolve(a)) === fold(path.resolve(b));

module.exports = { resolveInWorkspace, blockedReason, isInside, samePath };
