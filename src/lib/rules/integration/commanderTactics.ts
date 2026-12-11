import {GATHER_TO_ME,GATHER_STRIDE,PINCER_STEP,DEFENSIVE_RETREAT,projectGatherStride,projectPincerStep,projectDefensiveRetreat,PASSAGE_OF_LINES,projectAdjacentSwap} from './delegatedTacticMovement';
import {PINCER_ATTACK,ownsCommanderTacticGrant,settlePincerAttack,NAVAL_TRAINING,MOUNTAINEERING_TRAINING,trainingTactic,trainingTacticName,settleCommanderTraining} from './commanderTacticAuthority';
export {GATHER_TO_ME,gatherStrideOptions,pincerStepOptions,DEFENSIVE_RETREAT,defensiveRetreatOptions,PASSAGE_OF_LINES,projectAdjacentSwap} from './delegatedTacticMovement';
export {PINCER_ATTACK,NAVAL_TRAINING,MOUNTAINEERING_TRAINING} from './commanderTacticAuthority';
import {commanderBannerReady} from './commanderBanner';
import {planEquipmentAction,applyEquipmentChange,manipulateThreats} from './equipmentActionPlan';
import {actionDisruption} from '../effects/conditionChecks';
import {projectCombatConditions} from './combatConditionProjection';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionInstance,ActionRequest,EventResolution,StateChange,RuleIssue} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {ChildPreparation} from '../core/resolverContracts';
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

