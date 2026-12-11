import {parseDamageFormula} from './damageFormula';
import type {NumericModifier} from './modifiers';
/** A scoped, already-authorized per-die flat modifier. The caller supplies
 * the source's actual count domain (weapon base, spell formula, etc.).
 * It is neither a new damage die nor a modifier on each rolled packet. */
export function perDieDamageModifier(source:string,type:NumericModifier['type'],perDie:number,count:number):NumericModifier{
 if(!source.trim()||!Number.isSafeInteger(perDie)||!Number.isSafeInteger(count)||count<0||count>100||!Number.isSafeInteger(perDie*count))throw new RangeError('Invalid damage-per-die modifier');
 return {source,type,value:perDie*count};
}

/** The exact additive expression owns its dice domain. Reject silently
 * clamped or subtractive dice rather than count an opaque expression. */
export function damageFormulaDice(formula:string):number{
 const terms=parseDamageFormula(formula);
 if(!terms||terms.some(t=>t.kind==='dice'&&t.sign<0))throw new RangeError('Unsupported damage dice provenance');
 for(const m of formula.replace(/\s/g,'').toLowerCase().matchAll(/(\d*)d(\d+)/g)){
  if(Number(m[1]||1)<1||Number(m[1]||1)>100||Number(m[2])<2||Number(m[2])>1000)throw new RangeError('Unsupported damage dice bounds');
 }
 const count=terms.reduce((n,t)=>n+(t.kind==='dice'?t.count:0),0);
 if(count>100)throw new RangeError('Unsupported total damage dice');
 return count;
}
/** Preserve the original die tape and append a flat penalty before outcome
 * scaling, including deferred persistent formulas. Flat-only damage is unchanged. */
export function damageFormulaWithPerDiePenalty(formula:string,perDie:number):string{
 const count=damageFormulaDice(formula);
 if(!Number.isSafeInteger(perDie)||perDie<0)throw new RangeError('Invalid per-die penalty');
 const penalty=perDieDamageModifier('damage-formula','untyped',-perDie,count).value;
 return penalty?formula+String(penalty):formula;
}
/** Shared damage consumers use the original source formula's count without
 * mutating or rerolling a shared amount that may also feed healing. */
export function adjustRolledDamagePerDie(amount:number,count:number,perDie:number):number{
 if(!Number.isSafeInteger(amount)||amount<0||!Number.isSafeInteger(perDie)||perDie<0)throw new RangeError('Invalid rolled damage penalty');
 const penalty=perDieDamageModifier('damage-formula','untyped',-perDie,count).value;
 return amount&&penalty?Math.max(1,amount+penalty):amount;
}
