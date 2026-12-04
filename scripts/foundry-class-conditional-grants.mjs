// Conditional dependencies are source-review evidence, not an acquisition
// plan. Never evaluate a predicate against a guessed actor or merge choices.
import {literalClassGrantShape} from './foundry-class-grant-graph.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const literal=x=>typeof x==='string'&&x.startsWith('Compendium.')&&x.trim()===x&&!/[{}@]/.test(x);
const flag=x=>typeof x==='string'&&/^[A-Za-z0-9_-]+$/.test(x);
const active=x=>x.ignored===undefined||x.ignored===false;
const nonempty=x=>Array.isArray(x)&&x.length>0;
const choiceKeys=new Set(['key','flag','choices','label','prompt','ignored','predicate','allowNoSelection','adjustName']);
const optionKeys=new Set(['value','label','predicate']);
const grantRef=/^\{item\|flags\.(?:system|pf2e)\.rulesSelections\.([A-Za-z0-9_-]+)\}$/;
export function reviewConditionalGrants(sourceIds,{stamp,ruleList,occurrence,dependency,typedTarget,predicateEvidence}){
 const records=[];
 for(const sourceId of [...new Set(sourceIds)].sort(cmp)){
  const rules=ruleList(sourceId),choices=[],conditionalGrants=[],dynamicConsumers=[],issues=[];
  for(const [i,r] of rules.entries()){
   if(!obj(r)||r.ignored===true)continue;
   if(r.key==='ChoiceSet'&&Array.isArray(r.choices)){
    const row=occurrence(sourceId,i),local=[],alternatives=[],seen=new Set();
    if(!active(r)||!flag(r.flag)||!r.choices.length||!Object.keys(r).every(k=>choiceKeys.has(k))||
       r.allowNoSelection!==undefined&&r.allowNoSelection!==false||r.adjustName!==undefined&&r.adjustName!==false)
     local.push('unsupported-choice-provider-fields');
    const predicate=predicateEvidence(sourceId,i,r.predicate);
    if(predicate.status==='blocked')local.push('unsupported-choice-provider-predicate');
    for(const [j,option] of r.choices.entries()){
     const objectOption=obj(option),value=objectOption?option.value:option;
     const path=objectOption?['choices',j,'value']:['choices',j];
     const a={index:j,path,raw:option,value:value??null,issues:[]};
     if(objectOption&&!Object.keys(option).every(k=>optionKeys.has(k)))a.issues.push('unsupported-choice-alternative-fields');
     if(objectOption&&Object.hasOwn(option,'predicate'))a.issues.push('alternative-predicate-review-required');
     if(!['string','number','boolean'].includes(typeof value)||typeof value==='number'&&!Number.isFinite(value)||value==='')a.issues.push('unsupported-choice-value');
     const key=JSON.stringify(value);
     if(seen.has(key))a.issues.push('duplicate-choice-value');seen.add(key);
     if(literal(value)){
      const id=row.id+'/ref:'+JSON.stringify(path),edge=dependency(id);
      const target=edge?.kind==='choice'&&edge.targetId?typedTarget(id,sourceId,edge.targetId,path,value,'choice'):null;
      if(target)a.target=target;
      else a.issues.push('unresolved-choice-reference');
     }else if(typeof value==='string'&&/[{}@]/.test(value))a.issues.push('dynamic-choice-value');
     alternatives.push(a);
    }
    if(alternatives.some(a=>a.issues.length))local.push('unresolved-or-unsupported-alternative');
    choices.push({occurrence:row,flag:r.flag??null,predicate,alternatives,issues:local,status:local.length?'blocked':'explicit-choice-source-review'});
   }
   if(r.key!=='GrantItem')continue;
   const row=occurrence(sourceId,i),path=['uuid'],id=row.id+'/ref:'+JSON.stringify(path);
   const predicate=predicateEvidence(sourceId,i,r.predicate);
   if(literal(r.uuid)&&r.predicate!==undefined&&(!Array.isArray(r.predicate)||r.predicate.length)){
    const edge=dependency(id),target=edge?.kind==='grant'&&edge.targetId?typedTarget(id,sourceId,edge.targetId,path,r.uuid,'grant'):null;
    const local=[];
    if(!literalClassGrantShape({...r,predicate:[]}))local.push('unsupported-grant-fields-or-lifecycle');
    if(predicate.status!=='syntax-only')local.push('unsupported-grant-predicate');
    if(!target)local.push('unresolved-conditional-target');
    conditionalGrants.push({occurrence:row,reference:r.uuid,predicate,target,issues:local,status:local.length?'blocked':'conditional-literal-source-review'});
   }
   const match=typeof r.uuid==='string'?grantRef.exec(r.uuid):null;
   if(match)dynamicConsumers.push({occurrence:row,flag:match[1],reference:r.uuid,predicate,raw:r,index:i});
  }
  const consumers=[];
  for(const c of dynamicConsumers){
   const providers=choices.filter(p=>p.flag===c.flag);
   // Include non-explicit providers in ambiguity checks; never pick one by order.
   const all=rules.filter(r=>r?.key==='ChoiceSet'&&r.flag===c.flag&&r.ignored!==true);
   const p=providers[0],local=[];
   if(providers.length!==1||all.length!==1)local.push('missing-or-ambiguous-explicit-provider');
   if(p&&Number(p.occurrence.id.split('/rule:').at(-1))>=c.index)local.push('provider-not-before-consumer');
   if(p?.issues.length)local.push('blocked-explicit-provider');
   if(!p||!p.alternatives.length||p.alternatives.some(a=>!a.target))local.push('non-reference-or-unresolved-choice-alternative');
   if(!literalClassGrantShape({...c.raw,uuid:'Compendium.review.placeholder',predicate:[]}))local.push('unsupported-grant-fields-or-lifecycle');
   if(!['absent','syntax-only'].includes(c.predicate.status))local.push('unsupported-consumer-predicate');
   consumers.push({occurrence:c.occurrence,flag:c.flag,reference:c.reference,predicate:c.predicate,provider:p?.occurrence??null,
    alternativeTargetIds:p?.alternatives.flatMap(a=>a.target?[a.target.target.id]:[])??[],issues:local,status:local.length?'blocked':'explicit-choice-grant-source-review'});
  }
  for(const c of choices)if(choices.filter(x=>x.flag===c.flag).length>1)issues.push({occurrence:c.occurrence,code:'duplicate-explicit-choice-flag'});
  if(choices.length||conditionalGrants.length||consumers.length)records.push({source:stamp(sourceId),choices,conditionalGrants,consumers,issues,inventoryComplete:false,
   requires:['authoritative-choice-and-option-producers','predicate-timing-and-context','grant-lifecycle','complete-root-and-native-overlap','independent-verification']});
 }
 const count=(key,status)=>records.reduce((n,r)=>n+r[key].filter(x=>!status||x.status===status).length,0);
 return {records,inventoryComplete:false,summary:{sources:records.length,explicitChoices:count('choices'),reviewableExplicitChoices:count('choices','explicit-choice-source-review'),conditionalGrants:count('conditionalGrants'),reviewableConditionalGrants:count('conditionalGrants','conditional-literal-source-review'),consumers:count('consumers'),reviewableConsumers:count('consumers','explicit-choice-grant-source-review'),runtimeBound:0,executable:0,verified:0}};
}
