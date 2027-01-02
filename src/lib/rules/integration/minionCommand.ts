import {rideable} from '../combat/mountedPair';
import {isCommanderCompanion,commanderCompanionReactionKey} from './commanderTacticAuthority';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {RIDING_ORDERS,ridingOrder} from './mountedActions';
import {obeyRidingOrder} from './ridingOrders';
import {ridingFeat} from './mountedCombat';
import {buck} from './buck';
import {trainedRider,commandAnimal} from './mountCommand';
import {VALET,TAKE,SURGE,ADMINISTER,familiarItemIds,familiarFree,familiarInteract} from './familiarItemIds';
import {itemPlan} from './familiarItems';
import {dieRollerFromRandom} from '../resolution/checks';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {aidAbilities,familiarAidIds} from './familiarAidDefinitions';
import {canPrepareAid} from './familiarAid';
import {footprintsOverlap} from '../combat/gridGeometry';
import {CONSTRUCT_INNOVATION,isOwnedConstructInnovation,ADVANCED_CONSTRUCT_COMPANION,ownsAdvancedConstruct} from './constructCompanion';
export {CONSTRUCT_INNOVATION,isOwnedConstructInnovation,ownsConstructInnovation} from './constructCompanion';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {equalJson,isJson} from '../core/predicates';

export const MEDIC='familiar-abilities:ReIgBsaM95BTvHpN';
export const RESTORATIVE_FAMILIAR='familiar-abilities:Q42nrq9LwDdbeZM5';
export const restorativeDefinition:ActionDefinition={
 id:RESTORATIVE_FAMILIAR,source:{id:RESTORATIVE_FAMILIAR,kind:'creature',name:'Restorative Familiar'},
 automation:'automated',traits:{action:[{id:'concentrate'}]},
 costs:[{id:RESTORATIVE_FAMILIAR+':cost',resource:'actions',amount:2}],
 target:{min:1,max:1,kind:'creature'},
 effects:[{id:RESTORATIVE_FAMILIAR+':heal',type:'primitive.native-healing',scope:'target',data:{recipient:'recipient',formula:'1d8',magical:false}}]
};
export function restorativeRequest(id:string,actorId:string,masterId:string):ActionRequest{
 return {id,actorId,actionId:RESTORATIVE_FAMILIAR,targetIds:[masterId]};
}
function familiarSupportPair(state:readonly Combatant[],actorId:string,masterId:string,actionId:string){
 const fam=state.find(c=>c.id===actorId),owner=state.find(c=>c.id===masterId);
 if(fam?.side!=='pc'||owner?.side!=='pc'||fam.companionKind!=='familiar'||fam.masterCombatantId!==owner.id||
   !fam.commandedThisTurn||fam.defeated||fam.currentHp<=0||cannotAct(fam)||owner.defeated||
   combatActionRestrictions(fam,{id:actionId,traits:['concentrate']}).length)return;
 return {fam,owner};
}
export function restorativeEligible(state:readonly Combatant[],actorId:string,masterId:string){
 const pair=familiarSupportPair(state,actorId,masterId,RESTORATIVE_FAMILIAR);
 if(!pair)return false;
 const {fam,owner}=pair;
 return !!fam.restorativeFamiliarDice&&!owner.daily?.restorativeFamiliarUsed&&owner.currentHp<owner.maxHp&&
   fam.zFt===owner.zFt&&(!!fam.mergedFamiliar||footprintsOverlap(fam,owner));
}

