import React,{useEffect,useState} from "react";
import {Copy,RefreshCw} from "lucide-react";

type Status={enabled:boolean;running:boolean;error:string;port:number;token:string;access:"read"|"write";commands:boolean;url:string;bridgePath:string;activity?:Activity[]};
type Activity={tool:string;target:string;ok:boolean;error?:string;time:number};
type Props={follow:boolean;setFollow:(v:boolean)=>void;workspaceRoot:string};

function guides(s:Status){
 const bridge=s.bridgePath.replace(/\\/g,"/");
 const json=JSON.stringify({mcpServers:{"ryn":{command:"node",args:[bridge]}}},null,2);
 return [
  {id:"claude-desktop",name:"Claude Desktop",steps:"Settings → Developer → Edit Config. Add this (merge it if you already have mcpServers), then fully quit and reopen Claude.",code:json},
  {id:"claude-code",name:"Claude Code",steps:"Run once in a terminal:",code:`claude mcp add --scope user ryn -- node "${bridge}"`},
  {id:"codex",name:"Codex (OpenAI)",steps:"Run once in a terminal:",code:`codex mcp add ryn -- node "${bridge}"`},
  {id:"chatgpt",name:"ChatGPT (web)",steps:"ChatGPT cannot reach your PC directly. Create a tunnel in OpenAI Platform settings, install tunnel-client, set CONTROL_PLANE_API_KEY, run these, then add a custom MCP server in ChatGPT and choose Tunnel. Check your ChatGPT plan: some allow read tools only.",code:`tunnel-client init --sample sample_mcp_stdio_local --profile ryn --tunnel-id YOUR_TUNNEL_ID --mcp-command "node '${bridge}'"\ntunnel-client run --profile ryn`},
  {id:"cursor",name:"Cursor, Gemini CLI and others",steps:"Add to the client's MCP settings file:",code:json},
  {id:"http",name:"Any client that supports HTTP",steps:"Use this address and header. Keep the token private.",code:`URL: ${s.url}\nHeader: Authorization: Bearer ${s.token}`}
 ];
}

export default function McpPanel({follow,setFollow,workspaceRoot}:Props){
 const api=(window as any).ide;
 const [status,setStatus]=useState<Status|null>(null);
 const [activity,setActivity]=useState<Activity[]>([]);
 const [client,setClient]=useState("claude-desktop");
 const [port,setPort]=useState("");
 const [copied,setCopied]=useState(false);

 useEffect(()=>{
   if(!api?.mcpStatus)return;
   const take=(s:Status)=>{setStatus(s);setPort(String(s.port));};
   api.mcpStatus().then((s:Status)=>{take(s);setActivity(s.activity||[]);});
   const offStatus=api.onMcpChanged(take);
   const offActivity=api.onMcpActivity((list:Activity[])=>setActivity([...list]));
   return()=>{offStatus();offActivity();};
 },[]);

 if(!status)return <><div className="side-head">MCP CONNECTIONS</div><div className="hint">Available in the desktop app (npm run dev).</div></>;
 const update=async(patch:object)=>setStatus(await api.mcpUpdate(patch));
 const guide=guides(status).find(g=>g.id===client)!;
 const copy=async()=>{await api.copyText(guide.code);setCopied(true);setTimeout(()=>setCopied(false),1500);};
 const savePort=()=>{const n=Number(port);if(Number.isInteger(n)&&n>=1024&&n<=65535)void update({port:n});else setPort(String(status.port));};

 return <>
  <div className="side-head">MCP CONNECTIONS</div>
  <div className="hint">Let Claude, ChatGPT/Codex and other AI apps read and write the folder open here.</div>
  <div className="extension-settings"><label><input type="checkbox" checked={status.enabled} onChange={e=>update({enabled:e.target.checked})}/> Enable MCP server</label></div>
  <div className={status.running?"mcp-state on":"mcp-state"}>{status.running?`● Running on port ${status.port}`:"○ Off"}</div>
  {status.error&&<div className="create-error">{status.error}</div>}
  {status.running&&!workspaceRoot&&<div className="create-error">Open a folder (Ctrl+K Ctrl+O) so clients have something to work on.</div>}

  <div className="set-title">Permissions</div>
  <div className="extension-settings"><label><input type="checkbox" checked={status.access==="write"} onChange={e=>update({access:e.target.checked?"write":"read"})}/> Allow creating, editing and deleting files</label></div>
  <div className="hint">LocalGPT can save files here too when you are signed in with the same account (Account tab) and file changes are allowed.</div>
  <div className="extension-settings"><label><input type="checkbox" checked={status.commands} onChange={e=>update({commands:e.target.checked})}/> Allow commands (you approve each one)</label></div>
  <div className="extension-settings"><label><input type="checkbox" checked={follow} onChange={e=>setFollow(e.target.checked)}/> Open files as the AI changes them</label></div>

  {status.enabled&&<>
   <div className="set-title">Connect a client</div>
   <select className="search mcp-select" value={client} onChange={e=>setClient(e.target.value)}>{guides(status).map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
   <div className="hint">{guide.steps}</div>
   <pre className="mcp-code">{client==="http"?guide.code.replace(status.token,"•".repeat(12)):guide.code}</pre>
   <div className="tool-actions mcp-actions"><button onClick={copy}><Copy size={12}/> {copied?"Copied":"Copy"}</button></div>
   <div className="set-title">Advanced</div>
   <label>Port</label>
   <input className="search" value={port} onChange={e=>setPort(e.target.value)} onBlur={savePort} onKeyDown={e=>{if(e.key==="Enter")savePort();}}/>
   <div className="tool-actions mcp-actions"><button onClick={()=>update({newToken:true})}><RefreshCw size={12}/> New token</button></div>
  </>}

  <div className="set-title">Recent activity</div>
  {!activity.length&&<div className="hint">No calls yet.</div>}
  {activity.map((a,i)=><div key={a.time+"-"+i} className="mcp-log" title={a.error||a.target}><span className={a.ok?"ok":"bad"}>{a.ok?"✓":"✗"}</span> <b>{a.tool}</b> <small>{a.target}</small></div>)}
 </>
}
