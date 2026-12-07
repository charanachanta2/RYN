// Local MCP server (Streamable HTTP) running inside the IDE.
// Listens on 127.0.0.1 only and requires a secret token.
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { McpServer } = require("@modelcontextprotocol/sdk/server/mcp.js");
const { StreamableHTTPServerTransport } = require("@modelcontextprotocol/sdk/server/streamableHttp.js");
const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { InMemoryTransport } = require("@modelcontextprotocol/sdk/inMemory.js");
const { registerTools } = require("./tools.cjs");

const INSTRUCTIONS = "You are connected to RYN, the user's code editor. Call get_workspace first. Make changes with edit_file or write_file so the user sees them live. Paths are relative to the first workspace folder.";
const MAX_BODY = 8 * 1024 * 1024;

function createMcpHost({ dir, version, host, account, onState }) {
  const configFile = path.join(dir, "config.json");
  const defaults = { enabled: false, port: 39117, token: "", access: "read", commands: false };
  let settings = { ...defaults };
  try { settings = { ...defaults, ...JSON.parse(fs.readFileSync(configFile, "utf8")) }; } catch {}
  let httpServer = null;
  let error = "";
  let client = "Claude";

  function persist() {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(configFile, JSON.stringify(settings, null, 2), { mode: 0o600 });
  }

  function buildServer() {
    const server = new McpServer({ name: "ryn", version }, { instructions: INSTRUCTIONS });
    registerTools(server, { ...host, getSettings: () => settings });
    return server;
  }

  // The stdio bridge is run by plain Node, so it must live outside app.asar.
  // The tool list is cached so clients still see the tools if the IDE is closed.
  async function installBridge() {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "bridge.cjs"), fs.readFileSync(path.join(__dirname, "bridge.cjs")));
    const server = buildServer();
    const client = new Client({ name: "tool-cache", version });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    await client.connect(b);
    const { tools } = await client.listTools();
    await client.close();
    fs.writeFileSync(path.join(dir, "tools.json"), JSON.stringify(tools));
  }

  function hasStaticToken(req) {
    const expected = Buffer.from(`Bearer ${settings.token}`);
    const given = Buffer.from(String(req.headers.authorization || ""));
    return !!settings.token && given.length === expected.length && crypto.timingSafeEqual(given, expected);
  }

  // A LocalGPT sign-in (lgs_...) is accepted when it belongs to the account signed in to RYN.
  // Returns "ok", "signed-out" (RYN has nobody signed in), "invalid" or "different".
  async function checkAccountToken(req) {
    const header = String(req.headers.authorization || "");
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    if (!token.startsWith("lgs_") || !account) return "invalid";
    const mine = account.accountId();
    if (!mine) return "signed-out";
    const caller = await account.accountOfCaller(token);
    if (!caller) return "invalid";
    return caller === mine ? "ok" : "different";
  }

  async function handle(req, res) {
    const reply = (status, message) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message }, id: null })); };
    // Browsers send Origin; refusing it (and foreign Host names) blocks web pages and DNS rebinding
    const hostName = String(req.headers.host || "").replace(/:\d+$/, "");
    if (req.headers.origin || !["127.0.0.1", "localhost"].includes(hostName)) return reply(403, "Forbidden");
    const pathname = new URL(req.url, "http://localhost").pathname;
    if (pathname === "/health" && req.method === "GET") {
      // An opaque account id and the write switch only: LocalGPT compares them with its own.
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ status: "ok", service: "ryn-ide", account: account ? account.accountId() : null, write: settings.access === "write" }));
    }
    if (pathname !== "/mcp") return reply(404, "Not found");
    if (!hasStaticToken(req)) {
      const verdict = await checkAccountToken(req);
      if (verdict === "signed-out") return reply(401, "Nobody is signed in to RYN. Sign in with your LocalGPT username.");
      if (verdict === "different") return reply(403, "RYN is signed in to a different account.");
      if (verdict !== "ok") return reply(401, "Missing or wrong token");
      client = "LocalGPT";
    }
    if (req.method !== "POST") return reply(405, "Method not allowed");
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BODY) return reply(413, "Request too large");
      chunks.push(chunk);
    }
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return reply(400, "Invalid JSON"); }
    if (body?.method === "initialize") {
      const name = String(body.params?.clientInfo?.name || "");
      client = /claude/i.test(name) ? "Claude" : /codex|openai|chatgpt/i.test(name) ? "ChatGPT" : name.slice(0, 30) || "AI";
    }
    const server = buildServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on("close", () => { transport.close(); server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  }

  function stop() {
    if (onState) onState(null);
    return new Promise((resolve) => {
      if (!httpServer) return resolve();
      const closing = httpServer;
      httpServer = null;
      closing.close(() => resolve());
      closing.closeAllConnections();
    });
  }

  async function start() {
    await stop();
    error = "";
    if (!settings.enabled) return;
    if (!settings.token) settings.token = crypto.randomBytes(24).toString("hex");
    persist();
    try {
      await installBridge();
      const next = http.createServer((req, res) => {
        handle(req, res).catch((e) => { console.error("[mcp]", e); if (!res.headersSent) res.writeHead(500); res.end(); });
      });
      await new Promise((resolve, reject) => {
        next.once("error", reject);
        next.listen(settings.port, "127.0.0.1", resolve);
      });
      httpServer = next;
      if (onState) onState(`http://127.0.0.1:${settings.port}/mcp`);
    } catch (e) {
      error = e.code === "EADDRINUSE" ? `Port ${settings.port} is already in use (is another copy of the IDE running?). Pick another port.` : e.message;
    }
  }

  const status = () => ({
    ...settings,
    running: !!httpServer,
    error,
    url: `http://127.0.0.1:${settings.port}/mcp`,
    bridgePath: path.join(dir, "bridge.cjs")
  });

  let queue = Promise.resolve();
  function update(patch) {
    queue = queue.then(async () => {
      const next = { ...settings };
      if (typeof patch.enabled === "boolean") next.enabled = patch.enabled;
      if (patch.access === "read" || patch.access === "write") next.access = patch.access;
      if (typeof patch.commands === "boolean") next.commands = patch.commands;
      if (Number.isInteger(patch.port) && patch.port >= 1024 && patch.port <= 65535) next.port = patch.port;
      if (patch.newToken) next.token = crypto.randomBytes(24).toString("hex");
      const restart = next.enabled !== settings.enabled || next.port !== settings.port || (next.enabled && !httpServer);
      settings = next;
      if (restart) await start();
      persist();
      return status();
    });
    return queue;
  }

  return { start, stop, status, update, clientName: () => client };
}

module.exports = { createMcpHost };
