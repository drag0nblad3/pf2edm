import type {Combatant} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {counteract,validCounteractTarget} from '../effects/counteract';
import {evaluateCheckDegree} from '../resolution/checks';
import {restoreExpiredSize,type SizeGeometry} from '../combat/sizeEffects';
import {combinationWeapons} from './pairedHandOwnership';

export const TRICKSTERBANE_COUNTERACT='strike.tricksterbane-counteract';
/** Only the currently implemented, source-linked size polymorphs have
 * reviewed removal authority. No inference from a shapechanger trait. */
export function tricksterbanePlan(state:readonly Combatant[],actorId:string,targetId:string,weaponIds:readonly string[]){
 const actor=state.find(a=>a.id===actorId),target=state.find(a=>a.id===targetId);
 if(!actor||!target||target.defeated||actor.side===target.side||!ownedArchetypeGrant(actor,'tricksterbane'))return;
 const pair=combinationWeapons(actor).find(p=>p.every((w,i)=>w.id===weaponIds[i]));
 const weapon=pair?.find(w=>w.weaponCategory!=='unarmed'&&!!actor.heldWeaponHands?.[w.id]);
 if(!weapon||weaponIds.length!==2||!weapon.attackAttribute)return;
 const ability=actor.playerAttributes?.[weapon.attackAttribute],cha=actor.playerAttributes?.cha;
 if(!Number.isSafeInteger(ability)||!Number.isSafeInteger(cha))return;
 const rank=weapon.attackBonus-actor.level-ability!-(weapon.potency??0);
 if(![2,4,6,8].includes(rank))return;
 const effects=target.conditions.filter(c=>c.sizeChange&&(c.name==='Enlarged'||c.name==='Shrunken'));
 if(effects.length!==1)return;
 const effect=effects[0],proof=effect.counteractTarget;
 if(!effect.sourceId||!effect.sizeChange?.originalSize||!validCounteractTarget(proof)||proof.kind!=='spell'||proof.rank<2||
    effect.sizeChange.polymorphSpellSourceId!==(effect.name==='Enlarged'?'spells:wzctak6BxOW8xvFV':'spells:PjhUmyKnq6K5uDby'))return;
 return {actor,target,effect,weaponId:weapon.id,modifier:cha!+actor.level+rank,rank:Math.ceil(actor.level/2),proof};
}
export function tricksterbaneOutcome(plan:NonNullable<ReturnType<typeof tricksterbanePlan>>,natural:number){
 if(!Number.isSafeInteger(natural)||natural<1||natural>20)throw Error('Invalid Tricksterbane die');
 const total=natural+plan.modifier,degree=evaluateCheckDegree(natural,total,plan.proof.dc);
 return {natural,total,degree,...counteract(plan.rank,plan.proof,degree)};
}
export function applyTricksterbaneChange(state:readonly Combatant[],change:StateChange,geometry?:SizeGeometry):Combatant[]{
 const d=change.data;
 if(!geometry||change.source.id!=='activity:overwhelming-combination'||typeof d.targetId!=='string'||
  !Array.isArray(d.weaponIds)||d.weaponIds.some(w=>typeof w!=='string')||typeof d.natural!=='number')throw Error('Invalid Tricksterbane receipt');
 const plan=tricksterbanePlan(state,change.entityId,d.targetId,d.weaponIds as string[]);
 if(!plan)throw Error('Tricksterbane effect or weapon evidence changed');
 const outcome=tricksterbaneOutcome(plan,d.natural);
 if(!outcome.counteracted)return [...state];
 const after={...plan.target,conditions:plan.target.conditions.filter(c=>c!==plan.effect)};
 const restored=restoreExpiredSize(plan.target,after,state,geometry);
 // A blocked natural-size placement uses the existing pending-restoration
 // lifecycle. Do not offer another counteract roll for the ended cast.
 const settled={...restored,conditions:restored.conditions.map(c=>c.sizeChange?.polymorphSpellSourceId===plan.effect.sizeChange?.polymorphSpellSourceId&&c.counteractTarget?{...c,counteractTarget:undefined}:c)};
 return state.map(c=>c.id===settled.id?settled:c);
}
