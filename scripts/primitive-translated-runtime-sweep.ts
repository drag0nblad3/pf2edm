// Diagnostic only: actual generated translation records -> shared compiler ->
// native binding -> ActionResolver. Fixture authority applies ONLY to the
// independently checked component under test, never to its complete source.
// No legacy spell outcome table, new mechanics, or production registration.
import {createReadStream,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import readline from 'node:readline';
import type {Combatant,ConditionInstance,SaveKey} from '../src/types/pf2e';
import type {ActionDefinition,Json,StateChange} from '../src/lib/rules/core/contracts';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
import {isJson} from '../src/lib/rules/core/predicates';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import {nativePrimitiveHealing,type NativeHealingReview} from '../src/lib/rules/integration/nativePrimitiveHealing';
import {nativePrimitiveCondition,type NativeConditionReview} from '../src/lib/rules/integration/nativePrimitiveCondition';
import {nativePrimitiveSave,type NativeSaveReview} from '../src/lib/rules/integration/nativePrimitiveSave';
import {nativePrimitiveDamage,type NativeDamageReview} from '../src/lib/rules/integration/nativePrimitiveDamage';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';

type Source={id:string;name:string;type:string;publication?:{title?:string};system:{description?:{value?:string};level?:{value?:number};traits?:{value?:string[]};defense?:{save?:{statistic?:string;basic?:boolean}}}};
type Clause={start:number;end:number;raw:string;clauseKey:string;status:string;scope:{degree:string|null;heightened:string|null;section:string|null;list?:unknown;sourceLayer?:string};family?:string;steps?:unknown;parserComparison?:{status:string}};
type Row={id:string;name:string;type:string;parentId:string|null;sourceFingerprint:string;prose?:Clause[];structuredRuleReview?:{status:string}[];profiles?:{status:string}[];compositionReview?:{gaps:string[]}};
type Expected={kind:'save';statistic:SaveKey}|{kind:'condition';conditionId:string;name:ConditionInstance['name'];value:number|null;durationRounds?:number}|{kind:'heal';formula:string}|{kind:'damage';formula:string;damageType:string;statistic?:SaveKey};
type Authority=NativeHealingReview&NativeConditionReview&NativeSaveReview&NativeDamageReview;
const [, , input,output]=process.argv;
if(!input||!output)throw Error('Usage: bun scripts/primitive-translated-runtime-sweep.ts content.jsonl output.json');
const archive=(file:string)=>readFileSync(new URL('../data/pf2e-source/'+file,import.meta.url),'utf8').trim().split('\n').map(line=>JSON.parse(line) as Source);
const spellSources=new Map(archive('spells-001.jsonl').map(s=>[s.id,s]));
const conditions=archive('conditions-001.jsonl');
const byName=new Map<string,Source[]>();
for(const c of conditions)byName.set(c.name,[...(byName.get(c.name)??[]),c]);
const identity:Record<string,ConditionInstance['name']>={};
for(const c of conditions)if(byName.get(c.name)?.length===1)identity[c.id]=c.name as ConditionInstance['name'];
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
// Deliberately small independent source grammar for expected results, not
// a translator. It checks the unmodified published source text and structured
// save statistic. Other shapes are reported as lacking fixture authority.
function witness(c:Clause,s:Source):Expected|undefined{
 if(c.scope.heightened!==null||c.scope.section!==null||c.scope.list!==undefined||c.scope.sourceLayer&&c.scope.sourceLayer!=='base')return;
 const body=c.raw.replace(/^<p>/i,'').replace(/<\/p>$/i,'').replace(/^<strong>\s*(?:Critical Success|Success|Failure|Critical Failure)\s*<\/strong>\s*/,'').trim();
 const save=/^(?:The target|The creature) (?:must attempt|must roll|attempts) a (Fortitude|Reflex|Will) (?:save|saving throw)\.$/.exec(body);
 if(save&&!c.scope.degree&&s.system.defense?.save?.basic===false&&s.system.defense.save.statistic===save[1].toLowerCase())return {kind:'save',statistic:save[1].toLowerCase() as SaveKey};
 const cond=/^(?:The target|The creature) (?:is|becomes) @UUID\[([^\]]+)\](?:\{([^}]+)\})?(?: for ([1-9][0-9]?) rounds?)?\.$/.exec(body);
 if(cond){
  const label=cond[2]??cond[1].split('.').at(-1)??'';
  const m=/^([A-Za-z-]+)(?: ([1-9][0-9]?))?$/.exec(label);
  if(!m)return;
  const name=m[1],idFromRef=cond[1].split('.').at(-1),matches=byName.get(name);
  if(matches?.length!==1||!(idFromRef===name||matches[0].id.endsWith(':'+idFromRef)))return;
  // A selected outcome component has its degree stipulated by the test.
  // No claim that the parent cast, duration or omitted branches are complete.
  return {kind:'condition',conditionId:matches[0].id,name:name as ConditionInstance['name'],value:m[2]?Number(m[2]):null,...(cond[3]?{durationRounds:Number(cond[3])}:{})};
 }
 const heal=/^(?:The target|The creature) regains ([1-9][0-9]{0,2}d(?:4|6|8|10|12|20)|[1-9][0-9]{0,3}) Hit Points\.$/.exec(body);
 if(heal)return {kind:'heal',formula:heal[1]};
 // Independently witness only literal one-packet damage with explicit target
 // wording. A basic save must agree with the archive's structured save.
 const direct=/^(?:The target|The creature) takes ([1-9][0-9]?d(?:4|6|8|10|12|20)(?:\+[0-9]{1,4})?|[0-9]{1,4}) (acid|bludgeoning|cold|electricity|fire|force|mental|piercing|poison|slashing|sonic|spirit) damage(?: \(basic (Fortitude|Reflex|Will) save\))?\.$/.exec(body);
 const inline=/^(?:The target|The creature) takes @Damage\[([1-9][0-9]?d(?:4|6|8|10|12|20)(?:\+[0-9]{1,4})?|[0-9]{1,4})\[(acid|bludgeoning|cold|electricity|fire|force|mental|piercing|poison|slashing|sonic|spirit)\]\](?: damage)?\.$/.exec(body);
 const dmg=direct??inline;
 if(dmg){
  const stat=direct?.[3]?.toLowerCase() as SaveKey|undefined;
  if(stat&&(c.scope.degree||s.system.defense?.save?.basic!==true||s.system.defense.save.statistic!==stat))return;
  return {kind:'damage',formula:dmg[1],damageType:dmg[2],...(stat?{statistic:stat}:{})};
 }
}
const actor=(id:string)=>({id,name:id,side:id==='target'?'enemy':'pc',level:3,currentHp:5,maxHp:100,tempHp:0,conditions:[],defeated:false,saves:{fortitude:5,reflex:5,will:5},feats:[],weapons:[],traits:[]} as unknown as Combatant);
const initial:RuleSnapshot<Combatant[]>={revision:0,state:[actor('caster'),actor('target'),actor('outside')],receipts:[]};
const noDie={next:()=>{throw Error('Unexpected RNG');}};
function exercise(row:Row,clause:Clause,source:Source,expected:Expected){
 const rules=new RuleRegistry();
 const eligible=(_state:readonly Combatant[],origin:string,target:string)=>origin==='caster'&&target==='target';
 const heal=nativePrimitiveHealing(id=>rules.action(id),eligible);
 const condition=nativePrimitiveCondition(id=>rules.action(id),eligible,()=>({kind:'combat',encounterId:'fixture',turnOwnerId:'caster',phase:'during-turn',turnCapOnly:true}));
 const save=nativePrimitiveSave(id=>rules.action(id),(state,origin,target)=>eligible(state,origin.id,target.id)?{ordinaryRollAuthorized:true,dc:18}:undefined);
 const damage=nativePrimitiveDamage(id=>rules.action(id),(state,origin,target)=>eligible(state,origin.id,target.id)?{ordinarySettlementAuthorized:true,turnOwnerId:origin.id}:undefined);
 const registry=new PrimitiveNativeRegistry<Combatant[],Authority>();
 registry.register('vitality.healing',heal.contract);registry.register('condition.apply',condition.contract);registry.register('check.save',save);registry.register('damage.apply',damage.contract);
 const plan=compilePrimitiveSteps(clause.steps);
 if(plan.status!=='compiled-unbound')return {stage:'compile-blocked',issues:plan.issues};
 // Check translated shape against the independently read source text.
 // Do not reconstruct/rewrite translated operations. The canonical
 // condition catalog resolves unique names; actual missing lifetime or DC blocks.
 const op=plan.operations[0];
 const basic=expected.kind==='damage'&&expected.statistic!==undefined;
 const packet=basic?plan.operations[1]:op;
 const matches=plan.operations.length===(basic?2:1)&&!plan.schedules.length&&!plan.declarations.length&&!plan.outcomeMarkers.length&&op&&op.scope==='target'&&
  (expected.kind==='save'?op.type==='check.save'&&op.data.statistic===expected.statistic&&op.data.basic===false&&!op.data.optional:
   expected.kind==='condition'?op.type==='condition.apply'&&op.data.conditionId===expected.conditionId&&op.data.name===expected.name&&op.data.value===expected.value&&(expected.durationRounds===undefined?(op.data.duration===null||op.data.duration===undefined):op.data.duration?.value===expected.durationRounds&&/^rounds?$/.test(op.data.duration?.unit)):
   expected.kind==='damage'?packet?.type==='damage.apply'&&packet.scope==='target'&&packet.data.formula===expected.formula&&packet.data.type===expected.damageType&&
     (basic?op.type==='check.save'&&op.data.basic===true&&op.data.statistic===expected.statistic&&!op.data.optional&&packet.data.producerId===op.id&&packet.data.scale==='basic-save-degree':packet.data.producerId===undefined):
   op.type==='vitality.healing'&&op.data.value?.kind==='formula'&&op.data.value.formula===expected.formula);
 if(!matches||!isJson(clause.steps))return {stage:'source-semantics-mismatch',operations:plan.operations};
 const action:Omit<ActionDefinition,'effects'|'automation'>={id:'component:'+row.id+':'+clause.clauseKey,source:{id:row.id,kind:'spell',name:row.name,origin:source.publication?.title??'Pinned source archive'},traits:{spell:(source.system.traits?.value??[]).map(id=>({id}))},target:{kind:'single',min:1,max:1},costs:[]};
 const candidate={sourceId:row.id,sourceFingerprint:row.sourceFingerprint,steps:clause.steps};
 // Approval is local test authority for the one bounded component, not
 // an assertion that all of the spell's description is reviewed.
 const review:PrimitiveActionReview={...candidate,fullActionReview:'approved',action};
 const scopedPlan=compilePrimitiveSteps(clause.steps,{namespace:action.id});
 const durationReview=expected.kind==='condition'&&expected.durationRounds!==undefined?{durations:{[scopedPlan.operations[0].id]:{kind:'explicit' as const,policy:{roundPolicy:'origin-start-or-elapsed' as const}}}}:{};
 const authority:Authority={identities:identity,...durationReview,...(expected.kind==='condition'&&expected.name==='Sickened'&&clause.scope.degree&&source.system.defense?.save?.statistic?{recoveryDC:18}:{}),ordinaryHealing:true,ordinaryDamage:true,magical:true,rollPolicy:'individual',normalSpellSave:true,castRank:source.system.level?.value??1};
 const bound=registry.bind(candidate,review,authority);
 if(bound.ok===false)return {stage:'binding-blocked',issues:bound.issues};
 rules.registerAction(bound.definition);
 const mutate=(state:Readonly<Combatant[]>,change:StateChange)=>change.type==='primitive.native-healing'?heal.mutate(state,change):change.type==='primitive.native-damage'?damage.mutate(state,change):condition.mutate(state,change);
 const resolver=new ActionResolver(rules,{
  ...registry.effects.ports(mutate),mutate,
  context:(_state,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,facts:{},options:[]}),
  validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native registry');}
 });
 const trials=[];
 const fixture=expected.kind==='damage'?{...initial,state:initial.state.map(a=>a.id==='target'?{...a,currentHp:100000,maxHp:100000}:a)}:initial;
 for(const natural of expected.kind==='save'||basic?[1,10,13,20]:[10]){
  const req={id:action.id+':'+natural,actorId:'caster',actionId:action.id,targetIds:['target']};
  let draws=0;
  const before=JSON.stringify(fixture);
  const result=resolver.execute(fixture,req,0,{next:()=>{draws++;return (expected.kind==='save'||basic)&&draws===1?(natural-.5)/20:0.5;}});
  if(result.status!=='completed')return {stage:'execution-blocked',status:result.status,issues:result.status==='rejected'?result.issues:[]};
  const target=result.snapshot.state[1];
  if(JSON.stringify(fixture)!==before||!same(fixture.state[0],result.snapshot.state[0])||!same(fixture.state[2],result.snapshot.state[2]))return {stage:'state-invariant'};
  if(expected.kind==='save'){
   const diff=natural+5-18,base=diff>=10?3:diff>=0?2:diff<=-10?0:1,degree=degrees[Math.min(3,Math.max(0,base+(natural===20?1:natural===1?-1:0)))];
   if(draws!==1||result.receipt.events.find(e=>e.type==='check.degree')?.data.degree!==degree)return {stage:'save-invariant'};
  }else if(expected.kind==='condition'){
   const applied=target.conditions.find(c=>c.name===expected.name);
   if(draws!==0||!applied||(applied.value??null)!==expected.value||applied.sourceId!=='caster'||(expected.name==='Sickened'&&applied.spellDC!==18))return {stage:'condition-invariant'};
   if(expected.durationRounds!==undefined){
    if(applied.durationRounds!==expected.durationRounds||applied.expiresOnId!=='caster'||applied.expiresAt!=='start')return {stage:'duration-invariant'};
    let state=result.snapshot.state;
    for(let i=0;i<expected.durationRounds;i++){
     if(!state[1].conditions.some(c=>c.applicationId===applied.applicationId))return {stage:'premature-expiry'};
     state=tickConditionDurations(state,['caster'],'start').combatants;
    }
    if(state[1].conditions.some(c=>c.applicationId===applied.applicationId))return {stage:'expiry-invariant'};
   }
  }else if(expected.kind==='damage'){
   const m=/^(\d+)d(\d+)(?:\+(\d+))?$/.exec(expected.formula),raw=m?Number(m[1])*(Math.floor(Number(m[2])/2)+1)+Number(m[3]??0):Number(expected.formula);
   const diff=natural+5-18,base=diff>=10?3:diff>=0?2:diff<=-10?0:1,index=Math.min(3,Math.max(0,base+(natural===20?1:natural===1?-1:0)));
   const multiplier=basic?[2,1,.5,0][index]:1;
   const amount=multiplier&&raw?Math.max(1,Math.floor(raw*multiplier)):0;
   const expectedDraws=(basic?1:0)+(multiplier&&m?Number(m[1]):0);
   if(draws!==expectedDraws||target.currentHp!==fixture.state[1].currentHp-amount||
      (basic&&result.receipt.events.find(e=>e.type==='check.degree')?.data.degree!==degrees[index])||
      (amount>0&&result.receipt.events.find(e=>e.type==='damage.after')?.data.amount!==amount))return {stage:'damage-invariant'};
  }else{
   const m=/^(\d+)d(\d+)$/.exec(expected.formula),amount=m?Number(m[1])*(Math.floor(Number(m[2])/2)+1):Number(expected.formula);
   if(draws!==(m?Number(m[1]):0)||target.currentHp!==Math.min(100,5+amount))return {stage:'healing-invariant'};
  }
  if(resolver.execute(result.snapshot,req,0,noDie).status!=='replayed')return {stage:'replay-invariant'};
  trials.push({natural,draws,hp:target.currentHp,conditions:target.conditions,events:result.receipt.events.map(e=>({type:e.type,data:e.data}))});
 }
 return {stage:'component-executed',trials};
}
const whole:Record<string,unknown>[]=[],components:Record<string,unknown>[]=[];
const counts:Record<string,number>={};const blockers=new Map<string,{count:number;examples:string[]}>();
const count=(key:string)=>{counts[key]=(counts[key]??0)+1;};
const block=(key:string,name:string)=>{const b=blockers.get(key)??{count:0,examples:[]};b.count++;if(b.examples.length<5)b.examples.push(name);blockers.set(key,b);};
for await(const line of readline.createInterface({input:createReadStream(input),crlfDelay:Infinity})){
 if(!line.trim())continue;
 const row=JSON.parse(line) as Row,s=spellSources.get(row.id);
 if(!s||row.type!=='spell'||row.parentId!==null||!Number.isSafeInteger(s.system.level?.value)||s.system.level!.value!>3)continue;
 count('publishedLowRankSpells');
 if(hash(s)!==row.sourceFingerprint){count('sourceFingerprintMismatch');continue;}
 const prose=row.prose??[],html=s.system.description?.value??'';
 const base=prose.filter(c=>c.scope.heightened===null&&!c.scope.sourceLayer&&c.status!=='structural'&&c.status!=='descriptive');
 const candidates=base.filter(c=>c.status==='candidate');
 const plans=candidates.map(c=>compilePrimitiveSteps(c.steps));
 const unresolved=base.filter(c=>c.status!=='candidate').length;
 const issues=[...new Set(plans.flatMap(p=>p.issues.map(i=>i.primitive+'/'+i.code)))].sort();
 const wholeStage=!candidates.length?'no-candidate':unresolved?'unresolved-base':issues.length?'compile-blocked':'all-base-clauses-compile-individually';
 count('whole:'+wholeStage);
 whole.push({id:row.id,name:row.name,rank:s.system.level?.value,stage:wholeStage,baseCandidates:candidates.length,unresolved,issues,gaps:row.compositionReview?.gaps??[]});
 for(const c of candidates){
  if(html.slice(c.start,c.end)!==c.raw){count('spanMismatch');continue;}
  const expected=witness(c,s);
  if(!expected)continue;
  count('witnessedComponents');count('witness:'+expected.kind);if(expected.kind==='condition'&&expected.durationRounds!==undefined)count('witness:timed-condition');
  let result:ReturnType<typeof exercise>|{stage:string;error:string};
  try{result=exercise(row,c,s,expected);}catch(e){result={stage:'exception',error:String(e).slice(0,240)};}
  count('component:'+result.stage);count('component:'+expected.kind+':'+result.stage);if(expected.kind==='condition'&&expected.durationRounds!==undefined)count('component:timed-condition:'+result.stage);
  if(result.stage!=='component-executed')block(result.stage+('issues' in result?':'+(result.issues??[]).map(i=>i.message).join(','):'') ,row.name);
  components.push({id:row.id,name:row.name,sourceFingerprint:row.sourceFingerprint,clauseKey:c.clauseKey,span:[c.start,c.end],degree:c.scope.degree,raw:c.raw,family:c.family,steps:c.steps,expected,...result});
 }
}
const executed=components.filter(r=>r.stage==='component-executed');
const report={schemaVersion:1,scope:'Actual generated published root spells rank 1–3 including cantrips and focus. Whole-source clause preflight plus independently witnessed component fixture execution only. Stipulated outcome scopes, synthetic combat state, no full spell payment/targeting/activation certification. No catalog outcome table used.',counts,distinctExecutedSources:new Set(executed.map(x=>x.id)).size,blockers:[...blockers].map(([key,b])=>({key,...b})).sort((a,b)=>b.count-a.count),whole,components};
writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log('TRANSLATED_NATIVE_SWEEP '+JSON.stringify({scope:report.scope,counts,distinctExecutedSources:report.distinctExecutedSources,blockers:report.blockers,executed:executed.slice(0,20).map(r=>({id:r.id,name:r.name,degree:r.degree,raw:r.raw,expected:r.expected})),blocked:components.filter(r=>r.stage!=='component-executed').slice(0,12).map(r=>({name:r.name,raw:r.raw,stage:r.stage,issues:r.issues??null}))}));
if(!whole.length||counts.sourceFingerprintMismatch||counts.spanMismatch)throw Error('Published translation evidence mismatch');
