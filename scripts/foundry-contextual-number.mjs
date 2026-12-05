// Compiler-only parser for the bounded arithmetic subset of Foundry values.
// Emits Agent A's ContextualNumber shape after EXPLICIT fact mapping.
// No Foundry evaluation, arbitrary traversal, default values, or runtime code.
const decimal=/^(?:\d+(?:\.\d+)?|\.\d+)/;
const factToken=/^@(actor|item|spell|weapon|target)(?:\.[A-Za-z_][A-Za-z0-9_-]*)+/;
const unaryFns=new Set(['floor','ceil','abs']);
const binaryFns=new Set(['min','max']);
const finite=n=>Number.isFinite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER;
const validFact=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&!/[{}@]/.test(x);
const fail=code=>{throw Object.assign(Error(code),{code});};
export function parseContextualNumber(raw,{reviewConditionals=false}={}){
 if(typeof raw==='number')return finite(raw)?{status:'review-expression',expression:{constant:raw},requiredReferences:[]}:{status:'blocked',code:'invalid-constant'};
 if(typeof raw!=='string'||raw.length>512||!raw.trim())return {status:'blocked',code:'unsupported-expression'};
 let pos=0,budget=128,conditional=false;
 const refs=new Set();
 const skip=()=>{while(/\s/.test(raw[pos]??'')&&pos<raw.length)pos++;};
 const token=()=>{skip();return raw.slice(pos);};
 const eat=s=>{if(token().startsWith(s)){pos+=s.length;return true;}return false;};
 const require=s=>{if(!eat(s))fail('malformed-expression');};
 const node=(value)=>{if(--budget<0)fail('expression-budget');return value;};
 const op=(name,...args)=>node({op:name,args});
 // This branch parses structure only. Native ContextualNumber has no
 // comparisons or conditional operators; never pass these nodes to it.
 function comparison(depth){
  if(depth>16)fail('expression-budget');
  const match=/^(gt|gte|lt|lte|eq|ne|btwn)\b/.exec(token());
  if(!match)fail('unsupported-conditional-comparison');
  pos+=match[0].length;require('(');
  const a=sum(depth+1);require(',');const b=sum(depth+1);
  const args=[a,b];if(match[0]==='btwn'){require(',');args.push(sum(depth+1));}
  require(')');return node({comparison:match[0],args});
 }
 function conditionalFunction(name,depth){
  conditional=true;require('(');
  if(name==='ternary'){
   const test=comparison(depth+1);require(',');const yes=sum(depth+1);require(',');const no=sum(depth+1);require(')');
   return node({reviewFunction:name,args:[test,yes,no]});
  }
  if(name==='clamp'){
   const value=sum(depth+1);require(',');const lower=sum(depth+1);require(',');const upper=sum(depth+1);require(')');
   return node({reviewFunction:name,args:[value,lower,upper]});
  }
  const args=[];
  while(/^when\s*\(/.test(token())){
   if(args.length>=16)fail('expression-budget');
   require('when');require('(');const test=comparison(depth+1);require(',');const value=sum(depth+1);require(')');
   args.push(node({reviewFunction:'when',args:[test,value]}));
   if(eat(')'))return node({reviewFunction:'match',args,explicitFallback:false});
   require(',');
  }
  if(!args.length)fail('match-branches-required');
  const fallback=sum(depth+1);require(')');
  return node({reviewFunction:'match',args:[...args,fallback],explicitFallback:true});
 }
 function primary(depth){
  if(depth>16)fail('expression-budget');
  if(eat('(')){const v=sum(depth+1);require(')');return v;}
  if(eat('-'))return op('negate',primary(depth+1));
  const rest=token();
  const num=decimal.exec(rest);
  if(num){pos+=num[0].length;const value=Number(num[0]);if(!finite(value))fail('invalid-constant');return node({constant:value});}
  const ref=factToken.exec(rest);
  if(ref){
   // A hyphen inside a bare source path is ambiguous with subtraction.
   // Reject until an upstream lexical contract disambiguates it; explicit
   // whitespace/parentheses around subtraction remain supported.
   if(ref[0].includes('-'))fail('ambiguous-reference-hyphen');
   if(ref[0].split('.').some(s=>['__proto__','prototype','constructor'].includes(s)))fail('unsafe-reference');
   pos+=ref[0].length;refs.add(ref[0]);return node({reference:ref[0]});
  }
  const fn=/^[a-zA-Z][a-zA-Z0-9_]*/.exec(rest);
  if(!fn)fail('unsupported-token');
  const name=fn[0];pos+=name.length;
  if(reviewConditionals&&['ternary','match','clamp'].includes(name))return conditionalFunction(name,depth);
  if(!unaryFns.has(name)&&!binaryFns.has(name))fail('unsupported-function:'+name);
  require('(');const left=sum(depth+1);
  if(unaryFns.has(name)){require(')');return op(name,left);}
  require(',');const right=sum(depth+1);require(')');return op(name,left,right);
 }
 function product(depth){
  let result=primary(depth);
  for(;;){if(eat('*'))result=op('multiply',result,primary(depth));else if(eat('/'))result=op('divide',result,primary(depth));else return result;}
 }
 function sum(depth){
  let result=product(depth);
  for(;;){if(eat('+'))result=op('add',result,product(depth));else if(eat('-'))result=op('subtract',result,product(depth));else return result;}
 }
 try{
  const expression=sum(0);
  if(token())fail('trailing-expression');
  // Left-associative chains can exceed depth despite shallow parsing.
  const check=(x,depth=0)=>{if(depth>16)fail('expression-budget');for(const a of x.args??[])check(a,depth+1);};
  check(expression);
  const supported=x=>{
   if(x.reviewFunction)return x.reviewFunction==='ternary'&&x.args.length===3&&['gt','gte','lt','lte','eq'].includes(x.args[0].comparison)&&x.args[0].args.every(supported)&&x.args.slice(1).every(supported);
   return !x.comparison&&(x.args??[]).every(supported);
  };
  return {status:'review-expression',expression,requiredReferences:[...refs].sort(),...(conditional?{nativeGrammar:supported(expression)?'native-ternary':'unsupported-conditional'}:{})};
 }catch(e){if(!e.code)throw e;return {status:'blocked',code:e.code};}
}
export function bindContextualNumber(raw,referenceFacts){
 if(!(referenceFacts instanceof Map))return {status:'blocked',code:'explicit-fact-map-required'};
 const parsed=parseContextualNumber(raw,{reviewConditionals:true});
 if(parsed.status==='blocked')return parsed;
 if(parsed.nativeGrammar==='unsupported-conditional')return {status:'blocked',code:'conditional-value-runtime-contract'};
 if(parsed.requiredReferences.some(ref=>!validFact(referenceFacts.get(ref))))return {status:'blocked',code:'unmapped-contextual-reference'};
 const bind=x=>Object.hasOwn(x,'reference')?{fact:referenceFacts.get(x.reference)}:x.reviewFunction==='ternary'?{op:'ternary',test:{operator:x.args[0].comparison,args:x.args[0].args.map(bind)},args:x.args.slice(1).map(bind)}:x.args?{op:x.op,args:x.args.map(bind)}:x;
 return {status:'native-shape-review',expression:bind(parsed.expression),requiredReferences:parsed.requiredReferences};
}

// The pinned ResolvableValueField still cleans legacy bracket-shaped values,
// but its pinned base resolveValue implementation does not select brackets.
// Preserve structural evidence, NEVER lower an assumed old-runtime selection
// algorithm into native ContextualNumber. No default fallback is invented.
export function inspectLegacyBracketValues(raw){
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const findings=[];let budget=4096;
 function walk(value,path,depth){
  if(--budget<0||depth>24)return;
  if(Array.isArray(value)){value.forEach((x,i)=>walk(x,[...path,i],depth+1));return;}
  if(!object(value))return;
  if(Object.hasOwn(value,'brackets')){
   const issues=new Set(['legacy-bracket-resolution-unverified']);
   const field=value.field===undefined?'actor|level':value.field;
   if(typeof field!=='string'||!(/^(actor|item|spell|weapon|target)\|[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*$/.test(field))||field.split(/[|.]/).some(x=>['__proto__','constructor','prototype'].includes(x)))issues.add('unsupported-bracket-field');
   if(Object.keys(value).some(k=>!['field','brackets'].includes(k)))issues.add('unknown-bracket-fields');
   const entries=value.brackets,rows=[];
   if(!Array.isArray(entries)||!entries.length||entries.length>128)issues.add('unsupported-bracket-list');
   else for(const [index,bracket] of entries.entries()){
    if(!object(bracket)||Object.keys(bracket).some(k=>!['start','end','value'].includes(k))||!Object.hasOwn(bracket,'value')){issues.add('malformed-bracket-row');continue;}
    const start=bracket.start??null,end=bracket.end??null;
    if(start!==null&&!Number.isSafeInteger(start)||end!==null&&!Number.isSafeInteger(end)||start!==null&&end!==null&&start>end){issues.add('invalid-bracket-bounds');continue;}
    const parsed=parseContextualNumber(bracket.value,{reviewConditionals:true});
    if(parsed.status==='blocked'||parsed.nativeGrammar==='unsupported-conditional')issues.add('unsupported-bracket-operand');
    rows.push({index,start,end,rawValue:bracket.value,expression:parsed.status==='review-expression'?parsed:null});
   }
   // Detect overlaps and uncovered intervals independently of source order.
   // These are diagnostics, not a decision about first/last/default matching.
   const sorted=rows.slice().sort((a,b)=>(a.start??-Infinity)-(b.start??-Infinity)||a.index-b.index);
   let furthest=-Infinity;
   for(const row of sorted){
    const start=row.start??-Infinity,end=row.end??Infinity;
    if(furthest!==-Infinity&&start<=furthest)issues.add('overlapping-bracket-ranges');
    if(furthest!==-Infinity&&start>furthest+1)issues.add('internal-bracket-gap');
    furthest=Math.max(furthest,end);
   }
   findings.push({path,sourceField:value.field??null,fieldHint:field,rows,openStart:sorted[0]?.start===null,
    openEnd:furthest===Infinity,issues:[...issues].sort(),nativeBindingAllowed:false});
  }
  for(const k of Object.keys(value).sort())walk(value[k],[...path,k],depth+1);
 }
 walk(raw,[],0);
 return findings;
}
