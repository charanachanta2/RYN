// Coding progress: streaks, levels and badges.
// Everything is computed and stored on this computer only (progress.json in the app's data folder).
// Nothing is sent anywhere, and no sign-in is needed.

export type Tier="bronze"|"silver"|"gold"|"platinum"|"diamond";
export type BadgeDef={id:string;name:string;desc:string;tier:Tier;family:string;icon:string;target:number;metric:(s:ProgressData,c:Computed)=>number};

export type DayStat={ms:number;edits:number;saves:number};
export type ProgressData={
  v:1;
  firstSeen:number;
  days:Record<string,DayStat>;      // local calendar day -> activity
  hourMs:number[];                  // active ms by hour of day (0-23)
  totals:{edits:number;saves:number;filesCreated:number;liveStarts:number;aiPrompts:number;paletteUses:number;searches:number;runs:number;settingsChanged:number};
  languages:Record<string,number>;  // language id -> edits
  themesTried:string[];
  folders:string[];                 // one-way fingerprints of folders opened (never the path itself)
  unlocked:Record<string,number>;   // badge id -> time unlocked
};
export type Computed={
  activeMs:number;codingDays:number;streak:number;longestStreak:number;todayMs:number;todayDone:boolean;
  xp:number;level:number;levelName:string;levelStartXp:number;nextLevelXp:number;
  nightMs:number;earlyMs:number;weekendWarrior:boolean;languageCount:number;badgesUnlocked:number;
};

/** A day counts as a "coding day" after this much active typing. */
export const CODING_DAY_MS=3*60*1000;
/** Gaps longer than this are treated as idle time and not counted. */
export const IDLE_MS=60*1000;

export const TIER_XP:Record<Tier,number>={bronze:50,silver:100,gold:200,platinum:400,diamond:800};
export const TIER_ORDER:Tier[]=["bronze","silver","gold","platinum","diamond"];

export function emptyProgress(now=Date.now()):ProgressData{
  return {v:1,firstSeen:now,days:{},hourMs:Array(24).fill(0),
    totals:{edits:0,saves:0,filesCreated:0,liveStarts:0,aiPrompts:0,paletteUses:0,searches:0,runs:0,settingsChanged:0},
    languages:{},themesTried:[],folders:[],unlocked:{}};
}
/** Accepts whatever was on disk and returns a complete, safe object. */
export function normalizeProgress(raw:any,now=Date.now()):ProgressData{
  const base=emptyProgress(now);
  if(!raw||typeof raw!=="object"||raw.v!==1)return base;
  const num=(x:any)=>typeof x==="number"&&isFinite(x)&&x>=0?x:0;
  const out:ProgressData={...base,firstSeen:num(raw.firstSeen)||now};
  if(raw.days&&typeof raw.days==="object")for(const [k,v] of Object.entries<any>(raw.days)){if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&v)out.days[k]={ms:num(v.ms),edits:num(v.edits),saves:num(v.saves)};}
  if(Array.isArray(raw.hourMs))out.hourMs=Array.from({length:24},(_,i)=>num(raw.hourMs[i]));
  if(raw.totals&&typeof raw.totals==="object")for(const k of Object.keys(base.totals))(out.totals as any)[k]=num(raw.totals[k]);
  if(raw.languages&&typeof raw.languages==="object")for(const [k,v] of Object.entries<any>(raw.languages))out.languages[String(k)]=num(v);
  if(Array.isArray(raw.themesTried))out.themesTried=raw.themesTried.filter((x:any)=>typeof x==="string").slice(0,200);
  if(Array.isArray(raw.folders))out.folders=raw.folders.filter((x:any)=>typeof x==="string").slice(0,500);
  if(raw.unlocked&&typeof raw.unlocked==="object")for(const [k,v] of Object.entries<any>(raw.unlocked))out.unlocked[k]=num(v)||now;
  return out;
}

// ---------- dates ----------
export const dayKey=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const parseKey=(k:string)=>{const [y,m,d]=k.split("-").map(Number);return new Date(y,m-1,d,12);}; // noon: safe across DST changes
export const addDays=(k:string,n:number)=>{const d=parseKey(k);d.setDate(d.getDate()+n);return dayKey(d);};

// ---------- levels ----------
export const xpForLevel=(level:number)=>50*Math.pow(Math.max(0,level-1),2);
export const LEVEL_NAMES:[number,string][]=[[1,"Newcomer"],[3,"Beginner"],[5,"Coder"],[8,"Developer"],[12,"Engineer"],[16,"Architect"],[20,"Master"],[26,"Legend"]];
export const levelName=(level:number)=>{let n=LEVEL_NAMES[0][1];for(const [l,name] of LEVEL_NAMES)if(level>=l)n=name;return n;};

