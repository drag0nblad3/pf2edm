import type {SpellEntry,Combatant} from '../../../types/pf2e';
import type {ActionRequest,Json,RandomSource,RuleSource,StateChange,RuleEvent} from '../core/contracts';
import {commitResolution,findReceipt,type RuleSnapshot} from '../core/transactions';
import {equalJson} from '../core/predicates';
import {registerEffectGroup} from '../effects/effectGroups';
import {dieRollerFromRandom} from '../resolution/checks';
import {checkLineAndCover,cannotAct,hasCondition} from '../../combatEngine';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {ownedInnateAura} from './reviewedInnateAura';
import {abilityResourceIssue,spendAbilityResource} from './abilityResources';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {planSpellCastDebit} from './spellCastDebit';
import {spellActionTraits,rollSpellDisruption,spellCastingIssue} from './spellDisruption';
import type {CastExecutionSelection} from './spellCastResources';
import {auraAnchor,type ReviewedAuraDefinition,type ReviewedAuraApplication} from './reviewedAuraMembership';
import type {ReviewedAuraAuthority,ReviewedAuraChildBinding} from './reviewedAuraEffects';
import {settleReviewedAuraBoundary,reviewedAuraCheckClock} from './reviewedAuraBoundary';
import {projectBattlefieldTiles} from './battlefieldObjects';
import type {GroundGeometry} from './groundMovement';
import {applyAuraSaveResults,rollAuraSaves,validateAuraSaveRecipients,type AuraSaveResult} from './reviewedAuraSaveGate';
import {opposingAuraPolicy,opposingPolicyForReview,opposingAuraTarget,OPPOSING_AURA_ACTION} from './reviewedOpposingAura';
import {settleReviewedAuraCounteract} from './reviewedAuraCounteract';
import {resolveSpellDC} from './spellChecks';
import {conditionModifiers} from '../effects/conditions';
import {projectCombatConditions} from './combatConditionProjection';
import {stackModifiers} from '../resolution/modifiers';
import type {ReviewedAuraEncounter} from './reviewedAuraTransactions';

/** Trusted independent source review, NOT a player selection or a saved
 * effect. Only fixed-rank, fixed-duration, uninterrupted emanations whose
 * entire payload is the reviewed aura or an explicitly reviewed counteract choice. */
/** Exact spell-to-effect dependency reviewed separately from the parent
 * rule. The source may refer by UUID or adjudicated archive name, but must
 * never be recovered from a saved child or the display name at cast time. */
