// Live Server for HTML / CSS / JS.
//  - Serves a folder on http://127.0.0.1:<port> (loopback only, never the network).
//  - Injects a tiny client into every HTML page: it reloads the page when a file
//    changes, swaps stylesheets without a full reload, and sends console output and
//    errors back so RYN can show them.
//  - RYN pushes the text of open editor tabs ("buffers"), so the preview updates
//    while you type, before you save.
const http = require("http");
const fs = require("fs");
const path = require("path");

const MIME = {
  ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".webp": "image/webp", ".avif": "image/avif", ".ico": "image/x-icon", ".bmp": "image/bmp",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf",
  ".txt": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8", ".xml": "application/xml; charset=utf-8",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".wasm": "application/wasm",
  ".pdf": "application/pdf",
};

// The script that runs inside the previewed page.
const CLIENT = `(function(){
  if (window.__rynLive) return; window.__rynLive = true;
  var base = location.origin;
  function send(level, args){
    try {
      var text = Array.prototype.map.call(args, function(a){
        if (a instanceof Error) return a.stack || a.message;
        if (typeof a === 'object') { try { return JSON.stringify(a); } catch(e) { return String(a); } }
        return String(a);
      }).join(' ');
      fetch(base + '/__ryn/console', { method: 'POST', body: JSON.stringify({ level: level, text: text.slice(0, 4000), page: location.pathname }), keepalive: true }).catch(function(){});
    } catch(e) {}
  }
  ['log','info','warn','error','debug'].forEach(function(l){
    var o = console[l]; console[l] = function(){ send(l, arguments); return o.apply(console, arguments); };
  });
  window.addEventListener('error', function(e){ send('error', [e.message + (e.filename ? ' (' + e.filename.replace(base,'') + ':' + e.lineno + ')' : '')]); });
  window.addEventListener('unhandledrejection', function(e){ send('error', ['Unhandled promise rejection: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)]); });
  function swapCss(){
    document.querySelectorAll('link[rel=stylesheet]').forEach(function(l){
      try {
        var u = new URL(l.href); if (u.origin !== location.origin) return;
        u.searchParams.set('__ryn', Date.now());
        var n = l.cloneNode(); n.href = u.href;
        n.onload = function(){ l.remove(); };
        l.parentNode.insertBefore(n, l.nextSibling);
      } catch(e) {}
    });
  }
  var es = new EventSource(base + '/__ryn/events');
  es.onmessage = function(m){
    var d; try { d = JSON.parse(m.data); } catch(e) { return; }
    if (d.type === 'css') swapCss(); else if (d.type === 'reload') location.reload();
  };
})();`;

// The client goes at the very start of the page, so it is running before the page's own scripts
// and can catch their console output and errors.
function injectClient(html) {
  const tag = '<script src="/__ryn/client.js"></script>';
  let m = /<head(\s[^>]*)?>/i.exec(html);
  if (m) return html.slice(0, m.index + m[0].length) + tag + html.slice(m.index + m[0].length);
  m = /<html(\s[^>]*)?>/i.exec(html);
  if (m) return html.slice(0, m.index + m[0].length) + tag + html.slice(m.index + m[0].length);
  const d = /^\s*<!doctype[^>]*>/i.exec(html);
  return d ? html.slice(0, d[0].length) + tag + html.slice(d[0].length) : tag + html;
}

