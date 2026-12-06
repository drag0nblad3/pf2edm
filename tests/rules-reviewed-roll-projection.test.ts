import assert from 'node:assert/strict';
import type { Combatant, ImportedFeat } from '../src/types/pf2e';
import type { RuleSource } from '../src/lib/rules/core/contracts';
import { bindCombatRuntimeContext } from '../src/lib/rules/integration/combatRuntimeContext';
import { attachReviewedFeatSource, collectStampedFeatSources, featSelectionKey } from '../src/lib/rules/integration/persistedFeatSources';
import { projectReviewedRoll, shadowReviewedStatistic, type NativeReviewHandoff, type ReviewedStandaloneRoot } from '../src/lib/rules/core/reviewedRollProjection';
import { sourceOccurrenceId } from '../src/lib/rules/core/runtimeOwnership';
import { wornSkillBaseline } from '../src/lib/rules/integration/nativeStatisticBaseline';
import { resolveCombatSkillCheck } from '../src/lib/combatEngine';

const revision='pinned',fingerprint='a'.repeat(64),docId='feats:fixture';
const document={id:docId,name:'Fixture',type:'feat',file:'feats/fixture.json',revision,sourceFingerprint:fingerprint,
 occurrenceIds:[0,1,2,3].map(i=>docId+'/rule:'+i)};
const source:RuleSource={id:docId,kind:'feat',name:'Fixture',origin:'foundryvtt/pf2e@'+revision+':'+document.file};
const option='fixture:active';
const rawOption={key:'RollOption',option,domain:'skill-check'};
const rawModifier={key:'FlatModifier',selector:'stealth',type:'status',value:2,predicate:[option]};
const rawFingerprint=(i:number)=>String(i+1).repeat(64);
const handoffFixture=(i:number,raw:typeof rawOption|typeof rawModifier):NativeReviewHandoff=>{
 const occurrence={source,revision,path:'system.rules.'+i};
 return raw.key==='RollOption'?{status:'native-shape-review',occurrence,option,selectors:['stealth'],predicate:{all:[]},toggle:'constant',reviewRequired:['fixture-review']}:
 {status:'native-shape-review',occurrence,modifier:{id:document.occurrenceIds[i],source,selector:'stealth',type:'status',value:2,predicate:{all:[{option}]}},reviewRequired:['fixture-review']};
};
let hOption=handoffFixture(0,rawOption),hModifier=handoffFixture(1,rawModifier);
// CI optionally checks the real pinned Agent B handoff on an independent
// checkout, not a copied production translator or live dependency.
if(process.env.PF2EDM_COMPILER_HANDOFF){
 const {buildNativeHandoff}=await import(process.env.PF2EDM_COMPILER_HANDOFF);
 const build=(i:number,raw:typeof rawOption|typeof rawModifier)=>buildNativeHandoff(document,
   {id:document.occurrenceIds[i],sourceId:docId,index:i,raw,rawFingerprint:rawFingerprint(i),reviewOperation:{status:'lowered-review'}},
   revision,{rawFingerprint:rawFingerprint(i),sourceFingerprint:fingerprint,options:new Map([[option,option]]),
     selectors:new Map([['stealth',['stealth']]]),rollSelector:'stealth',sourceDomain:'skill-check',domainSelectors:['stealth']});
 hOption=build(0,rawOption);hModifier=build(1,rawModifier);
 assert.equal(hOption.status,'native-shape-review');assert.equal(hModifier.status,'native-shape-review');
 console.log('Actual pinned Agent B native handoff accepted.');
}
const inventory=document.occurrenceIds.map((id,i)=>({id,rawFingerprint:rawFingerprint(i)}));
const root:ReviewedStandaloneRoot={source,revision,fingerprint,reviewId:'fixture-review',inventory,rows:[
 {...inventory[0],disposition:'disjoint',evidence:'fixture option review',handoffs:[hOption]},
 {...inventory[1],disposition:'disjoint',evidence:'fixture modifier review',handoffs:[hModifier]},
 {...inventory[2],disposition:'native-owned',evidence:'fixture native-owned review',handoffs:[]},
 {...inventory[3],disposition:'disabled',evidence:'fixture disabled review',handoffs:[]},
]};
const feat:ImportedFeat={id:'feat-fixture-1',name:'Fixture',category:'Skill',level:1,slot:'Skill 1',summary:'fixture',ruleStatus:'custom'};
const approved={documentId:docId,revision,fingerprint,ownerId:'sheet',acquisitionId:'acquisition:1',selectionKey:featSelectionKey(feat)};
const linked=attachReviewedFeatSource(feat,approved.acquisitionId,approved);
const actor={id:'hero',sourceCharacterId:'sheet',side:'pc',level:1,x:0,y:0,zFt:0,currentHp:20,maxHp:20,conditions:[],
 weapons:[],feats:[linked],skills:{stealth:8},perception:5,wornSkillState:{sourceIds:['equipment:0HvjITehMdaFYUkb'],included:{stealth:1}}} as unknown as Combatant;
