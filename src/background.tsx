import React, { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, X, Ban } from "lucide-react";

/* ---------- Storage: photos live in IndexedDB (inside the app's user-profile folder) ---------- */
const DB_NAME = "localgpt-ide"; // pre-RYN name, kept so saved photos stay available
const STORE = "backgrounds";
const SETTINGS_KEY = "ryn-bg-settings";
const MAX_SIDE = 2560;

export type BgItem = { id: string; name: string; blob: Blob; thumb: string; accent: string; added: number };
export type BgSettings = {
  selectedId: string | null; // null = no background
  uiOpacity: number;         // 0.25 - 0.95  how solid the panels are
  blur: number;              // 0 - 24 px
  dim: number;               // 0 - 0.85     tint towards the theme colour
  matchAccent: boolean;      // use the photo's dominant colour as accent
};
export const defaultBg: BgSettings = { selectedId: null, uiOpacity: 0.62, blur: 0, dim: 0.35, matchAccent: false };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: "id" }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function dbAll(): Promise<Omit<BgItem, never>[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const r = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    r.onsuccess = () => resolve(r.result as any[]);
    r.onerror = () => reject(r.error);
  });
}
async function dbPut(item: BgItem) {
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
async function dbDelete(id: string) {
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/* ---------- Image processing ---------- */
function toHex(r: number, g: number, b: number) {
  return "#" + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}
function dominantAccent(bmp: ImageBitmap): string {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(bmp, 0, 0, 32, 32);
  const d = ctx.getImageData(0, 0, 32, 32).data;
  let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < d.length; i += 4) {
    const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
    const sat = mx === 0 ? 0 : (mx - mn) / mx;
    const weight = 0.05 + sat * sat; // favour colourful pixels over grey ones
    r += d[i] * weight; g += d[i + 1] * weight; b += d[i + 2] * weight; w += weight;
  }
  r /= w; g /= w; b /= w;
  // Keep the accent readable on dark and light UIs: lift it to a mid-brightness.
  const mx = Math.max(r, g, b);
  const lift = mx < 150 ? 150 / Math.max(mx, 1) : mx > 235 ? 235 / mx : 1;
  return toHex(r * lift, g * lift, b * lift);
}
async function processFile(file: File): Promise<BgItem> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
  const full = document.createElement("canvas");
  full.width = w; full.height = h;
  full.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  const blob: Blob = await new Promise((res, rej) => full.toBlob(b => b ? res(b) : rej(new Error("encode failed")), "image/jpeg", 0.9));
  const th = document.createElement("canvas");
  const ts = 120 / Math.max(w, h);
  th.width = Math.max(1, Math.round(w * ts)); th.height = Math.max(1, Math.round(h * ts));
  th.getContext("2d")!.drawImage(bmp, 0, 0, th.width, th.height);
  const accent = dominantAccent(bmp);
  bmp.close?.();
  return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: file.name, blob, thumb: th.toDataURL("image/jpeg", 0.7), accent, added: Date.now() };
}

