import React,{useEffect,useMemo,useRef,useState} from "react";
import {FileCode2,Command as CmdIcon} from "lucide-react";

export type Cmd={id:string;label:string;hint?:string;group?:string;run:()=>void};
type Props={mode:"files"|"commands";files:string[];recent:string[];commands:Cmd[];onPickFile:(rel:string)=>void;onClose:()=>void};

/** Fuzzy match: every query character must appear in order. Higher score = better. -1 = no match. */
export function fuzzy(q:string,t:string):number{
 if(!q)return 0;
 const query=q.toLowerCase(),text=t.toLowerCase();
 let ti=0,score=0,streak=0;
 const base=text.lastIndexOf("/")+1;
 for(let qi=0;qi<query.length;qi++){
  const found=text.indexOf(query[qi],ti);
  if(found<0)return -1;
  const prev=found>0?text[found-1]:"/";
  const boundary=found===0||"/._- ".includes(prev);
  streak=found===ti&&qi>0?streak+1:0;
  score+=1+(boundary?6:0)+streak*4+(found>=base?3:0)-Math.min(found-ti,10)*0.15;
  ti=found+1;
 }
 // matching the file name itself beats matching folders
 if(text.slice(base).includes(query))score+=25;
 return score-t.length*0.02;
}

export default function CommandPalette({mode,files,recent,commands,onPickFile,onClose}:Props){
 const [query,setQuery]=useState(mode==="commands"?">":"");
 const [sel,setSel]=useState(0);
 const input=useRef<HTMLInputElement>(null);
 const list=useRef<HTMLDivElement>(null);
 const asCommands=query.startsWith(">");
 const q=asCommands?query.slice(1).trim():query.trim();

 const items=useMemo(()=>{
  if(asCommands){
   return commands.map(c=>({c,s:fuzzy(q,(c.group?c.group+": ":"")+c.label)})).filter(x=>x.s>=0).sort((a,b)=>b.s-a.s).slice(0,80).map(x=>({kind:"cmd" as const,cmd:x.c}));
  }
  if(!q){
   const rec=recent.filter(r=>files.includes(r)).slice(0,10);
   const rest=files.filter(f=>!rec.includes(f)).slice(0,40);
   return [...rec,...rest].map(f=>({kind:"file" as const,rel:f}));
  }
  return files.map(f=>({f,s:fuzzy(q,f)})).filter(x=>x.s>=0).sort((a,b)=>b.s-a.s).slice(0,60).map(x=>({kind:"file" as const,rel:x.f}));
 },[asCommands,q,files,recent,commands]);

 // focus the box now, and again next frame (the editor or terminal may grab focus as the dialog opens)
 useEffect(()=>{
  input.current?.focus();
  const id=requestAnimationFrame(()=>{input.current?.focus();input.current?.setSelectionRange(input.current.value.length,input.current.value.length);});
  return()=>cancelAnimationFrame(id);
 },[]);
 // Esc always closes, even if focus has wandered out of the box
 useEffect(()=>{
  const esc=(e:KeyboardEvent)=>{if(e.key==="Escape"){e.preventDefault();onClose();}};
  window.addEventListener("keydown",esc,true);return()=>window.removeEventListener("keydown",esc,true);
 },[onClose]);
 useEffect(()=>setSel(0),[query]);
 useEffect(()=>{(list.current?.children[sel] as HTMLElement|undefined)?.scrollIntoView({block:"nearest"});},[sel]);

 const choose=(i:number)=>{
  const it=items[i];if(!it)return;
  onClose();
  // let the palette close before running (some commands open dialogs)
  setTimeout(()=>{if(it.kind==="cmd")it.cmd.run();else onPickFile(it.rel);},0);
 };
 const key=(e:React.KeyboardEvent)=>{
  if((e.nativeEvent as any).isComposing)return;
  if(e.key==="ArrowDown"){e.preventDefault();setSel(s=>Math.min(items.length-1,s+1));}
  else if(e.key==="ArrowUp"){e.preventDefault();setSel(s=>Math.max(0,s-1));}
  else if(e.key==="Enter"){e.preventDefault();choose(sel);}
  else if(e.key==="Tab"){e.preventDefault();input.current?.focus();}
 };
 return <div className="palette-back" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
  <div className="palette" role="dialog" aria-modal="true" onKeyDown={key} aria-label={asCommands?"Command palette":"Go to file"}>
   <div className="palette-input">
    {asCommands?<CmdIcon size={15}/>:<FileCode2 size={15}/>}
    <input ref={input} value={query} onChange={e=>setQuery(e.target.value)} spellCheck={false} autoComplete="off" placeholder={asCommands?"Type a command…":"Go to file… (type > for commands)"}/>
   </div>
   <div className="palette-list" ref={list} onMouseDown={e=>e.preventDefault()}>
    {items.length===0&&<div className="palette-empty">{asCommands?"No matching commands":files.length?"No matching files":"Open a folder to search its files"}</div>}
    {items.map((it,i)=>it.kind==="cmd"
     ?<div key={it.cmd.id} className={i===sel?"pitem on":"pitem"} onMouseMove={()=>setSel(i)} onClick={()=>choose(i)}><span>{it.cmd.group&&<em>{it.cmd.group}: </em>}{it.cmd.label}</span>{it.cmd.hint&&<kbd>{it.cmd.hint}</kbd>}</div>
     :<div key={it.rel} className={i===sel?"pitem on":"pitem"} onMouseMove={()=>setSel(i)} onClick={()=>choose(i)}><span><FileCode2 size={13}/> <b>{it.rel.split("/").pop()}</b> <small>{it.rel.includes("/")?it.rel.slice(0,it.rel.lastIndexOf("/")):""}</small></span></div>)}
   </div>
  </div>
 </div>;
}
