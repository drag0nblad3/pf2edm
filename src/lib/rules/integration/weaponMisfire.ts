import {ALCHEMICAL_SHOT,INSTANT_BACKUP,RISKY_RELOAD} from '../combat/loadedShot';
import type {Combatant,ConsumableItem,WeaponAttack} from '../../../types/pf2e';
import type {ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {equipWeapon,weaponHands,weaponHeld} from '../../playerEquipmentRules';
import {withoutLapsedParries} from '../../playerRules';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {checkCreatureLine} from '../combat/visibility';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {applyCombatDamage} from './combatDamage';
export {ALCHEMICAL_SHOT,INSTANT_BACKUP,RISKY_RELOAD};

/** A misfired weapon is jammed: it cannot fire or be reloaded until an
 * Interact clears it. The shot in it is spent. */
export const STRIKE_MISFIRE='strike.misfire';
export const MISFIRE_WINDOW='misfire';

const gun=(w:WeaponAttack|undefined)=>!!w&&w.isRanged&&['firearm','crossbow'].includes(w.group);
export const isFirearm=(w:WeaponAttack|undefined)=>gun(w)&&w!.group==='firearm';

/** Bombs an Alchemical Shot can use up: their damage type goes to the shot. */
export const pourableBombs=(actor:Combatant):ConsumableItem[]=>
 (actor.consumables??[]).filter(i=>i.category==='bomb'&&!!i.damageType&&i.quantity>i.usedThisSession);
export function pourBombIssue(actor:Combatant,weapon:WeaponAttack|undefined,bombId:unknown):string|undefined{
 if(actor.side!=='pc'||!ownsPublishedFeat(actor,ALCHEMICAL_SHOT))return 'Acquired Alchemical Shot required';
 if(!weapon||!gun(weapon)||!weaponHeld(actor,weapon))return 'Wield a firearm or crossbow';
 if(weapon.jammed)return 'The weapon is jammed';
 if(weapon.reload>0&&weapon.loaded===false)return 'The weapon must be loaded';
 return pourableBombs(actor).some(b=>b.id===bombId)?undefined:'Choose an alchemical bomb you carry';
}
export function pourBomb(actor:Combatant,weaponId:string,bombId:string):Combatant{
 const issue=pourBombIssue(actor,actor.weapons.find(w=>w.id===weaponId),bombId);
 if(issue)throw Error(issue);
 const bomb=pourableBombs(actor).find(b=>b.id===bombId)!,level=bomb.itemLevel??0;
 return {...actor,consumables:actor.consumables!.map(i=>i.id===bombId?{...i,usedThisSession:i.usedThisSession+1}:i),
  weapons:actor.weapons.map(w=>w.id===weaponId?{...w,bombMix:{name:bomb.name,damageType:bomb.damageType!.toLowerCase(),dice:level>=17?3:level>=11?2:1}}:w)};
}
export function clearMisfire(actor:Combatant,weapon:WeaponAttack|undefined):Combatant|undefined{
 if(!weapon?.jammed||!weaponHeld(actor,weapon))return;
 return {...actor,weapons:actor.weapons.map(w=>{if(w.id!==weapon.id)return w;const {jammed:_cleared,...rest}=w;return rest;})};
}
/** A failed Risky Reload or Alchemical Shot. The bomb also burns the shooter. */
export function misfireChange(id:string,actorId:string,weapon:WeaponAttack,roll:(sides:number)=>number):StateChange{
 const mix=weapon.bombMix;
 return {id,type:STRIKE_MISFIRE,entityId:actorId,source:mix?{id:ALCHEMICAL_SHOT,kind:'feat',name:'Alchemical Shot'}:{id:RISKY_RELOAD,kind:'feat',name:'Risky Reload'},
  data:{weaponId:weapon.id,weaponName:weapon.name,...(mix?{damage:roll(6),damageType:mix.damageType}:{})}};
}
export function applyMisfire(state:readonly Combatant[],change:StateChange,geometry?:StrikeGeometry):Combatant[]{
 const {weaponId,damage,damageType}=change.data,actor=state.find(c=>c.id===change.entityId);
 if(!actor||!gun(actor.weapons.find(w=>w.id===weaponId)))throw Error('Misfiring weapon unavailable');
 const jammed=state.map(c=>c.id===actor.id?{...c,weapons:c.weapons.map(w=>w.id===weaponId?{...w,jammed:true as const,...(w.reload>0?{loaded:false}:{})}:w)}:c);
 if(damage===undefined)return jammed;
 if(!Number.isSafeInteger(damage)||Number(damage)<1||Number(damage)>6||typeof damageType!=='string')throw Error('Invalid misfire damage');
 return applyCombatDamage(jammed,{targetId:actor.id,rawDamage:Number(damage),damageType,extra:{magical:false,damageSource:{magical:false}}},geometry?.turnOwnerId,()=>{throw Error('Misfire damage rolls no more dice');}).state;
}

/** Instant Backup: let go of the misfired weapon and draw another that needs
 * no more hands. One choice for each weapon that could be drawn. */
function backups(actor:Combatant|undefined,weaponId:unknown){
 const spent=actor?.weapons.find(w=>w.id===weaponId);
 if(!actor||!spent||!isFirearm(spent)||!spent.jammed||actor.side!=='pc'||actor.defeated||actor.currentHp<=0||!ownsPublishedFeat(actor,INSTANT_BACKUP)||
  cannotAct(actor)||hasCondition(actor,'Confused')||hasCondition(actor,'Restrained')||!combatReactionEligible(actor,{id:INSTANT_BACKUP,traits:['gunslinger','manipulate']}))return [];
 const released=equipWeapon(actor,spent,false);
 if(!released)return [];
 const empty={...actor,...released};
 return actor.weapons.flatMap(w=>{
  if(w.id===spent.id||weaponHands(w)<1||weaponHands(w)>weaponHands(spent))return [];
  const drawn=equipWeapon(empty,w,true);
  return drawn?[{weapon:w,next:{...empty,...drawn}}]:[];
 });
}
export function misfireChoices(state:readonly Combatant[],e:RuleEvent,g:StrikeGeometry):ReactionChoice[]{
 if(e.data.window!==MISFIRE_WINDOW)return [];
 const actor=state.find(c=>c.id===e.actorId),options=backups(actor,e.data.weaponId);
 // Drawing is a manipulate action. While someone could interrupt it, this window cannot settle that response.
 if(!actor||!options.length||reactiveStrikeCandidates(actor,actor,state,'manipulate',(r,p)=>!checkCreatureLine(r,{...actor,...p},g.tileMap).blocked,g).length)return [];
 return options.map(o=>({id:JSON.stringify([e.id,actor.id,INSTANT_BACKUP,o.weapon.id]),eventId:e.id,reactorId:actor.id,actionId:INSTANT_BACKUP}));
}
export function backupChange(choice:ReactionChoice,e:RuleEvent):StateChange{
 const [,,,drawId]=JSON.parse(choice.id) as string[];
 return {id:choice.id+':draw',type:'strike.instant-backup',entityId:choice.reactorId,source:{id:INSTANT_BACKUP,kind:'feat',name:'Instant Backup'},data:{weaponId:e.data.weaponId,drawId}};
}
export function applyBackup(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),plan=backups(actor,change.data.weaponId).find(o=>o.weapon.id===change.data.drawId);
 if(!actor||!plan)throw Error('Instant Backup unavailable');
 return state.map(c=>c.id===actor.id?withoutLapsedParries(spendCombatReaction(plan.next,{id:INSTANT_BACKUP,traits:['gunslinger','manipulate']})):c);
}