// ---------- badges ----------
const hrs=(h:number)=>h*3600000;
export const BADGES:BadgeDef[]=[
  // Streaks (consecutive coding days)
  {id:"streak-3",family:"Streak",name:"Spark",desc:"Code 3 days in a row",tier:"bronze",icon:"flame",target:3,metric:(_s,c)=>c.longestStreak},
  {id:"streak-7",family:"Streak",name:"Beginner",desc:"Code every day for a week",tier:"silver",icon:"flame",target:7,metric:(_s,c)=>c.longestStreak},
  {id:"streak-14",family:"Streak",name:"Committed",desc:"Code 14 days in a row",tier:"gold",icon:"flame",target:14,metric:(_s,c)=>c.longestStreak},
  {id:"streak-30",family:"Streak",name:"Dedicated",desc:"Code every day for a month",tier:"platinum",icon:"flame",target:30,metric:(_s,c)=>c.longestStreak},
  {id:"streak-100",family:"Streak",name:"Unstoppable",desc:"Code 100 days in a row",tier:"diamond",icon:"flame",target:100,metric:(_s,c)=>c.longestStreak},
  // Time
  {id:"time-1",family:"Time",name:"First Hour",desc:"Code for 1 hour in total",tier:"bronze",icon:"clock",target:1,metric:(_s,c)=>c.activeMs/hrs(1)},
  {id:"time-10",family:"Time",name:"Warming Up",desc:"Code for 10 hours in total",tier:"silver",icon:"clock",target:10,metric:(_s,c)=>c.activeMs/hrs(1)},
  {id:"time-50",family:"Time",name:"In the Zone",desc:"Code for 50 hours in total",tier:"gold",icon:"clock",target:50,metric:(_s,c)=>c.activeMs/hrs(1)},
  {id:"time-200",family:"Time",name:"Marathoner",desc:"Code for 200 hours in total",tier:"platinum",icon:"clock",target:200,metric:(_s,c)=>c.activeMs/hrs(1)},
  {id:"time-1000",family:"Time",name:"Grandmaster",desc:"Code for 1,000 hours in total",tier:"diamond",icon:"clock",target:1000,metric:(_s,c)=>c.activeMs/hrs(1)},
  // Days
  {id:"days-10",family:"Days",name:"Regular",desc:"Code on 10 different days",tier:"bronze",icon:"calendar",target:10,metric:(_s,c)=>c.codingDays},
  {id:"days-50",family:"Days",name:"Veteran",desc:"Code on 50 different days",tier:"gold",icon:"calendar",target:50,metric:(_s,c)=>c.codingDays},
  {id:"days-100",family:"Days",name:"Centurion",desc:"Code on 100 different days",tier:"platinum",icon:"calendar",target:100,metric:(_s,c)=>c.codingDays},
  {id:"days-365",family:"Days",name:"Year of Code",desc:"Code on 365 different days",tier:"diamond",icon:"calendar",target:365,metric:(_s,c)=>c.codingDays},
  // Typing
  {id:"edits-1",family:"Typing",name:"Hello, World",desc:"Write your first line in RYN",tier:"bronze",icon:"sparkles",target:1,metric:s=>s.totals.edits},
  {id:"edits-10k",family:"Typing",name:"Wordsmith",desc:"Type 10,000 characters",tier:"silver",icon:"keyboard",target:10000,metric:s=>s.totals.edits},
  {id:"edits-100k",family:"Typing",name:"Novelist",desc:"Type 100,000 characters",tier:"platinum",icon:"keyboard",target:100000,metric:s=>s.totals.edits},
  // Saves
  {id:"saves-50",family:"Saving",name:"Saver",desc:"Save 50 times (auto save counts)",tier:"bronze",icon:"save",target:50,metric:s=>s.totals.saves},
  {id:"saves-500",family:"Saving",name:"Archivist",desc:"Save 500 times",tier:"gold",icon:"save",target:500,metric:s=>s.totals.saves},
  // Languages
  {id:"lang-3",family:"Languages",name:"Polyglot I",desc:"Write in 3 different languages",tier:"bronze",icon:"languages",target:3,metric:(_s,c)=>c.languageCount},
  {id:"lang-6",family:"Languages",name:"Polyglot II",desc:"Write in 6 different languages",tier:"gold",icon:"languages",target:6,metric:(_s,c)=>c.languageCount},
  {id:"lang-10",family:"Languages",name:"Polyglot III",desc:"Write in 10 different languages",tier:"platinum",icon:"languages",target:10,metric:(_s,c)=>c.languageCount},
  // Tools
  {id:"live-1",family:"Tools",name:"Go Live",desc:"Start the Live Server",tier:"bronze",icon:"radio",target:1,metric:s=>s.totals.liveStarts},
  {id:"live-25",family:"Tools",name:"Live Wire",desc:"Start the Live Server 25 times",tier:"gold",icon:"radio",target:25,metric:s=>s.totals.liveStarts},
  {id:"run-10",family:"Tools",name:"Run It",desc:"Run files from RYN 10 times",tier:"bronze",icon:"play",target:10,metric:s=>s.totals.runs},
  {id:"search-10",family:"Tools",name:"Detective",desc:"Use Search in Files 10 times",tier:"bronze",icon:"search",target:10,metric:s=>s.totals.searches},
  {id:"palette-25",family:"Tools",name:"Keyboard Ninja",desc:"Use the Command Palette or Quick Open 25 times",tier:"silver",icon:"command",target:25,metric:s=>s.totals.paletteUses},
  {id:"ai-10",family:"Tools",name:"AI Pair",desc:"Ask the built-in AI 10 questions",tier:"bronze",icon:"bot",target:10,metric:s=>s.totals.aiPrompts},
  {id:"folders-5",family:"Tools",name:"Explorer",desc:"Open 5 different folders",tier:"bronze",icon:"folder",target:5,metric:s=>s.folders.length},
  // Style
  {id:"theme-5",family:"Style",name:"Style Hunter",desc:"Try 5 different themes",tier:"bronze",icon:"palette",target:5,metric:s=>s.themesTried.length},
  {id:"theme-15",family:"Style",name:"Collector",desc:"Try 15 different themes",tier:"silver",icon:"palette",target:15,metric:s=>s.themesTried.length},
  {id:"tweak-5",family:"Style",name:"Tinkerer",desc:"Change 5 settings",tier:"bronze",icon:"sliders",target:5,metric:s=>s.totals.settingsChanged},
  // Habits
  {id:"night",family:"Habits",name:"Night Owl",desc:"Code for 2 hours between midnight and 5 AM",tier:"silver",icon:"moon",target:2,metric:(_s,c)=>c.nightMs/hrs(1)},
  {id:"early",family:"Habits",name:"Early Bird",desc:"Code for 2 hours between 5 and 8 AM",tier:"silver",icon:"sunrise",target:2,metric:(_s,c)=>c.earlyMs/hrs(1)},
  {id:"weekend",family:"Habits",name:"Weekend Warrior",desc:"Code on a Saturday and the Sunday after it",tier:"bronze",icon:"swords",target:1,metric:(_s,c)=>c.weekendWarrior?1:0},
];
export const BADGE_BY_ID=Object.fromEntries(BADGES.map(b=>[b.id,b]));

