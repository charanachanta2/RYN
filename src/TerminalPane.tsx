import React, { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { Unicode11Addon } from "@xterm/addon-unicode11";
import { CanvasAddon } from "@xterm/addon-canvas";
import "@xterm/xterm/css/xterm.css";

const FONT = '"Cascadia Mono","Cascadia Code",Consolas,"DejaVu Sans Mono","Courier New",monospace';

const ansiDark = {
  black: "#1d1f21", red: "#ff6b6b", green: "#5fd38d", yellow: "#f2c94c", blue: "#6ea8fe", magenta: "#c792ea", cyan: "#56d4dd", white: "#d7dde5",
  brightBlack: "#6b7280", brightRed: "#ff8787", brightGreen: "#86efac", brightYellow: "#fde68a", brightBlue: "#93c5fd", brightMagenta: "#e0b3ff", brightCyan: "#7ee7ee", brightWhite: "#ffffff"
};
const ansiLight = {
  black: "#24292f", red: "#cf222e", green: "#116329", yellow: "#9a6700", blue: "#0969da", magenta: "#8250df", cyan: "#1b7c83", white: "#6e7781",
  brightBlack: "#57606a", brightRed: "#a40e26", brightGreen: "#1a7f37", brightYellow: "#7d4e00", brightBlue: "#218bff", brightMagenta: "#a475f9", brightCyan: "#3192aa", brightWhite: "#8c959f"
};

type Props = {
  terminalId: string | null;
  visible: boolean;
  height: number;
  themeKind: "dark" | "light";
  colors: { bg: string; text: string; accent: string };
  /** true while a background photo is shown: the terminal paints no solid background of its own */
  transparent: boolean;
  onExit: (id: string, code: number) => void;
};

export default function TerminalPane({ terminalId, visible, height, themeKind, colors, transparent, onExit }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const idRef = useRef<string | null>(null);
  const pendingRef = useRef<Map<string, string[]>>(new Map());
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  const fit = () => {
    const host = hostRef.current, term = termRef.current, f = fitRef.current;
    if (!host || !term || !f || host.clientWidth < 20 || host.clientHeight < 20) return;
    try {
      f.fit();
      const api = (window as any).ide;
      if (idRef.current) api?.resizeTerminal?.(idRef.current, term.cols, term.rows);
    } catch { /* ignore */ }
  };

  // Create the terminal once and keep it alive (hidden) when the panel is closed.
  useEffect(() => {
    const api = (window as any).ide;
    const term = new Terminal({
      fontFamily: FONT,
      fontSize: 13,
      lineHeight: 1,
      letterSpacing: 0,
      cursorBlink: true,
      cursorStyle: "bar",
      scrollback: 10000,
      allowTransparency: true,
      allowProposedApi: true,
      convertEol: false,
      macOptionIsMeta: true,
      windowsMode: false,
      drawBoldTextInBrightColors: true,
      customGlyphs: true,
      rightClickSelectsWord: true,
      theme: { background: "#000000" }
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(new WebLinksAddon((event, uri) => {
      if (event.ctrlKey || event.metaKey) {
        if (api?.openExternal) void api.openExternal(uri); else window.open(uri, "_blank");
      }
    }));
    const uni = new Unicode11Addon();
    term.loadAddon(uni);
    term.unicode.activeVersion = "11";

    term.open(hostRef.current!);
    // The canvas renderer draws block characters (QR codes) seamlessly and supports transparency.
    try { term.loadAddon(new CanvasAddon()); } catch { /* falls back to the DOM renderer */ }

    termRef.current = term;
    fitRef.current = fitAddon;

    // Keyboard: Ctrl+C copies when text is selected, otherwise it is sent to the shell as usual.
    term.attachCustomKeyEventHandler((e) => {
      if (e.type !== "keydown") return true;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "c" && term.hasSelection()) {
        void api?.copyText?.(term.getSelection());
        term.clearSelection();
        return false;
      }
      if (e.ctrlKey && e.shiftKey && k === "c") {
        void api?.copyText?.(term.getSelection());
        return false;
      }
      return true;
    });

    term.onData((d) => { if (idRef.current) api?.writeTerminal?.(idRef.current, d); });

    const offData = api?.onTerminalData?.((id: string, data: string) => {
      if (id === idRef.current) term.write(data);
      else {
        // Output can arrive before React has told us the new terminal id; keep it until then.
        const list = pendingRef.current.get(id) || [];
        list.push(data);
        pendingRef.current.set(id, list);
      }
    });
    const offExit = api?.onTerminalExit?.((id: string, code: number) => {
      if (id === idRef.current) {
        term.write(`\r\n\x1b[90m[process exited with code ${code} - press the restart button to open a new terminal]\x1b[0m\r\n`);
        idRef.current = null;
      }
      pendingRef.current.delete(id);
      onExitRef.current(id, code);
    });

    const ro = new ResizeObserver(() => fit());
    ro.observe(hostRef.current!);
    const onFonts = () => fit();
    (document as any).fonts?.ready?.then(onFonts);
    setTimeout(fit, 50);

    return () => {
      ro.disconnect();
      offData?.(); offExit?.();
      term.dispose();
      termRef.current = null; fitRef.current = null;
    };
  }, []);

  // Attach to a newly started shell.
  useEffect(() => {
    const term = termRef.current;
    if (!term) return;
    idRef.current = terminalId;
    if (!terminalId) return;
    term.reset();
    const queued = pendingRef.current.get(terminalId);
    if (queued) { queued.forEach((d) => term.write(d)); pendingRef.current.delete(terminalId); }
    requestAnimationFrame(() => { fit(); if (visible) term.focus(); });
  }, [terminalId]);

  // Theme colours (and transparency over a background photo).
  useEffect(() => {
    const term = termRef.current;
    if (!term) return;
    const ansi = themeKind === "light" ? ansiLight : ansiDark;
    const fg = colors.text;
    const accent = colors.accent;
    term.options.theme = {
      ...ansi,
      background: transparent ? "rgba(0,0,0,0)" : colors.bg,
      foreground: fg,
      cursor: accent,
      cursorAccent: transparent ? "#000000" : colors.bg,
      selectionBackground: accent + "66"
    };
    // Force a repaint so the canvas renderer picks up the new palette.
    try { term.refresh(0, term.rows - 1); } catch { /* ignore */ }
  }, [colors.bg, colors.text, colors.accent, themeKind, transparent]);

  // Re-fit and focus whenever the panel is shown or resized.
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => { fit(); termRef.current?.focus(); }, 30);
    return () => clearTimeout(t);
  }, [visible, height]);

  return <div className="xterm-wrap" style={{ display: visible ? undefined : "none" }} onClick={() => termRef.current?.focus()}>
    <div className="xterm-host" ref={hostRef} />
  </div>;
}
