import {targetOutcomeComponentBinding,type EffectComponentState} from '../src/lib/rules/effects/effectComponentState';
import {targetOutcomeChange,type TargetOutcomeAuthority,type TargetOutcomeEvidence} from '../src/lib/rules/effects/targetOutcomeEvidence';
import type {TargetOutcomePolicy} from '../src/lib/rules/effects/targetOutcomes';
import {commitResolution} from '../src/lib/rules/core/transactions';
import type {Json,RuleEvent} from '../src/lib/rules/core/contracts';
import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile,SpellEntry,SpellcasterProfile} from '../src/types/pf2e';
import type {ReviewedAuraApplication} from '../src/lib/rules/integration/reviewedAuraMembership';
import type {ReviewedAuraChildBinding} from '../src/lib/rules/integration/reviewedAuraEffects';
import {executeReviewedPaidAuraCast,reviewedAuraCastReceiptIssue,type ReviewedPaidAuraCast} from '../src/lib/rules/integration/reviewedAuraCast';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {reviewedAuraCheckClock} from '../src/lib/rules/integration/reviewedAuraBoundary';
import {commitReviewedAuraBoundary,executeReviewedAuraLifecycle} from '../src/lib/rules/integration/reviewedAuraTransactions';
import {decodeEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import type {PaidAuraCheckpointAuthority} from '../src/lib/rules/integration/reviewedPaidAuraCheckpoint';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
export function verifyPaidAuraCast(actors:Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>,template:ReviewedAuraApplication,bindings:ReviewedAuraChildBinding[],hero:Combatant,ally:Combatant,outside:Combatant){
 const source={...template.definition.occurrence.source,id:'spells:paid-aura-fixture',kind:'spell' as const,name:'Synthetic Paid Aura'};
 const spell:SpellEntry={id:'fixture:paid-aura',publishedSpellSourceId:source.id,name:source.name,rank:1,actions:2,tradition:'arcane',targetType:'emanation',rangeFt:0,areaRadiusFt:10,description:'Independent synthetic paid aura fixture',ruleStatus:'custom',traits:['concentrate','manipulate','mental']};
 const profile:SpellcasterProfile={name:'Fixture caster',tradition:'arcane',castingType:'spontaneous',ability:'int',attackBonus:7,spellDC:17,slotsMax:{1:1},slotsUsed:{},spells:[spell]};
 const caster={...hero,spellcasters:[profile]};
 const definition={...template.definition,occurrence:{...template.definition.occurrence,source},effects:template.definition.effects.map(e=>({...e,target:{...e.target,referenceId:source.id+'/rule:0/ref:'+JSON.stringify(['effects',0,'uuid'])}})),growth:{expandFt:5,maximumRadiusFt:20,frequency:'once-per-round' as const},immunityTraits:['mental' as const]};
 const review:ReviewedPaidAuraCast={spell,definition,bindings:bindings.map(b=>({...b,referenceId:definition.effects[0].target.referenceId})),durationSeconds:60,counteractPolicy:'none'};
 const option=buildCastOptions(caster)[0];assert.ok(option?.usable);
 const selection={actorId:caster.id,optionKey:option.key,rank:1,actionCost:2 as const};
 const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,nowSeconds:6}};
 const initial={snapshot:initialCombatantSnapshot(actors.map(a=>a.id===caster.id?caster:a)),authority:{groups:[],applications:[],nowSeconds:6}};
 const noRoll={next:()=>{throw Error('Unexpected die');}};
 const cast=(id:string,r=review,g=geometry)=>executeReviewedPaidAuraCast(initial,0,id,selection,r,g,noRoll);
 const result=cast('paid-cast');assert.equal(result.status,'completed',JSON.stringify(result));
 const paid=result.value.snapshot.state.find(a=>a.id===caster.id)!;
 assert.equal(paid.actionsRemaining,caster.actionsRemaining-2);
 assert.equal(buildCastOptions(paid).find(o=>o.key===option.key)?.remaining??0,option.remaining-1);
 assert.equal(result.value.authority.groups.length,1);
 assert.deepEqual(result.value.authority.groups[0].duration,{kind:'elapsed',expiresAtSeconds:66});
 const group=result.value.authority.groups[0];
 const mods=(v:typeof result.value,actorId:string)=>liveCompiledModifiers(v.snapshot.state.find(a=>a.id===actorId)!,'fortitude',undefined,reviewedAuraCheckClock(v.snapshot.state,encounter,tileMap,v.authority));
 assert.equal(mods(result.value,ally.id)[0].value,2);
 assert.equal(mods(result.value,outside.id).length,0);
 const proof={requestId:'paid-cast',selection,review,castRound:1,castSeconds:6};
 assert.equal(reviewedAuraCastReceiptIssue(result.value.snapshot,proof),undefined);
 assert.ok(reviewedAuraCastReceiptIssue(result.value.snapshot,{...proof,castSeconds:7}));
 assert.ok(reviewedAuraCastReceiptIssue({...result.value.snapshot,receipts:result.value.snapshot.receipts.map(r=>({...r,changes:r.changes.filter(c=>c.type!=='spell.debit')}))},proof));
 assert.equal(executeReviewedPaidAuraCast(result.value,0,'paid-cast',selection,review,geometry,noRoll).status,'replayed');
 assert.equal(cast('wrong-spell',{...review,spell:{...spell,description:'altered'}}).status,'rejected');
 assert.equal(cast('stale-clock',review,{...geometry,strike:{...geometry.strike,nowSeconds:7}}).status,'rejected');
 assert.equal(cast('counteract-unreviewed',{...review,counteractPolicy:'unknown' as 'none'}).status,'rejected');
 assert.equal(cast('wrong-binding',{...review,bindings:[]}).status,'rejected');
 assert.equal(initial.snapshot.state.find(a=>a.id===caster.id)?.actionsRemaining,3);
 const time=commitReviewedAuraBoundary(result.value,1,'round-two',caster.id,{kind:'time',nowSeconds:12},geometry);
 assert.equal(time.status,'completed');
 const grow=executeReviewedAuraLifecycle(time.value,2,'paid-grow',caster.id,group.id,'sustain',{...geometry,strike:{...geometry.strike,round:2,nowSeconds:12}});
 assert.equal(grow.status,'completed',JSON.stringify(grow));
 assert.equal(mods(grow.value,outside.id)[0].value,2);
 assert.deepEqual(grow.value.authority.groups[0].duration,group.duration);
 // The actual checkpoint decoder reconstructs clocks, source application
 // and expansion from independent proof, never from saved aura fields.
 const census:PaidAuraCheckpointAuthority={kind:'paid-aura-census',nowSeconds:12,round:2,active:[{cast:proof,growths:[{requestId:'paid-grow',round:2,nowSeconds:12}]}]};
 const checkpoint:EncounterCheckpoint={version:1,identity:'paid-aura-fixture',snapshot:grow.value.snapshot,ownerId:caster.id,round:2,sequence:3,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active',auraGroups:[...grow.value.authority.groups]};
 const decode=(value:EncounterCheckpoint,authority=census)=>decodeEncounterCheckpoint(JSON.stringify(value),checkpoint.identity,undefined,undefined,undefined,undefined,undefined,undefined,encounter,undefined,undefined,authority);
 assert.deepEqual(decode(checkpoint),JSON.parse(JSON.stringify(checkpoint)));
 // Exercise the real save decoder with one generic component on a real
 // independently reconstructed paid parent. Synthetic eligibility evidence
 // is not a claim of live Bane or aura-saving-throw execution.
 const parent=grow.value.authority.groups[0],policy:TargetOutcomePolicy={ruleId:'fixture:eligibility',outcomes:['eligible'],applies:['eligible'],terminal:['eligible'],onEntry:'unresolved',onRetry:'never',retainOutside:true};
 const evidence:TargetOutcomeEvidence={request:{id:'component-boundary',actorId:caster.id,actionId:'fixture:observe',targetIds:[ally.id]},boundary:{eventId:'component-boundary:entry',trigger:'entry',eligibleIds:[ally.id]},results:[{targetId:ally.id,outcome:'eligible'}],clock:{nowSeconds:12}};
 const boundaryEvent:RuleEvent={id:evidence.boundary.eventId,type:'movement.enter',actorId:caster.id,actionId:evidence.request.actionId,transactionId:evidence.request.id,targetIds:[ally.id],data:{}};
 const composedSnapshot=commitResolution(checkpoint.snapshot,checkpoint.snapshot.state,evidence.request,{changes:[targetOutcomeChange(parent,definition.occurrence.source,policy,evidence)],events:[boundaryEvent],trace:[]},'completed').snapshot;
 const componentAuthority:TargetOutcomeAuthority={group:parent,source:definition.occurrence.source,policy,activationRequest:checkpoint.snapshot.receipts[0].request,activationClock:{nowSeconds:6},history:[evidence]};
 const binding=targetOutcomeComponentBinding<Combatant[]>(componentAuthority,{nowSeconds:12});
 const component:EffectComponentState={groupId:binding.groupId,ownerId:binding.ownerId,sourceId:binding.sourceId,componentId:binding.componentId,kind:binding.kind,value:binding.derive(composedSnapshot)};
 const composed:EncounterCheckpoint={...checkpoint,snapshot:composedSnapshot,effectComponents:[component]};
 const decodeComposed=(saved:EncounterCheckpoint,authority={components:[binding]})=>decodeEncounterCheckpoint(JSON.stringify(saved),checkpoint.identity,undefined,undefined,undefined,undefined,undefined,undefined,encounter,undefined,undefined,census,undefined,undefined,authority);
 assert.deepEqual(decodeComposed(composed),JSON.parse(JSON.stringify(composed)));
 assert.throws(()=>decode(composed),/authoritative component inventory/);
 assert.throws(()=>decodeComposed({...composed,effectComponents:[]}),/Incomplete effect component/);
 assert.throws(()=>decodeComposed({...composed,effectComponents:[{...component,value:{forged:true} as Json}]}),/differs from authoritative/);
 assert.throws(()=>decodeComposed(composed,{components:[]}),/Incomplete effect component/);
 assert.throws(()=>decodeComposed({...composed,effectComponents:[{...component,groupId:'missing'}]}),/differs from authoritative/);

 assert.throws(()=>decode({...checkpoint,auraGroups:checkpoint.auraGroups!.map(g=>({...g,duration:{kind:'elapsed',expiresAtSeconds:67}}))}),/authoritative lifecycle/);
 assert.throws(()=>decode(checkpoint,{...census,active:[{cast:proof,growths:[]}]}),/lifecycle receipt inventory/);
 assert.throws(()=>decode(checkpoint,{...census,active:[{cast:proof,growths:[{requestId:'paid-grow',round:2,nowSeconds:13}]}]}),/growth receipt/);
 assert.throws(()=>decode(checkpoint,{...census,nowSeconds:66}),/Expired/);
 const tampered=JSON.parse(JSON.stringify(checkpoint)) as EncounterCheckpoint;
 tampered.snapshot.state.find(a=>a.id===outside.id)!.compiledEffects!.modifiers[0].member.value=99;
 assert.throws(()=>decode(tampered),/forged aura child/);
 const missingCast={...checkpoint,snapshot:{...checkpoint.snapshot,receipts:checkpoint.snapshot.receipts.filter(r=>r.request.id!=='paid-cast')}};
 assert.throws(()=>decode(missingCast),/aura cast receipt/);
 const expired=commitReviewedAuraBoundary(grow.value,3,'paid-expiry',caster.id,{kind:'time',nowSeconds:66},geometry);
 assert.equal(expired.status,'completed');assert.equal(expired.value.authority.groups.length,0);
 assert.ok(expired.value.snapshot.state.every(a=>!a.compiledEffects));
 // A separately granted effect owns the parent, not the spell root.
 const effectSource={...source,id:'spell-effects:paid-aura-root',name:'Synthetic Granted Aura Effect'};
 const grantDef={...definition,occurrence:{...definition.occurrence,source:effectSource},sourceFingerprint:'c'.repeat(64),
  effects:definition.effects.map(e=>({...e,target:{...e.target,referenceId:effectSource.id+'/rule:0/ref:'+JSON.stringify(['effects',0,'uuid'])}}))};
 const dependency={spellSourceId:source.id,spellSourceFingerprint:definition.sourceFingerprint,revision:definition.occurrence.revision,
  effectSourceId:effectSource.id,effectSourceFingerprint:grantDef.sourceFingerprint,reference:'Compendium.pf2e.spell-effects.Item.'+effectSource.name,identity:'reviewed-name' as const};
 const grantReview:ReviewedPaidAuraCast={...review,definition:grantDef,bindings:bindings.map(b=>({...b,referenceId:grantDef.effects[0].target.referenceId})),grantedEffect:dependency};
 const granted=cast('paid-grant',grantReview);assert.equal(granted.status,'completed',JSON.stringify(granted));
 assert.equal(granted.value.authority.groups[0].sourceId,effectSource.id);
 assert.equal(granted.value.snapshot.receipts[0].changes.find(c=>c.type==='spell.debit')?.source.id,spell.id);
 assert.equal(granted.value.snapshot.receipts[0].changes.find(c=>c.type==='aura.cast')?.source.id,effectSource.id);
 const grantProof={...proof,requestId:'paid-grant',review:grantReview};
 assert.equal(reviewedAuraCastReceiptIssue(granted.value.snapshot,grantProof),undefined);
 assert.ok(reviewedAuraCastReceiptIssue(granted.value.snapshot,{...grantProof,review:{...grantReview,grantedEffect:{...dependency,spellSourceFingerprint:'e'.repeat(64)}}}));
 assert.equal(cast('missing-grant',{...grantReview,grantedEffect:undefined}).status,'rejected');
 assert.equal(cast('wrong-effect',{...grantReview,grantedEffect:{...dependency,effectSourceId:'spell-effects:other'}}).status,'rejected');
 assert.equal(cast('wrong-reference',{...grantReview,grantedEffect:{...dependency,reference:'Compendium.pf2e.spell-effects.Item.Other'}}).status,'rejected');
 const exactReview={...grantReview,grantedEffect:{...dependency,identity:'exact-id' as const,reference:'Compendium.pf2e.spell-effects.Item.paid-aura-root'}};
 assert.equal(cast('exact-grant',exactReview).status,'completed');
 // Disruption consumes exactly one action/slot debit but publishes no parent.
 const stupefied={...initial,snapshot:{...initial.snapshot,state:initial.snapshot.state.map(a=>a.id===caster.id?{...a,conditions:[...a.conditions,{name:'Stupefied' as const,value:1}]}:a)}};
 let rolls=0;
 const interrupted=executeReviewedPaidAuraCast(stupefied,0,'disrupted-grant',selection,grantReview,geometry,{next:()=>{rolls++;return 0;}});
 assert.equal(interrupted.status,'disrupted',JSON.stringify(interrupted));assert.equal(rolls,1);
 assert.equal(interrupted.value.authority.groups.length,0);
 const disruptedCaster=interrupted.value.snapshot.state.find(a=>a.id===caster.id)!;
 assert.equal(disruptedCaster.actionsRemaining,caster.actionsRemaining-2);
 assert.equal(buildCastOptions(disruptedCaster).find(o=>o.key===option.key)?.remaining??0,option.remaining-1);
 assert.equal(interrupted.value.snapshot.receipts[0].changes.length,1);
 assert.equal(interrupted.value.snapshot.receipts[0].changes[0].type,'spell.debit');
 assert.equal(executeReviewedPaidAuraCast(interrupted.value,0,'disrupted-grant',selection,grantReview,geometry,noRoll).status,'replayed');
 console.log('Paid aura cast: native action/slot debit, exact reviewed receipt, source and clock rejection, replay, paid expansion and fixed expiry.');
}
