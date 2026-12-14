import type {Combatant} from '../../../types/pf2e';
import type {DieRoller} from '../resolution/checks';
import {metalJunctionDamage} from './kineticistJunctions';
import {applyCombatDamage,type DamageTransition} from './combatDamage';
import type {StrikeGeometry} from './atomicStrike';

/** Only a proved ordinary melee Strike occurrence, not arbitrary proximity.
 * Unarmed hits establish touch even if fully resisted; a nonreach weapon
 * must actually deal damage. The parent damage receipt owns the amount. */
export function metalContactPlan(state:readonly Combatant[],eventId:string,attackerId:string,recipientId:string,weaponId:string,damage:number,g:StrikeGeometry){
 if(g.regeneration?.grants.length||g.turnOwnerId!==attackerId)return;
 const a=state.find(c=>c.id===attackerId),t=state.find(c=>c.id===recipientId);
 if(!a||!t||a.defeated||a.mergedFamiliar||t.mergedFamiliar||a.regenerationState||t.regenerationState)return;
 const effect=metalJunctionDamage(t);
 const rows=a.weapons.filter(w=>w.id===weaponId);
 const history=a.weaponAttemptsThisTurn?.filter(h=>h.id===eventId+':strike.attempt'&&h.turnId===JSON.stringify([g.round,g.turnOwnerId])&&h.weaponId===weaponId&&h.targetId===recipientId&&['success','criticalSuccess'].includes(h.outcome))??[];
 if(!effect||rows.length!==1||history.length!==1||rows[0].isRanged)return;
 const w=rows[0],traits=w.traits.map(t=>t.trim().toLowerCase());
 const unarmed=traits.includes('unarmed')||w.group==='brawling'&&!w.equipmentSourceId;
 if(!unarmed&&(damage<=0||traits.some(t=>t==='reach'||t.startsWith('reach '))||w.reachFt>5))return;
 return effect;
}
export function settleMetalContact(before:readonly Combatant[],result:DamageTransition,eventId:string,attackerId:string,recipientId:string,weaponId:string,g:StrikeGeometry,roll:DieRoller){
 const effect=metalContactPlan(before,eventId,attackerId,recipientId,weaponId,result.damage,g);
 if(!effect||result.state.find(c=>c.id===attackerId)?.defeated!==false)return;
 return {effect,result:applyCombatDamage(result.state,{targetId:attackerId,rawDamage:effect.amount,damageType:effect.type,extra:{attackerId:recipientId,magical:true,damageSource:{magical:true}}},g.turnOwnerId,roll)};
}
