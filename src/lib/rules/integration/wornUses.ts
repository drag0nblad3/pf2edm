import {oneMoreActivationReady,spendOneMoreActivation} from '../resolution/itemUses';
import {inscriptionOf} from '../effects/inscribedItems';
import {classOrSpellDC} from '../combat/statistics';
import {isSurge,surgeMarker,wieldedUsage} from '../effects/weaponDamage';
import {availableHands,weaponReady} from '../../playerEquipmentRules';
import {gearAbsorbed} from './battleFormState';
import type {Combatant,InventoryItemEntry} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,EffectDefinition,RuleSource,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import {lookupEquipment} from '../../equipmentCompendium';
import {allCompiledUses,compiledUses,type CompiledUse} from '../effects/compiledUses';
import {combatActionRestrictions} from './combatConditionProjection';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {reconcileAquaticBreath} from './aquaticBreath';
import {ALL_SKILLS} from '../../pf2eRules';
import {cannotAct} from '../../combatEngine';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {vitalityEffectMode} from '../../spellEffects';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {absoluteActionReady} from './timedActionCooldown';
import {wornItemGrant} from './timedConsumableEffects';
import type {StrikeGeometry} from './atomicStrike';
import {carriedForUse,usedInHand} from '../effects/usedItems';
import {membersOf} from '../../compendium/compiledSpells';
import {removeCompiledEffect} from '../effects/compiledEffects';
import {applyLiveCompiledEffect} from './liveCompiledEffects';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {visualOriginVisible} from './visualAreaRecipients';

/** What worn items do when activated. Each comes from the item's compiled
 * entry and composes the ordinary action debit, Manipulate sequence, healing,
 * modifier and timed-grant owners; spells an item casts belong to
 * itemSpellActivation.ts. */
type Row=Pick<StrikeGeometry,'turnOwnerId'>&Partial<StrikeGeometry>;
export const WORN_TIMED_GRANT='worn.timed-grant';
const combatUse=(u:CompiledUse)=>u.kind==='action'&&!u.spell&&!u.save;
const uses:readonly CompiledUse[]=allCompiledUses.filter(combatUse),byId=new Map(uses.map(u=>[u.id,u]));
export const wornUseActionIds:readonly string[]=uses.map(u=>u.id);
const named=uses.filter(u=>u.heal||u.restore||u.checkBonus),bySource=new Map(named.map(u=>[u.sourceId,u.id]));
if(bySource.size!==named.length)throw Error('An item has two combat uses');
/** The healing and modifier owners know only the source; it names one use. */
export const wornUseOf=(sourceId:string):string|undefined=>bySource.get(sourceId);
const itemName=(u:CompiledUse)=>lookupEquipment(u.sourceId)?.n;
function useEffects(u:CompiledUse):EffectDefinition[]{
 const steps=u.traits.includes('manipulate')?[manipulateSequenceEffect(u.id+':touch',['interact'])]:[];
 if(u.heal)return [...steps,{id:u.id+':heal',type:'primitive.native-healing',scope:'target',data:{recipient:'recipient',formula:u.heal,magical:true,healingPolarity:'vitality'}}];
 if(u.restore)return [...steps,{id:u.id+':heal',type:'primitive.native-healing',scope:'target',data:{recipient:'recipient',formula:u.restore.formula,magical:true}},...(u.restore.eases.length?[{id:u.id+':grant',type:WORN_TIMED_GRANT,scope:'target' as const,data:{}}]:[])];
 if(u.timed||u.benefit||u.surge)return [...steps,{id:u.id+':grant',type:WORN_TIMED_GRANT,scope:'target',data:{}}];
 const {value,againstFear,seconds}=u.checkBonus!,bonus=(id:string,selectors:string[],amount:number,effectTrait:string|null):EffectDefinition=>
  ({id:u.id+':'+id,type:'primitive.native-timed-modifier',scope:'target',data:{recipient:'recipient',selectors,value:amount,type:'status',rounds:seconds/6,effectTrait}});
 return [...steps,bonus('bonus',['attack','fortitude','reflex','will','perception',...ALL_SKILLS.map(s=>s.key)],value,null),...(againstFear?[bonus('fear',['fortitude','reflex','will'],againstFear,'fear')]:[])];
}
/** The healing itself carries the healing and vitality traits. */
const useTraits=(u:CompiledUse)=>[...new Set([...u.traits,...(u.heal?['healing','vitality']:u.restore?['healing']:[])])];
export const wornUseDefinitions:readonly ActionDefinition[]=uses.map(u=>({id:u.id,source:{id:u.sourceId,name:u.name,kind:'item',origin:'worn-item:'+u.sourceId},automation:'automated',
 traits:{action:useTraits(u).map(id=>({id}))},costs:[{id:u.id+':action',resource:'actions',amount:u.cost}],target:{kind:'creature',min:1,max:1},effects:useEffects(u)}));

