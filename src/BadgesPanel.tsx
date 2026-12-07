import React,{useEffect,useMemo,useRef,useState,useSyncExternalStore} from "react";
import {Flame,Clock,CalendarDays,Sparkles,Keyboard,Save,Languages,Radio,Play,Search,Command,Bot,Folder,Palette,SlidersHorizontal,Moon,Sunrise,Swords,Trophy,Lock} from "lucide-react";
import {BADGES,BadgeDef,ProgressTracker,CODING_DAY_MS,dayKey,addDays,TIER_XP,TIER_ORDER} from "./progress";

const ICONS:Record<string,any>={flame:Flame,clock:Clock,calendar:CalendarDays,sparkles:Sparkles,keyboard:Keyboard,save:Save,languages:Languages,radio:Radio,play:Play,search:Search,command:Command,bot:Bot,folder:Folder,palette:Palette,sliders:SlidersHorizontal,moon:Moon,sunrise:Sunrise,swords:Swords};
export const badgeIcon=(name:string)=>ICONS[name]||Trophy;

export function useTracker(t:ProgressTracker|null){
 // Re-renders when the tracker reports a change (at most once a second)
 const sub=useMemo(()=>t?t.subscribe:(()=>()=>{}),[t]);
 const ver=useMemo(()=>t?t.getVersion:(()=>0),[t]);
 return useSyncExternalStore(sub,ver);
}

export function Medal({b,locked}:{b:BadgeDef;locked?:boolean}){
 const Icon=badgeIcon(b.icon);
 return <span className={`medal tier-${b.tier}${locked?" locked":""}`} aria-hidden><Icon size={18}/></span>;
}

const fmtMs=(ms:number)=>{const m=Math.floor(ms/60000);if(m<60)return `${m}m`;const h=Math.floor(m/60);return h<100?`${h}h ${m%60}m`:`${h}h`;};
const fmtNum=(n:number)=>n>=1000?(Math.round(n/100)/10)+"k":String(Math.floor(n));

const HEAT_WEEKS=20;
function Heatmap({days}:{days:Record<string,{ms:number}>}){
 const today=dayKey(new Date());
 const m=useMemo(()=>{
  const now=new Date();
  const last=addDays(today,6-now.getDay()); // the grid ends on this week's Saturday
  const cols:{k:string;lvl:number;future:boolean;ms:number}[][]=[];
  let activeDays=0,totalMs=0;
  for(let w=0;w<HEAT_WEEKS;w++){
   const col=[];
   for(let r=0;r<7;r++){
    const k=addDays(last,-((HEAT_WEEKS-1-w)*7+(6-r)));
    const ms=days[k]?.ms||0;
    const lvl=ms<=0?0:ms<CODING_DAY_MS?1:ms<15*60000?2:ms<45*60000?3:4;
    if(k<=today){totalMs+=ms;if(ms>=CODING_DAY_MS)activeDays++;}
    col.push({k,lvl,future:k>today,ms});
   }
   cols.push(col);
  }
  const monthOf=(k:string)=>Number(k.slice(5,7));
  const labels:{w:number;text:string}[]=[];
  cols.forEach((col,w)=>{
   const mo=monthOf(col[0].k);
   const prev=w>0?monthOf(cols[w-1][0].k):-1;
   if(mo===prev)return;
   if(w===0&&cols[1]&&monthOf(cols[1][0].k)!==mo)return; // would be squeezed against the next label
   const [y,mm,dd]=col[0].k.split("-").map(Number);
   labels.push({w,text:new Date(y,mm-1,dd).toLocaleDateString(undefined,{month:"short"})});
  });
  return {cols,labels,activeDays,totalMs};
 },[days,today]);
 const tip=(c:{k:string;ms:number;future:boolean})=>{
  const [y,mm,dd]=c.k.split("-").map(Number);
  const d=new Date(y,mm-1,dd).toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric",year:"numeric"});
  return c.future?d:c.ms>0?`${d} · ${fmtMs(Math.max(c.ms,60000))} active${c.ms>=CODING_DAY_MS?" ✓":""}`:`${d} · no activity`;
 };
 return <div className="heat2" role="img" aria-label={`Coding activity, last ${HEAT_WEEKS} weeks`}>
  <div className="heat-top"><span><b>{m.activeDays}</b> coding {m.activeDays===1?"day":"days"}</span><span>{fmtMs(m.totalMs)} total</span></div>
  <div className="heat-months" style={{gridTemplateColumns:`repeat(${HEAT_WEEKS},1fr)`}}>
   {m.labels.map(l=><span key={l.w} style={{gridColumn:`${l.w+1} / span ${Math.min(3,HEAT_WEEKS-l.w)}`}}>{l.text}</span>)}
  </div>
  <div className="heat-body">
   <div className="heat-days"><span/><span>Mon</span><span/><span>Wed</span><span/><span>Fri</span><span/></div>
   <div className="heat-grid" style={{gridTemplateColumns:`repeat(${HEAT_WEEKS},1fr)`}}>
    {m.cols.map((col,w)=><div className="heat-col" key={w}>
     {col.map(c=><i key={c.k} title={tip(c)} className={"heat-cell l"+c.lvl+(c.future?" fut":"")+(c.k===today?" today":"")}/>)}
    </div>)}
   </div>
  </div>
  <div className="heat-legend">Less{[0,1,2,3,4].map(l=><i key={l} className={"heat-cell l"+l}/>)}More</div>
 </div>;
}

