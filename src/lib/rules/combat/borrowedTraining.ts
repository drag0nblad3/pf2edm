import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {getClassWeaponRank} from '../../pf2eClassProgression';
import {runningSpellRank} from '../imports/liveEffectRules';
import {EMBODIMENT} from '../integration/sustainedGifts';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const martialExperienceRoot={feat:'Martial Experience',sourceId:'feats:qXl2cOh3wL3QszCy'};

export const isUnarmedAttack=(w:Pick<WeaponAttack,'weaponCategory'|'traits'>):boolean=>w.weaponCategory==='unarmed'||!!w.traits?.some(t=>t.trim().toLowerCase()==='unarmed');

/** Martial Experience (Elf L5, feats:qXl2cOh3wL3QszCy): when wielding a weapon
 * you aren't proficient with, treat your level as your proficiency bonus;
 * at 11th level, become trained in all weapons (level + 2). */
export function ownsMartialExperience(actor:Pick<Combatant,'side'|'masterCombatantId'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'feats'|'level'>):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
  matchesAncestryFeat(['elf'],actor.playerAncestry,actor.playerHeritage)&&
  (ownedFixedAncestrySource(actor.feats??[],actor.level,martialExperienceRoot,revision)?.level??0)>=5;
}

/** Embodiment of Battle + Martial Experience: weapon proficiency adjustments
 * for martial or untrained weapons on top of the weapon's own baked bonus. */
export function borrowedMartialTraining(attacker:Combatant,weapon:WeaponAttack):NumericModifier[]{
 const out:NumericModifier[]=[];
 const attribute=attacker.playerAttributes?.[weapon.attackAttribute??(weapon.isRanged?'dex':'str')];
 if(weapon.weaponCategory==='martial'&&!isUnarmedAttack(weapon)&&attacker.className&&runningSpellRank(attacker,EMBODIMENT)!==undefined){
  const rank=(category:'simple'|'martial')=>getClassWeaponRank(attacker.className!.toLowerCase(),attacker.level,category,weapon.group,attacker.playerFighterWeaponGroup,attacker.playerSubclass),bonus=(r:number)=>r?attacker.level+r:0;
  // A feat may already have trained them with this weapon.
  const now=attribute===undefined?bonus(rank('martial')):weapon.attackBonus-attribute-(weapon.potency??0),value=bonus(rank('simple'))-Math.max(now,bonus(rank('martial')));
  if(value>0)out.push({source:'Embodiment of Battle (martial weapons)',type:'untyped',value});
 }
 if(!out.length&&!isUnarmedAttack(weapon)&&ownsMartialExperience(attacker)&&attribute!==undefined){
  const bakedProf=weapon.attackBonus-attribute-(weapon.potency??0);
  if(bakedProf<=0){
   const granted=attacker.level>=11?attacker.level+2:attacker.level;
   if(granted>0)out.push({source:martialExperienceRoot.sourceId,type:'untyped',value:granted});
  }
 }
 return out;
}
