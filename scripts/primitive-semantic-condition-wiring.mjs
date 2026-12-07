// Exact reviewed condition references -> existing native condition binder.
 // No new handler, implicit recovery policy, degree flattening or activation.
import {createReadStream,createWriteStream,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import readline from 'node:readline';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {bindReviewedConditionOperation} from '../src/lib/rules/integration/nativePrimitiveCondition.ts';
// Python validator emits sorted object keys; compare structural JSON,
// retaining array order and never confusing null with a missing field.
const canonical=x=>Array.isArray(x)?x.map(canonical):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const blocked=(code,detail)=>({stage:'blocked',code,...(detail?{detail}:{})});
const selected=(family,r)=>r.disposition==='mechanical-dependency'&&family.split(' / ').includes('condition.apply')&&r.targetId?.startsWith('conditions:');
const count=(s,needle)=>s.split(needle).length-1;
export function probeConditionReference(row,occurrence,identity){
 if(!row||row.id!==occurrence.sourceId||row.sourceFingerprint!==occurrence.sourceFingerprint||
    !identity||identity.fingerprint!==occurrence.targetFingerprint||identity.id!==occurrence.targetId)
  return blocked('stale-source-or-condition-identity');
 const path=occurrence.path,span=occurrence.evidenceSpan;
 if(!Array.isArray(path)||path.length!==4||!same(path.slice(0,3),['system','description','value'])||
    !Number.isSafeInteger(path[3])||!Array.isArray(span)||span.length!==2)return blocked('unsupported-evidence-path');
 const clauses=(row.prose??[]).filter(p=>p.start===span[0]&&p.end===span[1]);
 if(clauses.length!==1)return blocked('ambiguous-source-clause');
 const clause=clauses[0],anchor='@UUID['+occurrence.reference+']',offset=path[3]-clause.start;
 if(!same(clause.scope??null,occurrence.scope??null)||typeof clause.raw!=='string'||offset<0||
    !clause.raw.startsWith(anchor,offset)||count(clause.raw,anchor)!==1)return blocked('stale-or-ambiguous-anchor');
 if(clause.status!=='candidate'||!Array.isArray(clause.steps)||!clause.steps.length)return blocked('translation-needed');
 if(clause.parserComparison==='different-operations-review'||clause.parserComparison?.status==='different-operations-review')return blocked('parser-disagreement');
 const plan=compilePrimitiveSteps(clause.steps,{namespace:'semantic-condition:'+occurrence.id});
 if(plan.issues.length)return blocked('composition-compile-blocked',plan.issues.map(i=>({code:i.code,primitive:i.primitive,path:i.path})));
 const candidates=plan.operations.filter(o=>o.type==='condition.apply'&&o.data.conditionId===identity.id);
 if(candidates.length!==1)return blocked(candidates.length?'ambiguous-native-condition-operation':'no-exact-native-condition-operation');
 const operation=candidates[0];
 if(operation.data.name!==identity.name||operation.data.reference!==undefined&&operation.data.reference!==occurrence.reference)
  return blocked('condition-operation-identity-mismatch');
 // Supply only the catalog identity and an explicit duration declaration
 // already present in the translated operation. No invented DC, clock
 // subject, round policy or inherited duration. True denotes a potential
 // clock provider for binding, not an authorized live application.
 const authority={identities:identity.identities,...(operation.data.duration!=null?
  {durations:{[operation.id]:{kind:'explicit',policy:{}}}}:{})};
 const bound=bindReviewedConditionOperation(operation,authority,true);
 if(!bound.ok)return blocked('native-condition-binding-required',bound.reason);
 return {stage:'native-condition-leaf-bound',owner:'bindReviewedConditionOperation',
  clauseKey:clause.clauseKey,scope:clause.scope,operationId:operation.id,operationScope:operation.scope,
  ...(operation.when?{when:operation.when}:{}),data:bound.data,
  requirements:[...new Set([...operation.requirements,'complete-source-action','actual-owner-recipient-payment','original-degree-rank-stage-and-event-scope','exclusive-native-application'])],
  planOperations:plan.operations.length,planSchedules:plan.schedules.length,productionActivated:false};
}
async function* lines(file){for await(const l of readline.createInterface({input:createReadStream(file),crlfDelay:Infinity}))if(l.trim())yield JSON.parse(l);}
const bump=(o,k)=>{o[k]=(o[k]??0)+1;};
export async function run(content,handoff,out){
 const catalog=readFileSync(new URL('../data/pf2e-source/conditions-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(JSON.parse);
 const identities=Object.fromEntries(catalog.map(c=>[c.id,c.name]));
 const index=new Map(catalog.map(c=>[c.id,{id:c.id,name:c.name,fingerprint:createHash('sha256').update(JSON.stringify(c)).digest('hex'),identities}]));
 const wanted=new Map(),seen=new Set(),stages={},reasons={},families=new Map();let total=0,low=0;
 for await(const group of lines(handoff))for(const occurrence of group.occurrences){
  if(!selected(group.family,occurrence))continue;
  if(seen.has(occurrence.id)||occurrence.sourceDefinition!==undefined&&occurrence.sourceDefinition!==group.definition)throw Error('Duplicate or mismatched semantic condition occurrence');
  seen.add(occurrence.id);total++;low+=Number(occurrence.low===true);
  const list=wanted.get(occurrence.sourceId)??[];list.push({...occurrence,family:group.family,sourceDefinition:group.definition});wanted.set(occurrence.sourceId,list);
 }
 const stream=createWriteStream(join(out,'semantic-condition-wiring.jsonl'),{flags:'wx'});let processed=0;
 async function emit(occurrence,result){
  processed++;bump(stages,result.stage);if(result.code)bump(reasons,result.code+':'+(typeof result.detail==='string'?result.detail:''));
  const f=families.get(occurrence.family)??{family:occurrence.family,occurrences:0,low:0,stages:{}};f.occurrences++;f.low+=Number(occurrence.low===true);bump(f.stages,result.stage);families.set(f.family,f);
  if(!stream.write(JSON.stringify({occurrence,...result,productionActivated:false})+'\n'))await once(stream,'drain');
 }
 try{
  for await(const row of lines(content)){
   const list=wanted.get(row.id);if(!list)continue;
   wanted.delete(row.id);
   for(const occurrence of list)await emit(occurrence,probeConditionReference(row,occurrence,index.get(occurrence.targetId)));
  }
  for(const list of wanted.values())for(const occurrence of list)await emit(occurrence,blocked('missing-current-source'));
 }finally{stream.end();await once(stream,'finish');}
 if(processed!==total)throw Error('Incomplete condition reference sweep');
 const report={schemaVersion:1,occurrences:total,lowOccurrences:low,stages,reasons,families:[...families.values()].sort((a,b)=>b.low-a.low||b.occurrences-a.occurrences),productionActivated:0,
  scope:'Exact matched mechanical-dependency references in condition.apply families targeting canonical conditions; native leaf binding only, with original ownership and lifecycle requirements retained. Constraints and other target types are not attempted.'};
 writeFileSync(join(out,'semantic-condition-wiring-summary.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log('SEMANTIC_CONDITION_WIRING '+JSON.stringify(report));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [,,content,handoff,out]=process.argv;if(!content||!handoff||!out)throw Error('Expected current content JSONL, semantic family handoff JSONL, output directory');await run(content,handoff,out);
}
