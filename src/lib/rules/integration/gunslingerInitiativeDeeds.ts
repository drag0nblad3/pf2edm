import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {equipWeapon,weaponHeld} from '../../playerEquipmentRules';
import {exclusiveScopedEffect,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';
import {manipulateThreats} from './manipulateReactionDriver';
import type {GroundGeometry} from './groundMovement';
import type {NumericModifier} from '../resolution/modifiers';

export const ONE_SHOT='actions:Tlrde2xh7AhesXNB';
export const LIVING_FORTIFICATION='actions:9MJcQEMVVrmMyGyq';
const way='class-features:LDqVxLKrwEqSegiu';
const owns=(a:Combatant,id:string)=>ownsClassChoice(a,{className:'Gunslinger',level:1,parentId:way,choiceId:id===ONE_SHOT?'class-features:QWXvksGJhOjXbBqi':'class-features:vB0yVFxJVZwalt2g',action:{id,cost:'free'}});
const firearm=(w:WeaponAttack)=>w.isRanged&&['firearm','crossbow'].includes(w.group);
/** Encounter setup is the actual initiative event owner. Automatically take
 * the free draw only when one legal stowed weapon is unambiguous. A threatened
 * Interact or multiple possible selections needs the initiative choice UI. */
export function settleInitiativeDeed(state:readonly Combatant[],a:Combatant,g:GroundGeometry):{actor:Combatant;name:string;weapon:string}|undefined{
 const id=a.initiativeStatistic==='stealth'&&owns(a,ONE_SHOT)?ONE_SHOT:owns(a,LIVING_FORTIFICATION)?LIVING_FORTIFICATION:undefined;
 if(!id||a.defeated||a.masterCombatantId||combatActionRestrictions(a,{id:'interact',traits:['manipulate']}).length||
  actionDisruption(projectCombatConditions(a),{id:'interact',traits:['manipulate']})||manipulateThreats(state,a,g).length)return;
 const candidates=a.weapons.filter(w=>firearm(w)&&!weaponHeld(a,w)&&!!equipWeapon(a,w,true));
 if(candidates.length!==1)return;
 const w=candidates[0],loadout=equipWeapon(a,w,true)!;
 const duration=id===ONE_SHOT?{kind:'encounter' as const,encounterId:g.encounter.id}:{kind:'turns' as const,actorId:a.id,boundary:'end' as const,remaining:1};
 return {actor:{...a,...loadout,sourceScopedEffects:replaceExclusiveScopedEffect(a.sourceScopedEffects??[],a.id,id,{targetId:a.id,option:w.id,duration})},name:id===ONE_SHOT?'One Shot, One Kill':'Living Fortification',weapon:w.name};
}
export function oneShotDice(a:Combatant,weapon:WeaponAttack|undefined):number{
 if(!weapon||!firearm(weapon)||!owns(a,ONE_SHOT)||a.initiativeStatistic!=='stealth')return 0;
 const mark=exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,ONE_SHOT);
 return mark?.targetId===a.id&&mark.option===weapon.id&&mark.duration.kind==='encounter'?a.level>=15?3:a.level>=9?2:1:0;
}
export function livingFortificationAC(a:Combatant):NumericModifier[]{
 if(!owns(a,LIVING_FORTIFICATION))return [];
 const mark=exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,LIVING_FORTIFICATION);
 if(!mark||mark.targetId!==a.id||mark.duration.kind!=='turns'||mark.duration.actorId!==a.id||mark.duration.boundary!=='end'||mark.duration.remaining!==1)return [];
 const w=a.weapons.find(w=>w.id===mark.option&&firearm(w)&&weaponHeld(a,w));
 return w?[{source:LIVING_FORTIFICATION,type:'circumstance',value:w.traits.some(t=>t.toLowerCase()==='parry')?2:1}]:[];
}
