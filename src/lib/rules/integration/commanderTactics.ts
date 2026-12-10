import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionInstance,ActionRequest,EventResolution,StateChange,RuleIssue} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {ChildPreparation} from '../core/resolverContracts';
import {delegatedChildCost} from '../core/delegatedChild';
import {classLevelFeatureRequirements,characterSourceRevision} from '../../characterSourceFacts';
import {combatActionRestrictions} from './combatConditionProjection';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {applyConditionTransition,CONDITION_TRANSITION} from './conditionTransitions';
import {STRIKE,strikePilotIssues,type StrikeGeometry} from './atomicStrike';
import {createStrikeWindows} from './strikeWindows';
import {wieldedParryWeapon,weaponParryIssue,settleWeaponParry,WEAPON_PARRY} from '../traits/weaponParry';
import {isShieldBroken} from '../../playerRules';

export const STRIKE_HARD='actions:73W3mBLXRPfeVl3G';
export const SHIELDS_UP='actions:LAo3ERyiaHx3E8qg';
const raise='basic:raise-shield';
const tacticEffect='activity.delegated-tactic';
const source=(id:string,name:string)=>({id,name,kind:'class' as const});
const definitions=[
 {id:STRIKE_HARD,source:source(STRIKE_HARD,'Strike Hard!'),automation:'automated',traits:{action:['brandish','commander','tactic'].map(id=>({id}))},costs:[{id:STRIKE_HARD+':cost',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},effects:[{id:STRIKE_HARD+':delegate',type:tacticEffect,data:{child:STRIKE}}]},
 {id:SHIELDS_UP,source:source(SHIELDS_UP,'Shields Up!'),automation:'automated',traits:{action:['commander','tactic'].map(id=>({id}))},costs:[{id:SHIELDS_UP+':cost',resource:'actions',amount:1}],target:{min:1,max:20,kind:'creature'},effects:[{id:SHIELDS_UP+':delegate',type:tacticEffect,data:{child:raise}}]},
] satisfies ActionDefinition[];
export const commanderTacticDefinitions:readonly ActionDefinition[]=definitions;
export const commanderTacticIds=[STRIKE_HARD,SHIELDS_UP];
type Choice={recipientId:string;weaponId?:string};
type Selection={commanderId:string;actionId:string;bannerConfirmed:boolean;recipients:Choice[];targetId?:string};
type Lookup=(id:string)=>ActionDefinition|undefined;
function owns(a:Combatant,id:string){
 if(a.side!=='pc'||a.className!=='Commander'||a.defeated||characterSourceRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7')return false;
 const def=definitions.find(d=>d.id===id);
 if(!def||!a.daily?.preparedTactics?.includes(def.source.name))return false;
 return [1,7].some(level=>{
  if(a.level<level)return false;
  const edge=classLevelFeatureRequirements('Commander',level)?.find(g=>g.sourceId===(level===1?'class-features:2IysodKQuf62jmd7':'class-features:ZvsiPWL9mVZk5Tz1'));
  if(!edge)return false;
  const key='class-edge:'+edge.classId+':'+edge.edge;
  return a.feats?.some(f=>f.id===key&&f.publishedFeatSourceId===edge.sourceId)&&a.feats.some(f=>f.id===key+':grant:'+id&&f.publishedFeatSourceId===id&&f.actions===def.costs[0].amount);
 });
}
export function commanderPrepared(a:Combatant,id:string){return owns(a,id);}
export function commanderSignalRecipients(state:readonly Combatant[],a:Combatant,g:StrikeGeometry){
 const squad=new Set(a.daily?.commanderSquadmateIds??[]);
 return state.filter(b=>b.side==='pc'&&!b.masterCombatantId&&!b.defeated&&(b.id===a.id||!!b.sourceCharacterId&&squad.has(b.sourceCharacterId))&&
  creatureDistanceFt(a,b)<=30&&!checkCreatureLine(a,b,g.tileMap,30).blocked&&
  (a.id===b.id||getTargetVisibilityState(b,a,g.encounter,g.tileMap,g.lightSources,g.darknessZones).state!=='hidden'));
}
function childId(s:Selection,p:Choice){return s.actionId===STRIKE_HARD?STRIKE:p.weaponId?WEAPON_PARRY:raise;}
function readyDefense(a:Combatant,p:Choice){
 if(p.weaponId)return !!wieldedParryWeapon(a,p.weaponId)&&!weaponParryIssue(a);
 return !!a.shield&&a.shieldHeld===true&&!isShieldBroken(a.shield)&&!a.conditions.some(c=>c.name==='Shield Raised');
}
export function commanderTacticIssue(state:readonly Combatant[],s:Selection,g:StrikeGeometry|undefined){
 const a=state.find(b=>b.id===s.commanderId);
 if(!g||!a||g.turnOwnerId!==a.id||!owns(a,s.actionId)||!s.bannerConfirmed||g.legacyDynamicStrike||g.reviewedAuras)return 'Requires the prepared tactic and confirmed visible banner on the Commander’s turn';
 const traits=definitions.find(d=>d.id===s.actionId)!.traits.action.map(t=>t.id);
 if(combatActionRestrictions(a,{id:s.actionId,traits}).length||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Commander cannot signal';
 if(!s.recipients.length||new Set(s.recipients.map(p=>p.recipientId)).size!==s.recipients.length||s.actionId===STRIKE_HARD&&s.recipients.length!==1)return 'Select eligible consenting squadmates';
 const allowed=commanderSignalRecipients(state,a,g);
 for(const p of s.recipients){
  const b=allowed.find(row=>row.id===p.recipientId),id=childId(s,p);
  if(!b||!combatReactionEligible(b,{id,traits:id===STRIKE?['attack']:[]})||b.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Squadmate or reaction unavailable';
  if(s.actionId===STRIKE_HARD){
   if(!s.targetId||!p.weaponId||strikePilotIssues(state,b.id,s.targetId,p.weaponId,g,'reaction',0).length)return 'Select a legal allied Strike';
  }else if(!readyDefense(b,p))return 'Select a ready shield or wielded Parry weapon';
 }
}
export function commanderTacticRequest(id:string,s:Selection):ActionRequest{
 return {id,actorId:s.commanderId,actionId:s.actionId,targetIds:s.actionId===STRIKE_HARD?[s.targetId!]:s.recipients.map(p=>p.recipientId),choices:{bannerConfirmed:s.bannerConfirmed,recipients:s.recipients.map(p=>({recipientId:p.recipientId,...(p.weaponId?{weaponId:p.weaponId}:{})}))}};
}
function select(i:EffectInvocation):Selection{
 const c=i.action.context,raw=c.facts['commander.recipients'];
 if(!Array.isArray(raw)||raw.some(p=>!p||typeof p!=='object'||Array.isArray(p)||typeof p.recipientId!=='string'||p.weaponId!==undefined&&typeof p.weaponId!=='string'))throw Error('Invalid delegated recipients');
 const recipients=raw.map(p=>p as Choice);
 if(c.actionId===SHIELDS_UP&&(c.targetIds.length!==recipients.length||c.targetIds.some((id,j)=>id!==recipients[j].recipientId)))throw Error('Mismatched recipient selection');
 return {commanderId:c.actorId,actionId:c.actionId,bannerConfirmed:c.facts['commander.bannerConfirmed']===true,recipients,targetId:c.actionId===STRIKE_HARD?c.targetIds[0]:undefined};
}
function delegatedInstance(state:readonly Combatant[],s:Selection,p:Choice,parent:ActionInstance,lookup:Lookup,g:StrikeGeometry):ActionInstance{
 const id=childId(s,p),def=lookup(id),actorId=p.recipientId;
 if(!def)throw Error('Missing delegated child');
 const request:ActionRequest={id:JSON.stringify([parent.id,actorId,id]),actorId,actionId:id,targetIds:s.targetId?[s.targetId]:[],choices:p.weaponId?{weaponId:p.weaponId}:{}};
 const invocation:ChildPreparation={parent,mode:'reaction',request,coveredActionCostIds:def.costs.filter(c=>c.resource==='actions').map(c=>c.id),delegation:{grantId:JSON.stringify([parent.id,actorId,'consent']),recipientId:actorId,payment:'reaction'}};
 // The commander is also their own squadmate; their self reaction has no
 // cross-actor grant. It still uses the same paid reaction and native effect.
 if(actorId!==parent.actorId){
  const costs=delegatedChildCost(state,invocation,def,{authorizeDelegatedChild:()=>commanderTacticIssue(state,s,g)?[{code:'invalid-tactic-grant',ruleId:s.actionId,message:'Unavailable tactic grant'}]:[]});
  if(costs.issue||costs.costs?.length!==1||costs.costs[0].resource!=='reaction')throw Error(costs.issue??'Invalid delegated reaction cost');
 }
 return {id:request.id,rootId:parent.rootId,parentId:parent.id,actorId,actionId:id,mode:'reaction'};
}
/** A single root pays the tactic. Native Strike windows retain all combat
 * reactions and rolls; shield/parry children reuse their existing effect. */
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
   return windows.begin(state,i.action,{instance,targetId:s.targetId!,weaponId:p.weaponId!},random);
  }
  const changes:StateChange[]=s.recipients.map(p=>{
   const instance=delegatedInstance(state,s,p,parent,lookup,g);
   return {id:instance.id+':defense',type:'tactic.delegated-defense',entityId:p.recipientId,source:i.action.definition.source,data:{parentId:parent.id,commanderId:s.commanderId,bannerConfirmed:true,...(p.weaponId?{weaponId:p.weaponId}:{})}};
  });
  return {status:'continue',changes,events:[],trace:[]};
 },resume(state,i,continuation,decision,random){
  if(i.action.definition.id!==STRIKE_HARD||!windows)throw Error('Tactic has no Strike continuation');
  return windows.resume(state,i.action,continuation,decision,random);
 }};
}
export function applyDelegatedTacticDefense(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined,lookup:Lookup){
 const d=change.data,p={recipientId:change.entityId,...(typeof d.weaponId==='string'?{weaponId:d.weaponId}:{})};
 if(change.type!=='tactic.delegated-defense'||change.source.id!==SHIELDS_UP||typeof d.parentId!=='string'||typeof d.commanderId!=='string'||d.bannerConfirmed!==true||!g||
  commanderTacticIssue(state,{commanderId:d.commanderId,actionId:SHIELDS_UP,bannerConfirmed:true,recipients:[p]},g))throw Error('Invalid delegated defense');
 const child=childId({commanderId:d.commanderId,actionId:SHIELDS_UP,bannerConfirmed:true,recipients:[p]},p),id=JSON.stringify([d.parentId,p.recipientId,child]);
 if(change.id!==id+':defense')throw Error('Invalid child identity');
 return state.map(a=>{
  if(a.id!==p.recipientId)return a;
  const paid=spendCombatReaction(a,{id:child,traits:[]});
  if(p.weaponId)return settleWeaponParry(paid,p.weaponId,{encounterId:g.encounter.id,turnOwnerId:a.id});
  const def=lookup(raise),effect=def?.effects[0];
  if(!def||!effect)throw Error('Missing native Raise a Shield');
  return applyConditionTransition(paid,{id:JSON.stringify([id,effect.id]),type:CONDITION_TRANSITION,entityId:a.id,source:def.source,data:{actionId:raise,effectId:effect.id,instanceId:id}},lookup,()=>undefined);
 });
}
