import {answerEvents,gatherStrideOptions,playGrantedMove,recordedDice,replayedDice,strideAnswered,type AnsweredMove,GATHER_TO_ME,GATHER_STRIDE,PINCER_STEP,DEFENSIVE_RETREAT,projectGatherStride,projectPincerStep,projectDefensiveRetreat,PASSAGE_OF_LINES,projectAdjacentSwap,grantedMoveOptions,projectGrantedMove} from './delegatedTacticMovement';
import {TO_BATTLE,TO_BATTLE_STRIDE,TO_BATTLE_STRIKE} from './commanderTacticIds';
import {marshalAuraRadiusFt,ownsMarshalFollowup} from './marshalFollowups';
export {TO_BATTLE,TO_BATTLE_STRIDE,TO_BATTLE_STRIKE} from './commanderTacticIds';
import {PINCER_ATTACK,ownsCommanderTacticGrant,settlePincerAttack,NAVAL_TRAINING,MOUNTAINEERING_TRAINING,trainingTactic,trainingTacticName,settleCommanderTraining,isCommanderSquadmate,commanderCompanionReactionReady,commanderCompanionReactionKey} from './commanderTacticAuthority';
export {GATHER_TO_ME,gatherStrideOptions,pincerStepOptions,DEFENSIVE_RETREAT,defensiveRetreatOptions,PASSAGE_OF_LINES,projectAdjacentSwap} from './delegatedTacticMovement';
export {PINCER_ATTACK,NAVAL_TRAINING,MOUNTAINEERING_TRAINING} from './commanderTacticAuthority';
import {COMMANDERS_COMPANION_SOURCE} from '../../pf2eCompanions';
import {commanderBannerReady,commanderBannerBearer} from './commanderBanner';
import {plantedBannerCorner} from './classFeatsL4NonCoreMartial';
import {planEquipmentAction,applyEquipmentChange} from './equipmentActionPlan';
import {answerAtOnce} from './manipulateReactionDriver';
import {actionDisruption} from '../effects/conditionChecks';
import {projectCombatConditions} from './combatConditionProjection';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionInstance,ActionRequest,EventResolution,RandomSource,RuleEvent,StateChange,RuleIssue} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {ChildPreparation} from '../core/resolverContracts';
import type {DieRoller} from '../resolution/checks';
import {delegatedChildCost} from '../core/delegatedChild';
import {classLevelFeatureRequirements,characterSourceRevision} from '../../characterSourceFacts';
import {combatLightsForState} from './wispAbilities';
import {combatActionRestrictions} from './combatConditionProjection';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {applyConditionTransition,CONDITION_TRANSITION} from './conditionTransitions';
import {STRIKE,strikePilotIssues,type StrikeGeometry} from './atomicStrike';
import {createStrikeWindows} from './strikeWindows';
import {wieldedParryWeapon,weaponParryIssue,settleWeaponParry,WEAPON_PARRY} from '../traits/weaponParry';
import {isShieldBroken} from '../../combatEngine';
import {roundUseIssue,spendRoundUse} from './abilityResources';
import {grantRestrictedReaction,spendRestrictedReaction,type RestrictedReactionPolicy} from './combatReactionDebit';

