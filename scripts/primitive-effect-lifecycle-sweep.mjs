// Execute existing complete effect compiler drafts through native group,
// modifier and lifecycle owners. Fixture only: no reviewed acquisition,
// spell casting authority, or production registration is created.
import {createReadStream,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import readline from 'node:readline';
import {loadArchive} from './foundry-content-automation.mjs';
import {buildEffectReport} from './foundry-effect-compiler.mjs';
import {emptyCompiledEffects,activateCompiledEffect,advanceCompiledEffects,removeCompiledEffect,compiledEffectModifiers,validateCompiledEffect} from '../src/lib/rules/effects/compiledEffects.ts';
import {liveCompiledEffectIssue,applyLiveCompiledEffect,advanceCombatOwnedEffects,liveCompiledModifiers,validateLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects.ts';
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const origin='fixture:origin',recipient='fixture:recipient',encounterId='fixture:encounter';
const traits=['emotion','fear','mental','poison','plant','wood','air','electricity','inhaled','light','visual','detection','revelation','scrying','illusion'];
const clock={encounterId,nowSeconds:100};
const activation={id:'fixture:application',originId:origin,recipientId:recipient,clock:{kind:'combat',encounterId,turnOwnerId:origin,phase:'during-turn',turnCapOnly:true}};
const clean=s=>!s.groups.length&&!s.modifiers.length&&!s.conditions.length;
const fail=(code,detail)=>({stage:'fixture-blocked',code,detail});
function inspectMembers(state,definition,projection){
 const group=state.groups[0];
 if(state.groups.length!==1||group.id!==activation.id||group.ownerId!==origin||group.sourceId!==definition.source.id||group.members.length!==definition.members.length)return 'group-ownership';
 const mods=definition.members.filter(m=>m.kind==='modifier'),conditions=definition.members.filter(m=>m.kind==='condition');
 if(state.modifiers.length!==mods.length||state.conditions.length!==conditions.length)return 'member-count';
 for(const member of definition.members){
  const id=JSON.stringify([activation.id,recipient,member.id]);
  if(!group.members.some(m=>m.occurrenceId===id&&m.entityId===recipient&&m.kind===member.kind))return 'member-identity';
  if(member.kind==='condition'){
   if(!state.conditions.some(c=>c.recipientId===recipient&&c.condition.id===id&&c.condition.name===member.name&&c.condition.sourceId===member.conditionSourceId))return 'condition-identity';
  }else for(const selector of member.selectors){
   const present=projection(recipient,selector,traits).filter(m=>m.source===id);
   const absent=projection(recipient,selector,[]).filter(m=>m.source===id);
   const unknown=projection(recipient,selector,undefined).filter(m=>m.source===id);
   if(present.length!==1||present[0].type!==member.type||present[0].value!==member.value||present[0].applicable!==true||
      absent.length!==1||absent[0].applicable===member.requiresEffectTraits||
      unknown.length!==1||unknown[0].applicable===member.requiresEffectTraits||
      projection(origin,selector,traits).some(m=>m.source===id))return 'modifier-ownership-or-predicate';
  }
 }
}
export function probeEffectLifecycle(definition){
 const invalid=validateCompiledEffect(definition);
 if(invalid)return fail('invalid-compiled-definition',invalid);
 try{
  const empty=emptyCompiledEffects(),before=JSON.stringify(empty),defBefore=JSON.stringify(definition);
  const state=activateCompiledEffect(empty,definition,activation);
  if(JSON.stringify(empty)!==before||JSON.stringify(definition)!==defBefore)return fail('input-mutated');
  const issue=inspectMembers(state,definition,(id,selector,ts)=>compiledEffectModifiers(state,id,selector,ts,clock));
  if(issue)return fail(issue);
  if(!equal(removeCompiledEffect(state,activation.id,recipient).state,state))return fail('foreign-removal');
  const removed=removeCompiledEffect(state,activation.id,origin);
  if(!clean(removed.state)||removed.cleanup.length!==1||removed.cleanup[0].members.length!==definition.members.length)return fail('explicit-removal');
  let duplicateRejected=false;
  try{activateCompiledEffect(state,definition,{...activation,id:'fixture:duplicate'});}catch{duplicateRejected=true;}
  if(!duplicateRejected)return fail('duplicate-application');
  const duration=state.groups[0].duration;
  let final,expiryMode;
  if(duration.kind==='turns'){
   const unrelated=advanceCompiledEffects(state,{kind:'turn',actorId:recipient,boundary:'start'});
   if(!equal(unrelated.state,state))return fail('foreign-turn-clock');
   const wrong=advanceCompiledEffects(state,{kind:'turn',actorId:origin,boundary:'end'});
   if(!equal(wrong.state,state))return fail('wrong-turn-boundary');
   // Exact combat ticks for bounded rounds; long durations use actual elapsed
   // activation and expiry instead of fabricating a shortened turn counter.
   if(duration.remaining<=1000){
    let active=state;
    for(let i=1;i<duration.remaining;i++){
     active=advanceCompiledEffects(active,{kind:'turn',actorId:origin,boundary:'start'}).state;
     if(active.groups.length!==1)return fail('early-turn-expiry');
    }
    final=advanceCompiledEffects(active,{kind:'turn',actorId:origin,boundary:'start'});
    expiryMode='origin-turn';
   }else expiryMode='elapsed-only-long-duration';
   const elapsed=activateCompiledEffect(empty,definition,{...activation,clock:{kind:'elapsed',nowSeconds:100}});
   const deadline=elapsed.groups[0].duration.expiresAtSeconds;
   if(deadline!==100+definition.duration.seconds||advanceCompiledEffects(elapsed,{kind:'time',nowSeconds:deadline-1}).state.groups.length!==1)return fail('elapsed-boundary');
   const expired=advanceCompiledEffects(elapsed,{kind:'time',nowSeconds:deadline});
   if(!clean(expired.state)||expired.cleanup.length!==1)return fail('elapsed-expiry');
   if(!final)final=expired;
  }else if(duration.kind==='encounter'){
   if(!equal(advanceCompiledEffects(state,{kind:'encounter-end',encounterId:'other'}).state,state))return fail('foreign-encounter');
   final=advanceCompiledEffects(state,{kind:'encounter-end',encounterId});expiryMode='encounter';
  }else if(duration.kind==='until-removed'){
   if(!equal(advanceCompiledEffects(state,{kind:'time',nowSeconds:100000}).state,state))return fail('unlimited-expiry');
   final=removed;expiryMode='explicit-removal';
  }else return fail('unexercised-duration',duration.kind);
  if(!clean(final.state)||final.cleanup.length!==1||final.cleanup[0].members.length!==definition.members.length)return fail('group-cleanup');
  const liveIssue=liveCompiledEffectIssue(definition);
  if(liveIssue)return {stage:'core-lifecycle-executed',expiryMode,liveIssue};
  // Only the existing live owner can admit the supported modifier subset.
  const actors=[{id:origin},{id:recipient}];
  const applied=applyLiveCompiledEffect(actors,definition,{id:activation.id,originId:origin,recipientId:recipient,encounterId,turnOwnerId:origin});
  const target=applied.find(a=>a.id===recipient);
  if(!target?.compiledEffects||validateLiveCompiledEffects(target.compiledEffects,recipient,new Set([origin,recipient]))||
     !equal(target.compiledEffects,state)||!equal(actors,[{id:origin},{id:recipient}]))return fail('live-owner-application');
  const liveMemberIssue=inspectMembers(target.compiledEffects,definition,(id,s,ts)=>liveCompiledModifiers(applied.find(a=>a.id===id),s,ts,clock));
  if(liveMemberIssue)return fail('live-'+liveMemberIssue);
  const advanced=advanceCombatOwnedEffects(target,{kind:'turn',actorId:origin,boundary:'start'});
  const expected=advanceCompiledEffects(state,{kind:'turn',actorId:origin,boundary:'start'}).state;
  if(!equal(advanced.compiledEffects,expected.groups.length?expected:undefined))return fail('live-clock');
  return {stage:'live-lifecycle-executed',expiryMode};
 }catch(e){return fail('native-lifecycle-exception',String(e instanceof Error?e.message:e).slice(0,200));}
}
async function* lines(file){for await(const line of readline.createInterface({input:createReadStream(file),crlfDelay:Infinity}))if(line.trim())yield JSON.parse(line);}
export async function run(references,output){
 const archive=loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)));
 const report=buildEffectReport(archive),rows=[],byId=new Map(),stages={},variantStages={},reasons={},linkStages={};
 const bump=(o,k)=>{o[k]=(o[k]??0)+1;};
 for(const entry of report.effects){
  const variants=entry.draft?[{rank:null,definition:entry.draft}]:entry.rankDrafts??[];
  const results=variants.map(v=>({rank:v.rank,...probeEffectLifecycle(v.definition)}));
  const stage=!variants.length?'compiler-blocked':results.some(r=>r.stage==='fixture-blocked')?'fixture-blocked':results.every(r=>r.stage==='live-lifecycle-executed')?'live-lifecycle-executed':'core-lifecycle-executed';
  bump(stages,stage);
  for(const r of results){bump(variantStages,r.stage);if(r.code)bump(reasons,r.code);if(r.liveIssue)bump(reasons,'live:'+r.liveIssue);}
  if(!variants.length)for(const b of entry.blockers)bump(reasons,'compiler:'+b);
  const row={id:entry.id,archiveFingerprint:archive.documentFingerprints.get(entry.id),compilerFingerprint:entry.sourceFingerprint,low:entry.low,stage,blockers:entry.blockers,results,linkedSpellIds:entry.spellIds};
  rows.push(row);byId.set(entry.id,row);
 }
 const links=[];
 for await(const edge of lines(references)){
  if(edge.stage!=='canonical-identity-bound')continue;
  const target=byId.get(edge.targetId);if(!target)continue;
  let stage='effect-definition-blocked';
  if(target.archiveFingerprint!==edge.targetFingerprint)stage='stale-effect-identity';
  else if(['live-lifecycle-executed','core-lifecycle-executed'].includes(target.stage))stage='effect-owner-fixture-available';
  bump(linkStages,stage);
  links.push({sourceId:edge.sourceId,path:edge.path,reference:edge.reference,targetId:edge.targetId,stage,owner:edge.owner?.code??edge.owner?.stage,definitionStage:target.stage,requires:['independent-activation-intent','source-rank-binding','actual-recipient-and-payment','exclusive-native-application']});
 }
 const summary={schemaVersion:1,revision:report.revision,effects:rows.length,stages,variantStages,reasons,referenceLinks:links.length,linkStages,productionActivated:0,scope:'Existing spell-effect compiler drafts executed through native core and live modifier lifecycle fixtures; no source activation or whole-spell verification'};
 writeFileSync(output,JSON.stringify({...summary,rows,links},null,2)+'\n',{flag:'wx'});
 console.log('EFFECT_LIFECYCLE_SWEEP '+JSON.stringify(summary));
}
if(import.meta.main){const [,,refs,out]=process.argv;if(!refs||!out)throw Error('Expected canonical references JSONL and output JSON');await run(refs,out);}
