// A single reviewed additive modifier and at most one explicitly authorized
// sibling multiplication. Not a general AdjustModifier/slug assembly engine.
import {compileValue} from './dynamic-value.mjs';
import {lowerNumericPredicate} from './numeric-predicate.mjs';
import {translatePredicate} from '../../src/lib/rules/imports/foundryTranslation.mjs';
import {matchesPredicate,isPredicate} from '../../src/lib/rules/core/predicates.ts';
const fields=new Set(['key','mode','predicate','selector','slug','value']);
const failure=code=>({ok:false,code});
export function materializeStrikeModifier(rule,adjustment,scope){
 if(rule?.key!=='FlatModifier'||!(scope?.facts instanceof Map)||!(scope.options instanceof Map)||!(scope.domains instanceof Map)||!Array.isArray(scope.activeOptions)||!scope.context)return failure('unverified-modifier-scope');
 try{
   if(adjustment===null&&Object.hasOwn(rule,'slug'))return failure('unreviewed-slug');
   let value=compileValue(rule.value).evaluate(scope.facts);
   if(adjustment!==null){
     if(!adjustment||Object.keys(adjustment).some(k=>!fields.has(k))||adjustment.key!=='AdjustModifier'||adjustment.mode!=='multiply'||
       typeof rule.slug!=='string'||!rule.slug||adjustment.slug!==rule.slug||typeof rule.selector!=='string'||adjustment.selector!==rule.selector)
       return failure('unreviewed-adjustment');
     const raw=adjustment.value;
     const multiplier=typeof raw==='number'?raw:typeof raw==='string'&&/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/.test(raw)?Number(raw):NaN;
     if(!Number.isFinite(multiplier)||multiplier<=0||multiplier>16)return failure('invalid-multiplier');
     const predicate=Object.hasOwn(adjustment,'predicate')?adjustment.predicate:[];
     const native=translatePredicate(predicate,scope.options);
     const lowered=native.status==='candidate'?{...native,activeOptions:[]}:lowerNumericPredicate(predicate,{options:scope.options,domains:scope.domains});
     if(lowered.status!=='candidate'||!isPredicate(lowered.predicate))return failure(lowered.code??'unbound-adjustment-predicate');
     if(scope.activeOptions.some(s=>typeof s!=='string'||s.startsWith('experiment:numeric:')))return failure('reserved-option');
     if(matchesPredicate(lowered.predicate,{...scope.context,options:[...scope.activeOptions,...lowered.activeOptions]}))value*=multiplier;
   }
   if(!Number.isSafeInteger(value))return failure('noninteger-result');
   // Scope/slug review has already occurred; preserve every other field for
   // the existing native translator to validate. No global dedup semantics.
   const {slug,...rest}=rule;
   return {ok:true,rule:{...rest,value}};
 }catch(e){if(e.code)return failure(e.code);throw e;}
}