const other={...actor,id:'foe',sourceCharacterId:undefined,feats:[],x:1,side:'enemy'} as Combatant;
const action={actorId:actor.id,targetIds:[other.id],source,actionId:'skill:stealth'};
const context=bindCombatRuntimeContext([actor,other],{action,roll:{id:'roll:1',kind:'skill',selector:'stealth',subjectId:actor.id,opposingId:other.id}});
assert.ok(context.ok);
const scope=context.scope;
const acquired=collectStampedFeatSources(actor,[approved]);
assert.deepEqual(acquired.issues,[]);assert.equal(acquired.sources.length,1);
const producerId=sourceOccurrenceId(hOption.occurrence,acquired.sources[0].acquisition);
const producers=[{option,producerIds:[producerId],nativeCoverage:'no-native-producer' as const}];
const projected=projectReviewedRoll(scope,acquired.sources,[root],producers,[]);
assert.deepEqual(projected.projection.issues,[]);
assert.equal(projected.projection.candidates.length,1);assert.equal(projected.projection.candidates[0].value,2);
assert.equal(projected.nativeOwnedOccurrenceIds.length,1);
assert.equal(projected.deferredTrace?.length,2);
assert.ok(projected.deferredTrace?.every(t=>t.phase==='before-roll'&&t.outcome==='observed'));
assert.ok(projected.deferredTrace?.some(t=>t.ruleId===producerId));
assert.ok(projected.scope.context.options.includes(option));
assert.ok(!scope.context.options.includes(option));
const native=resolveCombatSkillCheck(actor,'stealth');
const baseline=wornSkillBaseline(actor,'stealth');
const currentNative=native.trace.map(t=>t.modifier);
const result=shadowReviewedStatistic(baseline,currentNative,native.total,projected);
assert.equal(result.matchesNative,true);assert.ok(result.shadow.ok);assert.equal(result.shadow.total,native.total+2);
assert.equal(shadowReviewedStatistic(baseline,currentNative,native.total+1,projected).shadow.ok,false);
assert.equal(resolveCombatSkillCheck(actor,'stealth').total,native.total);
const roundTrip=collectStampedFeatSources(JSON.parse(JSON.stringify(actor)),[approved]);
assert.deepEqual(roundTrip,acquired);
assert.deepEqual(projectReviewedRoll(scope,roundTrip.sources,[root],producers,[]),projected);
const bad=(roots:ReviewedStandaloneRoot[],inventory=producers,sources=acquired.sources)=>projectReviewedRoll(scope,sources,roots,inventory,[]);
assert.equal(bad([{...root,rows:root.rows.slice(0,3)}]).projection.issues[0].code,'invalid-root-review');
assert.equal(bad([{...root,rows:root.rows.map((r,i)=>i===1?{...r,rawFingerprint:'f'.repeat(64)}:r)}]).projection.issues[0].code,'invalid-root-review');
assert.equal(bad([{...root,rows:root.rows.map((r,i)=>i===2?{...r,handoffs:[hModifier]}:r)}]).projection.issues[0].code,'invalid-root-review');
assert.equal(bad([{...root,fingerprint:'b'.repeat(64)}]).projection.issues[0].code,'missing-root-review');
assert.equal(bad([root,root]).projection.issues[0].code,'missing-root-review');
assert.equal(bad([root],[]).projection.issues[0].code,'unreviewed-option-output');
assert.equal(bad([root],[{...producers[0],producerIds:[]}]).projection.issues[0].code,'incomplete-producer-inventory');
assert.equal(bad([root],[{...producers[0],nativeCoverage:'known' as any}]).projection.issues[0].code,'incomplete-producer-inventory');
assert.equal(bad([root],producers,[...acquired.sources,...acquired.sources]).projection.issues[0].code,'duplicate-acquisition');
const removed=collectStampedFeatSources({...actor,feats:[]},[approved]);
assert.deepEqual(removed.sources,[]);
const removedProjection=projectReviewedRoll(scope,removed.sources,[root],[{...producers[0],producerIds:[]}],[]);
assert.deepEqual(removedProjection.projection.issues,[]);assert.equal(removedProjection.projection.candidates.length,0);
assert.ok(!removedProjection.scope.context.options.includes(option));
console.log('Reviewed standalone root handoff, complete sibling and producer census, native baseline shadow parity and acquisition removal passed.');

