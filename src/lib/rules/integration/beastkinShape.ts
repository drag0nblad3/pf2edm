import type {Combatant,WeaponAttack,AttributeKey,ProficiencyRank} from '../../../types/pf2e';
import {versatileHeritageAllowed,versatileHeritage} from '../../../data/characterBuilder/versatileHeritages';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {canConcentrateWhileRaging} from '../../playerRules';
// heritages:GAn2cdhBE9Bqa85s + actions:34E7k2YRcsOU5uyl.
// Hybrid is the natural form. Ordinary humanoid/hybrid transitions do not
// replace equipment or alter size/attributes; critter/battle forms are separate.
export function beastkinJaws(level:number,mods:Record<AttributeKey,number>,rank:ProficiencyRank,specialization:number,thief:boolean):WeaponAttack{
 const attribute=mods.dex>mods.str?'dex':'str';
 return {id:'ancestry-heritage-beastkin-jaws',name:'Beastkin Jaws',group:'brawling',weaponCategory:'unarmed',attackBonus:mods[attribute]+(rank?level+rank:0),attackAttribute:attribute,potency:0,striking:0,damageSourceInventory:{materials:[],propertyRunesKnown:true},handsRequired:0,attackHands:0,damageDice:1,damageDie:4,damageBonus:(thief?mods.dex:mods.str)+specialization,damageType:'piercing',propertyRunes:[],isRanged:false,reachFt:5,reload:0,loaded:true,traits:['agile','finesse','unarmed'],requiresBeastkinHybrid:true};
}
export function beastkinOwner(a:Partial<Combatant>):boolean{
 return a.side==='pc'&&!a.masterCombatantId&&!!a.sourceCharacterId&&!!a.playerAncestry&&versatileHeritage(a.playerHeritage??'')?.name==='Beastkin'&&versatileHeritageAllowed(a.playerAncestry,a.playerHeritage??'')&&!!a.versatileChoices?.inherentAnimal;
}
export function planBeastkinShape(state:readonly Combatant[],actorId:string,ownerId:string,form:'hybrid'|'humanoid'){
 const a=state.find(x=>x.id===actorId);
 if(!a||a.id!==ownerId||!beastkinOwner(a)||!a.beastkinForm||a.beastkinForm===form||!['hybrid','humanoid'].includes(form)||cannotAct(a)||hasCondition(a,'Confused')||hasCondition(a,'Fleeing')||!canConcentrateWhileRaging(a,['concentrate','polymorph','primal'],'beastkin:change-shape')||combatActionRestrictions(a,{id:'beastkin:change-shape',traits:['concentrate','polymorph','primal']}).length)return;
 // Ordinary changes never displace another active polymorph effect.
 if(a.conditions.some(c=>['Enlarged','Pest Form','Animal Form','Battle Form'].includes(c.name)))return;
 const debit=planCombatActionDebit(state,a.id,1);if(!debit)return;
 return applyCombatActionDebit(state,debit).map(c=>c.id===a.id?{...c,beastkinForm:form}:c);
}
