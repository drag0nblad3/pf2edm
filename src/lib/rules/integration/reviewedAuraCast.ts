import {manipulateThreats} from './manipulateReactionDriver';
import {BEGIN_CAST,CAST_WAITS} from './beginCast';
import type {SpellEntry,Combatant} from '../../../types/pf2e';
import type {ActionRequest,Json,RandomSource,RuleSource,StateChange,RuleEvent} from '../core/contracts';
import {commitResolution,findReceipt,type RuleSnapshot} from '../core/transactions';
import {equalJson} from '../core/predicates';
import {registerEffectGroup} from '../effects/effectGroups';
import {dieRollerFromRandom} from '../resolution/checks';
import {checkLineAndCover,cannotAct,hasCondition} from '../../combatEngine';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {ownedInnateAura} from './reviewedInnateAura';
import {counterspellOptions} from './counterspell';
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
import type {EffectDuration} from '../effects/durations';
import {applyAuraSaveResults,rollAuraSaves,validateAuraSaveRecipients,type AuraSaveResult} from './reviewedAuraSaveGate';
import {opposingPolicyForReview,opposingAuraTarget,OPPOSING_AURA_ACTION} from './reviewedOpposingAura';
import {settleReviewedAuraCounteract} from './reviewedAuraCounteract';
import {apparitionName} from '../../animistPractices';
import {EXPANSION_FT} from './compiledSpellAuras';
import {SPELLSHAPE_DEBIT,expandingApparition,expansionSource,payForSpellshape,spellshapeIssue} from './spellshapes';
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
 /** Lasts only while Sustained, up to its duration. */
 readonly sustained?:true;
 /** An opposing aura may be counteracted instead, and may counteract this one. */
 readonly counteractPolicy:'none'|'opposing';
 readonly grantedEffect?:ReviewedAuraCastDependency;
 /** The apparition that expands it (Spiritual Expansion Spell). */
 readonly dedicated?:string;
 /** A creature's printed DC. A character's own is taken as they cast. */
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
    s.targetType!=='emanation'||s.rangeFt!==0||s.areaRadiusFt!==d.radiusFt-(r.dedicated?EXPANSION_FT:0)||
    (d.saveGate?(s.saveType!==d.saveGate.save||r.saveDC!==undefined&&(!Number.isSafeInteger(r.saveDC)||r.saveDC<=0)):(!!s.saveType||r.saveDC!==undefined))||s.isSpellAttack||s.damageFormula||s.damageComponents||s.damageType||s.healFormula||s.persistentDamage||
    s.conditionApplied||s.saveOutcomes||s.saveImmunity||s.saveModifiers||s.targetCount||s.lightEffect||s.summonSubtype||
    s.compiledEffect||s.castVariants||s.rankProfiles||
    !Array.isArray(s.traits)||s.traits.some(t=>['attack','flourish','finisher','stance','auditory','visual'].includes(t.toLowerCase())))return 'Unsupported or incomplete paid aura source review';
}
function requestFor(id:string,s:CastExecutionSelection,r:ReviewedPaidAuraCast,counteractGroupId?:string):ActionRequest{
 return {id,actorId:s.actorId,actionId:counteractGroupId?OPPOSING_AURA_ACTION:actionId,targetIds:[],choices:{...(counteractGroupId?{counteractGroupId}:{}),optionKey:s.optionKey,rank:s.rank,cost:s.actionCost,reviewId:r.definition.reviewId,sourceId:r.definition.occurrence.source.id,sourceFingerprint:r.definition.sourceFingerprint,rawFingerprint:r.definition.rawFingerprint,sourceRevision:r.definition.occurrence.revision,durationSeconds:r.durationSeconds,...(r.dedicated?{dedicated:r.dedicated}:{}),...(r.saveDC===undefined?{}:{saveDC:r.saveDC}),...(r.grantedEffect?{grantedEffect:json(r.grantedEffect)}:{})}};
}
function nativeSource(spell:SpellEntry):RuleSource{
 return {id:spell.id,kind:'spell',name:spell.name,...(spell.sourceBook?{origin:spell.sourceBook}:{})};
}
export function reviewedPaidAuraApplication(p:ReviewedAuraCastProof):ReviewedAuraApplication{
 const {review:r,selection:s,requestId:id}=p,d=r.definition;
 const application:ReviewedAuraApplication={groupId:id+':aura',originId:s.actorId,definition:d,source:{revision:d.occurrence.revision,fingerprint:d.sourceFingerprint,
  acquisition:{ownerId:s.actorId,originId:s.actorId,instanceId:id+':aura',documentId:d.occurrence.source.id,kind:'effect',activation:'active'}},
  ...(r.dedicated?{dedicated:r.dedicated}:{}),...(d.growth?{expansion:{count:0,castRound:p.castRound}}:{}),...(d.saveGate?{saveGate:{dc:(r.saveDC??p.castDC)!,affectedIds:[]}}:{})};
 return applyAuraSaveResults(application,p.saveResults??[]);
}
/** What a cast aura does, for the combat log. */
export function auraSummary(review:ReviewedPaidAuraCast,value:ReviewedAuraEncounter):string{
 const {definition:d,bindings}=review,allies=d.effects[0].affects==='allies',names:Readonly<Record<string,string>>={attack:'attack rolls',ac:'AC'};
 const gives=bindings.flatMap(b=>b.definition.members).map(m=>m.kind==='modifier'?(m.value>0?'+':'')+m.value+' '+m.type+' to '+m.selectors.map(s=>names[s]??s).join(' and '):m.kind==='damage-defense'?m.defense+' '+m.value+' to '+(m.damageType==='all-damage'?'all damage':m.damageType):'').join(', ');
 const saves=value.snapshot.receipts.at(-1)?.changes.find(c=>c.type==='aura.cast')?.data.saveResults as unknown as readonly AuraSaveResult[]|undefined,name=(id:string)=>value.snapshot.state.find(c=>c.id===id)?.name??id;
 return (review.dedicated?apparitionName(review.dedicated)+' is dedicated to the spell, so its vessel spell and skills are unavailable until the spell ends. ':'')+d.radiusFt+'-ft aura: '+(allies?'you and allies':'enemies who fail a save')+' inside get '+gives+'.'+(saves?.length?' '+saves.map(s=>name(s.recipientId)+' '+s.total+' ('+({criticalSuccess:'critical success',success:'success',failure:'failure',criticalFailure:'critical failure'})[s.degree]+')').join(', ')+'.':'');
}
/** The DC an opposing spell must beat, or that creatures save against. */
const needsCastDC=(r:ReviewedPaidAuraCast)=>r.saveDC===undefined&&(!!r.definition.saveGate||r.counteractPolicy==='opposing');
/** How long a cast lasts from here; a Sustained one ends when `ends` of its caster's turns pass without a Sustain. */
export function paidAuraDuration(r:ReviewedPaidAuraCast,ownerId:string,castSeconds:number,ends=0):EffectDuration|undefined{
 const expiresAtSeconds=castSeconds+r.durationSeconds;
 if(!r.sustained)return {kind:'elapsed',expiresAtSeconds};
 return ends>1?undefined:{kind:'sustained',actorId:ownerId,remaining:ends?1:2,expiresAtSeconds};
}
function debitFor(p:ReviewedAuraCastProof):StateChange[]{
 const s=p.selection;
 return [...(p.review.dedicated?[{id:p.requestId+':spellshape-debit',entityId:s.actorId,type:SPELLSHAPE_DEBIT,source:expansionSource,data:{dedicated:p.review.dedicated}}]:[]),{id:p.requestId+':debit',entityId:s.actorId,type:'spell.debit',source:nativeSource(p.review.spell),data:{optionKey:s.optionKey,rank:s.rank,cost:s.actionCost}}];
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
  if(p.castDC!==undefined&&(!Number.isSafeInteger(p.castDC)||p.castDC<1||p.castDC>100||!needsCastDC(p.review)))return 'Invalid cast DC proof';
  if(p.review.definition.saveGate){if(!p.saveResults)return 'Missing aura cast saves';validateAuraSaveRecipients(snapshot.state,p.selection.actorId,p.saveResults);}
  else if(p.saveResults!==undefined)return 'Unexpected aura cast saves';
  if(snapshot.receipts.filter(r=>r.request.id===p.requestId).length!==1)return 'Missing or duplicate aura cast receipt';
  const receipt=findReceipt(snapshot,requestFor(p.requestId,p.selection,p.review));
  if(!receipt||receipt.status!=='completed'||!Number.isSafeInteger(receipt.revision)||receipt.revision<1||receipt.revision>snapshot.revision||
     !equal(receipt.changes,[...debitFor(p),activationFor(p)]))return 'Invalid aura cast receipt';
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
  // The spellshape is an action of its own, just before the cast.
  if(review.dedicated){
   const shapeIssue=counteractGroupId?'An expanded emanation cannot counteract an aura':spellshapeIssue(value.snapshot.state,actor,'widen',review.spell,selection.actionCost,clock);
   if(shapeIssue)return reject(shapeIssue);
   if(expandingApparition(actor,review.spell,'widen')!==review.dedicated)return reject('That apparition cannot expand this spell');
  }
  const shaped=review.dedicated?payForSpellshape(value.snapshot.state,actor.id,'widen'):value.snapshot.state;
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
  })():planSpellCastDebit(shaped,selection);
  if(!plan.ok)return reject(plan.reason);
  if(!equal(plan.spell,review.spell))return reject('Selected spell differs from independently reviewed source');
  // Whoever can answer the casting does so first, in a transaction of its own.
  const last=value.snapshot.receipts.at(-1),begun=last?.request.actionId===BEGIN_CAST&&last.request.actorId===actor.id?last.status:undefined;
  if(!begun&&(spellActionTraits(plan.spell).includes('manipulate')&&manipulateThreats(value.snapshot.state,actor,{...g,tileMap:tiles}).length||owned&&counterspellOptions(value.snapshot.state,actor.id,review.spell,{...clock,tileMap:tiles}).length))return reject(CAST_WAITS);
  let proof:ReviewedAuraCastProof={requestId:id,selection,review,castRound:clock.round,castSeconds:clock.nowSeconds};
  if(counteractGroupId){
   const policy=opposingPolicyForReview(review);
   if(!policy)return reject('Unreviewed opposing aura choice');
   const target=opposingAuraTarget(value,actor,counteractGroupId,review.definition.radiusFt,tiles,policy);
   if(!target)return reject('No eligible opposing aura with original cast DC');
   const profile='casterIndex' in plan?actor.spellcasters?.[plan.casterIndex]:undefined;
   if(!owned&&!profile)return reject('Missing counteract casting statistic');
   const modifier=(owned?.counteractModifier??profile!.attackBonus)+stackModifiers(conditionModifiers(projectCombatConditions(actor),{kind:'check',attribute:profile?.ability??'cha'})).total;
   const interruption=begun==='disrupted'?{success:false,natural:null,dc:null,sources:[]}:rollSpellDisruption(actor,plan.spell,dieRollerFromRandom(random));
   const events:RuleEvent[]=interruption.dc===null?[]:[{id:id+':casting-flat',type:'check.after',transactionId:id,actorId:actor.id,actionId:request.actionId,targetIds:[],data:{natural:interruption.natural,dc:interruption.dc,success:interruption.success,sources:[...interruption.sources]}}];
   if(!interruption.success){
    const output=commitResolution(value.snapshot,plan.state,request,{changes:[...debitFor(proof)],events,trace:[]},'disrupted');
    return {status:'disrupted',value:{snapshot:output.snapshot,authority:value.authority}};
   }
   const result=settleReviewedAuraCounteract(plan.state,g.encounter,tiles,value.authority,policy,{actorId:actor.id,spell:policy.sourceSpell,rank:selection.rank,modifier},target,dieRollerFromRandom(random));
   const change:StateChange={id:id+':counteract',entityId:actor.id,type:'aura.counteract',source:review.definition.occurrence.source,data:result.outcome};
   const output=commitResolution(value.snapshot,result.actors,request,{changes:[...debitFor(proof),change],events,trace:[]},'completed');
   return {status:'completed',value:{snapshot:output.snapshot,authority:result.authority}};
  }
  if(needsCastDC(review)&&'casterIndex' in plan){
   const profile=actor.spellcasters?.[plan.casterIndex];
   if(!profile)return reject('Missing casting statistic for the aura DC');
   proof={...proof,castDC:resolveSpellDC(actor,profile.spellDC,profile.ability).total};
  }
  const application=reviewedPaidAuraApplication(proof);
  const groups=registerEffectGroup(value.authority.groups,{id:application.groupId,ownerId:actor.id,sourceId:review.definition.occurrence.source.id,
   duration:paidAuraDuration(review,actor.id,clock.nowSeconds)!,members:[auraAnchor(application)]});
  const incoming:ReviewedAuraAuthority={...value.authority,groups,applications:[...value.authority.applications,{application,bindings:review.bindings}]};
  // Validate the exact full source/child/geometry graph before consuming dice.
  let settled=settleReviewedAuraBoundary(plan.state,g.encounter,tiles,incoming);
  const interruption=begun==='disrupted'?{success:false,natural:null,dc:null,sources:[]}:rollSpellDisruption(actor,plan.spell,dieRollerFromRandom(random));
  const events:RuleEvent[]=interruption.dc===null?[]:[{id:id+':casting-flat',type:'check.after',transactionId:id,actorId:actor.id,actionId,targetIds:[],data:{natural:interruption.natural,dc:interruption.dc,success:interruption.success,sources:[...interruption.sources]}}];
  if(interruption.success&&application.saveGate){
   const saveResults=rollAuraSaves(value.snapshot.state,g.encounter,tiles,groups,application,reviewedAuraCheckClock(value.snapshot.state,g.encounter,tiles,value.authority),random);
   proof={...proof,saveResults};
   settled=settleReviewedAuraBoundary(plan.state,g.encounter,tiles,{...incoming,applications:[...value.authority.applications,{application:reviewedPaidAuraApplication(proof),bindings:review.bindings}]});
  }
  const status=interruption.success?'completed':'disrupted';
  const output=commitResolution(value.snapshot,interruption.success?settled.actors:plan.state,request,{changes:[...debitFor(proof),...(interruption.success?[activationFor(proof)]:[])],events,trace:[]},status);
  if(interruption.success){
   const error=reviewedAuraCastReceiptIssue(output.snapshot,proof);if(error)return reject(error);
  }
  return {status,value:{snapshot:output.snapshot,authority:interruption.success?settled.authority:value.authority}};
 }catch(e){return reject(e instanceof Error?e.message:String(e));}
}
