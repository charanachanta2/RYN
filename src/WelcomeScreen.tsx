import React from "react";
import {FolderOpen,FilePlus,Radio,Search,Command,Flame,Trophy} from "lucide-react";
import {ProgressTracker} from "./progress";
import {useTracker} from "./BadgesPanel";

type Props={recent:string[];onOpenFolder:()=>void;onNewFile:()=>void;onOpenRecent:(p:string)=>void;onBadges:()=>void;tracker:ProgressTracker|null;hasFolder:boolean};

export default function WelcomeScreen({recent,onOpenFolder,onNewFile,onOpenRecent,onBadges,tracker,hasFolder}:Props){
 useTracker(tracker);
 const c=tracker?tracker.view():null;
 const shortcuts:[any,string,string][]=[[Command,"Command Palette","Ctrl+Shift+P"],[Search,"Go to File","Ctrl+P"],[Search,"Search in Files","Ctrl+Shift+F"],[Radio,"Go Live (HTML/CSS/JS)","Alt+L"]];
 return <div className="welcome-screen">
  <div className="ws-inner">
   <h1>◈ RYN</h1>
   <p className="ws-tag">Your workspace. Your AI. Your way.</p>
   <div className="ws-cols">
    <div>
     <h4>Start</h4>
     <button className="ws-link" onClick={onOpenFolder}><FolderOpen size={15}/> Open Folder… <kbd>Ctrl+K Ctrl+O</kbd></button>
     <button className="ws-link" onClick={onNewFile}><FilePlus size={15}/> New File… <kbd>Ctrl+Alt+N</kbd></button>
     <h4>Recent</h4>
     {recent.length===0&&<div className="ws-muted">Folders you open appear here. RYN reopens your last folder automatically.</div>}
     {recent.slice(0,6).map(p=><button key={p} className="ws-link recent" title={p} onClick={()=>onOpenRecent(p)}><FolderOpen size={14}/> <b>{p.split(/[\\/]/).filter(Boolean).pop()||p}</b><small>{p}</small></button>)}
    </div>
    <div>
     <h4>Shortcuts</h4>
     {shortcuts.map(([I,l,k])=><div key={l} className="ws-row"><I size={14}/> <span>{l}</span><kbd>{k}</kbd></div>)}
     {c&&<>
      <h4>Your progress</h4>
      <button className="ws-link" onClick={onBadges}><Flame size={15} className={c.streak>0?"hot":""}/> {c.streak}-day streak · Level {c.level} {c.levelName}</button>
      <button className="ws-link" onClick={onBadges}><Trophy size={15}/> {c.badgesUnlocked} badge{c.badgesUnlocked===1?"":"s"} earned</button>
     </>}
    </div>
   </div>
   {!hasFolder&&<div className="ws-muted ws-foot">No sign-in needed. Sign in is only for the optional LocalGPT panel.</div>}
  </div>
 </div>;
}
