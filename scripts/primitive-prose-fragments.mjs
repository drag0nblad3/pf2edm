import {descriptiveSentence,descriptiveLead} from './primitive-prose-classification.mjs';
// Extract provisional subclauses without promoting the containing paragraph.
// Only top-level sentence boundaries outside source macros/parentheticals.
export function sentenceSpans(body){
 if(typeof body!=='string'||body.length>16000||/[<>]/.test(body))return [];
 const spans=[];let start=0,stack=[];
 for(let i=0;i<body.length;i++){
  const c=body[i];
  if('[{('.includes(c))stack.push(c);
  else if(']})'.includes(c)){
   const expected={']':'[','}':'{',')':'('}[c];
   if(stack.pop()!==expected)return [];
  }else if(c==='.'&&!stack.length&&(i===body.length-1||/^\s+[A-Z]/.test(body.slice(i+1)))){
   let a=start;while(a<=i&&/\s/.test(body[a]))a++;
   if(a<=i)spans.push({start:a,end:i+1,raw:body.slice(a,i+1)});
   start=i+1;
   if(spans.length>32)return [];
  }
 }
 if(stack.length)return [];
 if(body.slice(start).trim()){
  let a=start;while(a<body.length&&/\s/.test(body[a]))a++;
  spans.push({start:a,end:body.length,raw:body.slice(a)});
 }
 return spans;
}
export function fragmentEvidence(body,scope,context,lower){
 // No segmentation of lists, metadata or rank patches: unresolved headings
 // and list choices can change the meaning of every contained sentence.
 if(scope.list||scope.heightened||scope.section&&scope.section!=='Effect'||body.includes('@Localize['))return null;
 const spans=sentenceSpans(body);
 if(spans.length<2)return null;
 const rows=spans.map(s=>{
  // An unresolved leading conditional may qualify a later statement.
  // These are evidence candidates only, not a sequence or independent effects.
  const match=lower(s.raw,scope,context);
  if(match)return {...s,status:'candidate-fragment',...match};
  if(descriptiveSentence(s.raw,scope))return {...s,status:'descriptive-fragment'};
  // Keep the remainder in the rule queue even when its translation fails.
  const lead=!scope.degree&&!scope.heightened&&!scope.section&&!scope.list?descriptiveLead(s.raw):null;
  if(lead){
   const remainder=lower(lead.remainder,scope,context);
   return {...s,status:remainder?'candidate-fragment':'unresolved-fragment',...(remainder??{}),descriptivePrefix:{start:s.start,end:s.start+lead.offset,raw:s.raw.slice(0,lead.offset)},mechanicalRaw:s.raw.slice(lead.offset)};
  }
  return {...s,status:'unresolved-fragment'};
 });
 if(!rows.some(r=>r.status==='candidate-fragment'||r.status==='descriptive-fragment'||r.descriptivePrefix))return null;
 return {status:'context-review-required',offsetSpace:'paragraph-body',segments:rows};
}
export function nestedPrimitiveIds(steps){
 const ids=new Set(),visit=x=>{
  if(Array.isArray(x)){for(const v of x)visit(v);return;}
  if(!x||typeof x!=='object')return;
  if(typeof x.primitive==='string'&&Object.hasOwn(x,'input'))ids.add(x.primitive);
  for(const v of Object.values(x))visit(v);
 };
 visit(steps);return [...ids].sort();
}
