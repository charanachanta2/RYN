import React from "react";
import Switch from "./Switch";
import {Prefs,FONTS,defaultPrefs} from "./prefs";
import {themes} from "./themes";

type Props={
  prefs:Prefs;setPref:<K extends keyof Prefs>(k:K,v:Prefs[K])=>void;resetPrefs:()=>void;
  autoSave:boolean;setAutoSave:(v:boolean)=>void;formatOnSave:boolean;setFormatOnSave:(v:boolean)=>void;
  onShowLegal:(d:"privacy"|"terms")=>void;onResetProgress:()=>void;onForgetSession:()=>void;
};

const Row=({label,children}:{label:string;children:React.ReactNode})=><div className="set-row"><span>{label}</span><div>{children}</div></div>;

/** The customisation controls shown at the top of Settings. */
export default function SettingsExtras({prefs:p,setPref,resetPrefs,autoSave,setAutoSave,formatOnSave,setFormatOnSave,onShowLegal,onResetProgress,onForgetSession}:Props){
 return <>
  <div className="set-title">Saving</div>
  <div className="set-row switch-row"><Switch checked={autoSave} onChange={setAutoSave} label="Auto Save"/></div>
  <div className="hint small">Saves your files about half a second after you stop typing, and when you switch to another window. Also in the title bar and the File menu.</div>
  <div className="set-row switch-row"><Switch checked={formatOnSave} onChange={setFormatOnSave} label="Format on save (Prettier)"/></div>

  <div className="set-title">Editor</div>
  <Row label="Font"><select value={p.fontFamily} onChange={e=>setPref("fontFamily",e.target.value)}>{FONTS.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></Row>
  <Row label={`Font size · ${p.fontSize}px`}><input type="range" min={10} max={28} value={p.fontSize} onChange={e=>setPref("fontSize",Number(e.target.value))}/></Row>
  <Row label={`Line height · ${p.lineHeight.toFixed(1)}`}><input type="range" min={12} max={22} value={Math.round(p.lineHeight*10)} onChange={e=>setPref("lineHeight",Number(e.target.value)/10)}/></Row>
  <Row label="Tab size"><select value={p.tabSize} onChange={e=>setPref("tabSize",Number(e.target.value))}>{[2,3,4,8].map(n=><option key={n} value={n}>{n} spaces</option>)}</select></Row>
  <Row label="Line numbers"><select value={p.lineNumbers} onChange={e=>setPref("lineNumbers",e.target.value as any)}><option value="on">On</option><option value="relative">Relative</option><option value="off">Off</option></select></Row>
  <Row label="Cursor"><select value={p.cursorStyle} onChange={e=>setPref("cursorStyle",e.target.value as any)}><option value="line">Line</option><option value="block">Block</option><option value="underline">Underline</option></select></Row>
  <Row label="Cursor animation"><select value={p.cursorBlinking} onChange={e=>setPref("cursorBlinking",e.target.value as any)}><option value="smooth">Smooth</option><option value="blink">Blink</option><option value="phase">Phase</option><option value="expand">Expand</option><option value="solid">Solid</option></select></Row>
  <Row label="Show whitespace"><select value={p.whitespace} onChange={e=>setPref("whitespace",e.target.value as any)}><option value="selection">In selection</option><option value="none">Never</option><option value="all">Always</option></select></Row>
  <div className="set-row switch-row"><Switch checked={p.wordWrap==="on"} onChange={v=>setPref("wordWrap",v?"on":"off")} label="Word wrap"/></div>
  <div className="set-row switch-row"><Switch checked={p.ligatures} onChange={v=>setPref("ligatures",v)} label="Font ligatures"/></div>
  <div className="set-row switch-row"><Switch checked={p.bracketColors} onChange={v=>setPref("bracketColors",v)} label="Colour matching brackets"/></div>
  <div className="set-row switch-row"><Switch checked={p.indentGuides} onChange={v=>setPref("indentGuides",v)} label="Indent guides"/></div>
  <div className="set-row switch-row"><Switch checked={p.stickyScroll} onChange={v=>setPref("stickyScroll",v)} label="Sticky scroll"/></div>
  <div className="set-row switch-row"><Switch checked={p.smoothScroll} onChange={v=>setPref("smoothScroll",v)} label="Smooth scrolling"/></div>

  <div className="set-title">Colour</div>
  <Row label="Accent colour">
   <span className="accent-pick"><input type="color" value={p.accent||"#65a7ff"} onChange={e=>setPref("accent",e.target.value)} aria-label="Accent colour"/>{p.accent&&<button className="mini" onClick={()=>setPref("accent","")}>Use theme colour</button>}</span>
  </Row>
  <div className="hint small">Pick a theme from the title bar or the picture icon ({themes.length} themes).</div>

  <div className="set-title">Live Server</div>
  <div className="set-row switch-row"><Switch checked={p.liveOnType} onChange={v=>setPref("liveOnType",v)} label="Update preview while typing"/></div>
  <div className="hint small">Off: the preview updates when you save.</div>

  <div className="tool-actions"><button onClick={resetPrefs}>Reset editor settings</button></div>

  <div className="set-title">Privacy &amp; data</div>
  <div className="hint small">RYN keeps your code, progress and last session on this computer. There is no tracking and no sign-in needed to use the editor.</div>
  <div className="tool-actions">
   <button onClick={()=>onShowLegal("privacy")}>Privacy Policy</button>
   <button onClick={()=>onShowLegal("terms")}>Terms and Conditions</button>
  </div>
  <div className="tool-actions">
   <button onClick={onForgetSession}>Forget last session</button>
   <button onClick={onResetProgress}>Reset badges &amp; progress</button>
  </div>
 </>;
}
export {defaultPrefs};
