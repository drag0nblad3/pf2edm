import type {Combatant} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {loneMeleeWeapon} from '../combat/levelSixClassFeats';
import {grantTemporaryPanache} from './swashbucklerReactions';

/** Guardian's Deflection (PC2 swashbuckler L4, feats:YJIzE2RhGRGfbt9j).
 * Trigger: an ally within your melee reach is hit by an attack, you can see
 * the attacker, and +2 circumstance AC would turn the critical hit into a hit
 * or the hit into a miss. Requirement: a single one-handed melee weapon and
 * your other hand(s) free. The ally gains +2 circumstance AC against the
 * attack and you gain panache until the end of your next turn. Offered in the
 * Strike outcome window ('reactive-shield'), like Missile Deflection. */
export const GUARDIANS_DEFLECTION='reaction:guardians-deflection';
export const GUARDIANS_DEFLECTION_PAYMENT='strike.guardians-deflection';
const source={id:'feats:YJIzE2RhGRGfbt9j',kind:'feat' as const,name:"Guardian's Deflection"};
const action={id:GUARDIANS_DEFLECTION,traits:[] as string[],reaction:true};
/** The deflecting weapon: the only wielded weapon, melee and one-handed, with every other hand free. */
const deflectingWeapon=loneMeleeWeapon;
/** The fighter's own version (level 6) grants no panache. */
const fighterDeflects=(a:Combatant)=>acquiredClassFeat(a,'fighter',"guardian's deflection (fighter)",6)||acquiredClassFeat(a,'fighter',"guardian's deflection",6);
export function guardiansDeflectionEligible(reactor:Combatant,ally:Combatant,attacker:Combatant,canSeeAttacker:boolean,changesOutcome:boolean):boolean{
 const w=deflectingWeapon(reactor);
 return reactor.side==='pc'&&reactor.id!==ally.id&&ally.side===reactor.side&&attacker.side!==reactor.side&&!reactor.defeated&&reactor.currentHp>0&&
  (acquiredClassFeat(reactor,'swashbuckler',"guardian's deflection (swashbuckler)",4)||acquiredClassFeat(reactor,'swashbuckler',"guardian's deflection",4)||fighterDeflects(reactor))&&changesOutcome&&canSeeAttacker&&!!w&&withinCreatureReach(reactor,ally,meleeReachFt(reactor,w))&&
  combatReactionEligible(reactor,action);
}
export function guardiansDeflectionPayment(id:string,reactorId:string,eventId:string,turnOwnerId:string|undefined):StateChange{
 return {id,type:GUARDIANS_DEFLECTION_PAYMENT,entityId:reactorId,source,data:{eventId,...(turnOwnerId===undefined?{}:{turnOwnerId})}};
}
export function applyGuardiansDeflectionPayment(state:readonly Combatant[],change:StateChange):Combatant[]{
 const r=state.find(c=>c.id===change.entityId),turn=change.data.turnOwnerId;
 if(change.type!==GUARDIANS_DEFLECTION_PAYMENT||change.source.id!==source.id||!r||typeof change.data.eventId!=='string'||turn!==undefined&&typeof turn!=='string'||
  !deflectingWeapon(r)||!combatReactionEligible(r,action))throw Error("Invalid Guardian's Deflection payment");
 return state.map(c=>c.id!==r.id?c:fighterDeflects(c)?spendCombatReaction(c,action):grantTemporaryPanache(spendCombatReaction(c,action),turn as string|undefined));
}
