// All colour themes: UI colours (CSS variables) plus the matching Monaco editor theme.
// The first 11 are the original RYN themes (kept exactly as they were). The rest are built from a
// short palette by makeTheme() below, so adding a theme is one entry in NEW_THEMES.
export type ThemeDef={id:string;name:string;monaco:string;kind:"dark"|"light";group:string};

type Palette={
  bg:string;panel:string;panel2:string;border:string;text:string;muted:string;accent:string;input?:string;
  comment:string;keyword:string;string:string;number:string;type:string;function:string;variable?:string;
};

// ---------- colour helpers ----------
const clamp=(n:number)=>Math.max(0,Math.min(255,Math.round(n)));
const parse=(h:string)=>{const x=h.replace("#","");return [parseInt(x.slice(0,2),16),parseInt(x.slice(2,4),16),parseInt(x.slice(4,6),16)];};
const toHex=(r:number,g:number,b:number)=>"#"+[r,g,b].map(v=>clamp(v).toString(16).padStart(2,"0")).join("");
/** mix(a,b,t): t=0 gives a, t=1 gives b */
export const mix=(a:string,b:string,t:number)=>{const A=parse(a),B=parse(b);return toHex(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t);};
/** Black or white, whichever reads better on top of this colour (used for the status bar and primary buttons). */
export const onColor=(bg:string)=>{const [r,g,b]=parse(bg).map(v=>{const c=v/255;return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4);});return 0.2126*r+0.7152*g+0.0722*b>0.4?"#10131a":"#ffffff";};

const legacyVars:Record<string,Record<string,string>>={
 midnight:{"--bg":"#0b0f14","--panel":"#11161d","--panel2":"#0e1319","--border":"#242b35","--text":"#d7dde5","--muted":"#8d98a6","--accent":"#65a7ff","--input":"#0b0f14"},
 dracula:{"--bg":"#282a36","--panel":"#21222c","--panel2":"#191a21","--border":"#44475a","--text":"#f8f8f2","--muted":"#a9adc1","--accent":"#bd93f9","--input":"#191a21"},
 "one-dark":{"--bg":"#282c34","--panel":"#21252b","--panel2":"#181a1f","--border":"#3a4048","--text":"#abb2bf","--muted":"#7f848e","--accent":"#61afef","--input":"#181a1f"},
 nord:{"--bg":"#2e3440","--panel":"#3b4252","--panel2":"#242933","--border":"#4c566a","--text":"#eceff4","--muted":"#a7b1c2","--accent":"#88c0d0","--input":"#242933"},
 tokyo:{"--bg":"#1a1b26","--panel":"#16161e","--panel2":"#13131a","--border":"#292e42","--text":"#c0caf5","--muted":"#7982a9","--accent":"#7aa2f7","--input":"#13131a"},
 monokai:{"--bg":"#272822","--panel":"#1e1f1c","--panel2":"#171814","--border":"#3e4038","--text":"#f8f8f2","--muted":"#a6a69c","--accent":"#a6e22e","--input":"#171814"},
 gruvbox:{"--bg":"#282828","--panel":"#1d2021","--panel2":"#141617","--border":"#504945","--text":"#ebdbb2","--muted":"#a89984","--accent":"#fabd2f","--input":"#141617"},
 catppuccin:{"--bg":"#1e1e2e","--panel":"#181825","--panel2":"#11111b","--border":"#313244","--text":"#cdd6f4","--muted":"#9399b2","--accent":"#cba6f7","--input":"#11111b"},
 solarized:{"--bg":"#fdf6e3","--panel":"#eee8d5","--panel2":"#f5efdc","--border":"#d6cfb9","--text":"#586e75","--muted":"#839496","--accent":"#268bd2","--input":"#fffaf0"},
 github:{"--bg":"#ffffff","--panel":"#f6f8fa","--panel2":"#f1f3f5","--border":"#d0d7de","--text":"#24292f","--muted":"#57606a","--accent":"#0969da","--input":"#ffffff"},
 paper:{"--bg":"#f4f1ea","--panel":"#ebe7df","--panel2":"#e2ddd3","--border":"#cbc4b7","--text":"#34312d","--muted":"#716b63","--accent":"#9b4dca","--input":"#faf8f3"}
};

