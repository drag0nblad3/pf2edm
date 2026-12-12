import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition} from '../core/contracts';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {getClassWeaponRank,getWeaponSpecializationBonus} from '../../pf2eClassProgression';
import {conditionTransition} from './conditionTransitionDefinitions';
import {grantCombatTemporaryHp,expireCombatTemporaryHp} from './combatTemporaryHp';

export const enter='actions:djULKW76BbSoN3zb',invoke='feats:EEtezGRTZSHayQDR',dismiss=enter+':dismiss';
const trance='Spirit Trance',offense='Invoke Offense',lock='Spirit Trance Recovery';
const weaponId='unarmed:'+invoke;
const definitions:readonly [string,string,string[]][]=[
 [enter,'Enter Spirit Trance',['concentrate','divine','mental']],
 [invoke,offense,['morph','spirit']],
 [dismiss,'Dismiss Spirit Trance',['concentrate']],
];
export const tranceActions=definitions.map(([id,name,traits]):ActionDefinition=>{
 return {id,source:{id,name,kind:'feat'},automation:'automated',
  traits:{action:traits.map(id=>({id}))},costs:[{id:id+':cost',resource:'actions',amount:1}],
  target:{kind:'self',min:0,max:0},effects:[conditionTransition(id+':effect',id===dismiss?
    {operation:'remove',names:[trance,offense]}:{operation:'apply',name:id===enter?trance:offense,rounds:10})]};
});
function marker(a:Combatant){
 return a.conditions.find(c=>c.name===trance&&c.sourceId===enter&&c.applicationId&&c.expiresOnId===a.id&&c.expiresAt==='start'&&(c.durationRounds??0)>0);
}
export function inSpiritTrance(a:Combatant){
 return !!marker(a)&&!!ownedArchetypeGrant(a,'invoker')&&!a.defeated&&!a.conditions.some(c=>c.name==='Unconscious');
}
function spiritWeapon(a:Combatant):WeaponAttack|undefined{
 const stats=a.playerAttributes;
 if(!stats||!Number.isSafeInteger(stats.str)||!Number.isSafeInteger(stats.dex)||!a.className)return;
 const rank=getClassWeaponRank(a.className,a.level,'unarmed','brawling',undefined,a.playerSubclass);
 if(!rank)return;
 const attackAttribute=stats.dex>stats.str?'dex':'str';
 const striking=a.level>=20?3:a.level>=12?2:a.level>=5?1:0;
 return {id:weaponId,name:offense,group:'brawling',weaponCategory:'unarmed',attackAttribute,
  attackBonus:stats[attackAttribute]+a.level+rank,potency:0,striking,damageDice:1+striking,damageDie:8,
  damageBonus:stats.str+getWeaponSpecializationBonus(a.className,a.level,rank),damageType:'spirit',
  propertyRunes:[],damageSourceInventory:{materials:[],propertyRunesKnown:true},isRanged:false,reachFt:5,
  reload:0,loaded:true,handsRequired:0,attackHands:0,traits:['unarmed','agile','finesse','magical']};
}
export function tranceAvailable(a:Combatant,id:string){
 if(!ownedArchetypeGrant(a,'invoker')||a.defeated||a.currentHp<=0||
    a.conditions.some(c=>['Fleeing','Confused','Controlled','Unconscious'].includes(c.name)))return false;
 if(id===enter)return Number.isSafeInteger(a.conMod)&&!a.conditions.some(c=>c.name===trance||c.name===lock);
 if(!inSpiritTrance(a))return false;
 return id===dismiss||id===invoke&&!!ownedArchetypeGrant(a,'invokeOffense')&&!!spiritWeapon(a)&&
   !a.conditions.some(c=>c.name===offense);
}
export function bindTranceAction(a:Combatant,id:string,applicationId:string):Combatant{
 if(id===enter){
  const ref={name:trance,sourceId:enter,applicationId} as const;
  const conditions:Combatant["conditions"]=a.conditions.map(c=>c.name===trance?{...c,...ref}:c);
  return grantCombatTemporaryHp({...a,conditions},Math.max(0,a.level+a.conMod!),enter,undefined,ref);
 }
 if(id!==invoke)return a;
 const parent=marker(a)!,weapon=spiritWeapon(a)!;
 const conditions:Combatant["conditions"]=a.conditions.map(c=>c.name===offense?{...c,sourceId:invoke,applicationId,
  expiresWithCondition:{name:trance,sourceId:enter,applicationId:parent.applicationId!}}:c);
 return {...a,conditions,weapons:[...a.weapons.filter(w=>w.id!==weaponId),weapon]};
}
/** The recovery interval begins on exit. Only the displaced pool's owner
 * can expire it, including when a different effect replaced it mid-trance. */
export function reconcileTrance(before:Combatant,after:Combatant):Combatant{
 const previous=marker(before);
 if(!previous&&!marker(after))return after;
 if(inSpiritTrance(after)){
  if(after.conditions.some(c=>c.name===offense&&c.sourceId===invoke)&&ownedArchetypeGrant(after,'invokeOffense'))return after;
  return after.weapons?.some(w=>w.id===weaponId)?{...after,weapons:after.weapons.filter(w=>w.id!==weaponId)}:after;
 }
 const conditions=after.conditions.filter(c=>c.name!==trance&&c.name!==offense&&c.name!==lock);
 conditions.push({name:lock,sourceId:enter,durationRounds:10,expiresAt:'start',expiresOnId:after.id});
 return expireCombatTemporaryHp({...after,conditions,weapons:after.weapons.filter(w=>w.id!==weaponId)},enter);
}
