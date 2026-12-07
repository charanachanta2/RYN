import React,{useEffect,useState} from "react";
import {X,ShieldCheck,FileText} from "lucide-react";
import {PRIVACY,TERMS,LEGAL_VERSION,LegalDoc} from "./legal";

type Props={doc:"privacy"|"terms";firstRun?:boolean;onClose:()=>void;onAccept?:()=>void;onDecline?:()=>void};

function Doc({d}:{d:LegalDoc}){
 return <div className="legal-doc">
  <h2>{d.title}</h2>
  <p className="legal-intro">{d.intro}</p>
  {d.blocks.map(b=><section key={b.h}>
   <h3>{b.h}</h3>
   {b.p?.map((t,i)=><p key={i}>{t}</p>)}
   {b.ul&&<ul>{b.ul.map((t,i)=><li key={i}>{t}</li>)}</ul>}
  </section>)}
 </div>;
}

export default function LegalModal({doc,firstRun,onClose,onAccept,onDecline}:Props){
 const [tab,setTab]=useState(doc);
 useEffect(()=>setTab(doc),[doc]);
 useEffect(()=>{
  if(firstRun)return;
  const k=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};
  window.addEventListener("keydown",k);return()=>window.removeEventListener("keydown",k);
 },[firstRun,onClose]);
 return <div className="modal-back" role="dialog" aria-modal="true" aria-label="Legal" onMouseDown={e=>{if(!firstRun&&e.target===e.currentTarget)onClose();}}>
  <div className="modal legal-modal">
   <div className="modal-head">
    <div className="legal-tabs">
     <button className={tab==="privacy"?"on":""} onClick={()=>setTab("privacy")}><ShieldCheck size={14}/> Privacy Policy</button>
     <button className={tab==="terms"?"on":""} onClick={()=>setTab("terms")}><FileText size={14}/> Terms and Conditions</button>
    </div>
    {!firstRun&&<button className="head-btn" title="Close" onClick={onClose}><X size={15}/></button>}
   </div>
   <div className="modal-body"><Doc d={tab==="privacy"?PRIVACY:TERMS}/></div>
   <div className="modal-foot">
    {firstRun?<>
     <small>Version {LEGAL_VERSION}. You can read these again any time from Help or Settings.</small>
     <span className="foot-actions">
      <button className="ghost" onClick={onDecline}>Exit RYN</button>
      <button className="solid" autoFocus onClick={onAccept}>I agree and continue</button>
     </span>
    </>:<>
     <small>Version {LEGAL_VERSION}</small>
     <span className="foot-actions"><button className="solid" onClick={onClose}>Close</button></span>
    </>}
   </div>
  </div>
 </div>;
}