export const COORDINATING_MANEUVERS='actions:Kp325Qf0qpF6RCDE';
export const STRIKE_HARD='actions:73W3mBLXRPfeVl3G';
export const SHIELDS_UP='actions:LAo3ERyiaHx3E8qg';
export const RELOAD_TACTIC='actions:NjS64g60oV74XZjq';
const reload='basic:reload';
const raise='basic:raise-shield';
const tacticEffect='activity.delegated-tactic';
const source=(id:string,name:string)=>({id,name,kind:'class' as const});
const definitions=[
 {id:PASSAGE_OF_LINES,source:source(PASSAGE_OF_LINES,'Passage of Lines'),automation:'automated',traits:{action:['commander','tactic'].map(id=>({id}))},costs:[{id:PASSAGE_OF_LINES+':cost',resource:'actions',amount:1}],target:{min:1,max:20,kind:'creature'},effects:[{id:PASSAGE_OF_LINES+':swap',type:tacticEffect,data:{}}]},
 {id:COORDINATING_MANEUVERS,source:source(COORDINATING_MANEUVERS,'Coordinating Maneuvers'),automation:'automated',traits:{action:['brandish','commander','tactic'].map(id=>({id}))},costs:[{id:COORDINATING_MANEUVERS+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:COORDINATING_MANEUVERS+':delegate',type:tacticEffect,data:{child:PINCER_STEP}}]},
 ...[NAVAL_TRAINING,MOUNTAINEERING_TRAINING].map(id=>({id,source:source(id,trainingTacticName(id)),automation:'automated' as const,traits:{action:['commander','tactic'].map(id=>({id}))},costs:[{id:id+':cost',resource:'actions' as const,amount:1}],target:{min:1,max:20,kind:'creature' as const},effects:[{id:id+':grant',type:tacticEffect,data:{speed:20}}]})),
 {id:STRIKE_HARD,source:source(STRIKE_HARD,'Strike Hard!'),automation:'automated',traits:{action:['brandish','commander','tactic'].map(id=>({id}))},costs:[{id:STRIKE_HARD+':cost',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},effects:[{id:STRIKE_HARD+':delegate',type:tacticEffect,data:{child:STRIKE}}]},
 {id:SHIELDS_UP,source:source(SHIELDS_UP,'Shields Up!'),automation:'automated',traits:{action:['commander','tactic'].map(id=>({id}))},costs:[{id:SHIELDS_UP+':cost',resource:'actions',amount:1}],target:{min:1,max:20,kind:'creature'},effects:[{id:SHIELDS_UP+':delegate',type:tacticEffect,data:{child:raise}}]},
 {id:RELOAD_TACTIC,source:source(RELOAD_TACTIC,'Reload!'),automation:'automated',traits:{action:['commander','tactic'].map(id=>({id}))},costs:[{id:RELOAD_TACTIC+':cost',resource:'actions',amount:1}],target:{min:1,max:20,kind:'creature'},effects:[{id:RELOAD_TACTIC+':delegate',type:tacticEffect,data:{child:reload}}]},
 {id:GATHER_TO_ME,source:source(GATHER_TO_ME,'Gather to Me!'),automation:'automated',traits:{action:['commander','tactic'].map(id=>({id}))},costs:[{id:GATHER_TO_ME+':cost',resource:'actions',amount:1}],target:{min:1,max:20,kind:'creature'},effects:[{id:GATHER_TO_ME+':delegate',type:tacticEffect,data:{child:GATHER_STRIDE}}]},
 {id:PINCER_ATTACK,source:source(PINCER_ATTACK,'Pincer Attack'),automation:'automated',traits:{action:['commander','tactic'].map(id=>({id}))},costs:[{id:PINCER_ATTACK+':cost',resource:'actions',amount:1}],target:{min:1,max:20,kind:'creature'},effects:[{id:PINCER_ATTACK+':delegate',type:tacticEffect,data:{child:PINCER_STEP}}]},
 {id:DEFENSIVE_RETREAT,source:source(DEFENSIVE_RETREAT,'Defensive Retreat'),automation:'automated',traits:{action:['brandish','commander','tactic'].map(id=>({id}))},costs:[{id:DEFENSIVE_RETREAT+':cost',resource:'actions',amount:2}],target:{min:1,max:20,kind:'creature'},effects:[{id:DEFENSIVE_RETREAT+':delegate',type:tacticEffect,data:{child:PINCER_STEP}}]},
] satisfies ActionDefinition[];
export const commanderTacticDefinitions:readonly ActionDefinition[]=definitions;
export const commanderTacticIds=[STRIKE_HARD,SHIELDS_UP,RELOAD_TACTIC,GATHER_TO_ME,PINCER_ATTACK,DEFENSIVE_RETREAT,NAVAL_TRAINING,MOUNTAINEERING_TRAINING,COORDINATING_MANEUVERS,PASSAGE_OF_LINES];
const freeMovementTactic=(id:string)=>id===DEFENSIVE_RETREAT||id===COORDINATING_MANEUVERS;
const movementTactic=(id:string)=>id===COORDINATING_MANEUVERS||id===GATHER_TO_ME||id===PINCER_ATTACK||id===DEFENSIVE_RETREAT;
const movementChild=(id:string)=>id===GATHER_TO_ME?GATHER_STRIDE:PINCER_STEP;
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
export function commanderTacticBannerReady(a:Combatant,id:string){return commanderBannerReady(a,definitions.some(d=>d.id===id&&d.traits.action.some(t=>t.id==='brandish')));}
export function commanderSignalRecipients(state:readonly Combatant[],a:Combatant,g:StrikeGeometry){
 if(!commanderBannerReady(a))return [];
 const squad=new Set(a.daily?.commanderSquadmateIds??[]),lights=combatLightsForState(g.lightSources,state);
 return state.filter(b=>b.side==='pc'&&!b.masterCombatantId&&!b.defeated&&(b.id===a.id||!!b.sourceCharacterId&&squad.has(b.sourceCharacterId))&&
  creatureDistanceFt(a,b)<=30&&!checkCreatureLine(a,b,g.tileMap,30).blocked&&
  (a.id===b.id||getTargetVisibilityState(b,a,g.encounter,g.tileMap,lights,g.darknessZones).state!=='hidden'));
}
function childId(s:Selection,p:Choice){return s.actionId===STRIKE_HARD?STRIKE:s.actionId===RELOAD_TACTIC?reload:movementTactic(s.actionId)?movementChild(s.actionId):p.weaponId?WEAPON_PARRY:raise;}
function readyDefense(a:Combatant,p:Choice){
 if(p.weaponId)return !!wieldedParryWeapon(a,p.weaponId)&&!weaponParryIssue(a);
 return !!a.shield&&a.shieldHeld===true&&!isShieldBroken(a.shield)&&!a.conditions.some(c=>c.name==='Shield Raised');
}
export function commanderTacticIssue(state:readonly Combatant[],s:Selection,g:StrikeGeometry|undefined){
 const a=state.find(b=>b.id===s.commanderId);
 if(!g||!a||g.turnOwnerId!==a.id||!owns(a,s.actionId)||!commanderTacticBannerReady(a,s.actionId)||!s.bannerConfirmed||g.legacyDynamicStrike||g.reviewedAuras)return 'Requires the prepared tactic and confirmed visible banner on the Commander’s turn';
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
  if(!b||p.drilled&&(b.id===a.id||!drilledReady(a,g))||(freeMovementTactic(s.actionId)?p.drilled||combatActionRestrictions(b,{id,traits:childTraits(id)}).length:!combatReactionEligible(b,{id,traits:childTraits(id)},p.drilled===true))||b.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Squadmate or reaction unavailable';
  if(s.actionId===STRIKE_HARD){
   if(!s.targetId||!p.weaponId||strikePilotIssues(state,b.id,s.targetId,p.weaponId,g,'reaction',0,p.drilled===true).length)return 'Select a legal allied Strike';
  }else if(s.actionId===RELOAD_TACTIC){
   if(!p.weaponId||actionDisruption(projectCombatConditions(b),{id:'interact',traits:['manipulate']}))return 'Select a legal ordinary Reload';
   const geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
   if(manipulateThreats(state,b,geometry).length||planEquipmentAction(state,b.id,'basic:reload',{kind:'weapon',weaponId:p.weaponId},geometry).route!=='resolver')return 'Reload requires a held unloaded reload-1 weapon and safe Interact';
  }else if(movementTactic(s.actionId)){
   if(typeof p.x!=='number'||typeof p.y!=='number'||p.weaponId)return 'Choose an allied movement destination';
   const next=s.actionId===GATHER_TO_ME?projectGatherStride(projected,a.id,b.id,p.x,p.y,g):s.actionId===DEFENSIVE_RETREAT?projectDefensiveRetreat(projected,b.id,p.x,p.y,g):projectPincerStep(projected,b.id,p.x,p.y,g);if(!next)return 'Choose a legal safe destination for the tactic';
   projected=next;
  }else if(!readyDefense(b,p))return 'Select a ready shield or wielded Parry weapon';
 }
}
export function commanderTacticRequest(id:string,s:Selection):ActionRequest{
 return {id,actorId:s.commanderId,actionId:s.actionId,targetIds:s.actionId===STRIKE_HARD?[s.targetId!]:s.recipients.map(p=>p.recipientId),choices:{bannerConfirmed:s.bannerConfirmed,recipients:s.recipients.map(p=>({recipientId:p.recipientId,...(p.swapWithId===undefined?{}:{swapWithId:p.swapWithId}),...(p.weaponId?{weaponId:p.weaponId}:{}),...(p.drilled?{drilled:true}:{}),...(p.x===undefined?{}:{x:p.x}),...(p.y===undefined?{}:{y:p.y})}))}};
}
function select(i:EffectInvocation):Selection{
 const c=i.action.context,raw=c.facts['commander.recipients'];
 if(!Array.isArray(raw)||raw.some(p=>!p||typeof p!=='object'||Array.isArray(p)||typeof p.recipientId!=='string'||p.swapWithId!==undefined&&typeof p.swapWithId!=='string'||p.weaponId!==undefined&&typeof p.weaponId!=='string'||p.drilled!==undefined&&typeof p.drilled!=='boolean'||p.x!==undefined&&typeof p.x!=='number'||p.y!==undefined&&typeof p.y!=='number'))throw Error('Invalid delegated recipients');
 const recipients=raw.map(p=>p as Choice);
 if(c.actionId!==STRIKE_HARD&&(c.targetIds.length!==recipients.length||c.targetIds.some((id,j)=>id!==recipients[j].recipientId)))throw Error('Mismatched recipient selection');
 return {commanderId:c.actorId,actionId:c.actionId,bannerConfirmed:c.facts['commander.bannerConfirmed']===true,recipients,targetId:c.actionId===STRIKE_HARD?c.targetIds[0]:undefined};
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
 if(change.type!=='tactic.drilled-reaction'||change.source.id!==drilledSource||!g||!commander||!ally||typeof d.actionId!=='string'||typeof d.parentId!=='string'||typeof d.childId!=='string'||typeof d.tacticId!=='string'||!drilledReady(commander,g)||commander.id===ally.id||g.turnOwnerId!==commander.id||freeMovementTactic(d.tacticId)||!owns(commander,d.tacticId)||!commanderTacticBannerReady(commander,d.tacticId)||!commanderSignalRecipients(state,commander,g).some(a=>a.id===ally.id)||change.id!==d.childId+':drilled'||d.childId!==JSON.stringify([d.parentId,ally.id,d.actionId])||!(d.tacticId===STRIKE_HARD?d.actionId===STRIKE:d.tacticId===RELOAD_TACTIC?d.actionId===reload:movementTactic(d.tacticId)?d.actionId===movementChild(d.tacticId):d.actionId===raise||d.actionId===WEAPON_PARRY))throw Error('Invalid Drilled Reactions grant');
 const policy:RestrictedReactionPolicy={grantorId:commander.id,recipientId:ally.id,sourceId:drilledSource,occurrenceId:d.childId,actionIds:[d.actionId],encounterId:g.encounter.id,scope:{kind:'window',windowId:d.parentId}};
 const clock={encounterId:g.encounter.id,windowId:d.parentId};
 const action={id:d.actionId,traits:childTraits(d.actionId)};
 return state.map(a=>a.id===commander.id?spendRoundUse(a,drilledSource,{encounterId:g.encounter.id,round:g.round}):a.id===ally.id?spendRestrictedReaction(grantRestrictedReaction(a,policy,clock),action,policy,clock):a);
}
function drilledChange(instance:ActionInstance,s:Selection):StateChange{
 return {id:instance.id+':drilled',type:'tactic.drilled-reaction',entityId:instance.actorId,source:source(drilledSource,'Drilled Reactions'),data:{commanderId:s.commanderId,actionId:instance.actionId,parentId:instance.parentId!,childId:instance.id,tacticId:s.actionId}};
}
export function createCommanderTacticHandler(g:StrikeGeometry|undefined,lookup:Lookup):EffectHandler<Combatant[]>{
 const windows=g&&createStrikeWindows(g);
 const validate=(state:readonly Combatant[],i:EffectInvocation):RuleIssue[]=>{
  try{const issue=commanderTacticIssue(state,select(i),g);return issue?[{code:'tactic-unavailable',ruleId:i.action.definition.id,message:issue}]:[];}
  catch(e){return [{code:'invalid-tactic',ruleId:i.action.definition.id,message:String(e)}];}
 };
 return {type:tacticEffect,validate,begin(state,i,random){
  if(validate(state,i).length||!g||!windows||!i.action.context.instance)throw Error('Unavailable tactic');
  const s=select(i),parent=i.action.context.instance;
  if(s.actionId===STRIKE_HARD){
   const p=s.recipients[0],instance=delegatedInstance(state,s,p,parent,lookup,g);
   const debit=p.drilled?[drilledChange(instance,s)]:[];
   const working=debit.length?applyDrilledReaction(state,debit[0],g):[...state];
   const result=windows.begin(working,i.action,{instance,targetId:s.targetId!,weaponId:p.weaponId!},random,p.drilled===true);
   return {...result,changes:[...debit,...(result.changes??[])]};
  }
  if(s.actionId===PASSAGE_OF_LINES)return {status:'continue',changes:[{id:parent.id+':swap',type:'tactic.swap',entityId:s.commanderId,source:i.action.definition.source,data:{parentId:parent.id,recipients:s.recipients.map(p=>({recipientId:p.recipientId,swapWithId:p.swapWithId!}))}}],events:[],trace:[]};
  if(trainingTactic(s.actionId))return {status:'continue',changes:[{id:parent.id+':training',type:'tactic.training',entityId:s.commanderId,source:i.action.definition.source,data:{parentId:parent.id,recipients:s.recipients.map(p=>p.recipientId)}}],events:[],trace:[]};
  if(movementTactic(s.actionId)){
   for(const p of s.recipients)delegatedInstance(state,s,p,parent,lookup,g);
   return {status:'continue',changes:[{id:parent.id+':gather',type:'tactic.gather',entityId:s.commanderId,source:i.action.definition.source,data:{parentId:parent.id,recipients:s.recipients.map(p=>({recipientId:p.recipientId,x:p.x!,y:p.y!,...(p.drilled?{drilled:true}:{})}))}}],events:[],trace:[]};
  }
  const changes:StateChange[]=s.recipients.map(p=>{
   const instance=delegatedInstance(state,s,p,parent,lookup,g);
   return {id:instance.id+':defense',type:'tactic.delegated-defense',entityId:p.recipientId,source:i.action.definition.source,data:{parentId:parent.id,commanderId:s.commanderId,bannerConfirmed:true,...(p.weaponId?{weaponId:p.weaponId}:{}),...(p.drilled?{drilled:true}:{})}};
  });
  return {status:'continue',changes,events:[],trace:[]};
 },resume(state,i,continuation,decision,random){
  if(i.action.definition.id!==STRIKE_HARD||!windows)throw Error('Tactic has no Strike continuation');
  return windows.resume(state,i.action,continuation,decision,random);
 }};
}
export function applyDelegatedTacticDefense(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined,lookup:Lookup){
 const d=change.data,p={recipientId:change.entityId,...(typeof d.weaponId==='string'?{weaponId:d.weaponId}:{}),...(d.drilled===true?{drilled:true}:{})};
 if(change.type!=='tactic.delegated-defense'||![SHIELDS_UP,RELOAD_TACTIC].includes(change.source.id)||typeof d.parentId!=='string'||typeof d.commanderId!=='string'||d.bannerConfirmed!==true||!g||
  commanderTacticIssue(state,{commanderId:d.commanderId,actionId:change.source.id,bannerConfirmed:true,recipients:[p]},g))throw Error('Invalid delegated defense');
 const child=childId({commanderId:d.commanderId,actionId:change.source.id,bannerConfirmed:true,recipients:[p]},p),id=JSON.stringify([d.parentId,p.recipientId,child]);
 if(change.id!==id+':defense')throw Error('Invalid child identity');
 const working=p.drilled?applyDrilledReaction(state,drilledChange({id,rootId:d.parentId,parentId:d.parentId,actorId:p.recipientId,actionId:child,mode:'reaction'},{commanderId:d.commanderId,actionId:change.source.id,bannerConfirmed:true,recipients:[p]}),g):state;
 const paidState=working.map(a=>a.id===p.recipientId&&!p.drilled?spendCombatReaction(a,{id:child,traits:child===reload?['manipulate']:[]}):a);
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

/** Revalidate the complete consenting group against live state, then settle
 * each native placement in order. No recipient spends their normal actions. */
export function applyGatherTactic(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined){
 const d=change.data;
 if(!g||change.type!=='tactic.gather'||!movementTactic(change.source.id)||typeof d.parentId!=='string'||change.id!==d.parentId+':gather'||!Array.isArray(d.recipients)||d.recipients.some(p=>!p||typeof p!=='object'||Array.isArray(p)||typeof p.recipientId!=='string'||!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y)||p.drilled!==undefined&&p.drilled!==true))throw Error('Invalid delegated movement receipt');
 const selection:Selection={commanderId:change.entityId,actionId:change.source.id,bannerConfirmed:true,recipients:d.recipients as Choice[]};
 if(commanderTacticIssue(state,selection,g))throw Error('Unavailable movement tactic');
 let working=[...state];
 for(const p of selection.recipients){
  const child=movementChild(selection.actionId),id=JSON.stringify([d.parentId,p.recipientId,child]),instance:ActionInstance={id,rootId:d.parentId,parentId:d.parentId,actorId:p.recipientId,actionId:child,mode:freeMovementTactic(selection.actionId)?'subordinate':'reaction'};
  working=freeMovementTactic(selection.actionId)?working:p.drilled?applyDrilledReaction(working,drilledChange(instance,selection),g):working.map(a=>a.id===p.recipientId?spendCombatReaction(a,{id:child,traits:['move']}):a);
  const next=selection.actionId===GATHER_TO_ME?projectGatherStride(working,selection.commanderId,p.recipientId,p.x!,p.y!,g):selection.actionId===DEFENSIVE_RETREAT?projectDefensiveRetreat(working,p.recipientId,p.x!,p.y!,g):projectPincerStep(working,p.recipientId,p.x!,p.y!,g);
  if(!next)throw Error('Delegated route no longer legal');
  working=next;
 }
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