export interface ReviewedAuraCastDependency {
 readonly spellSourceId:string;
 readonly spellSourceFingerprint:string;
 readonly revision:string;
 readonly effectSourceId:string;
 readonly effectSourceFingerprint:string;
 readonly reference:string;
 readonly identity:'exact-id'|'reviewed-name';
}
export interface ReviewedPaidAuraCast {
 readonly spell:SpellEntry;
 readonly definition:ReviewedAuraDefinition;
 readonly bindings:readonly ReviewedAuraChildBinding[];
 readonly durationSeconds:number;
 readonly counteractPolicy:'none'|'opposing-bless'|'opposing-bane';
 readonly grantedEffect?:ReviewedAuraCastDependency;
 readonly saveDC?:number;
}
export interface ReviewedAuraCastProof {
 readonly requestId:string;
 readonly selection:CastExecutionSelection;
 readonly castRound:number;
 readonly castSeconds:number;
 readonly review:ReviewedPaidAuraCast;
 readonly saveResults?:readonly AuraSaveResult[];
 readonly castDC?:number;
}
type CastResult={status:'completed'|'disrupted'|'replayed';value:ReviewedAuraEncounter}|{status:'rejected';reason:string;value:ReviewedAuraEncounter};
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
const equal=(a:unknown,b:unknown)=>equalJson(json(a),json(b));
const nonempty=(s:unknown):s is string=>typeof s==='string'&&s.trim().length>0;
const time=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const hash=(x:unknown)=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const actionId='spell:reviewed-aura';
function grantedSourceMatches(r:ReviewedPaidAuraCast):boolean{
 const d=r.definition,s=r.spell,g=r.grantedEffect;
 if(!g)return d.occurrence.source.id.startsWith('spells:')&&s.publishedSpellSourceId===d.occurrence.source.id&&s.name===d.occurrence.source.name;
 if(!g.spellSourceId.startsWith('spells:')||s.publishedSpellSourceId!==g.spellSourceId||
    !hash(g.spellSourceFingerprint)||g.revision!==d.occurrence.revision||
    !g.effectSourceId.startsWith('spell-effects:')||g.effectSourceId!==d.occurrence.source.id||g.effectSourceFingerprint!==d.sourceFingerprint||
    !['exact-id','reviewed-name'].includes(g.identity)||!nonempty(g.reference)||!g.reference.startsWith('Compendium.pf2e.spell-effects.Item.'))return false;
 const reference=g.reference.slice('Compendium.pf2e.spell-effects.Item.'.length);
 return g.identity==='exact-id'?reference===g.effectSourceId.slice('spell-effects:'.length):reference===d.occurrence.source.name;
}
function reviewIssue(r:ReviewedPaidAuraCast){
 const s=r.spell,d=r.definition;
 if((r.counteractPolicy!=='none'&&!opposingPolicyForReview(r))||!time(r.durationSeconds)||r.durationSeconds<=0||
    !nonempty(d.reviewId)||!nonempty(d.occurrence.revision)||!hash(d.sourceFingerprint)||!hash(d.rawFingerprint)||
    d.occurrence.source.kind!=='spell'||!grantedSourceMatches(r)||!nonempty(s.id)||!Number.isSafeInteger(s.rank)||s.rank<1||s.rank>10||
    ![1,2,3].includes(Number(s.actions))||typeof s.actions!=='number'||s.manualOnly||s.ruleStatus==='resolved'||
    s.targetType!=='emanation'||s.rangeFt!==0||s.areaRadiusFt!==d.radiusFt||
    (d.saveGate?(s.saveType!==d.saveGate.save||!Number.isSafeInteger(r.saveDC)||r.saveDC!<=0):(!!s.saveType||r.saveDC!==undefined))||s.isSpellAttack||s.damageFormula||s.damageComponents||s.damageType||s.healFormula||s.persistentDamage||
    s.conditionApplied||s.saveOutcomes||s.saveImmunity||s.saveModifiers||s.targetCount||s.lightEffect||s.summonSubtype||
    s.compiledEffect||s.castVariants||s.rankProfiles||
    !Array.isArray(s.traits)||s.traits.some(t=>['attack','flourish','finisher','stance','auditory','visual'].includes(t.toLowerCase())))return 'Unsupported or incomplete paid aura source review';
}
function requestFor(id:string,s:CastExecutionSelection,r:ReviewedPaidAuraCast,counteractGroupId?:string):ActionRequest{
 return {id,actorId:s.actorId,actionId:counteractGroupId?OPPOSING_AURA_ACTION:actionId,targetIds:[],choices:{...(counteractGroupId?{counteractGroupId}:{}),optionKey:s.optionKey,rank:s.rank,cost:s.actionCost,reviewId:r.definition.reviewId,sourceId:r.definition.occurrence.source.id,sourceFingerprint:r.definition.sourceFingerprint,rawFingerprint:r.definition.rawFingerprint,sourceRevision:r.definition.occurrence.revision,durationSeconds:r.durationSeconds,...(r.saveDC===undefined?{}:{saveDC:r.saveDC}),...(r.grantedEffect?{grantedEffect:json(r.grantedEffect)}:{})}};
}
function nativeSource(spell:SpellEntry):RuleSource{
 return {id:spell.id,kind:'spell',name:spell.name,...(spell.sourceBook?{origin:spell.sourceBook}:{})};
}
export function reviewedPaidAuraApplication(p:ReviewedAuraCastProof):ReviewedAuraApplication{
 const {review:r,selection:s,requestId:id}=p,d=r.definition;
 const application:ReviewedAuraApplication={groupId:id+':aura',originId:s.actorId,definition:d,source:{revision:d.occurrence.revision,fingerprint:d.sourceFingerprint,
  acquisition:{ownerId:s.actorId,originId:s.actorId,instanceId:id+':aura',documentId:d.occurrence.source.id,kind:'effect',activation:'active'}},
  ...(d.growth?{expansion:{count:0,castRound:p.castRound}}:{}),...(d.saveGate?{saveGate:{dc:r.saveDC!,affectedIds:[]}}:{})};
 return applyAuraSaveResults(application,p.saveResults??[]);
}
function debitFor(p:ReviewedAuraCastProof):StateChange{
 const s=p.selection;
 return {id:p.requestId+':debit',entityId:s.actorId,type:'spell.debit',source:nativeSource(p.review.spell),data:{optionKey:s.optionKey,rank:s.rank,cost:s.actionCost}};
}
function activationFor(p:ReviewedAuraCastProof):StateChange{
 const a=reviewedPaidAuraApplication(p);
 return {id:p.requestId+':activate',entityId:a.originId,type:'aura.cast',source:a.definition.occurrence.source,data:{groupId:a.groupId,castRound:p.castRound,castSeconds:p.castSeconds,expiresAtSeconds:p.castSeconds+p.review.durationSeconds,reviewId:a.definition.reviewId,...(p.castDC===undefined?{}:{castDC:p.castDC}),...(p.review.definition.saveGate?{saveResults:json(p.saveResults??[])}:{}),...(p.review.grantedEffect?{grantedEffect:json(p.review.grantedEffect)}:{})}};
}
/** Independent cast evidence is checked against native receipt; it does not
 * infer source review, growth state or current active lifetime from a save. */