export const FAMILIAR_FOCUS='familiar-abilities:jdlefpPcSCIe27vO';
export const FOCUS_GRANT='resource.restore-focus';
export const focusDefinition:ActionDefinition={
 id:FAMILIAR_FOCUS,source:{id:FAMILIAR_FOCUS,kind:'creature',name:'Familiar Focus'},
 automation:'automated',traits:{action:[{id:'concentrate'}]},
 costs:[{id:FAMILIAR_FOCUS+':cost',resource:'actions',amount:2}],
 target:{min:1,max:1,kind:'creature'},
 effects:[{id:FAMILIAR_FOCUS+':focus',type:FOCUS_GRANT,data:{amount:1}}]
};
export function familiarFocusRequest(id:string,actorId:string,masterId:string):ActionRequest{
 return {id,actorId,actionId:FAMILIAR_FOCUS,targetIds:[masterId]};
}
function focusRecipient(state:readonly Combatant[],actorId:string,masterId:string,turn?:string){
 const pair=familiarSupportPair(state,actorId,masterId,FAMILIAR_FOCUS);
 if(!pair||!pair.fam.familiarFocus||masterId!==turn)return;
 const {owner}=pair;
 if(owner.daily?.familiarFocusSpent||owner.daily?.familiarFocusDay!==undefined||
   !(typeof owner.focusPointsCurrent==='number'&&owner.focusPointsCurrent>=0&&owner.focusPointsCurrent<(owner.focusPointsMax??0)))return;
 return owner;
}
export function createFocusGrantHandler(turn?:string):EffectHandler<Combatant[]>{
 const valid=(state:readonly Combatant[],i:EffectInvocation)=>{
  const {definition,context}=i.action;
  return same(definition,focusDefinition)&&same(i.effect,focusDefinition.effects[0])&&context.instance?.mode==='ordinary'&&
    context.targetIds.length===1&&!!focusRecipient(state,context.actorId,context.targetIds[0],turn);
 };
 return {type:FOCUS_GRANT,validate(state,i){return valid(state,i)?[]:[{code:'focus-unavailable',ruleId:FAMILIAR_FOCUS,message:'Requires a commanded familiar and an unfilled focus pool'}];},
 begin(state,i){
  if(!valid(state,i))throw Error('Focus restoration unavailable');
  const {context}=i.action;
  return {status:'continue',changes:[{type:FOCUS_GRANT,id:i.occurrenceId,entityId:context.targetIds[0],source:focusDefinition.source,
   data:{origin:context.actorId,instance:context.instance!.id}}],events:[],trace:[]};
 }};
}
export function applyFocusGrant(state:readonly Combatant[],change:StateChange,turn?:string){
 const {origin,instance}=change.data;
 const effect=focusDefinition.effects[0];
 if(typeof origin!=='string'||typeof instance!=='string'||change.id!==JSON.stringify([instance,effect.id])||
    !same(change.source,focusDefinition.source)||!focusRecipient(state,origin,change.entityId,turn))throw Error('Invalid Focus grant');
 return state.map(c=>c.id===change.entityId?{...c,focusPointsCurrent:c.focusPointsCurrent!+Number(effect.data.amount),
   daily:{...c.daily,familiarFocusSpent:true}}:c);
}

