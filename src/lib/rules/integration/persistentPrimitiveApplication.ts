import type {ActionDefinition} from '../core/contracts';

/** Same-cast persistent leaves with exactly the same fixed clock share one
 * owned application. Derive identity from the registered plan and transaction,
 * never an untrusted choice or spell name. Other leaves retain their existing
 * occurrence ownership. */
export function persistentPrimitiveApplication(action:ActionDefinition,rootId:string,recipientId:string,occurrenceId:string){
 const leaves=action.effects.filter(e=>['primitive.native-recurring-healing','primitive.native-timed-defense'].includes(e.type));
 const first=leaves[0];
 if(leaves.length<2||!first||leaves.some(e=>e.scope!=='target'||e.data.sustained===true||e.data.rounds!==first.data.rounds))return {id:occurrenceId};
 return {id:JSON.stringify([rootId,'persistent-effects',recipientId]),appendApplication:true as const};
}
