import React,{useEffect,useState} from "react";

type Account={signedIn:boolean;user:{id:string;username:string}|null;endpoint:string;offline:boolean};
type Probe={reachable:boolean;accountsExist:boolean;registrationOpen:boolean};

/** The optional LocalGPT account. Shown only inside the LocalGPT panel; the rest of RYN never asks you to sign in. */
export default function AccountPanel({embedded=false}:{embedded?:boolean}){
 const api=(window as any).ide;
 const [status,setStatus]=useState<Account|null>(null);
 const [probe,setProbe]=useState<Probe|null>(null);
 const [mode,setMode]=useState<"login"|"register">("login");
 const [username,setUsername]=useState("");
 const [password,setPassword]=useState("");
 const [again,setAgain]=useState("");
 const [endpoint,setEndpoint]=useState("");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);

 useEffect(()=>{
  if(!api?.accountStatus)return;
  api.accountStatus().then((s:Account)=>{setStatus(s);setEndpoint(s.endpoint);});
  return api.onAccountChanged((s:Account)=>setStatus(s));
 },[]);

 useEffect(()=>{
  if(!api?.accountProbe||!endpoint||status?.signedIn)return;
  let live=true;
  const check=async()=>{const p:Probe=await api.accountProbe(endpoint);if(!live)return;setProbe(p);if(p.reachable&&!p.accountsExist)setMode("register");};
  void check();
  const t=setInterval(check,4000);
  return()=>{live=false;clearInterval(t);};
 },[endpoint,status?.signedIn]);

 if(!status)return <>{!embedded&&<div className="side-head">ACCOUNT</div>}<div className="hint">Available in the desktop app.</div></>;

 if(status.signedIn&&status.user){
  return <>
   {!embedded&&<div className="side-head">ACCOUNT</div>}
   <div className="hint"><b>{status.user.username}</b><br/>{status.offline?"LocalGPT isn't running right now. You stay signed in.":"Signed in with your LocalGPT account. The same one works in LocalGPT and Write It."}</div>
   <div className="tool-actions mcp-actions"><button onClick={async()=>setStatus(await api.accountSignOut())}>Sign out</button></div>
   <div className="hint">Manage signed-in apps and your password in LocalGPT, under Account.</div>
  </>;
 }

 const register=mode==="register";
 const canRegister=probe?probe.registrationOpen:true;
 const submit=async(e:React.FormEvent)=>{
  e.preventDefault();setError("");
  if(!username.trim()||!password)return setError("Enter your username and password.");
  if(register&&password!==again)return setError("The two passwords don't match.");
  setBusy(true);
  try{const r=await api.accountSignIn(mode,username,password,endpoint);if(r.ok)setStatus(r.status);else setError(r.error);}
  finally{setBusy(false);}
 };

 return <form onSubmit={submit}>
  {!embedded&&<div className="side-head">ACCOUNT</div>}
  <div className="hint">{register?"Create one account on LocalGPT. Use the same username and password in Write It.":"Sign in with your LocalGPT account. It is the same one you use in LocalGPT and Write It."}</div>
  {probe&&!probe.reachable&&<div className="create-error">Can't reach LocalGPT at {endpoint}. Start LocalGPT first. This checks again by itself.</div>}
  <div className="tool-actions mcp-actions">
   <button type="button" onClick={()=>{setMode("login");setError("");}} style={!register?{color:"var(--text)"}:undefined}>Sign in</button>
   <button type="button" disabled={!canRegister} onClick={()=>{setMode("register");setError("");}} style={register?{color:"var(--text)"}:undefined}>Create account</button>
  </div>
  {!canRegister&&<div className="hint">New accounts are turned off on this LocalGPT.</div>}
  <label>Username</label>
  <input className="search" value={username} autoComplete="username" autoCapitalize="off" spellCheck={false} onChange={e=>setUsername(e.target.value)}/>
  <label>Password</label>
  <input className="search" type="password" value={password} autoComplete={register?"new-password":"current-password"} onChange={e=>setPassword(e.target.value)}/>
  {register&&<><label>Repeat password</label><input className="search" type="password" value={again} autoComplete="new-password" onChange={e=>setAgain(e.target.value)}/><div className="hint">At least 8 characters.</div></>}
  {error&&<div className="create-error" role="alert">{error}</div>}
  <button className="primary" type="submit" disabled={busy}>{busy?"One moment…":register?"Create account":"Sign in"}</button>
  <div className="set-title">LocalGPT address</div>
  <input className="search" value={endpoint} aria-label="LocalGPT address" onChange={e=>setEndpoint(e.target.value)}/>
 </form>;
}
