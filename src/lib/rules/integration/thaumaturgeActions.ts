import {grantCombatTemporaryHp,expireCombatTemporaryHp} from './combatTemporaryHp';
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
import {addOrUpdateCondition,hasCondition} from '../combat/conditionState';
import {combatLightsForState} from './wispAbilities';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {resolveRolledEffectSave} from '../combat/statistics';
import {basicSaveMultiplier,scaleDamage} from '../resolution/damage';
import {applyCombatDamage} from './combatDamage';
import {applyCombatHealing} from './combatHealing';
import {mitigationEventFields} from '../combat/attackVfx';
import {buildTrueAnswer} from '../combat/recallAnswers';
import {updateCombatantsWithEnemyIntel} from '../combat/enemyDeduction';
import {RECALL_QUESTIONS} from '../combat/recallKnowledge';
import {getLevelDC} from '../../pf2eRules';
import {consumeGuidance,guidanceBonus} from '../../playerRules';
import {isThaumaturge,implementHeld,exploitChoices,exploitCreatureKey,chooseExploit,wandDamageDice,wandBoostAvailable,diverseLoreQualified,acquiredThaumaturgeFeat} from './thaumaturge';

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
 if(actor.exploitRound===geometry.strike.round)return 'Exploit Vulnerability already used this round';
 if(combatActionRestrictions(actor,{id:EXPLOIT_VULNERABILITY,traits}).length||['Confused','Fleeing','Controlled'].some(c=>hasCondition(actor,c as 'Confused'|'Fleeing'|'Controlled')))return 'Cannot voluntarily Exploit Vulnerability';
 if(!actor.lores?.some(l=>/^esoteric lore$/i.test(l.name.trim())))return 'Esoteric Lore missing';
 const vis=getTargetVisibilityState(actor,target,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.strike.lightSources,state),geometry.strike.darknessZones);
 if(vis.state==='hidden'||checkCreatureLine(actor,target,geometry.tileMap).blocked)return 'You must see the creature';
 if(manipulateThreats(state,actor,geometry).some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,actorId,weapon.id,geometry.strike!,'reaction',0).length))return 'Unsupported Manipulate reaction; manual adjudication required';
}
export function applyExploitChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),target=state.find(c=>c.id===change.data.targetId);
 const degree=change.data.degree as DegreeOfSuccess|undefined,round=change.data.round;
 if(!actor||!target||!isThaumaturge(actor)||typeof round!=='number'||actor.exploitRound===round)throw Error('Invalid vulnerability mutation');
 if(degree!==undefined&&!['criticalSuccess','success','failure','criticalFailure'].includes(degree))throw Error('Invalid vulnerability degree');
 let next:Combatant={...actor,exploitRound:round};
 // A disrupted attempt consumes the frequency but does not settle a new vulnerability.
 if(degree!==undefined){
  const choices=exploitChoices(actor.level,degree,target.weaknesses??[]);
  next={...next,exploitedVulnerability:undefined,diverseLorePending:diverseLoreQualified(actor,degree,Number(change.data.total),target.recallKnowledgeDC??getLevelDC(target.level))?{targetId:target.id,occurrenceId:change.id}:undefined,exploitPending:choices.length?{targetId:target.id,creatureKey:exploitCreatureKey(target),choices}:undefined,
    conditions:degree==='criticalFailure'?addOrUpdateCondition(consumeGuidance(actor.conditions),{name:'Off-Guard',durationRounds:1,expiresAt:'start',expiresOnId:actor.id}):consumeGuidance(actor.conditions)};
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
  if(resolution.status==='pending')return {...resolution,changes,events,trace,continuation:json({kind:'exploit-window-v1',occurrenceId:i.occurrenceId,inner:resolution.continuation})};
  const context=i.action.context,instance=context.instance!;
  const working=applyChanges([...state],changes,mutate,new Set());
  const actor=working.find(c=>c.id===context.actorId)!,target=working.find(c=>c.id===context.targetIds[0])!;
  const append=(degree?:DegreeOfSuccess,total?:number)=>changes.push({id:i.occurrenceId,type:'thaumaturge.exploit',entityId:actor.id,source,data:{targetId:target.id,round:geometry!.strike!.round,...(degree?{degree,total:total!}:{})}});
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
  const modifier=lore.modifier+stackModifiers([...combatConditionCandidates(actor,'skill-mental','cha'),{source:'Guidance',type:'status',value:guidanceBonus(actor.conditions)}]).total;
  const natural=roll(20),total=natural+modifier,dc=getLevelDC(target.level),degree=evaluateCheckDegree(natural,total,dc);
  append(degree,total);
  const choices=exploitChoices(actor.level,degree,target.weaknesses??[]);
  const discovery=degree==='criticalSuccess'?'Weaknesses: '+(target.weaknesses?.map(w=>w.type+' '+w.value).join(', ')||'none')+'; Resistances: '+(target.resistances?.map(w=>w.type+' '+w.value).join(', ')||'none')+'; Immunities: '+(target.immunities?.join(', ')||'none'):degree==='success'?'Highest weakness: '+(choices.find(c=>c.mode==='mortal')?.type??'none'):'';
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
   const saved=value as unknown as {kind:string;occurrenceId:string;inner:Json};
   if(saved?.kind!=='exploit-window-v1'||saved.occurrenceId!==i.occurrenceId)throw Error('Invalid Exploit Vulnerability continuation');
   return settle(state,i,random,driver.resume(state,i.action,saved.inner,decision,random).resolution as EventResolution);
  }};
}

