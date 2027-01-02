import {rollSkillDie} from '../combat/attackMisfortune';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import type {Combatant,GridTile,WeaponAttack} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {hasCondition} from '../combat/conditionState';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {findPreparedAider} from './preparedAid';
import {ordinaryDemoralizeEligible,ordinaryDemoralizeTarget,resolveDemoralizeCheck,settleDemoralize} from './combatDemoralize';

export const RACONTEUR_DEMORALIZE='actions:RADNqsvAt4gP9FOX';
/** Crossbow Terror (Archer 6): the same with a crossbow alone, at +2 once a crossbow Strike has hit this turn. */
export const CROSSBOW_TERROR='feats:Xhphe5Lsa4kuU4RG';
export const isReloadDemoralize=(id:string)=>id===RACONTEUR_DEMORALIZE||id===CROSSBOW_TERROR;
const sources={[RACONTEUR_DEMORALIZE]:{id:RACONTEUR_DEMORALIZE,kind:'feat',name:"Raconteur's Reload (Demoralize)"},[CROSSBOW_TERROR]:{id:CROSSBOW_TERROR,kind:'feat',name:'Crossbow Terror'}} as const;
export const hasCrossbowTerror=(actor:Combatant)=>actor.side==='pc'&&!actor.masterCombatantId&&actor.level>=6&&!!ownedArchetypeGrant(actor,'archerWeapons')&&ownsPublishedFeat(actor,CROSSBOW_TERROR,['Archetype']);
/** Whether this actor may reload this weapon that way. */
export const ownsReloadDemoralize=(actor:Combatant,id:string,weapon:WeaponAttack|undefined)=>id===CROSSBOW_TERROR?weapon?.group==='crossbow'&&hasCrossbowTerror(actor):
 !!weapon&&['firearm','crossbow'].includes(weapon.group)&&hasRaconteurReload(actor);
/** A crossbow hit is remembered for the turn. */
export const marksCrossbowHit=(actor:Combatant,weapon:WeaponAttack)=>weapon.isRanged&&weapon.group==='crossbow'&&hasCrossbowTerror(actor)&&!actor.turnSourceUses?.includes(CROSSBOW_TERROR);
const hitBonus=(actor:Combatant,id:string)=>id===CROSSBOW_TERROR&&actor.turnSourceUses?.includes(CROSSBOW_TERROR)?2:0;
export function hasRaconteurReload(actor:Combatant){
 return actor.side==='pc'&&actor.className==='Gunslinger'&&!actor.masterCombatantId&&ownsClassChoice(actor,{className:'Gunslinger',level:1,parentId:'class-features:LDqVxLKrwEqSegiu',choiceId:'class-features:qRLRrHf0kzaJ7xt0',action:{id:RACONTEUR_DEMORALIZE,cost:1}});
}
function canDemoralize(state:readonly Combatant[],actor:Combatant,target:Combatant){
 return (hasRaconteurReload(actor)||hasCrossbowTerror(actor))&&target.side==='enemy'&&ordinaryDemoralizeEligible(actor,target)&&
  !findPreparedAider(state,actor,'intimidation')&&!hasCondition(actor,'Aided')&&!hasCondition(actor,'Guidance');
}
export function raconteurTargetEligible(state:readonly Combatant[],actor:Combatant,target:Combatant|undefined,tiles:Map<string,GridTile>){
 return !!target&&canDemoralize(state,actor,target)&&ordinaryDemoralizeTarget(actor,target,tiles);
}
/** Post-reload subordinate check. The equipment owner still supplies the
 * action cost, acquisition and trigger. The shared Demoralize owner settles it. */
export function raconteurDemoralizeChange(state:readonly Combatant[],actorId:string,targetId:string,tiles:Map<string,GridTile>,id:string,roll:DieRoller,actionId:string=RACONTEUR_DEMORALIZE){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!actor||!target||!raconteurTargetEligible(state,actor,target,tiles))return;
 const natural=rollSkillDie(actor,sides=>checkedDie(roll,sides)),check=resolveDemoralizeCheck(state,actor,target,()=>natural,hitBonus(actor,actionId));
 const change:StateChange={id,type:'equipment.raconteur-demoralize',entityId:actorId,source:actionId===CROSSBOW_TERROR?sources[CROSSBOW_TERROR]:sources[RACONTEUR_DEMORALIZE],data:{targetId,natural}};
 return {change,check};
}
export function applyRaconteurDemoralizeChange(state:readonly Combatant[],change:StateChange){
 const actor=state.find(c=>c.id===change.entityId),target=state.find(c=>c.id===change.data.targetId);
 const natural=change.data.natural;
 if(!isReloadDemoralize(change.source.id)||!actor||!target||typeof natural!=='number'||!canDemoralize(state,actor,target))throw Error('Invalid Raconteur Demoralize receipt');
 return settleDemoralize(state,actor.id,target.id,natural,change.id,hitBonus(actor,change.source.id)).state;
}
