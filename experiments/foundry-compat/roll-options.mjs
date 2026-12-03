// Scoped literal roll options, not UI toggles or activation authorization.
// Upstream sets/deletes in an ordered domain record. Recompute from a trusted
// base instead of permanently modifying the owner's options.
import {translatePredicate} from '../../src/lib/rules/imports/foundryTranslation.mjs';
const fields=new Set(['key','domain','option','value','toggleable','phase','priority','predicate','ignored']);
const phases=new Set(['applyAEs','beforeDerived','afterDerived','beforeRoll']);
const literal=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9:_-]*$/.test(s)&&!/:{2,}|-{2,}/.test(s);
const domain=s=>typeof s==='string'&&/^[a-z0-9-]+$/.test(s)&&/[a-z]/.test(s);
const reject=code=>({status:'unsupported',code});
export function compileRollOption(rule,{domains=new Map(),options=new Map(),predicateOptions=new Map()}={}){
 if(rule?.key!=='RollOption')return reject('wrong-family');
 if(rule.ignored===true)return {status:'disabled'};
 if(Object.keys(rule).some(k=>!fields.has(k)))return reject('extra-field');
 if(rule.ignored!==undefined&&rule.ignored!==false)return reject('invalid-ignored');
 if(rule.toggleable!==undefined&&typeof rule.toggleable!=='boolean')return reject('unsupported-toggle');
 if(rule.value!==undefined&&typeof rule.value!=='boolean')return reject('dynamic-value');
 const sourceDomain=Object.hasOwn(rule,'domain')?rule.domain:'all';
 const phase=Object.hasOwn(rule,'phase')?rule.phase:'applyAEs';
 const priority=Object.hasOwn(rule,'priority')?rule.priority:50;
 if(!domain(sourceDomain)||!literal(rule.option))return reject('dynamic-option-domain');
 if(!phases.has(phase)||!Number.isSafeInteger(priority))return reject('invalid-phase-priority');
 const mappedDomain=domains.get(sourceDomain),mappedOption=options.get(rule.option);
 if(!domain(mappedDomain)||!literal(mappedOption))return reject('unbound-option-domain');
 const p=translatePredicate(Object.hasOwn(rule,'predicate')?rule.predicate:[],predicateOptions);
 if(p.status!=='candidate')return reject('predicate:'+p.code);
 return {status:'candidate',domain:mappedDomain,option:mappedOption,phase,priority,toggleable:rule.toggleable===true,
   value:rule.value??!rule.toggleable,predicate:p.predicate};
}
// Source instance activation, parent options and exact domains must be
// established by the caller. Scope callbacks see the current recomputed
// domain state, not a stale global snapshot.
export function projectRollOptions(base,contributions,{ownerId,phase,matches,toggleFor}){
 if(typeof ownerId!=='string'||!ownerId||!phases.has(phase)||phase==='beforeRoll'||!(base instanceof Map)||!Array.isArray(contributions)||typeof matches!=='function'||typeof toggleFor!=='function')throw Error('Invalid option projection');
 const result=new Map(),seen=new Set(),trace=[];
 for(const [d,opts] of base){if(!domain(d)||!(opts instanceof Set)||![...opts].every(literal))throw Error('Invalid base option domain');result.set(d,new Set(opts));}
 for(const c of contributions){
   if(c?.status!=='candidate'||typeof c.id!=='string'||!c.id||seen.has(c.id)||c.ownerId!==ownerId||!domain(c.domain)||!literal(c.option)||
     !phases.has(c.phase)||!Number.isSafeInteger(c.priority)||typeof c.toggleable!=='boolean'||typeof c.value!=='boolean')throw Error('Unverified option contribution');
   seen.add(c.id);
 }
 for(const c of [...contributions].sort((a,b)=>a.priority-b.priority)){
   if(c.phase!==phase)continue;
   if(!result.has(c.domain))continue;
   const opts=result.get(c.domain);
   const active=matches(c.predicate,c.id,c.domain,new Set(opts));
   if(typeof active!=='boolean')throw Error('Unknown roll option predicate');
   if(!active)continue;
   let value=c.value;
   if(c.toggleable){
     const selection=toggleFor(c.id);
     if(selection?.ownerId!==ownerId||selection?.ruleInstanceId!==c.id||selection?.confirmed!==true||typeof selection.value!=='boolean')
       throw Error('Unverified toggle state');
     value=selection.value;
   }
   if(value)opts.add(c.option);else opts.delete(c.option);
   trace.push({id:c.id,domain:c.domain,option:c.option,value});
 }
 return {domains:result,trace};
}

// A check's combined option set has different deletion semantics from the
// preparation domain maps: all matching rules operate on ONE set, including
// false values deleting an option contributed by another check domain.
export function projectCheckOptions(base,checkDomains,contributions,{ownerId,matches,toggleFor}){
 if(typeof ownerId!=='string'||!ownerId||!(base instanceof Set)||![...base].every(literal)||
    !(checkDomains instanceof Set)||![...checkDomains].every(domain)||!Array.isArray(contributions)||
    typeof matches!=='function'||typeof toggleFor!=='function')throw Error('Invalid check option projection');
 const options=new Set(base),seen=new Set(),trace=[];
 for(const c of contributions){
   if(c?.status!=='candidate'||typeof c.id!=='string'||!c.id||seen.has(c.id)||c.ownerId!==ownerId||!domain(c.domain)||!literal(c.option)||
     !phases.has(c.phase)||!Number.isSafeInteger(c.priority)||typeof c.toggleable!=='boolean'||typeof c.value!=='boolean')throw Error('Unverified option contribution');
   seen.add(c.id);
 }
 for(const c of [...contributions].sort((a,b)=>a.priority-b.priority)){
   if(!checkDomains.has(c.domain))continue;
   const active=matches(c.predicate,c.id,c.domain,new Set(options));
   if(typeof active!=='boolean')throw Error('Unknown roll option predicate');
   if(!active)continue;
   let value=c.value;
   if(c.toggleable){
     const selection=toggleFor(c.id);
     if(selection?.ownerId!==ownerId||selection?.ruleInstanceId!==c.id||selection?.confirmed!==true||typeof selection.value!=='boolean')throw Error('Unverified toggle state');
     value=selection.value;
   }
   if(value)options.add(c.option);else options.delete(c.option);
   trace.push({id:c.id,domain:c.domain,option:c.option,value});
 }
 return {options,trace};
}