export default function BadgesPanel({tracker}:{tracker:ProgressTracker|null}){
 useTracker(tracker);
 const [filter,setFilter]=useState<"all"|"earned"|"locked">("all");
 if(!tracker)return <><div className="side-head">BADGES</div><div className="hint">Progress is loading…</div></>;
 const c=tracker.view(),d=tracker.data;
 const span=Math.max(1,c.nextLevelXp-c.levelStartXp);
 const pct=Math.max(0,Math.min(100,((c.xp-c.levelStartXp)/span)*100));
 const earned=BADGES.filter(b=>d.unlocked[b.id]);
 const families=[...new Set(BADGES.map(b=>b.family))];
 const todayPct=Math.min(100,(c.todayMs/CODING_DAY_MS)*100);
 return <>
  <div className="side-head">BADGES &amp; PROGRESS</div>
  <div className="lvl-card">
   <div className="lvl-top"><span className="lvl-num">{c.level}</span><div><b>{c.levelName}</b><small>{c.xp.toLocaleString()} XP · {c.nextLevelXp-c.xp} to level {c.level+1}</small></div></div>
   <div className="bar"><i style={{width:pct+"%"}}/></div>
  </div>
  <div className="stat-row">
   <div className="stat"><Flame size={15} className={c.streak>0?"hot":""}/><b>{c.streak}</b><small>day streak</small></div>
   <div className="stat"><Trophy size={15}/><b>{earned.length}/{BADGES.length}</b><small>badges</small></div>
   <div className="stat"><Clock size={15}/><b>{fmtMs(c.activeMs)}</b><small>coded</small></div>
  </div>
  <div className="today">
   <span>{c.todayDone?"Today: coding day complete ✓":`Today: ${fmtMs(c.todayMs)} of ${fmtMs(CODING_DAY_MS)} to keep your streak`}</span>
   <div className="bar thin"><i style={{width:todayPct+"%"}}/></div>
  </div>
  <div className="set-title">Last 20 weeks</div>
  <Heatmap days={d.days}/>
  <div className="hint small">A coding day is {Math.round(CODING_DAY_MS/60000)}+ minutes of active typing. Longest streak: {c.longestStreak} days. Everything here stays on your computer.</div>
  <div className="seg">
   {(["all","earned","locked"] as const).map(f=><button key={f} className={filter===f?"on":""} onClick={()=>setFilter(f)}>{f==="all"?"All":f==="earned"?"Earned":"Locked"}</button>)}
  </div>
  {families.map(f=>{
   const list=BADGES.filter(b=>b.family===f).filter(b=>filter==="all"||(filter==="earned"?!!d.unlocked[b.id]:!d.unlocked[b.id]));
   if(!list.length)return null;
   return <div key={f}>
    <div className="set-title">{f}</div>
    {list.sort((a,b)=>TIER_ORDER.indexOf(a.tier)-TIER_ORDER.indexOf(b.tier)).map(b=>{
     const got=!!d.unlocked[b.id];const v=Math.min(b.target,b.metric(d,c));const p=(v/b.target)*100;
     return <div key={b.id} className={got?"badge on":"badge"} title={got?`Unlocked ${new Date(d.unlocked[b.id]).toLocaleDateString()}`:"Locked"}>
      <Medal b={b} locked={!got}/>
      <div className="badge-text">
       <b>{b.name} <em className={"tier-tag tier-"+b.tier}>{b.tier}</em></b>
       <small>{b.desc}</small>
       {!got&&<><div className="bar thin"><i style={{width:p+"%"}}/></div><small className="prog">{b.target>=100?fmtNum(v):Math.round(v*10)/10} / {fmtNum(b.target)} · +{TIER_XP[b.tier]} XP</small></>}
       {got&&<small className="prog ok">Earned {new Date(d.unlocked[b.id]).toLocaleDateString()} · +{TIER_XP[b.tier]} XP</small>}
      </div>
      {!got&&<Lock size={12} className="lock"/>}
     </div>;
    })}
   </div>;
  })}
 </>;
}