export const GALLOP='basic:command-gallop';
export const COMMAND_MINION='basic:command-minion';
export const COMPANIONS_CRY='feat:companions-cry';
const companionsCry={source:'feats:TORYSZMLMAGgsSEW',name:"Companion's Cry",className:'ranger',level:4};
export function ownsCompanionsCry(owner:Combatant,target:Combatant):boolean{
 return target.masterCombatantId===owner.id&&target.companionKind==='animal_companion'&&!target.purchasedMount&&!target.isSummoned&&ownsReviewedClassFeat(owner,companionsCry,true);
}
export const COMMAND_CONSTRUCT_EXTENDED='class:command-construct-extended';
export const AUTONOMOUS_CONSTRUCT='class:autonomous-construct';
export const INDEPENDENT_FAMILIAR='familiar:independent';
export const MINION_ACTION_GRANT='minion.grant-actions';
const definition=(id:string,cost:1|2|3,granted:1|2|3|4):ActionDefinition=>({
 id,source:id===COMPANIONS_CRY?{id:companionsCry.source,kind:'feat',name:companionsCry.name}:ridingOrder(id)?{id:ridingOrder(id)!.feat,kind:'feat',name:ridingOrder(id)!.name}:id===GALLOP?{id,kind:'basic',name:'Command Gallop'}:{id:id===COMMAND_MINION?id:CONSTRUCT_INNOVATION,kind:id===COMMAND_MINION?'basic':'class',name:cost===1?'Command a Minion':'Extended Construct Command'},
 automation:'automated',traits:{action:[{id:'concentrate'}]},costs:[{id:id+':cost',resource:'actions',amount:cost}],
 target:{min:1,max:1,kind:'creature'},effects:[{id:id+':grant',type:MINION_ACTION_GRANT,data:{granted}}]
});
const autonomousDefinition:ActionDefinition={id:AUTONOMOUS_CONSTRUCT,source:{id:ADVANCED_CONSTRUCT_COMPANION,kind:'feat',name:'Advanced Construct Companion'},automation:'automated',traits:{},costs:[],target:{min:1,max:1,kind:'creature'},effects:[{id:AUTONOMOUS_CONSTRUCT+':grant',type:MINION_ACTION_GRANT,data:{granted:1}}]};
const independentDefinition:ActionDefinition={
 ...autonomousDefinition,id:INDEPENDENT_FAMILIAR,
 source:{id:'familiar-abilities:2fiQzoEKu6YUnrU9',kind:'creature',name:'Independent'},
 effects:[{id:INDEPENDENT_FAMILIAR+':grant',type:MINION_ACTION_GRANT,data:{granted:1}}]
};
export function independentFamiliarRequest(id:string,actorId:string,targetId:string):ActionRequest{
 return {id,actorId,actionId:INDEPENDENT_FAMILIAR,targetIds:[targetId]};
}
export function independentActionActive(actor:Combatant){
 return actor.companionKind==='familiar'&&actor.independentFamiliar===true&&actor.matureFreeActionUsed===true&&!actor.commandedThisTurn;
}
export const minionCommandDefinitions=[...RIDING_ORDERS.map(o=>definition(o.id,o.cost,o.strides)),definition(GALLOP,2,2),definition(COMMAND_MINION,1,2),definition(COMMAND_CONSTRUCT_EXTENDED,2,3),definition(COMPANIONS_CRY,2,3),autonomousDefinition,independentDefinition];
function commandIssue(state:readonly Combatant[],actorId:string,targetId:string,actionId:string,turnOwnerId:string|undefined){
 const owner=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!owner||!target||owner.side!=='pc'||target.side!=='pc'||owner.masterCombatantId||owner.id!==turnOwnerId||owner.defeated||target.defeated||cannotAct(owner)||cannotAct(target))return 'Requires a conscious owner on their turn and an available companion';
 if(target.masterCombatantId!==owner.id||!target.companionKind||target.companionKind==='eidolon'||target.isSummoned||target.commandedThisTurn&&!target.purchasedMount||target.matureFreeActionUsed||target.actionsRemaining!==0)return 'Requires an uncommanded owned non-summoned minion';
 if(actionId===INDEPENDENT_FAMILIAR){
  if(target.deliveringItem||target.mergedFamiliar&&!target.medicRank&&!target.labAssistant&&!target.familiarAid?.length||target.companionKind!=='familiar'||!target.independentFamiliar||target.isMount||target.mountedRiderId||
    target.currentHp<=0||target.quickenedAction||target.tandemBonusAction)return 'Requires an available Independent familiar';
  return;
 }
 if(actionId===AUTONOMOUS_CONSTRUCT){
  if(!ownsAdvancedConstruct(owner)||!isOwnedConstructInnovation(state,owner,target)||target.currentHp<=0||target.quickenedAction||target.tandemBonusAction)return 'Requires an acquired advanced construct and its unused autonomous allowance';
  return;
 }
 if(hasCondition(owner,'Confused')||hasCondition(owner,'Fleeing')||hasCondition(owner,'Controlled')||combatActionRestrictions(owner,{id:actionId,traits:['concentrate']}).length)return 'Command restricted';
 const order=ridingOrder(actionId);
 if(order){
  if(target.companionKind!=='animal_companion'||target.sourceCharacterId||!ridingFeat(owner,order.name))return 'Requires '+order.name+' and your mount';
  if(order.rides?target.mountedRiderId!==owner.id||owner.mountedOnId!==target.id:!!owner.mountedOnId||!!target.mountedRiderId||!rideable(owner,target))
   return order.rides?'Requires '+order.name+' while riding your mount':'Requires a mount that nobody rides';
 }
 if(actionId===GALLOP&&(!target.purchasedMount||target.companionKind!=='animal_companion'||target.sourceCharacterId))return 'Gallop requires a purchased horse or pony';
 if(actionId===COMPANIONS_CRY&&!ownsCompanionsCry(owner,target))return 'Requires Companion’s Cry and an owned animal companion';
 if(actionId===COMMAND_CONSTRUCT_EXTENDED&&!isOwnedConstructInnovation(state,owner,target))return 'Extended command requires the acquired Construct Innovation';
 if(!minionCommandDefinitions.some(d=>d.id===actionId))return 'Unbound command';
}
export function minionCommandRequest(id:string,actorId:string,targetId:string,extended=false,animal=false):ActionRequest{
 return {id,actorId,actionId:extended?(animal?COMPANIONS_CRY:COMMAND_CONSTRUCT_EXTENDED):COMMAND_MINION,targetIds:[targetId]};
}
export function autonomousConstructRequest(id:string,ownerId:string,targetId:string):ActionRequest{
 return {id,actorId:ownerId,actionId:AUTONOMOUS_CONSTRUCT,targetIds:[targetId]};
}
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
function boundDefinition(id:string,effectId:string){
 const d=minionCommandDefinitions.find(d=>d.id===id),e=d?.effects.find(e=>e.id===effectId);
 if(!d||!e)throw Error('Unbound minion command policy');
 return {d,e};
}
export function createMinionCommandHandler(turnOwnerId:string|undefined):EffectHandler<Combatant[]>{
 function check(state:readonly Combatant[],i:EffectInvocation){
  const {context,definition}=i.action,{d,e}=boundDefinition(definition.id,i.effect.id);
  if(!same(d,definition)||!same(e,i.effect)||context.instance?.mode!=='ordinary'||context.targetIds.length!==1)throw Error('Unbound minion command');
  const issue=commandIssue(state,context.actorId,context.targetIds[0],d.id,turnOwnerId);
  if(issue)throw Error(issue);
  return {context,d,e,instance:context.instance};
 }
 return {type:MINION_ACTION_GRANT,validate(state,i){try{check(state,i);return [];}catch(e){return [{code:'minion-command-unavailable',ruleId:i.effect.id,message:String(e)}];}},
 begin(state,i,random){
  const {context,d,e,instance}=check(state,i);
  const animal=state.find(c=>c.id===context.targetIds[0])!;
  const reaction=buck(state,i,random);
  const roll:Record<string,number>=animal.purchasedMount?{die:trainedRider(state.find(c=>c.id===context.actorId)!,animal)?0:dieRollerFromRandom(random)(20)}:{};
  return {status:'continue',changes:[{id:i.occurrenceId,type:MINION_ACTION_GRANT,entityId:context.targetIds[0],source:d.source,data:{...roll,actorId:context.actorId,actionId:d.id,effectId:e.id,instanceId:instance.id}},...reaction.changes],events:reaction.events,trace:[]};
 }};
}
export function applyMinionCommandChange(state:readonly Combatant[],change:StateChange,turnOwnerId:string|undefined):Combatant[]{
 const {actorId,actionId,effectId,instanceId}=change.data;
 if(change.type!==MINION_ACTION_GRANT||Object.keys(change.data).length!==(state.find(c=>c.id===change.entityId)?.purchasedMount?5:4)||typeof actorId!=='string'||typeof actionId!=='string'||typeof effectId!=='string'||typeof instanceId!=='string'||change.id!==JSON.stringify([instanceId,effectId]))throw Error('Invalid minion action grant receipt');
 const {d,e}=boundDefinition(actionId,effectId);
 const issue=commandIssue(state,actorId,change.entityId,actionId,turnOwnerId);
 if(issue||!same(change.source,d.source))throw Error(issue??'Unbound minion grant source');
 const owner=state.find(c=>c.id===actorId)!;
 const order=ridingOrder(actionId);
 if(order){
  const mount=state.find(c=>c.id===change.entityId)!;
  return obeyRidingOrder(state,owner,mount.purchasedMount?commandAnimal(owner,mount,change.data.die):{...mount,commandedThisTurn:true},order);
 }
 if(state.some(c=>c.id===change.entityId&&c.purchasedMount))
  return state.map(c=>c.id===change.entityId?commandAnimal(owner,c,change.data.die,actionId===GALLOP):c);
 const granted=e.data.granted;
 if(granted!==1&&granted!==2&&granted!==3)throw Error('Invalid action grant');
 const recipient=state.find(c=>c.id===change.entityId)!;
 const reactionKey=actionId===COMMAND_MINION&&isCommanderCompanion(owner,recipient)?commanderCompanionReactionKey(recipient):undefined;
 return state.map(c=>c.id===change.entityId?{...c,actionsRemaining:c.deliveringItem?1:granted,commandedThisTurn:granted!==1,...(granted===1?{matureFreeActionUsed:true}:{})}:c.id===owner.id&&reactionKey?{...c,turnSourceUses:[...new Set([...c.turnSourceUses??[],reactionKey])]}:c);
}

