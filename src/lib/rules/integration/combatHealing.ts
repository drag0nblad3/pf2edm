import {healHp} from '../effects/vitality';
import {combatVitality,sharedHpPartner,sharedEffectiveMaxHp} from './dyingState';
import type {Combatant} from '../../../types/pf2e';
import {oracleCurseHealingPenalty} from '../../oracleClass';
import {addOrUpdateCondition,removeCondition,hasCondition} from '../../combatEngine';

export interface CombatHealingTransition {
 state:Combatant[];
 restored:number;
 recoveredFromDying:boolean;
}
/** Native ordinary HP healing, AFTER the action has established eligibility
 * (including vitality/void traits), checked costs and settled any reactions.
 * No spell names, target selection, dice, or UI. Preserve the legacy board's
 * Drained cap and shared eidolon HP policy for positive healing. */
export function applyCombatHealing(state:Combatant[],targetId:string,amount:number,opts:{magical?:boolean}={}):CombatHealingTransition{
 if(!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid healing amount');
 const target=state.find(c=>c.id===targetId);
 // Curse of Outpouring Life: magical healing to the oracle is reduced (status penalty).
 if(target&&opts.magical)amount=Math.max(0,amount-oracleCurseHealingPenalty(target));
 if(!target||target.defeated||amount===0)return {state,restored:0,recoveredFromDying:false};
 const peer=sharedHpPartner(state,target);
 const sharedPartnerId=peer?.id;
 const cap=sharedEffectiveMaxHp(target,peer);
 const poolHp=peer&&!peer.defeated?Math.min(target.currentHp,peer.currentHp):target.currentHp;
 const next=state.map(c=>{
   if((c.id!==targetId&&c.id!==sharedPartnerId)||c.defeated)return c;
   const before={...combatVitality(c),maxHp:cap,hp:poolHp};
   const healed=healHp(before,amount);
   const hp=healed.hp;
   let conditions=c.conditions;
   if(hp>0){
     if(before.dying>0&&healed.dying===0){
       conditions=removeCondition(conditions,'Dying');
       conditions=addOrUpdateCondition(conditions,{name:'Wounded',value:healed.wounded});
     }
     conditions=removeCondition(conditions,'Unconscious');
   }
   return {...c,currentHp:hp,conditions};
 });
 const healed=next.find(c=>c.id===targetId)!;
 return {state:next,restored:Math.max(0,healed.currentHp-target.currentHp),recoveredFromDying:hasCondition(target,'Dying')&&!hasCondition(healed,'Dying')};
}
