// Review-only extension for the actual maneuver and Battle Medicine
// check routes in TacticalCombatBoard. No new live caller or acquisition.
import {buildNativeHandoff} from './foundry-native-handoff.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export const maneuverChecks=Object.freeze({
 trip:'athletics',shove:'athletics',grapple:'athletics',disarm:'athletics',
 demoralize:'intimidation',feint:'deception','battle-medicine':'medicine'
});
const options=new Map(Object.keys(maneuverChecks).map(a=>['action:'+a,'action:'+a]));
const skills=new Set(Object.values(maneuverChecks));
const positive=(p,depth=0)=>depth<=16&&(typeof p==='string'?options.has(p):obj(p)&&Object.keys(p).length===1&&['and','or'].some(k=>Array.isArray(p[k])&&p[k].length&&p[k].every(x=>positive(x,depth+1))));
const truth=(p,o)=>typeof p==='string'?p===o:p.and?p.and.every(x=>truth(x,o)):p.or.some(x=>truth(x,o));
export function maneuverOperation(doc,row,revision){
 const r=row.raw;
 if(!obj(r)||r.key!=='FlatModifier'||row.stages.translation==='disabled'||r.ignored!==undefined&&r.ignored!==false||!Number.isSafeInteger(r.value)||!r.value)return null;
 const selectors=[r.selector].flat(),pred=r.predicate;
 if(!selectors.length||new Set(selectors).size!==selectors.length||!selectors.every(x=>x==='check'||x==='skill-check'||skills.has(x))||!Array.isArray(pred)||!pred.length||!pred.every(x=>positive(x)))return null;
 // Do not conflate Athletics attack-trait checks with weapon attack rolls.
 const mappings=new Map(selectors.map(s=>[s,s==='check'||s==='skill-check'?[...skills]:[s]]));
 const concrete=[...new Set([...mappings.values()].flat())].sort(cmp);
 const allowed=Object.entries(maneuverChecks).filter(([action,skill])=>concrete.includes(skill)&&pred.every(x=>truth(x,'action:'+action))).map(([action,selector])=>({action,selector}));
 if(!allowed.length)return null;
 const handoffs=concrete.map(rollSelector=>buildNativeHandoff(doc,row,revision,{sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,selectors:mappings,options,rollSelector}));
 if(handoffs.some(h=>h.status!=='native-shape-review'))return null;
 return {kind:'modifier',scope:'maneuver-check',handoffs,allowedChecks:allowed,requiredPolicy:['actual-executing-action','exact-skill','fresh-check-baseline','native-overlap','ownership','source-prose']};
}
// Measure unresolved action predicates by exact literal action (including
// unknown actions), and separately report complex/no literal action cases.
export function actionContextCensus(records,nodes,rowsBy){
 const groups=new Map();
 function collect(p,out,depth=0){
  if(depth>32)return;
  if(typeof p==='string'){if(p.startsWith('action:'))out.add(p);return}
  if(Array.isArray(p)){for(const x of p)collect(x,out,depth+1);return}
  if(obj(p))for(const x of Object.values(p))collect(x,out,depth+1);
 }
 for(const root of records)for(const id of root.closure.documentIds){
  const n=nodes.get(id);if(!n)continue;
  for(const row of (rowsBy.get(id)??[]).filter(x=>x.key==='FlatModifier'&&x.stages.translation!=='disabled')){
   const op=n.operations.find(x=>x.id===row.id),actions=new Set();collect(row.raw.predicate,actions);
   if(!actions.size&&op?.code==='action-check-context-unmapped')actions.add('[no-literal-action]');
   for(const action of actions){
    const status=op?.kind==='modifier'?'shape-candidate':'blocked',key=JSON.stringify([action,status]);
    const g=groups.get(key)??{action,status,roots:new Set(),occurrences:new Set()};g.roots.add(root.id);g.occurrences.add(row.id);groups.set(key,g);
   }
  }
 }
 return [...groups.values()].map(g=>({action:g.action,status:g.status,uniqueRoots:g.roots.size,uniqueOccurrences:g.occurrences.size})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||cmp(a.action,b.action)||cmp(a.status,b.status));
}
