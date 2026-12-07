import React,{useEffect,useRef,useState} from "react";
import {CaseSensitive,Regex,WholeWord,ChevronDown,ChevronRight} from "lucide-react";

type Match={line:number;col:number;text:string};
type Result={file:string;matches:Match[]};
type Props={root:string;onOpen:(rel:string,line:number,col:number)=>void;onSearched:()=>void;focusToken:number};

function highlight(text:string,q:string,opts:{regex:boolean;caseSensitive:boolean;wholeWord:boolean}){
 try{
  let src=opts.regex?q:q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  if(opts.wholeWord)src=`\\b(?:${src})\\b`;
  const m=new RegExp(src,opts.caseSensitive?"":"i").exec(text);
  if(!m||!m[0])return <>{text}</>;
  return <>{text.slice(0,m.index)}<mark>{m[0]}</mark>{text.slice(m.index+m[0].length)}</>;
 }catch{return <>{text}</>;}
}

/** Search in Files: looks inside every file of the open folder. */
export default function SearchPanel({root,onOpen,onSearched,focusToken}:Props){
 const api=(window as any).ide;
 const [q,setQ]=useState("");
 const [include,setInclude]=useState("");
 const [opts,setOpts]=useState({caseSensitive:false,wholeWord:false,regex:false});
 const [res,setRes]=useState<Result[]|null>(null);
 const [truncated,setTruncated]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [closed,setClosed]=useState<Record<string,boolean>>({});
 const input=useRef<HTMLInputElement>(null);
 const seq=useRef(0);

 useEffect(()=>{input.current?.focus();input.current?.select();},[focusToken]);
 useEffect(()=>{
  if(!q.trim()||!root||!api?.searchText){setRes(null);setBusy(false);setError("");return;}
  const id=++seq.current;
  setBusy(true);
  const t=setTimeout(async()=>{
   try{
    const r=await api.searchText("s"+id,root,q,{...opts,include});
    if(id!==seq.current)return;
    setRes(r.results);setTruncated(!!r.truncated);setError(r.error||"");setBusy(false);
    if(!r.error)onSearched();
   }catch(e:any){if(id===seq.current){setError(String(e?.message||e));setBusy(false);}}
  },350);
  return()=>clearTimeout(t);
 },[q,include,opts.caseSensitive,opts.wholeWord,opts.regex,root]);

 const total=(res||[]).reduce((a,r)=>a+r.matches.length,0);
 const tog=(k:keyof typeof opts,Icon:any,title:string)=><button className={opts[k]?"opt on":"opt"} title={title} aria-pressed={opts[k]} onClick={()=>setOpts(o=>({...o,[k]:!o[k]}))}><Icon size={14}/></button>;
 return <>
  <div className="side-head">SEARCH</div>
  {!root&&<div className="hint">Open a folder (Ctrl+K Ctrl+O) to search inside its files. Ctrl+P finds files by name.</div>}
  <div className="search-box">
   <input ref={input} className="search" placeholder="Search in files…" value={q} onChange={e=>setQ(e.target.value)} disabled={!root}/>
   <span className="opts">{tog("caseSensitive",CaseSensitive,"Match case")}{tog("wholeWord",WholeWord,"Whole word")}{tog("regex",Regex,"Regular expression")}</span>
  </div>
  <input className="search small" placeholder="Files to include, e.g. *.js, src/**" value={include} onChange={e=>setInclude(e.target.value)} disabled={!root}/>
  {busy&&<div className="hint">Searching…</div>}
  {error&&<div className="create-error">{error}</div>}
  {res&&!busy&&!error&&<div className="hint">{total?`${total}${truncated?"+":""} result${total===1?"":"s"} in ${res.length} file${res.length===1?"":"s"}`:"No results"}</div>}
  {(res||[]).map(r=>{
   const shut=closed[r.file];
   return <div key={r.file}>
    <div className="sr-file" onClick={()=>setClosed(c=>({...c,[r.file]:!c[r.file]}))} title={r.file}>{shut?<ChevronRight size={13}/>:<ChevronDown size={13}/>}<b>{r.file.split("/").pop()}</b><small>{r.file.includes("/")?r.file.slice(0,r.file.lastIndexOf("/")):""}</small><em>{r.matches.length}</em></div>
    {!shut&&r.matches.map(m=><div key={m.line+":"+m.col} className="sr-line" onClick={()=>onOpen(r.file,m.line,m.col)} title={`${r.file}:${m.line}`}><span className="ln">{m.line}</span><span className="tx">{highlight(m.text.trim(),q,opts)}</span></div>)}
   </div>;
  })}
 </>;
}