export function reviewedAuraCastReceiptIssue(snapshot:RuleSnapshot<Combatant[]>,p:ReviewedAuraCastProof):string|undefined{
 try{
  const issue=reviewIssue(p.review);
  if(issue)return issue;
  if(!nonempty(p.requestId)||!nonempty(p.selection.actorId)||!nonempty(p.selection.optionKey)||p.selection.rank!==p.review.spell.rank||
     p.selection.actionCost!==p.review.spell.actions||!time(p.castRound)||p.castRound<1||!time(p.castSeconds)||!time(p.castSeconds+p.review.durationSeconds))return 'Invalid independent aura cast proof';
  if(p.castDC!==undefined&&(!Number.isSafeInteger(p.castDC)||p.castDC<1||p.castDC>100||p.review.grantedEffect?.spellSourceId!==opposingAuraPolicy.targetSpell.id))return 'Invalid cast DC proof';
  if(p.review.definition.saveGate){if(!p.saveResults)return 'Missing aura cast saves';validateAuraSaveRecipients(snapshot.state,p.selection.actorId,p.saveResults);}
  else if(p.saveResults!==undefined)return 'Unexpected aura cast saves';
  if(snapshot.receipts.filter(r=>r.request.id===p.requestId).length!==1)return 'Missing or duplicate aura cast receipt';
  const receipt=findReceipt(snapshot,requestFor(p.requestId,p.selection,p.review));
  if(!receipt||receipt.status!=='completed'||!Number.isSafeInteger(receipt.revision)||receipt.revision<1||receipt.revision>snapshot.revision||
     !equal(receipt.changes,[debitFor(p),activationFor(p)]))return 'Invalid aura cast receipt';
 }catch(e){return e instanceof Error?e.message:'Invalid aura cast proof';}
}
/** Publish actual cast expenditure, source-owned parent and children as
 * one native revision. No secondary spell executor or invented clock.
 * Disruption pays the native resources but creates no aura. */