/** Two bonuses of one use, such as one doubled against fear, are kept as two
 * groups: a live source holds one group. */
export function wornModifierSource(action:ActionDefinition,effect:EffectDefinition):{source:RuleSource;memberId:string}{
 const id=effect.data.effectTrait===null?action.source.id:action.source.id+'#'+effect.data.effectTrait;
 return {source:{...action.source,id},memberId:id+'/rule:'+effect.id};
}
/** The item, when it is where an encounter can activate it: worn, or a held
 * item that its owner carries. */
export function wornUseSource(item:InventoryItemEntry):{sourceId:string;inHand:boolean}|undefined{
 const all=compiledUses(item.equipmentSourceId).filter(u=>!u.spell&&!u.feint&&!u.surge),source=lookupEquipment(item.equipmentSourceId??'');
 return all.length&&item.name===source?.n&&item.quantity===1&&carriedForUse(item,all[0].usage)&&(item.invested||!all[0].invested)&&!item.containerId&&!item.linkedWeaponId&&!item.linkedShield&&!item.linkedConsumableId?{sourceId:item.equipmentSourceId!,inHand:usedInHand(all[0].usage)}:undefined;
}
function links(actor:Combatant,sourceId:string){
 if(actor.side!=='pc'||actor.masterCombatantId||!compiledUses(sourceId).length)return [];
 const items=actor.carriedItems??[],name=lookupEquipment(sourceId)?.n;
 return items.filter(i=>i.wornUseSourceId===sourceId&&i.name===name&&!i.borrowed&&!i.initialContainerId&&(i.usedInHand?!!actor.heldItemHands?.[i.id]:!i.drawAllowed&&!actor.heldItemHands?.[i.id])&&items.filter(k=>k.id===i.id).length===1);
}
/** The wielded weapon that is this item. */
const wielded=(actor:Combatant,sourceId:string)=>actor.side==='pc'&&!actor.masterCombatantId?actor.weapons.filter(w=>w.equipmentSourceId===sourceId&&weaponReady(actor,w)):[];
/** One matching item. Two worn copies are ambiguous, so neither is offered. */
function link(actor:Combatant,sourceId:string):{readonly id:string}|undefined{
 const usage=compiledUses(sourceId)[0]?.usage;
 if(usage==='held shield')return heldShield(actor,sourceId)?{id:'shield:'+sourceId}:undefined;
 const found=usage===wieldedUsage?wielded(actor,sourceId):links(actor,sourceId);
 return found.length===1?found[0]:undefined;
}
/** The shield this is, in hand and unbroken. */
function heldShield(actor:Combatant,sourceId:string):boolean{
 const s=actor.shield;
 return actor.side==='pc'&&!actor.masterCombatantId&&s?.equipmentSourceId===sourceId&&s.name===lookupEquipment(sourceId)?.n&&actor.shieldHeld===true&&s.currentHp>(s.brokenThreshold??Math.floor(s.maxHp/2));
}
/** An empty hand, or a loaded gun, when the use calls for one. */
const prepared=(actor:Combatant,u:CompiledUse)=>u.requires===undefined||(u.requires==='self:free-hand'?availableHands(actor)>0:wielded(actor,u.sourceId).some(w=>w.loaded!==false));
/** The actor's cooldown ledger persists across encounters and is cleared by
 * committed daily preparations. A key names one physical item and one use. */
