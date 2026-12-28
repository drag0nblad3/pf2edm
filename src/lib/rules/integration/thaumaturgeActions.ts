import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {archivedResistances} from '../imports/archivedResistances';
import {reviewedMonsterResistance} from '../imports/monsterDamageDefenses';
import {adeptWandElement,wandDamageTypes,wandRangeFt,type WandElement} from './implementAdept';
import {grantEsotericWarden} from './thaumaturgeFollowups';
import {settleCombatConditionGrants,applyCombatConditionGrants} from './combatConditionGrants';
import {roundUseIssue,spendRoundUse} from './abilityResources';
import {implementForActivity,applyImplementActivitySwap} from './implementActivitySwap';
export {DRINK_CHALICE,drinkChaliceDefinition,drinkChaliceRequest,chaliceCanDrain,applyChaliceChange,createChaliceHandler} from './chaliceActions';
import type {Combatant,DegreeOfSuccess,RecallQuestionKey} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleEvent,EventResolution,Json,RandomSource,ReactionDecision} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {applyChanges,type MutationPort} from '../core/transactions';
import {createManipulateReactionDriver,manipulateThreats} from './equipmentActions';
import {strikePilotIssues} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {dieRollerFromRandom,evaluateCheckDegree,resolveFlatCheck} from '../resolution/checks';
import {stackModifiers} from '../resolution/modifiers';
import {combatConditionCandidates} from './combatConditionModifiers';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {hasCondition} from '../combat/conditionState';
import {combatLightsForState} from './wispAbilities';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {resolveRolledEffectSave} from '../combat/statistics';
import {basicSaveMultiplier,scaleDamage} from '../resolution/damage';
import {applyCombatDamage,type RegenerationDamageAuthority} from './combatDamage';
import {directRegenerationDamageAuthority,staticRegenerationAuthorityKey,nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {mitigationEventFields} from '../combat/attackVfx';
import {buildTrueAnswer} from '../combat/recallAnswers';
import {updateCombatantsWithEnemyIntel} from '../combat/enemyDeduction';
import {RECALL_QUESTIONS} from '../combat/recallKnowledge';
import {getLevelDC} from '../../pf2eRules';
import {consumeSkillGuidance,skillGuidanceBonus} from '../../playerRules';
import {isThaumaturge,implementHeld,exploitChoices,exploitCreatureKey,chooseExploit,wandDamageDice,wandBoostAvailable,WAND_BOOST_RESOURCE,diverseLoreQualified,acquiredThaumaturgeFeat} from './thaumaturge';

export const EXPLOIT_VULNERABILITY='class:exploit-vulnerability';
const source={id:EXPLOIT_VULNERABILITY,kind:'class' as const,name:'Exploit Vulnerability'};
const traits=['manipulate','esoterica','thaumaturge'];
export const exploitDefinition:ActionDefinition={id:EXPLOIT_VULNERABILITY,source,automation:'automated',traits:{action:traits.map(id=>({id}))},
 costs:[{id:EXPLOIT_VULNERABILITY+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:EXPLOIT_VULNERABILITY+':check',type:EXPLOIT_VULNERABILITY,data:{}}]};
export function exploitRequest(id:string,actorId:string,targetId:string):ActionRequest{
 return {id,actorId,actionId:EXPLOIT_VULNERABILITY,targetIds:[targetId]};
}
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
function validateExploit(state:readonly Combatant[],actorId:string,targetId:string,geometry?:GroundGeometry):string|undefined{
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!actor||!isThaumaturge(actor)||!implementHeld(actor))return 'Thaumaturge with a held implement required';
 if(!geometry?.strike||geometry.strike.turnOwnerId!==actorId)return 'Acting turn and encounter geometry required';
 if(!target||target.side!=='enemy'||target.defeated)return 'Choose a living hostile creature';
 if(roundUseIssue(actor,EXPLOIT_VULNERABILITY,{encounterId:geometry.strike.encounter.id,round:geometry.strike.round}))return 'Exploit Vulnerability already used this round';
 if(combatActionRestrictions(actor,{id:EXPLOIT_VULNERABILITY,traits}).length||['Confused','Fleeing','Controlled'].some(c=>hasCondition(actor,c as 'Confused'|'Fleeing'|'Controlled')))return 'Cannot voluntarily Exploit Vulnerability';
 if(!actor.lores?.some(l=>/^esoteric lore$/i.test(l.name.trim())))return 'Esoteric Lore missing';
 const vis=getTargetVisibilityState(actor,target,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.strike.lightSources,state),geometry.strike.darknessZones);
 if(vis.state==='hidden'||checkCreatureLine(actor,target,geometry.tileMap).blocked)return 'You must see the creature';
 if(manipulateThreats(state,actor,geometry).some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,actorId,weapon.id,geometry.strike!,'reaction',0).length))return 'Unsupported Manipulate reaction; manual adjudication required';
}
const BREACHED_DEFENSES={source:'feats:5EzJVhiHQvr3v72n',name:'Breached Defenses',className:'thaumaturge',level:4} as const;
/** The highest resistance this creature's stat block says something gets past, for a thaumaturge who can breach it. */
export function breachableResistance(actor:Combatant,target:Combatant):import('./thaumaturge').VulnerabilitySelection|undefined{
 const root=target.monsterSaveRoot;
 if(target.side!=='enemy'||!root||root.actorId!==target.id||root.resistanceSuppressed||!ownsReviewedClassFeat(actor,BREACHED_DEFENSES,true))return;
 const reviewed=reviewedMonsterResistance(root.parentId);
 const rows=reviewed?[reviewed]:archivedResistances(root.parentId).map(r=>({type:r.type,value:r.value,except:r.exceptMaterials}));
 const best=[...rows].sort((a,b)=>b.value-a.value)[0];
 return best&&{mode:'breach',type:best.type.replace('-',' ')+' (except '+best.except.map(e=>e.replace('-',' ')).join(', ')+')',amount:best.value};
}
export function applyExploitChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),target=state.find(c=>c.id===change.data.targetId);
 const degree=change.data.degree as DegreeOfSuccess|undefined,round=change.data.round;
 if(!actor||!target||!isThaumaturge(actor)||change.source.id!==EXPLOIT_VULNERABILITY||typeof round!=='number'||typeof change.data.encounterId!=='string')throw Error('Invalid vulnerability mutation');
 if(degree!==undefined&&!['criticalSuccess','success','failure','criticalFailure'].includes(degree))throw Error('Invalid vulnerability degree');
 let next=spendRoundUse(actor,EXPLOIT_VULNERABILITY,{encounterId:change.data.encounterId,round});
 // A disrupted attempt consumes the frequency but does not settle a new vulnerability.
 if(degree!==undefined){
  const choices=exploitChoices(actor.level,degree,target.weaknesses??[],breachableResistance(actor,target));
  next={...next,exploitedVulnerability:undefined,diverseLorePending:diverseLoreQualified(actor,degree,Number(change.data.total),target.recallKnowledgeDC??getLevelDC(target.level))?{targetId:target.id,occurrenceId:change.id}:undefined,exploitPending:choices.length?{targetId:target.id,creatureKey:exploitCreatureKey(target),choices}:undefined,
    conditions:consumeSkillGuidance(actor.conditions)};
  if(degree==='criticalFailure')next=applyCombatConditionGrants(next,[{name:'Off-Guard',durationRounds:1,expiresAt:'start',expiresOnId:actor.id}]);
  if(degree==='success'||degree==='criticalSuccess')next=grantEsotericWarden(next,target,degree);
  if(choices.length===1)next=chooseExploit(next,choices[0]);
 }
 let mapped=state.map(c=>c.id===actor.id?next:c);
 if(degree==='criticalSuccess'){
  mapped=updateCombatantsWithEnemyIntel(mapped,target.id,intel=>buildTrueAnswer(target,'resistances_immunities',true).applyIntel(buildTrueAnswer(target,'weaknesses',true).applyIntel(intel)));
 }else if(degree==='success'){
  const highest=exploitChoices(actor.level,degree,target.weaknesses??[]).find(c=>c.mode==='mortal');
  if(highest)mapped=updateCombatantsWithEnemyIntel(mapped,target.id,intel=>({...intel,noWeaknessesKnown:false,knownWeaknesses:intel.knownWeaknesses.some(w=>w.type.toLowerCase()===highest.type.toLowerCase())?intel.knownWeaknesses:[...intel.knownWeaknesses,{type:highest.type,exact:false}]}));
  else mapped=updateCombatantsWithEnemyIntel(mapped,target.id,intel=>({...intel,noWeaknessesKnown:true}));
 }
 return mapped;
}
export function chooseDiverseLore(state:readonly Combatant[],actorId:string,question:RecallQuestionKey):Combatant[]{
 const actor=state.find(c=>c.id===actorId),pending=actor?.diverseLorePending;
 const target=state.find(c=>c.id===pending?.targetId),spec=RECALL_QUESTIONS.find(q=>q.key===question);
 if(!actor||!pending||!target||!spec||!acquiredThaumaturgeFeat(actor,'Diverse Lore',1))return [...state];
 const answer=buildTrueAnswer(target,question,false);
 const updated=state.map(c=>c.id===actorId?{...c,diverseLorePending:undefined}:c);
 return updateCombatantsWithEnemyIntel(updated,target.id,intel=>{
  const next=answer.applyIntel(intel);
  return {...next,recalledFacts:[...next.recalledFacts,{id:pending.occurrenceId+':diverse-lore',question,questionLabel:spec.label,askedByName:actor.name,skillUsed:'Esoteric Lore (Diverse Lore)',text:answer.text}],rkAskedQuestions:[...new Set([...next.rkAskedQuestions,question])]};
 });
}
export function createExploitHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const driver=createManipulateReactionDriver(geometry,mutate);
 const issue=(state:readonly Combatant[],i:EffectInvocation)=>validateExploit(state,i.action.context.actorId,i.action.context.targetIds[0],geometry);
 const settle=(state:readonly Combatant[],i:EffectInvocation,random:RandomSource,resolution:EventResolution,trigger?:RuleEvent):EventResolution=>{
  const changes=[...resolution.changes??[]],events=[...(trigger?[trigger]:[]),...resolution.events??[]],trace=[...resolution.trace??[]];
  if(resolution.status==='pending')return {...resolution,changes,events,trace,continuation:json({kind:'exploit-window-v1',occurrenceId:i.occurrenceId,inner:resolution.continuation,regenerationKey:staticRegenerationAuthorityKey(geometry?.strike?.regeneration)})};
  const context=i.action.context,instance=context.instance!;
  const working=applyChanges([...state],changes,mutate,new Set());
  const actor=working.find(c=>c.id===context.actorId)!,target=working.find(c=>c.id===context.targetIds[0])!;
  const append=(degree?:DegreeOfSuccess,total?:number)=>changes.push({id:i.occurrenceId,type:'thaumaturge.exploit',entityId:actor.id,source,data:{targetId:target.id,round:geometry!.strike!.round,encounterId:geometry!.strike!.encounter.id,...(degree?{degree,total:total!}:{})}});
  if(resolution.status==='disrupted'||issue(working,i)){append();return {status:'disrupted',changes,events,trace};}
  const roll=dieRollerFromRandom(random);
  const flat=actionDisruption(projectCombatConditions(actor),{id:EXPLOIT_VULNERABILITY,traits});
  const vis=getTargetVisibilityState(actor,target,geometry!.encounter,geometry!.tileMap,combatLightsForState(geometry!.strike!.lightSources,working),geometry!.strike!.darknessZones);
  for(const dc of [flat?.dc??0,vis.flatCheckDC]){
   if(!dc)continue;
   const result=resolveFlatCheck(dc,roll);
   events.push({id:i.occurrenceId+':flat:'+events.length,type:'check.after',transactionId:instance.rootId,actorId:actor.id,actionId:EXPLOIT_VULNERABILITY,targetIds:[target.id],instance,data:{kind:'flat',natural:result.natural,dc,success:result.success}});
   if(!result.success){append();return {status:'disrupted',changes,events,trace};}
  }
  const lore=actor.lores!.find(l=>/^esoteric lore$/i.test(l.name.trim()))!;
  const modifier=lore.modifier+stackModifiers([...combatConditionCandidates(actor,'skill-mental','cha'),{source:'Guidance',type:'status',value:skillGuidanceBonus(actor.conditions)}]).total;
  const natural=roll(20),total=natural+modifier,dc=getLevelDC(target.level),degree=evaluateCheckDegree(natural,total,dc);
  append(degree,total);
  const choices=exploitChoices(actor.level,degree,target.weaknesses??[],breachableResistance(actor,target));
  const discovery=(degree==='criticalSuccess'?'Weaknesses: '+(target.weaknesses?.map(w=>w.type+' '+w.value).join(', ')||'none')+'; Resistances: '+(target.resistances?.map(w=>w.type+' '+w.value).join(', ')||'none')+'; Immunities: '+(target.immunities?.join(', ')||'none'):degree==='success'?'Highest weakness: '+(choices.find(c=>c.mode==='mortal')?.type??'none'):'')+(choices.some(c=>c.mode==='breach')?'; Resistance that can be bypassed: '+choices.find(c=>c.mode==='breach')!.type+' '+choices.find(c=>c.mode==='breach')!.amount:'');
  events.push({id:i.occurrenceId+':result',type:'check.after',transactionId:instance.rootId,actorId:actor.id,actionId:EXPLOIT_VULNERABILITY,targetIds:[target.id],instance,data:{kind:'skill',natural,total,dc,degree,discovery}});
  return {status:'continue',changes,events,trace};
 };
 return {type:EXPLOIT_VULNERABILITY,validate(state,i){const reason=issue(state,i);return reason?[{code:'exploit-unavailable',ruleId:EXPLOIT_VULNERABILITY,message:reason,source}]:[];},
  begin(state,i,random){
   const context=i.action.context,instance=context.instance;
   if(!instance||issue(state,i))throw Error('Exploit Vulnerability unavailable');
   const trigger:RuleEvent={id:i.occurrenceId+':manipulate',type:'action.started',transactionId:instance.rootId,actorId:context.actorId,actionId:EXPLOIT_VULNERABILITY,targetIds:context.targetIds,instance,data:{window:'equipment-manipulate'}};
   return settle(state,i,random,driver.open(state,i.action,trigger,random).resolution as EventResolution,trigger);
  },
  resume(state,i,value,decision:ReactionDecision,random){
   const saved=value as unknown as {kind:string;occurrenceId:string;inner:Json;regenerationKey?:string};
   if(nativeRegenerationIssue(state,geometry?.encounter.id,geometry?.strike?.regeneration)||saved?.regenerationKey!==staticRegenerationAuthorityKey(geometry?.strike?.regeneration)||saved?.kind!=='exploit-window-v1'||saved.occurrenceId!==i.occurrenceId)throw Error('Invalid Exploit Vulnerability continuation');
   return settle(state,i,random,driver.resume(state,i.action,saved.inner,decision,random).resolution as EventResolution);
  }};
}