// ---------- new themes ----------
const NEW_THEMES:{id:string;name:string;kind:"dark"|"light";p:Palette}[]=[
 {id:"ayu-mirage",name:"Ayu Mirage",kind:"dark",p:{bg:"#1f2430",panel:"#1c212b",panel2:"#171b24",border:"#343f4c",text:"#cccac2",muted:"#707a8c",accent:"#ffcc66",comment:"#6b7785",keyword:"#ffa759",string:"#d5ff80",number:"#dfbfff",type:"#73d0ff",function:"#ffd173"}},
 {id:"night-owl",name:"Night Owl",kind:"dark",p:{bg:"#011627",panel:"#010e1a",panel2:"#010c18",border:"#1d3b53",text:"#d6deeb",muted:"#5f7e97",accent:"#82aaff",comment:"#637777",keyword:"#c792ea",string:"#ecc48d",number:"#f78c6c",type:"#ffcb8b",function:"#82aaff"}},
 {id:"synthwave",name:"Synthwave '84",kind:"dark",p:{bg:"#262335",panel:"#241b2f",panel2:"#1f1830",border:"#463c66",text:"#e6ddf8",muted:"#848bbd",accent:"#ff7edb",comment:"#848bbd",keyword:"#fede5d",string:"#ff8b39",number:"#f97e72",type:"#36f9f6",function:"#72f1b8"}},
 {id:"rose-pine",name:"Rosé Pine",kind:"dark",p:{bg:"#191724",panel:"#1f1d2e",panel2:"#16141f",border:"#26233a",text:"#e0def4",muted:"#908caa",accent:"#c4a7e7",comment:"#6e6a86",keyword:"#eb6f92",string:"#f6c177",number:"#ebbcba",type:"#9ccfd8",function:"#c4a7e7"}},
 {id:"everforest",name:"Everforest Dark",kind:"dark",p:{bg:"#2d353b",panel:"#272e33",panel2:"#232a2e",border:"#475258",text:"#d3c6aa",muted:"#859289",accent:"#a7c080",comment:"#859289",keyword:"#e67e80",string:"#dbbc7f",number:"#d699b6",type:"#7fbbb3",function:"#a7c080"}},
 {id:"kanagawa",name:"Kanagawa",kind:"dark",p:{bg:"#1f1f28",panel:"#16161d",panel2:"#121217",border:"#363646",text:"#dcd7ba",muted:"#727169",accent:"#7e9cd8",comment:"#727169",keyword:"#957fb8",string:"#98bb6c",number:"#d27e99",type:"#7aa89f",function:"#7e9cd8"}},
 {id:"palenight",name:"Material Palenight",kind:"dark",p:{bg:"#292d3e",panel:"#232635",panel2:"#1b1e2b",border:"#3a3f58",text:"#a6accd",muted:"#676e95",accent:"#82aaff",comment:"#676e95",keyword:"#c792ea",string:"#c3e88d",number:"#f78c6c",type:"#ffcb6b",function:"#82aaff"}},
 {id:"cobalt",name:"Cobalt",kind:"dark",p:{bg:"#193549",panel:"#15232d",panel2:"#122738",border:"#1f4662",text:"#e1efff",muted:"#7f9bb3",accent:"#ffc600",comment:"#0088ff",keyword:"#ff9d00",string:"#3ad900",number:"#ff628c",type:"#80ffbb",function:"#ffc600"}},
 {id:"github-dark",name:"GitHub Dark",kind:"dark",p:{bg:"#0d1117",panel:"#161b22",panel2:"#010409",border:"#30363d",text:"#c9d1d9",muted:"#8b949e",accent:"#58a6ff",comment:"#8b949e",keyword:"#ff7b72",string:"#a5d6ff",number:"#79c0ff",type:"#ffa657",function:"#d2a8ff"}},
 {id:"solarized-dark",name:"Solarized Dark",kind:"dark",p:{bg:"#002b36",panel:"#073642",panel2:"#00212b",border:"#094959",text:"#93a1a1",muted:"#657b83",accent:"#268bd2",comment:"#586e75",keyword:"#859900",string:"#2aa198",number:"#d33682",type:"#268bd2",function:"#b58900"}},
 {id:"oceanic",name:"Oceanic Next",kind:"dark",p:{bg:"#1b2b34",panel:"#17252c",panel2:"#121e24",border:"#343d46",text:"#cdd3de",muted:"#65737e",accent:"#6699cc",comment:"#65737e",keyword:"#c594c5",string:"#99c794",number:"#f99157",type:"#fac863",function:"#6699cc"}},
 {id:"horizon",name:"Horizon",kind:"dark",p:{bg:"#1c1e26",panel:"#1a1c23",panel2:"#16161c",border:"#2e303e",text:"#d5d8da",muted:"#6c6f93",accent:"#e95378",comment:"#6c6f93",keyword:"#b877db",string:"#fab795",number:"#f09483",type:"#25b0bc",function:"#fac29a"}},
 {id:"ryn-neon",name:"RYN Neon",kind:"dark",p:{bg:"#0a0a12",panel:"#10101c",panel2:"#0c0c16",border:"#22223a",text:"#e4e4f5",muted:"#7c7ca3",accent:"#00e5a8",comment:"#5a5a85",keyword:"#ff4fd8",string:"#7cffb2",number:"#ffb86b",type:"#4fd8ff",function:"#9d8cff"}},
 {id:"high-contrast",name:"High Contrast",kind:"dark",p:{bg:"#000000",panel:"#0a0a0a",panel2:"#000000",border:"#6fc3df",text:"#ffffff",muted:"#c8c8c8",accent:"#ffd700",comment:"#7ca668",keyword:"#569cd6",string:"#ce9178",number:"#b5cea8",type:"#4ec9b0",function:"#dcdcaa"}},
 {id:"latte",name:"Catppuccin Latte",kind:"light",p:{bg:"#eff1f5",panel:"#e6e9ef",panel2:"#dce0e8",border:"#ccd0da",text:"#4c4f69",muted:"#6c6f85",accent:"#8839ef",input:"#f7f8fb",comment:"#8c8fa1",keyword:"#8839ef",string:"#40a02b",number:"#fe640b",type:"#df8e1d",function:"#1e66f5"}},
 {id:"rose-dawn",name:"Rosé Pine Dawn",kind:"light",p:{bg:"#faf4ed",panel:"#fffaf3",panel2:"#f2e9e1",border:"#dfdad9",text:"#575279",muted:"#797593",accent:"#907aa9",input:"#fffaf3",comment:"#9893a5",keyword:"#b4637a",string:"#c9831c",number:"#d7827e",type:"#56949f",function:"#907aa9"}},
 {id:"ayu-light",name:"Ayu Light",kind:"light",p:{bg:"#fafafa",panel:"#f3f4f5",panel2:"#edeeef",border:"#e0e0e0",text:"#5c6166",muted:"#787f87",accent:"#ff9940",input:"#ffffff",comment:"#abb0b6",keyword:"#fa8d3e",string:"#6c9a00",number:"#a37acc",type:"#399ee6",function:"#d9992b"}},
 {id:"quiet-light",name:"Quiet Light",kind:"light",p:{bg:"#f5f5f5",panel:"#ebebeb",panel2:"#e4e4e4",border:"#d4d4d4",text:"#333333",muted:"#777777",accent:"#4b83cd",input:"#ffffff",comment:"#8a8a8a",keyword:"#4b83cd",string:"#448c27",number:"#ab6526",type:"#7a3e9d",function:"#aa3731"}},
];

