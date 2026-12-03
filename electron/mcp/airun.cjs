// Runs AI commands in the IDE's visible "AI Terminal", and hands the text back to the AI.
const cp = require("child_process");
const crypto = require("crypto");
const { Terminal } = require("@xterm/headless");

const MAX_OUTPUT = 60000;

function createRunner({ ipcMain }) {
  let ptyLib = null;
  try { ptyLib = require("@lydell/node-pty"); } catch (e) { console.error("[ai terminal] node-pty unavailable:", e.message); }
  const running = new Map();
  const queues = new Map(); // one command at a time per window

  const owned = (event, id) => { const r = running.get(id); return r && r.sender === event.sender ? r : null; };
  ipcMain.on("airun:input", (e, id, data) => owned(e, id)?.write(String(data)));
  ipcMain.on("airun:stop", (e, id) => owned(e, id)?.kill("Stopped by the user."));
  ipcMain.on("airun:resize", (e, id, cols, rows) => { if (cols > 10 && rows > 2) owned(e, id)?.resize(Math.floor(cols), Math.floor(rows)); });

  function start(win, { command, cwd, timeoutMs, who, signal }) {
    return new Promise((resolve) => {
      if (win.isDestroyed()) return resolve("The window was closed.");
      if (signal?.aborted) return resolve("Not run: the user pressed Stop.");
      const sender = win.webContents;
      const send = (channel, data) => { if (!sender.isDestroyed()) sender.send(channel, data); };
      const id = crypto.randomUUID();
      const isWin = process.platform === "win32";
      const shell = isWin ? "powershell.exe" : "/bin/sh";
      const args = isWin ? ["-NoLogo", "-NoProfile", "-Command", command] : ["-c", command];
      const env = { ...process.env, PAGER: "cat", GIT_PAGER: "cat", PYTHONUNBUFFERED: "1" };
      delete env.ELECTRON_RUN_AS_NODE;
      // A hidden terminal interprets colours and cursor moves, so the AI gets clean text
      const screen = new Terminal({ cols: 120, rows: 30, scrollback: 5000, allowProposedApi: true, convertEol: !ptyLib });
      let note = "", done = false, exited = false, proc, timer;
      const onClosed = () => kill("The window was closed.");
      // The process can end between a keypress or resize and its delivery; node-pty
      // throws then, and an uncaught error here would freeze the whole app.
      const safely = (action) => (...args) => { if (done || exited) return; try { action(...args); } catch (e) { console.error("[ai terminal]", e.message); } };

      const finish = (code) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        if (!win.isDestroyed()) win.removeListener("closed", onClosed);
        // The last output can arrive just after the exit event
        setTimeout(() => screen.write("", () => {
          const buffer = screen.buffer.active;
          let text = "";
          for (let i = 0; i < buffer.length; i++) {
            const line = buffer.getLine(i);
            text += (line.isWrapped || i === 0 ? "" : "\n") + line.translateToString(true);
          }
          running.delete(id);
          screen.dispose();
          send("airun:end", { id, code, note });
          resolve(`${note || `Exit code ${code}`}\n${text.replace(/\s+$/, "").slice(-MAX_OUTPUT)}`);
        }), 250);
      };
      const kill = (why) => {
        if (done) return;
        note = why;
        try { proc.kill(); } catch {}
        setTimeout(() => finish(-1), 3000);
      };
      const onAbort = () => kill("Stopped by the user.");
      const data = (chunk) => { if (done) return; const text = chunk.toString(); screen.write(text); send("airun:data", { id, data: text, pipe: !proc.pty }); };

      send("airun:start", { id, command, cwd, who });
      try {
        if (ptyLib) {
          const term = ptyLib.spawn(shell, args, { name: "xterm-256color", cols: 120, rows: 30, cwd, env });
          term.onData(data);
          term.onExit(({ exitCode }) => { exited = true; finish(exitCode); });
          proc = {
            pty: true,
            write: (d) => term.write(d),
            resize: (c, r) => { term.resize(c, r); screen.resize(c, r); },
            kill: () => {
              if (!isWin) { try { process.kill(-term.pid, "SIGKILL"); } catch {} }
              term.kill();
            }
          };
        } else {
          const child = cp.spawn(shell, args, { cwd, env, windowsHide: true, detached: !isWin });
          child.stdin.end();
          child.stdout.on("data", data);
          child.stderr.on("data", data);
          child.on("error", (e) => { note = `Could not start: ${e.message}`; finish(-1); });
          child.on("close", finish);
          proc = {
            pty: false, write: () => {}, resize: () => {},
            kill: () => {
              if (isWin) cp.execFile("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true }, () => {});
              else process.kill(-child.pid, "SIGKILL");
            }
          };
        }
      } catch (e) {
        note = `Could not start: ${e.message}`;
        proc = { kill() {} };
        return finish(-1);
      }
      running.set(id, { sender, write: safely(proc.write), resize: safely(proc.resize), kill });
      timer = setTimeout(() => kill("Timed out and was stopped."), timeoutMs);
      signal?.addEventListener("abort", onAbort);
      win.once("closed", onClosed);
    });
  }

  function run(win, options) {
    const key = win.id;
    const result = (queues.get(key) || Promise.resolve()).then(() => start(win, options));
    queues.set(key, result.catch(() => {}));
    return result;
  }

  return { run };
}

module.exports = { createRunner };
