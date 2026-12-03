// A named AI cursor in the editor that sweeps over the lines that were just changed.
export const AI_EDITOR={name:"Claude"};

export function changedRange(before:string,after:string):{start:number;end:number}|null{
 if(before===after)return null;
 const a=before.split(/\r?\n/),b=after.split(/\r?\n/);
 let head=0;
 while(head<a.length&&head<b.length&&a[head]===b[head])head++;
 let tail=0;
 while(tail<a.length-head&&tail<b.length-head&&a[a.length-1-tail]===b[b.length-1-tail])tail++;
 const start=Math.min(head+1,b.length);
 return {start,end:Math.max(start,b.length-tail)};
}

let stop:(()=>void)|null=null;

export function showAiCursor(editor:any,range:{start:number;end:number},who:string,stillShowing:()=>boolean){
 stop?.();
 const model=editor?.getModel?.();
 if(!model)return;
 const last=Math.min(range.end,model.getLineCount()),first=Math.min(range.start,last);
 const node=document.createElement("div");
 node.className="ai-cursor";
 const tag=document.createElement("span");
 tag.textContent=`✦ ${who}`;
 node.appendChild(tag);
 let line=first,marks:string[]=[],timer=0,fade=0;
 const widget={
   getId:()=>"ryn.ai-cursor",
   getDomNode:()=>node,
   getPosition:()=>({position:{lineNumber:line,column:model.getLineMaxColumn(line)},preference:[0]})
 };
 editor.addContentWidget(widget);
 const count=last-first+1;
 const steps=Math.min(count,48);
 const delay=Math.max(35,Math.min(220,2200/steps));
 let step=0;
 let changes:any=null;
 const clear=()=>{
   window.clearTimeout(timer);window.clearTimeout(fade);
   changes?.dispose();
   marks=editor.deltaDecorations(marks,[]);
   editor.removeContentWidget(widget);
   if(stop===clear)stop=null;
 };
 stop=clear;
 // Any further typing or another file ends the effect
 changes=editor.onDidChangeModelContent(clear);
 const paint=(upTo:number)=>{
   const block=(from:number,to:number,className:string)=>({range:{startLineNumber:from,startColumn:1,endLineNumber:to,endColumn:1},options:{isWholeLine:true,className,linesDecorationsClassName:"ai-gutter"}});
   marks=editor.deltaDecorations(marks,[...(upTo>first?[block(first,upTo-1,"ai-line")]:[]),block(upTo,upTo,"ai-line ai-line-live")]);
 };
 const tick=()=>{
   if(!stillShowing()){clear();return;}
   step++;
   line=first+Math.round((count-1)*(steps===1?1:(step-1)/(steps-1)));
   paint(line);
   editor.revealLineInCenterIfOutsideViewport(line);
   editor.layoutContentWidget(widget);
   if(step<steps)timer=window.setTimeout(tick,delay);
   else{
     fade=window.setTimeout(()=>{node.classList.add("leaving");marks=editor.deltaDecorations(marks,[{range:{startLineNumber:first,startColumn:1,endLineNumber:last,endColumn:1},options:{isWholeLine:true,className:"ai-line ai-line-fade"}}]);timer=window.setTimeout(clear,900);},3200);
   }
 };
 tick();
}
