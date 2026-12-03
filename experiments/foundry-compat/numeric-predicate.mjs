// Experimental lowering only. Keep native boolean translation and resolution.
// Pinned semantics: Foundry predication.ts, revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7.
// Caller must establish complete domain values from authoritative game state.
import {translatePredicate} from '../../src/lib/rules/imports/foundryTranslation.mjs';

const comparisons=new Set(['gt','gte','lt','lte']);
const prefix='experiment:numeric:';
const domainName=/^[a-z][a-z0-9:_-]*$/;
const decimal=/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/;
const fail=(code,message)=>{throw Object.assign(new Error(message),{code});};

function values(operand,domains){
 if(typeof operand==='number'){
   if(!Number.isFinite(operand))fail('invalid-comparison','Nonfinite constant');
   return [operand];
 }
 if(typeof operand!=='string')fail('invalid-comparison','Invalid numeric operand');
 if(decimal.test(operand)&&Number.isFinite(Number(operand)))return [Number(operand)];
 if(!domainName.test(operand)||!Number.isNaN(Number(operand)))
   fail('unsupported-comparison-operand','Not a reviewed literal domain or decimal: '+operand);
 if(!domains.has(operand))fail('incomplete-numeric-domain','No authoritative complete domain: '+operand);
 const v=domains.get(operand);
 if(!Array.isArray(v)||v.length>128||!Array.from(v).every(Number.isFinite))
   fail('invalid-numeric-domain','Invalid complete domain: '+operand);
 return v;
}
function compare(op,left,right){
 if(op==='gt')return left>right;
 if(op==='gte')return left>=right;
 if(op==='lt')return left<right;
 return left<=right;
}

export function lowerNumericPredicate(raw,{options=new Map(),domains=new Map()}={}){
 try{
   if(!Array.isArray(raw))fail('invalid-predicate','Expected predicate array');
   if(!(options instanceof Map)||!(domains instanceof Map))fail('invalid-context','Expected Maps');
   for(const [k,v] of options){
     if(typeof k!=='string'||typeof v!=='string'||k.startsWith(prefix)||v.startsWith(prefix))
       fail('reserved-option','Invalid or reserved option mapping');
   }
   const mappings=new Map(options), activeOptions=[], comparisonsUsed=[];
   let count=0;
   function walk(s,depth=0){
     if(++count>128||depth>16)fail('predicate-budget','Predicate budget exceeded');
     if(typeof s==='string'){
       if(s.startsWith(prefix))fail('reserved-option','Reserved predicate option');
       return s;
     }
     if(s===null||typeof s!=='object'||Array.isArray(s))fail('invalid-predicate','Invalid statement');
     const keys=Object.keys(s);
     if(keys.length===2&&Object.hasOwn(s,'if')&&Object.hasOwn(s,'then'))
       return {if:walk(s.if,depth+1),then:walk(s.then,depth+1)};
     if(keys.length!==1)fail('invalid-predicate','Invalid statement shape');
     const [op]=keys,v=s[op];
     if(comparisons.has(op)){
       if(!Array.isArray(v)||v.length!==2||typeof v[0]!=='string')
         fail('invalid-comparison','Invalid comparison operands');
       const left=values(v[0],domains),right=values(v[1],domains);
       // Upstream replaces empty numeric sets with NaN, so any ordering
       // comparison with an empty side is false, not vacuously true.
       const matched=left.length>0&&right.length>0&&left.some(l=>right.every(r=>compare(op,l,r)));
       const token=prefix+comparisonsUsed.length;
       mappings.set(token,token);
       if(matched)activeOptions.push(token);
       comparisonsUsed.push({operator:op,operands:[...v],matched});
       return token;
     }
     if(op==='not')return {not:walk(v,depth+1)};
     if(['and','or','nor','nand','xor','iff'].includes(op)){
       if(!Array.isArray(v))fail('invalid-predicate','Expected compound array');
       return {[op]:v.map(x=>walk(x,depth+1))};
     }
     // Preserve literal equality for native translation; it must not reference
     // the synthetic namespace directly, including via numeric equality.
     if(op==='eq'){
       if(Array.isArray(v)&&(v.some(x=>typeof x==='string'&&x.startsWith(prefix))||
          typeof v[0]==='string'&&typeof v[1]==='number'&&(v[0]+':'+v[1]).startsWith(prefix)))
         fail('reserved-option','Reserved equality operand');
       return {eq:v};
     }
     fail('unsupported-predicate','Unsupported operator '+op);
   }
   const rewritten=raw.map(x=>walk(x));
   const native=translatePredicate(rewritten,mappings);
   if(native.status!=='candidate')return native;
   return {status:'candidate',predicate:native.predicate,activeOptions,comparisons:comparisonsUsed};
 }catch(e){
   if(!e.code)throw e;
   return {status:'unsupported',code:e.code,message:e.message};
 }
}
