import type {Combatant,WeaponAttack,WeaponGroup} from '../../../types/pf2e';
import {ownedSenseSource,publishedSenseSource} from './publishedSenseSource';
import {getLevelDC} from '../../pf2eRules';
import {creatureTemplateAdjustment,validCreatureTemplate} from '../core/creatureTemplate';
import {weaponHeld} from '../../playerEquipmentRules';

// Pinned Monster Core 2 Captain: CriticalSpecialization on item AXFxla8wvyJEQWNQ;
// the wielded Warhammer item GzJcDSaSY0Hc3CCv carries group "hammer" and
// matches the melee occurrence UrsnNeUf9Oz45ALB. The unarmed Fist is not a
// wielded weapon and has no corresponding weapon-item group.
const root='pathfinder-monster-core-2:AfubOmkdmPRctnLX';
const text='The graveknight has access to the critical specialization effects of any weapons it wields.';
const facts={baseLevel:6,weaponId:'UrsnNeUf9Oz45ALB',group:'hammer' as WeaponGroup};
export function isPublishedWeaponSpecializationRoot(id:string):boolean{
 const rows=publishedSenseSource(id)?.abilities?.filter(a=>a.slug==='graveknight-weapon-master')??[];
 return id===root&&rows.length===1&&rows[0].text===text&&rows[0].action==='passive'&&rows[0].actions===null;
}
export function publishedMonsterWeaponGroup(id:string,weaponId:string):WeaponGroup|undefined{
 if(isPublishedWeaponSpecializationRoot(id)&&weaponId===facts.weaponId)return facts.group;
}
/** Foundry NPC class DC uses the level-based DC at base level plus the
 * weak/elite adjustment. Keep this local to genuine specialization grants,
 * not an unconditional class proficiency grant on all monsters. */
export function publishedMonsterCriticalDC(actor:Combatant,weapon:WeaponAttack):number|undefined{
 const source=ownedSenseSource(actor);
 if(!source||!isPublishedWeaponSpecializationRoot(source.id)||weapon.id!==facts.weaponId||weapon.group!==facts.group||
   weapon.isRanged||weapon.damageType!=='bludgeoning'||weapon.traits.includes('unarmed')||
   actor.weapons.filter(w=>w.id===weapon.id&&w.group===facts.group).length!==1||!weaponHeld(actor,weapon))return;
 const owned=actor.abilities?.filter(a=>a.ruleSlug==='graveknight-weapon-master'&&a.type==='passive'&&a.actions==='free'&&
  a.description==='Published rule (manual unless separately automated): '+text)??[];
 const template=actor.effectiveCreatureTemplate??'none';
 if(owned.length!==1||!validCreatureTemplate(template))return;
 const adjusted=creatureTemplateAdjustment(template,facts.baseLevel);
 if(actor.level!==adjusted.level)return;
 return getLevelDC(facts.baseLevel)+adjusted.delta;
}