const useKey=(id:string,u:CompiledUse)=>'worn-item:'+JSON.stringify([id,u.sharedLimit??u.id]);
const untilPreparations=Number.MAX_SAFE_INTEGER;
export const WORN_USE_SPEND='resource.worn-item-use';
const itemReady=(actor:Combatant,u:CompiledUse,key:string,now:number|undefined)=>u.every==='day'?actor.daily?.actionReadyAt?.[key]===undefined:absoluteActionReady(actor.daily,key,now,u.every!,true);
const oneMoreUse=(actor:Combatant,u:CompiledUse,key:string)=>actor.side==='pc'&&!actor.masterCombatantId&&u.invested&&(u.every==='day'||typeof u.every==='number'&&u.every<=86400)&&oneMoreActivationReady(actor,lookupEquipment(u.sourceId)?.l,key);
function ready(actor:Combatant,u:CompiledUse,now:number|undefined){
 const item=prepared(actor,u)?link(actor,u.sourceId):undefined;
 if(!item||u.every===undefined)return item;
 const key=useKey(item.id,u);
 return itemReady(actor,u,key,now)||oneMoreUse(actor,u,key)?item:undefined;
}
function spent(before:Combatant,u:CompiledUse,itemId:string,now:number|undefined):Combatant{
 // The shot leaves the gun empty.
 const actor=u.requires==='item:loaded'?{...before,weapons:before.weapons.map(w=>w.id===itemId&&w.reload>0?{...w,loaded:false}:w)}:before;
 // Without a clock a timed use waits for daily preparations rather than renew early.
 if(u.every===undefined)return actor;
 const key=useKey(itemId,u),daily=itemReady(actor,u,key,now)?actor.daily:spendOneMoreActivation(actor.daily);
 return {...actor,turnSourceUses:[...actor.turnSourceUses??[],key],daily:{...daily,actionReadyAt:{...daily?.actionReadyAt,[key]:u.every==='day'||now===undefined?untilPreparations:now+u.every}}};
}
/** Every creature the activation benefits now. Nobody is chosen: it reaches the
 * user, or all the allies the text names who can perceive it. */
function benefiting(state:readonly Combatant[],a:Combatant,u:CompiledUse,g:StrikeGeometry):Combatant[]{
 const r=u.benefit!.recipients;
 if(r.to!=='allies')return [a];
 const area=resolveSpellArea({targetType:'emanation',rangeFt:r.areaFt,areaRadiusFt:r.areaFt},a,undefined,r.areaFt,g.encounter,g.tileMap,true),sense=r.sense??(u.traits.includes('visual')?'see':u.traits.includes('auditory')?'hear':undefined);
 return area?spellAreaTargets(area,state,a.id,r.self).filter(c=>c.side===a.side&&!c.mergedFamiliar&&!c.masterCombatantId&&!c.immunities?.some(i=>u.traits.includes(i.toLowerCase()))&&
  (c.id===a.id||sense===undefined||(sense==='see'?visualOriginVisible(c,a,state,g):!c.conditions.some(x=>x.name==='Deafened')))):[];
}
/** Whether this use can affect this creature now. Payment also checks that the
 * use is ready; the effect stage runs after it was spent. */
export function wornUseEligible(state:readonly Combatant[],originId:string,targetId:string,actionId:string,g?:Row):boolean{
 const u=byId.get(actionId),a=state.find(c=>c.id===originId),t=state.find(c=>c.id===targetId);
 if(!u||!a||!t||g&&g.turnOwnerId!==a.id||!link(a,u.sourceId)||cannotAct(a)||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))||gearAbsorbed(a)||combatActionRestrictions(a,{id:u.id,traits:useTraits(u)}).length)return false;
 if(u.benefit?.recipients.to==='ally')return a.id!==t.id&&a.side===t.side&&!t.defeated&&!t.mergedFamiliar&&withinCreatureReach(a,t,u.benefit.recipients.rangeFt);
 if(u.benefit)return a.id===t.id&&(!g?.encounter||!g.tileMap||benefiting(state,a,u,g as StrikeGeometry).length>0);
 if(u.surge)return a.id===t.id;
 if(u.restore)return a.id===t.id&&!t.immunities?.includes('healing');
 if(u.timed)return a.id===t.id&&!!wornItemGrant(u.sourceId,g?.nowSeconds,a.id);
 if(t.side==='enemy'||t.defeated||t.mergedFamiliar||!withinCreatureReach(a,t,5)||a.id!==t.id&&!!g?.tileMap&&checkCreatureLine(a,t,g.tileMap,5,true).blocked)return false;
 return u.heal?!t.immunities?.includes('healing')&&vitalityEffectMode('vitality',t,true)==='heal':!t.masterCombatantId&&!t.immunities?.some(i=>u.traits.includes(i.toLowerCase()));
}
export function wornUseIssue(state:readonly Combatant[],actorId:string,targetId:string,actionId:string,g?:StrikeGeometry):string|undefined{
 const a=state.find(c=>c.id===actorId),u=byId.get(actionId);
 if(!a||!g||!u||!ready(a,u,g.nowSeconds))return u?.surge?'Requires the wielded weapon, ready to activate, on your turn':'Requires an unused worn item on your turn';
 if(!wornUseEligible(state,actorId,targetId,actionId,g))return u.surge?'Requires the wielder on their turn':u.benefit?u.benefit.recipients.to==='ally'?'Requires an ally within '+u.benefit.recipients.rangeFt+' feet, on your turn':'Requires someone who can benefit, on your turn':u.timed?'Requires the wearer as target on your turn':u.heal?'Requires a willing living adjacent ally on your turn':'Requires a willing creature within reach on your turn';
}
const saves=new Map(allCompiledUses.filter(u=>u.kind==='action'&&u.save).map(u=>[u.id,u]));
/** "The last action you took this turn was to Cast a Spell from the wand": enemies who fail a Will save are fascinated.
 * Mid-fight they have been threatened, so their +4 circumstance bonus is taken off the DC. */
