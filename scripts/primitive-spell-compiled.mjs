import {savePenaltySteps} from '../src/lib/rules/core/savePenaltySteps.mjs';
/** Programs of the spells whose compiled entry grants only timed defenses and
 * healing. The entry read the linked Foundry effect; this states the same grants
 * as primitive steps. A grant with a modifier in it stays on the timed effect
 * the spell carries itself (`compiledSpells.ts`), so each spell has one route. */
export function compiledBenefitRows(entries,sources,fingerprint,checkProgram){
 return entries.flatMap(entry=>{
  const effect=entry.actions?.[0]?.effects[0];
  if(effect?.type!=='spell.timed-benefit')return [];
  const {target,rangeFt,only,ranks}=effect.data,grants=ranks.flatMap(r=>r.grants);
  // The healing step refuses a target it cannot heal; nothing else limits a recipient here.
  // What the caster picks is settled by the timed effect.
  if(ranks.some(r=>r.choices)||grants.some(g=>g.kind!=='damage-defense'&&g.kind!=='fast-healing')||only&&!grants.some(g=>g.kind==='fast-healing'&&g.heals===only))return [];
  const s=sources.get(entry.sourceId),sys=s.system,traits=sys.traits.value,profiles={};
  for(const {rank,seconds,grants} of ranks){
   const duration={value:seconds/6,unit:'round'},defenses=grants.filter(g=>g.kind==='damage-defense').map(({kind:_,...defense})=>defense);
   const steps=[...grants.filter(g=>g.kind==='fast-healing').map(g=>({primitive:'effect.recurring-healing',input:{recipient:'recipient',amount:g.value,eligibility:g.heals,duration}})),
    ...(defenses.length?[{primitive:'effect.damage-defense',input:{recipient:'recipient',defenses,duration}}]:[])];
   checkProgram(steps,entry.sourceId,rank);profiles[String(rank)]=steps;
  }
  const followups=[...entry.unresolvedClauses.filter(c=>c.startsWith('Not played: ')).map(c=>c.slice(12)),...(traits.includes('morph')?['Conflicts with other morph effects are not checked.']:[])];
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank:sys.level.value,cost:entry.actions[0].costs[0].amount,rangeFt,cantrip:false,focus:traits.includes('focus'),traits,traditions:sys.traits.traditions,
   target:target==='self'?'self':'ally',targetText:sys.target.value,profiles,...(target==='self'?{rangeText:''}:sys.range.value==='touch'?{rangeText:'touch'}:{}),...(followups.length?{manualFollowups:followups}:{})}];
 });
}

const degrees=['criticalFailure','failure','success','criticalSuccess'];
/** How long a condition from a save lasts. One counted from the caster's turn is a number of rounds. */
function lifetime({durationRounds,expiresOn,expiresAt}){
 if(durationRounds===undefined)return {};
 if(expiresOn==='caster'&&expiresAt==='start')return {duration:{value:durationRounds,unit:'round'}};
 return durationRounds===1?{duration:{boundary:expiresAt,owner:expiresOn==='caster'?'origin':'recipient',turn:'next'}}:undefined;
}
/** What one degree of success does, after its damage. */
function riders({conditions,forcedMovement},conditionIds,penalties=[],escapes=[]){
 const apply=(c,extra={})=>{
  const time=lifetime(c),conditionId=conditionIds.get(c.name);
  if(!time||!conditionId)throw Error('No program for '+JSON.stringify(c));
  return {primitive:'condition.apply',input:{recipient:'recipient',conditionId,name:c.name,value:c.value??null,...time,...extra,...(escapes.includes(c.name)?{escapeDC:'spell-dc'}:{})}};
 };
 const leaves=conditions.map(c=>{
  const lead=c.expiresWhileCondition;
  if(!lead)return conditions.some(o=>o.expiresWhileCondition===c.name)?{...apply(c),result:'condition-grant'}:apply(c);
  return {...apply(c,{lifetimeBinding:{kind:'effective-condition',conditionId:conditionIds.get(lead),name:lead}}),using:'condition-grant'};
 });
 return [...leaves,...savePenaltySteps(penalties),...(forcedMovement?[{primitive:'movement.forced',input:{recipient:'recipient',...forcedMovement}}]:[])];
}
/** An area that grows every few ranks by the same number of feet. */
function grown(ranks){
 const [first]=ranks,at=ranks.find(r=>r.sizeFt!==first.sizeFt);
 if(!at)return {};
 const step={every:at.rank-first.rank,by:at.sizeFt-first.sizeFt};
 if(!ranks.every(r=>r.sizeFt===first.sizeFt+Math.floor((r.rank-first.rank)/step.every)*step.by))throw Error('Uneven area growth');
 return {areaHeightening:step};
}
/** Persistent damage as a degree deals it. Half of 1 is still 1. */
const lingering=packets=>packets?.length?{persistent:packets.map(({persistentMultiplier:times,...p})=>!times?p:/^\d+$/.test(p.formula)?{...p,formula:String(Math.max(1,Math.floor(Number(p.formula)*times)))}:{...p,persistentMultiplier:times})}:{};

