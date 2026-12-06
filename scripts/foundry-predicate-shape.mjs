// Offline syntax inspection only. Authoritative options/facts are supplied at binding.
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sorted=xs=>[...new Set(xs)].sort(cmp);
const literal=x=>typeof x==='string'&&x.length>0&&x.trim()===x&&!/[{}@]/.test(x);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export function predicateShape(raw){
 if(!Array.isArray(raw))return {status:'blocked',code:'malformed-predicate'};
 const opts=new Map(),numericFacts=new Map();
 // Identity mappings here are syntax placeholders, NOT authoritative context.
 const walk=(p,depth=0)=>{
  if(depth>16)return;
  if(typeof p==='string'){if(literal(p))opts.set(p,p);return;}
  if(!object(p))return;
  for(const [k,v] of Object.entries(p)){
   if(k==='eq'&&Array.isArray(v)&&literal(v[0])&&typeof v[1]==='number'&&Number.isFinite(v[1])){
    const o=v[0]+':'+v[1];opts.set(o,o);
   }else if(['gt','gte','lt','lte'].includes(k)&&Array.isArray(v)){
    for(const operand of v)if(typeof operand==='string'&&/^[a-z][a-z0-9:_-]*$/.test(operand))numericFacts.set(operand,operand);
   }else if(['and','or','nand','nor','xor','iff'].includes(k)&&Array.isArray(v))v.forEach(x=>walk(x,depth+1));
   else if(['if','then','not'].includes(k))walk(v,depth+1);
  }
 };
 raw.forEach(p=>walk(p));
 const r=translatePredicate(raw,opts,numericFacts);
 return r.status==='candidate'?{status:'syntax-only',ast:r.predicate,requiredOptions:sorted(opts.keys()),requiredNumericDomains:sorted(numericFacts.keys())}:{status:'blocked',code:r.code,message:r.message};
}
