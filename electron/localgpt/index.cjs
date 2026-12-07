// Ask LocalGPT a question from RYN, with a LocalGPT API key.
//
// This is questions only. Nothing here can read your files, change them or run
// commands: the model sees only what you type in this panel. (The Claude panel is
// the one that works on your project.)
//
// Create the key in LocalGPT under "API keys" (it needs the "chat" permission,
// and "models" to fill the model list). The key is kept encrypted on this PC.
const fs = require("fs");
const path = require("path");
const { readManifest } = require("../account/index.cjs");

const FALLBACK_ENDPOINT = "http://127.0.0.1:5000";
const LOOPBACK = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/i;
const DEFAULT_MODELS = ["auto:code", "auto", "auto:chat", "auto:writing"];
const MAX_TURNS = 24; // messages kept for context, newest last

const SYSTEM =
  "You are LocalGPT, answering a question from inside RYN, a code editor. You cannot see or change the user's files and you cannot run commands, so if you need code, ask the user to paste it. Keep answers short and practical, and put code in fenced code blocks.";

function setupLocalGpt({ app, BrowserWindow, ipcMain, safeStorage, net }) {
  const dir = path.join(app.getPath("userData"), "localgpt");
  const configFile = path.join(dir, "config.json");
  const keyFile = path.join(dir, "key.bin");
  let config = { endpoint: "", model: DEFAULT_MODELS[0] };
  try { config = { ...config, ...JSON.parse(fs.readFileSync(configFile, "utf8")) }; } catch {}
  const chats = new Map(); // window id -> { messages, abort }

  const persist = () => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(configFile, JSON.stringify(config, null, 2)); };
  const chatFor = (id) => { if (!chats.has(id)) chats.set(id, { messages: [], abort: null }); return chats.get(id); };
  const windowOf = (event) => BrowserWindow.fromWebContents(event.sender);

  function readKey() {
    try { return safeStorage.decryptString(fs.readFileSync(keyFile)); } catch { return ""; }
  }

  // Where LocalGPT is: what the user typed, else where LocalGPT says it runs (from the
  // shared registry, loopback only), else the usual address.
  function endpoint() {
    if (config.endpoint) return config.endpoint.replace(/\/+$/, "");
    const m = readManifest();
    const e = m && m.apps && m.apps.localGpt && m.apps.localGpt.endpoint;
    return (e && LOOPBACK.test(e) ? e : FALLBACK_ENDPOINT).replace(/\/+$/, "");
  }

  async function listModels(key) {
    try {
      const res = await net.fetch(endpoint() + "/v1/models", { headers: { Authorization: "Bearer " + key } });
      if (!res.ok) return { models: DEFAULT_MODELS, reachable: true, note: res.status === 401 ? "LocalGPT did not accept that key." : "" };
      const data = await res.json();
      const ids = (data.data || []).map((m) => String(m.id)).filter(Boolean);
      return { models: ids.length ? ids : DEFAULT_MODELS, reachable: true, note: "" };
    } catch {
      return { models: DEFAULT_MODELS, reachable: false, note: "" };
    }
  }

  async function status(event) {
    const key = readKey();
    const info = key ? await listModels(key) : { models: DEFAULT_MODELS, reachable: false, note: "" };
    return {
      hasKey: !!key,
      endpoint: endpoint(),
      customEndpoint: !!config.endpoint,
      model: config.model,
      models: info.models.includes(config.model) ? info.models : [config.model, ...info.models],
      reachable: info.reachable,
      note: info.note,
      busy: !!chatFor(windowOf(event).id).abort,
    };
  }

  ipcMain.handle("localgpt:status", status);

  ipcMain.handle("localgpt:set-key", async (event, value) => {
    const key = String(value || "").trim();
    if (!key) fs.rmSync(keyFile, { force: true });
    else {
      if (!/^lgpt_/.test(key)) throw new Error("That is not a LocalGPT API key. They start with lgpt_ (create one in LocalGPT under API keys).");
      if (!safeStorage.isEncryptionAvailable()) throw new Error("This PC cannot encrypt the key, so it was not saved.");
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(keyFile, safeStorage.encryptString(key), { mode: 0o600 });
    }
    for (const c of chats.values()) if (!c.abort) c.messages = [];
    return status(event);
  });

  ipcMain.handle("localgpt:set-endpoint", async (event, value) => {
    const text = String(value || "").trim().replace(/\/+$/, "");
    if (text && !/^https?:\/\/[^\s/]+(:\d+)?$/i.test(text)) throw new Error("Use an address like http://127.0.0.1:5000");
    config.endpoint = text;
    persist();
    return status(event);
  });

  ipcMain.handle("localgpt:set-model", async (event, model) => {
    const name = String(model || "").trim();
    if (name && name !== config.model) { config.model = name; persist(); }
    return status(event);
  });

  async function ask(win, chat, text, signal) {
    const emit = (e) => { if (!win.isDestroyed()) win.webContents.send("localgpt:event", e); };
    const key = readKey();
    if (!key) throw new Error("Add your LocalGPT API key first.");
    chat.messages.push({ role: "user", content: text });
    chat.messages = chat.messages.slice(-MAX_TURNS);

    let res;
    try {
      res = await net.fetch(endpoint() + "/v1/chat/completions", {
        method: "POST",
        signal,
        headers: { "content-type": "application/json", Authorization: "Bearer " + key },
        body: JSON.stringify({ model: config.model, stream: true, messages: [{ role: "system", content: SYSTEM }, ...chat.messages] }),
      });
    } catch (e) {
      chat.messages.pop();
      if (signal.aborted) throw e;
      throw new Error(`Can't reach LocalGPT at ${endpoint()}. Start LocalGPT, then try again.`);
    }

    if (!res.ok) {
      chat.messages.pop(); // nothing was answered, so the question can be sent again
      let detail = "";
      try { const d = await res.json(); detail = (d.error && (d.error.message || d.error)) || ""; } catch {}
      if (res.status === 401) throw new Error("LocalGPT did not accept that API key. Check it, or create a new one in LocalGPT under API keys.");
      if (res.status === 403) throw new Error(detail || "That API key does not have the 'chat' permission. Create a key with it in LocalGPT.");
      if (res.status === 404 && /model/i.test(detail)) throw new Error(`${detail} Pick another model in the list.`);
      throw new Error(detail ? String(detail) : `LocalGPT answered HTTP ${res.status}.`);
    }

    // Read the event stream: "data: {json}" lines, ended by "data: [DONE]"
    const decoder = new TextDecoder();
    let buffer = "", answer = "", failure = "";
    const take = (line) => {
      if (!line.startsWith("data:")) return;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") return;
      let chunk;
      try { chunk = JSON.parse(payload); } catch { return; }
      if (chunk.error) { failure = String(chunk.error.message || chunk.error); return; }
      const piece = chunk.choices && chunk.choices[0] && chunk.choices[0].delta && chunk.choices[0].delta.content;
      if (piece) { answer += piece; emit({ type: "delta", text: piece }); }
    };
    try {
      const reader = res.body.getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let i;
        while ((i = buffer.indexOf("\n")) >= 0) { take(buffer.slice(0, i).replace(/\r$/, "")); buffer = buffer.slice(i + 1); }
      }
      take(buffer.trim());
    } catch (e) {
      if (!signal.aborted) failure = failure || e.message;
    }

    // Keep what was said so a follow-up has context, even after Stop
    if (answer.trim()) chat.messages.push({ role: "assistant", content: answer });
    else chat.messages.pop();
    if (failure) throw new Error(failure);
  }

  ipcMain.handle("localgpt:send", async (event, text) => {
    const win = windowOf(event);
    const chat = chatFor(win.id);
    if (chat.abort) return { ok: false, error: "LocalGPT is still answering." };
    const question = String(text || "").trim();
    if (!question) return { ok: false, error: "Type a question first." };
    chat.abort = new AbortController();
    const { signal } = chat.abort;
    try { await ask(win, chat, question, signal); return { ok: true }; }
    catch (e) { return { ok: false, error: signal.aborted ? "Stopped." : e.message }; }
    finally { chat.abort = null; }
  });
  ipcMain.handle("localgpt:stop", (event) => { chatFor(windowOf(event).id).abort?.abort(); });
  ipcMain.handle("localgpt:reset", (event) => { const c = chatFor(windowOf(event).id); if (!c.abort) c.messages = []; });
}

module.exports = { setupLocalGpt };
