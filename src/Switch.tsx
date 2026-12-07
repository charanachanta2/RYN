import React from "react";

/** An on/off toggle switch. */
export default function Switch({checked,onChange,label,title,disabled}:{checked:boolean;onChange:(v:boolean)=>void;label?:string;title?:string;disabled?:boolean}){
 return <label className={"switch"+(disabled?" disabled":"")} title={title}>
  {label&&<span className="switch-label">{label}</span>}
  <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={e=>onChange(e.target.checked)}/>
  <span className="switch-track"><span className="switch-knob"/></span>
 </label>;
}
