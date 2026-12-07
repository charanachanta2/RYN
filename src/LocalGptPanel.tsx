import React,{useEffect,useRef,useState} from "react";
import {Cpu,Send,Square,X,Plus,KeyRound,Settings2,User,ChevronDown,ChevronRight} from "lucide-react";
import AccountPanel from "./AccountPanel";

type Status={hasKey:boolean;endpoint:string;customEndpoint:boolean;model:string;models:string[];reachable:boolean;note:string;busy:boolean};
type Item={kind:"you"|"ai"|"error";text:string};

// Ask LocalGPT questions with a LocalGPT API key. Questions only: it cannot see or change your files.
export default function LocalGptPanel({hidden,onClose,onSwitch,onPrompt}:{hidden:boolean;onClose:()=>void;onSwitch:()=>void;onPrompt?:()=>void}){
 const api=(window as any).ide;
 const [status,setStatus]=useState<Status|null>(null);
 const [items,setItems]=useState<Item[]>([]);
 const [input,setInput]=useState("");
 const [key,setKey]=useState("");
 const [address,setAddress]=useState("");
 const [busy,setBusy]=useState(false);
 const [settings,setSettings]=useState(false);
 const [notice,setNotice]=useState("");
 const [account,setAccount]=useState<{signedIn:boolean;user:{username:string}|null}|null>(null);
 const [showAccount,setShowAccount]=useState(false);
 useEffect(()=>{
   if(!api?.accountStatus)return;
   api.accountStatus().then(setAccount).catch(()=>{});
   return api.onAccountChanged?.((s:any)=>setAccount(s));
 },[]);
 const end=useRef<HTMLDivElement>(null);

 const take=(s:Status)=>{setStatus(s);setAddress(s.customEndpoint?s.endpoint:"");};
 const refresh=async()=>{if(api?.localgptStatus)take(await api.localgptStatus());};
 const fail=(e:any)=>{setNotice(String(e?.message||e).replace(/^Error invoking remote method '[^']*': (Error: )?/,""));setTimeout(()=>setNotice(""),6000);};

 useEffect(()=>{if(!hidden){const t=setTimeout(refresh,200);return()=>clearTimeout(t);}},[hidden]);
 useEffect(()=>{
   if(!api?.onLocalGptEvent)return;
   return api.onLocalGptEvent((e:any)=>{
     if(e.type!=="delta")return;
     setItems(list=>{const last=list[list.length-1];return last&&last.kind==="ai"?[...list.slice(0,-1),{kind:"ai",text:last.text+e.text}]:list;});
   });
 },[]);
 useEffect(()=>{end.current?.scrollIntoView({block:"end"});},[items,busy]);

 async function send(text=input){
   const message=text.trim();
   if(!message||busy||!status?.hasKey)return;
   onPrompt?.();
   setInput("");setBusy(true);setSettings(false);
   setItems(l=>[...l,{kind:"you",text:message},{kind:"ai",text:""}]);
   try{
     const r=await api.localgptSend(message);
     setItems(l=>{
       const last=l[l.length-1];
       const rest=last&&last.kind==="ai"&&!last.text?l.slice(0,-1):l; // drop the empty answer box
       return r.ok?rest:[...rest,{kind:"error",text:r.error}];
     });
   }catch(e:any){setItems(l=>[...l.filter((x,i)=>!(i===l.length-1&&x.kind==="ai"&&!x.text)),{kind:"error",text:String(e?.message||e)}]);}
   finally{setBusy(false);}
 }
 const saveKey=async()=>{try{take(await api.localgptSetKey(key));setKey("");setItems([]);}catch(e:any){fail(e);}};
 const saveAddress=async()=>{try{take(await api.localgptSetEndpoint(address));}catch(e:any){fail(e);}};
 const newChat=async()=>{if(busy)return;await api?.localgptReset?.();setItems([]);setSettings(false);};

 const showSettings=settings||!status?.hasKey;
 return <aside className="ai-panel" style={hidden?{display:"none"}:undefined}>
  <div className="ai-head"><Cpu size={18}/> LocalGPT {account?.signedIn&&account.user&&<span className="acct-chip" title={"Signed in as "+account.user.username}>{account.user.username}</span>}{status?.hasKey&&<span className={status.reachable?"connected":"connected off"} title={status.reachable?"LocalGPT is running":"Can't reach LocalGPT"}>●</span>}
   <button className="head-btn push" title="New chat" onClick={newChat}><Plus size={15}/></button>
   <button className={showSettings?"head-btn on":"head-btn"} title="API key and model" onClick={()=>setSettings(v=>!v)}><Settings2 size={15}/></button>
   <button className="head-btn" title="Work on your project with Claude instead" onClick={onSwitch}>Claude</button>
   <button className="head-btn" title="Close" onClick={onClose}><X size={14}/></button>
  </div>
  {notice&&<div className="create-error">{notice}</div>}
  <div className="messages">
   {!api?.localgptStatus&&<div className="hint">Available in the desktop app.</div>}
   {status&&showSettings&&<div className="claude-box">
     <b><KeyRound size={13}/> LocalGPT API key</b>
     <p>{status.hasKey?"A key is saved, encrypted on this PC.":"In LocalGPT open API keys, create a key with the Chat permission, and paste it here."}</p>
     <input className="search" type="password" placeholder={status.hasKey?"Paste a new key to replace it":"lgpt_..."} value={key} onChange={e=>setKey(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void saveKey();}}/>
     <div className="tool-actions"><button onClick={saveKey} disabled={!key.trim()}>Save key</button>{status.hasKey&&<button onClick={async()=>{try{take(await api.localgptSetKey(""));setItems([]);}catch(e:any){fail(e);}}}>Remove</button>}</div>
     {status.hasKey&&<>
      <label>Model</label>
      <select className="search" value={status.model} disabled={busy} onChange={async e=>{try{take(await api.localgptSetModel(e.target.value));}catch(x:any){fail(x);}}}>{status.models.map(m=><option key={m} value={m}>{m}</option>)}</select>
      <p>auto:code uses your coding model. "auto" lets LocalGPT choose for each question.</p>
     </>}
     <label>LocalGPT address</label>
     <input className="search" placeholder={status.customEndpoint?"":status.endpoint+" (found automatically)"} value={address} onChange={e=>setAddress(e.target.value)} onBlur={saveAddress} onKeyDown={e=>{if(e.key==="Enter")void saveAddress();}}/>
     {status.note&&<p>{status.note}</p>}
     {status.hasKey&&!status.reachable&&<p>Can't reach LocalGPT. Start it, then reopen this panel.</p>}
     <p>Questions only: LocalGPT sees what you type here, never your files.</p>
   </div>}
   {status&&showSettings&&<div className="claude-box">
     <b className="acct-toggle" role="button" tabIndex={0} onClick={()=>setShowAccount(v=>!v)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" ")setShowAccount(v=>!v);}}>{showAccount||account?.signedIn?<ChevronDown size={13}/>:<ChevronRight size={13}/>}<User size={13}/> LocalGPT account <em>(optional)</em></b>
     {!(showAccount||account?.signedIn)&&<p>{account&&!account.signedIn?"Sign in only if you want LocalGPT apps to work with RYN, for example saving files into your folder. You can use RYN and this panel without signing in.":"Loading…"}</p>}
     {(showAccount||account?.signedIn)&&<AccountPanel embedded/>}
   </div>}
   {status?.hasKey&&!showSettings&&<>
     {!items.length&&<div className="welcome"><Cpu size={32}/><h3>Ask LocalGPT</h3><p>Ask a question. It runs on your computer and can't see your files, so paste any code you want help with.</p></div>}
     {items.map((m,i)=><div key={i} className={m.kind==="you"?"msg user":"msg"}><b>{m.kind==="you"?"You":m.kind==="ai"?"LocalGPT":"Problem"}</b><pre>{m.text||(busy&&i===items.length-1?"…":"")}</pre></div>)}
   </>}
   <div ref={end}/>
  </div>
  <div className="composer"><textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void send();}}} placeholder={status?.hasKey?"Ask a question":"Add your API key first"}/>{busy?<button title="Stop" onClick={()=>api.localgptStop()}><Square size={15}/></button>:<button title="Send" onClick={()=>send()}><Send size={17}/></button>}</div>
 </aside>
}
