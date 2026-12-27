// Canonical definition sweep: actual native shape/owner probes, not gameplay admission.
// Raw source sweep stays available as a separate comparison baseline.
import {createReadStream,createWriteStream,readFileSync,writeFileSync,mkdirSync,openSync,readSync,closeSync} from 'node:fs';
import {once} from 'node:events';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import readline from 'node:readline';
import {probeNormalizedPacket} from './primitive-damage-packet-wiring.mjs';
import {createBindingProbe,inspectRow} from './primitive-catalog-wiring.mjs';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry.ts';
import {spendAction} from '../src/lib/rules/resolution/resources.ts';
import {withinCreatureReach} from '../src/lib/rules/combat/gridGeometry.ts';
import {lowerReviewedDuration} from '../src/lib/rules/effects/reviewedDurationTranslation.ts';
import {bindDurationTemplate} from '../src/lib/rules/effects/durationBinding.ts';
import {bindReviewedFormula} from '../src/lib/rules/integration/reviewedPrimitiveValues.ts';
import {reviewRecurringPrimitiveShape} from '../src/lib/rules/integration/reviewedRecurringPrimitive.ts';
import {bindReviewedPrimitiveSaveProfile} from '../src/lib/rules/integration/reviewedPrimitiveSaveProfile.ts';
import {lookupCompendiumSpell,spellFromCompendium,reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium.ts';
import {strikeRequest} from '../src/lib/rules/integration/basicCombatActions.ts';
import {expandGrantGraph} from '../src/lib/rules/imports/grantGraph.ts';
import {equipmentModeProfile,equipmentModeAction} from '../src/lib/rules/integration/equipmentModeDefinitions.ts';
import {getBasicCombatRegistry} from '../src/lib/rules/integration/basicCombatRegistry.ts';
import {lookupArchivedFeatMechanics} from '../src/data/compendium/feat-facts/index.ts';
import {equalJson} from '../src/lib/rules/core/predicates.ts';
import {readSourcePacks} from './audit-content-fidelity.mjs';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const concepts=new Map(json('../src/lib/rules/diagnostics/mechanicalConcepts.json').map(x=>[x.id,x]));
const grants=json('../src/data/compendium/runtime-class-grants.json');
const grantNodes=new Map(grants.nodes.map(n=>[n.id,n]));
const unique=xs=>[...new Set(xs)].sort();
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>object(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const issue=(code,message)=>({code,message});
const yes=(owner,evidence,remaining='source-instance authority required')=>({stage:'native-shape-bound',owner,evidence,issues:[issue('instance-authority',remaining)]});
const no=(owner,code,message)=>({stage:'native-owner-gap',owner,issues:[issue(code,message)]});
const pool={regular:3,quickened:0,quickenedActions:[],reactionAvailable:true};
const parseCost=v=>{
 if(!exact(v,['actionType','cost']))return;
 const {actionType:a,cost:c}=v;
 if((a==='action'||a===null)&&[1,2,3,'1','2','3'].includes(c))return Number(c);
 if(a==='reaction'&&(c===null||c===undefined||c==='reaction')||a===null&&c==='reaction')return 'reaction';
 if(a==='free'&&(c===null||c==='free')||a===null&&c==='free')return 0;
};
const fixedRange=v=>{if(!exact(v,['value'])||typeof v.value!=='string')return;const m=/^([1-9][0-9]{0,3}) feet?$/.exec(v.value);return m?Number(m[1]):v.value==='touch'?5:undefined;};
export function probeDeclaration(field,sourceType){
 const v=field.input,p=field.primitive;
 if(p==='resource.cost'&&field.evidence==='system.actionType/actions/time'){
  const cost=parseCost(v);
  if(cost===undefined)return no('spendAction','variable-or-noncombat-cost','Needs exact activity, frequency, reaction window or mode');
  const result=spendAction(pool,'diagnostic',cost);
  if(!result.ok||pool.regular!==3||result.pool.regular!==3-(typeof cost==='number'?cost:0)||result.pool.reactionAvailable===(cost==='reaction'))return no('spendAction','cost-fixture-rejected','Native fixed cost check failed');
  return yes('spendAction',{cost},'Actual action/slot payment and action eligibility still required');
 }
 if(p==='target.reach'&&field.evidence==='system.range'){
  const feet=fixedRange(v);
  if(feet===undefined||feet%5!==0)return no('withinCreatureReach','range-shape','Nonliteral or non-grid range needs exact geometry/target policy');
  // Test a legal boundary and a point outside it using the same native footprint math.
  const origin={x:0,y:0,size:'Medium'},boundary={x:feet/5,y:0,size:'Medium'},outside={...boundary,x:boundary.x+1};
  if(!withinCreatureReach(origin,boundary,feet)||withinCreatureReach(origin,outside,feet))return no('withinCreatureReach','range-fixture-rejected','Native geometry boundary failed');
  return yes('withinCreatureReach',{feet},'Actual footprints, line of effect, target eligibility and range kind required');
 }
 if(p==='effect.duration'&&field.evidence==='system.duration'){
  if(!object(v)||Object.keys(v).some(k=>!['value','sustained'].includes(k))||typeof v.value!=='string'||v.sustained!==undefined&&typeof v.sustained!=='boolean')
   return no('bindDurationTemplate','duration-shape','Nonliteral duration or additional source fields');
  if(!v.value.trim()&&!v.sustained)return {stage:'supporting-evidence',owner:'duration',issues:[],evidence:'No explicit duration declaration; not an inferred instantaneous lifetime'};
  const m=/^([1-9][0-9]{0,5}) (rounds?|minutes?|hours?|days?|weeks?)$/.exec(v.value);
  if(!m||v.sustained)return no('bindDurationTemplate','duration-policy','Needs explicit sustained, round, event or special duration policy');
  const lowered=lowerReviewedDuration({value:Number(m[1]),unit:m[2]});
  if(!lowered.ok)return no('bindDurationTemplate','duration-policy',lowered.reason);
  const bound=bindDurationTemplate(lowered.template,{originId:'origin',recipientId:'recipient',clock:{kind:'elapsed',nowSeconds:0}});
  return yes('bindDurationTemplate',{template:lowered.template,fixture:bound},'Actual application owner, clock and expiration dispatch required');
 }
 if(p==='damage.combat-application'&&field.evidence?.startsWith('system.damage.')){
  const result=probeNormalizedPacket(v,sourceType);
  if(!result.ok)return no('native-damage-packet',result.code,result.message);
  return yes(result.owner,{packet:result.packet,fixture:result.fixture,requires:result.requires},result.requires.join('; '));
 }
 return null;
}
export function probeBasicPacket(row,packet){
 const hit=lookupCompendiumSpell(row.name);
 if(!hit||hit.sourceId!==row.id||hit.r!==packet.baseRank||row.parentId!==null)return no('bindReviewedPrimitiveSaveProfile','exact-production-source-required','No exact standalone production compendium identity');
 const rank=packet.baseRank;
 const entry=spellFromCompendium(hit,{id:'diagnostic:'+row.id,name:hit.n,rank,tradition:'arcane',isFocus:false,isCantrip:false,isInnate:false},rank);
 if(reviewedAtomicDirectSaveSource(entry)!==row.id)return no('bindReviewedPrimitiveSaveProfile','independent-save-admission-required','Existing shared save consumer available; exact reviewed production rank not admitted');
 const review={sourceId:row.id,sourceFingerprint:row.sourceFingerprint,steps:packet.steps,fullActionReview:'approved',
  action:{id:'diagnostic:'+row.id,source:{id:row.id,name:row.name,kind:'spell'},traits:{},costs:[],target:{kind:'single',min:1,max:1}}};
 const expected={saveType:entry.saveType,damageComponents:entry.damageComponents,saveOutcomes:entry.saveOutcomes};
 const bound=bindReviewedPrimitiveSaveProfile(review,review,{expected,rollPolicy:'shared',castOnOriginTurn:true,recipientsExcludeOrigin:false,conditions:{identities:{}}});
 if(!bound.ok)return no('bindReviewedPrimitiveSaveProfile','native-profile-mismatch',bound.reason);
 return {stage:'existing-profile-match',owner:'bindReviewedPrimitiveSaveProfile',evidence:{rank,profile:bound.profile},issues:[issue('instance-authority','Existing admitted profile matches; actor, target, payment and gameplay remain untested here')]};
}
export function probeStructured(row,rule,raw){
 if(!raw||rule.status==='disabled')return null;
 if(['Resistance','Weakness'].includes(rule.key)&&Object.keys(raw).every(k=>['key','type','value','predicate','ignored'].includes(k))&&
  (raw.predicate===undefined||Array.isArray(raw.predicate)&&!raw.predicate.length)&&Number.isSafeInteger(raw.value)&&raw.value>=0){
  const source={id:row.id,name:row.name,kind:'feat'},id=rule.id;
  const r=new RuleRegistry().collect([{id,source,type:rule.key,data:{type:raw.type,value:raw.value}}],{actorId:'fixture',targetIds:[],actionId:'mitigate',source,traits:{},facts:{},options:[],roll:{id:'fixture-roll',kind:'damage',selector:'damage-mitigation',subjectId:'fixture'}});
  if(!r.issues.length&&r.damageDefenses.length===1)return yes('RuleRegistry.damageDefense',r.damageDefenses[0],'Actual acquired or active source, damage context and exclusivity required');
  return no('RuleRegistry.damageDefense','defense-shape',r.issues.map(i=>i.message).join('; ')||'No native defense');
 }
 if(rule.key==='GrantItem'){
  const node=grantNodes.get(row.id),edge=node?.grants.find(e=>e.id===rule.id&&e.reference===raw.uuid);
  if(!edge)return no('expandGrantGraph','grant-review-required','Existing grant graph lacks this exact reviewed occurrence; resolve target and lifecycle first');
  const r=expandGrantGraph('fixture',[{sourceId:row.id,level:Math.max(1,edge.minLevel)}],grants.nodes);
  if(!r.issues.length&&r.grants.some(g=>g.sourceId===edge.targetId))return {stage:'existing-profile-match',owner:'expandGrantGraph',evidence:{edge},issues:[issue('instance-authority','Exact reviewed edge expands in fixture; actual acquisition still required')]};
  return no('expandGrantGraph','grant-closure-rejected',r.issues.map(i=>i.message).join('; ')||'Target not expanded');
 }
 return null;
}
const pinnedModeRevision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const modeDigest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
let reviewedModeSources;
export function equipmentModeSourceWitness(id){
 if(!equipmentModeProfile(id))return;
 if(!reviewedModeSources){
  const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),manifest=json('../data/pf2e-source/manifest.json');
  if(manifest.revision!==pinnedModeRevision)throw Error('Equipment mode review revision changed');
  reviewedModeSources=new Map(readSourcePacks(root,manifest,['feats']).filter(r=>equipmentModeProfile(r.id)).map(r=>[r.id,r]));
 }
 return reviewedModeSources.get(id);
}
/** Exact structured occurrences corroborate an already registered native
 * action. Never infer selection, requirements, traits, or full source
 * coverage from a toggleable RollOption alone. */
export function probeEquipmentMode(row,lookup=id=>getBasicCombatRegistry().action(id)){
 const profile=equipmentModeProfile(row.id);
 if(!profile)return null;
 const owner='equipment.mode-toggle';
 const fail=(code,message)=>({...no(owner,code,message),matchedRuleIds:[]});
 const archive=equipmentModeSourceWitness(row.id),facts=lookupArchivedFeatMechanics(row.id);
 if(!archive||!facts||row.type!=='feat'||row.parentId!==null||
    row.sourceFingerprint!==modeDigest(archive))return fail('equipment-mode-source-mismatch','Exact reviewed standalone archive root required');
 const rules=archive.system?.rules;
 if(!Array.isArray(rules)||!rules.length||!equalJson(rules,facts.system.rules)||
    archive.system?.actionType?.value!=='action'||archive.system?.actions?.value!==profile.actionCost)
  return fail('equipment-mode-review-drift','Pinned structured mechanics or action cost changed');
 const cost=(row.operations??[]).filter(o=>o.evidence==='system.actionType/actions/time');
 const raw=(row.operations??[]).filter(o=>/^system\.rules\.\d+$/.test(o.evidence??''));
 const reviewed=row.structuredRuleReview??[];
 if(cost.length!==1||!equalJson(cost[0].input,{actionType:'action',cost:profile.actionCost})||
    raw.length!==rules.length||reviewed.length!==rules.length)
  return fail('equipment-mode-translation-incomplete','Complete translated cost and rule occurrence inventory required');
 const matchedRuleIds=[];
 for(const [index,expected] of rules.entries()){
  const candidates=raw.filter(o=>o.evidence==='system.rules.'+index),matches=reviewed.filter(v=>v.index===index);
  const occurrence=matches[0],value=candidates[0]?.input;
  if(candidates.length!==1||matches.length!==1||!occurrence||occurrence.status==='disabled'||
     occurrence.id!==row.id+'/rule:'+index||occurrence.key!==expected.key||occurrence.sourceFingerprint!==modeDigest(expected)||
     !equalJson(value?.fields??value,expected))
   return fail('equipment-mode-occurrence-mismatch','Translated occurrence differs from pinned structured rule '+index);
  matchedRuleIds.push(occurrence.id);
 }
 const action=equipmentModeAction(profile),registered=lookup(action.id);
 if(!registered||!equalJson(registered,action))return fail('equipment-mode-native-mismatch','Registered native action differs from reviewed profile');
 return {stage:'existing-profile-match',owner,matchedRuleIds,evidence:{actionId:action.id,sourceId:row.id,sourceFingerprint:row.sourceFingerprint,
  effectId:action.effects[0].id,selection:profile.selection,ruleIds:matchedRuleIds,scope:'structured rule bundle only'},
  issues:[issue('instance-authority','Actual acquired source, selected equipment, cost, action execution and unresolved prose remain independently checked')]};
}
function probeStrike(s){
 if(!s||!Number.isSafeInteger(s.attack?.bonus)||!s.packets?.length||s.packets.some(p=>p.status!=='literal-candidate'||!bindReviewedFormula(p.formula)))return no('strikeRequest','strike-packet-shape','Source bonus or packet still requires binding');
 const request=strikeRequest('fixture','owner','recipient','source-weapon');
 return yes('strikeRequest',{request,bonus:s.attack.bonus,packets:s.packets.map(p=>({id:p.id,formula:p.formula,type:p.type,category:p.category}))},'Request shape only; actual weapon identity, traits, range, attack effect links and dispatcher still required');
}
export function inspectCanonical(group,row,probe){
 const d=group.definition;
 if(row.id!==group.representative.id||row.sourceFingerprint!==group.representative.sourceFingerprint)throw Error('Canonical representative fingerprint mismatch '+group.key);
 if(!d.mechanical)return {key:group.key,name:d.name,type:d.type,low:group.low,aliases:group.aliases,stage:'nonmechanical',entries:[],capabilityDemand:[]};
 // Use the existing deduplicated lanes: rank corroboration and basic packet
 // evidence must not be executed again as independent prose or fields.
 const rawRules=(row.operations??[]).filter(o=>/^system\.rules\./.test(o.evidence??''));
 const compact={...row,operations:[...d.fields,...rawRules],structuredRuleReview:row.structuredRuleReview,
  compositionReview:{...row.compositionReview,layers:d.layers.map(l=>({...l,key:l.layerKey})),gaps:d.gaps},
  blockers:d.blockers};
 const result=inspectRow(compact,(r,id,steps)=>{
  const plan=compilePrimitiveSteps(steps);
  if(!plan.issues.length&&plan.schedules.length){
   const shape=reviewRecurringPrimitiveShape(steps);
   if(shape.ok)return yes('reviewRecurringPrimitiveShape',shape,'Actual recurring application, source amount, group and boundary required');
  }
  return probe(r,id,steps);
 });
 const equipmentMode=probeEquipmentMode(row);
 const entries=result.entries.map(e=>{
  if(e.lane==='source-declaration'){
   const field=d.fields.find(f=>f.evidence===e.evidence&&e.id==='field:'+d.fields.indexOf(f));
   const b=field&&probeDeclaration(field,row.type);
   if(b)return {...e,...b};
  }
  if(e.lane==='structured-rule'){
   if(equipmentMode?.matchedRuleIds.includes(e.id))return {...e,...equipmentMode};
   const rule=(row.structuredRuleReview??[]).find(r=>r.id===e.id);
   const raw=rule&&rawRules.find(o=>o.evidence==='system.rules.'+rule.index)?.input;
   const b=rule&&probeStructured(row,rule,raw?.fields??raw);
   if(b)return {...e,...b};
  }
  if(e.lane==='native-strike')return {...e,...probeStrike(row.strikeSource)};
  return e;
 });
 if(equipmentMode&&equipmentMode.stage!=='existing-profile-match')entries.push({id:'equipment-mode-review',lane:'equipment-mode-profile',...equipmentMode});
 if(d.basicPacket)entries.push({id:'canonical-basic-packet',lane:'save-profile',...probeBasicPacket(row,d.basicPacket)});
 const capabilityDemand=unique(d.requirements??[]).filter(id=>id!=='composition.prose-review'||d.unresolvedSpans||d.rank?.unresolved?.length).map(id=>{
  const c=concepts.get(id);return {id,stage:c?.stage??'unknown',implementation:c?.implementation??null};
 });
 const bound=entries.filter(e=>['native-shape-bound','existing-profile-match','draft-bound'].includes(e.stage)).length;
 return {key:group.key,name:d.name,type:d.type,low:group.low,representative:group.representative,aliases:group.aliases,
  stage:bound?'candidate-wiring-available':'blocked',productionActivated:false,entries,capabilityDemand};
}
export function summarize(){
 const counts={},stages={},capabilities=new Map(),batches=new Map(),seen=new Set();let sources=0,low=0,groups=0,mechanical=0;
 return {add(r){
  if(seen.has(r.key))throw Error('Duplicate canonical key '+r.key);seen.add(r.key);groups++;sources+=r.aliases.length;low+=Number(r.low);mechanical+=Number(r.stage!=='nonmechanical');
  stages[r.stage]=(stages[r.stage]??0)+1;
  const reasons=new Set();
  for(const e of r.entries){
   counts[e.stage]=(counts[e.stage]??0)+1;
   for(const i of e.issues??[])reasons.add(e.lane+':'+i.code+(i.primitive?':'+i.primitive:''));
  }
  for(const key of reasons){const b=batches.get(key)??{key,groups:0,lowGroups:0,aliases:0,examples:[]};b.groups++;b.lowGroups+=Number(r.low);b.aliases+=r.aliases.length;if(b.examples.length<4)b.examples.push(r.key);batches.set(key,b);}
  for(const c of r.capabilityDemand){const b=capabilities.get(c.id)??{...c,groups:0,lowGroups:0};b.groups++;b.lowGroups+=Number(r.low);capabilities.set(c.id,b);}
 },finish(){return {schemaVersion:1,scope:'Canonical definitions; aliases retained but not granted authority. Native shape probes and existing reviewed-profile matches, not gameplay coverage. Capability stages are the existing ledger, defined does not prove absent.',groups,sources,low,mechanical,stages,entryStages:counts,productionActivated:0,batches:[...batches.values()].sort((a,b)=>b.lowGroups-a.lowGroups||b.groups-a.groups||a.key.localeCompare(b.key)),capabilityDemand:[...capabilities.values()].sort((a,b)=>b.lowGroups-a.lowGroups||b.groups-a.groups||a.id.localeCompare(b.id))};}};
}
async function* lines(file){for await(const l of readline.createInterface({input:createReadStream(file),crlfDelay:Infinity}))if(l.trim())yield JSON.parse(l);}
const emit=async(s,v)=>{if(!s.write(JSON.stringify(v)+'\n'))await once(s,'drain');};
export async function run(raw,canonical,out){
 mkdirSync(out,{recursive:false});
 const groups=new Map(),aliases=new Map(),wanted=new Set();
 // First pass retains just the small index, not the full generated IR.
 for await(const g of lines(canonical)){
  if(groups.has(g.key))throw Error('Duplicate canonical group '+g.key);
  groups.set(g.key,g.representative.id);wanted.add(g.representative.id);
  for(const a of g.aliases){if(aliases.has(a.id))throw Error('Duplicate canonical alias '+a.id);aliases.set(a.id,a.sourceFingerprint);}
 }
 const representatives=new Map(),seenRaw=new Set();
 // Byte offsets are computed from original LF-terminated JSONL records; the
 // database generator emits UTF-8 JSON.stringify(row)+'\\n', never CRLF.
 let offset=0;
 for await(const line of readline.createInterface({input:createReadStream(raw),crlfDelay:Infinity})){
  const size=Buffer.byteLength(line,'utf8');
  if(!line.trim())throw Error('Unexpected blank translated row');
  const row=JSON.parse(line);
  if(seenRaw.has(row.id)||aliases.get(row.id)!==row.sourceFingerprint)throw Error('Raw/canonical alias mismatch '+row.id);
  seenRaw.add(row.id);
  if(wanted.has(row.id))representatives.set(row.id,{offset,size});
  offset+=size+1;
 }
 if(seenRaw.size!==aliases.size||representatives.size!==wanted.size)throw Error('Raw/canonical partition incomplete');
 const conditions=[...jsonlConditions()];
 const counts=new Map();for(const c of conditions)counts.set(c.name,(counts.get(c.name)??0)+1);
 const probe=createBindingProbe(Object.fromEntries(conditions.filter(c=>counts.get(c.name)===1).map(c=>[c.id,c.name])));
 const summary=summarize(),stream=createWriteStream(join(out,'definitions.jsonl'),{flags:'wx'}),fd=openSync(raw,'r');
 try{
  for await(const g of lines(canonical)){
   const pos=representatives.get(g.representative.id),bytes=Buffer.alloc(pos.size);
   if(readSync(fd,bytes,0,pos.size,pos.offset)!==pos.size)throw Error('Truncated representative '+g.key);
   const row=JSON.parse(bytes.toString('utf8'));
   const r=inspectCanonical(g,row,probe);summary.add(r);await emit(stream,r);
  }
 }finally{closeSync(fd);stream.end();await once(stream,'finish');}
 const report=summary.finish();
 if(!report.groups||report.sources!==aliases.size)throw Error('Incomplete canonical sweep');
 report.repositoryRevision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 writeFileSync(join(out,'summary.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log('CANONICAL_WIRING '+JSON.stringify({...report,batches:report.batches.slice(0,25),capabilityDemand:report.capabilityDemand.slice(0,25)}));
}
function* jsonlConditions(){for(const line of readFileSync(new URL('../data/pf2e-source/conditions-001.jsonl',import.meta.url),'utf8').trim().split('\n'))yield JSON.parse(line);}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [,,raw,canonical,out]=process.argv;if(!raw||!canonical||!out)throw Error('Usage: bun scripts/primitive-canonical-wiring.mjs content.jsonl mechanical-definitions.jsonl new-output');
 await run(raw,canonical,out);
}