const noHash=(c:string)=>c.replace("#","");
function makeTheme(kind:"dark"|"light",p:Palette){
  const dark=kind==="dark";
  const bg=p.bg,fg=p.text;
  const hl=mix(bg,fg,dark?0.045:0.05);
  const sel=mix(bg,p.accent,dark?0.32:0.28);
  const selOff=mix(bg,p.accent,dark?0.18:0.15);
  const guide=mix(bg,fg,0.08);
  const guideOn=mix(bg,fg,0.28);
  const lineNo=mix(bg,p.muted,0.75);
  const c:Record<string,string>={
    "editor.background":bg,"editor.foreground":fg,"editorCursor.foreground":p.accent,
    "editorLineNumber.foreground":lineNo,"editorLineNumber.activeForeground":fg,
    "editor.lineHighlightBackground":hl,"editor.selectionBackground":sel,"editor.inactiveSelectionBackground":selOff,
    "editorIndentGuide.background":guide,"editorIndentGuide.activeBackground":guideOn,"editorWhitespace.foreground":guide,
    "editorGutter.background":bg,"editorWidget.background":p.panel,"editorWidget.border":p.border,
    "editorSuggestWidget.background":p.panel,"editorSuggestWidget.border":p.border,"editorSuggestWidget.foreground":fg,
    "editorSuggestWidget.selectedBackground":mix(p.panel,p.accent,0.25),
    "minimap.background":bg,"minimapSlider.background":p.muted+"55","minimapSlider.hoverBackground":p.accent+"66",
    "scrollbarSlider.background":p.muted+"55","scrollbarSlider.hoverBackground":p.muted+"88"
  };
  const rules=[
    {token:"comment",foreground:noHash(p.comment),fontStyle:"italic"},{token:"keyword",foreground:noHash(p.keyword)},
    {token:"string",foreground:noHash(p.string)},{token:"number",foreground:noHash(p.number)},
    {token:"type",foreground:noHash(p.type)},{token:"function",foreground:noHash(p.function)},
    ...(p.variable?[{token:"variable",foreground:noHash(p.variable)}]:[])
  ];
  return {base:dark?"vs-dark":"vs",inherit:true,rules,colors:c};
}

