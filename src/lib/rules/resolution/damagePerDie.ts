import type {NumericModifier} from './modifiers';
/** A scoped, already-authorized per-die flat modifier. The caller supplies
 * the source's actual count domain (weapon base, spell formula, etc.).
 * It is neither a new damage die nor a modifier on each rolled packet. */
export function perDieDamageModifier(source:string,type:NumericModifier['type'],perDie:number,count:number):NumericModifier{
 if(!source.trim()||!Number.isSafeInteger(perDie)||!Number.isSafeInteger(count)||count<0||count>100||!Number.isSafeInteger(perDie*count))throw new RangeError('Invalid damage-per-die modifier');
 return {source,type,value:perDie*count};
}
