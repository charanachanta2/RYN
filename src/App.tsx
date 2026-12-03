import React,{useEffect,useMemo,useRef,useState} from "react";
import Editor from "@monaco-editor/react";
import * as prettier from "prettier/standalone";
import * as prettierBabel from "prettier/plugins/babel";
import * as prettierEstree from "prettier/plugins/estree";
import * as prettierTypescript from "prettier/plugins/typescript";
import * as prettierPostcss from "prettier/plugins/postcss";
import * as prettierHtml from "prettier/plugins/html";
import * as prettierMarkdown from "prettier/plugins/markdown";
import * as prettierYaml from "prettier/plugins/yaml";
import * as prettierGraphql from "prettier/plugins/graphql";
import TerminalPane from "./TerminalPane";
import McpPanel from "./McpPanel";
import ClaudePanel from "./ClaudePanel";
import AiTerminal from "./AiTerminal";
import AiPresence from "./AiPresence";
import {useMcpBridge} from "./mcpBridge";
import {useBackground,BackgroundLayer,BackgroundSettings} from "./background";
import {
  FileCode2,Search,GitBranch,Play,Settings,TerminalSquare,Bot,ChevronDown,ChevronRight,
  Plus,Save,PanelLeft,Command,Send,Files,Boxes,Bug,MoreHorizontal,Palette,Maximize2,
  Minimize2, X, FolderOpen, Image as ImageIcon, RotateCcw, Monitor, Columns2, FilePlus, FolderPlus, RefreshCw, ChevronsDownUp, Folder, Copy, CheckCircle2, XCircle, Plug, Sparkles
} from "lucide-react";

type Node={name:string;type:"folder"|"file";children?:Node[];language?:string;content?:string;filePath?:string;savedContent?:string};
type ThemeDef={id:string;name:string;monaco:string;kind:"dark"|"light"};

const initial:Node[]=[
 {name:"src",type:"folder",children:[
  {name:"main.py",type:"file",language:"python",content:'from flask import Flask\n\napp = Flask(__name__)\n\n@app.get("/")\ndef home():\n    return {"message": "Hello from RYN"}\n\nif __name__ == "__main__":\n    app.run(debug=True)\n'},
  {name:"config.py",type:"file",language:"python",content:"PORT = 5000\nDEBUG = True\n"},
  {name:"utils.js",type:"file",language:"javascript",content:'export function greet(name) {\n  return `Hello ${name}`;\n}\n'}
 ]},
 {name:"README.md",type:"file",language:"markdown",content:"# My Project\n\nBuilt with RYN.\n"},
 {name:"package.json",type:"file",language:"json",content:'{\n  "name": "my-project",\n  "version": "1.0.0"\n}\n'}
];

const themes:ThemeDef[]=[
 {id:"midnight",name:"Midnight",monaco:"local-midnight",kind:"dark"},
 {id:"dracula",name:"Dracula",monaco:"local-dracula",kind:"dark"},
 {id:"one-dark",name:"One Dark",monaco:"local-one-dark",kind:"dark"},
 {id:"nord",name:"Nord",monaco:"local-nord",kind:"dark"},
 {id:"tokyo",name:"Tokyo Night",monaco:"local-tokyo",kind:"dark"},
 {id:"monokai",name:"Monokai",monaco:"local-monokai",kind:"dark"},
 {id:"gruvbox",name:"Gruvbox",monaco:"local-gruvbox",kind:"dark"},
 {id:"catppuccin",name:"Catppuccin Mocha",monaco:"local-catppuccin",kind:"dark"},
 {id:"solarized",name:"Solarized Light",monaco:"local-solarized",kind:"light"},
 {id:"github",name:"GitHub Light",monaco:"local-github",kind:"light"},
 {id:"paper",name:"Paper Light",monaco:"local-paper",kind:"light"}
];

