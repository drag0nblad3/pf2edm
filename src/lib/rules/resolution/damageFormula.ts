export type DamageTerm = {kind:'dice';sign:1|-1;count:number;sides:number} | {kind:'flat';value:number};

/** The bounded additive grammar used by the live damage roller. No code
 * evaluation, and no partial-prefix parsing of malformed expressions. */
export function parseDamageFormula(formula:string):DamageTerm[] | undefined {
 const clean=formula.replace(/\s+/g,'').toLowerCase();
 if(!/^[+-]?(?:\d*d\d+|\d+)(?:[+-](?:\d*d\d+|\d+))*$/.test(clean))return;
 const terms:DamageTerm[]=[];
 for(const term of clean.match(/[+-]?[^+-]+/g)??[]){
  const sign=term.startsWith('-')?-1:1;
  const token=term.replace(/^[+-]/,'');
  const m=/^(\d*)d(\d+)$/.exec(token);
  if(m){
   terms.push({kind:'dice',sign,count:Math.min(100,Number(m[1]||1)),sides:Math.max(2,Math.min(1000,Number(m[2])))});
  }else{
   const value=sign*Number(token);
   if(!Number.isSafeInteger(value))return;
   terms.push({kind:'flat',value});
  }
 }
 return terms;
}

/** Compare normal published persistent formulas by nominal mean, including
 * mixed dice and flat constants. No random sampling. For unusual subtractive
 * formulas this is a nominal mean, not an exact clamped distribution. */
export function nominalDamageMean(formula:string):number|undefined {
 const terms=parseDamageFormula(formula);
 if(!terms)return;
 return terms.reduce((sum,t)=>sum+(t.kind==='dice'?t.sign*t.count*(t.sides+1)/2:t.value),0);
}

/** Existing deferred critical-persistence convention: double each dice
 * count and flat term instead of rolling and storing a single result.
 * Reject expressions that would exceed the roller's supported bounds. */
export function doubledDamageFormula(formula:string):string|undefined {
 const terms=parseDamageFormula(formula);
 if(!terms||terms.some(t=>t.kind==='dice'?t.count>50:!Number.isSafeInteger(t.value*2)))return;
 return terms.map((t,i)=>{
  const negative=t.kind==='dice'?t.sign===-1:t.value<0;
  const token=t.kind==='dice'?(t.count*2)+'d'+t.sides:String(Math.abs(t.value*2));
  return (negative?'-':i>0?'+':'')+token;
 }).join('');
}
