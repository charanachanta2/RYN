import React,{useEffect,useRef,useState} from "react";
import {Sparkles,Send,Square,X,RotateCcw,ShieldCheck,History,Plus,KeyRound} from "lucide-react";

type Grant={read:boolean;edit:boolean;remove:boolean;commands:"off"|"ask"|"auto"};
type Status={hasKey:boolean;model:string;models:string[];roots:string[];grant:Grant;busy:boolean};
type Item={kind:"you"|"claude"|"tool"|"error";text:string;ok?:boolean;group?:string};
type Backup={id:string;group:string;time:number;label:string;source:string;restored:boolean};

const ALL:Grant={read:true,edit:true,remove:true,commands:"auto"};

export default function ClaudePanel({workspaceKey,onClose,hidden,onSwitch,onPrompt}:{workspaceKey:string;onClose:()=>void;hidden:boolean;onSwitch?:()=>void;onPrompt?:()=>void}){
 const api=(window as any).ide;
 const [status,setStatus]=useState<Status|null>(null);
 const [items,setItems]=useState<Item[]>([]);
 const [input,setInput]=useState("");
 const [key,setKey]=useState("");
 const [busy,setBusy]=useState(false);
 const [view,setView]=useState<"chat"|"access"|"history">("chat");
 const [backups,setBackups]=useState<Backup[]>([]);
 const [notice,setNotice]=useState("");
 const end=useRef<HTMLDivElement>(null);

 const refresh=async()=>{if(api?.claudeStatus)setStatus(await api.claudeStatus());};
 const loadBackups=async()=>{if(api?.backupList)setBackups(await api.backupList());};
 useEffect(()=>{const t=setTimeout(refresh,300);return()=>clearTimeout(t);},[workspaceKey,hidden]);
 useEffect(()=>{
   if(!api?.onClaudeEvent)return;
   void loadBackups();
   const off=api.onClaudeEvent((e:any)=>setItems(list=>[...list,e.type==="text"?{kind:"claude",text:e.text}:{kind:"tool",text:`${e.name.replace(/_/g," ")} ${e.target}${e.ok?"":" - "+e.error}`,ok:e.ok,group:e.group}]));
   const offBackup=api.onBackupChanged(loadBackups);
   return()=>{off();offBackup();};
 },[]);
 useEffect(()=>{end.current?.scrollIntoView({block:"end"});},[items,busy]);

 async function send(text=input){
   const message=text.trim();
   if(!message||busy||!status?.hasKey)return;
   onPrompt?.();
   setInput("");setBusy(true);setView("chat");setItems(l=>[...l,{kind:"you",text:message}]);
   try{const r=await api.claudeSend(message);if(!r.ok)setItems(l=>[...l,{kind:"error",text:r.error}]);}
   catch(e:any){setItems(l=>[...l,{kind:"error",text:String(e?.message||e)}]);}
   finally{setBusy(false);}
 }
 async function restore(target:{id?:string;group?:string}){
   const r=await api.backupRestore(target);
   setNotice(r.ok?"Restored.":r.error);setTimeout(()=>setNotice(""),5000);
   await loadBackups();
 }
 const grant=async(g:Grant)=>setStatus(await api.claudeSetGrant(g));
 const saveKey=async()=>{try{setStatus(await api.claudeSetKey(key));setKey("");}catch(e:any){setNotice(String(e?.message||e));}};
 const newChat=async()=>{if(busy)return;await api?.claudeReset?.();setItems([]);setView("chat");};

 const g=status?.grant;
 const full=!!g&&g.read&&g.edit&&g.remove&&g.commands==="auto";
 // The undo button sits under the last tool line of each request that changed something
 const undoable=new Set(backups.filter(b=>!b.restored).map(b=>b.group));
 const lastOf=(i:number)=>{const group=items[i].group;return !!group&&undoable.has(group)&&!items.slice(i+1).some(x=>x.group===group);};

 return <aside className={busy?"ai-panel claude working":"ai-panel claude"} style={hidden?{display:"none"}:undefined}>
  <div className="ai-head"><Sparkles size={18}/> Claude {status?.hasKey&&<span className="connected">●</span>}
   <button className="head-btn push" title="New chat" onClick={newChat}><Plus size={15}/></button>
   <button className={view==="access"?"head-btn on":"head-btn"} title="Access and key" onClick={()=>setView(view==="access"?"chat":"access")}><ShieldCheck size={15}/></button>
   <button className={view==="history"?"head-btn on":"head-btn"} title="Restore changes" onClick={()=>{setView(view==="history"?"chat":"history");void loadBackups();}}><History size={15}/></button>
   {onSwitch&&<button className="head-btn" title="Ask LocalGPT a question instead (uses a LocalGPT API key)" onClick={onSwitch}>LocalGPT</button>}
   <button className="head-btn" title="Close" onClick={onClose}><X size={14}/></button>
  </div>
  {notice&&<div className="create-error">{notice}</div>}
  <div className="messages">
   {!api?.claudeStatus&&<div className="hint">Available in the desktop app.</div>}
   {status&&(view==="access"||!status.hasKey)&&view!=="history"&&<div className="claude-box">
     <b><KeyRound size={13}/> Claude API key</b>
     <p>{status.hasKey?"A key is saved, encrypted on this PC.":"Create one at console.anthropic.com. API use is billed separately from the Claude app."}</p>
     <input className="search" type="password" placeholder={status.hasKey?"Paste a new key to replace it":"Paste your API key"} value={key} onChange={e=>setKey(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void saveKey();}}/>
     <div className="tool-actions"><button onClick={saveKey} disabled={!key.trim()}>Save key</button>{status.hasKey&&<button onClick={async()=>setStatus(await api.claudeSetKey(""))}>Remove</button>}</div>
     <label>Model</label>
     <select className="search" value={status.model} disabled={busy} onChange={async e=>{setStatus(await api.claudeSetModel(e.target.value));setItems([]);}}>{status.models.map(m=><option key={m} value={m}>{m}</option>)}</select>
   </div>}
   {status&&g&&view==="access"&&<div className="claude-box">
     <b><ShieldCheck size={13}/> Access for this folder</b>
     {!status.roots.length?<p>Open a folder first.</p>:<>
      <p className="path">{status.roots.join(", ")}</p>
      <label className="check"><input type="checkbox" checked={g.read} onChange={e=>grant({...g,read:e.target.checked})}/> Read files</label>
      <label className="check"><input type="checkbox" checked={g.edit} disabled={!g.read} onChange={e=>grant({...g,edit:e.target.checked})}/> Create and edit</label>
      <label className="check"><input type="checkbox" checked={g.remove} disabled={!g.edit} onChange={e=>grant({...g,remove:e.target.checked})}/> Delete</label>
      <label>Terminal commands</label>
      <select className="search" value={g.commands} disabled={!g.read} onChange={e=>grant({...g,commands:e.target.value as Grant["commands"]})}><option value="off">Off</option><option value="ask">Ask me each time</option><option value="auto">Run without asking (risky ones still ask)</option></select>
     </>}
   </div>}
   {view==="history"&&<div>
     <div className="set-title">Changes made by AI</div>
     {!backups.length&&<div className="hint">Nothing yet.</div>}
     {backups.map(b=><div key={b.id} className="backup"><span><b>{b.label}</b><small>{b.source} · {new Date(b.time).toLocaleString()}</small></span>{b.restored?<small>restored</small>:<button onClick={()=>restore({id:b.id})}><RotateCcw size={12}/> Restore</button>}</div>)}
   </div>}
   {view==="chat"&&status?.hasKey&&<>
     {status.roots.length>0&&!status.grant.read&&<div className="claude-box"><b>Allow once for this folder</b><p>Lets Claude read, create, edit, delete and run commands here without asking each time. Risky commands still ask.</p><div className="tool-actions"><button onClick={()=>grant(ALL)}>Allow all</button><button onClick={()=>setView("access")}>Choose</button></div></div>}
     {!items.length&&<div className="welcome"><Sparkles size={32}/><h3>Hi, I'm Claude</h3><p>{status.roots.length?"What do you need?":"Open a folder (Ctrl+K Ctrl+O), then tell me what you need."}</p><div className="chips"><button onClick={()=>send("Look through this project and tell me what it does.")}>Explain project</button><button onClick={()=>send("Find bugs in the file I have open.")}>Find bugs</button></div></div>}
     {items.map((m,i)=>m.kind==="tool"?<div key={i}><div className={m.ok?"tool-line":"tool-line bad"} title={m.text}>{m.ok?"✓":"✗"} {m.text}</div>{lastOf(i)&&<button className="undo" disabled={busy} onClick={()=>restore({group:m.group})}><RotateCcw size={12}/> Undo all changes from this request</button>}</div>:<div key={i} className={m.kind==="you"?"msg user":"msg"}><b>{m.kind==="you"?"You":m.kind==="claude"?"Claude":"Problem"}</b><pre>{m.text}</pre></div>)}
     {busy&&<div className="thinking"><Sparkles size={14}/><span>Claude is working</span><i className="dots"><i/><i/><i/></i></div>}
   </>}
   <div ref={end}/>
  </div>
  {full&&view==="chat"&&<div className="full-access">Full access on for this folder</div>}
  <div className="composer"><textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void send();}}} placeholder={status?.hasKey?"What do you need?":"Add your API key first"}/>{busy?<button title="Stop" onClick={()=>api.claudeStop()}><Square size={15}/></button>:<button title="Send" onClick={()=>send()}><Send size={17}/></button>}</div>
 </aside>
}
