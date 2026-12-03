import React,{useEffect,useRef,useState} from "react";
import {Sparkles} from "lucide-react";
import {AI_EDITOR} from "./aiCursor";

type Activity={id:string;phase:"start"|"end";tool:string;target:string;who:string;ok?:boolean};
const VERBS:Record<string,string>={get_workspace:"looking at your workspace",list_files:"looking through the project",read_file:"reading",search_files:"searching for",write_file:"writing",edit_file:"editing",create_folder:"creating folder",rename_path:"moving",delete_path:"deleting",open_file:"opening",run_command:"running a command"};
const short=(s:string)=>{const t=/[\\/]/.test(s)?s.split(/[\\/]/).filter(Boolean).pop()||s:s;return t.length>40?t.slice(0,40)+"…":t;};

// Floating "Claude is editing app.py" badge over the editor
export default function AiPresence(){
 const [current,setCurrent]=useState<Activity|null>(null);
 const timer=useRef(0);
 useEffect(()=>{
   const api=(window as any).ide;
   if(!api?.onAiActivity)return;
   return api.onAiActivity((a:Activity)=>{
     window.clearTimeout(timer.current);
     AI_EDITOR.name=a.who||"AI";
     setCurrent(a);
     // Stay long enough to be read, even when the action is instant
     if(a.phase==="end")timer.current=window.setTimeout(()=>setCurrent(null),2600);
   });
 },[]);
 if(!current)return null;
 const done=current.phase==="end";
 const target=["get_workspace","list_files","run_command"].includes(current.tool)?"":short(current.target);
 return <div className={done?(current.ok?"ai-presence done":"ai-presence failed"):"ai-presence"} role="status">
  <Sparkles size={14}/>
  <span><b>{current.who}</b> {done?(current.ok?"finished ":"could not finish "):"is "}{VERBS[current.tool]||"working"} {target&&<em>{target}</em>}</span>
  {!done&&<i className="dots"><i/><i/><i/></i>}
 </div>
}