const SPOTLIGHT='/use:spotlight';
function spotlight(actor:Combatant,paid=false):{use:CompiledUse;itemId:string}|undefined{
 const id=(paid?actor.castBeforeThisAction??actor.mostRecentAction:actor.mostRecentAction)?.wandItemId,item=id===undefined||actor.side!=='pc'||actor.masterCombatantId?undefined:actor.carriedItems?.find(i=>i.id===id&&!i.borrowed),sourceId=item?.wand?.equipmentSourceId;
 if(!item||!sourceId||!inscriptionOf(sourceId)?.spotlight||!actor.heldItemHands?.[item.id]||!actor.spellcasters?.length)return;
 const fascinated={name:'Fascinated',durationRounds:2,sustainRounds:10,expiresOn:'caster',expiresAt:'end'},none={damageMultiplier:0,conditions:[]},drawn={damageMultiplier:0,conditions:[fascinated]};
 return {itemId:item.id,use:{id:sourceId+SPOTLIGHT,sourceId,name:'Spotlight',kind:'action',cost:1,traits:['emotion','light','manipulate','mental','visual'],invested:false,usage:'held-in-one-hand',
  save:{save:'will',dc:classOrSpellDC({...actor,classDC:0})-4,target:{kind:'area',shape:'emanation',rangeFt:30,sizeFt:30,includeOrigin:false},damage:[],hostileOnly:true,outcomes:{criticalSuccess:none,success:none,failure:drawn,criticalFailure:drawn}}}};
}
/** The save activities of what the actor wears or holds. */
export function wornSaveUses(actor:Combatant,now:number|undefined):{use:CompiledUse;itemId:string;ready:boolean}[]{
 if(gearAbsorbed(actor))return [];
 const lit=spotlight(actor);
 return [...saves.values()].flatMap(use=>{const item=link(actor,use.sourceId);return item?[{use,itemId:item.id,ready:!!ready(actor,use,now)}]:[];}).concat(lit?[{...lit,ready:true}]:[]);
}
/** The actor after such a use, or nothing when it is no longer theirs to use. */
export function spendWornSaveUse(actor:Combatant,useId:string,itemId:string,now:number|undefined):Combatant|undefined{
 const lit=useId.endsWith(SPOTLIGHT)?spotlight(actor,true):undefined;
 if(lit)return lit.use.id===useId&&lit.itemId===itemId?actor:undefined;
 const use=saves.get(useId);
 return use&&ready(actor,use,now)?.id===itemId?spent(actor,use,itemId,now):undefined;
}
export function wornUsePayment(actor:Combatant,definition:ActionDefinition,transactionId:string,now?:number):StateChange{
 const u=byId.get(definition.id),item=u&&ready(actor,u,now);
 if(!item)throw Error('Worn item use unavailable');
 return {id:transactionId+':item-use',type:WORN_USE_SPEND,entityId:actor.id,source:definition.source,data:{itemId:item.id,actionId:definition.id,transactionId}};
}
export function applyWornUseSpend(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const a=state.find(c=>c.id===change.entityId),u=byId.get(String(change.data.actionId)),item=a&&u&&ready(a,u,g?.nowSeconds);
 if(!a||!u||!item||g?.turnOwnerId!==a.id||change.source.kind!=='item'||change.source.id!==u.sourceId||
  change.data.itemId!==item.id||typeof change.data.transactionId!=='string'||change.id!==change.data.transactionId+':item-use')throw Error('Unbound worn item use');
 return state.map(c=>c.id===a.id?spent(a,u,item.id,g.nowSeconds):c);
}
/** It changes only the user, or whoever the user's own area reaches. */
const ofTheUser=(u:CompiledUse|undefined)=>!!(u?.timed??u?.benefit??u?.surge??u?.restore);
const onAlly=(u:CompiledUse|undefined)=>u?.benefit?.recipients.to==='ally';
/** The user's own timed grant, such as a Speed bonus or darkvision, or a
 * timed benefit for the user or allies. */