import { applyReviewedFeatAcquisitions } from '../src/lib/rules/integration/persistedFeatSources';
import { preserveCampaignCharacterState } from '../src/lib/characterSync';
import { computePathbuilderUpdateMerge } from '../src/lib/pathbuilderParser';
import type { CharacterSheet } from '../src/types/pf2e';
const sheet={id:'sheet',feats:[feat],spellcasters:[],focusSpells:[],weapons:[],equipment:[],consumables:[],
 maxHp:20,currentHp:20,tempHp:0,focusPointsMax:0,focusPointsCurrent:0,heroPoints:1,level:1,xp:0,ac:15,perception:5,
 armorPotency:0,armorResilient:0,saves:{fortitude:5,reflex:5,will:5},skills:{},sessionsPlayed:[]} as unknown as CharacterSheet;
const applied=applyReviewedFeatAcquisitions(sheet,[approved]);
assert.ok(applied.ok);
assert.deepEqual(applied.sheet.feats,[linked]);
assert.deepEqual(sheet.feats,[feat]);
assert.equal(applyReviewedFeatAcquisitions(sheet,[approved,approved]).ok,false);
assert.equal(applyReviewedFeatAcquisitions({...sheet,feats:[{...feat,extra:'changed'}]},[approved]).ok,false);
const synced=preserveCampaignCharacterState(applied.sheet,{...sheet,feats:[feat]});
assert.deepEqual(synced.feats,[linked]);
const reimported=computePathbuilderUpdateMerge(applied.sheet,{...sheet,id:'incoming',feats:[feat]}).merged;
assert.equal(reimported.id,'sheet');
assert.deepEqual(reimported.feats,[linked]);
assert.equal(collectStampedFeatSources(reimported,[approved]).sources.length,1);
assert.equal(collectStampedFeatSources(reimported,[]).issues[0].code,'stale-feat-source');
const changed=computePathbuilderUpdateMerge(applied.sheet,{...sheet,id:'incoming',feats:[{...linked,extra:'different'}]}).merged;
assert.equal(changed.feats[0].sourceLink,undefined);
const forged=computePathbuilderUpdateMerge(sheet,{...sheet,id:'incoming',feats:[linked]}).merged;
assert.equal(forged.feats[0].sourceLink,undefined);
assert.equal(preserveCampaignCharacterState(applied.sheet,{...sheet,id:'other'}).feats[0].sourceLink,undefined);
console.log('Reviewed source link application and actual native Pathbuilder update merge preservation/rejection passed.');

import { shadowReviewedCombatCheck } from '../src/lib/rules/integration/shadowReviewedCombatCheck';
const input={action,roll:{id:'roll:1',kind:'skill' as const,selector:'stealth',subjectId:actor.id,opposingId:other.id}};
const observation={rollId:'roll:1',subjectId:actor.id,selector:'stealth',total:native.total,trace:native.trace};
const evidence={acquisitions:[approved],roots:[root],producers,toggles:[]};
const integrated=shadowReviewedCombatCheck([actor,other],input,observation,evidence);
assert.ok(integrated.ok);assert.ok(integrated.comparison.shadow.ok);
assert.equal(integrated.projection.deferredTrace?.length,2);
assert.equal(integrated.comparison.shadow.total,native.total+2);
const invalid=shadowReviewedCombatCheck([actor,other],input,{...observation,subjectId:'foe'},evidence);
assert.equal(invalid.ok,false);
const stale=shadowReviewedCombatCheck([actor,other],input,observation,{...evidence,acquisitions:[]});
assert.equal(stale.ok,false);
const unknownBaseline=shadowReviewedCombatCheck([{...actor,wornSkillState:undefined},other],input,observation,evidence);
assert.equal(unknownBaseline.ok,false);
assert.equal(shadowReviewedCombatCheck([actor,other],input,{...observation,total:native.total+1},evidence).ok,false);
console.log('Single native check shadow adapter passed actual subject and receipt binding, provenance and parity failures.');

// The compiler may propose literal suboptions, but only a complete reviewed
// census and an explicit occurrence-scoped selection can authorize shadow output.
const suboptionHandoff:NativeReviewHandoff={status:'native-shape-review',occurrence:hOption.occurrence,
 option,selectors:['stealth'],toggle:'explicit',suboptions:[{value:'fire'},{value:'cold',predicate:{fact:'self:level',equals:99}}],reviewRequired:['fixture-review']};
