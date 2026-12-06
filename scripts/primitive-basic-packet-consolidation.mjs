// Reuse the existing compiler and materialized base spell profile to
// corroborate ONE basic save / damage packet, not invent a spell handler.
// Extra conditions, packets, unresolved prose, modes and ownership are
// retained outside this candidate. No runtime admission is granted.
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const degrees={criticalFailure:2,failure:1,success:.5,criticalSuccess:0};
export function consolidateBasicPacket(row,fields,layers){
 if(row.type!=='spell'||!Number.isSafeInteger(row.level)||row.level<1||row.level>10)return;
 const save=fields.filter(o=>o.evidence==='system.defense.save');
 const damage=fields.filter(o=>o.evidence?.startsWith('system.damage.')&&o.primitive==='damage.combat-application');
 if(save.length!==1||damage.length!==1||fields.some(o=>o.primitive==='vitality.healing'))return;
 const s=save[0].input,p=damage[0].input;
 if(s?.basic!==true||!['fortitude','reflex','will'].includes(s.statistic)||Object.keys(s).length!==2||
   typeof p?.formula!=='string'||typeof p.type!=='string'||p.applyMod!==false||p.category!==null||!same(p.kinds,['damage'])||!same(p.materials,[]))return;
 const profiles=(row.profiles??[]).filter(r=>r.rank===row.level&&r.overlayId==null&&r.status==='structured-candidate');
 if(profiles.length!==1)return;
 const base=profiles[0].steps??[],checks=base.filter(x=>x.primitive==='check.roll'),branches=base.filter(x=>x.primitive==='composition.branch');
 const targets=base.filter(x=>x.primitive==='composition.target-eligibility');
 if(checks.length!==1||checks[0].input?.kind!=='save'||checks[0].input.statistic!==s.statistic||branches.length!==1||
  branches[0].input?.on!=='defender-degree'||targets.length!==1)return;
 const targetType=targets[0].input.targetType;
 const recipient=['aoeBurst','aoeCone','aoeLine','emanation','multiEnemy'].includes(targetType)?'each-recipient':
  ['singleEnemy','singleAlly'].includes(targetType)?'recipient':null;
 if(!recipient)return;
 const b=branches[0].input.branches;
 if(!b||Object.keys(b).length!==4||!Object.entries(degrees).every(([degree,multiplier])=>{
   const items=b[degree],input=items?.[0]?.input,components=input?.components;
   return items?.length===1&&items[0].primitive==='damage.combat-application'&&input.multiplier===multiplier&&
    components?.length===1&&components[0].formula===p.formula&&components[0].type===p.type&&
    Object.keys(components[0]).every(k=>['formula','type'].includes(k));
 }))return;
 const steps=[{primitive:'check.roll',input:{kind:'save',actor:recipient,statistic:s.statistic,basic:true,dcBinding:'requires-review'}},
 {primitive:'damage.combat-application',input:{recipient,formula:p.formula,type:p.type,multiplierBinding:'basic-save-degree'}}];
 const plan=compilePrimitiveSteps(steps);
 if(plan.status!=='compiled-unbound')return;
 // Only a complete isolated two-step base clause with matching typed
 // operation descriptors corroborates the packet. Do not collapse a save
 // alone, another check, damage without its degree, or nested branches.
 const proofs=[];
 const baseLayers=layers.filter(l=>l.sourceLayer==='base');
 const segments=baseLayers.flatMap(l=>l.segments);
 const baseClauses=segments.flatMap(s=>[...s.clauses,...Object.values(s.branches??{}).flat()]);
 // Require exactly one matching ordinary base clause, no other base
 // mechanical clauses or unresolved spans before removing prose work.
 if(baseClauses.length===1&&segments.every(s=>!s.unresolved.length)){
  for(const seg of segments)if(seg.kind==='ordinary'&&!seg.section&&!seg.heightened&&!seg.list&&seg.clauses.length===1){
   const c=seg.clauses[0],candidate=compilePrimitiveSteps(c.steps);
   if(c.parserComparison!=='different-operations-review'&&candidate.status==='compiled-unbound'&&
    same(candidate.operations,plan.operations)&&!candidate.schedules.length&&!candidate.declarations.length&&!candidate.outcomeMarkers.length){
    proofs.push({clauseKey:c.clauseKey,start:c.start,end:c.end});seg.clauses=[];
   }
  }
 }
 return {steps,save:save[0],packet:damage[0],baseRank:row.level,targetType,
  provenance:{rank:row.level,overlayId:null,corroboratingProse:proofs},reviewRequired:true};
}
