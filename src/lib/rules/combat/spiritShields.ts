import type {Combatant,GridTile} from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {creatureDistanceFt,isNear} from './gridGeometry';
import {checkCreatureLine} from './visibility';

/** Shields of the Spirit (spells:ZL97DcoJ8us6EwAF, champion devotion): while
 * the champion's shield stays raised (until their next turn starts), each
 * ally in the 15-foot champion's aura gains +1 status AC, and an enemy that
 * attacks the ally takes 1d4 spirit damage per two ranks, even on a miss.
 * Security (feats:YAr465ZVQ4blqDzT) gives one ally a 1-minute companion shield
 * that works outside the aura and without a raised shield. The champion is
 * never their own ally. */
export const SHIELDS_OF_THE_SPIRIT='spells:ZL97DcoJ8us6EwAF';
export const SPIRIT_SHIELDS_MARKER='Shields of the Spirit',COMPANION_SPIRIT_SHIELD='Spirit Shield';
export const spiritShieldDice=(rank:number)=>1+Math.floor((rank-1)/2);
const auraLive=(c:Combatant)=>!!c.hasChampionsReaction&&!c.championAuraSuppressed&&!c.defeated&&!c.conditions.some(x=>x.name==='Unconscious');
/** The strongest spirit shield protecting this creature (dice of 1d4) and the champion behind it. */
export function strongestSpiritShield(target:Combatant,state:readonly Combatant[],tileMap?:Map<string,GridTile>):{dice:number;champion?:Combatant}{
 let best:{dice:number;champion?:Combatant}={dice:0};
 for(const c of state){
  if(c.id===target.id||c.side!==target.side||c.defeated)continue;
  const companion=target.conditions.find(x=>x.name===COMPANION_SPIRIT_SHIELD&&x.sourceId===c.id)?.value??0;
  const marker=c.conditions.find(x=>x.name===SPIRIT_SHIELDS_MARKER)?.value??0;
  const aura=marker>0&&c.conditions.some(x=>x.name==='Shield Raised')&&c.shieldHeld===true&&auraLive(c)&&creatureDistanceFt(c,target)<=15&&(!tileMap||!checkCreatureLine(c,target,tileMap).blocked)?marker:0;
  const dice=Math.max(companion,aura);
  if(dice>best.dice)best={dice,champion:c};
 }
 return best;
}
export const spiritShieldProtection=(target:Combatant,state:readonly Combatant[],tileMap?:Map<string,GridTile>):number=>strongestSpiritShield(target,state,tileMap).dice;

/** Both feats authorize the same ally-facing Shield Block transaction. A
 * companion shield remains linked to the caster even outside their aura. */
export function greaterSecurityProtects(owner:Combatant,ally:Combatant):boolean{
 return owner.id!==ally.id&&owner.side===ally.side&&!owner.defeated&&
  ownsReviewedClassFeat(owner,{source:'feats:3aolZmAj0ue8vc6q',name:'Greater Security',className:'champion',level:8},true)&&
  ally.conditions.some(c=>c.name===COMPANION_SPIRIT_SHIELD&&c.sourceId===owner.id&&(c.value??0)>0);
}
export function allyShieldBlockFeat(owner:Combatant,ally:Combatant):boolean{
 return greaterSecurityProtects(owner,ally)||owner.id!==ally.id&&owner.side===ally.side&&!owner.defeated&&isNear(owner,ally,5)&&
  ['champion','commander','fighter'].some(className=>ownsReviewedClassFeat(owner,{source:'feats:5vXc2s2siR1ihpBT',name:'Shield Warden',className,level:6},true));
}