/** Programs of the spells whose compiled entry is one save against a creature
 * or an area: who saves, then what each degree of success does to them. An
 * area that stays is placed first; its entry says who meets it afterwards. */
export function compiledSaveRows(entries,sources,conditions,fingerprint,checkProgram){
 const conditionIds=new Map([...conditions.values()].map(c=>[c.name,c.id]));
 // Each action of the entry is the spell cast with that many actions.
 const cast=(entry,action)=>{
  const effect=action.effects[0],stays=effect.type==='spell.area';
  const {save,basic,target,hostileOnly,groundedOnly,livingOnly,ranks,initial,rounds,sustained,difficult,concealment}=effect.data,s=sources.get(entry.sourceId),sys=s.system,traits=sys.traits.value,inArea=target.kind==='area',profiles={};
  const hurts=ranks.some(r=>r.damage.length),lasting=ranks.some(r=>degrees.some(d=>r.outcomes[d].persistent)),check={primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:save,actor:'recipient',basic}};
  // One basic packet, or none, leaves only conditions to tell apart by degree.
  const conditionsOnly=!hurts&&!lasting,plain=!inArea&&basic&&!lasting&&ranks.every(r=>r.damage.length===1);
  for(const {rank,damage,outcomes,penalties,escapes} of ranks){
   const after=Object.fromEntries(degrees.map(d=>[d,riders(outcomes[d],conditionIds,stays&&!initial?undefined:penalties?.[d],escapes?.[d])])),steps=[];
   if(conditionsOnly||plain){
    steps.push(check,...degrees.filter(d=>after[d].length).map(d=>({primitive:'composition.branch',input:{on:'save-degree',when:{degree:d},then:after[d]}})));
    if(plain)steps.push({primitive:'damage.combat-application',using:'save-degree',input:{recipient:'recipient',...damage[0],multiplierBinding:'basic-save-degree'}});
   }else{
    const shared=inArea&&hurts,hit=({damageMultiplier:multiplier,persistent})=>!multiplier&&!persistent?[]:[shared
     ?{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',...(damage.length>1?{types:damage.map(p=>p.type)}:{type:damage[0].type}),multiplier,valueBinding:'prior-shared-roll',...lingering(persistent)}}
     :{primitive:'damage.combat-application',input:{recipient:'recipient',packets:multiplier?damage:[],multiplier:multiplier||1,rounding:'whole-roll',...lingering(persistent)}}];
    if(shared)steps.push({primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',...(damage.length>1?{formulas:damage.map(p=>p.formula)}:{formula:damage[0].formula}),rollPolicy:'shared-action'}});
    steps.push(check,{primitive:'composition.branch',input:{on:'save-degree',branches:Object.fromEntries(degrees.map(d=>[d,[...hit(outcomes[d]),...after[d]]]))}});
   }
   if(stays){
    if(!initial)steps.length=0;
    steps.unshift({primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:difficult===true,...(concealment?{concealment:true}:{}),contact:{entry:entry.sourceId,rank},duration:{...(sustained?{sustained:true}:{}),value:rounds,unit:'round'}}});
   }
   checkProgram(steps,entry.sourceId,rank);profiles[String(rank)]=steps;
  }
  const counts=ranks.filter(r=>r.targets).map(r=>[r.rank,r.targets]),raisedAt=counts[0]?.[0]>sys.level.value&&counts.every(([,n])=>n===counts[0][1])?{targetHeightening:{rank:counts[0][0],max:counts[0][1]}}:counts.length?{targetRanks:Object.fromEntries(ranks.map(r=>[String(r.rank),r.targets??1]))}:{};
  return {cost:action.costs[0].amount,rangeFt:target.rangeFt,...(entry.actions.length>1?{traits:[...new Set([...traits,...action.traits.action.map(t=>t.id)])]}:{}),target:inArea?'area':'enemy',targetText:inArea&&!sys.area?'':sys.target.value,profiles,...(sys.range.value==='touch'?{rangeText:'touch'}:{}),...(inArea?{area:{type:target.shape,value:entry.actions.length>1?ranks[0].sizeFt:sys.area.value},...(!stays?{}:{areaTerrain:true,...(!initial?{delayedAreaSaves:true}:conditionsOnly?{}:{areaTerrainDamage:true})}),...(conditionsOnly&&(!stays||initial)?{areaConditionOnly:true}:{}),...(hostileOnly?{areaRecipients:'enemies'}:{}),...(groundedOnly?{areaGroundedOnly:true}:{}),...(livingOnly?{areaSparesNonliving:true}:{}),...grown(ranks)}:raisedAt)};
 };
 return entries.flatMap(entry=>{
  if(!['spell.save','spell.area'].includes(entry.actions?.[0]?.effects[0]?.type))return [];
  const s=sources.get(entry.sourceId),sys=s.system,traits=sys.traits.value,cantrip=traits.includes('cantrip'),followups=entry.unresolvedClauses.filter(c=>c.startsWith('Not played: ')).map(c=>c.slice(12));
  const [first,...more]=entry.actions.map(action=>cast(entry,action)),{cost,rangeFt,target,targetText,...rest}=first;
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank:cantrip?0:sys.level.value,cost,rangeFt,cantrip,focus:traits.includes('focus'),traits,traditions:sys.traits.traditions,target,targetText,...rest,...(more.length?{traits,actionCasts:[first,...more]}:{}),...(followups.length?{manualFollowups:followups}:{})}];
 });
}
/** Programs of the spells that leave a cloud or ground behind and ask for no save. */
export function compiledGroundRows(entries,sources,fingerprint,checkProgram){
 return entries.flatMap(entry=>{
  const effect=entry.actions?.[0]?.effects[0];
  if(effect?.type!=='spell.ground')return [];
  const {target,rounds,difficult,concealment,damage,ranks}=effect.data,s=sources.get(entry.sourceId),sys=s.system,traits=sys.traits.value,profiles={};
  for(const {rank,formula} of ranks){
   const steps=[{primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:difficult===true,...(concealment?{concealment:true}:{}),...(damage?{damage:{formula,...damage}}:{}),duration:{value:rounds,unit:'round'}}}];
   checkProgram(steps,entry.sourceId,rank);profiles[String(rank)]=steps;
  }
  const followups=entry.unresolvedClauses.filter(c=>c.startsWith('Not played: ')).map(c=>c.slice(12));
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank:sys.level.value,cost:entry.actions[0].costs[0].amount,rangeFt:target.rangeFt,cantrip:false,focus:traits.includes('focus'),traits,traditions:sys.traits.traditions,
   target:'area',targetText:sys.target.value,profiles,area:{type:target.shape,value:sys.area.value},areaTerrain:true,...(followups.length?{manualFollowups:followups}:{})}];
 });
}
