// Scoped literal roll options, not UI toggles or activation authorization.
// Upstream sets/deletes in an ordered domain record. Recompute from a trusted
// base instead of permanently modifying the owner's options.
import {translatePredicate} from '../../src/lib/rules/imports/foundryTranslation.mjs';
const fields=new Set(['key','domain','option','value','toggleable','phase','priority','predicate','ignored','label','placement','suboptions','selection','alwaysActive','mergeable']);
const phases=new Set(['applyAEs','beforeDerived','afterDerived','beforeRoll']);
const literal=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9:_-]*$/.test(s)&&!/:{2,}|-{2,}/.test(s);
const domain=s=>typeof s==='string'&&/^[a-z0-9-]+$/.test(s)&&/[a-z]/.test(s);
const reject=code=>({status:'unsupported',code});
export function compileRollOption(rule,{domains=new Map(),options=new Map(),predicateOptions=new Map(),allowDisplayMetadata=false}={}){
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
 const display={};
 for(const field of ['label','placement']){
   if(!Object.hasOwn(rule,field))continue;
   if(!allowDisplayMetadata||typeof rule[field]!=='string'||!rule[field].trim()||rule[field].length>512||/[{}@]/.test(rule[field]))return reject('unreviewed-display-metadata');
   if(field==='placement'&&rule.toggleable!==true)return reject('invalid-placement');
   display[field]=rule[field];
 }
 if(rule.mergeable!==undefined&&rule.mergeable!==false)return reject('unsupported-merge');
 if(rule.alwaysActive!==undefined&&typeof rule.alwaysActive!=='boolean')return reject('invalid-always-active');
 const suboptions=[];
 if(Object.hasOwn(rule,'suboptions')){
   if(!Array.isArray(rule.suboptions)||rule.suboptions.length>64)return reject('unsupported-suboptions');
   const seen=new Set();
   for(const sub of rule.suboptions){
     if(!sub||typeof sub!=='object'||Array.isArray(sub)||Object.keys(sub).some(k=>!['value','label','predicate'].includes(k))||
       !literal(sub.value)||seen.has(sub.value)||typeof sub.label!=='string'||!sub.label.trim()||sub.label.length>512||/[{}@]/.test(sub.label)||
       (Object.hasOwn(sub,'predicate')&&(!Array.isArray(sub.predicate)||sub.predicate.length!==0))||!allowDisplayMetadata)return reject('unsupported-suboption');
     const mapped=options.get(rule.option+':'+sub.value);
     if(!literal(mapped)||mapped===mappedOption||suboptions.some(s=>s.option===mapped))return reject('unbound-suboption');
     seen.add(sub.value);suboptions.push({value:sub.value,option:mapped,label:sub.label});
   }
 }
 if((suboptions.length||rule.alwaysActive===true||Object.hasOwn(rule,'selection'))&&rule.toggleable!==true)return reject('invalid-suboption-toggle');
 if(rule.alwaysActive===true&&!suboptions.length)return reject('invalid-always-active');
 if(Object.hasOwn(rule,'selection')&&(!literal(rule.selection)||!suboptions.some(s=>s.value===rule.selection)))return reject('invalid-selection');
 const p=translatePredicate(Object.hasOwn(rule,'predicate')?rule.predicate:[],predicateOptions);
 if(p.status!=='candidate')return reject('predicate:'+p.code);
 return {status:'candidate',domain:mappedDomain,option:mappedOption,phase,priority,toggleable:rule.toggleable===true,
   value:rule.value??!rule.toggleable,predicate:p.predicate,suboptions,alwaysActive:rule.alwaysActive===true,display};
}

// The confirmed state must identify the exact occurrence. Do not silently
// select the first alternative or use a stale authored default.
function confirmedOption(c,ownerId,toggleFor){
 let value=c.value,full=c.option;
 if(c.toggleable){
   const selection=toggleFor(c.id);
   if(selection?.ownerId!==ownerId||selection?.ruleInstanceId!==c.id||selection?.confirmed!==true||typeof selection.value!=='boolean')throw Error('Unverified toggle state');
   value=c.alwaysActive===true||selection.value;
   if(c.suboptions?.length){
     const selected=c.suboptions.find(s=>s.value===selection.selection);
     if(!selected)throw Error('Unverified suboption selection');
     full=selected.option;
   }
 }
 return {value,full};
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
   const {value,full}=confirmedOption(c,ownerId,toggleFor);
   if(value){opts.add(c.option);opts.add(full);}else{opts.delete(c.option);opts.delete(full);}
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
   const {value,full}=confirmedOption(c,ownerId,toggleFor);
   if(value)options.add(full);else options.delete(full);
   trace.push({id:c.id,domain:c.domain,option:c.option,value});
 }
 return {options,trace};
}
