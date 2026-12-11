import type {DegreeOfSuccess,SaveKey} from '../../../types/pf2e';
import type {HazardSaveEffect,SaveEffectRow} from '../exploration/hazardSaveEffects';
import {compileEnvironmentalSaveProfile} from './environmentalSaveCompilation';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {isReviewedAmountFormula} from './reviewedPrimitiveValues';

const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
const exact=(value:unknown,keys:readonly string[]):value is Record<string,unknown>=>isRecord(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const amountValid=(value:unknown):value is number|string=>typeof value==='number'?Number.isSafeInteger(value)&&value>0:typeof value==='string'&&isReviewedAmountFormula(value);
/** Bind the complete reviewed immediate environmental save group, not
 * independent spell effects. The caller already owns the source review
 * and area/response authority. No new execution or transaction owner.
 * Candidate steps must exactly match that independently supplied profile.
 * Only the compiler's normalized operations provide the bound row values. */
export function bindEnvironmentalSaveProfile(review:HazardSaveEffect,candidateSteps?:unknown):HazardSaveEffect|undefined{
 if(!review.sourceId||!['fortitude','reflex','will'].includes(review.save)||!Number.isSafeInteger(review.dc)||review.dc<=0||
    !isReviewedAmountFormula(review.formula)||!exact(review.rows,degrees))return;
 const packets=[{formula:review.formula,type:review.damageType},...(review.extraPackets??[])];
 if(packets.length>8||new Set(packets.map(p=>p.type)).size!==packets.length||packets.some(p=>!exact(p,['formula','type'])||!isReviewedAmountFormula(p.formula)||typeof p.type!=='string'))return;
 for(const row of Object.values(review.rows)){
  if(!isRecord(row)||![0,.5,1,2].includes(row.multiplier as number)||
     Object.keys(row).some(k=>!['multiplier','persistent','increase','prone','conditions'].includes(k))||row.prone!==undefined&&row.prone!==true||row.conditions!==undefined&&(!Array.isArray(row.conditions)||!row.conditions.length||row.conditions.length>2||row.conditions.some(g=>!isRecord(g)||!(g.name==='Frightened'&&exact(g,['name','value'])&&typeof g.value==='number'&&Number.isSafeInteger(g.value)&&g.value>0||g.name==='Fleeing'&&exact(g,['name','durationRounds'])&&typeof g.durationRounds==='number'&&Number.isSafeInteger(g.durationRounds)&&g.durationRounds>0&&g.durationRounds<=600))))return;
 }
 const {steps,plan}=compileEnvironmentalSaveProfile(review);
 if(candidateSteps!==undefined&&(!isJson(candidateSteps)||!isJson(steps)||!equalJson(candidateSteps,steps)))return;
 if(plan.status!=='compiled-unbound'||plan.issues.length||plan.schedules.length||plan.declarations.length!==1||
    plan.declarations[0].type!=='environmental-origin'||plan.operations.length<2)return;
 const origin=plan.declarations[0].data;
 const shared=plan.operations.slice(0,packets.length),save=plan.operations[packets.length],effects=plan.operations.slice(packets.length+1);
 if(shared.length!==packets.length||shared.some((op,i)=>op.type!=='roll.shared-amount'||op.scope!=='action'||op.when||!exact(op.data,['formula'])||op.data.formula!==packets[i].formula)||
    !save||save.type!=='check.save'||save.scope!=='target'||save.when||
    !exact(save.data,['actor','statistic','basic','dc'])||save.data.actor!=='recipient'||save.data.basic!==false||
    !exact(save.data.dc,['kind','value'])||save.data.dc.kind!=='literal'||save.data.dc.value!==review.dc||
    save.data.statistic!==review.save||origin.sourceId!==review.sourceId||origin.spellSourceId!==review.spellSourceId)return;
 const rows:Record<DegreeOfSuccess,SaveEffectRow>={criticalFailure:{multiplier:0},failure:{multiplier:0},success:{multiplier:0},criticalSuccess:{multiplier:0}};
 const seen=new Set<string>();
 for(const op of effects){
  const gate=op.when;
  if(op.scope!=='target'||!gate||gate.effectId!==save.id||gate.and?.length||gate.outcomes.length!==1||
     !degrees.includes(gate.outcomes[0] as DegreeOfSuccess)||op.data.recipient!=='recipient')return;
  const degree=gate.outcomes[0] as DegreeOfSuccess,key=degree+':'+op.type+(op.type==='damage.apply'?':'+op.data.type:op.type==='condition.apply'?':'+op.data.conditionId:'');
  if(seen.has(key))return;
  seen.add(key);
  const row=rows[degree],d=op.data;
  if(op.type==='damage.apply'){
   const index=packets.findIndex(p=>p.type===d.type);
   if(!exact(d,['recipient','type','multiplier','valueOutput','producerId'])||index<0||
      d.producerId!==shared[index].id||d.valueOutput!=='rolled-amount'||![.5,1,2].includes(d.multiplier as number)||row.multiplier!==0&&row.multiplier!==d.multiplier)return;
   row.multiplier=d.multiplier as .5|1|2;
  }else if(op.type==='damage.persistent'){
   if(!exact(d,['recipient','formula','type'])||typeof d.formula!=='string'||!isReviewedAmountFormula(d.formula)||typeof d.type!=='string')return;
   row.persistent={formula:d.formula,type:d.type};
  }else if(op.type==='condition.increase'){
   if(!exact(d,['recipient','name','amount'])||(d.name!=='Wounded'&&d.name!=='Drained')||!amountValid(d.amount))return;
   row.increase={name:d.name,amount:d.amount};
  }else if(op.type==='condition.apply'){
   if(exact(d,['recipient','conditionId','name','value'])&&d.conditionId==='prone'&&d.name==='Prone'&&d.value===null)row.prone=true;
   else if(exact(d,['recipient','conditionId','name','value'])&&d.conditionId==='frightened'&&d.name==='Frightened'&&typeof d.value==='number'&&Number.isSafeInteger(d.value)&&d.value>0)
    row.conditions=[...(row.conditions??[]),{name:'Frightened',value:d.value}];
   else if(exact(d,['recipient','conditionId','name','value','duration'])&&d.conditionId==='fleeing'&&d.name==='Fleeing'&&d.value===null&&exact(d.duration,['value','unit'])&&d.duration.unit==='round'&&typeof d.duration.value==='number'&&Number.isSafeInteger(d.duration.value)&&d.duration.value>0&&d.duration.value<=600)
    row.conditions=[...(row.conditions??[]),{name:'Fleeing',durationRounds:d.duration.value}];
   else return;
  }else return;
 }
 if(degrees.some(degree=>rows[degree].multiplier!==0&&packets.some(p=>!seen.has(degree+':damage.apply:'+p.type))))return;
 if(!isJson(rows)||!isJson(review.rows)||!equalJson(rows,review.rows))return;
 return {sourceId:review.sourceId,...(review.spellSourceId?{spellSourceId:review.spellSourceId}:{}),traits:[...review.traits],magical:review.magical,
  save:save.data.statistic as SaveKey,dc:save.data.dc.value as number,formula:shared[0].data.formula as string,damageType:review.damageType,...(packets.length>1?{extraPackets:packets.slice(1).map((p,i)=>({type:p.type,formula:shared[i+1].data.formula as string}))}:{}),rows};
}
