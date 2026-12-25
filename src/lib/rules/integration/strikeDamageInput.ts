import type {GridTile} from '../../../types/pf2e';
import type {CombatDamageInput} from './combatDamageInput';
import type {PendingStrikeDamage} from './strikeDamageCompletion';

/** Every direct Strike damage preview and settlement describes the SAME
 * mechanical event. The phase driver supplies authoritative encounter time;
 * individual reaction windows never select their own defense inputs. */
export function strikeDamageInput(plan:PendingStrikeDamage,nowSeconds?:number,auraTileMap?:Map<string,GridTile>):CombatDamageInput{
 return {targetId:plan.targetId,rawDamage:plan.packets.reduce((n,p)=>n+p.amount,0),damageType:plan.damageType,isCrit:plan.critical,extra:{nowSeconds,auraTileMap,aquaticResistance:plan.aquaticResistance,lifelinkOwnerId:plan.lifelinkOwnerId,packets:plan.packets,persistent:plan.persistent,attackerId:plan.attackerId,physicalAttack:true,strike:true,strikeWeaponId:plan.strikeWeaponId,criticalAttack:plan.criticalAttack??plan.critical,blockHardness:plan.blockHardness,magicShieldHardness:plan.magicShieldHardness,phaseFamiliarResistance:plan.phaseFamiliarResistance,...(plan.reactionResistance!==undefined?{reactionResistance:plan.reactionResistance}:{}),...(plan.reactionResistances?.length?{reactionResistances:plan.reactionResistances}:{}),...(plan.reactionDamageIncrease!==undefined?{reactionDamageIncrease:plan.reactionDamageIncrease}:{}),nonlethal:plan.nonlethal,orcFerocity:plan.orcFerocity,damageSource:plan.damageSource,boneArmor:plan.boneArmor,sacrifice:plan.sacrifice}};
}
