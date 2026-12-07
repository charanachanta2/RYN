// One account for LocalGPT, Write It and RYN IDE.
// LocalGPT is the identity server. RYN registers or signs in there and keeps its own
// revocable token (never the password, never a token shared with another app).
const fs = require("fs");
const os = require("os");
const path = require("path");

const APP_ID = "ryn-ide";
const FALLBACK_ENDPOINT = "http://127.0.0.1:5000";
const LOOPBACK = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/i;

function manifestPath(env = process.env) {
  return path.join(env.EKYRA_HOME || path.join(os.homedir(), ".ekyra"), "ecosystem.json");
}

function readManifest(env) {
  try { return JSON.parse(fs.readFileSync(manifestPath(env), "utf8")); } catch { return null; }
}

function writeManifest(mutate, env) {
  const file = manifestPath(env);
  const data = readManifest(env) || { userId: "local-user", displayName: "", workspacePath: "", apps: {} };
  data.apps = data.apps || {};
  mutate(data);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file); // atomic, so the other apps never read half a file
}

/** Tell LocalGPT where RYN's MCP server is (address only, never the token). null removes it. */
function announceMcp(url, env = process.env) {
  try {
    writeManifest((m) => {
      m.apps.rynIde = { ...(m.apps.rynIde || {}), updatedAt: new Date().toISOString() };
      if (url) m.apps.rynIde.mcpUrl = url; else delete m.apps.rynIde.mcpUrl;
    }, env);
  } catch { /* the shared registry is optional */ }
}

/** The token is kept unreadable on disk with the OS keychain when available. */
function secretStore(safeStorage) {
  return {
    encrypt(plain) {
      if (safeStorage && safeStorage.isEncryptionAvailable()) return "enc:" + safeStorage.encryptString(plain).toString("base64");
      return "plain:" + Buffer.from(plain, "utf8").toString("base64");
    },
    decrypt(stored) {
      try {
        if (stored.startsWith("enc:")) {
          if (!safeStorage || !safeStorage.isEncryptionAvailable()) return null;
          return safeStorage.decryptString(Buffer.from(stored.slice(4), "base64"));
        }
        if (stored.startsWith("plain:")) return Buffer.from(stored.slice(6), "base64").toString("utf8");
      } catch { /* fall through */ }
      return null;
    },
  };
}