export function createWornTimedGrantHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const bound=(state:readonly Combatant[],actorId:string,targetId:string|undefined,actionId:string)=>targetId!==undefined&&(onAlly(byId.get(actionId))||targetId===actorId)&&ofTheUser(byId.get(actionId))&&wornUseEligible(state,actorId,targetId,actionId,g);
 return {type:WORN_TIMED_GRANT,targetScoped:true,
  validate(state,i){return bound(state,i.action.context.actorId,i.targetId,i.action.definition.id)?[]:[{code:'worn-grant-unavailable',ruleId:i.effect.id,message:'Requires the wearer on their turn'}];},
  begin(state,i){
   const actorId=i.action.context.actorId;
   if(!bound(state,actorId,i.targetId,i.action.definition.id))throw Error('Unbound worn item grant');
   return {status:'continue',events:[],trace:[],changes:[{id:i.occurrenceId+':grant',type:WORN_TIMED_GRANT,entityId:actorId,source:i.action.definition.source,data:{actionId:i.action.definition.id,...(onAlly(byId.get(i.action.definition.id))?{targetId:i.targetId!}:{})}}]};
  }};
}
export function applyWornTimedGrant(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const actionId=String(change.data.actionId),u=byId.get(actionId);
 if(!g||!u||!ofTheUser(u)||change.source.id!==u.sourceId||!wornUseEligible(state,change.entityId,onAlly(u)?String(change.data.targetId):change.entityId,actionId,g))throw Error('Unbound worn item grant');
 if(u.restore){
  const {eases}=u.restore;
  return state.map(c=>c.id!==change.entityId?c:{...c,conditions:c.conditions.flatMap(k=>!eases.includes(k.name)?[k]:(k.value??1)>1?[{...k,value:k.value!-1}]:[])});
 }
 if(u.surge){
  const actor=state.find(c=>c.id===change.entityId)!,weapon=wielded(actor,u.sourceId)[0];
  return state.map(c=>c!==actor?c:{...c,conditions:[...c.conditions.filter(k=>!(isSurge(k)&&k.weaponId===weapon.id)),surgeMarker(c.id,weapon)]});
 }
 if(u.benefit){
  const {grants,until}=u.benefit,seconds=until==='start-of-next-turn'?6:u.benefit.seconds,duration=seconds===undefined?{kind:'next-turn-boundary' as const,subject:'origin' as const,boundary:'end' as const}:{kind:'origin-start-or-elapsed' as const,seconds,rounds:seconds/6};
  // Each activation is a source of its own, so using it again renews it.
  const definition={source:{...change.source,id:u.id,origin:'worn-item:'+u.sourceId},duration,members:grants.flatMap((grant,i)=>membersOf(u.id,grant,i))};
  const chosen=onAlly(u)?state.filter(c=>c.id===change.data.targetId):benefiting(state,state.find(c=>c.id===change.entityId)!,u,g);
  // Whoever had it from this user loses it first.
  const before=!u.benefit.replaces?state:state.map(c=>{
   const mine=c.compiledEffects?.groups.filter(x=>x.sourceId===u.id&&x.ownerId===change.entityId)??[];
   return mine.length?{...c,compiledEffects:mine.reduce((live,x)=>removeCompiledEffect(live,x.id,change.entityId).state,c.compiledEffects!)}:c;
  });
  return chosen.reduce((s,c)=>applyLiveCompiledEffect(s,definition,{id:JSON.stringify([change.id,c.id]),originId:change.entityId,recipientId:c.id,encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds}),[...before]);
 }
 const timed=u.timed!,grant=wornItemGrant(u.sourceId,g.nowSeconds,change.entityId)!,{name,sourceId,applicationId}=grant,pool=timed.initialTemporaryHp;
 const next=settleCombatConditionGrants([...state],change.entityId,[grant]).map(c=>pool&&c.id===change.entityId?grantCombatTemporaryHp(c,pool,JSON.stringify(['worn-item-temporary-hp',c.id,sourceId,applicationId]),undefined,{name,sourceId,applicationId}):c);
 return timed.waterBreathing?next.map(c=>c.id===change.entityId?reconcileAquaticBreath(c,g.tileMap):c):next;
}
export function wornUseOptions(actor:Combatant,now?:number){
 return uses.flatMap(u=>{const item=link(actor,u.sourceId);return item?[{id:u.id,name:itemName(u)??u.name,activationName:u.name,oneMore:u.every!==undefined&&!!ready(actor,u,now)&&!itemReady(actor,u,useKey(item.id,u),now),selfOnly:ofTheUser(u)&&!onAlly(u),itemId:item.id,cost:u.cost as 1|2|3,ready:!!ready(actor,u,now),sourceId:u.sourceId}]:[];});
}
export function wornUseRequest(id:string,actorId:string,targetId:string,activationId:string):ActionRequest{
 return {id,actorId,actionId:activationId,targetIds:[targetId]};
}