const themeVars:Record<string,Record<string,string>>={
 midnight:{"--bg":"#0b0f14","--panel":"#11161d","--panel2":"#0e1319","--border":"#242b35","--text":"#d7dde5","--muted":"#8d98a6","--accent":"#65a7ff","--input":"#0b0f14"},
 dracula:{"--bg":"#282a36","--panel":"#21222c","--panel2":"#191a21","--border":"#44475a","--text":"#f8f8f2","--muted":"#a9adc1","--accent":"#bd93f9","--input":"#191a21"},
 "one-dark":{"--bg":"#282c34","--panel":"#21252b","--panel2":"#181a1f","--border":"#3a4048","--text":"#abb2bf","--muted":"#7f848e","--accent":"#61afef","--input":"#181a1f"},
 nord:{"--bg":"#2e3440","--panel":"#3b4252","--panel2":"#242933","--border":"#4c566a","--text":"#eceff4","--muted":"#a7b1c2","--accent":"#88c0d0","--input":"#242933"},
 tokyo:{"--bg":"#1a1b26","--panel":"#16161e","--panel2":"#13131a","--border":"#292e42","--text":"#c0caf5","--muted":"#7982a9","--accent":"#7aa2f7","--input":"#13131a"},
 monokai:{"--bg":"#272822","--panel":"#1e1f1c","--panel2":"#171814","--border":"#3e4038","--text":"#f8f8f2","--muted":"#a6a69c","--accent":"#a6e22e","--input":"#171814"},
 gruvbox:{"--bg":"#282828","--panel":"#1d2021","--panel2":"#141617","--border":"#504945","--text":"#ebdbb2","--muted":"#a89984","--accent":"#fabd2f","--input":"#141617"},
 catppuccin:{"--bg":"#1e1e2e","--panel":"#181825","--panel2":"#11111b","--border":"#313244","--text":"#cdd6f4","--muted":"#9399b2","--accent":"#cba6f7","--input":"#11111b"},
 solarized:{"--bg":"#fdf6e3","--panel":"#eee8d5","--panel2":"#f5efdc","--border":"#d6cfb9","--text":"#586e75","--muted":"#839496","--accent":"#268bd2","--input":"#fffaf0"},
 github:{"--bg":"#ffffff","--panel":"#f6f8fa","--panel2":"#f1f3f5","--border":"#d0d7de","--text":"#24292f","--muted":"#57606a","--accent":"#0969da","--input":"#ffffff"},
 paper:{"--bg":"#f4f1ea","--panel":"#ebe7df","--panel2":"#e2ddd3","--border":"#cbc4b7","--text":"#34312d","--muted":"#716b63","--accent":"#9b4dca","--input":"#faf8f3"}
};