export const FLING_MAGIC='class:fling-magic';
const wandSource={id:FLING_MAGIC,kind:'class' as const,name:'Fling Magic'};
const wandTraits=['manipulate','concentrate','magical','thaumaturge'];
export const flingMagicDefinition:ActionDefinition={id:FLING_MAGIC,source:wandSource,automation:'automated',traits:{action:wandTraits.map(id=>({id}))},
 costs:[{id:FLING_MAGIC+':cost',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature',rangeFeet:60},
 effects:[{id:FLING_MAGIC+':effect',type:FLING_MAGIC,data:{}}]};
export function flingMagicRequest(id:string,actorId:string,targetId:string,boost:boolean):ActionRequest{
 return {id,actorId,actionId:FLING_MAGIC,targetIds:[targetId],choices:{boost}};
}
function wandIssue(state:readonly Combatant[],i:EffectInvocation,geometry?:GroundGeometry):string|undefined{
 const context=i.action.context,actor=state.find(c=>c.id===context.actorId),target=state.find(c=>c.id===context.targetIds[0]);
 if(!actor||!isThaumaturge(actor)||actor.thaumaturgeImplement!=='wand'||!implementHeld(actor)||!actor.thaumaturgeWandType||!Number.isFinite(actor.classDC))return 'Held attuned wand and class DC required';
 if(!geometry?.strike||geometry.strike.turnOwnerId!==actor.id)return 'Acting turn and encounter geometry required';
 if(!target||target.side!=='enemy'||target.defeated||creatureDistanceFt(actor,target)>60||checkCreatureLine(actor,target,geometry.tileMap).blocked)return 'Choose a hostile creature within 60 feet and line of effect';
 if(typeof context.facts['wand.boost']!=='boolean')return 'Choose normal or boosted Fling Magic';
 if(context.facts['wand.boost']===true&&!wandBoostAvailable(actor,geometry.strike.round))return 'Wand boost is still recharging';
 if(combatActionRestrictions(actor,{id:FLING_MAGIC,traits:wandTraits}).length||actor.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Cannot voluntarily Fling Magic';
 if(manipulateThreats(state,actor,geometry).some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length))return 'Unsupported Manipulate reaction; manual adjudication required';
}
export function applyWandChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data;
 if(change.type==='thaumaturge.wand-recharge'){
  const actor=state.find(c=>c.id===change.entityId);
  if(!actor||actor.thaumaturgeImplement!=='wand'||!isThaumaturge(actor)||typeof d.round!=='number'||!Number.isSafeInteger(d.round)||d.round<1||!wandBoostAvailable(actor,d.round))throw Error('Invalid wand recharge');
  return state.map(c=>c.id===actor.id?{...c,wandBoostReadyRound:Number(d.round)+2}:c);
 }
 const actor=state.find(c=>c.id===d.actorId);
 if(change.type!=='thaumaturge.wand-damage'||!actor||actor.thaumaturgeImplement!=='wand'||d.damageType!==actor.thaumaturgeWandType||typeof d.amount!=='number'||!Number.isSafeInteger(d.amount)||d.amount<0||!Array.isArray(d.recoveryDice))throw Error('Invalid wand damage');
 const tape=[...d.recoveryDice];
 if(!d.amount)return [...state];
 const result=applyCombatDamage([...state],{targetId:change.entityId,rawDamage:d.amount,damageType:String(d.damageType),isCrit:d.critical===true,extra:{attackerId:actor.id,criticalAttack:false,damageSource:{magical:true,ghostTouch:false,materials:[]}}},actor.id,sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid wand recovery die');return n;});
 if(tape.length)throw Error('Unused wand recovery dice');
 return result.state;
}
export function createWandHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const driver=createManipulateReactionDriver(geometry,mutate);
 const issue=(state:readonly Combatant[],i:EffectInvocation)=>wandIssue(state,i,geometry);
 const settle=(state:readonly Combatant[],i:EffectInvocation,random:RandomSource,resolution:EventResolution,trigger?:RuleEvent):EventResolution=>{
  const changes=[...resolution.changes??[]],events=[...(trigger?[trigger]:[]),...resolution.events??[]],trace=[...resolution.trace??[]];
  if(resolution.status==='pending')return {...resolution,changes,events,trace,continuation:json({kind:'wand-window-v1',occurrenceId:i.occurrenceId,inner:resolution.continuation})};
  const working=applyChanges([...state],changes,mutate,new Set()),context=i.action.context,instance=context.instance!;
  if(resolution.status==='disrupted'||issue(working,i))return {status:'disrupted',changes,events,trace};
  const actor=working.find(c=>c.id===context.actorId)!,target=working.find(c=>c.id===context.targetIds[0])!,round=geometry!.strike!.round;
  const boost=context.facts['wand.boost']===true,roll=dieRollerFromRandom(random),damageType=actor.thaumaturgeWandType!;
  const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:i.occurrenceId+':'+suffix,type,transactionId:instance.rootId,actorId:actor.id,actionId:FLING_MAGIC,targetIds:[target.id],instance,data});
  const flat=actionDisruption(projectCombatConditions(actor),{id:FLING_MAGIC,traits:wandTraits});
  if(flat){const result=resolveFlatCheck(flat.dc,roll);events.push(event('manipulate-flat','check.after',{kind:'flat',natural:result.natural,dc:flat.dc,success:result.success}));if(!result.success)return {status:'disrupted',changes,events,trace};}
  // Once the boosted energy is released, the recharge occurs even if the
  // visibility flat check or Reflex save prevents damage.
  if(boost)changes.push({id:i.occurrenceId+':recharge',type:'thaumaturge.wand-recharge',entityId:actor.id,source:wandSource,data:{round}});
  const visibility=getTargetVisibilityState(actor,target,geometry!.encounter,geometry!.tileMap,combatLightsForState(geometry!.strike!.lightSources,working),geometry!.strike!.darknessZones);
  if(visibility.flatCheckDC){const result=resolveFlatCheck(visibility.flatCheckDC,roll);events.push(event('targeting-flat','check.after',{kind:'flat',natural:result.natural,dc:visibility.flatCheckDC,success:result.success}));if(!result.success)return {status:'continue',changes,events,trace};}
  const dice=wandDamageDice(actor.level),sides=boost?6:4;
  const base=Array.from({length:dice},()=>roll(sides)).reduce((n,v)=>n+v,0);
  const save=resolveRolledEffectSave(target,'reflex',roll(20),actor.classDC!,[...wandTraits,damageType]);
  const amount=scaleDamage(base,basicSaveMultiplier(save.degree)),recoveryDice:number[]=[];
  const result=amount?applyCombatDamage(working,{targetId:target.id,rawDamage:amount,damageType,isCrit:save.degree==='criticalFailure',extra:{attackerId:actor.id,criticalAttack:false,damageSource:{magical:true,ghostTouch:false,materials:[]}}},actor.id,sides=>{const n=roll(sides);recoveryDice.push(n);return n;}):undefined;
  changes.push({id:i.occurrenceId+':damage',type:'thaumaturge.wand-damage',entityId:target.id,source:wandSource,data:{actorId:actor.id,amount,damageType,critical:save.degree==='criticalFailure',recoveryDice}});
  events.push(event('save','check.degree',{subjectId:target.id,degree:save.degree,saveType:'reflex'}),event('damage','damage.after',{amount:result?.damage??0,hpLost:result?.hpDamage??0,damageType,boost,...mitigationEventFields(result?.mitigation)}));
  return {status:'continue',changes,events,trace};
 };
 return {type:FLING_MAGIC,validate(state,i){const reason=issue(state,i);return reason?[{code:'wand-unavailable',ruleId:FLING_MAGIC,message:reason,source:wandSource}]:[];},
  begin(state,i,random){
   const context=i.action.context,instance=context.instance;
   if(!instance||issue(state,i))throw Error('Fling Magic unavailable');
   const trigger:RuleEvent={id:i.occurrenceId+':manipulate',type:'action.started',transactionId:instance.rootId,actorId:context.actorId,actionId:FLING_MAGIC,targetIds:context.targetIds,instance,data:{window:'equipment-manipulate'}};
   return settle(state,i,random,driver.open(state,i.action,trigger,random).resolution as EventResolution,trigger);
  },
  resume(state,i,value,decision:ReactionDecision,random){
   const saved=value as unknown as {kind:string;occurrenceId:string;inner:Json};
   if(saved?.kind!=='wand-window-v1'||saved.occurrenceId!==i.occurrenceId)throw Error('Invalid Fling Magic continuation');
   return settle(state,i,random,driver.resume(state,i.action,saved.inner,decision,random).resolution as EventResolution);
  }};
}

