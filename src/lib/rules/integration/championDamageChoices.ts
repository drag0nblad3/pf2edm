import type {Combatant,GridTile,DamagePacket,DefensiveReactionChoice} from '../../../types/pf2e';
import {cannotAct,creatureDistanceFt,checkCreatureLine} from '../../combatEngine';
import {canOfferReaction,championReactionInRange} from '../../playerRules';
import {resolveCombatDamageMitigation} from './combatDamageMitigation';
import type {CombatDamageInput} from './combatDamageInput';
import {submergedWaterFootprint} from '../combat/waterMovement';
import {CHAMPION_REACTIONS,championHitTargetEligible,ironCommandEligible} from '../progression/champion';

/** Shared offer policy for legacy Strike and other attributed hostile damage.
 * The damage owner settles the original packets only after the response. */
export function championDamageChoices(state:readonly Combatant[],target:Combatant,enemy:Combatant,packets:DamagePacket[],tileMap:Map<string,GridTile>,context?:CombatDamageInput['extra'],isCrit=false):DefensiveReactionChoice[]{
 if(target.side==='enemy'||target.defeated||enemy.side!=='enemy'||resolveCombatDamageMitigation(state,target,{targetId:target.id,rawDamage:packets.reduce((n,p)=>n+p.amount,0),damageType:packets[0]?.type??'untyped',isCrit,extra:{...context,auraTileMap:tileMap,packets,attackerId:enemy.id,aquaticResistance:submergedWaterFootprint(target,tileMap)}}).total<=0)return [];
 return state.flatMap(c=>{
  const cause=c.championCause as keyof typeof CHAMPION_REACTIONS|undefined;
  if(c.side!=='pc'||!cause||!Object.hasOwn(CHAMPION_REACTIONS,cause)||!canOfferReaction(c)||cannotAct(c)||!championHitTargetEligible(c,target.id)||cause==='obedience'&&!ironCommandEligible(enemy))return [];
  if(!championReactionInRange(creatureDistanceFt(c,target),creatureDistanceFt(c,enemy),checkCreatureLine(c,target,tileMap).blocked,checkCreatureLine(c,enemy,tileMap).blocked))return [];
  return [{type:'champions_reaction' as const,reactorId:c.id,label:c.name+' — '+CHAMPION_REACTIONS[cause]}];
 });
}
