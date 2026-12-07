import React,{Suspense,lazy,useCallback,useEffect,useMemo,useRef,useState} from "react";
import AiPresence from "./AiPresence";
import Switch from "./Switch";
import BadgesPanel,{BadgeToasts,ProgressChip} from "./BadgesPanel";
import type {Cmd} from "./CommandPalette";
import type {LiveState,LiveLog} from "./LivePreview";
import WelcomeScreen from "./WelcomeScreen";
import SettingsExtras from "./SettingsExtras";
import {themes,themeVars,registerThemes,onColor} from "./themes";
import {usePrefs,useMonacoOptions} from "./prefs";
import {ProgressTracker,BadgeDef,emptyProgress} from "./progress";
import {LEGAL_VERSION} from "./legal";
import {useMcpBridge} from "./mcpBridge";
import {useBackground,BackgroundLayer,BackgroundSettings} from "./background";
import {
  FileCode2,Search,GitBranch,Play,Settings,TerminalSquare,Bot,ChevronDown,ChevronRight,
  Plus,Save,PanelLeft,Command,Send,Files,Boxes,Bug,MoreHorizontal,Palette,Maximize2,
  Minimize2, X, FolderOpen, Image as ImageIcon, RotateCcw, Monitor, Columns2, FilePlus, FolderPlus, RefreshCw, ChevronsDownUp, Folder, Copy, CheckCircle2, XCircle, Plug, Sparkles, Trophy, Radio
} from "lucide-react";

// Everything below is split into separate files that load in the background after the window is already showing,
// so the first screen appears quickly. Each one renders nothing until its code arrives (a few milliseconds).
const lz=(load:()=>Promise<{default:React.ComponentType<any>}>)=>{
  const C=lazy(load);
  return (props:any)=><Suspense fallback={null}><C {...props}/></Suspense>;
};
const TerminalPane=lz(()=>import("./TerminalPane"));
const AiTerminal=lz(()=>import("./AiTerminal"));
const McpPanel=lz(()=>import("./McpPanel"));
const ClaudePanel=lz(()=>import("./ClaudePanel"));
const LocalGptPanel=lz(()=>import("./LocalGptPanel"));
const LegalModal=lz(()=>import("./LegalModal"));
const CommandPalette=lz(()=>import("./CommandPalette"));
const SearchPanel=lz(()=>import("./SearchPanel"));
const LivePreview=lz(()=>import("./LivePreview"));

// Monaco is large: it loads the first time a file is shown, so the window opens straight away.
const Editor=lazy(()=>import("./EditorImpl"));

// Prettier and its plugins are loaded only when you format something.
const prettierPlugins:Record<string,{parser:string;load:()=>Promise<any[]>}>={
  javascript:{parser:"babel",load:async()=>[await import("prettier/plugins/babel"),await import("prettier/plugins/estree")]},
  typescript:{parser:"typescript",load:async()=>[await import("prettier/plugins/typescript"),await import("prettier/plugins/estree")]},
  json:{parser:"json",load:async()=>[await import("prettier/plugins/babel"),await import("prettier/plugins/estree")]},
  css:{parser:"css",load:async()=>[await import("prettier/plugins/postcss")]},
  scss:{parser:"scss",load:async()=>[await import("prettier/plugins/postcss")]},
  less:{parser:"less",load:async()=>[await import("prettier/plugins/postcss")]},
  html:{parser:"html",load:async()=>[await import("prettier/plugins/html")]},
  markdown:{parser:"markdown",load:async()=>[await import("prettier/plugins/markdown")]},
  yaml:{parser:"yaml",load:async()=>[await import("prettier/plugins/yaml")]},
  graphql:{parser:"graphql",load:async()=>[await import("prettier/plugins/graphql")]}
};

// Drag a divider: one update per animation frame, cursor locked, iframes/terminal can't swallow the mouse.
function dragDivider(e:React.MouseEvent,cursor:string,onMove:(dx:number,dy:number)=>void,onDone?:()=>void){
  e.preventDefault();
  const sx=e.clientX,sy=e.clientY;let raf=0,lx=sx,ly=sy;
  document.body.classList.add("is-resizing");document.body.style.setProperty("--resize-cursor",cursor);
  const move=(ev:MouseEvent)=>{lx=ev.clientX;ly=ev.clientY;if(!raf)raf=requestAnimationFrame(()=>{raf=0;onMove(lx-sx,ly-sy);});};
  const up=()=>{
    window.removeEventListener("mousemove",move);window.removeEventListener("mouseup",up);window.removeEventListener("blur",up);
    if(raf)cancelAnimationFrame(raf);onMove(lx-sx,ly-sy);
    document.body.classList.remove("is-resizing");document.body.style.removeProperty("--resize-cursor");onDone&&onDone();
  };
  window.addEventListener("mousemove",move);window.addEventListener("mouseup",up);window.addEventListener("blur",up);
}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

type Node={name:string;type:"folder"|"file";children?:Node[];language?:string;content?:string;filePath?:string;savedContent?:string};
const initial:Node[]=[
 {name:"src",type:"folder",children:[
  {name:"main.py",type:"file",language:"python",content:'from flask import Flask\n\napp = Flask(__name__)\n\n@app.get("/")\ndef home():\n    return {"message": "Hello from RYN"}\n\nif __name__ == "__main__":\n    app.run(debug=True)\n'},
  {name:"config.py",type:"file",language:"python",content:"PORT = 5000\nDEBUG = True\n"},
  {name:"utils.js",type:"file",language:"javascript",content:'export function greet(name) {\n  return `Hello ${name}`;\n}\n'}
 ]},
 {name:"README.md",type:"file",language:"markdown",content:"# My Project\n\nBuilt with RYN.\n"},
 {name:"package.json",type:"file",language:"json",content:'{\n  "name": "my-project",\n  "version": "1.0.0"\n}\n'}
];