function uiVars(p:Palette):Record<string,string>{
  return {"--bg":p.bg,"--panel":p.panel,"--panel2":p.panel2,"--border":p.border,"--text":p.text,"--muted":p.muted,"--accent":p.accent,"--input":p.input||p.panel2};
}

// ---------- public API ----------
const legacyMeta:{id:string;name:string;kind:"dark"|"light"}[]=[
 {id:"midnight",name:"Midnight",kind:"dark"},{id:"dracula",name:"Dracula",kind:"dark"},{id:"one-dark",name:"One Dark",kind:"dark"},
 {id:"nord",name:"Nord",kind:"dark"},{id:"tokyo",name:"Tokyo Night",kind:"dark"},{id:"monokai",name:"Monokai",kind:"dark"},
 {id:"gruvbox",name:"Gruvbox",kind:"dark"},{id:"catppuccin",name:"Catppuccin Mocha",kind:"dark"},
 {id:"solarized",name:"Solarized Light",kind:"light"},{id:"github",name:"GitHub Light",kind:"light"},{id:"paper",name:"Paper Light",kind:"light"}
];

export const themes:ThemeDef[]=[
 ...legacyMeta.map(t=>({...t,monaco:"local-"+t.id,group:t.kind==="dark"?"Dark":"Light"})),
 ...NEW_THEMES.map(t=>({id:t.id,name:t.name,kind:t.kind,monaco:"local-"+t.id,group:t.kind==="dark"?"Dark":"Light"}))
].sort((a,b)=>(a.kind===b.kind?0:a.kind==="dark"?-1:1));

export const themeVars:Record<string,Record<string,string>>={...legacyVars};
for(const t of NEW_THEMES)themeVars[t.id]=uiVars(t.p);