export function executeReviewedPaidAuraCast(value:ReviewedAuraEncounter,revision:number,id:string,selection:CastExecutionSelection,review:ReviewedPaidAuraCast,g:GroundGeometry,random:RandomSource,counteractGroupId?:string):CastResult{
 const reject=(reason:string):CastResult=>({status:'rejected',value,reason});
 try{
  const issue=reviewIssue(review);if(issue)return reject(issue);
  if(!nonempty(id)||!nonempty(selection.optionKey)||selection.rank!==review.spell.rank||selection.actionCost!==review.spell.actions)return reject('Invalid aura cast selection');
  const request=requestFor(id,selection,review,counteractGroupId),clock=g.strike,actor=value.snapshot.state.find(a=>a.id===selection.actorId);
  if(value.snapshot.pending)return reject('Another action is pending');
  const tiles=projectBattlefieldTiles(g.encounter,value.snapshot.receipts,value.snapshot.state,g.tileMap);
  reviewedAuraCheckClock(value.snapshot.state,g.encounter,tiles,value.authority);
  const prior=findReceipt(value.snapshot,request);
  if(prior)return {status:'replayed',value};
  if(value.snapshot.revision!==revision)return reject('Stale encounter revision');
  if(!actor||actor.defeated||(actor.side!=='pc'&&actor.side!=='enemy')||actor.masterCombatantId||actor.companionKind||actor.mountedOnId||actor.mountedRiderId||
     !clock||clock.turnOwnerId!==actor.id||!time(clock.round)||clock.round<1||
     !time(clock.nowSeconds)||clock.nowSeconds!==value.authority.nowSeconds||!time(clock.nowSeconds+review.durationSeconds))return reject('Missing supported caster, turn or elapsed clock');
  const owned=actor.side==='enemy'?ownedInnateAura(actor,g.encounter):undefined;
  if(actor.side==='enemy'&&(!owned||selection.optionKey!==owned.key||!equal(owned.review,review)))return reject('Unowned innate aura');
  const plan=owned?(()=>{
   const issue=spellCastingIssue(actor,review.spell);
   if(issue||cannotAct(actor)||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return {ok:false as const,reason:issue??'Caster cannot voluntarily cast'};
   const resourceClock={encounterId:g.encounter.id,round:clock.round,nowSeconds:clock.nowSeconds};
   const unavailable=abilityResourceIssue(actor.abilityResources,actor.id,owned.key,owned.frequency,resourceClock);
   if(unavailable)return {ok:false as const,reason:unavailable};
   const debit=planCombatActionDebit(value.snapshot.state,actor.id,selection.actionCost,0,'cast-a-spell');
   if(!debit)return {ok:false as const,reason:'Action resources unavailable'};
   return {ok:true as const,spell:review.spell,state:applyCombatActionDebit(value.snapshot.state,debit).map(a=>a.id===actor.id?{...a,abilityResources:spendAbilityResource(a.abilityResources,a.id,owned.key,owned.frequency,resourceClock)}:a)};
  })():planSpellCastDebit(value.snapshot.state,selection);
  if(!plan.ok)return reject(plan.reason);
  if(!equal(plan.spell,review.spell))return reject('Selected spell differs from independently reviewed source');
  if(spellActionTraits(plan.spell).includes('manipulate')&&reactiveStrikeCandidates(actor,actor,value.snapshot.state,'manipulate',(a,p)=>!checkLineAndCover(a.x,a.y,p.x,p.y,tiles).blocked).length)return reject('Casting reaction requires manual resolution');
  let proof:ReviewedAuraCastProof={requestId:id,selection,review,castRound:clock.round,castSeconds:clock.nowSeconds};
  if(counteractGroupId){
   const policy=opposingPolicyForReview(review);
   if(!policy)return reject('Unreviewed opposing aura choice');
   const target=opposingAuraTarget(value,actor,counteractGroupId,review.definition.radiusFt,tiles,policy);
   if(!target)return reject('No eligible opposing aura with original cast DC');
   const profile='casterIndex' in plan?actor.spellcasters?.[plan.casterIndex]:undefined;
   if(!owned&&!profile)return reject('Missing counteract casting statistic');
   const modifier=(owned?.counteractModifier??profile!.attackBonus)+stackModifiers(conditionModifiers(projectCombatConditions(actor),{kind:'check',attribute:profile?.ability??'cha'})).total;
   const interruption=rollSpellDisruption(actor,plan.spell,dieRollerFromRandom(random));
   const events:RuleEvent[]=interruption.dc===null?[]:[{id:id+':casting-flat',type:'check.after',transactionId:id,actorId:actor.id,actionId:request.actionId,targetIds:[],data:{natural:interruption.natural,dc:interruption.dc,success:interruption.success,sources:[...interruption.sources]}}];
   if(!interruption.success){
    const output=commitResolution(value.snapshot,plan.state,request,{changes:[debitFor(proof)],events,trace:[]},'disrupted');
    return {status:'disrupted',value:{snapshot:output.snapshot,authority:value.authority}};
   }
   const result=settleReviewedAuraCounteract(plan.state,g.encounter,tiles,value.authority,policy,{actorId:actor.id,spell:policy.sourceSpell,rank:selection.rank,modifier},target,dieRollerFromRandom(random));
   const change:StateChange={id:id+':counteract',entityId:actor.id,type:'aura.counteract',source:review.definition.occurrence.source,data:result.outcome};
   const output=commitResolution(value.snapshot,result.actors,request,{changes:[debitFor(proof),change],events,trace:[]},'completed');
   return {status:'completed',value:{snapshot:output.snapshot,authority:result.authority}};
  }
  if(!owned&&review.grantedEffect?.spellSourceId===opposingAuraPolicy.targetSpell.id&&'casterIndex' in plan){
   const profile=actor.spellcasters?.[plan.casterIndex];
   if(profile)proof={...proof,castDC:resolveSpellDC(actor,profile.spellDC,profile.ability).total};
  }
  const application=reviewedPaidAuraApplication(proof);
  const groups=registerEffectGroup(value.authority.groups,{id:application.groupId,ownerId:actor.id,sourceId:review.definition.occurrence.source.id,
   duration:{kind:'elapsed',expiresAtSeconds:clock.nowSeconds+review.durationSeconds},members:[auraAnchor(application)]});
  const incoming:ReviewedAuraAuthority={...value.authority,groups,applications:[...value.authority.applications,{application,bindings:review.bindings}]};
  // Validate the exact full source/child/geometry graph before consuming dice.
  let settled=settleReviewedAuraBoundary(plan.state,g.encounter,tiles,incoming);
  const interruption=rollSpellDisruption(actor,plan.spell,dieRollerFromRandom(random));
  const events:RuleEvent[]=interruption.dc===null?[]:[{id:id+':casting-flat',type:'check.after',transactionId:id,actorId:actor.id,actionId,targetIds:[],data:{natural:interruption.natural,dc:interruption.dc,success:interruption.success,sources:[...interruption.sources]}}];
  if(interruption.success&&application.saveGate){
   const saveResults=rollAuraSaves(value.snapshot.state,g.encounter,tiles,groups,application,reviewedAuraCheckClock(value.snapshot.state,g.encounter,tiles,value.authority),random);
   proof={...proof,saveResults};
   settled=settleReviewedAuraBoundary(plan.state,g.encounter,tiles,{...incoming,applications:[...value.authority.applications,{application:reviewedPaidAuraApplication(proof),bindings:review.bindings}]});
  }
  const status=interruption.success?'completed':'disrupted';
  const output=commitResolution(value.snapshot,interruption.success?settled.actors:plan.state,request,{changes:[debitFor(proof),...(interruption.success?[activationFor(proof)]:[])],events,trace:[]},status);
  if(interruption.success){
   const error=reviewedAuraCastReceiptIssue(output.snapshot,proof);if(error)return reject(error);
  }
  return {status,value:{snapshot:output.snapshot,authority:interruption.success?settled.authority:value.authority}};
 }catch(e){return reject(e instanceof Error?e.message:String(e));}
}