function App(){
 const [tree,setTree]=useState(initial);
 const [open,setOpen]=useState<Node[]>([initial[0].children![0]]);
 const [active,setActive]=useState<Node|null>(open[0]);
 const [query,setQuery]=useState("");
 const [bottom,setBottom]=useState(true);
 const [termTab,setTermTab]=useState<"shell"|"ai">("shell");
 const [aiRun,setAiRun]=useState<string|null>(null);
 const [sidebar,setSidebar]=useState(true);
 const [aiPanel,setAiPanel]=useState(true);
 const [zen,setZen]=useState(false);
 const [activity,setActivity]=useState("explorer");
 const [workspaceRoot,setWorkspaceRoot]=useState("");
 const [workspaceRoots,setWorkspaceRoots]=useState<string[]>([]);
 const [workspaceName,setWorkspaceName]=useState("my-project");
 const [autoSave,setAutoSave]=useState(false);
 const [terminalId,setTerminalId]=useState<string|null>(null);
 const [terminalCwd,setTerminalCwd]=useState("");
 const [terminalHeight,setTerminalHeight]=useState(220);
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
   vars["--solid-bg"]=vars["--bg"];
   vars["--ui-pct"]=String(Math.round(bg.settings.uiOpacity*100));
   if(bgOn){
     // Make every surface translucent so the photo shows through the whole IDE (editor, panels, terminal).
     const pct=Math.round(bg.settings.uiOpacity*100);
     for(const k of ["--bg","--panel","--panel2","--input"])vars[k]=`color-mix(in srgb, ${vars[k]} ${pct}%, transparent)`;
     if(bgAccent)vars["--accent"]=bgAccent;
   }
   Object.entries(vars).forEach(([k,v])=>root.style.setProperty(k,v));
   root.dataset.theme=themeId;
   root.classList.toggle("has-bg",bgOn);
 },[themeId,bgOn,bg.settings.uiOpacity,bgAccent]);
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

 useEffect(()=>{
   if(workspaceRoot && workspaceRoot!==terminalCwd){
     restartTerminal(workspaceRoot);
   }
 },[workspaceRoot]);

 // Open a shell automatically the first time the terminal panel is shown.
 useEffect(()=>{
   if(bottom&&!zen&&!terminalStarted.current)void startTerminal(workspaceRoot||undefined);
 },[bottom,zen]);

 async function restartTerminal(cwd:string){
   await stopTerminal();
   await startTerminal(cwd||undefined);
 }

 function startTerminalResize(e:React.MouseEvent){
   e.preventDefault();
   const startY=e.clientY,startH=terminalHeight;
   const move=(ev:MouseEvent)=>{
     const next=Math.max(120,Math.min(window.innerHeight-180,startH+(startY-ev.clientY)));
     setTerminalHeight(next);
   };
   const up=()=>{window.removeEventListener("mousemove",move);window.removeEventListener("mouseup",up);};
   window.addEventListener("mousemove",move);window.addEventListener("mouseup",up);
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

 function prettierConfigFor(language:string,fileName:string){
   if(!prettierEnabled)return null;
   const map:any={
     javascript:{parser:"babel",plugins:[prettierBabel,prettierEstree]},
     typescript:{parser:"typescript",plugins:[prettierTypescript,prettierEstree]},
     json:{parser:"json",plugins:[prettierBabel,prettierEstree]},
     css:{parser:"css",plugins:[prettierPostcss]},
     scss:{parser:"scss",plugins:[prettierPostcss]},
     less:{parser:"less",plugins:[prettierPostcss]},
     html:{parser:"html",plugins:[prettierHtml]},
     markdown:{parser:"markdown",plugins:[prettierMarkdown]},
     yaml:{parser:"yaml",plugins:[prettierYaml]},
     graphql:{parser:"graphql",plugins:[prettierGraphql]}
   };
   return map[language]||null;
 }

 async function formatText(text:string,language:string,fileName:string){
   const config=prettierConfigFor(language,fileName);
   if(!config)return {text,formatted:false,reason:"unsupported"};
   try{
     const formatted=await prettier.format(text,{...config,filepath:fileName,singleQuote:false,semi:true,tabWidth:2,useTabs:false});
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
   setTree(t=>[...t]);setOpen(o=>[...o]);touch();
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
   active.content=next;setTree(t=>[...t]);setOpen(o=>[...o]);touch();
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
   touch();setTree(t=>[...t]);setOpen(o=>[...o]);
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
       setWorkspaceRoot(payload.path);setWorkspaceRoots([payload.path]);setWorkspaceName(payload.name);setTree(mapped);setOpen([]);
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
         setWorkspaceRoot(root);setWorkspaceRoots(roots.length?roots:[root]);setWorkspaceName(payload.name);setTree(treeData);setOpen([]);
         const first=findFirstFile(treeData);if(first)await loadDiskNode(first);
         await restartTerminal(root);
       }catch(e){console.error(e);}
     }else if(command==="save"){await saveActive(false);
     }else if(command==="save-as"){await saveActive(true);
     }else if(command==="format-document"){await formatDocument(true);
     }else if(command==="format-selection"){await formatSelection();
     }else if(command==="save-all"){
       for(const n of open)if(n.filePath){const text=n.content||"";await api.saveFile(n.filePath,text);n.savedContent=text;}
       touch();
     }else if(command==="revert"){
       if(active?.filePath){const text=await api.readFile(active.filePath);active.content=text;active.savedContent=text;touch();setTree(t=>[...t]);setOpen(o=>[...o]);}
     }else if(command==="close-editor"){
       if(!active)return;const remaining=open.filter(n=>n!==active);setOpen(remaining);setActive(remaining[remaining.length-1]||null);
     }else if(command==="close-folder"){
       await stopTerminal();setWorkspaceRoot("");setWorkspaceRoots([]);setWorkspaceName("my-project");setTree(initial);setOpen([initial[0].children![0]]);setActive(initial[0].children![0]);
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
     }else if(command==="settings"){setActivity("settings");setSidebar(true);
     }else if(command==="keyboard-shortcuts"){
       alert("Ctrl+O  Open File\nCtrl+K Ctrl+O  Open Folder\nCtrl+K F  Close Folder\nCtrl+K N  New File (dialog)\nCtrl+N  New Text File\nCtrl+W  Close Editor\nCtrl+Shift+E / F / G / D / X  Explorer / Search / Git / Debug / Extensions\nCtrl+B  Toggle Sidebar\nCtrl+J  Toggle Terminal\nCtrl+Shift+A  Toggle Claude\nCtrl+K Z  Zen Mode\nCtrl+`  Toggle Terminal\nCtrl+S  Save\nCtrl+Shift+S  Save As\nCtrl+F4  Close Editor\nEsc  Exit Zen Mode");
     }else if(command==="new-terminal"){
       setBottom(true);setTimeout(()=>startTerminal(workspaceRoot||undefined),0);
     }
   });
 },[active,open,tree,workspaceRoot,workspaceRoots,workspaceName,autoSave,terminalId,terminalCwd]);

 useEffect(()=>{
   if(autoSave&&active?.filePath){
     const node=active,text=node.content||"";
     const timer=setTimeout(async()=>{await (window as any).ide.saveFile(node.filePath,text);node.savedContent=text;touch();},500);
     return()=>clearTimeout(timer);
   }
 },[active?.content,autoSave]);

 useEffect(()=>{
   const key=(e:KeyboardEvent)=>{
     const k=e.key.toLowerCase();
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

 const files=useMemo(()=>flatten(tree),[tree]);

 function updateContent(v?:string){
   if(!active)return;
   active.content=v||"";setTree([...tree]);setOpen([...open]);touch();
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

 const defineThemes=(monaco:any)=>{
   const defs:any={
     "local-midnight":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"6A9955"},
         {token:"keyword",foreground:"569CD6"},
         {token:"string",foreground:"CE9178"},
         {token:"number",foreground:"B5CEA8"},
         {token:"type",foreground:"4EC9B0"},
         {token:"function",foreground:"DCDCAA"},
         {token:"variable",foreground:"9CDCFE"}
       ],
       colors:{
         "editor.background":"0B0F14","editor.foreground":"D7DDE5",
         "editorCursor.foreground":"65A7FF","editorLineNumber.foreground":"59636E",
         "editorLineNumber.activeForeground":"D7DDE5","editor.lineHighlightBackground":"111821",
         "editor.selectionBackground":"264F78","editor.inactiveSelectionBackground":"1D3854",
         "editorIndentGuide.background":"1B222C","editorIndentGuide.activeBackground":"303A48",
         "editorWhitespace.foreground":"27313D","editorGutter.background":"0B0F14",
         "editorWidget.background":"11161D","editorWidget.border":"242B35",
         "editorSuggestWidget.background":"11161D","editorSuggestWidget.border":"242B35",
         "editorSuggestWidget.foreground":"D7DDE5","editorSuggestWidget.selectedBackground":"1D334B",
         "minimap.background":"0B0F14","minimapSlider.background":"263240AA",
         "minimapSlider.hoverBackground":"3C4D62AA","scrollbarSlider.background":"26324099"
       }
     },
     "local-dracula":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"6272A4"},{token:"keyword",foreground:"FF79C6"},
         {token:"string",foreground:"F1FA8C"},{token:"number",foreground:"BD93F9"},
         {token:"type",foreground:"8BE9FD"},{token:"function",foreground:"50FA7B"}
       ],
       colors:{
         "editor.background":"282A36","editor.foreground":"F8F8F2","editorCursor.foreground":"F8F8F0",
         "editorLineNumber.foreground":"6272A4","editorLineNumber.activeForeground":"F8F8F2",
         "editor.lineHighlightBackground":"30313D","editor.selectionBackground":"44475A",
         "editor.inactiveSelectionBackground":"3A3C4E","editorIndentGuide.background":"343746",
         "editorIndentGuide.activeBackground":"6272A4","editorGutter.background":"282A36",
         "editorWidget.background":"21222C","editorWidget.border":"44475A",
         "editorSuggestWidget.background":"21222C","editorSuggestWidget.selectedBackground":"44475A",
         "minimap.background":"282A36","minimapSlider.background":"6272A466",
         "minimapSlider.hoverBackground":"6272A488","scrollbarSlider.background":"6272A455"
       }
     },
     "local-one-dark":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"5C6370"},{token:"keyword",foreground:"C678DD"},
         {token:"string",foreground:"98C379"},{token:"number",foreground:"D19A66"},
         {token:"type",foreground:"E5C07B"},{token:"function",foreground:"61AFEF"}
       ],
       colors:{
         "editor.background":"282C34","editor.foreground":"ABB2BF","editorCursor.foreground":"61AFEF",
         "editorLineNumber.foreground":"4B5263","editorLineNumber.activeForeground":"ABB2BF",
         "editor.lineHighlightBackground":"2C313C","editor.selectionBackground":"3E4451",
         "editor.inactiveSelectionBackground":"353B45","editorIndentGuide.background":"3B4048",
         "editorIndentGuide.activeBackground":"5C6370","editorGutter.background":"282C34",
         "editorWidget.background":"21252B","editorWidget.border":"3A4048",
         "editorSuggestWidget.background":"21252B","editorSuggestWidget.selectedBackground":"2C313C",
         "minimap.background":"282C34","minimapSlider.background":"4B526366",
         "minimapSlider.hoverBackground":"5C637088","scrollbarSlider.background":"4B526355"
       }
     },
     "local-nord":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"616E88"},{token:"keyword",foreground:"81A1C1"},
         {token:"string",foreground:"A3BE8C"},{token:"number",foreground:"B48EAD"},
         {token:"type",foreground:"8FBCBB"},{token:"function",foreground:"88C0D0"}
       ],
       colors:{
         "editor.background":"2E3440","editor.foreground":"ECEFF4","editorCursor.foreground":"88C0D0",
         "editorLineNumber.foreground":"616E88","editorLineNumber.activeForeground":"ECEFF4",
         "editor.lineHighlightBackground":"353C4A","editor.selectionBackground":"434C5E",
         "editor.inactiveSelectionBackground":"3D4555","editorIndentGuide.background":"3B4252",
         "editorIndentGuide.activeBackground":"616E88","editorGutter.background":"2E3440",
         "editorWidget.background":"3B4252","editorWidget.border":"4C566A",
         "editorSuggestWidget.background":"3B4252","editorSuggestWidget.selectedBackground":"434C5E",
         "minimap.background":"2E3440","minimapSlider.background":"616E8866",
         "minimapSlider.hoverBackground":"81A1C188","scrollbarSlider.background":"616E8855"
       }
     },
     "local-tokyo":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"565F89"},{token:"keyword",foreground:"BB9AF7"},
         {token:"string",foreground:"9ECE6A"},{token:"number",foreground:"FF9E64"},
         {token:"type",foreground:"2AC3DE"},{token:"function",foreground:"7AA2F7"}
       ],
       colors:{
         "editor.background":"1A1B26","editor.foreground":"C0CAF5","editorCursor.foreground":"7AA2F7",
         "editorLineNumber.foreground":"3B4261","editorLineNumber.activeForeground":"C0CAF5",
         "editor.lineHighlightBackground":"1E2030","editor.selectionBackground":"283457",
         "editor.inactiveSelectionBackground":"252A40","editorIndentGuide.background":"24283B",
         "editorIndentGuide.activeBackground":"3B4261","editorGutter.background":"1A1B26",
         "editorWidget.background":"16161E","editorWidget.border":"292E42",
         "editorSuggestWidget.background":"16161E","editorSuggestWidget.selectedBackground":"283457",
         "minimap.background":"1A1B26","minimapSlider.background":"3B426166",
         "minimapSlider.hoverBackground":"7AA2F788","scrollbarSlider.background":"3B426155"
       }
     },
     "local-monokai":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"75715E"},{token:"keyword",foreground:"F92672"},
         {token:"string",foreground:"E6DB74"},{token:"number",foreground:"AE81FF"},
         {token:"type",foreground:"66D9EF"},{token:"function",foreground:"A6E22E"}
       ],
       colors:{
         "editor.background":"272822","editor.foreground":"F8F8F2","editorCursor.foreground":"F8F8F0",
         "editorLineNumber.foreground":"75715E","editorLineNumber.activeForeground":"F8F8F2",
         "editor.lineHighlightBackground":"2D2E27","editor.selectionBackground":"49483E",
         "editor.inactiveSelectionBackground":"414138","editorIndentGuide.background":"3E4038",
         "editorIndentGuide.activeBackground":"75715E","editorGutter.background":"272822",
         "editorWidget.background":"1E1F1C","editorWidget.border":"3E4038",
         "editorSuggestWidget.background":"1E1F1C","editorSuggestWidget.selectedBackground":"3E4038",
         "minimap.background":"272822","minimapSlider.background":"75715E66",
         "minimapSlider.hoverBackground":"A6E22E55","scrollbarSlider.background":"75715E55"
       }
     },
     "local-gruvbox":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"928374"},{token:"keyword",foreground:"FB4934"},
         {token:"string",foreground:"B8BB26"},{token:"number",foreground:"D3869B"},
         {token:"type",foreground:"8EC07C"},{token:"function",foreground:"FABD2F"}
       ],
       colors:{
         "editor.background":"282828","editor.foreground":"EBDBB2","editorCursor.foreground":"FABD2F",
         "editorLineNumber.foreground":"665C54","editorLineNumber.activeForeground":"EBDBB2",
         "editor.lineHighlightBackground":"302F2B","editor.selectionBackground":"504945",
         "editor.inactiveSelectionBackground":"45403D","editorIndentGuide.background":"3C3836",
         "editorIndentGuide.activeBackground":"665C54","editorGutter.background":"282828",
         "editorWidget.background":"1D2021","editorWidget.border":"504945",
         "editorSuggestWidget.background":"1D2021","editorSuggestWidget.selectedBackground":"3C3836",
         "minimap.background":"282828","minimapSlider.background":"665C5466",
         "minimapSlider.hoverBackground":"FABD2F55","scrollbarSlider.background":"665C5455"
       }
     },
     "local-catppuccin":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"6C7086"},{token:"keyword",foreground:"CBA6F7"},
         {token:"string",foreground:"A6E3A1"},{token:"number",foreground:"FAB387"},
         {token:"type",foreground:"89DCEB"},{token:"function",foreground:"89B4FA"}
       ],
       colors:{
         "editor.background":"1E1E2E","editor.foreground":"CDD6F4","editorCursor.foreground":"CBA6F7",
         "editorLineNumber.foreground":"585B70","editorLineNumber.activeForeground":"CDD6F4",
         "editor.lineHighlightBackground":"232336","editor.selectionBackground":"313244",
         "editor.inactiveSelectionBackground":"2A2B3D","editorIndentGuide.background":"313244",
         "editorIndentGuide.activeBackground":"585B70","editorGutter.background":"1E1E2E",
         "editorWidget.background":"181825","editorWidget.border":"313244",
         "editorSuggestWidget.background":"181825","editorSuggestWidget.selectedBackground":"313244",
         "minimap.background":"1E1E2E","minimapSlider.background":"585B7066",
         "minimapSlider.hoverBackground":"CBA6F755","scrollbarSlider.background":"585B7055"
       }
     },
     "local-solarized":{
       base:"vs",inherit:true,
       rules:[
         {token:"comment",foreground:"93A1A1"},{token:"keyword",foreground:"859900"},
         {token:"string",foreground:"2AA198"},{token:"number",foreground:"D33682"},
         {token:"type",foreground:"268BD2"},{token:"function",foreground:"B58900"}
       ],
       colors:{
         "editor.background":"FDF6E3","editor.foreground":"586E75","editorCursor.foreground":"268BD2",
         "editorLineNumber.foreground":"93A1A1","editorLineNumber.activeForeground":"586E75",
         "editor.lineHighlightBackground":"F7F0DD","editor.selectionBackground":"EEE8D5",
         "editor.inactiveSelectionBackground":"E5DEC9","editorIndentGuide.background":"E6DFCC",
         "editorIndentGuide.activeBackground":"B7B0A0","editorGutter.background":"FDF6E3",
         "editorWidget.background":"EEE8D5","editorWidget.border":"D6CFB9",
         "editorSuggestWidget.background":"EEE8D5","editorSuggestWidget.selectedBackground":"D6CFB9",
         "minimap.background":"FDF6E3","minimapSlider.background":"93A1A155",
         "minimapSlider.hoverBackground":"268BD255","scrollbarSlider.background":"93A1A155"
       }
     },
     "local-github":{
       base:"vs",inherit:true,
       rules:[
         {token:"comment",foreground:"6E7781"},{token:"keyword",foreground:"CF222E"},
         {token:"string",foreground:"0A3069"},{token:"number",foreground:"0550AE"},
         {token:"type",foreground:"8250DF"},{token:"function",foreground:"8250DF"}
       ],
       colors:{
         "editor.background":"FFFFFF","editor.foreground":"24292F","editorCursor.foreground":"0969DA",
         "editorLineNumber.foreground":"8C959F","editorLineNumber.activeForeground":"24292F",
         "editor.lineHighlightBackground":"F6F8FA","editor.selectionBackground":"B6D7FF",
         "editor.inactiveSelectionBackground":"DCEBFA","editorIndentGuide.background":"D8DEE4",
         "editorIndentGuide.activeBackground":"8C959F","editorGutter.background":"FFFFFF",
         "editorWidget.background":"F6F8FA","editorWidget.border":"D0D7DE",
         "editorSuggestWidget.background":"FFFFFF","editorSuggestWidget.selectedBackground":"D8DEE4",
         "minimap.background":"FFFFFF","minimapSlider.background":"8C959F44",
         "minimapSlider.hoverBackground":"0969DA44","scrollbarSlider.background":"8C959F44"
       }
     },
     "local-paper":{
       base:"vs",inherit:true,
       rules:[
         {token:"comment",foreground:"8A8175"},{token:"keyword",foreground:"7B3FA1"},
         {token:"string",foreground:"567D46"},{token:"number",foreground:"B05A00"},
         {token:"type",foreground:"276B7C"},{token:"function",foreground:"9B4DCA"}
       ],
       colors:{
         "editor.background":"F4F1EA","editor.foreground":"34312D","editorCursor.foreground":"9B4DCA",
         "editorLineNumber.foreground":"9A938A","editorLineNumber.activeForeground":"34312D",
         "editor.lineHighlightBackground":"ECE8E0","editor.selectionBackground":"DDD4C4",
         "editor.inactiveSelectionBackground":"E5E0D7","editorIndentGuide.background":"D8D2C7",
         "editorIndentGuide.activeBackground":"9A938A","editorGutter.background":"F4F1EA",
         "editorWidget.background":"EBE7DF","editorWidget.border":"CBC4B7",
         "editorSuggestWidget.background":"F4F1EA","editorSuggestWidget.selectedBackground":"DDD4C4",
         "minimap.background":"F4F1EA","minimapSlider.background":"9A938A44",
         "minimapSlider.hoverBackground":"9B4DCA44","scrollbarSlider.background":"9A938A44"
       }
     }
   };
   const hex=(c:string)=>c.startsWith("#")?c:"#"+c;
   Object.entries(defs).forEach(([name,def]:any)=>{
     const bg=hex(def.colors?.["editor.background"]||"000000");
     const mini=hex(def.colors?.["minimap.background"]||bg);
     def.colors={
       ...(def.colors||{}),
       "editorError.background":bg,"editorError.foreground":hex(def.colors?.["editor.foreground"]||bg),"editorError.border":bg,
       "editorWarning.background":bg,"editorWarning.foreground":hex(def.colors?.["editor.foreground"]||bg),"editorWarning.border":bg,
       "editorInfo.background":bg,"editorInfo.foreground":hex(def.colors?.["editor.foreground"]||bg),"editorInfo.border":bg,
       "editorHint.background":bg,"editorHint.foreground":hex(def.colors?.["editor.foreground"]||bg),"editorHint.border":bg,
       "editorOverviewRuler.errorForeground":bg,"editorOverviewRuler.warningForeground":bg,"editorOverviewRuler.infoForeground":bg,
       "editorOverviewRuler.bracketMatchForeground":bg,
       "editorMarkerNavigationError.headerBackground":bg,"editorMarkerNavigationWarning.headerBackground":bg,"editorMarkerNavigationInfo.headerBackground":bg,
       "minimap.errorHighlight":mini,"minimap.warningHighlight":mini,"minimap.infoHighlight":mini,"minimap.selectionHighlight":mini,"minimap.findMatchHighlight":mini,
       "minimapGutter.deletedBackground":mini,"minimapGutter.modifiedBackground":mini,"minimapGutter.addedBackground":mini
     };
     for(const k of Object.keys(def.colors))def.colors[k]=hex(String(def.colors[k]));
     monaco.editor.defineTheme(name,def);
   });
 };

 return <div className={zen?"app zen":"app"}>
  <BackgroundLayer bg={bg}/>
  {!zen&&<header className="titlebar">
   <div className="brand">◈ RYN</div><div className="workspace">{workspaceName}</div>
   <div className="top-actions">
    <button title="Toggle Sidebar (Ctrl+B)" onClick={()=>setSidebar(v=>!v)}><PanelLeft size={16}/></button>
    <button title="Claude (Ctrl+Shift+A)" onClick={()=>setAiPanel(v=>!v)}><Sparkles size={16}/></button>
    <button title="Toggle Terminal (Ctrl+J)" onClick={()=>setBottom(v=>!v)}><TerminalSquare size={16}/></button>
    <label className="theme-picker" title="Color Theme — choose an editor + UI theme"><Palette size={15}/><select value={themeId} onChange={e=>setThemeId(e.target.value)}>{themes.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    <button title="Background photos" onClick={()=>{setActivity("ai");setSidebar(true)}}><ImageIcon size={16}/></button>
    <button title="Zen Mode (Ctrl+Shift+Z)" onClick={()=>setZen(true)}><Maximize2 size={16}/></button>
    <button title="Save" onClick={()=>saveActive(false)}><Save size={16}/></button>
    <button title="Settings" onClick={()=>{setActivity("settings");setSidebar(true)}}><Settings size={16}/></button>
   </div>
  </header>}
  <div className="body">
   {!zen&&<aside className="activity">
    {[[Files,"explorer"],[Search,"search"],[GitBranch,"git"],[Bug,"debug"],[Boxes,"extensions"],[ImageIcon,"ai"],[Plug,"mcp"],[Settings,"settings"]].map(([Icon,key]:any)=><button key={key} className={activity===key?"active":""} onClick={()=>{setActivity(key);setSidebar(true)}} title={key}><Icon size={21}/></button>)}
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
    {activity==="search"&&<><div className="side-head">SEARCH</div><input className="search" placeholder="Search files..." value={query} onChange={e=>setQuery(e.target.value)}/>{files.filter(f=>f.name.toLowerCase().includes(query.toLowerCase())).map(f=><div key={f.filePath||f.name} className="result" onClick={()=>activateNode(f)}>{f.name}</div>)}</>}
    {activity==="git"&&<><div className="side-head">SOURCE CONTROL</div><div className="git-state">● Changes</div><div className="result">M {active?.name||"main.py"}</div><button className="primary">Commit</button></>}
    {activity==="debug"&&<><div className="side-head">RUN & DEBUG</div><button className="primary"><Play size={14}/> Run current file</button><div className="hint">Configure launch.json for custom debug targets.</div></>}
    {activity==="extensions"&&<><div className="side-head">EXTENSIONS</div><input className="search" placeholder="Search extensions" value={extensionQuery} onChange={e=>setExtensionQuery(e.target.value)}/><div className="extension-settings"><label><input type="checkbox" checked={formatOnSave} onChange={e=>setFormatOnSave(e.target.checked)}/> Format On Save</label></div>{extensions.filter(x=>(x.name+" "+x.publisher+" "+x.description).toLowerCase().includes(extensionQuery.toLowerCase())).map(x=><div key={x.id} className={x.id==="prettier"?"extension extension-featured":"extension"}><Boxes size={16}/><span><b>{x.name}</b><small>{x.publisher} · {x.description}</small>{x.id==="prettier"&&<small className="extension-status">{x.enabled?"Enabled · Ctrl+Shift+I formats the current file":"Disabled"}</small>}</span>{x.id==="prettier"&&<button className="extension-toggle" onClick={()=>setPrettierEnabled(v=>!v)}>{x.enabled?"Disable":"Enable"}</button>}</div>)}</>}
    {activity==="settings"&&<SettingsView info={envInfo} tools={envTools} loading={envLoading} overrides={toolOverrides} onRefresh={()=>loadEnvironment()} onOverride={(id:string,v:string)=>{const n=setToolOverride(id,v);void loadEnvironment(n);}} onCopy={(t:string)=>(window as any).ide?.copyText?.(t)} onReveal={(p:string)=>(window as any).ide?.reveal?.(p)} formatOnSave={formatOnSave} setFormatOnSave={setFormatOnSave} autoSave={autoSave}/>}
    {activity==="mcp"&&<McpPanel follow={mcpFollow} setFollow={setMcpFollow} workspaceRoot={workspaceRoot}/>}
    {activity==="ai"&&<AISettings bg={bg} themeId={themeId} setThemeId={setThemeId}/>}
   </aside>}
   <main className="main">
    <div className="tabs">{open.map(f=><button key={f.name+String(f.filePath)} className={active===f?"tab active-tab":"tab"} onClick={()=>setActive(f)}><FileCode2 size={14}/>{f.name}{isDirty(f)&&<i className="dirty-dot" title="Unsaved changes">●</i>}<span onClick={(e)=>{e.stopPropagation();const rem=open.filter(x=>x!==f);setOpen(rem);if(active===f)setActive(rem[rem.length-1]||null)}}>×</span></button>)}</div>
    <div className="editor"><AiPresence/><Editor beforeMount={(monaco:any)=>{disableMonacoDiagnostics(monaco);defineThemes(monaco)}} onMount={(editor:any,monaco:any)=>{editorRef.current=editor;clearMonacoMarkers(monaco,editor.getModel());editor.onDidChangeModel(()=>clearMonacoMarkers(monaco,editor.getModel()));}} theme={currentTheme.monaco} language={active?.language||"plaintext"} value={active?.content||""} onChange={updateContent} options={{fontSize:14,lineHeight:22,minimap:{enabled:false},automaticLayout:true,tabSize:2,wordWrap:"off",smoothScrolling:true,renderLineHighlight:"line",renderValidationDecorations:"off",cursorBlinking:"smooth",cursorSmoothCaretAnimation:"on",padding:{top:10,bottom:10},scrollBeyondLastLine:false,bracketPairColorization:{enabled:true},guides:{bracketPairs:true,highlightActiveBracketPair:true,indentation:true},fontLigatures:true,stickyScroll:{enabled:true},overviewRulerLanes:0,overviewRulerBorder:false,hideCursorInOverviewRuler:true,renderWhitespace:"selection",scrollbar:{verticalScrollbarSize:10,horizontalScrollbarSize:10},glyphMargin:false,lineDecorationsWidth:12}}/></div>
    {bottom&&!zen&&<div className="terminal-resize" onMouseDown={startTerminalResize} title="Drag to resize terminal"/>}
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
   {!zen&&<ClaudePanel hidden={!aiPanel} workspaceKey={workspaceRoots.join("|")||workspaceRoot} onClose={()=>setAiPanel(false)}/>}
  </div>
  {!zen&&<footer><span>{workspaceRoot?"main":"No Folder"}</span><span>{active?.name||"No file"}</span><span>UTF-8</span><span>Spaces: 2</span><span>{currentTheme.name}</span><span>Prettier: {prettierEnabled?"On":"Off"}</span><span style={{cursor:"pointer"}} onClick={()=>setAiPanel(v=>!v)}>Claude</span></footer>}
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
  <div className="set-title">Editor</div>
  <div className="extension-settings"><label><input type="checkbox" checked={p.formatOnSave} onChange={e=>p.setFormatOnSave(e.target.checked)}/> Format on save (Prettier)</label></div>
  <div className="hint">Auto save: {p.autoSave?"On":"Off"} (File menu). Themes are under the picture icon.</div>
 </>
}
function AISettings(p:any){
 return <><div className="side-head">APPEARANCE</div><div className="hint">Claude's key and access settings are in the Claude panel on the right.</div><div className="theme-section"><label>Color Theme</label><div className="theme-grid">{themes.map(t=><button key={t.id} className={p.themeId===t.id?"theme-card selected":"theme-card"} onClick={()=>p.setThemeId(t.id)}>{t.name}</button>)}</div></div><BackgroundSettings bg={p.bg}/><div className="hint">Ctrl+B sidebar · Ctrl+J terminal · Ctrl+Shift+A Claude · Ctrl+K Z Zen Mode.</div></>
}
export default App;