/* ---------- Hook ---------- */
export function useBackground() {
  const [items, setItems] = useState<BgItem[]>([]);
  const [settings, setSettingsState] = useState<BgSettings>(() => {
    try { return { ...defaultBg, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; } catch { return defaultBg; }
  });
  const [url, setUrl] = useState<string>("");
  const [error, setError] = useState("");

  useEffect(() => { dbAll().then(all => setItems((all as BgItem[]).sort((a, b) => a.added - b.added))).catch(() => setError("Could not read saved photos.")); }, []);
  useEffect(() => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* ignore */ } }, [settings]);

  const selected = items.find(i => i.id === settings.selectedId) || null;
  useEffect(() => {
    if (!selected) { setUrl(""); return; }
    const u = URL.createObjectURL(selected.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [selected?.id]);

  const setSettings = useCallback((patch: Partial<BgSettings>) => setSettingsState(s => ({ ...s, ...patch })), []);

  const addFiles = useCallback(async (files: FileList | File[]) => {
    setError("");
    const added: BgItem[] = [];
    for (const f of Array.from(files)) {
      if (!f.type.startsWith("image/")) { setError(`"${f.name}" is not an image.`); continue; }
      try { const it = await processFile(f); await dbPut(it); added.push(it); }
      catch { setError(`Could not load "${f.name}".`); }
    }
    if (added.length) {
      setItems(prev => [...prev, ...added]);
      setSettingsState(s => ({ ...s, selectedId: added[added.length - 1].id }));
    }
  }, []);

  const remove = useCallback(async (id: string) => {
    try { await dbDelete(id); } catch { /* ignore */ }
    setItems(prev => prev.filter(i => i.id !== id));
    setSettingsState(s => s.selectedId === id ? { ...s, selectedId: null } : s);
  }, []);

  return { items, settings, setSettings, selected, url, active: !!selected && !!url, error, addFiles, remove };
}
export type BgApi = ReturnType<typeof useBackground>;

/* ---------- Layer behind the whole IDE ---------- */
export function BackgroundLayer({ bg }: { bg: BgApi }) {
  if (!bg.active) return null;
  const { blur, dim } = bg.settings;
  return <div className="bg-layer" aria-hidden>
    <div className="bg-img" style={{ backgroundImage: `url("${bg.url}")`, filter: blur ? `blur(${blur}px)` : undefined }} />
    <div className="bg-tint" style={{ opacity: dim }} />
  </div>;
}

/* ---------- Settings UI ---------- */
export function BackgroundSettings({ bg }: { bg: BgApi }) {
  const input = useRef<HTMLInputElement>(null);
  const { items, settings, setSettings, error } = bg;
  const [drag, setDrag] = useState(false);
  return <div className="theme-section bg-section"
    onDragOver={e => { e.preventDefault(); setDrag(true); }}
    onDragLeave={() => setDrag(false)}
    onDrop={e => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) void bg.addFiles(e.dataTransfer.files); }}>
    <label>Background Photos</label>
    <button className={drag ? "primary bg-add drag" : "primary bg-add"} onClick={() => input.current?.click()}><ImagePlus size={14} /> Add photos…</button>
    <input ref={input} type="file" accept="image/*" multiple hidden onChange={e => { if (e.target.files?.length) void bg.addFiles(e.target.files); e.target.value = ""; }} />
    {error && <div className="create-error">{error}</div>}
    <div className="bg-grid">
      <button className={!settings.selectedId ? "bg-thumb none selected" : "bg-thumb none"} title="No background" onClick={() => setSettings({ selectedId: null })}><Ban size={16} /><span>None</span></button>
      {items.map(it => <div key={it.id} className={settings.selectedId === it.id ? "bg-thumb selected" : "bg-thumb"} title={it.name} onClick={() => setSettings({ selectedId: it.id })}>
        <img src={it.thumb} alt={it.name} />
        <button className="bg-del" title="Remove photo" onClick={e => { e.stopPropagation(); void bg.remove(it.id); }}><X size={11} /></button>
      </div>)}
    </div>
    {items.length === 0 && <div className="hint">Add one or more photos (or drag them here). The photo is shown behind the editor, side panels and terminal.</div>}
    {bg.active && <div className="bg-controls">
      <label>Panel opacity — {Math.round(settings.uiOpacity * 100)}% <small>(lower = more photo)</small></label>
      <input type="range" min={25} max={95} value={Math.round(settings.uiOpacity * 100)} onChange={e => setSettings({ uiOpacity: Number(e.target.value) / 100 })} />
      <label>Photo dimming — {Math.round(settings.dim * 100)}%</label>
      <input type="range" min={0} max={85} value={Math.round(settings.dim * 100)} onChange={e => setSettings({ dim: Number(e.target.value) / 100 })} />
      <label>Blur — {settings.blur}px</label>
      <input type="range" min={0} max={24} value={settings.blur} onChange={e => setSettings({ blur: Number(e.target.value) })} />
      <label className="check"><input type="checkbox" checked={settings.matchAccent} onChange={e => setSettings({ matchAccent: e.target.checked })} /> Match accent colour to the photo</label>
    </div>}
  </div>;
}
