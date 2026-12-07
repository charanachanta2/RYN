import React,{useEffect,useRef,useState} from "react";
import {RotateCw,ExternalLink,X,Smartphone,Tablet,Monitor,Maximize,Square,Trash2,ChevronUp,ChevronDown,Radio} from "lucide-react";

export type LiveState={running:boolean;port:number;root:string;url:string};
export type LiveLog={level:string;text:string;page:string;time:number};
type Props={
  state:LiveState;path:string;onPath:(p:string)=>void;logs:LiveLog[];onClearLogs:()=>void;
  onStop:()=>void;onClose:()=>void;onOpenExternal:(url:string)=>void;width:number;onResizeStart:(e:React.MouseEvent)=>void;
};

const DEVICES=[
  {id:"fit",label:"Fit",icon:Maximize,w:0},
  {id:"phone",label:"Phone 375",icon:Smartphone,w:375},
  {id:"tablet",label:"Tablet 768",icon:Tablet,w:768},
  {id:"desktop",label:"Desktop 1280",icon:Monitor,w:1280},
];

/** The Live Server preview: your page, running inside RYN, with its console output underneath. */
export default function LivePreview({state,path,onPath,logs,onClearLogs,onStop,onClose,onOpenExternal,width,onResizeStart}:Props){
 const [device,setDevice]=useState("fit");
 const [draft,setDraft]=useState(path);
 const [nonce,setNonce]=useState(0);
 const [consoleOpen,setConsoleOpen]=useState(true);
 const [filter,setFilter]=useState<"all"|"error"|"warn">("all");
 const listRef=useRef<HTMLDivElement>(null);
 useEffect(()=>setDraft(path),[path]);
 useEffect(()=>{const el=listRef.current;if(el)el.scrollTop=el.scrollHeight;},[logs.length,consoleOpen]);

 const errors=logs.filter(l=>l.level==="error").length;
 const warns=logs.filter(l=>l.level==="warn").length;
 const shown=logs.filter(l=>filter==="all"||(filter==="error"?l.level==="error":l.level==="warn"||l.level==="error"));
 const w=DEVICES.find(d=>d.id===device)!.w;
 const full=state.running?state.url+(path.startsWith("/")?path:"/"+path):"";
 const go=()=>{const p=draft.trim()||"/";onPath(p.startsWith("/")?p:"/"+p);setNonce(n=>n+1);};

 return <div className="preview" style={{width}}>
  <div className="preview-resize" onMouseDown={onResizeStart} title="Drag to resize"/>
  <div className="preview-bar">
   <span className={state.running?"live-dot on":"live-dot"} title={state.running?`Serving on port ${state.port}`:"Server is off"}><Radio size={13}/></span>
   <input value={draft} spellCheck={false} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")go();}} aria-label="Page path"/>
   <button title="Reload" onClick={()=>setNonce(n=>n+1)} disabled={!state.running}><RotateCw size={14}/></button>
   <button title="Open in your browser" onClick={()=>full&&onOpenExternal(full)} disabled={!state.running}><ExternalLink size={14}/></button>
   <button title="Stop the server" onClick={onStop} disabled={!state.running}><Square size={13}/></button>
   <button title="Close preview (server keeps running)" onClick={onClose}><X size={14}/></button>
  </div>
  <div className="preview-devices">
   {DEVICES.map(d=>{const I=d.icon;return <button key={d.id} className={device===d.id?"on":""} title={d.label} onClick={()=>setDevice(d.id)}><I size={13}/>{d.id==="fit"?" Fit":""}</button>;})}
   <small>{state.running?`127.0.0.1:${state.port}`:"stopped"}</small>
  </div>
  <div className="preview-frame">
   {state.running
    ?<iframe key={nonce} title="Live preview" src={full} style={w?{width:w,maxWidth:"100%"}:{width:"100%"}} sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-pointer-lock"/>
    :<div className="preview-empty"><Radio size={26}/><p>The Live Server is off.</p><small>Click “Go Live” to preview your HTML, CSS and JavaScript here. It updates as you type.</small></div>}
  </div>
  <div className={consoleOpen?"console open":"console"}>
   <div className="console-head" onClick={()=>setConsoleOpen(v=>!v)}>
    {consoleOpen?<ChevronDown size={13}/>:<ChevronUp size={13}/>}<b>Console</b>
    {errors>0&&<em className="cnt err">{errors}</em>}{warns>0&&<em className="cnt warn">{warns}</em>}
    <span className="push"/>
    {consoleOpen&&<span className="console-tools" onClick={e=>e.stopPropagation()}>
     <select value={filter} onChange={e=>setFilter(e.target.value as any)} aria-label="Filter console"><option value="all">All</option><option value="warn">Warnings + errors</option><option value="error">Errors</option></select>
     <button title="Clear console" onClick={onClearLogs}><Trash2 size={12}/></button>
    </span>}
   </div>
   {consoleOpen&&<div className="console-list" ref={listRef}>
    {shown.length===0&&<div className="console-empty">Output from console.log() and errors in your page appear here.</div>}
    {shown.map((l,i)=><div key={l.time+"-"+i} className={"cl "+l.level}><span className="t">{new Date(l.time).toLocaleTimeString()}</span><pre>{l.text}</pre></div>)}
   </div>}
  </div>
 </div>;
}
