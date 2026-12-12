import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {equipWeapon,weaponHeld,weaponHands} from '../../playerEquipmentRules';
import {exclusiveScopedEffect,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';
import {manipulateThreats} from './manipulateReactionDriver';
import type {GroundGeometry} from './groundMovement';
import type {NumericModifier} from '../resolution/modifiers';

export const SPRING_THE_TRAP='actions:DFRLID6lIRw7CzOT';
export const ONE_SHOT='actions:Tlrde2xh7AhesXNB';
export const LIVING_FORTIFICATION='actions:9MJcQEMVVrmMyGyq';
export const TEN_PACES='actions:EeM0Czaep7G5ZSh5';
export const INTO_THE_FRAY='actions:Uq2qy9aGNQ5JcPI1';
const way='class-features:LDqVxLKrwEqSegiu';
const choices:Readonly<Record<string,string>>={
 [SPRING_THE_TRAP]:'class-features:YryaWAGcHeaRnXzS',
 [ONE_SHOT]:'class-features:QWXvksGJhOjXbBqi',
 [LIVING_FORTIFICATION]:'class-features:vB0yVFxJVZwalt2g',
 [TEN_PACES]:'class-features:qRLRrHf0kzaJ7xt0',
 [INTO_THE_FRAY]:'class-features:a3pSIKkDVTvvNSRO'
};
const owns=(a:Combatant,id:string)=>!!choices[id]&&ownsClassChoice(a,{className:'Gunslinger',level:1,parentId:way,choiceId:choices[id],action:{id,cost:'free'}});
/** A packed weapon must first go through ordinary retrieval; initiative
 * draws do not supply that additional action. */
function uniqueDraw(a:Combatant,predicate:(w:WeaponAttack)=>boolean){
 const candidates=a.weapons.filter(w=>predicate(w)&&!weaponHeld(a,w)&&
  !a.packedEquipmentLinks?.some(l=>l.weaponId===w.id&&!a.unpackedItemIds?.includes(l.itemId))&&!!equipWeapon(a,w,true));
 if(candidates.length!==1)return;
 const weapon=candidates[0];
 return {weapon,actor:{...a,...equipWeapon(a,weapon,true)!}};
}
const firearm=(w:WeaponAttack)=>w.isRanged&&['firearm','crossbow'].includes(w.group);
/** Encounter setup is the actual initiative event owner. Automatically take
 * the free draw only when one legal stowed weapon is unambiguous. A threatened
 * Interact or multiple possible selections needs the initiative choice UI. */
export function settleInitiativeDeed(state:readonly Combatant[],a:Combatant,g:GroundGeometry):{actor:Combatant;name:string;weapon:string}|undefined{
 const id=a.initiativeStatistic==='stealth'&&owns(a,ONE_SHOT)?ONE_SHOT:owns(a,LIVING_FORTIFICATION)?LIVING_FORTIFICATION:owns(a,TEN_PACES)?TEN_PACES:owns(a,INTO_THE_FRAY)?INTO_THE_FRAY:undefined;
 if(!id||a.defeated||a.masterCombatantId||combatActionRestrictions(a,{id:'interact',traits:['manipulate']}).length||
  actionDisruption(projectCombatConditions(a),{id:'interact',traits:['manipulate']})||manipulateThreats(state,a,g).length)return;
 const draw=uniqueDraw(a,w=>id===TEN_PACES?firearm(w)&&weaponHands(w)===1:id===INTO_THE_FRAY?w.isRanged&&weaponHands(w)===1:firearm(w));
 if(!draw)return;
 const w=draw.weapon;
 if(id===TEN_PACES)return {actor:draw.actor,name:'Ten Paces',weapon:w.name};
 if(id===INTO_THE_FRAY){
  const second=uniqueDraw(draw.actor,w=>!w.isRanged&&weaponHands(w)===1);
  return {actor:second?.actor??draw.actor,name:'Into the Fray',weapon:second?w.name+' and '+second.weapon.name:w.name};
 }
 const duration=id===ONE_SHOT?{kind:'encounter' as const,encounterId:g.encounter.id}:{kind:'turns' as const,actorId:a.id,boundary:'end' as const,remaining:1};
 return {actor:{...draw.actor,sourceScopedEffects:replaceExclusiveScopedEffect(a.sourceScopedEffects??[],a.id,id,{targetId:a.id,option:w.id,duration})},name:id===ONE_SHOT?'One Shot, One Kill':'Living Fortification',weapon:w.name};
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

/** Initiative protection lasts through the owner's first turn. The optional
 * combination-weapon draw is independent and needs weapon-mode authority. */
export function grantSpringTheTrap(actor:Combatant):Combatant{
 if(actor.side!=='pc'||actor.defeated||actor.masterCombatantId||!owns(actor,SPRING_THE_TRAP))return actor;
 return {...actor,sourceScopedEffects:replaceExclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,SPRING_THE_TRAP,{targetId:actor.id,option:'first-turn-reaction-suppression',duration:{kind:'turns',actorId:actor.id,boundary:'end',remaining:1}})};
}
export function springTrapActive(actor:Combatant,turnOwnerId:string|undefined,round:number|undefined){
 if(turnOwnerId!==actor.id||round!==1||actor.defeated||actor.masterCombatantId||!owns(actor,SPRING_THE_TRAP))return false;
 const mark=exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,SPRING_THE_TRAP);
 return !!mark&&mark.targetId===actor.id&&mark.option==='first-turn-reaction-suppression'&&mark.duration.kind==='turns'&&mark.duration.actorId===actor.id&&mark.duration.boundary==='end'&&mark.duration.remaining===1;
}
export function springTrapCheckpointIssue(actor:Combatant){
 const marks=actor.sourceScopedEffects?.filter(e=>e.sourceId===SPRING_THE_TRAP)??[];
 return marks.length&&(marks.length!==1||!springTrapActive({...actor,defeated:false},actor.id,1))?'Invalid Spring the Trap grant':undefined;
}
