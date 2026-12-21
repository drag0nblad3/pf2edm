import type { RuntimeContext } from './runtimeOwnership';

/** Compiler-facing, serializable numeric expression grammar. Never evaluate
 * raw Foundry strings, access arbitrary actor properties or coerce missing facts.
 * Binding a reference to a native fact is a separate reviewed operation. */
export type ContextualNumber =
  | {readonly constant:number}
  | {readonly fact:string}
  | {readonly op:'negate'|'floor'|'ceil'|'abs';readonly args:readonly [ContextualNumber]}
  | {readonly op:'add'|'subtract'|'multiply'|'divide'|'min'|'max';readonly args:readonly [ContextualNumber,ContextualNumber]}
  | {readonly op:'ternary';readonly test:{readonly operator:'gt'|'gte'|'lt'|'lte'|'eq';readonly args:readonly [ContextualNumber,ContextualNumber]};readonly args:readonly [ContextualNumber,ContextualNumber]};
export type ContextualNumberResult={readonly ok:true;readonly value:number}|{readonly ok:false;readonly reason:string};
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=Number.MAX_SAFE_INTEGER;
const unary=['negate','floor','ceil','abs'],binary=['add','subtract','multiply','divide','min','max'];
/** All inputs are checked even when another operand is zero. Depth/node
 * budgets prevent malformed or cyclic expressions from escaping validation. */
export function resolveContextualNumber(expression:unknown,scope:RuntimeContext):ContextualNumberResult{
  return evaluateNumericFacts(expression,scope.context.facts);
}

export function evaluateNumericFacts(expression:unknown,facts:Readonly<Record<string,unknown>>):ContextualNumberResult{
  let budget=128;
  function evaluate(value:unknown,depth:number):number{
    if(--budget<0||depth>16)throw Error('expression-budget');
    if(!value||typeof value!=='object'||Array.isArray(value))throw Error('invalid-expression');
    const node=value as Record<string,unknown>;
    const keys=Object.keys(node);
    if(keys.length===1&&Object.hasOwn(node,'constant')){
      if(!finite(node.constant))throw Error('invalid-constant');
      return node.constant;
    }
    if(keys.length===1&&Object.hasOwn(node,'fact')){
      if(typeof node.fact!=='string'||!node.fact.trim())throw Error('invalid-fact-key');
      const fact=Object.hasOwn(facts,node.fact)?facts[node.fact]:undefined;
      if(!finite(fact))throw Error('missing-or-nonnumeric-fact');
      return fact;
    }
    const op=node.op;
    // The pinned experimental evaluator checks all referenced facts and
    // evaluates all arguments, including the unselected branch.
    if(op==='ternary'){
      const test=node.test as Record<string,unknown>|undefined;
      if(keys.length!==3||!test||typeof test!=='object'||Array.isArray(test)||
        Object.keys(test).length!==2||typeof test.operator!=='string'||!['gt','gte','lt','lte','eq'].includes(test.operator)||
        !Array.isArray(test.args)||test.args.length!==2||!Array.isArray(node.args)||node.args.length!==2)
        throw Error('invalid-conditional');
      const [a,b]=Array.from(test.args,x=>evaluate(x,depth+1));
      const [yes,no]=Array.from(node.args,x=>evaluate(x,depth+1));
      const condition=test.operator==='gt'?a>b:test.operator==='gte'?a>=b:
        test.operator==='lt'?a<b:test.operator==='lte'?a<=b:a===b;
      return condition?yes:no;
    }
    if(keys.length!==2||typeof op!=='string'||!Array.isArray(node.args)||
      !(unary.includes(op)&&node.args.length===1||binary.includes(op)&&node.args.length===2))throw Error('unsupported-operation');
    const args=Array.from(node.args,x=>evaluate(x,depth+1));
    const [a,b]=args;
    let result:number;
    switch(op){
      case 'negate':result=-a;break;
      case 'floor':result=Math.floor(a);break;
      case 'ceil':result=Math.ceil(a);break;
      case 'abs':result=Math.abs(a);break;
      case 'add':result=a+b;break;
      case 'subtract':result=a-b;break;
      case 'multiply':result=a*b;break;
      case 'divide':result=a/b;break;
      case 'min':result=Math.min(a,b);break;
      case 'max':result=Math.max(a,b);break;
      default:throw Error('unsupported-operation');
    }
    if(!finite(result))throw Error('invalid-intermediate');
    return result;
  }
  try{
    const value=evaluate(expression,0);
    return Number.isSafeInteger(value)?{ok:true,value}:{ok:false,reason:'noninteger-result'};
  }catch(e){return {ok:false,reason:e instanceof Error?e.message:'invalid-expression'};}
}
