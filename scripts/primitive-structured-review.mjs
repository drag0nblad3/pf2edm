// Adapter to the EXISTING unified compiler's rule syntax and operation
// reviewers. Never evaluate an injected property, predicate or expression.
import {syntax,references} from './foundry-unified-compiler.mjs';
import {lowerReviewOperation} from './foundry-review-operations.mjs';
import {makeReferenceReviewer} from './foundry-reference-review.mjs';
import {structuredComposition} from './primitive-structured-compositions.mjs';
import {optionComposition} from './primitive-structured-option-compositions.mjs';
import {itemComposition} from './primitive-structured-item-compositions.mjs';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function makeStructuredReviewer(archive){
 const reviewer=makeReferenceReviewer(archive),families=new Map(),totals={occurrences:0,disabled:0,lowered:0,blocked:0,unsupported:0,supplemental:0,partialSupplemental:0,presentationSupplemental:0};
 return {
  review(record){
   const rows=[];
   for(const [index,raw] of (record.system?.rules??[]).entries()){
    const id=record.id+'/rule:'+index,key=typeof raw?.key==='string'?raw.key:'malformed';
    const shape=syntax(raw),refs=shape.status==='disabled'?[]:references(raw,archive,id).map(e=>reviewer.review(e,record.id));
    const lowered=lowerReviewOperation(raw,shape,refs);
    const status=shape.status==='disabled'?'disabled':lowered?.status==='lowered-review'?'lowered':lowered?'blocked':'unsupported';
    const supplement=status==='blocked'||status==='unsupported'?optionComposition(raw,shape,refs)??structuredComposition(raw,shape,refs)??itemComposition(raw,shape):null;
    const row={id,index,key,status,supplement,sourceFingerprint:hash(raw),syntax:shape,review:lowered,references:refs};
    totals.occurrences++;totals[status]++;
    if(supplement){totals.supplemental++;if(supplement.coverage==='partial-source-declaration')totals.partialSupplemental++;if(supplement.coverage==='presentation-source-declaration')totals.presentationSupplemental++;}
    if(!families.has(key))families.set(key,{key,occurrences:0,disabled:0,lowered:0,blocked:0,unsupported:0,supplemental:0,partialSupplemental:0,presentationSupplemental:0,issues:{},examples:[]});
    const f=families.get(key);f.occurrences++;f[status]++;
    if(supplement){f.supplemental++;if(supplement.coverage==='partial-source-declaration')f.partialSupplemental++;if(supplement.coverage==='presentation-source-declaration')f.presentationSupplemental++;}
    for(const issue of new Set([...(shape.issues??[]),...(shape.code?[shape.code]:[]),...(lowered?.issues??[])]))f.issues[issue]=(f.issues[issue]??0)+1;
    if(f.examples.length<5&&['blocked','unsupported'].includes(status))f.examples.push(id);
    rows.push(row);
   }
   return rows;
  },
  finish(){
   reviewer.finish();
   return {...totals,families:[...families.values()].sort((a,b)=>b.blocked+b.unsupported-a.blocked-a.unsupported||cmp(a.key,b.key))};
  }
 };
}
