// Tiny JSON file store used for things that must survive a crash or a force-quit:
// the last session (folder + open files), badge progress and the legal-acceptance record.
// Writes are atomic (temp file + rename) and debounced, and flushed when the app quits.
const fs = require("fs");
const path = require("path");

function createStore(file, defaults = {}) {
  let data = { ...defaults };
  let timer = null;
  let dirty = false;
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    if (raw && typeof raw === "object" && !Array.isArray(raw)) data = { ...defaults, ...raw };
  } catch { /* first run or unreadable: start from defaults */ }

  function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!dirty) return;
    dirty = false;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const tmp = file + "." + process.pid + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify(data));
      fs.renameSync(tmp, file);
    } catch (e) { console.error("[store] could not save", file, e && e.message); }
  }

  return {
    get: () => data,
    /** Replace the whole document. */
    set(next, delay = 400) {
      data = next;
      dirty = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, delay);
    },
    patch(part, delay) { this.set({ ...data, ...part }, delay); },
    flush,
  };
}

module.exports = { createStore };
