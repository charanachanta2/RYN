import {useCallback,useEffect,useMemo,useState} from "react";

// Editor preferences. Saved on this computer (localStorage) and applied live.
export type Prefs={
  fontSize:number;fontFamily:string;lineHeight:number;tabSize:number;wordWrap:"off"|"on";
  lineNumbers:"on"|"off"|"relative";cursorStyle:"line"|"block"|"underline";cursorBlinking:"smooth"|"blink"|"phase"|"expand"|"solid";
  ligatures:boolean;whitespace:"none"|"selection"|"all";bracketColors:boolean;smoothScroll:boolean;stickyScroll:boolean;
  indentGuides:boolean;accent:string;liveOnType:boolean;
};
export const defaultPrefs:Prefs={
  fontSize:14,fontFamily:"cascadia",lineHeight:1.6,tabSize:2,wordWrap:"off",lineNumbers:"on",cursorStyle:"line",cursorBlinking:"smooth",
  ligatures:true,whitespace:"selection",bracketColors:true,smoothScroll:true,stickyScroll:true,indentGuides:true,accent:"",liveOnType:true
};
export const FONTS:{id:string;name:string;stack:string}[]=[
  {id:"cascadia",name:"Cascadia Code",stack:'"Cascadia Code","Cascadia Mono",Consolas,"Courier New",monospace'},
  {id:"jetbrains",name:"JetBrains Mono",stack:'"JetBrains Mono","Cascadia Code",Consolas,monospace'},
  {id:"fira",name:"Fira Code",stack:'"Fira Code","Cascadia Code",Consolas,monospace'},
  {id:"consolas",name:"Consolas",stack:'Consolas,"Courier New",monospace'},
  {id:"source",name:"Source Code Pro",stack:'"Source Code Pro",Consolas,monospace'},
  {id:"menlo",name:"Menlo / Monaco",stack:'Menlo,Monaco,"Courier New",monospace'},
  {id:"courier",name:"Courier New",stack:'"Courier New",monospace'}
];
const KEY="ryn-prefs";

function load():Prefs{
  try{
    const raw=JSON.parse(localStorage.getItem(KEY)||"{}");
    const out:any={...defaultPrefs};
    for(const k of Object.keys(defaultPrefs)){if(raw[k]!==undefined&&typeof raw[k]===typeof (defaultPrefs as any)[k])out[k]=raw[k];}
    out.fontSize=Math.max(9,Math.min(32,out.fontSize));out.tabSize=Math.max(1,Math.min(8,out.tabSize));
    out.lineHeight=Math.max(1.2,Math.min(2.2,out.lineHeight));
    if(out.accent&&!/^#[0-9a-fA-F]{6}$/.test(out.accent))out.accent="";
    return out;
  }catch{return {...defaultPrefs};}
}

export function usePrefs(onChange?:(key:string)=>void){
  const [prefs,setPrefs]=useState<Prefs>(load);
  useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch{}},[prefs]);
  const set=useCallback(<K extends keyof Prefs>(key:K,value:Prefs[K])=>{setPrefs(p=>({...p,[key]:value}));onChange&&onChange(String(key));},[onChange]);
  const reset=useCallback(()=>{setPrefs({...defaultPrefs});onChange&&onChange("reset");},[onChange]);
  return {prefs,set,reset};
}

/** Monaco options for the current preferences. Memoised so the editor is only touched when a preference actually changes. */
export function useMonacoOptions(p:Prefs){
  return useMemo(()=>({
    fontSize:p.fontSize,lineHeight:Math.round(p.fontSize*p.lineHeight),
    fontFamily:(FONTS.find(f=>f.id===p.fontFamily)||FONTS[0]).stack,
    minimap:{enabled:false},automaticLayout:true,tabSize:p.tabSize,wordWrap:p.wordWrap,lineNumbers:p.lineNumbers,
    smoothScrolling:p.smoothScroll,renderLineHighlight:"line" as const,renderValidationDecorations:"off" as const,
    cursorBlinking:p.cursorBlinking,cursorStyle:p.cursorStyle,cursorSmoothCaretAnimation:"on" as const,
    padding:{top:10,bottom:10},scrollBeyondLastLine:false,bracketPairColorization:{enabled:p.bracketColors},
    guides:{bracketPairs:p.bracketColors,highlightActiveBracketPair:true,indentation:p.indentGuides},
    fontLigatures:p.ligatures,stickyScroll:{enabled:p.stickyScroll},overviewRulerLanes:0,overviewRulerBorder:false,
    hideCursorInOverviewRuler:true,renderWhitespace:p.whitespace,scrollbar:{verticalScrollbarSize:10,horizontalScrollbarSize:10},
    glyphMargin:false,lineDecorationsWidth:12,
    // Editing comforts
    autoClosingBrackets:"always" as const,autoClosingQuotes:"always" as const,autoSurround:"languageDefined" as const,
    formatOnPaste:false,linkedEditing:true,matchBrackets:"always" as const,folding:true,showFoldingControls:"mouseover" as const,
    suggest:{showWords:true,preview:true},quickSuggestions:{other:true,comments:false,strings:true},
    acceptSuggestionOnCommitCharacter:true,wordBasedSuggestions:"currentDocument" as const,
    mouseWheelZoom:true,dragAndDrop:true,multiCursorModifier:"alt" as const,
  }),[p]);
}
