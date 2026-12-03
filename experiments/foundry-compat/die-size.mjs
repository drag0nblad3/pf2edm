// Bounded die-size match expressions: when clauses with literal numeric
// comparisons and a literal die result. No arbitrary string evaluation.
// Only unambiguous single matching branches are accepted.
import {compileValue} from './dynamic-value.mjs';
const sizes=new Set(['d4','d6','d8','d10','d12']);
const fail=code=>{throw Object.assign(new Error(code),{code});};
export function compileDieSize(raw){
 if(raw==null||sizes.has(raw))return {references:[],evaluate:()=>raw??null};
 if(typeof raw!=='string'||raw.length>512)fail('unsupported-die-size');
 const source=raw.trim();
 if(!source.startsWith('match(')||!source.endsWith(')'))fail('unsupported-die-size');
 const body=source.slice(6,-1);
 const pattern=/\s*when\(\s*((?:gt|gte|lt|lte|eq)\(\s*(?:@[A-Za-z0-9_.-]+|-?\d+(?:\.\d+)?)\s*,\s*(?:@[A-Za-z0-9_.-]+|-?\d+(?:\.\d+)?)\s*\))\s*,\s*"(d4|d6|d8|d10|d12)"\s*\)\s*/y;
 const branches=[];let pos=0;
 while(pos<body.length){
   pattern.lastIndex=pos;const m=pattern.exec(body);
   if(!m||branches.length>=8)fail('unsupported-die-match');
   branches.push({condition:compileValue(m[1],{resultKind:'boolean'}),die:m[2]});
   pos=pattern.lastIndex;
   if(pos===body.length)break;
   if(body[pos]!==',')fail('unsupported-die-match');
   pos++;if(pos===body.length)fail('unsupported-die-match');
 }
 if(!branches.length)fail('unsupported-die-match');
 return {references:[...new Set(branches.flatMap(b=>b.condition.references))].sort(),evaluate:facts=>{
   const matched=branches.filter(b=>b.condition.evaluate(facts));
   if(matched.length!==1)fail('ambiguous-die-match');
   return matched[0].die;
 }};
}
