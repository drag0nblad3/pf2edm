import type {DamagePacket} from '../../../types/pf2e';
import type {Combatant,ConditionInstance} from '../../../types/pf2e';

/** Choosing to put off an effect one just failed against. */
export const PUT_OFF_CHOICE='reaction:put-off-save';
/** What identifies the effect that waits: the use of the ability or spell it comes from. */
export interface PutOffEffect {readonly castId:string;readonly rangeFt?:number;
 /** Damage that waits beside the conditions. */readonly damage?:{readonly originId:string;readonly packets:readonly DamagePacket[]}}
/** An effect's own applications are named after its use: the id itself, or a list that starts with it. */
function fromCast(applicationId:string|undefined,castId:string):boolean{
 if(applicationId===castId)return true;
 try{const parsed:unknown=JSON.parse(applicationId??'');return Array.isArray(parsed)&&parsed[0]===castId;}catch{return false;}
}
/** The conditions with this one waiting among them, or undefined when nothing puts it off. */
export function putOffCondition(conditions:readonly ConditionInstance[],grant:ConditionInstance):ConditionInstance[]|undefined{
 const at=conditions.findIndex(c=>c.putOff&&fromCast(grant.applicationId,c.putOff.castId));
 return at<0?undefined:conditions.map((c,i)=>i===at?{...c,suppressed:[...c.suppressed??[],grant]}:c);
}
/** Holds back the damage of an effect its target puts off; undefined when it lands now. */
export function putOffDamage(state:readonly Combatant[],targetId:string,castId:string,originId:string,packets:readonly DamagePacket[]):Combatant[]|undefined{
 const waits=(c:ConditionInstance)=>c.putOff?.castId===castId;
 if(!packets.length||!state.find(a=>a.id===targetId)?.conditions.some(waits))return;
 return state.map(a=>a.id!==targetId?a:{...a,conditions:a.conditions.map(c=>waits(c)?{...c,putOff:{...c.putOff!,damage:{originId,packets:packets.map(p=>({...p}))}}}:c)});
}
interface PutOffSource {readonly nativeAbility?:{readonly spell?:unknown};readonly damage:readonly unknown[];readonly outcomes:Readonly<Record<string,object>>;readonly target:{readonly kind:string;readonly shape?:string;readonly rangeFt:number;readonly sizeFt?:number}}
/** Only an effect that does nothing but deal damage and give conditions can wait. */
export function putOffEffectOf(d:PutOffSource,castId:string):PutOffEffect|undefined{
 // A creature's spell settles its own damage.
 if(d.damage.length&&d.nativeAbility?.spell||['randomOutcomes','timedPenalty','exposure','drowns','held'].some(k=>(d as unknown as Record<string,unknown>)[k])||Object.values(d.outcomes).some(o=>['forcedMovement','persistent'].some(k=>(o as Record<string,unknown>)[k])))return;
 const {kind,shape,rangeFt,sizeFt=0}=d.target;
 return {castId,rangeFt:kind!=='area'?rangeFt:shape==='burst'?rangeFt+sizeFt:sizeFt};
}