const suboptionRoot:ReviewedStandaloneRoot={...root,rows:root.rows.map((r,i)=>i===0?{...r,handoffs:[suboptionHandoff]}:r)};
const suboptionInventory=[...producers,...['fire','cold'].map(value=>({option:option+':'+value,producerIds:[producerId],nativeCoverage:'no-native-producer' as const}))];
const selection={ownerId:actor.id,occurrenceId:producerId,value:true,selection:'fire'};
const suboptionProjection=projectReviewedRoll(scope,acquired.sources,[suboptionRoot],suboptionInventory,[selection]);
assert.deepEqual(suboptionProjection.projection.issues,[]);
assert.ok(suboptionProjection.scope.context.options.includes(option+':fire'));
assert.ok(!suboptionProjection.scope.context.options.includes(option+':cold'));
assert.ok(suboptionProjection.scope.knownOptions.includes(option+':cold'));
assert.equal(suboptionProjection.projection.candidates.length,1);
assert.equal(projectReviewedRoll(scope,acquired.sources,[suboptionRoot],producers,[selection]).projection.issues[0].code,'unreviewed-option-output');
assert.equal(projectReviewedRoll(scope,acquired.sources,[suboptionRoot],suboptionInventory,[{...selection,selection:'cold'}]).projection.issues[0].code,'unavailable-option-selection');
assert.equal(projectReviewedRoll(scope,acquired.sources,[suboptionRoot],suboptionInventory.map((p,i)=>i===1?{...p,producerIds:[]}:p),[selection]).projection.issues[0].code,'incomplete-producer-inventory');

// Worker B emits optional advisory completeOutputs and sourceSelectionHint.
// Neither can replace the independently reviewed census or actual choice.
const bHandoff:NativeReviewHandoff={...suboptionHandoff,completeOutputs:[option,option+':fire',option+':cold'],sourceSelectionHint:'cold'};
const withHandoff=(handoff:NativeReviewHandoff):ReviewedStandaloneRoot=>({...suboptionRoot,rows:suboptionRoot.rows.map((r,i)=>i===0?{...r,handoffs:[handoff]}:r)});
const bRoot=withHandoff(bHandoff);
assert.deepEqual(projectReviewedRoll(scope,acquired.sources,[bRoot],suboptionInventory,[selection]).projection.issues,[]);
assert.equal(projectReviewedRoll(scope,acquired.sources,[bRoot],suboptionInventory,[]).projection.issues[0].code,'unconfirmed-option-toggle');
assert.equal(projectReviewedRoll(scope,acquired.sources,[withHandoff({...bHandoff,completeOutputs:[option]})],suboptionInventory,[selection]).projection.issues[0].code,'invalid-root-review');
assert.equal(projectReviewedRoll(scope,acquired.sources,[withHandoff({...bHandoff,sourceSelectionHint:'not-a-choice'})],suboptionInventory,[selection]).projection.issues[0].code,'invalid-root-review');

 // The same passive handoff works for explicitly acquired feat-type feature
 // documents. No new modifier engine, implicit class grant, or source lookup.
for(const pack of ['class-features','ancestry-features']){
 const featureId=pack+':fixture',featureSource={...source,id:featureId,origin:'foundryvtt/pf2e@'+revision+':'+pack+'/fixture.json'};
 const featureOccurrence={...hModifier.occurrence,source:featureSource};
 if(!('modifier' in hModifier))throw Error('Expected modifier fixture');
 const featureHandoff:NativeReviewHandoff={...hModifier,occurrence:featureOccurrence,modifier:{...hModifier.modifier,id:featureId+'/rule:1',source:featureSource,predicate:{all:[]}}};
 const featureInventory=[{id:featureId+'/rule:1',rawFingerprint:rawFingerprint(1)}];
 const featureRoot:ReviewedStandaloneRoot={...root,source:featureSource,inventory:featureInventory,rows:[{...featureInventory[0],disposition:'disjoint',evidence:'fixture feature review',handoffs:[featureHandoff]}]};
 const featureApproval={...approved,documentId:featureId};
 const featureLink=attachReviewedFeatSource(feat,featureApproval.acquisitionId,featureApproval);
 const stamped=collectStampedFeatSources({...actor,feats:[featureLink]},[featureApproval]);
 assert.deepEqual(stamped.issues,[]);
 const result=projectReviewedRoll(scope,stamped.sources,[featureRoot],[],[]);
 assert.deepEqual(result.projection.issues,[]);
 assert.equal(result.projection.candidates[0].value,2);
 assert.equal(projectReviewedRoll(scope,stamped.sources,[root],[],[]).projection.issues[0].code,'missing-root-review');
 assert.throws(()=>attachReviewedFeatSource(feat,featureApproval.acquisitionId,{...featureApproval,documentId:featureId+'/item:embedded'}));
 assert.equal(collectStampedFeatSources({...actor,feats:[featureLink]},[]).issues[0].code,'stale-feat-source');
}