/** Small chip for the status bar. */
export function ProgressChip({tracker,onClick}:{tracker:ProgressTracker|null;onClick:()=>void}){
 useTracker(tracker);
 if(!tracker)return null;
 const c=tracker.view();
 return <span className="chip" style={{cursor:"pointer"}} onClick={onClick} title={`Level ${c.level} ${c.levelName} · ${c.xp} XP · open badges`}><Flame size={11} className={c.streak>0?"hot":""}/> {c.streak} · Lv {c.level}</span>;
}

/** One pop-up. It dismisses itself after a few seconds, and waits while the mouse is over it. */
function ToastItem({t,onDismiss,onOpen}:{t:{key:number;badge:BadgeDef};onDismiss:(key:number)=>void;onOpen:()=>void}){
 const [paused,setPaused]=useState(false);
 const left=useRef(7000),startedAt=useRef(0);
 useEffect(()=>{
  if(paused)return;
  startedAt.current=Date.now();
  const id=setTimeout(()=>onDismiss(t.key),left.current);
  return()=>{clearTimeout(id);left.current=Math.max(800,left.current-(Date.now()-startedAt.current));};
 },[paused,t.key]);
 const b=t.badge;
 return <div className={"toast tier-"+b.tier+(paused?" paused":"")} role="status"
   onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)}
   onClick={()=>{onOpen();onDismiss(t.key);}} title="Click to open your badges">
  <Medal b={b}/>
  <div className="toast-text"><small>Badge unlocked · {b.tier}</small><b>{b.name}</b><em>{b.desc}</em></div>
  <button className="toast-close" aria-label="Dismiss" title="Dismiss" onClick={e=>{e.stopPropagation();onDismiss(t.key);}}>×</button>
  <i className="toast-timer"/>
 </div>;
}

/** Pop-ups shown when badges are earned (newest at the bottom, at most 3 at once). */
export function BadgeToasts({toasts,onDismiss,onOpen}:{toasts:{key:number;badge:BadgeDef}[];onDismiss:(key:number)=>void;onOpen:()=>void}){
 if(!toasts.length)return null;
 return <div className="toasts" aria-live="polite">
  {toasts.slice(-3).map(t=><ToastItem key={t.key} t={t} onDismiss={onDismiss} onOpen={onOpen}/>)}
 </div>;
}
