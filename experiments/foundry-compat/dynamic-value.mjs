// Experimental deterministic numeric subset. No eval, property traversal,
// dice, mutation, implicit coercion, or fallback on missing facts.
// References are exact keys in a caller-provided numeric Map.
const functions=Object.freeze({floor:[1,Math.floor],ceil:[1,Math.ceil],abs:[1,Math.abs],min:[2,Math.min],max:[2,Math.max]});
const comparisons=Object.freeze({gt:(a,b)=>a>b,gte:(a,b)=>a>=b,lt:(a,b)=>a<b,lte:(a,b)=>a<=b,eq:(a,b)=>a===b});
const tokenPattern=/\s*(?:(@[a-zA-Z][a-zA-Z0-9_.-]*)|(\d+(?:\.\d+)?)|([a-z]+)|([()+*/,-]))/y;
const fail=(code,message)=>{throw Object.assign(new Error(message),{code});};
const finite=v=>{if(!Number.isFinite(v)||Math.abs(v)>Number.MAX_SAFE_INTEGER)fail('numeric-range','Invalid numeric intermediate');return v;};
export function compileValue(raw,{resultKind='integer'}={}){
 if(!['integer','boolean'].includes(resultKind))fail('unsupported-value','Unknown result kind');
 if(Number.isSafeInteger(raw)&&resultKind==='integer')return {references:[],evaluate:()=>raw};
 if(typeof raw!=='string'||raw.length>512||!raw.trim())fail('unsupported-value','Expected bounded numeric expression');
 const source=raw.trim();
 // Pinned Foundry resolveValue only evaluates formulas containing @.
 if(!source.includes('@')&&!/^-?\d+$/.test(source))fail('unsupported-value','Not a Foundry numeric formula');
 const tokens=[];let pos=0;
 while(pos<source.length){
   tokenPattern.lastIndex=pos;const m=tokenPattern.exec(source);
   if(!m)fail('unsupported-token','Unsupported formula token');
   tokens.push(m[1]??m[2]??m[3]??m[4]);pos=tokenPattern.lastIndex;
   if(tokens.length>128)fail('formula-budget','Too many tokens');
 }
 let i=0;const references=new Set();
 const peek=()=>tokens[i];
 const take=()=>tokens[i++];
 const expect=t=>{if(take()!==t)fail('malformed-formula','Expected '+t);};
 function atom(depth){
   if(depth>16)fail('formula-budget','Nesting limit');
   const t=take();
   if(t==='-'||t==='+')return {kind:'unary',op:t,arg:atom(depth+1)};
   if(t==='('){const a=expr(depth+1);expect(')');return a;}
   if(typeof t==='string'&&t.startsWith('@')){
     // The grammar is not an authorization to read actor or item properties.
     if(!/^@[a-zA-Z][a-zA-Z0-9_-]*(?:\.[a-zA-Z0-9_-]+)*$/.test(t))fail('invalid-reference','Invalid reference');
     references.add(t);return {kind:'reference',key:t};
   }
   if(typeof t==='string'&&/^\d+(?:\.\d+)?$/.test(t))return {kind:'number',value:finite(Number(t))};
   if(typeof t==='string'&&(Object.hasOwn(functions,t)||Object.hasOwn(comparisons,t)||t==='ternary')){
     expect('(');const args=[expr(depth+1)];
     while(peek()===','){take();args.push(expr(depth+1));}
     expect(')');
     if(args.length!==(t==='ternary'?3:Object.hasOwn(comparisons,t)?2:functions[t][0]))fail('unsupported-arity','Unexpected function arity');
     return {kind:'call',name:t,args};
   }
   fail('unsupported-token','Unexpected expression token');
 }
 function product(depth){
   let a=atom(depth);
   while(peek()==='*'||peek()==='/'){const op=take();a={kind:'binary',op,left:a,right:atom(depth)};}
   return a;
 }
 function expr(depth){
   let a=product(depth);
   while(peek()==='+'||peek()==='-'){const op=take();a={kind:'binary',op,left:a,right:product(depth)};}
   return a;
 }
 const tree=expr(0);
 if(i!==tokens.length)fail('malformed-formula','Trailing tokens');
 function kind(n){
   if(n.kind==='number'||n.kind==='reference')return 'number';
   if(n.kind==='unary'){if(kind(n.arg)!=='number')fail('formula-type','Numeric unary operand required');return 'number';}
   if(n.kind==='binary'){if(kind(n.left)!=='number'||kind(n.right)!=='number')fail('formula-type','Numeric binary operands required');return 'number';}
   const args=n.args.map(kind);
   if(n.name==='ternary'){
     if(args[0]!=='boolean'||args[1]!=='number'||args[2]!=='number')fail('formula-type','Expected boolean condition and numeric branches');
     return 'number';
   }
   if(args.some(k=>k!=='number'))fail('formula-type','Numeric function arguments required');
   return Object.hasOwn(comparisons,n.name)?'boolean':'number';
 }
 if(kind(tree)!==(resultKind==='boolean'?'boolean':'number'))fail('formula-type','Unexpected result type');
 const refs=[...references].sort();
 function evaluate(facts){
   if(!(facts instanceof Map))fail('invalid-facts','Expected authoritative numeric facts Map');
   for(const key of refs)if(!facts.has(key)||typeof facts.get(key)!=='number'||!Number.isFinite(facts.get(key)))
     fail('missing-fact','Missing or invalid fact '+key);
   function run(n){
     if(n.kind==='number')return n.value;
     if(n.kind==='reference')return finite(facts.get(n.key));
     if(n.kind==='unary')return finite(n.op==='-'?-run(n.arg):run(n.arg));
     if(n.kind==='call'){
       const args=n.args.map(run);
       if(n.name==='ternary')return args[0]?args[1]:args[2];
       if(Object.hasOwn(comparisons,n.name))return comparisons[n.name](...args);
       return finite(functions[n.name][1](...args));
     }
     const a=run(n.left),b=run(n.right);
     return finite(n.op==='+'?a+b:n.op==='-'?a-b:n.op==='*'?a*b:a/b);
   }
   const result=run(tree);
   if(resultKind==='boolean')return result;
   if(!Number.isSafeInteger(result))fail('noninteger-result','Native modifier requires a safe integer');
   return result;
 }
 return {references:refs,evaluate};
}