// ---------- computing ----------
function streaks(days:Record<string,DayStat>,today:string){
  const done=new Set(Object.keys(days).filter(k=>days[k].ms>=CODING_DAY_MS));
  // longest run
  let longest=0;
  for(const k of done){
    if(done.has(addDays(k,-1)))continue; // not the start of a run
    let n=1,cur=k;while(done.has(addDays(cur,1))){n++;cur=addDays(cur,1);}
    if(n>longest)longest=n;
  }
  // current run: today counts if done, otherwise it is still alive when yesterday was done
  let cur=0;let k=done.has(today)?today:addDays(today,-1);
  while(done.has(k)){cur++;k=addDays(k,-1);}
  return {streak:cur,longest,done};
}

export function compute(s:ProgressData,now=new Date()):Computed{
  const today=dayKey(now);
  const {streak,longest,done}=streaks(s.days,today);
  const activeMs=Object.values(s.days).reduce((a,d)=>a+d.ms,0);
  const nightMs=s.hourMs.slice(0,5).reduce((a,b)=>a+b,0);
  const earlyMs=s.hourMs.slice(5,8).reduce((a,b)=>a+b,0);
  let weekendWarrior=false;
  for(const k of done){if(parseKey(k).getDay()===6&&done.has(addDays(k,1))){weekendWarrior=true;break;}}
  const languageCount=Object.keys(s.languages).filter(l=>l!=="plaintext"&&s.languages[l]>=20).length;
  const badgeXp=Object.keys(s.unlocked).reduce((a,id)=>a+(BADGE_BY_ID[id]?TIER_XP[BADGE_BY_ID[id].tier]:0),0);
  const xp=Math.floor(activeMs/60000)*2+done.size*40+Math.floor(s.totals.saves/5)+badgeXp;
  let level=1;while(xp>=xpForLevel(level+1))level++;
  const today_=s.days[today];
  return {activeMs,codingDays:done.size,streak,longestStreak:longest,todayMs:today_?today_.ms:0,todayDone:done.has(today),
    xp,level,levelName:levelName(level),levelStartXp:xpForLevel(level),nextLevelXp:xpForLevel(level+1),
    nightMs,earlyMs,weekendWarrior,languageCount,badgesUnlocked:Object.keys(s.unlocked).length};
}

