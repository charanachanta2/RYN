#!/usr/bin/env node
// stdio <-> HTTP bridge for clients that launch MCP servers as a program
// (Claude Desktop, Claude Code, Codex, Cursor, ChatGPT's tunnel-client).
// No dependencies. The IDE copies this next to config.json when MCP is enabled.
const fs = require("fs");
const http = require("http");
const path = require("path");
const readline = require("readline");

const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), "utf8"));
const send = (message) => process.stdout.write(JSON.stringify(message) + "\n");
const OFFLINE = "LocalGPT IDE is not reachable. Open the IDE and turn the MCP server on (plug icon in the left bar).";

function forward(message) {
  return new Promise((resolve, reject) => {
    const { port, token } = read("config.json");
    const body = Buffer.from(JSON.stringify(message));
    const req = http.request({
      host: "127.0.0.1", port, path: "/mcp", method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${token}`, "Content-Length": body.length }
    }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        if (res.statusCode === 202) return resolve(null);
        if (res.statusCode !== 200) return reject(new Error(`IDE answered HTTP ${res.statusCode}: ${text}`));
        try { resolve(text ? JSON.parse(text) : null); } catch (e) { reject(e); }
      });
    });
    req.on("error", reject);
    req.end(body);
  });
}

async function onMessage(message) {
  const isRequest = message.id !== undefined && message.method;
  try {
    const answer = await forward(message);
    if (answer) send(answer);
  } catch (e) {
    if (!isRequest) return;
    const ok = (result) => send({ jsonrpc: "2.0", id: message.id, result });
    // Stay usable while the IDE is closed, so the client does not need a restart later
    if (message.method === "initialize") return ok({ protocolVersion: message.params?.protocolVersion || "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "localgpt-ide", version: "offline" } });
    if (message.method === "ping") return ok({});
    if (message.method === "tools/list") { try { return ok({ tools: read("tools.json") }); } catch {} }
    if (message.method === "tools/call") return ok({ content: [{ type: "text", text: `${OFFLINE} (${e.message})` }], isError: true });
    send({ jsonrpc: "2.0", id: message.id, error: { code: -32000, message: `${OFFLINE} (${e.message})` } });
  }
}

const pending = new Set();
const input = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
input.on("line", (line) => {
  if (!line.trim()) return;
  let message;
  try { message = JSON.parse(line); } catch { return send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }); }
  const job = onMessage(message).finally(() => pending.delete(job));
  pending.add(job);
});
input.on("close", () => { Promise.allSettled([...pending]).then(() => process.stdout.write("", () => process.exit(0))); });
