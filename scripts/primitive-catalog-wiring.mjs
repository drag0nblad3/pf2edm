// Catalog-wide candidate wiring, not a production approval or a second executor.
// Run with Bun so the exact existing TypeScript native binders are exercised.
import {createReadStream,createWriteStream,readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import readline from 'node:readline';
import {execFileSync} from 'node:child_process';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {compileOutcomeCandidates} from '../src/lib/rules/core/primitiveOutcomeCandidates.mjs';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry.ts';
import {PrimitiveNativeRegistry} from '../src/lib/rules/core/primitiveNativeBinding.ts';
import {nativePrimitiveHealing} from '../src/lib/rules/integration/nativePrimitiveHealing.ts';
import {nativePrimitiveCondition} from '../src/lib/rules/integration/nativePrimitiveCondition.ts';
import {nativePrimitiveSave} from '../src/lib/rules/integration/nativePrimitiveSave.ts';
import {nativePrimitiveDamage} from '../src/lib/rules/integration/nativePrimitiveDamage.ts';
import {nativePrimitivePredicate} from '../src/lib/rules/integration/nativePrimitivePredicate.ts';
import {translateRule} from '../src/lib/rules/imports/foundryTranslation.mjs';

const exactSelectors=new Map(['ac','initiative','land-speed','fortitude','reflex','will','perception','acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'].map(s=>[s,s]));
const sourceKind=t=>({spell:'spell',feat:'feat',condition:'condition',action:'basic',ability:'creature',melee:'creature',effect:'item',affliction:'condition',ancestry:'ancestry',class:'class',hazard:'hazard',npc:'creature'}[t]??'item');
const ownerFor=k=>['GrantItem','ChoiceSet'].includes(k)?'acquisition': ['Aura','EphemeralEffect','FastHealing','TempHP','LoseHitPoints','SpecialResource','Immunity'].includes(k)?'lifecycle-or-scoped-effect': ['ActiveEffectLike','ItemAlteration','BaseSpeed','Sense','CreatureSize','MartialProficiency'].includes(k)?'derived-or-item': 'owned-rule-element';
const codes=issues=>issues.map(i=>({code:i.code,message:i.message,ruleId:i.ruleId??i.path,primitive:i.primitive}));
const reason=(code,message)=>({code,message});
const issueKey=i=>i.primitive?i.code+':'+i.primitive:i.code;
const unique=xs=>[...new Set(xs)].sort();
const sourceOf=r=>({id:r.id,name:r.name,kind:sourceKind(r.type),origin:'pinned-translation:'+r.sourceFingerprint});
const planInfo=p=>({operations:p.operations.map(o=>({id:o.id,type:o.type,scope:o.scope,requirements:o.requirements})),declarations:p.declarations.map(d=>d.type),schedules:p.schedules.length});
const fixtureLookup=()=>undefined;
const neverAuthorize=()=>undefined;
const neverEligible=()=>false;
// No executable gameplay context, no fabricated eligibility, DC, roll scope,
// payment or duration. Binding-only assumptions are explicit and disposable.
export function createBindingProbe(identities={}){
 const registry=new PrimitiveNativeRegistry();
 registry.register('vitality.healing',nativePrimitiveHealing(fixtureLookup,neverEligible).contract);
 registry.register('condition.apply',nativePrimitiveCondition(fixtureLookup,neverEligible).contract);
 registry.register('check.save',nativePrimitiveSave(fixtureLookup,neverAuthorize));
 registry.register('damage.apply',nativePrimitiveDamage(fixtureLookup,neverAuthorize).contract);
 registry.register('context.predicate',nativePrimitivePredicate(fixtureLookup,neverAuthorize));
 return (row,entryId,steps)=>{
  const actionId='wiring-probe:'+row.id+':'+entryId;
  const plan=compilePrimitiveSteps(steps,{namespace:actionId});
  const info=planInfo(plan);
  if(plan.issues.length)return {stage:'compile-blocked',issues:codes(plan.issues),...info};
  if(!plan.operations.length)return {stage:'declaration-only',issues:[reason('declaration-owner-required','No immediate effect; bind through the declaration owner')],...info};
  const source=sourceOf(row);
  // The review token is intentionally scoped to a disposable diagnostic
  // registry, NOT independent RAW review. Output is always partial.
  const review={sourceId:row.id,sourceFingerprint:row.sourceFingerprint,steps,fullActionReview:'approved',
   action:{id:actionId,source,traits:{},costs:[],target:{kind:'single',min:1,max:1}}};
  const authority={identities,ordinaryHealing:true,ordinaryDamage:true,normalSpellSave:true,
   magical:row.type==='spell',rollPolicy:'individual',recipientPredicates:true,
   castRank:row.type==='spell'&&Number.isSafeInteger(row.level)?Math.max(1,row.level):1};
  const bound=registry.bind({sourceId:row.id,sourceFingerprint:row.sourceFingerprint,steps},review,authority);
  if(!bound.ok)return {stage:'binding-blocked',issues:codes(bound.issues),...info};
  // Strip the automation claim from the temporary bind result. Never register
  // it in the game, and never persist the synthetic approval.
  return {stage:'draft-bound',issues:[reason('production-authority-required','Independent source, owner, target, cost and lifecycle review required')],...info,
   draft:{...bound.definition,automation:'partial'}};
 };
}
function probeRule(row,r,rawRules){
 const owner=ownerFor(r.key);
 if(r.status==='disabled'||r.supplement?.coverage==='presentation-source-declaration')return {stage:'excluded',owner,issues:[]};
 const issues=[];
 const raw=rawRules[r.index];
 if(raw&&r.key==='FlatModifier'){
  // Actual shared source translator and registry. Unknown predicates/selectors
  // fail closed; do not turn them into true or manufacture numeric facts.
  const record={id:row.id,name:row.name,type:row.type,parentId:row.parentId??null,file:row.sourceFile??'pinned',system:{actionType:{value:row.operations?.find(o=>o.evidence==='system.actionType/actions/time')?.input?.actionType},rules:rawRules}};
  const translated=translateRule(record,raw,r.index,{selectors:exactSelectors,options:new Map(),allowDisplayLabel:true});
  if(translated.status==='candidate'&&translated.modifier){
   const {id,source,predicate,...data}=translated.modifier;
   const element={id,source,predicate,type:'FlatModifier',data};
   const registry=new RuleRegistry();
   const result=registry.collect([element],{actorId:'fixture-owner',targetIds:[],actionId:'wiring-probe',source,traits:{},facts:{},options:[]});
   if(!result.issues.length&&result.modifiers.length===1)return {stage:'draft-bound',owner,issues:[reason('production-owner-required','Verify ownership, base inclusion and actual statistic consumer')],draft:element};
   issues.push(...codes(result.issues));
   if(!result.issues.length)issues.push(reason('predicate-or-collection-miss','No modifier collected in bounded fixture'));
  }else issues.push(reason(translated.code??'translation-rejected',translated.message??'Native source translator rejected occurrence'));
 }
 for(const i of r.review?.issues??[])issues.push(reason(typeof i==='string'?i:'structured-review-issue',typeof i==='string'?i:JSON.stringify(i)));
 if(!issues.length)issues.push(reason(r.status==='lowered'?'native-owner-binding-required':'structured-'+r.status,'Requires '+owner+' handoff for '+r.key));
 return {stage:r.status==='lowered'?'owner-binding-required':'binding-blocked',owner,issues};
}
export function inspectRow(row,probe){
 if(!row.id||!row.name||!/^[a-f0-9]{64}$/.test(row.sourceFingerprint??''))throw Error('Invalid translated row identity: '+row.id);
 const entries=[],add=(id,lane,result,evidence={})=>entries.push({id,lane,...evidence,...result});
 const safeProbe=(id,steps)=>{try{return probe(row,id,steps);}catch(e){return {stage:'exception',issues:[reason('binding-exception',String(e))]};}};
 const actionType=row.operations?.find(o=>o.evidence==='system.actionType/actions/time')?.input?.actionType;
 const passive=actionType==='passive'||['effect','condition','affliction'].includes(row.type);
 const lanes=row.compositionReview?.layers??[];
 const role=passive?'passive-or-lifecycle':'action-component';
 // Existing owner-link compiler handles complete and partial degree graphs.
 const outcomes=compileOutcomeCandidates(row);
 const linkedClauses=new Set(outcomes.flatMap(o=>o.steps?[...(o.clauses??[]).map(c=>c.clauseKey),...(o.owner?.clause?[o.owner.clause.clauseKey]:[])]:[]));
 for(const o of outcomes){
  const id='outcome:'+o.layerKey+':'+o.segment;
  const result=o.steps?safeProbe(id,o.steps):{stage:'binding-blocked',issues:[reason(o.reason,'Outcome needs exact check ownership')]};
  if(o.steps&&!o.full)result.issues.push(reason('incomplete-outcome-coverage','Missing or unresolved degree: '+[...o.missingDegrees,...o.unresolvedDegrees].join(',')));
  add(id,role,result,{fullOutcome:o.full??false});
 }
 for(const [li,layer] of lanes.entries())for(const [si,s] of layer.segments.entries()){
  for(const u of s.unresolved??[])add('span:'+li+':'+si+':'+u.index,'unresolved-source',{stage:'source-blocked',issues:[reason('unresolved-source-span','Untranslated mechanical source span')]},{span:[u.start,u.end],clauseKey:u.clauseKey});
  const clauses=[...(s.clauses??[]),...Object.values(s.branches??{}).flat()];
  for(const [ci,c] of clauses.entries()){
   if(linkedClauses.has(c.clauseKey)&&layer.sourceLayer==='base')continue;
   const id='clause:'+li+':'+si+':'+ci;
   // A free-standing effect from a degree, alternate mode, or passive is
   // NOT a standalone action. Compile it, retain the native owner gap.
   const scoped=passive||s.kind==='outcomes'||s.heightened!==null||s.section!==null||s.list!==null||layer.sourceLayer!=='base';
   let result;
   if(scoped){
    const p=compilePrimitiveSteps(c.steps);
    result={stage:p.issues.length?'compile-blocked':'owner-binding-required',issues:[...codes(p.issues),reason('scoped-owner-required','Requires original degree, mode, passive or lifecycle owner')],...planInfo(p)};
   }else result=safeProbe(id,c.steps);
   if(c.parserComparison==='different-operations-review')result.issues.push(reason('parser-disagreement','Translation alternatives require arbitration'));
   add(id,role,result,{clauseKey:c.clauseKey,span:[c.start,c.end],layer:layer.sourceLayer});
  }
  // Attempt the complete ordinary segment, not just individual leaves.
  if(!passive&&s.kind==='ordinary'&&layer.sourceLayer==='base'&&s.heightened===null&&s.section===null&&s.list===null&&!s.unresolved?.length&&clauses.length>1&&clauses.every(c=>!linkedClauses.has(c.clauseKey)&&c.parserComparison!=='different-operations-review')){
   const id='segment:'+li+':'+si;
   add(id,'action-composition',safeProbe(id,clauses.flatMap(c=>c.steps)),{clauses:clauses.map(c=>c.clauseKey)});
  }
 }
 const rawRules=[];
 for(const o of row.operations??[]){
  const index=/^system\.rules\.(\d+)$/.exec(o.evidence??'');
  if(index)rawRules[Number(index[1])]=o.input?.fields??o.input;
 }
 for(const r of row.structuredRuleReview??[]){
  const result=probeRule(row,r,rawRules);
  add(r.id??'rule:'+r.index,'structured-rule',result,{key:r.key,rawFingerprint:r.sourceFingerprint});
  if(r.supplement?.steps?.length&&r.supplement.coverage!=='presentation-source-declaration'){
   const p=compilePrimitiveSteps(r.supplement.steps);
   add((r.id??'rule:'+r.index)+':supplement','structured-supplement',{stage:p.issues.length?'compile-blocked':'owner-binding-required',owner:ownerFor(r.key),issues:[...codes(p.issues),reason('structured-owner-required','Supplement requires exact native source owner')],...planInfo(p)});
  }
 }
 for(const [i,p] of (row.profiles??[]).entries()){
  // Structured spell profiles use a different input schema: preserve the
  // existing compiler's rank result, do not pretend they are prose leaves.
  add('profile:'+i,'rank-profile',{stage:p.status==='structured-candidate'?'owner-binding-required':'source-blocked',issues:[...(p.blockers??[]).map(b=>reason('profile:'+b,String(b))),reason('rank-profile-owner-required','Existing spell profile materialization and production cast gateway required')]},{rank:p.rank,overlayId:p.overlayId});
 }
 for(const [i,o] of (row.operations??[]).entries()){
  if(o.status==='hypothesis'||/^system\.rules\./.test(o.evidence??'')||String(o.evidence??'').startsWith('description.'))continue;
  if(o.evidence==='system.actionType/actions/time'&&actionType==='passive'&&!o.input?.cost)continue;
  add('field:'+i,'source-declaration',{stage:'owner-binding-required',issues:[reason('declaration:'+o.primitive,'Requires authoritative source-field consumer')]},{evidence:o.evidence});
 }
 for(const [i,d] of (row.sourceDependencies??[]).entries()){
  if(d.disabled||d.kind==='source-origin')continue;
  add('dependency:'+i,'dependency',{stage:'owner-binding-required',issues:[reason('dependency:'+String(d.status),'Exact reference and acquisition/lifecycle authority required')]},{reference:d.reference,targetId:d.targetId});
 }
 if(row.strikeSource)add('strike','native-strike',{stage:'owner-binding-required',issues:[reason('strike-owner-required','Use native Strike ownership, packet and sibling effect links')]});
 for(const g of row.compositionReview?.gaps??[])if(g!=='source-and-runtime-authority-review'&&g!=='unresolved-source-span')add('gap:'+g,'source-review',{stage:'source-blocked',issues:[reason(g,'Whole-source review gap')]});
 for(const b of row.blockers??[])if(!['source-and-runtime-review-required','complete-prose-review','no-translated-mechanics'].includes(b)&&!b.startsWith('rule-family-binding-review:'))add('blocker:'+b,'source-review',{stage:'source-blocked',issues:[reason(b,'Source translation blocker')]});
 const active=entries.filter(e=>e.stage!=='excluded');
 const drafts=active.filter(e=>e.stage==='draft-bound');
 return {id:row.id,name:row.name,type:row.type,rootId:row.rootId??row.id,reviewKey:row.reviewKey??row.id,sourceFingerprint:row.sourceFingerprint,
  priorityLevel:row.priorityLevel??row.level??null,stage:!active.length?'no-mechanical-candidate':drafts.length?'drafts-available':'blocked',productionActivated:false,entries};
}
export function makeSummary(){
 const stages={},entryStages={},batches=new Map(),groups=new Set(),sources=new Set();
 return {add(row){
  if(sources.has(row.id))throw Error('Duplicate input source '+row.id);
  sources.add(row.id);groups.add(row.reviewKey);
  stages[row.stage]=(stages[row.stage]??0)+1;
  const seen=new Set();
  for(const e of row.entries){
   entryStages[e.stage]=(entryStages[e.stage]??0)+1;
   for(const key of unique(e.issues.map(issueKey))){
    const k=e.lane+':'+key;
    const b=batches.get(k)??{key:k,entries:0,sources:0,groups:new Set(),examples:[]};
    b.entries++;b.groups.add(row.reviewKey);
    if(!seen.has(k)){b.sources++;seen.add(k);if(b.examples.length<5)b.examples.push({id:row.id,name:row.name});}
    batches.set(k,b);
   }
  }
 },finish(){return {schemaVersion:1,scope:'Every translated source at all levels; distinct source rows, original review keys, and overlapping entry-level diagnostics. Diagnostic draft binding only; no gameplay execution or activation.',sources:sources.size,reviewGroups:groups.size,stages,entryStages,productionActivated:0,
  batches:[...batches.values()].map(b=>({...b,groups:b.groups.size})).sort((a,b)=>b.groups-a.groups||b.sources-a.sources||a.key.localeCompare(b.key))};}};
}
function conditionIdentities(){
 const rows=readFileSync(new URL('../data/pf2e-source/conditions-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(JSON.parse);
 const counts=new Map();for(const r of rows)counts.set(r.name,(counts.get(r.name)??0)+1);
 return Object.fromEntries(rows.filter(r=>counts.get(r.name)===1).map(r=>[r.id,r.name]));
}
export async function run(input,out){
 mkdirSync(out,{recursive:false});
 const stream=createWriteStream(join(out,'sources.jsonl'),{flags:'wx'});
 const summary=makeSummary(),probe=createBindingProbe(conditionIdentities());
 try{
  for await(const line of readline.createInterface({input:createReadStream(input),crlfDelay:Infinity})){
   if(!line.trim())continue;
   const result=inspectRow(JSON.parse(line),probe);
   summary.add(result);
   if(!stream.write(JSON.stringify(result)+'\n'))await once(stream,'drain');
  }
 }finally{stream.end();await once(stream,'finish');}
 const report=summary.finish();
 if(!report.sources)throw Error('No translated sources in input');
 report.repositoryRevision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 writeFileSync(join(out,'summary.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log('CATALOG_WIRING '+JSON.stringify({...report,batches:report.batches.slice(0,25)}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [,,input,out]=process.argv;
 if(!input||!out)throw Error('Usage: bun scripts/primitive-catalog-wiring.mjs content.jsonl new-output-directory');
 await run(input,out);
}