/** Registers every theme with Monaco. Called once, right before the editor mounts. */
export function registerThemes(monaco:any){
   const legacyDefs:any={
     "local-midnight":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"6A9955"},
         {token:"keyword",foreground:"569CD6"},
         {token:"string",foreground:"CE9178"},
         {token:"number",foreground:"B5CEA8"},
         {token:"type",foreground:"4EC9B0"},
         {token:"function",foreground:"DCDCAA"},
         {token:"variable",foreground:"9CDCFE"}
       ],
       colors:{
         "editor.background":"0B0F14","editor.foreground":"D7DDE5",
         "editorCursor.foreground":"65A7FF","editorLineNumber.foreground":"59636E",
         "editorLineNumber.activeForeground":"D7DDE5","editor.lineHighlightBackground":"111821",
         "editor.selectionBackground":"264F78","editor.inactiveSelectionBackground":"1D3854",
         "editorIndentGuide.background":"1B222C","editorIndentGuide.activeBackground":"303A48",
         "editorWhitespace.foreground":"27313D","editorGutter.background":"0B0F14",
         "editorWidget.background":"11161D","editorWidget.border":"242B35",
         "editorSuggestWidget.background":"11161D","editorSuggestWidget.border":"242B35",
         "editorSuggestWidget.foreground":"D7DDE5","editorSuggestWidget.selectedBackground":"1D334B",
         "minimap.background":"0B0F14","minimapSlider.background":"263240AA",
         "minimapSlider.hoverBackground":"3C4D62AA","scrollbarSlider.background":"26324099"
       }
     },
     "local-dracula":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"6272A4"},{token:"keyword",foreground:"FF79C6"},
         {token:"string",foreground:"F1FA8C"},{token:"number",foreground:"BD93F9"},
         {token:"type",foreground:"8BE9FD"},{token:"function",foreground:"50FA7B"}
       ],
       colors:{
         "editor.background":"282A36","editor.foreground":"F8F8F2","editorCursor.foreground":"F8F8F0",
         "editorLineNumber.foreground":"6272A4","editorLineNumber.activeForeground":"F8F8F2",
         "editor.lineHighlightBackground":"30313D","editor.selectionBackground":"44475A",
         "editor.inactiveSelectionBackground":"3A3C4E","editorIndentGuide.background":"343746",
         "editorIndentGuide.activeBackground":"6272A4","editorGutter.background":"282A36",
         "editorWidget.background":"21222C","editorWidget.border":"44475A",
         "editorSuggestWidget.background":"21222C","editorSuggestWidget.selectedBackground":"44475A",
         "minimap.background":"282A36","minimapSlider.background":"6272A466",
         "minimapSlider.hoverBackground":"6272A488","scrollbarSlider.background":"6272A455"
       }
     },
     "local-one-dark":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"5C6370"},{token:"keyword",foreground:"C678DD"},
         {token:"string",foreground:"98C379"},{token:"number",foreground:"D19A66"},
         {token:"type",foreground:"E5C07B"},{token:"function",foreground:"61AFEF"}
       ],
       colors:{
         "editor.background":"282C34","editor.foreground":"ABB2BF","editorCursor.foreground":"61AFEF",
         "editorLineNumber.foreground":"4B5263","editorLineNumber.activeForeground":"ABB2BF",
         "editor.lineHighlightBackground":"2C313C","editor.selectionBackground":"3E4451",
         "editor.inactiveSelectionBackground":"353B45","editorIndentGuide.background":"3B4048",
         "editorIndentGuide.activeBackground":"5C6370","editorGutter.background":"282C34",
         "editorWidget.background":"21252B","editorWidget.border":"3A4048",
         "editorSuggestWidget.background":"21252B","editorSuggestWidget.selectedBackground":"2C313C",
         "minimap.background":"282C34","minimapSlider.background":"4B526366",
         "minimapSlider.hoverBackground":"5C637088","scrollbarSlider.background":"4B526355"
       }
     },
     "local-nord":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"616E88"},{token:"keyword",foreground:"81A1C1"},
         {token:"string",foreground:"A3BE8C"},{token:"number",foreground:"B48EAD"},
         {token:"type",foreground:"8FBCBB"},{token:"function",foreground:"88C0D0"}
       ],
       colors:{
         "editor.background":"2E3440","editor.foreground":"ECEFF4","editorCursor.foreground":"88C0D0",
         "editorLineNumber.foreground":"616E88","editorLineNumber.activeForeground":"ECEFF4",
         "editor.lineHighlightBackground":"353C4A","editor.selectionBackground":"434C5E",
         "editor.inactiveSelectionBackground":"3D4555","editorIndentGuide.background":"3B4252",
         "editorIndentGuide.activeBackground":"616E88","editorGutter.background":"2E3440",
         "editorWidget.background":"3B4252","editorWidget.border":"4C566A",
         "editorSuggestWidget.background":"3B4252","editorSuggestWidget.selectedBackground":"434C5E",
         "minimap.background":"2E3440","minimapSlider.background":"616E8866",
         "minimapSlider.hoverBackground":"81A1C188","scrollbarSlider.background":"616E8855"
       }
     },
     "local-tokyo":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"565F89"},{token:"keyword",foreground:"BB9AF7"},
         {token:"string",foreground:"9ECE6A"},{token:"number",foreground:"FF9E64"},
         {token:"type",foreground:"2AC3DE"},{token:"function",foreground:"7AA2F7"}
       ],
       colors:{
         "editor.background":"1A1B26","editor.foreground":"C0CAF5","editorCursor.foreground":"7AA2F7",
         "editorLineNumber.foreground":"3B4261","editorLineNumber.activeForeground":"C0CAF5",
         "editor.lineHighlightBackground":"1E2030","editor.selectionBackground":"283457",
         "editor.inactiveSelectionBackground":"252A40","editorIndentGuide.background":"24283B",
         "editorIndentGuide.activeBackground":"3B4261","editorGutter.background":"1A1B26",
         "editorWidget.background":"16161E","editorWidget.border":"292E42",
         "editorSuggestWidget.background":"16161E","editorSuggestWidget.selectedBackground":"283457",
         "minimap.background":"1A1B26","minimapSlider.background":"3B426166",
         "minimapSlider.hoverBackground":"7AA2F788","scrollbarSlider.background":"3B426155"
       }
     },
     "local-monokai":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"75715E"},{token:"keyword",foreground:"F92672"},
         {token:"string",foreground:"E6DB74"},{token:"number",foreground:"AE81FF"},
         {token:"type",foreground:"66D9EF"},{token:"function",foreground:"A6E22E"}
       ],
       colors:{
         "editor.background":"272822","editor.foreground":"F8F8F2","editorCursor.foreground":"F8F8F0",
         "editorLineNumber.foreground":"75715E","editorLineNumber.activeForeground":"F8F8F2",
         "editor.lineHighlightBackground":"2D2E27","editor.selectionBackground":"49483E",
         "editor.inactiveSelectionBackground":"414138","editorIndentGuide.background":"3E4038",
         "editorIndentGuide.activeBackground":"75715E","editorGutter.background":"272822",
         "editorWidget.background":"1E1F1C","editorWidget.border":"3E4038",
         "editorSuggestWidget.background":"1E1F1C","editorSuggestWidget.selectedBackground":"3E4038",
         "minimap.background":"272822","minimapSlider.background":"75715E66",
         "minimapSlider.hoverBackground":"A6E22E55","scrollbarSlider.background":"75715E55"
       }
     },
     "local-gruvbox":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"928374"},{token:"keyword",foreground:"FB4934"},
         {token:"string",foreground:"B8BB26"},{token:"number",foreground:"D3869B"},
         {token:"type",foreground:"8EC07C"},{token:"function",foreground:"FABD2F"}
       ],
       colors:{
         "editor.background":"282828","editor.foreground":"EBDBB2","editorCursor.foreground":"FABD2F",
         "editorLineNumber.foreground":"665C54","editorLineNumber.activeForeground":"EBDBB2",
         "editor.lineHighlightBackground":"302F2B","editor.selectionBackground":"504945",
         "editor.inactiveSelectionBackground":"45403D","editorIndentGuide.background":"3C3836",
         "editorIndentGuide.activeBackground":"665C54","editorGutter.background":"282828",
         "editorWidget.background":"1D2021","editorWidget.border":"504945",
         "editorSuggestWidget.background":"1D2021","editorSuggestWidget.selectedBackground":"3C3836",
         "minimap.background":"282828","minimapSlider.background":"665C5466",
         "minimapSlider.hoverBackground":"FABD2F55","scrollbarSlider.background":"665C5455"
       }
     },
     "local-catppuccin":{
       base:"vs-dark",inherit:true,
       rules:[
         {token:"comment",foreground:"6C7086"},{token:"keyword",foreground:"CBA6F7"},
         {token:"string",foreground:"A6E3A1"},{token:"number",foreground:"FAB387"},
         {token:"type",foreground:"89DCEB"},{token:"function",foreground:"89B4FA"}
       ],
       colors:{
         "editor.background":"1E1E2E","editor.foreground":"CDD6F4","editorCursor.foreground":"CBA6F7",
         "editorLineNumber.foreground":"585B70","editorLineNumber.activeForeground":"CDD6F4",
         "editor.lineHighlightBackground":"232336","editor.selectionBackground":"313244",
         "editor.inactiveSelectionBackground":"2A2B3D","editorIndentGuide.background":"313244",
         "editorIndentGuide.activeBackground":"585B70","editorGutter.background":"1E1E2E",
         "editorWidget.background":"181825","editorWidget.border":"313244",
         "editorSuggestWidget.background":"181825","editorSuggestWidget.selectedBackground":"313244",
         "minimap.background":"1E1E2E","minimapSlider.background":"585B7066",
         "minimapSlider.hoverBackground":"CBA6F755","scrollbarSlider.background":"585B7055"
       }
     },
     "local-solarized":{
       base:"vs",inherit:true,
       rules:[
         {token:"comment",foreground:"93A1A1"},{token:"keyword",foreground:"859900"},
         {token:"string",foreground:"2AA198"},{token:"number",foreground:"D33682"},
         {token:"type",foreground:"268BD2"},{token:"function",foreground:"B58900"}
       ],
       colors:{
         "editor.background":"FDF6E3","editor.foreground":"586E75","editorCursor.foreground":"268BD2",
         "editorLineNumber.foreground":"93A1A1","editorLineNumber.activeForeground":"586E75",
         "editor.lineHighlightBackground":"F7F0DD","editor.selectionBackground":"EEE8D5",
         "editor.inactiveSelectionBackground":"E5DEC9","editorIndentGuide.background":"E6DFCC",
         "editorIndentGuide.activeBackground":"B7B0A0","editorGutter.background":"FDF6E3",
         "editorWidget.background":"EEE8D5","editorWidget.border":"D6CFB9",
         "editorSuggestWidget.background":"EEE8D5","editorSuggestWidget.selectedBackground":"D6CFB9",
         "minimap.background":"FDF6E3","minimapSlider.background":"93A1A155",
         "minimapSlider.hoverBackground":"268BD255","scrollbarSlider.background":"93A1A155"
       }
     },
     "local-github":{
       base:"vs",inherit:true,
       rules:[
         {token:"comment",foreground:"6E7781"},{token:"keyword",foreground:"CF222E"},
         {token:"string",foreground:"0A3069"},{token:"number",foreground:"0550AE"},
         {token:"type",foreground:"8250DF"},{token:"function",foreground:"8250DF"}
       ],
       colors:{
         "editor.background":"FFFFFF","editor.foreground":"24292F","editorCursor.foreground":"0969DA",
         "editorLineNumber.foreground":"8C959F","editorLineNumber.activeForeground":"24292F",
         "editor.lineHighlightBackground":"F6F8FA","editor.selectionBackground":"B6D7FF",
         "editor.inactiveSelectionBackground":"DCEBFA","editorIndentGuide.background":"D8DEE4",
         "editorIndentGuide.activeBackground":"8C959F","editorGutter.background":"FFFFFF",
         "editorWidget.background":"F6F8FA","editorWidget.border":"D0D7DE",
         "editorSuggestWidget.background":"FFFFFF","editorSuggestWidget.selectedBackground":"D8DEE4",
         "minimap.background":"FFFFFF","minimapSlider.background":"8C959F44",
         "minimapSlider.hoverBackground":"0969DA44","scrollbarSlider.background":"8C959F44"
       }
     },
     "local-paper":{
       base:"vs",inherit:true,
       rules:[
         {token:"comment",foreground:"8A8175"},{token:"keyword",foreground:"7B3FA1"},
         {token:"string",foreground:"567D46"},{token:"number",foreground:"B05A00"},
         {token:"type",foreground:"276B7C"},{token:"function",foreground:"9B4DCA"}
       ],
       colors:{
         "editor.background":"F4F1EA","editor.foreground":"34312D","editorCursor.foreground":"9B4DCA",
         "editorLineNumber.foreground":"9A938A","editorLineNumber.activeForeground":"34312D",
         "editor.lineHighlightBackground":"ECE8E0","editor.selectionBackground":"DDD4C4",
         "editor.inactiveSelectionBackground":"E5E0D7","editorIndentGuide.background":"D8D2C7",
         "editorIndentGuide.activeBackground":"9A938A","editorGutter.background":"F4F1EA",
         "editorWidget.background":"EBE7DF","editorWidget.border":"CBC4B7",
         "editorSuggestWidget.background":"F4F1EA","editorSuggestWidget.selectedBackground":"DDD4C4",
         "minimap.background":"F4F1EA","minimapSlider.background":"9A938A44",
         "minimapSlider.hoverBackground":"9B4DCA44","scrollbarSlider.background":"9A938A44"
       }
     }
   };
  for(const t of NEW_THEMES)legacyDefs["local-"+t.id]=makeTheme(t.kind,t.p);
  const defs=legacyDefs;
  const hex=(c:string)=>c.startsWith("#")?c:"#"+c;
  Object.entries(defs).forEach(([name,def]:any)=>{
    const bg=hex(def.colors?.["editor.background"]||"000000");
    const mini=hex(def.colors?.["minimap.background"]||bg);
    def.colors={
      ...(def.colors||{}),
      "editorError.background":bg,"editorError.foreground":hex(def.colors?.["editor.foreground"]||bg),"editorError.border":bg,
      "editorWarning.background":bg,"editorWarning.foreground":hex(def.colors?.["editor.foreground"]||bg),"editorWarning.border":bg,
      "editorInfo.background":bg,"editorInfo.foreground":hex(def.colors?.["editor.foreground"]||bg),"editorInfo.border":bg,
      "editorHint.background":bg,"editorHint.foreground":hex(def.colors?.["editor.foreground"]||bg),"editorHint.border":bg,
      "editorOverviewRuler.errorForeground":bg,"editorOverviewRuler.warningForeground":bg,"editorOverviewRuler.infoForeground":bg,
      "editorOverviewRuler.bracketMatchForeground":bg,
      "editorMarkerNavigationError.headerBackground":bg,"editorMarkerNavigationWarning.headerBackground":bg,"editorMarkerNavigationInfo.headerBackground":bg,
      "minimap.errorHighlight":mini,"minimap.warningHighlight":mini,"minimap.infoHighlight":mini,"minimap.selectionHighlight":mini,"minimap.findMatchHighlight":mini,
      "minimapGutter.deletedBackground":mini,"minimapGutter.modifiedBackground":mini,"minimapGutter.addedBackground":mini
    };
    for(const k of Object.keys(def.colors))def.colors[k]=hex(String(def.colors[k]));
    monaco.editor.defineTheme(name,def);
  });
}
