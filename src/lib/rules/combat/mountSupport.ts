import type {Combatant} from '../../../types/pf2e';
import {creatureDistanceFt} from './gridGeometry';

export function legchairCover(party:readonly Combatant[],ownerId:string){
  return party.some(c=>c.masterCombatantId===ownerId && c.supportBenefitActive &&
    !c.defeated && c.supportEffectKey==='legchair_cover');
}

// Keep each bird's marks with its Support action until its owner's next turn.
export function recordScreech(party:Combatant[],ownerId:string,target:Combatant){
  return party.map(c=>{
    if(c.masterCombatantId!==ownerId || !c.supportBenefitActive || c.defeated ||
      c.supportEffectKey!=='terror_bird_screech' || c.screechTargetIds?.includes(target.id) ||
      creatureDistanceFt(c,target)>5)return c;
    return {...c,screechTargetIds:[...(c.screechTargetIds??[]),target.id]};
  });
}