export const DRINK_CHALICE='class:drink-from-the-chalice';
const chaliceSource={id:DRINK_CHALICE,kind:'class' as const,name:'Drink from the Chalice'};
const chaliceTraits=['magical','manipulate','thaumaturge'];
export const drinkChaliceDefinition:ActionDefinition={id:DRINK_CHALICE,source:chaliceSource,automation:'automated',traits:{action:chaliceTraits.map(id=>({id}))},
 costs:[{id:DRINK_CHALICE+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:DRINK_CHALICE+':effect',type:DRINK_CHALICE,data:{}}]};
export function drinkChaliceRequest(id:string,actorId:string,targetId:string,mode:'sip'|'drain'):ActionRequest{
 return {id,actorId,actionId:DRINK_CHALICE,targetIds:[targetId],choices:{mode}};
}
export function chaliceCanDrain(actor:Combatant,round:number):boolean{
 return !actor.chaliceDrained||actor.chaliceLastDrinkRound!==undefined&&round-actor.chaliceLastDrinkRound>=100;
}
/** The sip ends on the giver's next turn end, not on the drinker's turn. */
export function expireChaliceTempHp(actor:Combatant,endingIds:ReadonlySet<string>):Combatant{
 const grant=actor.chaliceTempHp;
 if(!grant)return actor;
 if(actor.tempHp<=0||actor.temporaryHpSource!==DRINK_CHALICE+':'+grant.sourceId)return {...actor,chaliceTempHp:undefined};
 if(!endingIds.has(grant.sourceId))return actor;
 return grant.turnEndsRemaining===2?{...actor,chaliceTempHp:{...grant,turnEndsRemaining:1}}:expireCombatTemporaryHp(actor,DRINK_CHALICE+':'+grant.sourceId);
}
function chaliceIssue(state:readonly Combatant[],i:EffectInvocation,geometry?:GroundGeometry):string|undefined{
 const ctx=i.action.context,actor=state.find(c=>c.id===ctx.actorId),target=state.find(c=>c.id===ctx.targetIds[0]);
 if(!actor||!isThaumaturge(actor)||actor.thaumaturgeImplement!=='chalice'||!implementHeld(actor))return 'Held chalice required';
 if(!geometry?.strike||geometry.strike.turnOwnerId!==actor.id)return 'Acting turn required';
 const round=geometry.strike.round,mode=ctx.facts['chalice.mode'];
 if(actor.chaliceUsedRound===round)return 'Already drank from this chalice this round';
 if(mode!=='sip'&&mode!=='drain')return 'Choose sip or drain';
 if(mode==='drain'&&!chaliceCanDrain(actor,round))return 'Chalice has not refilled';
 if(!target||target.side!==actor.side||target.defeated||target.id!==actor.id&&(creatureDistanceFt(actor,target)>5||checkCreatureLine(actor,target,geometry.tileMap).blocked))return 'Choose yourself or an adjacent ally';
 if(hasCondition(target,'Sickened'))return 'The drinker cannot willingly ingest while sickened';
 if(combatActionRestrictions(actor,{id:DRINK_CHALICE,traits:chaliceTraits,willinglyIngests:actor.id===target.id}).length||actor.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Cannot voluntarily Drink from the Chalice';
 if(manipulateThreats(state,actor,geometry).some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length))return 'Unsupported Manipulate reaction; manual adjudication required';
}
export function applyChaliceChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),d=change.data,round=d.round;
 if(!actor||!isThaumaturge(actor)||actor.thaumaturgeImplement!=='chalice'||typeof round!=='number'||!Number.isSafeInteger(round)||round<1||actor.chaliceUsedRound===round)throw Error('Invalid chalice use');
 if(d.mode==='disrupted')return state.map(c=>c.id===actor.id?{...c,chaliceUsedRound:round}:c);
 const target=state.find(c=>c.id===d.targetId);
 if(!implementHeld(actor)||!target||target.side!==actor.side||target.defeated||hasCondition(target,'Sickened')||d.mode!=='sip'&&d.mode!=='drain'||d.mode==='drain'&&!chaliceCanDrain(actor,round))throw Error('Invalid chalice drink');
 const drained=d.mode==='drain'||!chaliceCanDrain(actor,round);
 const next=state.map(c=>c.id===actor.id?{...c,chaliceUsedRound:round,chaliceLastDrinkRound:round,chaliceDrained:drained}:c);
 if(d.mode==='drain')return applyCombatHealing(next,target.id,3*actor.level).state;
 const amount=Math.max(3,actor.level);
 return next.map(c=>c.id===target.id&&amount>=c.tempHp?{...grantCombatTemporaryHp(c,amount,DRINK_CHALICE+':'+actor.id,true),chaliceTempHp:{sourceId:actor.id,turnEndsRemaining:2}}:c);
}
export function createChaliceHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const driver=createManipulateReactionDriver(geometry,mutate);
 const issue=(state:readonly Combatant[],i:EffectInvocation)=>chaliceIssue(state,i,geometry);
 const settle=(state:readonly Combatant[],i:EffectInvocation,random:RandomSource,resolution:EventResolution,trigger?:RuleEvent):EventResolution=>{
  const changes=[...resolution.changes??[]],events=[...(trigger?[trigger]:[]),...resolution.events??[]],trace=[...resolution.trace??[]];
  if(resolution.status==='pending')return {...resolution,changes,events,trace,continuation:json({kind:'chalice-window-v1',occurrenceId:i.occurrenceId,inner:resolution.continuation})};
  const working=applyChanges([...state],changes,mutate,new Set()),ctx=i.action.context,instance=ctx.instance!;
  const actor=working.find(c=>c.id===ctx.actorId)!,target=working.find(c=>c.id===ctx.targetIds[0])!,round=geometry!.strike!.round;
  const change=(mode:Json):StateChange=>({id:i.occurrenceId,type:'thaumaturge.chalice',entityId:actor.id,source:chaliceSource,data:{round,mode,targetId:target.id}});
  if(resolution.status==='disrupted'||issue(working,i)){changes.push(change('disrupted'));return {status:'disrupted',changes,events,trace};}
  const flat=actionDisruption(projectCombatConditions(actor),{id:DRINK_CHALICE,traits:chaliceTraits});
  if(flat){
   const result=resolveFlatCheck(flat.dc,dieRollerFromRandom(random));
   events.push({id:i.occurrenceId+':flat',type:'check.after',transactionId:instance.rootId,actorId:actor.id,actionId:DRINK_CHALICE,targetIds:[target.id],instance,data:{kind:'flat',natural:result.natural,dc:flat.dc,success:result.success}});
   if(!result.success){changes.push(change('disrupted'));return {status:'disrupted',changes,events,trace};}
  }
  changes.push(change(ctx.facts['chalice.mode']));
  return {status:'continue',changes,events,trace};
 };
 return {type:DRINK_CHALICE,validate(state,i){const reason=issue(state,i);return reason?[{code:'chalice-unavailable',ruleId:DRINK_CHALICE,message:reason,source:chaliceSource}]:[];},
  begin(state,i,random){
   const ctx=i.action.context,instance=ctx.instance;
   if(!instance||issue(state,i))throw Error('Drink from the Chalice unavailable');
   const trigger:RuleEvent={id:i.occurrenceId+':manipulate',type:'action.started',transactionId:instance.rootId,actorId:ctx.actorId,actionId:DRINK_CHALICE,targetIds:ctx.targetIds,instance,data:{window:'equipment-manipulate'}};
   return settle(state,i,random,driver.open(state,i.action,trigger,random).resolution as EventResolution,trigger);
  },
  resume(state,i,value,decision:ReactionDecision,random){
   const saved=value as unknown as {kind:string;occurrenceId:string;inner:Json};
   if(saved?.kind!=='chalice-window-v1'||saved.occurrenceId!==i.occurrenceId)throw Error('Invalid chalice continuation');
   return settle(state,i,random,driver.resume(state,i.action,saved.inner,decision,random).resolution as EventResolution);
  }};
}
