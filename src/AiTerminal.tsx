import React,{useEffect,useRef} from "react";
import {Terminal} from "@xterm/xterm";
import {FitAddon} from "@xterm/addon-fit";

type Props={visible:boolean;height:number;colors:{bg:string;text:string;accent:string};onStart:()=>void;onRunning:(id:string|null)=>void};

// Shows the commands the AI runs, live. You can type into a running command.
export default function AiTerminal({visible,height,colors,onStart,onRunning}:Props){
 const host=useRef<HTMLDivElement>(null);
 const term=useRef<Terminal|null>(null);
 const fit=useRef<FitAddon|null>(null);
 const running=useRef<string|null>(null);
 const callbacks=useRef({onStart,onRunning});
 callbacks.current={onStart,onRunning};

 const resize=()=>{
   if(!host.current||host.current.clientHeight<20||!term.current)return;
   try{fit.current!.fit();if(running.current)(window as any).ide?.aiRunResize?.(running.current,term.current.cols,term.current.rows);}catch{}
 };

 useEffect(()=>{
   const api=(window as any).ide;
   const t=new Terminal({fontFamily:'"Cascadia Mono",Consolas,"DejaVu Sans Mono",monospace',fontSize:13,cursorBlink:true,scrollback:5000,allowTransparency:true});
   const f=new FitAddon();
   t.loadAddon(f);t.open(host.current!);
   term.current=t;fit.current=f;
   t.writeln("\x1b[2mCommands run by AI appear here.\x1b[0m");
   const input=t.onData(d=>{if(running.current)api?.aiRunInput?.(running.current,d);});
   const off=api?.onAiRun?.((kind:string,e:any)=>{
     if(kind==="start"){
       running.current=e.id;callbacks.current.onRunning(e.id);callbacks.current.onStart();
       t.write(`\r\n\x1b[1;35m✦ ${String(e.who).replace(/[\x00-\x1f\x7f]/g,"")}\x1b[0m \x1b[2m${e.cwd}\x1b[0m\r\n\x1b[1;36m❯\x1b[0m ${e.command}\r\n`);
       setTimeout(resize,60);
     }else if(kind==="data")t.write(e.pipe?e.data.replace(/\r?\n/g,"\r\n"):e.data);
     else{
       running.current=null;callbacks.current.onRunning(null);
       const ok=e.code===0&&!e.note;
       t.write(`\x1b[0m\r\n${ok?"\x1b[32m✓ done":"\x1b[31m✗ "+(e.note||"exit code "+e.code)}\x1b[0m\r\n`);
     }
   });
   const watch=new ResizeObserver(()=>resize());
   watch.observe(host.current!);
   return()=>{off?.();input.dispose();watch.disconnect();t.dispose();};
 },[]);

 useEffect(()=>{if(term.current)term.current.options.theme={background:colors.bg,foreground:colors.text,cursor:colors.accent};},[colors.bg,colors.text,colors.accent]);
 useEffect(()=>{if(visible){const t=setTimeout(resize,30);return()=>clearTimeout(t);}},[visible,height]);

 return <div className="ai-terminal" style={{display:visible?"block":"none"}}><div ref={host}/></div>
}
