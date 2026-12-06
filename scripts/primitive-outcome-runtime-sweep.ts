// Actual published non-basic, complete outcome components -> native profile
// binding -> native save, shared dice and settlement. Independent older
// narrow source grammar provides a separate witness, not source approval.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import type {Combatant,ConditionInstance,DamageComponent,DegreeOfSuccess,SaveKey,SpellEntry,SpellSaveOutcomes} from '../src/types/pf2e';
import type {ActionDefinition,Json} from '../src/lib/rules/core/contracts';
import type {PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import type {NativeConditionReview} from '../src/lib/rules/integration/nativePrimitiveCondition';
import {isJson} from '../src/lib/rules/core/predicates';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {bindReviewedPrimitiveSaveProfile,type PrimitiveSaveProfileAuthority} from '../src/lib/rules/integration/reviewedPrimitiveSaveProfile';
import {resolveSpellSaveOutcome} from '../src/lib/rules/integration/spellSaveOutcomes';
import {resolveSpellSave} from '../src/lib/rules/integration/spellChecks';
import {composeSaveBatch} from '../src/lib/rules/integration/saveOutcomeBatch';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import {rollSpellDamagePackets} from '../src/lib/spellEffects';
import {rollReviewedFormula} from '../src/lib/rules/integration/reviewedPrimitiveValues';
import {loadArchive} from './foundry-content-automation.mjs';
import {descriptionHints,materializeSourceRank} from './foundry-spell-compiler.mjs';
import {compileSimpleSaveOutcomes} from './foundry-spell-outcome-translation.mjs';

type Source={id:string;name:string;type:string;system:{level?:{value:number};description?:{value:string};traits?:{value:string[]};defense?:{save?:{statistic:SaveKey;basic:boolean}}}};
type Candidate={rowId:string;name:string;type:string;sourceFingerprint:string;status:string;full:boolean;steps:unknown;owner:{kind:string;step:unknown}};
const [,,input,output]=process.argv;
if(!input||!output)throw Error('Usage: bun scripts/primitive-outcome-runtime-sweep.ts outcome-census.json output.json');
const raw=(file:string)=>readFileSync(new URL('../data/pf2e-source/'+file,import.meta.url),'utf8').trim().split('\n').map(l=>JSON.parse(l) as Source);
const sources=new Map(raw('spells-001.jsonl').map(s=>[s.id,s]));
const conditions=raw('conditions-001.jsonl');
const identities=Object.fromEntries(conditions.filter(s=>conditions.filter(c=>c.name===s.name).length===1).map(s=>[s.id,s.name as ConditionInstance['name']]));
const archive=loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)));
const candidates=(JSON.parse(readFileSync(input,'utf8')) as {candidates:Candidate[]}).candidates;
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
const natural=[2,10,13,20];
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const actor=(id:string)=>({id,name:id,side:id==='caster'?'pc':'enemy',level:1,currentHp:100000,maxHp:100000,tempHp:0,conditions:[],defeated:false,saves:{fortitude:5,reflex:5,will:5},feats:[],traits:[],weapons:[],actionsRemaining:3,reactionAvailable:true} as unknown as Combatant);
const hash=(s:Source)=>createHash('sha256').update(JSON.stringify(s)).digest('hex');
function exercise(c:Candidate,s:Source,rank:number){
 const def=s.system.defense?.save;
 if(!def||def.basic!==false||!['fortitude','reflex','will'].includes(def.statistic))return {stage:'not-nonbasic'};
 if(c.sourceFingerprint!==hash(s)||!isJson(c.steps))return {stage:'source-mismatch'};
 const damageComponents:DamageComponent[]=[];
 try{
  const {damage}=materializeSourceRank(s,rank);
  for(const p of damage){
   if(!p.formula||p.source.category!=null||p.source.applyMod===true||!Array.isArray(p.source.materials)||p.source.materials.length||!same(p.source.kinds,['damage']))return {stage:'unsupported-packet'};
   damageComponents.push({formula:p.formula,type:p.source.type});
  }
 }catch{return {stage:'unsupported-rank'};}
 // Independent exact four-degree paragraph witness (existing source compiler).
 const independent=compileSimpleSaveOutcomes(descriptionHints(s.system.description?.value),archive,damageComponents.length>0);
 if(!independent)return {stage:'no-independent-outcome-witness'};
 const expected={saveType:def.statistic,damageComponents,saveOutcomes:independent.table as SpellSaveOutcomes};
 const action:Omit<ActionDefinition,'effects'|'automation'>={id:'outcome-sweep:'+s.id,source:{id:s.id,name:s.name,kind:'spell'},traits:{},target:{kind:'multi',min:1,max:4},costs:[]};
 const review:PrimitiveActionReview={sourceId:s.id,sourceFingerprint:c.sourceFingerprint,steps:c.steps as Json,fullActionReview:'approved',action};
 const plan=compilePrimitiveSteps(c.steps,{namespace:action.id});
 const durations:NonNullable<NativeConditionReview['durations']> extends Readonly<Record<string,infer V>>?Record<string,V>:never={};
 for(const op of plan.operations.filter(o=>o.type==='condition.apply')){
  const matches=(op.when?.outcomes??[]).map((degree:DegreeOfSuccess)=>expected.saveOutcomes[degree]?.conditions.find(c=>c.name===op.data.name));
  if(!matches.length||matches.some((m:unknown)=>!m))return {stage:'condition-witness-mismatch'};
  if(op.data.duration!=null){
   if(matches.some((m:typeof matches[number])=>!m?.durationRounds))return {stage:'duration-witness-mismatch'};
   durations[op.id]={kind:'explicit',policy:{roundPolicy:'origin-start-or-elapsed',subject:matches[0]?.expiresOn==='caster'?'origin':'recipient'}};
  }
 }
 const authority:PrimitiveSaveProfileAuthority={expected,rollPolicy:'shared',castOnOriginTurn:true,recipientsExcludeOrigin:true,conditions:{identities,durations,recoveryDC:18},...(damageComponents.length?{owningDamage:damageComponents}:{})};
 const bound=bindReviewedPrimitiveSaveProfile(review,review,authority);
 if(!bound.ok)return {stage:'native-binding-blocked',reason:bound.reason};
 const spell:SpellEntry={id:s.id,name:s.name,rank,actions:2,tradition:'arcane',targetType:'aoeBurst',rangeFt:30,areaRadiusFt:10,description:'Component witness only',ruleStatus:'resolved',traits:s.system.traits?.value??[],...bound.profile};
 const state=[{...actor('caster'),level:rank*2},...degrees.map(d=>actor(d))];
 try{
  const result=composeSaveBatch(state,'caster',degrees.map(id=>({id,coverBonus:0})),{
   check:(_s,o,t)=>({kind:'resolved',check:resolveSpellSave(o,t,spell,def.statistic,natural[degrees.indexOf(t.id as DegreeOfSuccess)],18)}),
   rollDamage:roll=>rollSpellDamagePackets(spell,f=>rollReviewedFormula(f,roll)),
   settle:(working,r,check,packets,roll)=>settleSaveOutcome(working,resolveSpellSaveOutcome(spell,check.degree,packets,{casterId:'caster',casterLevel:rank*2,targetId:r.id,spellDC:18}),{originId:'caster',applicationId:'sweep-cast',targetId:r.id,turnOwnerId:'caster',fallbackDamageType:damageComponents[0]?.type??'force',criticalDamage:check.degree==='criticalFailure',magical:true,spell:true},roll)
  },sides=>Math.ceil(sides/2));
  if(result.damageRolls.length!==1||result.entries.length!==4)return {stage:'shared-roll-invariant'};
  for(const [i,degree] of degrees.entries()){
   const e=result.entries[i],target=result.state[i+1],want=expected.saveOutcomes[degree];
   if(e.kind!=='resolved'||e.check.degree!==degree)return {stage:'native-check-invariant'};
   const loss=(result.basePackets??[]).reduce((n,p)=>n+Math.floor(p.amount*want.damageMultiplier),0);
   if(target.currentHp!==100000-loss||target.conditions.length!==want.conditions.length)return {stage:'outcome-settlement-invariant'};
   for(const condition of want.conditions){
    const applied=target.conditions.find(c=>c.name===condition.name);
    if(!applied||(applied.value??null)!==(condition.value??null)||applied.durationRounds!==condition.durationRounds||
     (condition.expiresOn&&applied.expiresOnId!==(condition.expiresOn==='caster'?'caster':degree))||applied.expiresAt!==condition.expiresAt||
     applied.sourceId!=='caster'||applied.applicationId!=='sweep-cast'||condition.name==='Sickened'&&applied.spellDC!==18)return {stage:'condition-settlement-invariant'};
   }
  }
  if(state.some(s=>s.currentHp!==100000||s.conditions.length))return {stage:'mutated-input-invariant'};
  return {stage:'component-executed',degrees:4,packets:damageComponents.length};
 }catch(e){return {stage:'native-execution-error',reason:e instanceof Error?e.message:String(e)};}
}
const counts:Record<string,number>={},results=[];
const executed=new Set<string>();
for(const c of candidates){
 const s=sources.get(c.rowId),rank=s?.system.level?.value;
 if(!s||!Number.isSafeInteger(rank)||rank!<1||rank!>3||!c.full||c.status!=='compiled-unbound')continue;
 const result=exercise(c,s,rank!);counts[result.stage]=(counts[result.stage]??0)+1;
 if(result.stage==='component-executed')executed.add(s.id);
 results.push({id:s.id,name:s.name,rank,...result});
}
const summary={scope:'Published low-rank full non-basic outcome components; independent grammar witness; not production spell routing',counts,distinctExecutedSources:executed.size,executed:results.filter(r=>r.stage==='component-executed').map(r=>r.name)};
writeFileSync(output,JSON.stringify({...summary,results},null,2)+'\n',{flag:'wx'});
console.log('OUTCOME_NATIVE_SWEEP '+JSON.stringify(summary));