import {COORDINATING_MANEUVERS,STRIKE_HARD,SHIELDS_UP,RELOAD_TACTIC,reload,raise,definitions,tacticEffect,source} from './commanderTacticDefinitions';
export {COORDINATING_MANEUVERS,STRIKE_HARD,SHIELDS_UP,RELOAD_TACTIC,commanderTacticDefinitions,commanderTacticIds} from './commanderTacticDefinitions';
const freeMovementTactic=(id:string)=>id===DEFENSIVE_RETREAT||id===COORDINATING_MANEUVERS;
const movementTactic=(id:string)=>id===COORDINATING_MANEUVERS||id===GATHER_TO_ME||id===PINCER_ATTACK||id===DEFENSIVE_RETREAT||id===TO_BATTLE_STRIDE;
/** A marshal's order: an ally in the aura acts, with no banner, squad or preparation. */
const marshalOrder=(id:string)=>id===TO_BATTLE_STRIDE||id===TO_BATTLE_STRIKE;
const strikeTactic=(id:string)=>id===STRIKE_HARD||id===TO_BATTLE_STRIKE;
const movementChild=(id:string)=>id===GATHER_TO_ME||id===TO_BATTLE_STRIDE?GATHER_STRIDE:PINCER_STEP;
const childTraits=(id:string)=>id===STRIKE?['attack']:id===reload?['manipulate']:id===GATHER_STRIDE||id===PINCER_STEP?['move']:[];
type Choice={recipientId:string;swapWithId?:string;weaponId?:string;drilled?:boolean;x?:number;y?:number};
const drilledSource='class-features:A5nOG2HuM8ZhMJ5p';
function drilledReady(a:Combatant,g:StrikeGeometry){
 const edge=classLevelFeatureRequirements('Commander',1)?.find(e=>e.sourceId===drilledSource);
 return !!edge&&a.feats?.filter(f=>f.id==='class-edge:'+edge.classId+':'+edge.edge&&f.publishedFeatSourceId===drilledSource&&f.level===1&&f.actions==='passive'&&f.category==='Feature'&&!f.isFreeArchetype&&!f.dailyChoice&&(!f.sourceLink||f.sourceLink.documentId===drilledSource&&f.sourceLink.revision===characterSourceRevision)).length===1&&!roundUseIssue(a,drilledSource,{encounterId:g.encounter.id,round:g.round});
}
type Selection={commanderId:string;actionId:string;bannerConfirmed:boolean;recipients:Choice[];targetId?:string};
type Lookup=(id:string)=>ActionDefinition|undefined;
function owns(a:Combatant,id:string){
 const def=definitions.find(d=>d.id===id);
 return !a.defeated&&!!def&&!!a.daily?.preparedTactics?.includes(def.source.name)&&ownsCommanderTacticGrant(a,id,def.costs[0].amount);
}
export function commanderPrepared(a:Combatant,id:string){return owns(a,id);}
export function commanderTacticBannerReady(a:Combatant,id:string,state:readonly Combatant[]=[a]){
 const brandish=definitions.some(d=>d.id===id&&d.traits.action.some(t=>t.id==='brandish'));
 return plantedBannerCorner(a)?!brandish&&!a.defeated:commanderBannerReady(a,brandish,state);
}
export function commanderSignalRecipients(state:readonly Combatant[],a:Combatant,g:StrikeGeometry){
 if(plantedBannerCorner(a))return state.filter(b=>!b.defeated&&isCommanderSquadmate(a,b)&&
  !b.conditions.some(c=>c.name==='Deafened'||c.name==='Unconscious')&&creatureDistanceFt(a,b)<=30&&!checkCreatureLine(a,b,g.tileMap,30).blocked);
 const banner=commanderBannerBearer(state,a);
 if(!banner)return [];
 const lights=combatLightsForState(g.lightSources,state);
 return state.filter(b=>!b.defeated&&isCommanderSquadmate(a,b)&&
  creatureDistanceFt(banner,b)<=30&&!checkCreatureLine(banner,b,g.tileMap,30).blocked&&
  (banner.id===b.id||getTargetVisibilityState(b,banner,g.encounter,g.tileMap,lights,g.darknessZones).state!=='hidden'));
}
function paidReactionSource(a:Combatant,b:Combatant,p:Choice,g:StrikeGeometry){return p.drilled?drilledSource:commanderCompanionReactionReady(a,b,g.turnOwnerId)?COMMANDERS_COMPANION_SOURCE:undefined;}
function childId(s:Selection,p:Choice){return strikeTactic(s.actionId)?STRIKE:s.actionId===RELOAD_TACTIC?reload:movementTactic(s.actionId)?movementChild(s.actionId):p.weaponId?WEAPON_PARRY:raise;}
function readyDefense(a:Combatant,p:Choice){
 if(p.weaponId)return !!wieldedParryWeapon(a,p.weaponId)&&!weaponParryIssue(a);
 return !!a.shield&&a.shieldHeld===true&&!isShieldBroken(a.shield)&&!a.conditions.some(c=>c.name==='Shield Raised');
}
export function marshalOrderRecipients(state:readonly Combatant[],a:Combatant,g:StrikeGeometry){
 return !ownsMarshalFollowup(a,TO_BATTLE,'To Battle!')||a.level<8?[]:state.filter(b=>b.id!==a.id&&(b.side==='enemy')===(a.side==='enemy')&&!b.defeated&&!b.conditions.some(c=>['Deafened','Unconscious','Confused','Fleeing','Controlled'].includes(c.name))&&
  creatureDistanceFt(a,b)<=marshalAuraRadiusFt(a)&&!checkCreatureLine(a,b,g.tileMap,marshalAuraRadiusFt(a)).blocked);
}
function marshalOrderIssue(state:readonly Combatant[],s:Selection,g:StrikeGeometry|undefined):string|undefined{
 const a=state.find(b=>b.id===s.commanderId),p=s.recipients[0];
 if(!g||!a||a.defeated||g.turnOwnerId!==a.id||g.reviewedAuras)return 'To Battle! is used on the marshal’s own turn';
 if(combatActionRestrictions(a,{id:s.actionId,traits:['archetype','auditory','flourish']}).length||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))||actionDisruption(projectCombatConditions(a),{id:s.actionId,traits:['auditory']}))return 'The marshal cannot call out';
 if(s.recipients.length!==1||p.drilled||p.swapWithId!==undefined)return 'Choose one ally';
 const b=marshalOrderRecipients(state,a,g).find(c=>c.id===p.recipientId),child=childId(s,p);
 if(!b||!combatReactionEligible(b,{id:child,traits:childTraits(child)}))return 'Choose an ally in the marshal’s aura who has a reaction';
 if(s.actionId===TO_BATTLE_STRIKE)return !s.targetId||!p.weaponId||p.x!==undefined||strikePilotIssues(state,b.id,s.targetId,p.weaponId,g,'reaction',0,false).length?'Select a legal allied Strike':undefined;
 return s.targetId!==undefined||p.weaponId||!grantedMoveOptions(state,b.id,g).some(r=>r.x===p.x&&r.y===p.y)?'Choose where the ally Strides':undefined;
}
/** Where an ally could Stride for To Battle!. */
export const orderedStrideOptions=grantedMoveOptions;
export function commanderTacticIssue(state:readonly Combatant[],s:Selection,g:StrikeGeometry|undefined){
 if(marshalOrder(s.actionId))return marshalOrderIssue(state,s,g);
 const a=state.find(b=>b.id===s.commanderId);
 if(!g||!a||g.turnOwnerId!==a.id||!owns(a,s.actionId)||!commanderTacticBannerReady(a,s.actionId,state)||!s.bannerConfirmed||g.reviewedAuras)return 'Requires the prepared tactic and confirmed legal banner or planted auditory signal on the Commander’s turn';
 const traits=definitions.find(d=>d.id===s.actionId)!.traits.action.map(t=>t.id);
 if(combatActionRestrictions(a,{id:s.actionId,traits}).length||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Commander cannot signal';
 if(!s.recipients.length||new Set(s.recipients.map(p=>p.recipientId)).size!==s.recipients.length||(s.actionId===STRIKE_HARD||s.actionId===COORDINATING_MANEUVERS)&&s.recipients.length!==1||s.recipients.filter(p=>p.drilled).length>1)return 'Select eligible consenting squadmates';
 if(s.actionId===GATHER_TO_ME&&s.recipients.some((p,i)=>p.recipientId===a.id&&i!==s.recipients.length-1))return 'Resolve the Commander’s own movement last';
 const allowed=commanderSignalRecipients(state,a,g);
 if(s.actionId!==PASSAGE_OF_LINES&&s.recipients.some(p=>p.swapWithId!==undefined))return 'Unexpected swap partner';
 if(s.actionId===PASSAGE_OF_LINES){
  const participants=s.recipients.flatMap(p=>[p.recipientId,p.swapWithId]);
  if(new Set(participants).size!==participants.length||s.recipients.some(p=>p.drilled||p.weaponId!==undefined||p.x!==undefined||p.y!==undefined||typeof p.swapWithId!=='string'||!allowed.some(b=>b.id===p.recipientId)||!projectAdjacentSwap(state,p.recipientId,p.swapWithId,g)))return 'Choose disjoint consenting adjacent allies on safe level ground';
  return;
 }
 if(trainingTactic(s.actionId)){
  if(!s.recipients.some(p=>p.recipientId===a.id)||s.recipients.some(p=>p.drilled||p.weaponId!==undefined||p.x!==undefined||p.y!==undefined||!allowed.some(b=>b.id===p.recipientId)))return 'Training requires the Commander and eligible consenting squadmates';
  return;
 }
 let projected=[...state];
 for(const p of s.recipients){
  const b=allowed.find(row=>row.id===p.recipientId),id=childId(s,p);
  if(!b||p.drilled&&(b.id===a.id||!drilledReady(a,g))||(freeMovementTactic(s.actionId)?p.drilled||combatActionRestrictions(b,{id,traits:childTraits(id)}).length:!combatReactionEligible(b,{id,traits:childTraits(id)},!!paidReactionSource(a,b,p,g)))||b.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Squadmate or reaction unavailable';
  if(s.actionId===STRIKE_HARD){
   if(!s.targetId||!p.weaponId||strikePilotIssues(state,b.id,s.targetId,p.weaponId,g,'reaction',0,!!paidReactionSource(a,b,p,g)).length)return 'Select a legal allied Strike';
  }else if(s.actionId===RELOAD_TACTIC){
   if(!p.weaponId||actionDisruption(projectCombatConditions(b),{id:'interact',traits:['manipulate']}))return 'Select a legal ordinary Reload';
   const geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
   if(planEquipmentAction(state,b.id,'basic:reload',{kind:'weapon',weaponId:p.weaponId},geometry).route!=='resolver')return 'Reload requires a held unloaded reload-1 weapon';
  }else if(movementTactic(s.actionId)){
   if(typeof p.x!=='number'||typeof p.y!=='number'||p.weaponId)return 'Choose an allied movement destination';
   const next=s.actionId===GATHER_TO_ME?projectGatherStride(projected,a.id,b.id,p.x,p.y,g):s.actionId===DEFENSIVE_RETREAT?projectDefensiveRetreat(projected,b.id,p.x,p.y,g):projectPincerStep(projected,b.id,p.x,p.y,g);if(!next)return 'Choose a legal safe destination for the tactic';
   projected=next;
  }else if(!readyDefense(b,p))return 'Select a ready shield or wielded Parry weapon';
 }
}
export function commanderTacticRequest(id:string,s:Selection):ActionRequest{
 return {id,actorId:s.commanderId,actionId:s.actionId,targetIds:strikeTactic(s.actionId)?[s.targetId!]:s.recipients.map(p=>p.recipientId),choices:{bannerConfirmed:s.bannerConfirmed,recipients:s.recipients.map(p=>({recipientId:p.recipientId,...(p.swapWithId===undefined?{}:{swapWithId:p.swapWithId}),...(p.weaponId?{weaponId:p.weaponId}:{}),...(p.drilled?{drilled:true}:{}),...(p.x===undefined?{}:{x:p.x}),...(p.y===undefined?{}:{y:p.y})}))}};
}
function select(i:EffectInvocation):Selection{
 const c=i.action.context,raw=c.facts['commander.recipients'];
 if(!Array.isArray(raw)||raw.some(p=>!p||typeof p!=='object'||Array.isArray(p)||typeof p.recipientId!=='string'||p.swapWithId!==undefined&&typeof p.swapWithId!=='string'||p.weaponId!==undefined&&typeof p.weaponId!=='string'||p.drilled!==undefined&&typeof p.drilled!=='boolean'||p.x!==undefined&&typeof p.x!=='number'||p.y!==undefined&&typeof p.y!=='number'))throw Error('Invalid delegated recipients');
 const recipients=raw.map(p=>p as Choice);
 if(!strikeTactic(c.actionId)&&(c.targetIds.length!==recipients.length||c.targetIds.some((id,j)=>id!==recipients[j].recipientId)))throw Error('Mismatched recipient selection');
 return {commanderId:c.actorId,actionId:c.actionId,bannerConfirmed:c.facts['commander.bannerConfirmed']===true,recipients,targetId:strikeTactic(c.actionId)?c.targetIds[0]:undefined};
}
function delegatedInstance(state:readonly Combatant[],s:Selection,p:Choice,parent:ActionInstance,lookup:Lookup,g:StrikeGeometry):ActionInstance{
 const id=childId(s,p),def=lookup(id),actorId=p.recipientId;
 if(!def)throw Error('Missing delegated child');
 const request:ActionRequest={id:JSON.stringify([parent.id,actorId,id]),actorId,actionId:id,targetIds:s.targetId?[s.targetId]:[],choices:movementTactic(s.actionId)?{x:p.x!,y:p.y!}:p.weaponId?{weaponId:p.weaponId}:{}};
 const free=freeMovementTactic(s.actionId);
 const invocation:ChildPreparation={parent,mode:free?'subordinate':'reaction',request,coveredActionCostIds:def.costs.filter(c=>c.resource==='actions').map(c=>c.id),delegation:{grantId:JSON.stringify([parent.id,actorId,'consent']),recipientId:actorId,payment:free?'free':'reaction'}};
 // The commander is also their own squadmate; their self reaction has no
 // cross-actor grant. It still uses the same paid reaction and native effect.
 if(actorId!==parent.actorId){
  const costs=delegatedChildCost(state,invocation,def,{authorizeDelegatedChild:()=>commanderTacticIssue(state,s,g)?[{code:'invalid-tactic-grant',ruleId:s.actionId,message:'Unavailable tactic grant'}]:[]});
  if(costs.issue||(free?costs.costs?.length!==0:costs.costs?.length!==1||costs.costs[0].resource!=='reaction'))throw Error(costs.issue??'Invalid delegated action cost');
 }
 return {id:request.id,rootId:parent.rootId,parentId:parent.id,actorId,actionId:id,mode:free?'subordinate':'reaction'};
}
/** A single root pays the tactic. Native Strike windows retain all combat
 * reactions and rolls; shield/parry children reuse their existing effect. */
/** An immediate source-owned grant and debit share the child window; the
 * ordinary reaction remains intact, and the once-per-round source is spent. */
export function applyDrilledReaction(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined){
 const d=change.data,commander=state.find(a=>a.id===d.commanderId),ally=state.find(a=>a.id===change.entityId);
 const companion=change.type==='tactic.restricted-reaction'&&change.source.id===COMMANDERS_COMPANION_SOURCE;
 if(!companion&&(change.type!=='tactic.drilled-reaction'||change.source.id!==drilledSource)||!g||!commander||!ally||typeof d.actionId!=='string'||typeof d.parentId!=='string'||typeof d.childId!=='string'||typeof d.tacticId!=='string'||!(companion?commanderCompanionReactionReady(commander,ally,g.turnOwnerId):drilledReady(commander,g))||commander.id===ally.id||g.turnOwnerId!==commander.id||freeMovementTactic(d.tacticId)||!owns(commander,d.tacticId)||!commanderTacticBannerReady(commander,d.tacticId,state)||!commanderSignalRecipients(state,commander,g).some(a=>a.id===ally.id)||change.id!==d.childId+(companion?':restricted':':drilled')||d.childId!==JSON.stringify([d.parentId,ally.id,d.actionId])||!(d.tacticId===STRIKE_HARD?d.actionId===STRIKE:d.tacticId===RELOAD_TACTIC?d.actionId===reload:movementTactic(d.tacticId)?d.actionId===movementChild(d.tacticId):d.actionId===raise||d.actionId===WEAPON_PARRY))throw Error('Invalid Drilled Reactions grant');
 const policy:RestrictedReactionPolicy={grantorId:commander.id,recipientId:ally.id,sourceId:change.source.id,occurrenceId:d.childId,actionIds:[d.actionId],encounterId:g.encounter.id,scope:{kind:'window',windowId:d.parentId}};
 const clock={encounterId:g.encounter.id,windowId:d.parentId};
 const action={id:d.actionId,traits:childTraits(d.actionId)};
 return state.map(a=>a.id===commander.id?(companion?{...a,turnSourceUses:a.turnSourceUses?.filter(k=>k!==commanderCompanionReactionKey(ally))}:spendRoundUse(a,drilledSource,{encounterId:g.encounter.id,round:g.round})):a.id===ally.id?spendRestrictedReaction(grantRestrictedReaction(a,policy,clock),action,policy,clock):a);
}
function drilledChange(instance:ActionInstance,s:Selection,sourceId=drilledSource):StateChange{
 const companion=sourceId===COMMANDERS_COMPANION_SOURCE;
 return {id:instance.id+(companion?':restricted':':drilled'),type:companion?'tactic.restricted-reaction':'tactic.drilled-reaction',entityId:instance.actorId,source:companion?{id:sourceId,kind:'feat',name:"Commander's Companion"}:source(sourceId,'Drilled Reactions'),data:{commanderId:s.commanderId,actionId:instance.actionId,parentId:instance.parentId!,childId:instance.id,tacticId:s.actionId}};
}
export function createCommanderTacticHandler(g:StrikeGeometry|undefined,lookup:Lookup):EffectHandler<Combatant[]>{
 const windows=g&&createStrikeWindows(g);
 const validate=(state:readonly Combatant[],i:EffectInvocation):RuleIssue[]=>{
  try{const issue=commanderTacticIssue(state,select(i),g);return issue?[{code:'tactic-unavailable',ruleId:i.action.definition.id,message:issue}]:[];}
  catch(e){return [{code:'invalid-tactic',ruleId:i.action.definition.id,message:String(e)}];}
 };
 /** Foes answer each recipient before any of them does as told. One who is stopped has still spent the reaction. */
 const answers=(state:readonly Combatant[],s:Selection,parent:ActionInstance,geometry:StrikeGeometry,random:RandomSource)=>{
  const changes:StateChange[]=[],events:RuleEvent[]=[],stopped=new Set<string>();
  let working=[...state];
  for(const p of s.recipients){
   const instance=delegatedInstance(state,s,p,parent,lookup,geometry);
   const met=answerAtOnce(working,p.recipientId,'manipulate',instance,geometry,random);
   working=met.state;events.push(...met.events);
   if(met.stopped)stopped.add(p.recipientId);
   if(!met.stopped){changes.push(...met.changes);continue;}
   // Spent first: whoever is brought down has nothing left to spend.
   const sourceId=paidReactionSource(state.find(a=>a.id===s.commanderId)!,state.find(a=>a.id===p.recipientId)!,p,geometry);
   changes.push(sourceId?drilledChange(instance,s,sourceId):{id:instance.id+':spend',type:'strike.reaction',entityId:p.recipientId,source:source(s.actionId,'Tactic'),data:{}},...met.changes);
  }
  return {changes,events,stopped};
 };
 return {type:tacticEffect,validate,begin(state,i,random){
  if(validate(state,i).length||!g||!windows||!i.action.context.instance)throw Error('Unavailable tactic');
  const s=select(i),parent=i.action.context.instance;
  if(strikeTactic(s.actionId)){
   const p=s.recipients[0],instance=delegatedInstance(state,s,p,parent,lookup,g);
   const sourceId=paidReactionSource(state.find(a=>a.id===s.commanderId)!,state.find(a=>a.id===p.recipientId)!,p,g);
   const debit=sourceId?[drilledChange(instance,s,sourceId)]:[];
   const working=debit.length?applyDrilledReaction(state,debit[0],g):[...state];
   const result=windows.begin(working,i.action,{instance,targetId:s.targetId!,weaponId:p.weaponId!},random,!!sourceId);
   return {...result,changes:[...(marshalOrder(s.actionId)?[{id:parent.id+':flourish',type:TACTIC_FLOURISH,entityId:s.commanderId,source:i.action.definition.source,data:{}}]:[]),...debit,...(result.changes??[])]};
  }
  if(s.actionId===PASSAGE_OF_LINES)return {status:'continue',changes:[{id:parent.id+':swap',type:'tactic.swap',entityId:s.commanderId,source:i.action.definition.source,data:{parentId:parent.id,recipients:s.recipients.map(p=>({recipientId:p.recipientId,swapWithId:p.swapWithId!}))}}],events:[],trace:[]};
  if(trainingTactic(s.actionId))return {status:'continue',changes:[{id:parent.id+':training',type:'tactic.training',entityId:s.commanderId,source:i.action.definition.source,data:{parentId:parent.id,recipients:s.recipients.map(p=>p.recipientId)}}],events:[],trace:[]};
  if(movementTactic(s.actionId)){
   const live=recordedDice(random),told:{detail:string;targetId:string}[]=[];
   const change:StateChange={id:parent.id+':gather',type:'tactic.gather',entityId:s.commanderId,source:i.action.definition.source,data:{parentId:parent.id,recipients:s.recipients.map(p=>({recipientId:p.recipientId,x:p.x!,y:p.y!,...(p.drilled?{drilled:true}:{})}))}};
   applyGatherTactic(state,change,g,{roll:live.roll,tell:rows=>told.push(...rows)});
   return {status:'continue',changes:[live.dice.length?{...change,data:{...change.data,dice:live.dice}}:change],events:answerEvents(parent.id,parent.rootId,s.actionId,told),trace:[]};
  }
  const met=s.actionId===RELOAD_TACTIC?answers(state,s,parent,g,random):undefined;
  const changes:StateChange[]=s.recipients.filter(p=>!met?.stopped.has(p.recipientId)).map(p=>{
   const instance=delegatedInstance(state,s,p,parent,lookup,g);
   return {id:instance.id+':defense',type:'tactic.delegated-defense',entityId:p.recipientId,source:i.action.definition.source,data:{parentId:parent.id,commanderId:s.commanderId,bannerConfirmed:true,...(p.weaponId?{weaponId:p.weaponId}:{}),...(p.drilled?{drilled:true}:{})}};
  });
  return {status:'continue',changes:[...(met?.changes??[]),...changes],events:met?.events??[],trace:[]};
 },resume(state,i,continuation,decision,random){
  if(!strikeTactic(i.action.definition.id)||!windows)throw Error('Tactic has no Strike continuation');
  return windows.resume(state,i.action,continuation,decision,random);
 }};
}
export function applyDelegatedTacticDefense(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined,lookup:Lookup){
 const d=change.data,p={recipientId:change.entityId,...(typeof d.weaponId==='string'?{weaponId:d.weaponId}:{}),...(d.drilled===true?{drilled:true}:{})};
 if(change.type!=='tactic.delegated-defense'||![SHIELDS_UP,RELOAD_TACTIC].includes(change.source.id)||typeof d.parentId!=='string'||typeof d.commanderId!=='string'||d.bannerConfirmed!==true||!g||
  commanderTacticIssue(state,{commanderId:d.commanderId,actionId:change.source.id,bannerConfirmed:true,recipients:[p]},g))throw Error('Invalid delegated defense');
 const child=childId({commanderId:d.commanderId,actionId:change.source.id,bannerConfirmed:true,recipients:[p]},p),id=JSON.stringify([d.parentId,p.recipientId,child]);
 if(change.id!==id+':defense')throw Error('Invalid child identity');
 const sourceId=paidReactionSource(state.find(a=>a.id===d.commanderId)!,state.find(a=>a.id===p.recipientId)!,p,g);
 const working=sourceId?applyDrilledReaction(state,drilledChange({id,rootId:d.parentId,parentId:d.parentId,actorId:p.recipientId,actionId:child,mode:'reaction'},{commanderId:d.commanderId,actionId:change.source.id,bannerConfirmed:true,recipients:[p]},sourceId),g):state;
 const paidState=working.map(a=>a.id===p.recipientId&&!sourceId?spendCombatReaction(a,{id:child,traits:child===reload?['manipulate']:[]}):a);
 if(child===reload){
  const actor=paidState.find(a=>a.id===p.recipientId),weapon=actor?.weapons.find(w=>w.id===p.weaponId),def=lookup(reload);
  if(!weapon||!def)throw Error('Missing delegated Reload');
  return applyEquipmentChange(paidState,{id:id+':reload',type:'equipment.change',entityId:p.recipientId,source:def.source,data:{actionId:reload,kind:'weapon',weaponId:weapon.id,name:weapon.name}});
 }
 return paidState.map(a=>{
  if(a.id!==p.recipientId)return a;
  const paid=a;
  if(p.weaponId)return settleWeaponParry(paid,p.weaponId,{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId},'reaction');
  const def=lookup(raise),effect=def?.effects[0];
  if(!def||!effect)throw Error('Missing native Raise a Shield');
  return applyConditionTransition(paid,{id:JSON.stringify([id,effect.id]),type:CONDITION_TRANSITION,entityId:a.id,source:def.source,data:{actionId:raise,effectId:effect.id,instanceId:id}},lookup,()=>undefined);
 });
}

/** To Battle! has two versions of one feat, so its movement receipt is known by the feat itself. */
const orderId=(change:StateChange)=>change.source.id===TO_BATTLE?TO_BATTLE_STRIDE:change.source.id;
export const TACTIC_FLOURISH='tactic.flourish';
export function applyTacticFlourish(state:readonly Combatant[],change:StateChange):Combatant[]{
 if(change.type!==TACTIC_FLOURISH||change.source.id!==TO_BATTLE)throw Error('Invalid tactic flourish');
 return state.map(c=>c.id===change.entityId?{...c,flourishUsed:true}:c);
}
/** Revalidate the complete consenting group against live state, then settle
 * each native placement in order. No recipient spends their normal actions. */
export function applyGatherTactic(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined,live?:{roll:DieRoller;tell(told:AnsweredMove['told']):void}){
 const d=change.data,tape=live?undefined:replayedDice(d.dice),roll=live?.roll??tape!.roll;
 if(!g||change.type!=='tactic.gather'||!movementTactic(orderId(change))||typeof d.parentId!=='string'||change.id!==d.parentId+':gather'||!Array.isArray(d.recipients)||d.recipients.some(p=>!p||typeof p!=='object'||Array.isArray(p)||typeof p.recipientId!=='string'||!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y)||p.drilled!==undefined&&p.drilled!==true))throw Error('Invalid delegated movement receipt');
 const selection:Selection={commanderId:change.entityId,actionId:orderId(change),bannerConfirmed:true,recipients:d.recipients as Choice[]};
 if(commanderTacticIssue(state,selection,g))throw Error('Unavailable movement tactic');
 if(selection.actionId===TO_BATTLE_STRIDE){
  const [p]=selection.recipients,moved=playGrantedMove(state,p.recipientId,p.x!,p.y!,g,'stride',roll,String(d.parentId));
  if(!moved)throw Error('Ordered Stride no longer legal');
  live?.tell(moved.told);tape?.done();
  return moved.state.map(c=>c.id===change.entityId?{...c,flourishUsed:true}:c);
 }
 let working=[...state];
 for(const p of selection.recipients){
  const child=movementChild(selection.actionId),id=JSON.stringify([d.parentId,p.recipientId,child]),instance:ActionInstance={id,rootId:d.parentId,parentId:d.parentId,actorId:p.recipientId,actionId:child,mode:freeMovementTactic(selection.actionId)?'subordinate':'reaction'};
  const sourceId=paidReactionSource(working.find(a=>a.id===selection.commanderId)!,working.find(a=>a.id===p.recipientId)!,p,g);
  working=freeMovementTactic(selection.actionId)?working:sourceId?applyDrilledReaction(working,drilledChange(instance,selection,sourceId),g):working.map(a=>a.id===p.recipientId?spendCombatReaction(a,{id:child,traits:['move']}):a);
  if(selection.actionId===GATHER_TO_ME){
   // Whoever was stopped on the way may stand where the next one meant to go.
   const route=gatherStrideOptions(working,selection.commanderId,p.recipientId,g).find(o=>o.x===p.x&&o.y===p.y);
   if(route){const moved=strideAnswered(working,p.recipientId,route,g,roll,id);working=moved.state;live?.tell(moved.told);}
   continue;
  }
  const next=selection.actionId===DEFENSIVE_RETREAT?projectDefensiveRetreat(working,p.recipientId,p.x!,p.y!,g):projectPincerStep(working,p.recipientId,p.x!,p.y!,g);
  if(!next)throw Error('Delegated route no longer legal');
  working=next;
 }
 tape?.done();
 return selection.actionId===PINCER_ATTACK?settlePincerAttack(working,selection.commanderId,selection.recipients.map(p=>p.recipientId)):working;
}

export function applyCommanderTraining(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined){
 const d=change.data;
 if(!g||change.type!=='tactic.training'||!trainingTactic(change.source.id)||typeof d.parentId!=='string'||change.id!==d.parentId+':training'||!Array.isArray(d.recipients)||d.recipients.some(id=>typeof id!=='string'))throw Error('Invalid training receipt');
 const ids=d.recipients as string[];
 if(commanderTacticIssue(state,{commanderId:change.entityId,actionId:change.source.id,bannerConfirmed:true,recipients:ids.map(recipientId=>({recipientId}))},g))throw Error('Training tactic unavailable');
 return settleCommanderTraining(state,change.entityId,change.source.id,ids);
}


export function applyPassageOfLines(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined){
 const d=change.data;
 if(!g||change.type!=='tactic.swap'||change.source.id!==PASSAGE_OF_LINES||typeof d.parentId!=='string'||change.id!==d.parentId+':swap'||!Array.isArray(d.recipients)||d.recipients.some(p=>!p||typeof p!=='object'||Array.isArray(p)||typeof p.recipientId!=='string'||typeof p.swapWithId!=='string'))throw Error('Invalid Passage of Lines receipt');
 const recipients=d.recipients as Choice[];
 if(commanderTacticIssue(state,{commanderId:change.entityId,actionId:PASSAGE_OF_LINES,bannerConfirmed:true,recipients},g))throw Error('Passage of Lines unavailable');
 let working=[...state];
 for(const p of recipients){
  const next=projectAdjacentSwap(working,p.recipientId,p.swapWithId!,g);
  if(!next)throw Error('Swap no longer legal');
  working=next;
 }
 return working;
}