/** Badge ids that should be unlocked now but are not yet. */
export function findNewBadges(s:ProgressData,c:Computed):BadgeDef[]{
  return BADGES.filter(b=>!s.unlocked[b.id]&&b.metric(s,c)>=b.target);
}

// ---------- tracker ----------
/** A short one-way fingerprint, so different folders can be counted without storing their names. */
export function hashPath(p:string){let h=5381;const t=p.replace(/\\/g,"/").toLowerCase();for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))|0;return (h>>>0).toString(36);}

export type TrackerEvents={onUnlock?:(b:BadgeDef)=>void;onChange?:()=>void;onSave?:(d:ProgressData)=>void};

/**
 * Receives "the user did something" calls and keeps the numbers up to date.
 * It is plain state (not React state), so typing never re-renders the app.
 */
export class ProgressTracker{
  data:ProgressData;
  private lastPing=0;
  private lastKeyAt=0;
  private ev:TrackerEvents;
  private checkTimer:any=null;
  private saveTimer:any=null;
  private now:()=>number;
  constructor(initial:any,ev:TrackerEvents={},now:()=>number=Date.now){this.now=now;this.data=normalizeProgress(initial,now());this.ev=ev;}

  /** Call when a physical key was pressed in the editor. Edits only count shortly after one, so changes made by an AI do not earn typing credit. */
  keyPressed(){this.lastKeyAt=this.now();}
  private ping(){
    const t=this.now();
    const gap=this.lastPing?t-this.lastPing:0;
    const add=this.lastPing===0?5000:gap<=IDLE_MS?gap:5000;
    this.lastPing=t;
    const d=new Date(t);const k=dayKey(d);
    const day=this.data.days[k]||(this.data.days[k]={ms:0,edits:0,saves:0});
    day.ms+=add;this.data.hourMs[d.getHours()]+=add;
    return day;
  }
  edit(language:string,chars=1){
    if(this.now()-this.lastKeyAt>1500)return;
    const day=this.ping();
    day.edits+=chars;this.data.totals.edits+=chars;
    this.data.languages[language]=(this.data.languages[language]||0)+chars;
    this.changed();
  }
  save(){const day=this.ping();day.saves++;this.data.totals.saves++;this.changed();}
  count(k:keyof ProgressData["totals"]){this.data.totals[k]++;this.changed();}
  folder(path:string){const h=hashPath(path);if(!this.data.folders.includes(h)){this.data.folders.push(h);this.changed();}}
  theme(id:string){if(!this.data.themesTried.includes(id)){this.data.themesTried.push(id);this.changed();}}

  private subs=new Set<()=>void>();
  private notifyTimer:any=null;
  version=0;
  /** For React (useSyncExternalStore). Notifications are throttled to once a second, so typing is not slowed down. */
  subscribe=(fn:()=>void)=>{this.subs.add(fn);return()=>{this.subs.delete(fn);};};
  private notify(now=false){
    const run=()=>{this.notifyTimer=null;this.version++;this.subs.forEach(f=>f());};
    if(now){if(this.notifyTimer){clearTimeout(this.notifyTimer);}run();return;}
    if(!this.notifyTimer)this.notifyTimer=setTimeout(run,1000);
  }
  getVersion=()=>this.version;

  private changed(){
    this.ev.onChange&&this.ev.onChange();this.notify();
    if(!this.checkTimer)this.checkTimer=setTimeout(()=>{this.checkTimer=null;this.check();},1500);
    if(!this.saveTimer)this.saveTimer=setTimeout(()=>{this.saveTimer=null;this.ev.onSave&&this.ev.onSave(this.data);},4000);
  }
  /** Unlock whatever is earned. Returns the new badges. */
  check():BadgeDef[]{
    // Unlocking one badge adds XP but never unlocks others (the badges depend on activity, not XP), so one pass is enough.
    const found=findNewBadges(this.data,compute(this.data,new Date(this.now())));
    for(const b of found){this.data.unlocked[b.id]=this.now();this.ev.onUnlock&&this.ev.onUnlock(b);}
    if(found.length){this.ev.onChange&&this.ev.onChange();this.ev.onSave&&this.ev.onSave(this.data);this.notify(true);}
    return found;
  }
  flush(){if(this.saveTimer){clearTimeout(this.saveTimer);this.saveTimer=null;}this.ev.onSave&&this.ev.onSave(this.data);}
  view(){return compute(this.data,new Date(this.now()));}
}
