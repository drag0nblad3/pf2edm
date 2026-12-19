import {equipmentUsable} from '../resolution/equipmentDurability';
import type {Combatant} from '../../../types/pf2e';
import {activeClassStance,MAGUS_HYBRID_STUDIES} from '../../earlyClassFeatures';
import {raisedShieldACBonus} from '../../playerRules';
import {hasCondition} from '../combat/conditionState';
import type {NumericModifier} from '../resolution/modifiers';

/** Native hybrid-study identity is the character's validated subclass.
 * The live stance, actual raised shield and explicit magical-effect context
 * are separate prerequisites. The save owner handles circumstance stacking. */
export function sparklingTargeSaveModifiers(actor:Combatant,magical:boolean|undefined):NumericModifier[]{
 if(magical!==true||actor.side!=='pc'||actor.masterCombatantId||actor.className!=='Magus'||
  actor.playerSubclass!=='Sparkling Targe'||MAGUS_HYBRID_STUDIES[actor.playerSubclass]?.sourceId!=='class-features:maGzhKLmgubAdUlN'||
  activeClassStance(actor)!=='Arcane Cascade')return [];
 const shield=actor.shield;
 const physical=shield&&actor.shieldHeld===true&&equipmentUsable(shield)&&hasCondition(actor,'Shield Raised')?raisedShieldACBonus(actor):0;
 const magic=hasCondition(actor,'Magic Shield')||!shield&&hasCondition(actor,'Shield Raised')?1:0;
 const value=Math.max(physical,magic);
 return value>0?[{source:'class-features:maGzhKLmgubAdUlN',type:'circumstance',value}]:[];
}