function App(){
 const [tree,setTree]=useState(initial);
 const [open,setOpen]=useState<Node[]>([]);
 const [active,setActive]=useState<Node|null>(null);
 const [bottom,setBottom]=useState(true);
 const [termTab,setTermTab]=useState<"shell"|"ai">("shell");
 const [aiRun,setAiRun]=useState<string|null>(null);
 const [sidebar,setSidebar]=useState(true);
 const [aiPanel,setAiPanel]=useState(true);
 const [aiProvider,setAiProviderState]=useState<"claude"|"localgpt">(()=>{try{return localStorage.getItem("ryn.aiProvider")==="localgpt"?"localgpt":"claude";}catch{return "claude";}});
 const setAiProvider=(p:"claude"|"localgpt")=>{setAiProviderState(p);try{localStorage.setItem("ryn.aiProvider",p);}catch{}};
 const [zen,setZen]=useState(false);
 const [activity,setActivity]=useState("explorer");
 const [workspaceRoot,setWorkspaceRoot]=useState("");
 const [workspaceRoots,setWorkspaceRoots]=useState<string[]>([]);
 const [workspaceName,setWorkspaceName]=useState("my-project");
 const [autoSave,setAutoSaveState]=useState(false);
 const [terminalId,setTerminalId]=useState<string|null>(null);
 const [terminalCwd,setTerminalCwd]=useState("");
 const [terminalHeight,setTerminalHeight]=useState(220);
 const [sidebarW,setSidebarW]=useState(()=>{try{return clamp(Number(localStorage.getItem("ryn-sidebar-w"))||245,180,560);}catch{return 245;}});
 const [aiW,setAiW]=useState(()=>{try{return clamp(Number(localStorage.getItem("ryn-ai-w"))||340,240,680);}catch{return 340;}});
 const bodyRef=useRef<HTMLDivElement>(null);
 const bg=useBackground();
 const [themeId,setThemeId]=useState("tokyo");
 const [expanded,setExpanded]=useState<Record<string,boolean>>({});
 const [rootOpen,setRootOpen]=useState(true);
 const [selectedFolder,setSelectedFolder]=useState<Node|null>(null);
 const [creating,setCreating]=useState<"file"|"folder"|null>(null);
 const [createName,setCreateName]=useState("");
 const [createError,setCreateError]=useState("");
 const [envInfo,setEnvInfo]=useState<any>(null);
 const [envTools,setEnvTools]=useState<any[]|null>(null);
 const [envLoading,setEnvLoading]=useState(false);
 const [toolOverrides,setToolOverrides]=useState<Record<string,string>>(()=>{try{return JSON.parse(localStorage.getItem("ryn-tool-paths")||"{}")}catch{return {}}});
 const terminalStarted=useRef(false);
 const terminalIdRef=useRef<string|null>(null);
 terminalIdRef.current=terminalId;
 const editorRef=useRef<any>(null);
 // Open tabs hold the same node objects as `active`; bump this to re-render after mutating one
 const [,setRevision]=useState(0);
 const touch=()=>setRevision(v=>v+1);
 const [mcpFollow,setMcpFollow]=useState(()=>localStorage.getItem("ryn-mcp-follow")!=="false");
 useEffect(()=>{localStorage.setItem("ryn-mcp-follow",String(mcpFollow));},[mcpFollow]);
 const [formatOnSave,setFormatOnSave]=useState(()=>localStorage.getItem("ryn-format-on-save")==="true");
 const [extensionQuery,setExtensionQuery]=useState("");
 const [prettierEnabled,setPrettierEnabled]=useState(()=>localStorage.getItem("ryn-prettier-enabled")!=="false");


 // ---------- progress (badges) ----------
 const ide=(window as any).ide;
 const trackerRef=useRef<ProgressTracker|null>(null);
 const [tracker,setTracker]=useState<ProgressTracker|null>(null);
 const [toasts,setToasts]=useState<{key:number;badge:BadgeDef}[]>([]);
 const onPrefChange=useCallback((k:string)=>{if(k!=="reset")trackerRef.current?.count("settingsChanged");},[]);
 const {prefs,set:setPref,reset:resetPrefs}=usePrefs(onPrefChange);
 const monacoOptions=useMonacoOptions(prefs);

 useEffect(()=>{
   let alive=true;
   (async()=>{
     let raw:any=null;
     try{raw=ide?.progressLoad?await ide.progressLoad():JSON.parse(localStorage.getItem("ryn-progress")||"null");}catch{}
     if(!alive)return;
     const t=new ProgressTracker(raw,{
       onUnlock:b=>setToasts(l=>[...l,{key:Date.now()+Math.random(),badge:b}]),
       onSave:d=>{try{if(ide?.progressSave)ide.progressSave(d);else localStorage.setItem("ryn-progress",JSON.stringify(d));}catch{}}
     });
     trackerRef.current=t;setTracker(t);t.check();
   })();
   const bye=()=>trackerRef.current?.flush();
   window.addEventListener("beforeunload",bye);
   return()=>{alive=false;window.removeEventListener("beforeunload",bye);};
 },[]);
 

 // ---------- session: reopen the last folder and tabs ----------
 const [sessionReady,setSessionReady]=useState(false);
 const [recentFolders,setRecentFolders]=useState<string[]>([]);
 const recentRef=useRef<string[]>([]);
 const [legalDoc,setLegalDoc]=useState<null|"privacy"|"terms">(null);
 const [legalFirstRun,setLegalFirstRun]=useState(false);
 const baseName=(p:string)=>p.split(/[\\/]/).filter(Boolean).pop()||p;

 function rememberFolder(root:string){
   const next=[root,...recentRef.current.filter(p=>p!==root)].slice(0,10);
   recentRef.current=next;setRecentFolders(next);
   ide?.sessionSave?.({recentFolders:next});
   trackerRef.current?.folder(root);
 }

 useEffect(()=>{
   (async()=>{
     if(!ide?.sessionLoad){setSessionReady(true);return;}
     let sess:any={};
     try{sess=(await ide.sessionLoad())||{};}catch{}
     setAutoSaveState(!!sess.autoSave);
     recentRef.current=Array.isArray(sess.recentFolders)?sess.recentFolders:[];setRecentFolders(recentRef.current);
     if(!sess.legal||sess.legal.version!==LEGAL_VERSION){setLegalFirstRun(true);setLegalDoc("privacy");}
     const w=sess.workspace;
     if(w&&Array.isArray(w.roots)&&w.roots.length){
       try{
         const [first,...others]=w.roots as string[];
         const next:Node[]=(await ide.readDir(first)).map((n:any)=>mapDiskNode(n,first));
         for(const r of others){try{next.push({name:baseName(r),type:"folder",children:(await ide.readDir(r)).map((n:any)=>mapDiskNode(n,r)),filePath:r});}catch{}}
         const paths:string[]=(w.openFiles||[]).slice(0,15);
         const loaded=await Promise.all(paths.map(async p=>{try{return nodeFromFile(p,await ide.readFile(p));}catch{return null;}}));
         const nodes=loaded.filter(Boolean) as Node[];
         setWorkspaceRoot(first);setWorkspaceRoots(w.roots);setWorkspaceName(w.name||baseName(first));setTree(next);
         setExpanded(Object.fromEntries((w.expanded||[]).map((k:string)=>[k,true])));
         setOpen(nodes);setActive(nodes.find(n=>n.filePath===w.activeFile)||nodes[nodes.length-1]||null);
       }catch{
         // The folder was moved or deleted: start fresh and forget it
         ide.sessionSave?.({workspace:null});
       }
     }
     setSessionReady(true);
   })();
 },[]);

 useEffect(()=>{
   if(!sessionReady||!ide?.sessionSave)return;
   const t=setTimeout(()=>{
     ide.sessionSave({workspace:workspaceRoot?{roots:workspaceRoots.length?workspaceRoots:[workspaceRoot],name:workspaceName,openFiles:open.filter(n=>n.filePath).map(n=>n.filePath),activeFile:active?.filePath||"",expanded:Object.keys(expanded).filter(k=>expanded[k]).slice(0,300)}:null});
   },400);
   return()=>clearTimeout(t);
 },[sessionReady,workspaceRoot,workspaceRoots,workspaceName,open,active,expanded]);

 function acceptLegal(){ide?.sessionSave?.({legal:{version:LEGAL_VERSION,at:Date.now()}});setLegalFirstRun(false);setLegalDoc(null);}

 // ---------- auto save ----------
 const autoSaveRef=useRef(false);autoSaveRef.current=autoSave;
 const openRef=useRef<Node[]>([]);openRef.current=open;
 const saveTimers=useRef(new Map<Node,any>());
 async function writeNode(n:Node){
   if(!n.filePath||n.savedContent===undefined||n.content===n.savedContent)return;
   const text=n.content||"";
   try{await ide.saveFile(n.filePath,text);n.savedContent=text;touch();trackerRef.current?.save();if(liveRef.current.running)ide.liveServerBuffer(n.filePath,null);}
   catch(e){console.error("Auto save failed",e);}
 }
 function scheduleAutoSave(n:Node){
   if(!autoSaveRef.current||!n.filePath)return;
   const m=saveTimers.current;clearTimeout(m.get(n));
   m.set(n,setTimeout(()=>{m.delete(n);void writeNode(n);},600));
 }
 function saveAllDirty(){for(const n of openRef.current)if(isDirty(n))void writeNode(n);}
 function setAutoSave(v:boolean){
   setAutoSaveState(v);autoSaveRef.current=v;
   ide?.sessionSave?.({autoSave:v});
   if(v)saveAllDirty();else{saveTimers.current.forEach(t=>clearTimeout(t));saveTimers.current.clear();}
 }
 useEffect(()=>{
   const f=()=>{if(autoSaveRef.current)saveAllDirty();};
   window.addEventListener("blur",f);return()=>window.removeEventListener("blur",f);
 },[]);

 // ---------- live server ----------
 const [live,setLive]=useState<LiveState>({running:false,port:0,root:"",url:""});
 const liveRef=useRef(live);liveRef.current=live;
 const [previewOpen,setPreviewOpen]=useState(false);
 const [previewPath,setPreviewPath]=useState("/");
 const [previewWidth,setPreviewWidth]=useState(()=>{try{return Math.max(280,Number(localStorage.getItem("ryn-preview-w"))||520);}catch{return 520;}});
 const [liveLogs,setLiveLogs]=useState<LiveLog[]>([]);
 const bufferTimers=useRef(new Map<Node,any>());
 useEffect(()=>{
   if(!ide?.liveServerState)return;
   ide.liveServerState().then(setLive).catch(()=>{});
   const off1=ide.onLiveServerState((st:LiveState)=>setLive(st));
   const off2=ide.onLiveServerLog((e:LiveLog)=>setLiveLogs(l=>[...l.slice(-299),e]));
   return()=>{off1?.();off2?.();};
 },[]);
 const dirOf=(p:string)=>p.replace(/\\/g,"/").replace(/\/[^/]*$/,"");
 const liveRoot=()=>workspaceRoot||(active?.filePath?dirOf(active.filePath):"");
 const relTo=(root:string,file:string)=>{const r=root.replace(/\\/g,"/").replace(/\/$/,""),f=file.replace(/\\/g,"/");return f.toLowerCase().startsWith(r.toLowerCase()+"/")?f.slice(r.length+1):null;};
 function previewPathFor(root:string){const rel=active?.filePath?relTo(root,active.filePath):null;return rel&&/\.html?$/i.test(rel)?"/"+rel.split("/").map(encodeURIComponent).join("/"):"/";}
 async function startLive(){
   if(!ide?.liveServerStart){alert("The Live Server needs the desktop app.");return;}
   const root=liveRoot();
   if(!root){alert("Open a folder, or save your HTML file first, then click Go Live.");return;}
   const r=await ide.liveServerStart(root,5500);
   if(!r.ok){alert("Could not start the Live Server.\n\n"+r.error);return;}
   trackerRef.current?.count("liveStarts");
   setLiveLogs([]);setPreviewPath(previewPathFor(root));setPreviewOpen(true);
   for(const n of open)if(n.filePath&&isDirty(n)&&relTo(root,n.filePath)!==null)ide.liveServerBuffer(n.filePath,n.content||"");
 }
 async function stopLive(){if(ide?.liveServerStop)await ide.liveServerStop();}
 async function toggleLive(){if(liveRef.current.running){await stopLive();setPreviewOpen(false);}else await startLive();}
 function pushLiveBuffer(n:Node){
   if(!liveRef.current.running||!n.filePath||!prefsRef.current.liveOnType)return;
   const m=bufferTimers.current;clearTimeout(m.get(n));
   m.set(n,setTimeout(()=>{m.delete(n);if(liveRef.current.running&&n.filePath)ide.liveServerBuffer(n.filePath,n.content||"");},/\.css$/i.test(n.filePath)?80:250));
 }
 const prefsRef=useRef(prefs);prefsRef.current=prefs;
 // When the active tab is an HTML page inside the served folder, the preview follows it
 useEffect(()=>{
   if(!live.running||!previewOpen||!active?.filePath)return;
   const rel=relTo(live.root,active.filePath);
   if(rel&&/\.html?$/i.test(rel))setPreviewPath("/"+rel.split("/").map(encodeURIComponent).join("/"));
 },[active,live.running]);
 // Opening a different folder stops a server that was serving the old one
 useEffect(()=>{if(liveRef.current.running&&workspaceRoot&&liveRef.current.root!==workspaceRoot)void stopLive();},[workspaceRoot]);
 const usedWidth=(skip:string)=>{
   let w=0;
   for(const sel of [".activity",".sidebar",".ai-panel",".preview"]){
     if(sel===skip)continue;
     document.querySelectorAll<HTMLElement>(sel).forEach(el=>{if(el.offsetParent)w+=el.offsetWidth;});
   }
   return w;
 };
 function startSideResize(e:React.MouseEvent){
   const startW=sidebarW;let cur=startW;const el=bodyRef.current;
   dragDivider(e,"col-resize",dx=>{cur=clamp(startW+dx,180,Math.max(180,Math.min(560,window.innerWidth-usedWidth(".sidebar")-320)));el?.style.setProperty("--side-w",cur+"px");},
     ()=>{setSidebarW(cur);try{localStorage.setItem("ryn-sidebar-w",String(cur));}catch{}});
 }
 function startAiResize(e:React.MouseEvent){
   const startW=aiW;let cur=startW;const el=bodyRef.current;
   dragDivider(e,"col-resize",dx=>{cur=clamp(startW-dx,240,Math.max(240,Math.min(680,window.innerWidth-usedWidth(".ai-panel")-320)));el?.style.setProperty("--ai-w",cur+"px");},
     ()=>{setAiW(cur);try{localStorage.setItem("ryn-ai-w",String(cur));}catch{}});
 }
 function startPreviewResize(e:React.MouseEvent){
   const startW=previewWidth;
   // never let the preview squeeze the editor below 320px
   const maxW=()=>Math.max(280,window.innerWidth-usedWidth(".preview")-320);
   dragDivider(e,"col-resize",dx=>setPreviewWidth(clamp(startW-dx,280,maxW())),
     ()=>setPreviewWidth(w=>{try{localStorage.setItem("ryn-preview-w",String(w));}catch{}return w;}));
 }
 // keep sizes sane when the window itself is resized or snapped
 useEffect(()=>{
   const fit=()=>{
     setTerminalHeight(h=>clamp(h,120,Math.max(120,window.innerHeight-260)));
     setPreviewWidth(w=>clamp(w,280,Math.max(280,window.innerWidth-usedWidth(".preview")-320)));
   };
   fit();let t:any;const on=()=>{clearTimeout(t);t=setTimeout(fit,80);};
   window.addEventListener("resize",on);return()=>{clearTimeout(t);window.removeEventListener("resize",on);};
 },[]);

 // ---------- git ----------
 const [gitInfo,setGitInfo]=useState<any>(null);
 const [commitMsg,setCommitMsg]=useState("");
 const [gitBusy,setGitBusy]=useState("");
 const refreshGit=useCallback(async()=>{
   if(!ide?.gitStatus||!workspaceRoot){setGitInfo(null);return;}
   try{setGitInfo(await ide.gitStatus(workspaceRoot));}catch{setGitInfo(null);}
 },[workspaceRoot]);
 useEffect(()=>{void refreshGit();},[workspaceRoot]);
 useEffect(()=>{if(activity==="git"&&sidebar)void refreshGit();},[activity,sidebar]);
 async function commitAll(){
   setGitBusy("Committing…");
   const r=await ide.gitCommit(workspaceRoot,commitMsg);
   setGitBusy(r.ok?"":r.error||"Commit failed");
   if(r.ok)setCommitMsg("");
   await refreshGit();
 }


 // Warm up the lazily loaded parts while the app is idle, so the first click on them is instant
 useEffect(()=>{
   const warm=()=>{void import("./CommandPalette");void import("./SearchPanel");void import("./TerminalPane");void import("./ClaudePanel");void import("./LocalGptPanel");void import("./AiTerminal");void import("./EditorImpl");};
   const id=(window as any).requestIdleCallback?(window as any).requestIdleCallback(warm,{timeout:2500}):setTimeout(warm,1200);
   return()=>{(window as any).cancelIdleCallback?(window as any).cancelIdleCallback(id):clearTimeout(id);};
 },[]);

 // ---------- palette, quick open, run ----------
 const [palette,setPalette]=useState<null|"files"|"commands">(null);
 const [quickFiles,setQuickFiles]=useState<string[]>([]);
 const quickMap=useRef(new Map<string,string>());
 const recentOpened=useRef<string[]>([]);
 const [searchFocus,setSearchFocus]=useState(0);
 const pendingReveal=useRef<{path:string;line:number;col:number}|null>(null);

 async function openPalette(mode:"files"|"commands"){
   trackerRef.current?.count("paletteUses");
   setPalette(mode);
   const roots=workspaceRoots.length?workspaceRoots:workspaceRoot?[workspaceRoot]:[];
   const map=new Map<string,string>();
   if(ide?.searchFiles&&roots.length){
     const lists=await Promise.all(roots.map(r=>ide.searchFiles(r).then((f:string[])=>({r,f})).catch(()=>({r,f:[] as string[]}))));
     for(const {r,f} of lists)for(const rel of f)map.set(roots.length>1&&r!==roots[0]?baseName(r)+"/"+rel:rel,r.replace(/\\/g,"/").replace(/\/$/,"")+"/"+rel);
   }else for(const n of flatten(tree))if(n.filePath)map.set(n.name,n.filePath);
   quickMap.current=map;setQuickFiles([...map.keys()]);
 }
 const paletteRecent=useMemo(()=>{
   if(!palette)return [] as string[];
   const rev=new Map<string,string>();for(const [k,v] of quickMap.current.entries())rev.set(v,k);
   return recentOpened.current.map(p=>rev.get(p)||"").filter(Boolean);
 },[palette,quickFiles]);
 const paletteCommands=useMemo(()=>palette?buildCommands():[],[palette]);
 async function openPath(abs:string,line?:number,col?:number){
   const norm=abs.replace(/\\/g,"/");
   let node=openRef.current.find(x=>x.filePath?.replace(/\\/g,"/")===norm);
   if(!node){
     try{node=nodeFromFile(norm,await ide.readFile(norm));}catch(e){alert("Could not open the file.\n\n"+String((e as any)?.message||e));return;}
     const created=node;setOpen(o=>o.some(x=>x.filePath===norm)?o:[...o,created]);
   }
   setActive(node);
   recentOpened.current=[norm,...recentOpened.current.filter(p=>p!==norm)].slice(0,20);
   if(line)pendingReveal.current={path:norm,line,col:col||1};
 }
 useEffect(()=>{
   const p=pendingReveal.current;
   if(!p||!active?.filePath||active.filePath.replace(/\\/g,"/")!==p.path)return;
   let tries=0;
   const timer=setInterval(()=>{
     const ed=editorRef.current;tries++;
     if(ed&&ed.getValue?.()===(active.content||"")){
       ed.revealLineInCenter(p.line);ed.setPosition({lineNumber:p.line,column:p.col});ed.focus();
       pendingReveal.current=null;clearInterval(timer);
     }else if(tries>80){pendingReveal.current=null;clearInterval(timer);}
   },50);
   return()=>clearInterval(timer);
 },[active]);

 const RUNNERS:Record<string,(f:string)=>string>={
   python:f=>`python "${f}"`,javascript:f=>`node "${f}"`,typescript:f=>`npx tsx "${f}"`,go:f=>`go run "${f}"`,
   java:f=>`java "${f}"`,php:f=>`php "${f}"`,shell:f=>`bash "${f}"`,powershell:f=>`powershell -File "${f}"`
 };
 async function runActive(){
   if(!active)return;
   if(active.language==="html"){if(!liveRef.current.running)await startLive();else setPreviewOpen(true);return;}
   const run=RUNNERS[active.language||""];
   if(!run){alert(`RYN does not know how to run ${active.language||"this"} files yet. Use the terminal below.`);return;}
   if(!active.filePath){alert("Save the file first (Ctrl+S), then run it.");return;}
   if(isDirty(active))await saveActive(false);
   trackerRef.current?.count("runs");
   setBottom(true);setTermTab("shell");
   if(!terminalIdRef.current)await startTerminal(workspaceRoot||dirOf(active.filePath));
   setTimeout(()=>{if(terminalIdRef.current)ide.writeTerminal(terminalIdRef.current,run(active.filePath!)+"\r");},300);
 }

 // Latest actions for keyboard shortcuts and menu commands (always the current closures)
 const lastRun=useRef<Record<string,number>>({});
 const actions=useRef<Record<string,()=>void>>({});
 actions.current={
   "quick-open":()=>void openPalette("files"),
   "command-palette":()=>void openPalette("commands"),
   "toggle-live-server":()=>void toggleLive(),
   "run-file":()=>void runActive(),
   "search-files":()=>{setActivity("search");setSidebar(true);setSearchFocus(v=>v+1);},
   "show-badges":()=>{setActivity("badges");setSidebar(true);},
 };
 // Menu accelerators and keydown can both report the same shortcut; run it once.
 const act=(name:string)=>{const now=Date.now();if(now-(lastRun.current[name]||0)<250)return;lastRun.current[name]=now;actions.current[name]?.();};

 const currentTheme=themes.find(t=>t.id===themeId)||themes[0];
 const extensions=[
   {id:"prettier",name:"Prettier - Code formatter",publisher:"Prettier",description:"Opinionated formatter for JavaScript, TypeScript, JSON, CSS, HTML, Markdown, YAML and GraphQL.",enabled:prettierEnabled},
   {id:"eslint",name:"ESLint",publisher:"Microsoft",description:"Linting integration placeholder.",enabled:true},
   {id:"python",name:"Python",publisher:"Microsoft",description:"Python language support. Use a Python formatter such as Black for formatting.",enabled:true},
   {id:"docker",name:"Docker",publisher:"Microsoft",description:"Dockerfile and container workflow support.",enabled:true},
   {id:"claude",name:"Claude",publisher:"RYN",description:"Claude assistant panel.",enabled:true}
 ];

 useEffect(()=>{localStorage.setItem("ryn-format-on-save",String(formatOnSave));},[formatOnSave]);
 useEffect(()=>{localStorage.setItem("ryn-prettier-enabled",String(prettierEnabled));},[prettierEnabled]);

 useEffect(()=>{
   const saved=localStorage.getItem("ryn-theme");
   if(saved&&themes.some(t=>t.id===saved))setThemeId(saved);
 },[]);

 const bgOn=bg.active;
 const bgAccent=bgOn&&bg.settings.matchAccent&&bg.selected?bg.selected.accent:"";
 useEffect(()=>{
   localStorage.setItem("ryn-theme",themeId);
   const root=document.documentElement;
   const vars:Record<string,string>={...themeVars[themeId]};
   if(prefs.accent)vars["--accent"]=prefs.accent;
   vars["--solid-bg"]=vars["--bg"];
   vars["--ui-pct"]=String(Math.round(bg.settings.uiOpacity*100));
   if(bgOn){
     // Make every surface translucent so the photo shows through the whole IDE (editor, panels, terminal).
     const pct=Math.round(bg.settings.uiOpacity*100);
     for(const k of ["--bg","--panel","--panel2","--input"])vars[k]=`color-mix(in srgb, ${vars[k]} ${pct}%, transparent)`;
     if(bgAccent)vars["--accent"]=bgAccent;
   }
   // readable text on top of the accent colour (status bar, primary buttons)
   vars["--on-accent"]=/^#[0-9a-f]{6}$/i.test(vars["--accent"])?onColor(vars["--accent"]):"#ffffff";
   Object.entries(vars).forEach(([k,v])=>root.style.setProperty(k,v));
   root.dataset.theme=themeId;
   root.classList.toggle("has-bg",bgOn);
 },[themeId,bgOn,bg.settings.uiOpacity,bgAccent,prefs.accent]);
 useEffect(()=>{tracker?.theme(themeId);},[themeId,tracker]);
 const termColors=useMemo(()=>({bg:themeVars[themeId]["--input"],text:themeVars[themeId]["--text"],accent:bgAccent||themeVars[themeId]["--accent"]}),[themeId,bgAccent]);

 async function stopTerminal(){
   const api=(window as any).ide;
   const tid=terminalIdRef.current;
   if(tid&&api?.stopTerminal)await api.stopTerminal(tid);
   setTerminalId(null);
   terminalStarted.current=false;
 }

 async function startTerminal(cwd?:string){
   const api=(window as any).ide;
   if(!api)return;
   const dir=(cwd||workspaceRoot||"").trim(); // empty = home folder
   if(terminalStarted.current && terminalCwd===dir)return;
   if(terminalStarted.current)await stopTerminal();
   setTerminalCwd(dir);
   terminalStarted.current=true;
   try{
     const id=await api.startTerminal(dir,100,30);
     setTerminalId(id);
   }catch(err){
     terminalStarted.current=false;
     setTerminalId(null);
     alert(`Failed to start terminal\n${String(err)}`);
   }
 }

 // Start the shell once the last session has been restored (so it opens in the right folder, only once),
 // and again whenever the folder changes or the panel is shown.
 useEffect(()=>{
   if(!sessionReady)return;
   if(workspaceRoot&&workspaceRoot!==terminalCwd)void restartTerminal(workspaceRoot);
   else if(bottom&&!zen&&!terminalStarted.current)void startTerminal(workspaceRoot||undefined);
 },[sessionReady,workspaceRoot,bottom,zen]);

 async function restartTerminal(cwd:string){
   await stopTerminal();
   await startTerminal(cwd||undefined);
 }

 function startTerminalResize(e:React.MouseEvent){
   const startH=terminalHeight;
   dragDivider(e,"ns-resize",(_,dy)=>setTerminalHeight(clamp(startH-dy,120,Math.max(120,window.innerHeight-260))));
 }

 function mapDiskNode(n:any,root:string):Node{
   const filePath=requirePath(root,n.rel);
   return {name:n.name,type:n.type,language:n.type==="file"?languageForPath(filePath!):undefined,filePath,children:n.children?.map((c:any)=>mapDiskNode(c,root))};
 }
 function findFirstFile(nodes:Node[]):Node|null{for(const n of nodes){if(n.type==="file")return n;const f=findFirstFile(n.children||[]);if(f)return f;}return null;}
 function requirePath(root:string,rel:string){return rel==="."?root:(root.endsWith("\\")||root.endsWith("/")?root+rel:root+"/"+rel).replace(/\\/g,"/");}
 async function loadDiskNode(n:Node){
   if(n.type!=="file"||!n.filePath)return;
   const api=(window as any).ide;
   const content=await api.readFile(n.filePath);
   n.content=content;n.savedContent=content;
   setActive(n);
   setOpen(o=>o.includes(n)?o:[...o,n]);
 }
 function languageForPath(filePath:string){
   const ext=filePath.split(".").pop()?.toLowerCase()||"";
   const map:any={js:"javascript",jsx:"javascript",ts:"typescript",tsx:"typescript",py:"python",json:"json",md:"markdown",css:"css",scss:"scss",less:"less",html:"html",htm:"html",mdx:"markdown",graphql:"graphql",gql:"graphql",java:"java",c:"c",cpp:"cpp",h:"cpp",hpp:"cpp",rs:"rust",go:"go",php:"php",xml:"xml",yaml:"yaml",yml:"yaml",sh:"shell",ps1:"powershell"};
   return map[ext]||"plaintext";
 }
 function nodeFromFile(filePath:string,content:string):Node{
   return {name:filePath.split(/[/\\]/).pop()||"untitled",type:"file",language:languageForPath(filePath),content,savedContent:content,filePath};
 }
 async function openDiskFile(filePath:string,content?:string){
   const api=(window as any).ide;
   const text=content!==undefined?content:await api.readFile(filePath);
   const node=nodeFromFile(filePath,text);
   setTree(t=>workspaceRoot?t:[...t.filter(n=>n.filePath!==filePath),node]);
   setOpen(o=>{const ex=o.find(x=>x.filePath===filePath);return ex?o:[...o,node]});
   setActive(open.find(x=>x.filePath===filePath)||node);
 }

 async function formatText(text:string,language:string,fileName:string){
   const entry=prettierEnabled?prettierPlugins[language]:undefined;
   if(!entry)return {text,formatted:false,reason:"unsupported"};
   try{
     const [prettier,plugins]=await Promise.all([import("prettier/standalone"),entry.load()]);
     const formatted=await prettier.format(text,{parser:entry.parser,plugins,filepath:fileName,singleQuote:false,semi:true,tabWidth:prefs.tabSize,useTabs:false});
     return {text:formatted,formatted:true};
   }catch(err){
     console.warn("Prettier could not format this file",err);
     return {text,formatted:false,reason:"error"};
   }
 }

 async function formatDocument(showMessage=true){
   if(!active||!prettierEnabled)return false;
   const result=await formatText(active.content||"",active.language||"plaintext",active.name||"untitled");
   if(!result.formatted){
     if(showMessage&&result.reason==="unsupported")alert(`Prettier does not format ${active.language||"this language"}. For Python, use a Python formatter such as Black.`);
     return false;
   }
   active.content=result.text;
   touch();
   editorRef.current?.setValue?.(result.text);
   return true;
 }

 async function formatSelection(){
   if(!active||!prettierEnabled||!editorRef.current)return;
   const editor=editorRef.current;
   const selection=editor.getSelection();
   if(!selection||selection.isEmpty()){await formatDocument(true);return;}
   const model=editor.getModel();
   const selected=model?.getValueInRange(selection)||"";
   const result=await formatText(selected,active.language||"plaintext",active.name||"untitled");
   if(!result.formatted){alert(`Prettier does not format ${active.language||"this language"}. For Python, use a Python formatter such as Black.`);return;}
   editor.executeEdits("prettier",[{range:selection,text:result.text,forceMoveMarkers:true}]);
   const next=model.getValue();
   active.content=next;touch();
 }

 async function saveActive(saveAs=false){
   if(!active)return;
   if(formatOnSave&&prettierEnabled)await formatDocument(false);
   const api=(window as any).ide;
   let filePath=active.filePath;
   if(saveAs||!filePath){
     filePath=await api.saveAs(filePath||active.name,active.content||"");
     if(!filePath)return;
     active.filePath=filePath;
     active.name=filePath.split(/[\\/]/).pop()||active.name;
     active.language=languageForPath(filePath);
     active.savedContent=active.content||"";
   }else{
     const text=active.content||"";
     await api.saveFile(filePath,text);
     active.savedContent=text;
   }
   clearTimeout(saveTimers.current.get(active));saveTimers.current.delete(active);
   trackerRef.current?.save();
   if(liveRef.current.running&&active.filePath)api.liveServerBuffer(active.filePath,null);
   touch();
 }

 useEffect(()=>{
   const api=(window as any).ide;
   if(!api?.onMenuCommand)return;
   return api.onMenuCommand(async(command:any,payload:any)=>{
     if(command==="new-text-file"){
       const n:Node={name:`Untitled-${Date.now()}.txt`,type:"file",language:"plaintext",content:""};
       setTree(t=>[...t,n]);setOpen(o=>[...o,n]);setActive(n);
     }else if(command==="new-file"){
       const n=nodeFromFile(payload.path,"");await api.saveFile(payload.path,"");
       setTree(t=>[...t,n]);setOpen(o=>[...o,n]);setActive(n);
     }else if(command==="open-file"){
       await openDiskFile(payload.path,payload.content);
     }else if(command==="open-folder"){
       const mapped=(payload.tree||[]).map((n:any)=>mapDiskNode(n,payload.path));
       setWorkspaceRoot(payload.path);setWorkspaceRoots([payload.path]);setWorkspaceName(payload.name);setTree(mapped);setOpen([]);setActive(null);setExpanded({});
       rememberFolder(payload.path);
       const first=findFirstFile(mapped);if(first)await loadDiskNode(first);
       await restartTerminal(payload.path);
     }else if(command==="add-folder"){
       const mapped=(payload.tree||[]).map((n:any)=>mapDiskNode(n,payload.path));
       setWorkspaceRoots(r=>[...r,payload.path]);
       setTree(t=>[...t,{name:payload.name,type:"folder",children:mapped,filePath:payload.path}]);
       if(!workspaceRoot)await restartTerminal(payload.path);
     }else if(command==="open-workspace"){
       const base=payload.path.replace(/\\/g,"/").replace(/\/[^/]*$/,"");
       const folders=(payload.data?.folders||[]).map((f:any)=>f.path).filter(Boolean);
       const roots=folders.map((f:string)=>requirePath(base,f));
       const root=roots[0]||base;
       try{
         const rawTree=await api.readDir(root);
         const treeData=rawTree.map((n:any)=>mapDiskNode(n,root));
         setWorkspaceRoot(root);setWorkspaceRoots(roots.length?roots:[root]);setWorkspaceName(payload.name);setTree(treeData);setOpen([]);rememberFolder(root);
         const first=findFirstFile(treeData);if(first)await loadDiskNode(first);
         await restartTerminal(root);
       }catch(e){console.error(e);}
     }else if(command==="save"){await saveActive(false);
     }else if(command==="save-as"){await saveActive(true);
     }else if(command==="format-document"){await formatDocument(true);
     }else if(command==="format-selection"){await formatSelection();
     }else if(command==="save-all"){
       for(const n of open)if(n.filePath){const text=n.content||"";await api.saveFile(n.filePath,text);n.savedContent=text;trackerRef.current?.save();}
       touch();
     }else if(command==="revert"){
       if(active?.filePath){const text=await api.readFile(active.filePath);active.content=text;active.savedContent=text;touch();setTree(t=>[...t]);setOpen(o=>[...o]);}
     }else if(command==="close-editor"){
       if(!active)return;const remaining=open.filter(n=>n!==active);setOpen(remaining);setActive(remaining[remaining.length-1]||null);
     }else if(command==="close-folder"){
       await stopTerminal();setWorkspaceRoot("");setWorkspaceRoots([]);setWorkspaceName("my-project");setTree(initial);setOpen([]);setActive(null);setExpanded({});ide?.sessionSave?.({workspace:null});await stopLive();setPreviewOpen(false);
     }else if(command==="save-workspace-as"){
       const filePath=await api.saveWorkspaceAs(workspaceName?`${workspaceName}.code-workspace`:"workspace.code-workspace",{folders:workspaceRoots.map(p=>({path:p})),settings:{}});
       if(filePath)setWorkspaceName(filePath.split(/[/\\]/).pop()?.replace(/\.code-workspace$/i,"")||workspaceName);
     }else if(command==="duplicate-workspace"){
       window.open(window.location.href,"_blank");
     }else if(command==="copy-file-path"){
       if(active?.filePath)await api.copyText(active.filePath);
     }else if(command==="copy-workspace-path"){
       if(workspaceRoot)await api.copyText(workspaceRoot);
     }else if(command==="auto-save"){setAutoSave(!!payload?.enabled);
     }else if(command==="show-legal"){setLegalDoc(payload?.doc==="terms"?"terms":"privacy");
     }else if(actions.current[command]){act(command);
     }else if(command==="settings"){setActivity("settings");setSidebar(true);
     }else if(command==="keyboard-shortcuts"){
       alert("Ctrl+O  Open File\nCtrl+K Ctrl+O  Open Folder\nCtrl+K F  Close Folder\nCtrl+K N  New File (dialog)\nCtrl+N  New Text File\nCtrl+W  Close Editor\nCtrl+Shift+E / F / G / D / X  Explorer / Search / Git / Debug / Extensions\nCtrl+B  Toggle Sidebar\nCtrl+J  Toggle Terminal\nCtrl+Shift+A  Toggle Claude\nCtrl+P  Go to File\nCtrl+Shift+P  Command Palette\nCtrl+Shift+F  Search in Files\nAlt+L  Go Live (Live Server)\nCtrl+F5  Run Current File\nCtrl+K Z  Zen Mode\nCtrl+`  Toggle Terminal\nCtrl+S  Save\nCtrl+Shift+S  Save As\nCtrl+F4  Close Editor\nEsc  Exit Zen Mode");
     }else if(command==="new-terminal"){
       setBottom(true);setTimeout(()=>startTerminal(workspaceRoot||undefined),0);
     }
   });
 },[active,open,tree,workspaceRoot,workspaceRoots,workspaceName,terminalId,terminalCwd]);

 useEffect(()=>{
   const key=(e:KeyboardEvent)=>{
     const k=e.key.toLowerCase();
     if(e.ctrlKey&&!e.shiftKey&&!e.altKey&&k==="p"){e.preventDefault();act("quick-open");return;}
     if(e.ctrlKey&&e.shiftKey&&k==="p"){e.preventDefault();act("command-palette");return;}
     if(e.altKey&&!e.ctrlKey&&k==="l"){e.preventDefault();act("toggle-live-server");return;}
     if(e.ctrlKey&&e.key==="F5"){e.preventDefault();act("run-file");return;}
     if(e.ctrlKey&&e.shiftKey&&k==="f"){e.preventDefault();act("search-files");return;}
     if(e.ctrlKey&&!e.shiftKey&&k==="b"){e.preventDefault();setSidebar(v=>!v);return;}
     if(e.ctrlKey&&!e.shiftKey&&k==="j"){e.preventDefault();setBottom(v=>!v);return;}
     if(e.ctrlKey&&e.shiftKey&&k==="i"){e.preventDefault();void formatDocument(true);return;}
     if(e.ctrlKey&&e.shiftKey&&k==="a"){e.preventDefault();setAiPanel(v=>!v);return;}
     const views:Record<string,string>={e:"explorer",f:"search",g:"git",d:"debug",x:"extensions"};
     if(e.ctrlKey&&e.shiftKey&&!e.altKey&&views[k]){e.preventDefault();setActivity(views[k]);setSidebar(true);return;}
     if(e.ctrlKey&&k==="`"){e.preventDefault();setBottom(v=>!v);return;}
     if(e.ctrlKey&&e.key.toLowerCase()==="z"&&e.shiftKey){e.preventDefault();setZen(v=>!v);return;}
     if(e.ctrlKey&&e.key.toLowerCase()==="k"){
       const second=(ev:KeyboardEvent)=>{
         if(ev.key.toLowerCase()==="z"){ev.preventDefault();setZen(true);}
         window.removeEventListener("keydown",second,true);
       };
       window.addEventListener("keydown",second,true);
       setTimeout(()=>window.removeEventListener("keydown",second,true),900);
       return;
     }
     if(e.key==="Escape"&&zen){setZen(false);return;}
   };
   window.addEventListener("keydown",key);
   return()=>window.removeEventListener("keydown",key);
 },[zen]);

 const nodeKey=(n:Node)=>n.filePath||n.name;
 function findParent(nodes:Node[],target:Node,parent:Node|null=null):Node|null|undefined{
   for(const n of nodes){
     if(n===target||(n.filePath&&n.filePath===target.filePath))return parent;
     if(n.type==="folder"){const r=findParent(n.children||[],target,n);if(r!==undefined)return r;}
   }
   return undefined;
 }
 function startCreate(kind:"file"|"folder"){
   setSidebar(true);setActivity("explorer");setRootOpen(true);
   setCreateName("");setCreateError("");setCreating(kind);
   if(selectedFolder)setExpanded(x=>({...x,[nodeKey(selectedFolder)]:true}));
 }
 async function loadEnvironment(overrides?:Record<string,string>){
   const api=(window as any).ide;
   if(!api?.detectTools){setEnvTools([]);return;}
   setEnvLoading(true);
   try{
     const ov=overrides||toolOverrides;
     const [info,tools]=await Promise.all([api.envInfo(),api.detectTools(ov)]);
     setEnvInfo(info);setEnvTools(tools);
   }catch(e){console.error(e);setEnvTools([]);}
   setEnvLoading(false);
 }
 function setToolOverride(id:string,value:string){
   const next={...toolOverrides};if(value.trim())next[id]=value.trim();else delete next[id];
   setToolOverrides(next);localStorage.setItem("ryn-tool-paths",JSON.stringify(next));
   return next;
 }
 useEffect(()=>{if(activity==="settings"&&sidebar&&envTools===null&&!envLoading)void loadEnvironment();},[activity,sidebar]);
 function cancelCreate(){setCreating(null);setCreateName("");setCreateError("");}
 async function refreshExplorer(){
   const api=(window as any).ide;
   if(!workspaceRoot||!api?.readDir)return;
   try{
     const [first,...others]=workspaceRoots.length?workspaceRoots:[workspaceRoot];
     const next:Node[]=(await api.readDir(first)).map((n:any)=>mapDiskNode(n,first));
     for(const r of others){
       const kids=(await api.readDir(r)).map((n:any)=>mapDiskNode(n,r));
       next.push({name:r.split(/[\\/]/).filter(Boolean).pop()||r,type:"folder",children:kids,filePath:r});
     }
     setTree(next);
   }catch(e){console.error("Refresh failed",e);}
 }
 function collapseAll(){setExpanded({});setSelectedFolder(null);}
 function describeFsError(res:any,thrown?:any){
   const raw=String(thrown?.message||thrown||res?.message||"");
   if(/No handler registered/i.test(raw))return "The IDE needs a full restart (close all IDE windows, then run npm run dev again).";
   switch(res?.code){
     case "EEXIST":return "Already exists.";
     case "EACCES":case "EPERM":return "Permission denied here. Pick a folder you own (e.g. Documents).";
     case "ENOENT":return "Parent folder not found. Press Refresh and try again.";
     case "ENOTDIR":return "A part of that path is a file, not a folder.";
     case "EINVAL":return "That name is not valid on this system.";
   }
   return "Could not create: "+(raw.replace(/^Error invoking remote method '[^']+': (Error: )?/,"").slice(0,160)||"unknown error");
 }
 async function openWorkspaceFolder(root:string){
   const api=(window as any).ide;
   const raw=await api.readDir(root);
   const mapped=raw.map((n:any)=>mapDiskNode(n,root));
   setWorkspaceRoot(root);setWorkspaceRoots([root]);
   setWorkspaceName(root.split(/[\\/]/).filter(Boolean).pop()||root);
   setTree(mapped);setOpen([]);setActive(null);setSelectedFolder(null);setExpanded({});
   rememberFolder(root);
   await restartTerminal(root);
 }
 async function commitCreate(){
   const kind=creating;if(!kind)return;
   const name=createName.trim().replace(/\\/g,"/");
   if(!name){cancelCreate();return;}
   if(/[<>:"|?*]/.test(name)||name.split("/").some(p=>p===".."||p===""||p===".")){setCreateError("Invalid name (no < > : \" | ? * or empty parts)");return;}
   const api=(window as any).ide;
   if(!api?.createFile||!api?.createFolder){setCreateError("Run this inside the desktop app (npm run dev).");return;}
   const call=async(p:string)=>{
     try{
       const res=kind==="file"?await api.createFile(p):await api.createFolder(p);
       if(res===true||res?.ok)return {ok:true,path:(res&&res.path)||p};
       return {ok:false,error:describeFsError(res)};
     }catch(e:any){return {ok:false,error:describeFsError(null,e)};}
   };
   // No folder open -> ask where to put it with a native dialog
   if(!workspaceRoot){
     let target:string|null=null;
     try{target=await api.pickNewPath(kind,name);}catch(e:any){setCreateError(describeFsError(null,e));return;}
     if(!target){return;}
     const r=await call(target);
     if(!r.ok){setCreateError(r.error||"Could not create");return;}
     cancelCreate();
     if(kind==="file")await openDiskFile(r.path!.replace(/\\/g,"/"),"");
     else await openWorkspaceFolder(r.path!.replace(/\\/g,"/"));
     return;
   }
   const parentNode=selectedFolder;
   const base=(parentNode?.filePath||workspaceRoot).replace(/\\/g,"/").replace(/\/$/,"");
   const full=base+"/"+name;
   const r=await call(full);
   if(!r.ok){setCreateError(r.error||"Could not create");return;}
   await refreshExplorer();
   const open_:Record<string,boolean>={};
   if(parentNode)open_[nodeKey(parentNode)]=true;
   const parts=name.split("/");let acc=base;
   for(let i=0;i<(kind==="file"?parts.length-1:parts.length);i++){acc+="/"+parts[i];open_[acc]=true;}
   setExpanded(x=>({...x,...open_}));
   cancelCreate();
   if(kind==="file")await openDiskFile(full,"");
 }
 function activateNode(n:Node){
   if(n.type==="folder"){
     setSelectedFolder(n);
     setExpanded(x=>({...x,[nodeKey(n)]:!x[nodeKey(n)]}));
     return;
   }
   const parent=findParent(tree,n);setSelectedFolder(parent||null);
   const already=n.filePath?open.find(x=>x.filePath===n.filePath):open.find(x=>x===n);
   if(already){setActive(already);return;}
   if(n.filePath)void loadDiskNode(n);else{setActive(n);setOpen(o=>[...o,n]);}
 }


 function updateContent(v?:string){
   if(!active)return;
   // Typing must stay cheap: only touch React state when the "unsaved" dot changes.
   const n=active,was=isDirty(n),prevLen=(n.content||"").length;
   n.content=v||"";
   if(was!==isDirty(n))touch();
   trackerRef.current?.edit(n.language||"plaintext",Math.min(500,Math.max(1,Math.abs(n.content.length-prevLen))));
   scheduleAutoSave(n);pushLiveBuffer(n);
 }

 useMcpBridge({workspaceRoot,workspaceRoots,open,active,follow:mcpFollow,editorRef,nodeFromFile,setOpen,setActive,refresh:refreshExplorer,touch});

 const disableMonacoDiagnostics=(monaco:any)=>{
   try{
     const ts=monaco.languages?.typescript;
     ts?.typescriptDefaults?.setDiagnosticsOptions?.({noSemanticValidation:true,noSyntaxValidation:true});
     ts?.javascriptDefaults?.setDiagnosticsOptions?.({noSemanticValidation:true,noSyntaxValidation:true});
     const json=monaco.languages?.json;
     json?.jsonDefaults?.setDiagnosticsOptions?.({validate:false,allowComments:true,schemas:[]});
   }catch{}
 };

 const clearMonacoMarkers=(monaco:any,model:any)=>{
   if(!model)return;
   try{
     for(const owner of ["typescript","javascript","json","eslint","ryn-clean"]){monaco.editor.setModelMarkers(model,owner,[]);}
   }catch{}
 };



 function buildCommands():Cmd[]{
   const c=(group:string,label:string,run:()=>void,hint?:string):Cmd=>({id:group+label,group,label,run,hint});
   return [
     c("File","Open Folder…",()=>void ide?.openFolderDialog?.(),"Ctrl+K Ctrl+O"),
     c("File","Open File…",()=>void ide?.openFileDialog?.(),"Ctrl+O"),
     c("File","New File…",()=>startCreate("file")),
     c("File","Save",()=>void saveActive(false),"Ctrl+S"),
     c("File","Save All",()=>saveAllDirty()),
     c("File","Toggle Auto Save",()=>setAutoSave(!autoSave)),
     c("View","Toggle Sidebar",()=>setSidebar(v=>!v),"Ctrl+B"),
     c("View","Toggle Terminal",()=>setBottom(v=>!v),"Ctrl+J"),
     c("View","Toggle AI Panel",()=>setAiPanel(v=>!v),"Ctrl+Shift+A"),
     c("View","Zen Mode",()=>setZen(true),"Ctrl+Shift+Z"),
     c("View","Show Badges & Progress",()=>act("show-badges")),
     c("View","Search in Files",()=>act("search-files"),"Ctrl+Shift+F"),
     c("Run","Run Current File",()=>act("run-file"),"Ctrl+F5"),
     c("Live Server",live.running?"Stop Live Server":"Go Live",()=>act("toggle-live-server"),"Alt+L"),
     c("Live Server","Open Preview Pane",()=>setPreviewOpen(true)),
     c("Editor","Format Document",()=>void formatDocument(true),"Ctrl+Shift+I"),
     c("Editor","Toggle Word Wrap",()=>setPref("wordWrap",prefs.wordWrap==="on"?"off":"on")),
     c("Editor","Increase Font Size",()=>setPref("fontSize",Math.min(32,prefs.fontSize+1))),
     c("Editor","Decrease Font Size",()=>setPref("fontSize",Math.max(9,prefs.fontSize-1))),
     c("Help","Privacy Policy",()=>setLegalDoc("privacy")),
     c("Help","Terms and Conditions",()=>setLegalDoc("terms")),
     c("Settings","Open Settings",()=>{setActivity("settings");setSidebar(true);}),
     ...themes.map(t=>c("Theme",t.name,()=>setThemeId(t.id)))
   ];
 }

 return <div className={zen?"app zen":"app"}>
  <BackgroundLayer bg={bg}/>
  {!zen&&<header className="titlebar">
   <div className="brand">◈ RYN</div><div className="workspace">{workspaceName}</div>
   <div className="top-actions">
    <div className="autosave-toggle" title="Auto Save: saves your files automatically when you stop typing"><Switch checked={autoSave} onChange={setAutoSave} label="Auto Save"/></div>
    <button title="Command Palette (Ctrl+Shift+P)" onClick={()=>act("command-palette")}><Command size={16}/></button>
    <button title={active?.language==="html"?"Preview in Live Server":"Run current file (Ctrl+F5)"} className="run-btn" onClick={()=>act("run-file")}><Play size={15}/></button>
    <button title={live.running?`Live Server on port ${live.port} - click to stop (Alt+L)`:"Go Live: preview HTML, CSS and JS (Alt+L)"} className={live.running?"golive on":"golive"} onClick={()=>act("toggle-live-server")}><Radio size={15}/><span>{live.running?`Port ${live.port}`:"Go Live"}</span></button>
    <button title="Toggle Sidebar (Ctrl+B)" onClick={()=>setSidebar(v=>!v)}><PanelLeft size={16}/></button>
    <button title="AI panel (Ctrl+Shift+A)" onClick={()=>setAiPanel(v=>!v)}><Sparkles size={16}/></button>
    <button title="Toggle Terminal (Ctrl+J)" onClick={()=>setBottom(v=>!v)}><TerminalSquare size={16}/></button>
    <label className="theme-picker" title="Color Theme — choose an editor + UI theme"><Palette size={15}/><select value={themeId} onChange={e=>setThemeId(e.target.value)}>{["Dark","Light"].map(g=><optgroup key={g} label={g}>{themes.filter(t=>t.group===g).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>)}</select></label>
    <button title="Background photos" onClick={()=>{setActivity("ai");setSidebar(true)}}><ImageIcon size={16}/></button>
    <button title="Zen Mode (Ctrl+Shift+Z)" onClick={()=>setZen(true)}><Maximize2 size={16}/></button>
    <button title="Save" onClick={()=>saveActive(false)}><Save size={16}/></button>
    <button title="Settings" onClick={()=>{setActivity("settings");setSidebar(true)}}><Settings size={16}/></button>
   </div>
  </header>}
  <div className="body" ref={bodyRef} style={{"--side-w":sidebarW+"px","--ai-w":aiW+"px"} as React.CSSProperties}>
   {!zen&&<aside className="activity">
    {[[Files,"explorer"],[Search,"search"],[GitBranch,"git"],[Bug,"debug"],[Boxes,"extensions"],[ImageIcon,"ai"],[Plug,"mcp"],[Trophy,"badges"],[Settings,"settings"]].map(([Icon,key]:any)=><button key={key} className={activity===key?"active":""} onClick={()=>{setActivity(key);setSidebar(true)}} title={({explorer:"Explorer",search:"Search in Files (Ctrl+Shift+F)",git:"Source Control",debug:"Run",extensions:"Extensions",ai:"Appearance & themes",mcp:"MCP (connect AI apps)",badges:"Badges & progress",settings:"Settings"} as any)[key]||key}><Icon size={21}/></button>)}
   </aside>}
   {!zen&&sidebar&&<aside className="sidebar">
    {activity==="explorer"&&<><div className="side-head">EXPLORER</div>
      <div className="project" onClick={()=>setRootOpen(v=>!v)}>
        <span className="project-name">{rootOpen?<ChevronDown size={14}/>:<ChevronRight size={14}/>}<span>{workspaceName.toUpperCase()}</span></span>
        <span className="explorer-actions" onClick={e=>e.stopPropagation()}>
          <button title="New File" onClick={()=>startCreate("file")}><FilePlus size={15}/></button>
          <button title="New Folder" onClick={()=>startCreate("folder")}><FolderPlus size={15}/></button>
          <button title="Refresh Explorer" onClick={refreshExplorer}><RefreshCw size={14}/></button>
          <button title="Collapse Folders in Explorer" onClick={collapseAll}><ChevronsDownUp size={15}/></button>
        </span>
      </div>
      {rootOpen&&<>
        {creating&&<div className="create-row">{creating==="file"?<FileCode2 size={14}/>:<Folder size={14}/>}<input autoFocus value={createName} placeholder={creating==="file"?"File name":"Folder name"} onChange={e=>{setCreateName(e.target.value);setCreateError("")}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void commitCreate();}else if(e.key==="Escape"){cancelCreate();}}} onBlur={()=>{if(!createName.trim())cancelCreate();}}/></div>}
        {createError&&<div className="create-error">{createError}</div>}
        <Tree nodes={tree} depth={0} active={active} selectedFolder={selectedFolder} expanded={expanded} nodeKey={nodeKey} onActivate={activateNode}/>
      </>}</>}
    {activity==="search"&&<SearchPanel root={workspaceRoots[0]||workspaceRoot} focusToken={searchFocus} onSearched={()=>trackerRef.current?.count("searches")} onOpen={(rel,line,col)=>{const root=(workspaceRoots[0]||workspaceRoot).replace(/\\/g,"/").replace(/\/$/,"");void openPath(root+"/"+rel,line,col);}}/>}
    {activity==="git"&&<><div className="side-head">SOURCE CONTROL <span className="explorer-actions"><button title="Refresh" onClick={()=>void refreshGit()}><RefreshCw size={14}/></button></span></div>
      {!workspaceRoot&&<div className="hint">Open a folder to see its Git changes.</div>}
      {workspaceRoot&&gitInfo&&!gitInfo.repo&&<div className="hint">{gitInfo.error||"This folder is not a Git repository. Run git init in the terminal to start one."}</div>}
      {gitInfo?.repo&&<>
        <div className="git-state">● {gitInfo.branch} · {gitInfo.changes.length} change{gitInfo.changes.length===1?"":"s"}</div>
        <textarea className="commit-msg" rows={2} placeholder="Commit message" value={commitMsg} onChange={e=>setCommitMsg(e.target.value)}/>
        <button className="primary" disabled={!commitMsg.trim()||!gitInfo.changes.length||!!gitBusy} onClick={()=>void commitAll()}>Commit all changes</button>
        {gitBusy&&<div className="hint">{gitBusy}</div>}
        {gitInfo.changes.map((c:any)=><div key={c.path} className="result git-row" title={c.path} onClick={()=>{const r=workspaceRoot.replace(/\\/g,"/").replace(/\/$/,"");void openPath(r+"/"+c.path.replace(/ -> .*$/,""));}}><b className={"gs gs-"+c.status[0]}>{c.status}</b><span>{c.path}</span></div>)}
      </>}</>}
    {activity==="debug"&&<><div className="side-head">RUN</div><button className="primary" onClick={()=>act("run-file")}><Play size={14}/> Run current file</button><div className="hint">Runs Python, JavaScript, TypeScript, Go, Java, PHP and shell scripts in the terminal. For HTML, it opens the Live Server preview.</div><button className="primary" onClick={()=>act("toggle-live-server")}><Radio size={14}/> {live.running?"Stop Live Server":"Go Live"}</button></>}
    {activity==="extensions"&&<><div className="side-head">EXTENSIONS</div><input className="search" placeholder="Search extensions" value={extensionQuery} onChange={e=>setExtensionQuery(e.target.value)}/><div className="extension-settings"><label><input type="checkbox" checked={formatOnSave} onChange={e=>setFormatOnSave(e.target.checked)}/> Format On Save</label></div>{extensions.filter(x=>(x.name+" "+x.publisher+" "+x.description).toLowerCase().includes(extensionQuery.toLowerCase())).map(x=><div key={x.id} className={x.id==="prettier"?"extension extension-featured":"extension"}><Boxes size={16}/><span><b>{x.name}</b><small>{x.publisher} · {x.description}</small>{x.id==="prettier"&&<small className="extension-status">{x.enabled?"Enabled · Ctrl+Shift+I formats the current file":"Disabled"}</small>}</span>{x.id==="prettier"&&<button className="extension-toggle" onClick={()=>setPrettierEnabled(v=>!v)}>{x.enabled?"Disable":"Enable"}</button>}</div>)}</>}
    {activity==="settings"&&<SettingsView info={envInfo} tools={envTools} loading={envLoading} overrides={toolOverrides} onRefresh={()=>loadEnvironment()} onOverride={(id:string,v:string)=>{const n=setToolOverride(id,v);void loadEnvironment(n);}} onCopy={(t:string)=>(window as any).ide?.copyText?.(t)} onReveal={(p:string)=>(window as any).ide?.reveal?.(p)} extras={<SettingsExtras prefs={prefs} setPref={setPref} resetPrefs={resetPrefs} autoSave={autoSave} setAutoSave={setAutoSave} formatOnSave={formatOnSave} setFormatOnSave={setFormatOnSave} onShowLegal={setLegalDoc} onResetProgress={()=>{if(confirm("Erase all badges, streaks and activity history? This cannot be undone.")){const fresh=new ProgressTracker(emptyProgress(),{onUnlock:b=>setToasts(l=>[...l,{key:Date.now()+Math.random(),badge:b}]),onSave:d=>{try{ide?.progressSave?.(d);}catch{}}});fresh.flush();trackerRef.current=fresh;setTracker(fresh);}}} onForgetSession={()=>{if(confirm("Forget the last folder, open tabs and recent folders?")){ide?.sessionSave?.({workspace:null,recentFolders:[]});recentRef.current=[];setRecentFolders([]);}}}/>}/>}
    {activity==="badges"&&<BadgesPanel tracker={tracker}/>}
    {activity==="mcp"&&<McpPanel follow={mcpFollow} setFollow={setMcpFollow} workspaceRoot={workspaceRoot}/>}
    {activity==="ai"&&<AISettings bg={bg} themeId={themeId} setThemeId={setThemeId}/>}
   </aside>}
   {!zen&&sidebar&&<div className="v-resize" onMouseDown={startSideResize} onDoubleClick={()=>{setSidebarW(245);try{localStorage.removeItem("ryn-sidebar-w");}catch{}}} title="Drag to resize · double-click to reset"/>}
   <main className="main">
    <div className="tabs">{open.map(f=><button key={f.name+String(f.filePath)} className={active===f?"tab active-tab":"tab"} onClick={()=>setActive(f)}><FileCode2 size={14}/>{f.name}{isDirty(f)&&<i className="dirty-dot" title="Unsaved changes">●</i>}<span onClick={(e)=>{e.stopPropagation();const rem=open.filter(x=>x!==f);setOpen(rem);if(active===f)setActive(rem[rem.length-1]||null)}}>×</span></button>)}</div>
    <div className="editor-row">
     <div className="editor"><AiPresence/>
      {active?<Suspense fallback={<div className="editor-loading"><i/>Loading editor…</div>}><Editor
        path={active.filePath?"file:///"+active.filePath.replace(/\\/g,"/").replace(/^\/+/,""):"memory:///"+encodeURIComponent(active.name)}
        keepCurrentModel
        beforeMount={(monaco:any)=>{disableMonacoDiagnostics(monaco);registerThemes(monaco)}}
        onMount={(editor:any,monaco:any)=>{
          editorRef.current=editor;clearMonacoMarkers(monaco,editor.getModel());
          editor.onDidChangeModel(()=>clearMonacoMarkers(monaco,editor.getModel()));
          editor.onKeyDown(()=>trackerRef.current?.keyPressed());
          editor.onDidPaste(()=>trackerRef.current?.keyPressed());
          editor.onDidChangeCursorPosition((e:any)=>cursorListeners.forEach(f=>f(e.position.lineNumber,e.position.column)));
        }}
        theme={currentTheme.monaco} language={active.language||"plaintext"} value={active.content||""} onChange={updateContent} options={monacoOptions}/></Suspense>
      :<WelcomeScreen tracker={tracker} hasFolder={!!workspaceRoot} recent={recentFolders}
        onOpenFolder={()=>void ide?.openFolderDialog?.()} onNewFile={()=>startCreate("file")}
        onOpenRecent={p=>void ide?.openFolderPath?.(p)} onBadges={()=>act("show-badges")}/>}
     </div>
     {previewOpen&&<LivePreview state={live} path={previewPath} onPath={setPreviewPath} logs={liveLogs} onClearLogs={()=>setLiveLogs([])}
        onStop={()=>void stopLive()} onClose={()=>setPreviewOpen(false)} onOpenExternal={u=>ide?.openExternal?.(u)} width={previewWidth} onResizeStart={startPreviewResize}/>}
    </div>
    {bottom&&!zen&&<div className="terminal-resize" onMouseDown={startTerminalResize} onDoubleClick={()=>setTerminalHeight(220)} title="Drag to resize terminal · double-click to reset"/>}
    <div className="bottom" style={{height:terminalHeight,display:(!zen&&bottom)?"flex":"none"}}>
      <div className="bottom-head"><span><button className={termTab==="shell"?"term-tab on":"term-tab"} onClick={()=>setTermTab("shell")}><TerminalSquare size={14}/> TERMINAL</button><button className={(termTab==="ai"?"term-tab on":"term-tab")+(aiRun?" live":"")} onClick={()=>setTermTab("ai")}><Sparkles size={13}/> AI TERMINAL</button> <small>{termTab==="shell"?terminalCwd||workspaceRoot||"Home folder":aiRun?"running…":""}</small></span><span className="panel-actions">
        {aiRun&&<button className="stop-run" onClick={()=>(window as any).ide.aiRunStop(aiRun)} title="Stop the AI command">■ Stop</button>}
        <button onClick={()=>{void restartTerminal(terminalCwd||workspaceRoot||"")}} title="Restart terminal"><RotateCcw size={14}/></button>
        <button onClick={()=>setBottom(false)} title="Close terminal"><X size={14}/></button>
      </span></div>
      <AiTerminal visible={!zen&&bottom&&termTab==="ai"} height={terminalHeight} colors={termColors} onStart={()=>{setBottom(true);setTermTab("ai");}} onRunning={setAiRun}/>
      <TerminalPane terminalId={terminalId} visible={!zen&&bottom&&termTab==="shell"} height={terminalHeight} themeKind={currentTheme.kind} colors={termColors} transparent={bgOn} onExit={(id)=>{if(id===terminalIdRef.current){setTerminalId(null);terminalStarted.current=false;}}}/>
    </div>
   </main>
   {!zen&&aiPanel&&<div className="v-resize" onMouseDown={startAiResize} onDoubleClick={()=>{setAiW(340);try{localStorage.removeItem("ryn-ai-w");}catch{}}} title="Drag to resize · double-click to reset"/>}
   {!zen&&<ClaudePanel hidden={!aiPanel||aiProvider!=="claude"} workspaceKey={workspaceRoots.join("|")||workspaceRoot} onClose={()=>setAiPanel(false)} onSwitch={()=>setAiProvider("localgpt")} onPrompt={()=>trackerRef.current?.count("aiPrompts")}/>}
   {!zen&&<LocalGptPanel hidden={!aiPanel||aiProvider!=="localgpt"} onClose={()=>setAiPanel(false)} onSwitch={()=>setAiProvider("claude")} onPrompt={()=>trackerRef.current?.count("aiPrompts")}/>}
  </div>
  {!zen&&<footer><span>{gitInfo?.repo?"⎇ "+gitInfo.branch:workspaceRoot?"No Git":"No Folder"}</span><span>{active?.name||"No file"}</span><CursorStatus/><span>Spaces: {prefs.tabSize}</span><span>{currentTheme.name}</span><span className="chip" style={{cursor:"pointer"}} title="Auto Save" onClick={()=>setAutoSave(!autoSave)}>Auto Save: {autoSave?"On":"Off"}</span><span>Prettier: {prettierEnabled?"On":"Off"}</span><span className="chip" style={{cursor:"pointer"}} title={live.running?"Stop Live Server":"Go Live"} onClick={()=>act("toggle-live-server")}><Radio size={11}/> {live.running?`Port ${live.port}`:"Go Live"}</span><ProgressChip tracker={tracker} onClick={()=>act("show-badges")}/><span style={{cursor:"pointer"}} onClick={()=>setAiPanel(v=>!v)}>{aiProvider==="claude"?"Claude":"LocalGPT"}</span></footer>}
  {palette&&<CommandPalette mode={palette} files={quickFiles} recent={paletteRecent} commands={paletteCommands} onClose={()=>setPalette(null)} onPickFile={d=>{const abs=quickMap.current.get(d);if(abs)void openPath(abs);}}/>}
  {legalDoc&&<LegalModal doc={legalDoc} firstRun={legalFirstRun} onClose={()=>setLegalDoc(null)} onAccept={acceptLegal} onDecline={()=>void ide?.quitApp?.()}/>}
  <BadgeToasts toasts={toasts} onDismiss={k=>setToasts(l=>l.filter(t=>t.key!==k))} onOpen={()=>act("show-badges")}/>
 </div>
}

const isDirty=(n:Node)=>!!n.filePath&&n.savedContent!==undefined&&n.content!==n.savedContent;
function flatten(ns:Node[]):Node[]{return ns.flatMap(n=>n.type==="folder"?flatten(n.children||[]):[n])}
function Tree({nodes,depth,active,selectedFolder,expanded,nodeKey,onActivate}:{nodes:Node[],depth:number,active:Node|null,selectedFolder:Node|null,expanded:Record<string,boolean>,nodeKey:(n:Node)=>string,onActivate:(n:Node)=>void}){
 return <>{nodes.map(n=>{
   const isOpen=!!expanded[nodeKey(n)];
   const isActive=n.type==="file"&&(active===n||(!!n.filePath&&active?.filePath===n.filePath));
   const isSel=n.type==="folder"&&!!selectedFolder&&(selectedFolder===n||(!!n.filePath&&selectedFolder.filePath===n.filePath));
   return <React.Fragment key={nodeKey(n)+"|"+depth}>
     <div className={isActive?"tree active-tree":isSel?"tree selected-tree":"tree"} style={{paddingLeft:10+depth*16}} onClick={()=>onActivate(n)}>
       {n.type==="folder"?(isOpen?<ChevronDown size={14}/>:<ChevronRight size={14}/>):<FileCode2 size={14}/>} {n.name}
     </div>
     {n.type==="folder"&&isOpen&&<Tree nodes={n.children||[]} depth={depth+1} active={active} selectedFolder={selectedFolder} expanded={expanded} nodeKey={nodeKey} onActivate={onActivate}/>}
   </React.Fragment>;
 })}</>
}

function SettingsView(p:any){
 const [showPath,setShowPath]=useState(false);
 const [editing,setEditing]=useState<string|null>(null);
 const [draft,setDraft]=useState("");
 const info=p.info;
 const row=(k:string,v:any)=><div className="kv" key={k}><span>{k}</span><b title={String(v)}>{String(v)}</b></div>;
 return <>
  <div className="side-head">SETTINGS <span className="explorer-actions"><button title="Re-scan this computer" onClick={p.onRefresh}><RefreshCw size={14} className={p.loading?"spin":""}/></button></span></div>
  {p.extras}
  <div className="set-title">This computer</div>
  {!info&&<div className="hint">{p.loading?"Scanning…":"Open the desktop app to see system details."}</div>}
  {info&&<div className="kvs">
    {row("OS",`${info.platform} ${info.arch} (${info.release})`)}
    {row("User",info.user)}{row("Computer",info.hostname)}
    {row("CPU / RAM",`${info.cpus} cores · ${info.memoryGB} GB`)}
    {row("Home",info.home)}{row("Documents",info.documents)}
    {row("Terminal shell",info.shell)}
    {row("App data",info.userData)}
    {row("Electron",info.electron)}{row("Chromium",info.chrome)}{row("Node (bundled)",info.node)}
  </div>}
  <div className="set-title">Installed tools {p.tools&&<small>{p.tools.filter((t:any)=>t.found).length}/{p.tools.length} found</small>}</div>
  {p.tools===null&&<div className="hint">Scanning…</div>}
  {(p.tools||[]).map((t:any)=><div key={t.id} className="tool">
    <div className="tool-head">
      {t.found?<CheckCircle2 size={14} className="ok"/>:<XCircle size={14} className="bad"/>}
      <b>{t.name}</b><span className="tool-ver">{t.found?t.version:"Not found"}</span>
    </div>
    {t.found&&<div className="tool-path" title={t.path}>{t.path}{t.custom&&<em> (custom)</em>}</div>}
    <div className="tool-actions">
      {t.found&&<button title="Copy path" onClick={()=>p.onCopy(t.path)}><Copy size={12}/> Copy</button>}
      {t.found&&<button title="Show in file explorer" onClick={()=>p.onReveal(t.path)}><FolderOpen size={12}/> Show</button>}
      <button onClick={()=>{setEditing(editing===t.id?null:t.id);setDraft(p.overrides[t.id]||"")}}>{editing===t.id?"Cancel":"Set path"}</button>
      {p.overrides[t.id]&&<button onClick={()=>p.onOverride(t.id,"")}>Reset</button>}
    </div>
    {editing===t.id&&<div className="tool-edit"><input className="search" placeholder="Full path to the executable" value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){p.onOverride(t.id,draft);setEditing(null);}}}/><button className="primary" onClick={()=>{p.onOverride(t.id,draft);setEditing(null);}}>Use this path</button></div>}
  </div>)}
  {info&&<><div className="set-title" onClick={()=>setShowPath(v=>!v)} style={{cursor:"pointer"}}>{showPath?"▾":"▸"} PATH entries <small>{info.pathEntries.length}</small></div>
  {showPath&&<div className="pathlist">{info.pathEntries.map((x:string,i:number)=><div key={i} title={x}>{x}</div>)}</div>}</>}
 </>
}
function AISettings(p:any){
 return <><div className="side-head">APPEARANCE</div><div className="hint">Claude's key and access settings are in the Claude panel on the right.</div>
  {["Dark","Light"].map(g=><div key={g} className="theme-section"><label>{g} themes</label><div className="theme-grid">{themes.filter(t=>t.group===g).map(t=>{const v=themeVars[t.id];return <button key={t.id} className={p.themeId===t.id?"theme-card selected":"theme-card"} onClick={()=>p.setThemeId(t.id)} title={t.name}>
    <span className="swatch" style={{background:v["--bg"]}}><i style={{background:v["--accent"]}}/><i style={{background:v["--text"]}}/><i style={{background:v["--muted"]}}/></span>{t.name}</button>;})}</div></div>)}
  <BackgroundSettings bg={p.bg}/><div className="hint">Ctrl+B sidebar · Ctrl+J terminal · Ctrl+P go to file · Ctrl+Shift+P commands · Alt+L Go Live · Ctrl+K Z Zen Mode.</div></>
}

// Line/column in the status bar. It listens to the editor directly, so moving the cursor never re-renders the whole app.
const cursorListeners=new Set<(line:number,col:number)=>void>();
function CursorStatus(){
 const [pos,setPos]=useState<[number,number]>([1,1]);
 useEffect(()=>{const f=(l:number,c:number)=>setPos([l,c]);cursorListeners.add(f);return()=>{cursorListeners.delete(f);};},[]);
 return <span>Ln {pos[0]}, Col {pos[1]}</span>;
}
export default App;