function createAccount({ file, secrets, fetchImpl = fetch, env = process.env, hostname = os.hostname() }) {
  let saved = null;
  let offline = false;
  const listeners = new Set();
  const callerCache = new Map(); // token -> { id, until }

  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    if (raw && raw.user && raw.user.id && raw.token && raw.endpoint) saved = raw;
  } catch { saved = null; }

  const defaultEndpoint = () => {
    const m = readManifest(env);
    const e = m && m.apps && m.apps.localGpt && m.apps.localGpt.endpoint;
    return e && LOOPBACK.test(e) ? e : FALLBACK_ENDPOINT;
  };

  const persist = () => {
    if (!saved) { fs.rmSync(file, { force: true }); return; }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(saved), { mode: 0o600 });
  };

  const status = () => ({
    signedIn: !!saved,
    user: saved ? saved.user : null,
    endpoint: saved ? saved.endpoint : defaultEndpoint(),
    offline,
  });

  const emit = () => { const s = status(); listeners.forEach((l) => l(s)); };

  // Tell the other apps who is signed in. Addresses and a name only, never a secret.
  const announce = () => {
    try {
      writeManifest((m) => {
        if (saved) {
          m.apps.rynIde = { ...(m.apps.rynIde || {}), account: saved.user.id, updatedAt: new Date().toISOString() };
          m.userId = saved.user.id;
          m.displayName = saved.user.username;
        } else if (m.apps.rynIde) {
          delete m.apps.rynIde.account;
          m.apps.rynIde.updatedAt = new Date().toISOString();
        }
      }, env);
    } catch { /* the shared registry is optional */ }
  };

  async function call(endpoint, route, { method = "GET", body, token } = {}) {
    const base = String(endpoint).replace(/\/+$/, "");
    let res;
    try {
      res = await fetchImpl(base + route, {
        method,
        headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: "Bearer " + token } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      const e = new Error(`Can't reach LocalGPT at ${base}. Start LocalGPT, then try again.`);
      e.offline = true;
      throw e;
    }
    let data = {};
    try { data = await res.json(); } catch { /* not json */ }
    return { status: res.status, data };
  }

  return {
    status,
    /** The signed-in account's id, or null. */
    accountId() { return saved ? saved.user.id : null; },

    /**
     * For the MCP server: which LocalGPT account does this caller's token belong to?
     * Asks LocalGPT, so a revoked token stops working, and caches the answer briefly.
     */
    async accountOfCaller(token) {
      const hit = callerCache.get(token);
      if (hit && hit.until > Date.now()) return hit.id;
      let id = null;
      try {
        const { status: code, data } = await call(saved ? saved.endpoint : defaultEndpoint(), "/api/auth/me", { token });
        if (code === 200 && data.user && data.user.id) id = String(data.user.id);
      } catch { id = null; }
      callerCache.set(token, { id, until: Date.now() + (id ? 30000 : 5000) });
      if (callerCache.size > 50) callerCache.clear();
      return id;
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    credentials() {
      if (!saved) return null;
      const token = secrets.decrypt(saved.token);
      return token ? { endpoint: saved.endpoint, token } : null;
    },

    async probe(endpoint) {
      try {
        const { status: code, data } = await call(endpoint || defaultEndpoint(), "/api/ecosystem/ping");
        if (code !== 200 || data.service !== "localgpt") return { reachable: false, accountsExist: true, registrationOpen: false };
        return { reachable: true, accountsExist: !!(data.accounts && data.accounts.exists), registrationOpen: !!(data.accounts && data.accounts.registration_open) };
      } catch { return { reachable: false, accountsExist: true, registrationOpen: false }; }
    },

    async signIn(mode, username, password, endpoint) {
      if (mode !== "login" && mode !== "register") return { ok: false, error: "Unknown request." };
      const target = String(endpoint || defaultEndpoint()).trim();
      if (!/^https?:\/\//i.test(target)) return { ok: false, error: "The LocalGPT address must start with http:// or https://" };
      try {
        const { status: code, data } = await call(target, "/api/auth/" + mode, {
          method: "POST",
          body: { username: String(username || "").trim(), password: String(password || ""), app: APP_ID, device: hostname },
        });
        if (code !== 200 || !data.token || !data.user || !data.user.id) {
          return { ok: false, error: String(data.error || (mode === "login" ? "LocalGPT refused the sign-in." : "LocalGPT refused the registration.")) };
        }
        saved = { endpoint: target, user: { id: String(data.user.id), username: String(data.user.username) }, token: secrets.encrypt(String(data.token)) };
        offline = false;
        persist(); announce(); emit();
        return { ok: true, status: status() };
      } catch (e) { return { ok: false, error: e.message }; }
    },

    async signOut() {
      const creds = this.credentials();
      if (creds) await call(creds.endpoint, "/api/auth/logout", { method: "POST", token: creds.token }).catch(() => null);
      saved = null;
      callerCache.clear();
      persist(); announce(); emit();
      return status();
    },

    /** Revoked or expired -> signed out. LocalGPT simply not running -> stay signed in. */
    async validate() {
      const creds = this.credentials();
      if (!saved) return status();
      if (!creds) { saved = null; persist(); announce(); emit(); return status(); }
      try {
        const { status: code, data } = await call(creds.endpoint, "/api/auth/me", { token: creds.token });
        if (code === 401) { saved = null; persist(); announce(); }
        else if (code === 200 && data.user && data.user.id) { saved.user = { id: String(data.user.id), username: String(data.user.username) }; persist(); }
        offline = false;
      } catch { offline = true; }
      emit();
      return status();
    },
  };
}

function setupAccount({ app, BrowserWindow, ipcMain, safeStorage }) {
  const account = createAccount({
    file: path.join(app.getPath("userData"), "ekyra-account.json"),
    secrets: secretStore(safeStorage),
  });
  const broadcast = (s) => BrowserWindow.getAllWindows().forEach((w) => { try { w.webContents.send("account:changed", s); } catch { /* window closing */ } });
  account.onChange(broadcast);

  ipcMain.handle("account:status", () => account.status());
  ipcMain.handle("account:probe", (_e, endpoint) => account.probe(endpoint));
  ipcMain.handle("account:sign-in", (_e, mode, username, password, endpoint) => account.signIn(mode, username, password, endpoint));
  ipcMain.handle("account:sign-out", () => account.signOut());

  void account.validate();
  return account;
}

module.exports = { setupAccount, createAccount, secretStore, announceMcp, readManifest };