function createLiveServer({ onLog, onState }) {
  let server = null;
  let root = "";
  let port = 0;
  const clients = new Set();
  const buffers = new Map(); // normalized absolute path -> text (unsaved editor content)
  let watcher = null;
  let debounce = null;

  const norm = (p) => path.resolve(p).replace(/\\/g, "/").toLowerCase();

  const state = () => ({ running: !!server, port, root, url: server ? `http://127.0.0.1:${port}` : "" });
  const emit = () => { try { onState && onState(state()); } catch {} };

  function broadcast(type) {
    for (const res of clients) { try { res.write(`data: ${JSON.stringify({ type })}\n\n`); } catch {} }
  }
  function scheduleChange(file) {
    clearTimeout(debounce);
    const css = /\.css$/i.test(file || "");
    debounce = setTimeout(() => broadcast(css ? "css" : "reload"), 60);
  }

  // Map a URL path to a file inside root, or null when it would escape root / touch a hidden folder.
  function resolveRequest(urlPath) {
    let rel;
    try { rel = decodeURIComponent(urlPath); } catch { return null; }
    if (rel.includes("\0")) return null;
    const full = path.resolve(root, "." + path.sep + rel.replace(/^[/\\]+/, ""));
    const within = path.relative(root, full);
    if (within.startsWith("..") || path.isAbsolute(within)) return null;
    // .git, .env and other dot-folders/files are never served
    if (within.split(/[\\/]/).some((seg) => seg.startsWith(".") && seg !== "." && seg !== "..")) return null;
    return full;
  }

  async function handle(req, res) {
    const host = String(req.headers.host || "").replace(/:\d+$/, "");
    if (host !== "127.0.0.1" && host !== "localhost") { res.writeHead(403); return res.end("Forbidden"); }
    const url = new URL(req.url, "http://127.0.0.1");

    if (url.pathname === "/__ryn/client.js") {
      res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(CLIENT);
    }
    if (url.pathname === "/__ryn/events") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
      res.write("retry: 1000\n\n");
      clients.add(res);
      req.on("close", () => clients.delete(res));
      return;
    }
    if (url.pathname === "/__ryn/console" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => { if (body.length < 20000) body += c; });
      req.on("end", () => {
        try { const m = JSON.parse(body); onLog && onLog({ level: String(m.level || "log"), text: String(m.text || ""), page: String(m.page || ""), time: Date.now() }); } catch {}
        res.writeHead(204); res.end();
      });
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end(); }

    let file = resolveRequest(url.pathname);
    if (!file) { res.writeHead(403); return res.end("Forbidden"); }
    try {
      let st = await fs.promises.stat(file).catch(() => null);
      if (st && st.isDirectory()) {
        if (!url.pathname.endsWith("/")) { res.writeHead(301, { Location: url.pathname + "/" + url.search }); return res.end(); }
        const idx = ["index.html", "index.htm"].map((n) => path.join(file, n)).find((p) => fs.existsSync(p) || buffers.has(norm(p)));
        if (!idx) return listing(res, file, url.pathname);
        file = idx; st = await fs.promises.stat(file).catch(() => null);
      }
      const ext = path.extname(file).toLowerCase();
      const type = MIME[ext] || "application/octet-stream";
      const buffered = buffers.get(norm(file));
      if (buffered === undefined && !st) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("404 - not found: " + url.pathname); }
      const headers = { "Content-Type": type, "Cache-Control": "no-store" };
      if (ext === ".html" || ext === ".htm") {
        const text = buffered !== undefined ? buffered : await fs.promises.readFile(file, "utf8");
        const out = injectClient(text);
        res.writeHead(200, { ...headers, "Content-Length": Buffer.byteLength(out) });
        return req.method === "HEAD" ? res.end() : res.end(out);
      }
      if (buffered !== undefined) {
        res.writeHead(200, { ...headers, "Content-Length": Buffer.byteLength(buffered) });
        return req.method === "HEAD" ? res.end() : res.end(buffered);
      }
      res.writeHead(200, { ...headers, "Content-Length": st.size });
      if (req.method === "HEAD") return res.end();
      fs.createReadStream(file).on("error", () => res.destroy()).pipe(res);
    } catch (e) {
      res.writeHead(500, { "Content-Type": "text/plain" }); res.end("Server error");
    }
  }

  function listing(res, dir, urlPath) {
    let names = [];
    try { names = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => !d.name.startsWith(".")).sort((a, b) => (b.isDirectory() - a.isDirectory()) || a.name.localeCompare(b.name)); } catch {}
    const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const rows = names.map((d) => `<li><a href="${encodeURI(urlPath.replace(/\/$/, ""))}/${encodeURIComponent(d.name)}${d.isDirectory() ? "/" : ""}">${esc(d.name)}${d.isDirectory() ? "/" : ""}</a></li>`).join("");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<!doctype html><meta charset="utf-8"><title>Index of ${esc(urlPath)}</title><body style="font:14px system-ui;margin:32px;background:#0f1218;color:#d7dde5"><h2>Index of ${esc(urlPath)}</h2><p style="color:#8d98a6">No index.html here.</p><ul style="line-height:1.9">${rows}</ul></body>`);
  }

  function startWatching() {
    try {
      watcher = fs.watch(root, { recursive: true }, (_evt, name) => {
        if (!name) return;
        const n = String(name).replace(/\\/g, "/");
        if (/(^|\/)(node_modules|\.git)(\/|$)/.test(n)) return;
        if (buffers.has(norm(path.join(root, n)))) return; // the editor is already pushing this one
        scheduleChange(n);
      });
      watcher.on("error", () => {});
    } catch { watcher = null; /* recursive watching unsupported: editor pushes still work */ }
  }

  function listen(p) {
    return new Promise((resolve, reject) => {
      const s = http.createServer((req, res) => { handle(req, res).catch(() => { try { res.writeHead(500); res.end(); } catch {} }); });
      s.once("error", reject);
      s.listen(p, "127.0.0.1", () => { s.removeListener("error", reject); resolve(s); });
    });
  }

  return {
    state,
    async start(dir, preferredPort = 5500) {
      if (server) await this.stop();
      const stat = await fs.promises.stat(dir).catch(() => null);
      if (!stat || !stat.isDirectory()) throw new Error("That folder does not exist.");
      root = path.resolve(dir);
      let lastErr;
      for (let p = preferredPort; p < preferredPort + 40; p++) {
        try { server = await listen(p); port = p; break; } catch (e) { lastErr = e; if (e.code !== "EADDRINUSE" && e.code !== "EACCES") break; }
      }
      if (!server) throw new Error("Could not open a port: " + (lastErr && lastErr.message));
      server.on("close", () => { server = null; });
      startWatching();
      emit();
      return state();
    },
    async stop() {
      clearTimeout(debounce);
      if (watcher) { try { watcher.close(); } catch {} watcher = null; }
      for (const res of clients) { try { res.end(); } catch {} }
      clients.clear();
      buffers.clear();
      const s = server;
      server = null; port = 0;
      if (s) await new Promise((r) => { s.close(() => r()); if (s.closeAllConnections) s.closeAllConnections(); });
      emit();
      return state();
    },
    /** The editor's current text for a file (null forgets it, so the file on disk is used again). */
    setBuffer(file, text) {
      if (!server || typeof file !== "string") return;
      const key = norm(file);
      const inside = path.relative(root, path.resolve(file));
      if (inside.startsWith("..") || path.isAbsolute(inside)) return;
      if (text === null) { buffers.delete(key); scheduleChange(file); return; }
      if (buffers.get(key) === text) return;
      buffers.set(key, String(text));
      scheduleChange(file);
    },
    reload() { broadcast("reload"); },
    _resolveRequest: resolveRequest, // for tests
    _setRoot(r) { root = path.resolve(r); },
  };
}

module.exports = { createLiveServer, injectClient };