/** A worn item that turns aside an ordinary ranged weapon hit. */
export const MISSILE_DEFLECTION_ACTION='reaction:missile-deflection';
export const WORN_REACTION_SPEND='strike.worn-item-reaction';
const missileAction={id:MISSILE_DEFLECTION_ACTION,traits:['manipulate']};
const deflections=allCompiledUses.filter(u=>u.deflect);
/** The one the wearer would use. Copies do the same, so a use that returns in
 * minutes goes before one that waits for tomorrow. */
const deflection=(actor:Combatant,now:number|undefined)=>[...deflections].sort((a,b)=>Number(a.every==='day')-Number(b.every==='day')).find(u=>ready(actor,u,now));
export function missileDeflectionReady(actor:Combatant,now?:number){
 return !!deflection(actor,now)&&!actor.defeated&&!cannotAct(actor)&&
  !actor.conditions.some(c=>['Grabbed','Confused','Controlled','Off-Guard'].includes(c.name))&&combatReactionEligible(actor,missileAction);
}
export function missileDeflectionPayment(actor:Combatant,eventId:string,now?:number):StateChange{
 const u=deflection(actor,now),item=u&&ready(actor,u,now);
 if(!item||!missileDeflectionReady(actor,now))throw Error('Missile deflection unavailable');
 return {id:JSON.stringify([eventId,actor.id,MISSILE_DEFLECTION_ACTION])+':spend',type:WORN_REACTION_SPEND,entityId:actor.id,
  source:{id:u.sourceId,name:u.name,kind:'item'},data:{itemId:item.id,eventId,...(now===undefined?{}:{nowSeconds:now})}};
}
export function applyWornReactionSpend(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(a=>a.id===change.entityId),d=change.data,now=typeof d.nowSeconds==='number'?d.nowSeconds:undefined;
 if(!actor||!missileDeflectionReady(actor,now)||typeof d.eventId!=='string'||!d.eventId.endsWith(':window:check.degree:reactive-shield')||
  JSON.stringify(missileDeflectionPayment(actor,d.eventId,now))!==JSON.stringify(change))throw Error('Unbound worn reaction debit');
 const used=spent(actor,deflection(actor,now)!,String(d.itemId),now),paid=spendCombatReaction(actor,missileAction);
 return state.map(a=>a.id===actor.id?{...paid,daily:used.daily}:a);
}

/** Free activations that join a Feint rather than take an action of their own.
 * The shield must be held, raised and unbroken. */
export function raisedSkillActivation(actor:Combatant,action:string){
 const shield=actor.shield,u=action==='feint'?compiledUses(shield?.equipmentSourceId).find(x=>x.feint):undefined;
 if(!u||itemName(u)!==shield!.name||actor.shieldHeld!==true||
   shield!.currentHp<=(shield!.brokenThreshold??Math.floor(shield!.maxHp/2))||!actor.conditions.some(c=>c.name==='Shield Raised')||
   gearAbsorbed(actor)||combatActionRestrictions(actor,{id:u.id,traits:[...u.traits]}).length)return;
 const key='worn-shield:'+u.sourceId+':'+action;
 if(actor.daily?.actionReadyAt?.[key]!==undefined)return;
 return {key,name:u.name,condition:u.feint!.condition};
}