import {applyNonTraversalPlacement} from '../combat/legacyBoardMovement';
import {canPlaceFootprint,withinCreatureReach,creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {availableHands} from '../../playerRules';
import type {StrikeGeometry} from './atomicStrike';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';

export const RECALL_FAMILIAR='familiar-abilities:REJfFezELjc5Gzsy';
export const medicDefinition:ActionDefinition={
 id:MEDIC,source:{id:MEDIC,kind:'creature',name:'Medic'},
 automation:'automated',traits:{action:['manipulate','healing','vitality'].map(id=>({id}))},
 costs:[{id:MEDIC+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[manipulateSequenceEffect(MEDIC+':cast',['cast-heal']),
  {id:MEDIC+':heal',type:'primitive.native-healing',scope:'target',data:{recipient:'recipient',formula:'1d8',magical:true,healingPolarity:'vitality'}}]
};
export function medicRequest(id:string,actorId:string,masterId:string):ActionRequest{
 return {id,actorId,actionId:MEDIC,targetIds:[masterId]};
}
export function medicEligible(state:readonly Combatant[],actorId:string,masterId:string){
 const f=state.find(c=>c.id===actorId),owner=state.find(c=>c.id===masterId);
 return !!(f?.medicRank&&owner&&f.side==='pc'&&owner.side==='pc'&&f.companionKind==='familiar'&&f.masterCombatantId===owner.id&&
   !f.defeated&&f.currentHp>0&&!cannotAct(f)&&(f.commandedThisTurn||independentActionActive(f))&&
   !combatActionRestrictions(f,{id:MEDIC,traits:['manipulate','healing','vitality']}).length&&
   !owner.defeated&&!owner.daily?.familiarMedicUsed&&owner.currentHp<owner.maxHp&&
   (f.mergedFamiliar||withinCreatureReach(f,owner,5)));
}
export const LUMINOUS='familiar-abilities:ou91pzf9TlOnIjYn';
export const EXTRA_VIAL='familiar-abilities:ZtKb89o1PPhwJ3Lx';
export const FAMILIAR_UTILITY='familiar.utility';
export const utilityDefinitions:ActionDefinition[]=[LUMINOUS,EXTRA_VIAL,RECALL_FAMILIAR,...familiarItemIds,...familiarAidIds].map(id=>{
 const vial=id===EXTRA_VIAL||familiarInteract.includes(id),recall=id===RECALL_FAMILIAR;
 const aid=aidAbilities.find(a=>a.id===id);
 return {id,source:{id,kind:'creature',name:id===VALET?'Valet':id===SURGE?'Innate Surge':id===TAKE?'Item Delivery':id===ADMINISTER?'Administer dose':aid?aid.name:recall?'Recall Familiar':vial?'Extra Vial':'Luminous'},
  automation:'automated',traits:{action:aid||id===SURGE?[]:[{id:vial?'manipulate':'concentrate'},...(recall?[{id:'teleportation'}]:[])]},
  costs:familiarFree.includes(id)?[]:[{id:id+':cost',resource:'actions',amount:recall?3:1}],target:{min:1,max:1,kind:'creature'},
  effects:[...(vial?[manipulateSequenceEffect(id+':interact',['interact'])]:[]),{id:id+':apply',type:FAMILIAR_UTILITY,data:{}}]};
});
export function utilityRequest(id:string,actionId:string,owner:string,fam:string):ActionRequest{
 const acts=actionId===LUMINOUS||familiarAidIds.includes(actionId);
 return {id,actionId,actorId:acts?fam:owner,targetIds:[acts?owner:fam]};
}
export function utilityEligible(state:readonly Combatant[],id:string,actorId:string,target:string,g?:StrikeGeometry){
 const actor=state.find(c=>c.id===actorId),other=state.find(c=>c.id===target);
 if(!g||actor?.side!=='pc'||other?.side!=='pc'||actor.defeated||other.defeated||actor.currentHp<=0||other.currentHp<=0||
    cannotAct(actor)||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return false;
 const [owner,fam]=id===LUMINOUS||familiarAidIds.includes(id)?[other,actor]:[actor,other];
 if(owner.id!==g.turnOwnerId||fam.companionKind!=='familiar'||fam.masterCombatantId!==owner.id)return false;
 if(familiarAidIds.includes(id))return canPrepareAid(fam,id)&&!!(fam.commandedThisTurn||independentActionActive(fam));
 if(id===LUMINOUS)return !fam.mergedFamiliar&&!!fam.familiarLight&&!!(fam.commandedThisTurn||independentActionActive(fam))&&
   !combatActionRestrictions(actor,{id,traits:['concentrate']}).length;
 if(id===RECALL_FAMILIAR)return !!fam.recallFamiliar&&!fam.mergedFamiliar&&!owner.daily?.recallFamiliarUsed&&
   !fam.mountedOnId&&!fam.mountedRiderId&&creatureDistanceFt(owner,fam)<=5280&&
   !combatActionRestrictions(owner,{id,traits:['concentrate','teleportation']}).length&&
   canPlaceFootprint({...fam,x:owner.x,y:owner.y,zFt:owner.zFt},g.encounter,g.tileMap,state);
 const pool=owner.daily?.vials;
 return id===EXTRA_VIAL&&!!fam.extraVial&&!!pool&&pool.current<pool.max&&!owner.daily?.extraVialUsed&&
  availableHands(owner)>0&&!combatActionRestrictions(owner,{id:'interact',traits:['manipulate']}).length&&
  (!!fam.mergedFamiliar||withinCreatureReach(owner,fam,5)&&!checkCreatureLine(owner,fam,g.tileMap,5,true).blocked);
}
export function createUtilityHandler(g?:StrikeGeometry):EffectHandler<Combatant[]>{
 function valid(state:readonly Combatant[],i:EffectInvocation){
  const {context,definition}=i.action;
  return utilityDefinitions.some(d=>same(d,definition)&&same(d.effects.at(-1),i.effect))&&context.instance?.mode==='ordinary'&&
   context.targetIds.length===1&&(familiarItemIds.includes(definition.id)?
     !!g&&!!itemPlan(state,definition.id,context.actorId,context.targetIds[0],g,context.facts.itemKey):
     utilityEligible(state,definition.id,context.actorId,context.targetIds[0],g));
 }
 return {type:FAMILIAR_UTILITY,validate(state,i){return valid(state,i)?[]:[{code:'familiar-unavailable',ruleId:i.action.definition.id,message:'Familiar ability unavailable'}];},
 begin(state,i,random){
  if(!valid(state,i))throw Error('Familiar ability unavailable');
  const {context,definition}=i.action;
  const dice:number[]=[];
  if(definition.id===ADMINISTER&&g){
   const plan=itemPlan(state,definition.id,context.actorId,context.targetIds[0],g,context.facts.itemKey);
   const roll=dieRollerFromRandom(random);
   if(plan?.formula)rollReviewedFormula(plan.formula,sides=>{const n=roll(sides);dice.push(n);return n;});
  }
  return {status:'continue',changes:[{type:FAMILIAR_UTILITY,id:i.occurrenceId,entityId:context.actorId,source:definition.source,
   data:{target:context.targetIds[0],instance:context.instance!.id,...(familiarItemIds.includes(definition.id)?{key:context.facts.itemKey,dice}:{})}}],events:[],trace:[]};
 }};
}
export function applyUtility(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const {instance,target}=change.data;
 const def=utilityDefinitions.find(d=>same(d.source,change.source));
 if(!def||typeof instance!=='string'||typeof target!=='string'||change.id!==JSON.stringify([instance,def.id+':apply']))throw Error('Invalid familiar ability');
 if(familiarItemIds.includes(def.id)){
  const plan=g&&itemPlan(state,def.id,change.entityId,target,g,change.data.key);
  const dice=change.data.dice;
  if(!plan||!Array.isArray(dice))throw Error('Invalid familiar item');
  let index=0;
  const amount=plan.formula?rollReviewedFormula(plan.formula,sides=>{
   const n=dice[index++];
   if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid dose die');
   return n;
  }):0;
  if(dice.length!==index)throw Error('Unexpected dose dice');
  return plan.apply(amount);
 }
 if(!utilityEligible(state,def.id,change.entityId,target,g))throw Error('Invalid familiar ability');
 if(def.id===RECALL_FAMILIAR){
  const owner=state.find(c=>c.id===change.entityId)!;
  return applyNonTraversalPlacement(state,target,owner).map(c=>c.id===owner.id?{...c,daily:{...c.daily,recallFamiliarUsed:true}}:c);
 }
 return state.map(c=>{
  if(c.id!==change.entityId)return c;
  if(familiarAidIds.includes(def.id))return {...c,preparedFamiliarAid:def.id};
  if(def.id===LUMINOUS)return {...c,familiarLight:c.familiarLight==='lit'?'suppressed':'lit'};
  const vials=c.daily!.vials!;
  return {...c,daily:{...c.daily,extraVialUsed:true,vials:{...vials,current:vials.current+1}}};
 });
}

export function mountedOrders(owner:Combatant,c:Combatant):[id:string,label:string,cost:number][]{
 if(c.defeated||c.actionsRemaining||c.matureFreeActionUsed||c.masterCombatantId!==owner.id)return [];
 const orders:[string,string,number][]=c.purchasedMount?[[GALLOP,'Gallop',2]]:[];
 if(!c.commandedThisTurn||c.purchasedMount)for(const o of RIDING_ORDERS)if(ridingFeat(owner,o.name)&&(o.rides?owner.mountedOnId===c.id:!owner.mountedOnId&&!c.mountedRiderId&&rideable(owner,c)))orders.push([o.id,o.label,o.cost]);
 return orders;
}