export const FLING_MAGIC='class:fling-magic';
const wandSource={id:FLING_MAGIC,kind:'class' as const,name:'Fling Magic'};
const wandTraits=['manipulate','concentrate','magical','thaumaturge'];
export const flingMagicDefinition:ActionDefinition={id:FLING_MAGIC,source:wandSource,automation:'automated',traits:{action:wandTraits.map(id=>({id}))},
 costs:[{id:FLING_MAGIC+':cost',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature',rangeFeet:120},
 effects:[{id:FLING_MAGIC+':effect',type:FLING_MAGIC,data:{}}]};
export function flingMagicRequest(id:string,actorId:string,targetId:string,boost:boolean,damageType?:WandElement):ActionRequest{
 return {id,actorId,actionId:FLING_MAGIC,targetIds:[targetId],choices:{boost,...(damageType?{damageType}:{})}};
}
function wandIssue(state:readonly Combatant[],i:EffectInvocation,geometry?:GroundGeometry):string|undefined{
 const context=i.action.context,original=state.find(c=>c.id===context.actorId),target=state.find(c=>c.id===context.targetIds[0]);
 const actor=original&&implementForActivity(original,'wand');
 if(!actor||!actor.thaumaturgeWandType||!Number.isFinite(actor.classDC))return 'Held or swappable attuned wand and class DC required';
 if(actor!==original&&(!geometry||manipulateThreats(state,original!,geometry).length))return 'Free implement swap reaction requires manual settlement';
 if(!geometry?.strike||geometry.strike.turnOwnerId!==actor.id)return 'Acting turn and encounter geometry required';
 if(!target||target.side!=='enemy'||target.defeated||creatureDistanceFt(actor,target)>wandRangeFt(actor)||checkCreatureLine(actor,target,geometry.tileMap).blocked)return 'Choose a hostile creature within wand range and line of effect';
 if(context.facts['wand.damageType']!==undefined&&!wandDamageTypes(actor).some(t=>t===context.facts['wand.damageType']))return 'Choose an acquired wand damage type';
 if(typeof context.facts['wand.boost']!=='boolean')return 'Choose normal or boosted Fling Magic';
 if(context.facts['wand.boost']===true&&!wandBoostAvailable(actor,geometry.strike.round))return 'Wand boost is still recharging';
 if(combatActionRestrictions(actor,{id:FLING_MAGIC,traits:wandTraits}).length||actor.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Cannot voluntarily Fling Magic';
 if(manipulateThreats(state,actor,geometry).some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length))return 'Unsupported Manipulate reaction; manual adjudication required';
}
export function applyWandChange(state:readonly Combatant[],change:StateChange,regeneration?:RegenerationDamageAuthority):Combatant[]{
 const d=change.data;
 if(change.type==='thaumaturge.wand-swap')return applyImplementActivitySwap(state,change,'wand',FLING_MAGIC);
 if(change.type==='thaumaturge.wand-recharge'){
  const actor=state.find(c=>c.id===change.entityId);
  if(!actor||change.source.id!==FLING_MAGIC||actor.thaumaturgeImplement!=='wand'||!isThaumaturge(actor)||typeof d.round!=='number'||!Number.isSafeInteger(d.round)||d.round<1||typeof d.encounterId!=='string'||!wandBoostAvailable(actor,d.round))throw Error('Invalid wand recharge');
  const next=spendRoundUse(actor,WAND_BOOST_RESOURCE,{encounterId:d.encounterId,round:d.round});
  return state.map(c=>c.id===actor.id?next:c);
 }
 const actor=state.find(c=>c.id===d.actorId);
 if(change.type!=='thaumaturge.wand-damage'||!actor||actor.thaumaturgeImplement!=='wand'||!wandDamageTypes(actor).some(t=>t===d.damageType)||typeof d.amount!=='number'||!Number.isSafeInteger(d.amount)||d.amount<0||!Array.isArray(d.recoveryDice))throw Error('Invalid wand damage');
 const authority=d.amount?directRegenerationDamageAuthority(regeneration,change.entityId,false):undefined;
 if((d.regenerationBound===true)!==!!authority)throw Error('Wand regeneration authority mismatch');
 const tape=[...d.recoveryDice];
 if(!d.amount)return [...state];
 const result=applyCombatDamage([...state],{targetId:change.entityId,rawDamage:d.amount,damageType:String(d.damageType),isCrit:d.critical===true,extra:{attackerId:actor.id,criticalAttack:false,damageSource:{magical:true,ghostTouch:false,materials:[]}}},actor.id,sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid wand recovery die');return n;},authority);
 if(tape.length)throw Error('Unused wand recovery dice');
 if(!adeptWandElement(actor)||!result.damage||d.degree!=='failure'&&d.degree!=='criticalFailure')return result.state;
 const condition=d.damageType==='cold'?{name:'Fling Magic (Cold)' as const,value:10,durationRounds:1,expiresOnId:actor.id,expiresAt:'start' as const}:
 d.damageType==='electricity'?{name:'Off-Guard' as const,durationRounds:2,expiresOnId:actor.id,expiresAt:'end' as const}:
 {name:'Persistent Damage' as const,damageType:'fire',damageFormula:d.degree==='criticalFailure'?'2d10':'1d10'};
 return settleCombatConditionGrants(result.state,change.entityId,[condition],{sourceId:actor.id,applicationId:change.id});
}
export function createWandHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const driver=createManipulateReactionDriver(geometry,mutate);
 const issue=(state:readonly Combatant[],i:EffectInvocation)=>wandIssue(state,i,geometry);
 const settle=(state:readonly Combatant[],i:EffectInvocation,random:RandomSource,resolution:EventResolution,trigger?:RuleEvent):EventResolution=>{
  const changes=[...resolution.changes??[]],events=[...(trigger?[trigger]:[]),...resolution.events??[]],trace=[...resolution.trace??[]];
  if(resolution.status==='pending')return {...resolution,changes,events,trace,continuation:json({kind:'wand-window-v1',occurrenceId:i.occurrenceId,inner:resolution.continuation,regenerationKey:staticRegenerationAuthorityKey(geometry?.strike?.regeneration)})};
  const working=applyChanges([...state],changes,mutate,new Set()),context=i.action.context,instance=context.instance!;
  if(resolution.status==='disrupted'||issue(working,i))return {status:'disrupted',changes,events,trace};
  const actor=working.find(c=>c.id===context.actorId)!,target=working.find(c=>c.id===context.targetIds[0])!,round=geometry!.strike!.round;
  const boost=context.facts['wand.boost']===true,roll=dieRollerFromRandom(random),damageType=(context.facts['wand.damageType']??actor.thaumaturgeWandType) as WandElement;
  const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:i.occurrenceId+':'+suffix,type,transactionId:instance.rootId,actorId:actor.id,actionId:FLING_MAGIC,targetIds:[target.id],instance,data});
  const flat=actionDisruption(projectCombatConditions(actor),{id:FLING_MAGIC,traits:wandTraits});
  if(flat){const result=resolveFlatCheck(flat.dc,roll);events.push(event('manipulate-flat','check.after',{kind:'flat',natural:result.natural,dc:flat.dc,success:result.success}));if(!result.success)return {status:'disrupted',changes,events,trace};}
  // Once the boosted energy is released, the recharge occurs even if the
  // visibility flat check or Reflex save prevents damage.
  if(boost)changes.push({id:i.occurrenceId+':recharge',type:'thaumaturge.wand-recharge',entityId:actor.id,source:wandSource,data:{round,encounterId:geometry!.strike!.encounter.id}});
  const visibility=getTargetVisibilityState(actor,target,geometry!.encounter,geometry!.tileMap,combatLightsForState(geometry!.strike!.lightSources,working),geometry!.strike!.darknessZones);
  if(visibility.flatCheckDC){const result=resolveFlatCheck(visibility.flatCheckDC,roll);events.push(event('targeting-flat','check.after',{kind:'flat',natural:result.natural,dc:visibility.flatCheckDC,success:result.success}));if(!result.success)return {status:'continue',changes,events,trace};}
  const dice=wandDamageDice(actor.level),sides=boost?6:4;
  const base=Array.from({length:dice},()=>roll(sides)).reduce((n,v)=>n+v,0);
  const save=resolveRolledEffectSave(target,'reflex',roll(20),actor.classDC!,[...wandTraits,damageType]);
  const amount=scaleDamage(base,basicSaveMultiplier(save.degree,target,'reflex')),recoveryDice:number[]=[];
  const authority=amount?directRegenerationDamageAuthority(geometry?.strike?.regeneration,target.id,false):undefined;
  const result=amount?applyCombatDamage(working,{targetId:target.id,rawDamage:amount,damageType,isCrit:save.degree==='criticalFailure',extra:{attackerId:actor.id,criticalAttack:false,damageSource:{magical:true,ghostTouch:false,materials:[]}}},actor.id,sides=>{const n=roll(sides);recoveryDice.push(n);return n;},authority):undefined;
  changes.push({id:i.occurrenceId+':damage',type:'thaumaturge.wand-damage',entityId:target.id,source:wandSource,data:{actorId:actor.id,amount,damageType,degree:save.degree,critical:save.degree==='criticalFailure',recoveryDice,...(authority?{regenerationBound:true}:{})}});
  events.push(event('save','check.degree',{subjectId:target.id,degree:save.degree,saveType:'reflex'}),event('damage','damage.after',{amount:result?.damage??0,hpLost:result?.hpDamage??0,damageType,boost,...mitigationEventFields(result?.mitigation)}));
  return {status:'continue',changes,events,trace};
 };
 return {type:FLING_MAGIC,validate(state,i){const reason=issue(state,i);return reason?[{code:'wand-unavailable',ruleId:FLING_MAGIC,message:reason,source:wandSource}]:[];},
  begin(state,i,random){
   const context=i.action.context,instance=context.instance;
   if(!instance||issue(state,i))throw Error('Fling Magic unavailable');
   const actor=state.find(c=>c.id===context.actorId)!;
   const projected=implementForActivity(actor,'wand')!;
   const swap:StateChange[]=projected===actor?[]:[{id:i.occurrenceId+':swap',type:'thaumaturge.wand-swap',entityId:actor.id,source:wandSource,data:{implement:'wand',from:actor.thaumaturgeImplement!}}];
   const trigger:RuleEvent={id:i.occurrenceId+':manipulate',type:'action.started',transactionId:instance.rootId,actorId:context.actorId,actionId:FLING_MAGIC,targetIds:context.targetIds,instance,data:{window:'equipment-manipulate'}};
   const working=applyChanges([...state],swap,mutate,new Set());
   const opened=driver.open(working,i.action,trigger,random).resolution as EventResolution;
   return settle(state,i,random,{...opened,changes:[...swap,...opened.changes??[]]},trigger);
  },
  resume(state,i,value,decision:ReactionDecision,random){
   const saved=value as unknown as {kind:string;occurrenceId:string;inner:Json;regenerationKey?:string};
   if(nativeRegenerationIssue(state,geometry?.encounter.id,geometry?.strike?.regeneration)||saved?.regenerationKey!==staticRegenerationAuthorityKey(geometry?.strike?.regeneration)||saved?.kind!=='wand-window-v1'||saved.occurrenceId!==i.occurrenceId)throw Error('Invalid Fling Magic continuation');
   return settle(state,i,random,driver.resume(state,i.action,saved.inner,decision,random).resolution as EventResolution);
  }};
}

