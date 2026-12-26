import type {Combatant,DamagePacket} from '../../../types/pf2e';
import {creatureDistanceFt} from './gridGeometry';
import type {SizeGeometry} from './sizeEffects';
import type {PutOffEffect} from './suppressedEffects';
import {checkCreatureLine} from './visibility';

/** Whether the creature behind an effect can be seen and is near enough. */
function stillReached(holder:Combatant,sourceId:string|undefined,{rangeFt}:PutOffEffect,all:readonly Combatant[],geometry?:SizeGeometry):boolean{
 const source=all.find(a=>a.id===sourceId);
 return !!source&&!source.defeated&&!holder.conditions.some(k=>k.name==='Blinded')&&!source.conditions.some(k=>k.name==='Invisible')&&
  (rangeFt===undefined||creatureDistanceFt(holder,source)<=rangeFt)&&!(geometry&&checkCreatureLine(source,holder,geometry.tileMap).blocked);
}
/** Just before these creatures' turns start: whatever was put off and no longer
 * reaches them is gone. The rest takes hold as its suppression runs out. */
export function releasePutOff(state:readonly Combatant[],ids:readonly string[],geometry?:SizeGeometry):{state:Combatant[];damage:{targetId:string;originId:string;packets:readonly DamagePacket[]}[];releasedIds:string[]}{
 const releasedIds:string[]=[],damage:{targetId:string;originId:string;packets:readonly DamagePacket[]}[]=[];
 const next=state.map(a=>!ids.includes(a.id)||!a.conditions.some(c=>c.putOff)?a:{...a,conditions:a.conditions.map(c=>{
  if(!c.putOff||c.durationRounds!==1)return c;
  releasedIds.push(a.id);
  const due=c.putOff.damage;
  if(due&&!a.defeated&&stillReached(a,due.originId,c.putOff,state,geometry))damage.push({targetId:a.id,...due});
  return {...c,suppressed:c.suppressed?.filter(k=>stillReached(a,k.sourceId,c.putOff!,state,geometry))};
 })});
 return {state:next,damage,releasedIds};
}
