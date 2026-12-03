import {useEffect,useRef} from "react";
import {changedRange,showAiCursor,AI_EDITOR} from "./aiCursor";

// Answers requests from the MCP server (in the Electron main process): reports
// what is open, and reflects changes made by Claude/ChatGPT in the editor.
type FileNode={name:string;type:"folder"|"file";content?:string;savedContent?:string;filePath?:string};
type Options<N extends FileNode>={
 workspaceRoot:string;workspaceRoots:string[];open:N[];active:N|null;follow:boolean;
 editorRef:{current:any};
 nodeFromFile:(path:string,content:string)=>N;
 setOpen:(update:(open:N[])=>N[])=>void;
 setActive:(node:N|null)=>void;
 refresh:()=>Promise<void>;
 touch:()=>void;
};

const isWindows=navigator.userAgent.includes("Windows");
const normal=(p:string)=>{const s=p.replace(/\\/g,"/").replace(/\/+$/,"");return isWindows?s.toLowerCase():s;};
const isDirty=(n:FileNode)=>n.savedContent!==undefined&&n.content!==n.savedContent;

export function useMcpBridge<N extends FileNode>(options:Options<N>){
 const latest=useRef(options);
 latest.current=options;
 // Tabs opened during this tick, before React has re-rendered
 const added=useRef<N[]>([]);
 added.current=added.current.filter(n=>!options.open.includes(n));

 useEffect(()=>{
   const api=(window as any).ide;
   if(!api?.onMcpRequest)return;

   const tabs=()=>[...latest.current.open,...added.current.filter(n=>!latest.current.open.includes(n))];
   const buffers=()=>{
     const list=tabs();
     const current=latest.current.active;
     if(current&&!list.includes(current))list.push(current);
     return list.filter(n=>n.filePath&&n.content!==undefined);
   };

   function context(){
     const o=latest.current;
     const editor=o.editorRef.current;
     const range=editor?.getSelection?.();
     const selected=range&&!range.isEmpty()?editor.getModel()?.getValueInRange(range):"";
     const roots=o.workspaceRoots.length?o.workspaceRoots:o.workspaceRoot?[o.workspaceRoot]:[];
     return {
       roots,
       activeFile:o.active?.filePath||null,
       selection:selected?{startLine:range.startLineNumber,endLine:range.endLineNumber,text:selected.slice(0,20000)}:null,
       openFiles:buffers().map(n=>({path:n.filePath,dirty:isDirty(n),content:isDirty(n)?n.content:undefined}))
     };
   }

   function show(path:string,content:string,focus:boolean){
     const o=latest.current;
     let node=buffers().find(n=>normal(n.filePath!)===normal(path));
     if(!node){
       node=o.nodeFromFile(path.replace(/\\/g,"/"),content);
       const created=node;
       added.current.push(created);
       o.setOpen(list=>[...list,created]);
     }
     if(focus)o.setActive(node);
     return node;
   }

   async function apply(event:any){
     const o=latest.current;
     if(event.kind==="changed"){
       const path=normal(event.path);
       const existing=buffers().filter(n=>normal(n.filePath!)===normal(event.path));
       // Never overwrite something the user typed while the change was in flight
       for(const n of existing)if(!isDirty(n)){n.content=event.content;n.savedContent=event.content;}
       const busy=!!o.active&&isDirty(o.active);
       if(o.follow&&!event.quiet)show(event.path,event.content,!busy);
       o.touch();
       if(!event.quiet){
         const range=changedRange(event.previous??"",event.content);
         // Wait for React to put the new text into the editor
         if(range)setTimeout(()=>{
           const showing=()=>{const a=latest.current.active;return !!a?.filePath&&normal(a.filePath)===path;};
           if(showing())showAiCursor(latest.current.editorRef.current,range,AI_EDITOR.name,showing);
         },180);
       }
       await o.refresh();
     }else if(event.kind==="removed"){
       const gone=normal(event.path);
       const hit=(n:N)=>!!n.filePath&&!isDirty(n)&&(normal(n.filePath)===gone||normal(n.filePath).startsWith(gone+"/"));
       added.current=added.current.filter(n=>!hit(n));
       o.setOpen(list=>list.filter(n=>!hit(n)));
       if(o.active&&hit(o.active))o.setActive(tabs().filter(n=>!hit(n)).pop()||null);
       await o.refresh();
     }else if(event.kind==="open"){
       const node=show(event.path,event.content,true);
       if(!isDirty(node)){node.content=event.content;node.savedContent=event.content;}
       o.touch();
       if(event.line)setTimeout(()=>{const e=latest.current.editorRef.current;e?.revealLineInCenter?.(event.line);e?.setPosition?.({lineNumber:event.line,column:1});},150);
     }else if(event.kind==="tree"){
       await o.refresh();
     }
   }

   return api.onMcpRequest(async(id:number,message:any)=>{
     try{
       if(message.type==="context")api.mcpReply(id,context());
       else{await apply(message.event);api.mcpReply(id,true);}
     }catch(e){console.error("[mcp]",e);}
   });
 },[]);
}
