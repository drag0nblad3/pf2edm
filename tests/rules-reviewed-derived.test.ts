import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import type {ImportedFeat,CharacterSheet,CombatEncounterData} from '../src/types/pf2e';
import type {RuleSource} from '../src/lib/rules/core/contracts';
import type {RuntimeContext} from '../src/lib/rules/core/runtimeOwnership';
import {projectOwnedDerived,experimentalDerivedPriority,projectedRank,projectedProficiencyBonus,type FreshDerivedSnapshot,type OwnedDerivedAlteration,type DerivedMode,type DerivedSlot} from '../src/lib/rules/core/ownedDerivedAlterations';
import {bindReviewedDerivedRoots,type ReviewedDerivedRoot,type ReviewedDerivedRow} from '../src/lib/rules/core/reviewedDerivedRoots';
import {resolveContextualNumber,type ContextualNumber} from '../src/lib/rules/core/contextualNumbers';
import {createRecommendedDraft,buildCharacterSheetFromDraft,freshBuilderRankBase} from '../src/lib/pf2eBuilderData';
import {attachReviewedFeatSource,featSelectionKey,collectStampedFeatSources,type ReviewedFeatAcquisition} from '../src/lib/rules/integration/persistedFeatSources';
import {applyReviewedChoices,collectReviewedChoices,type ReviewedChoiceDecision} from '../src/lib/rules/integration/reviewedChoiceSelections';
import {shadowFreshBuilderRanks,shadowDyingProfile} from '../src/lib/rules/integration/shadowReviewedDerived';
import {initializeCombatants} from '../src/lib/combatEngine';
import {playerRecoveryDC} from '../src/lib/playerRules';
const source:RuleSource={id:'feats:fixture',name:'Fixture',kind:'feat',origin:'fixture'};
const revision='fixture-revision',fingerprint='a'.repeat(64);
const scope:RuntimeContext={context:{actorId:'hero',targetIds:[],source,actionId:'stat:derived',traits:{},options:[],facts:{'self:level':17}},selectors:[],knownOptions:[],completeTraits:[]};
const base:FreshDerivedSnapshot={ownerId:'hero',phase:'applyAEs',provenance:'fresh-native',values:{'dying:recovery-base':10,'dying:max':4,'rank:will':2}};
const row=(i:number,mode:DerivedMode,value:number|ContextualNumber,priority=experimentalDerivedPriority(mode),order=i):OwnedDerivedAlteration=>({
 occurrence:{source,revision,path:'system.rules.'+i},
 stamp:{revision,fingerprint,acquisition:{ownerId:'hero',documentId:source.id,instanceId:'fixture',kind:'intrinsic',activation:'active'}},
 ownership:'disjoint',binding:{sourcePath:'system.attributes.dying.recoveryDC',slot:'dying:recovery-base',phase:'applyAEs',mode,value,priority,order}});
const ordered=[row(0,'multiply',2),row(1,'subtract',3),row(2,'add',1),row(3,'downgrade',15),row(4,'upgrade',17),row(5,'override',12)];
const p=projectOwnedDerived(base,scope,[...ordered].reverse());
assert.deepEqual(p.issues,[]);assert.deepEqual(p.trace.map(t=>t.after),[20,17,18,15,17,12]);assert.equal(p.values['dying:recovery-base'],12);
assert.equal(base.values['dying:recovery-base'],10);
assert.deepEqual(projectOwnedDerived(base,scope,ordered),p);
assert.deepEqual(projectOwnedDerived(base,scope,[]).values,base.values);
assert.equal(projectOwnedDerived(base,scope,[row(0,'add',2),row(1,'subtract',1,20,0)]).issues[0].code,'ambiguous-derived-order');
assert.equal(projectOwnedDerived(base,scope,[ordered[0],ordered[0]]).issues[0].code,'invalid-derived-source');
assert.equal(projectOwnedDerived({...base,provenance:'baked'},scope,ordered).issues[0].code,'unknown-derived-base');
assert.equal(projectOwnedDerived({...base,provenance:'unknown'},scope,ordered).issues[0].code,'unknown-derived-base');
assert.equal(projectOwnedDerived(base,scope,[{...ordered[0],ownership:'replacement-reviewed'}]).issues[0].code,'unresolved-derived-ownership');
assert.equal(projectOwnedDerived(base,scope,[{...ordered[0],ownership:'replacement-reviewed'}],{allowReviewedReplacement:true}).values['dying:recovery-base'],20);
assert.deepEqual(projectOwnedDerived(base,scope,[{...ordered[0],ownership:'native-owned'}]).values,base.values);
assert.equal(projectOwnedDerived(base,scope,[{...ordered[0],ownership:'native-owned'}]).nativeOwnedOccurrenceIds.length,1);
assert.deepEqual(projectOwnedDerived(base,scope,[{...ordered[0],stamp:{...ordered[0].stamp,acquisition:{...ordered[0].stamp.acquisition,ownerId:'other'}}}]).values,base.values);
assert.deepEqual(projectOwnedDerived(base,scope,[{...ordered[0],stamp:{...ordered[0].stamp,acquisition:{...ordered[0].stamp.acquisition,activation:'inactive'}}}]).values,base.values);
assert.equal(projectOwnedDerived(base,scope,[{...ordered[0],stamp:{...ordered[0].stamp,acquisition:{...ordered[0].stamp.acquisition,activation:'unknown'}}}]).issues[0].code,'unknown-derived-activation');
assert.equal(projectOwnedDerived(base,scope,[{...ordered[0],binding:{...ordered[0].binding,sourcePath:'system.__proto__.recoveryDC'}}]).issues[0].code,'unsupported-derived-binding');
assert.equal(projectOwnedDerived(base,scope,[{...ordered[0],binding:{...ordered[0].binding,predicate:{not:{option:'unbound'}}}}]).issues[0].code,'unknown-derived-predicate');
const falseProjection=projectOwnedDerived(base,{...scope,knownOptions:['known-false']},[{...ordered[0],binding:{...ordered[0].binding,predicate:{option:'known-false'}}}]);
assert.deepEqual(falseProjection.issues,[]);assert.deepEqual(falseProjection.values,base.values);
assert.equal(projectOwnedDerived(base,scope,[...ordered,row(6,'override',0,60)]).issues[0].code,'invalid-derived-result');
assert.deepEqual(projectOwnedDerived(base,scope,[...ordered,row(6,'override',0,60)]).trace,[]);
const rankRow:OwnedDerivedAlteration={...row(8,'upgrade',3),binding:{...row(8,'upgrade',3).binding,sourcePath:'system.saves.will.rank',slot:'rank:will'}};
assert.equal(projectedRank(projectOwnedDerived(base,scope,[rankRow]),'rank:will'),6);
assert.equal(projectOwnedDerived(base,scope,[{...rankRow,binding:{...rankRow.binding,value:5}}]).issues[0].code,'invalid-derived-operand');
assert.equal(projectOwnedDerived(base,scope,[{...rankRow,binding:{...rankRow.binding,mode:'add'}}]).issues[0].code,'unsupported-derived-binding');
const categoryBase:FreshDerivedSnapshot={...base,values:{'rank:attack:martial':0,'rank:defense:medium':2,'hp:recovery-multiplier':1}};
const categoryRow:OwnedDerivedAlteration={...row(10,'upgrade',1),binding:{...row(10,'upgrade',1).binding,sourcePath:'system.proficiencies.attacks.martial.rank',slot:'rank:attack:martial'}};
const categoryResult=projectOwnedDerived(categoryBase,scope,[categoryRow]);
assert.equal(projectedProficiencyBonus(categoryResult,'rank:attack:martial',3),5);
assert.equal(projectedProficiencyBonus(categoryResult,'rank:defense:medium',3),5);
assert.equal(projectedProficiencyBonus(projectOwnedDerived(categoryBase,scope,[]),'rank:attack:martial',3),0);
const ternary:ContextualNumber={op:'ternary',test:{operator:'gte',args:[{fact:'self:level'},{constant:17}]},args:[{constant:3},{constant:2}]};
assert.deepEqual(resolveContextualNumber(ternary,scope),{ok:true,value:3});
assert.deepEqual(resolveContextualNumber(ternary,{...scope,context:{...scope.context,facts:{'self:level':16}}}),{ok:true,value:2});
assert.equal(resolveContextualNumber({...ternary,args:[{constant:3},{fact:'missing'}]},scope).ok,false);
assert.equal(resolveContextualNumber({...ternary,args:[{constant:3},{op:'divide',args:[{constant:1},{constant:0}]}]},scope).ok,false);
assert.equal(resolveContextualNumber({...ternary,test:{operator:'unknown',args:[{constant:1},{constant:2}]}},scope).ok,false);

// Real source slice from the independently pinned experiment. Local runs
// without the optional sparse checkout still exercise the core above.
const dir=process.env.PF2EDM_DERIVED_REFERENCE;
if(dir){
 type SourceRecord={id:string;name:string;file:string;system:{rules:Record<string,unknown>[]}};
 const load=(name:string)=>JSON.parse(readFileSync(resolve(dir,name),'utf8')) as {revision:string;records:SourceRecord[]};
 const builder=load('runtime-builder-derived-rules.json'),dying=load('runtime-dying-derived-rules.json');
 assert.equal(builder.revision,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');assert.equal(dying.revision,builder.revision);
 const canny=builder.records.find(r=>r.id==='feats:i4yRvVwvXbGZDsD1')!;
 const toughness=dying.records.find(r=>r.id==='feats:AmP0qu7c5dlBSath')!;
 const diehard=dying.records.find(r=>r.id==='feats:I0BhPWqYf1bbzEYg')!;
 const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
 const inventory=(r:SourceRecord)=>r.system.rules.map((raw,i)=>({id:r.id+'/rule:'+i,rawFingerprint:hash(raw)}));
 const sourceFor=(r:SourceRecord):RuleSource=>({id:r.id,name:r.name,kind:'feat',edition:'remaster',origin:'foundryvtt/pf2e@'+builder.revision+':'+r.file});
 const rootFor=(r:SourceRecord,rows:ReviewedDerivedRow[]):ReviewedDerivedRoot=>({source:sourceFor(r),revision:builder.revision,fingerprint:hash(r),reviewId:'pinned experimental parity fixture only',inventory:inventory(r),rows});
 const identity=(r:SourceRecord,i:number)=>({...inventory(r)[i],evidence:'reviewed fixture from pinned experimental catalog'});
 const alternatives=(canny.system.rules[0].choices as {value:string}[]).map(c=>c.value);
 assert.equal(canny.system.rules[0].key,'ChoiceSet');assert.equal(canny.system.rules[0].flag,'cannyAcumen');
 assert.equal(canny.system.rules[1].key,'ActiveEffectLike');assert.equal(canny.system.rules[1].value,'ternary(gte(@actor.level,17),3,2)');
 assert.equal(canny.system.rules[1].mode,'upgrade');assert.equal(canny.system.rules[1].path,'{item|flags.system.rulesSelections.cannyAcumen}');
 const cannyRoot=rootFor(canny,[{...identity(canny,0),disposition:'choice',flag:'cannyAcumen',alternatives},
  {...identity(canny,1),disposition:'disjoint',binding:{path:{choiceOccurrenceId:canny.id+'/rule:0',injectedPath:String(canny.system.rules[1].path)},phase:'applyAEs',mode:'upgrade',priority:40,order:1,value:ternary}}]);
 assert.equal(toughness.system.rules[0].key,'FlatModifier');assert.equal(toughness.system.rules[1].path,'system.attributes.dying.recoveryDC');
 assert.equal(toughness.system.rules[1].mode,'subtract');assert.equal(toughness.system.rules[1].value,1);
 assert.equal(diehard.system.rules[0].path,'system.attributes.dying.max');assert.equal(diehard.system.rules[0].mode,'upgrade');assert.equal(diehard.system.rules[0].value,5);
 const toughRoot=rootFor(toughness,[{...identity(toughness,0),disposition:'native-owned',nativeScope:'outside-derived-slots'},
  {...identity(toughness,1),disposition:'replacement-reviewed',binding:{path:{literal:String(toughness.system.rules[1].path)},phase:'applyAEs',mode:'subtract',priority:20,order:1,value:1}}]);
 const dieRoot=rootFor(diehard,[{...identity(diehard,0),disposition:'disjoint',binding:{path:{literal:String(diehard.system.rules[0].path)},phase:'applyAEs',mode:'upgrade',priority:40,order:0,value:5}}]);
 function approve(sheet:CharacterSheet,r:SourceRecord):{feat:ImportedFeat;approval:ReviewedFeatAcquisition}{
  const feat=sheet.feats.find(f=>f.name.toLowerCase()===r.name.toLowerCase());assert.ok(feat,r.name+' present in native completed draft');
  const approval:ReviewedFeatAcquisition={ownerId:sheet.id,documentId:r.id,revision:builder.revision,fingerprint:hash(r),acquisitionId:'reviewed:'+r.id,selectionKey:featSelectionKey(feat)};
  return {approval,feat:attachReviewedFeatSource(feat,approval.acquisitionId,approval)};
 }
 let rankCases=0;
 for(const level of [3,5,16,17,20])for(const className of ['Wizard','Fighter','Cleric'])for(const choice of alternatives){
  const statistic=choice==='system.perception.rank'?'perception':choice.split('.')[2];
  const draft={...createRecommendedDraft(className,level),selectedFeats:['Canny Acumen ('+statistic+')']};
  const original=buildCharacterSheetFromDraft(draft);
  const {feat,approval}=approve(original,canny);
  const decision:ReviewedChoiceDecision={...approval,occurrenceId:canny.id+'/rule:0',rawFingerprint:hash(canny.system.rules[0]),value:choice};
  const linked={...original,feats:original.feats.map(f=>f.id===feat.id?feat:f)};
  const selected=applyReviewedChoices(linked,[approval],[decision]);assert.ok(selected.ok);
  const sheet={...linked,feats:selected.feats};
  const evidence={acquisitions:[approval],choices:[decision],roots:[cannyRoot]};
  const snapshot=JSON.stringify(sheet);
  const projected=shadowFreshBuilderRanks(draft,sheet,evidence);
  assert.deepEqual(projected.issues,[],JSON.stringify(projected.issues));
  const native=freshBuilderRankBase(draft);
  const slot=(choice==='system.perception.rank'?'rank:perception':'rank:'+choice.split('.')[2]) as DerivedSlot;
  const before=slot==='rank:perception'?native.perception:native.saves[slot.slice(5) as keyof typeof native.saves];
  assert.equal(projected.values[slot],Math.max(before,level>=17?6:4));
  assert.equal(JSON.stringify(sheet),snapshot);
  assert.deepEqual(shadowFreshBuilderRanks(draft,JSON.parse(snapshot),evidence),projected);
  assert.equal(shadowFreshBuilderRanks(draft,{...sheet,source:'pathbuilder'},evidence).issues[0].code,'unknown-derived-base');
  assert.equal(shadowFreshBuilderRanks(draft,sheet,{...evidence,choices:[]}).issues[0].code,'unresolved-choice-selection');
  const stamp=collectStampedFeatSources(sheet,[approval]),choices=collectReviewedChoices(sheet,[approval],[decision]);
  assert.equal(bindReviewedDerivedRoots(sheet.id,stamp.sources,choices.choices,[{...cannyRoot,rows:cannyRoot.rows.slice(1)}]).issues[0].code,'incomplete-derived-root');
  assert.equal(bindReviewedDerivedRoots(sheet.id,stamp.sources,choices.choices,[{...cannyRoot,fingerprint:'b'.repeat(64)}]).issues[0].code,'incomplete-derived-root');
  assert.ok(bindReviewedDerivedRoots(sheet.id,[...stamp.sources,{...stamp.sources[0],acquisition:{...stamp.sources[0].acquisition,instanceId:'duplicate'}}],choices.choices,[cannyRoot]).issues.some(i=>i.code==='duplicate-derived-document'));
  const baseline=buildCharacterSheetFromDraft({...draft,selectedFeats:[]});
  const withoutCanny={...sheet,feats:sheet.feats.filter(f=>f.id!==feat.id),perception:baseline.perception,saves:baseline.saves};
  assert.equal(shadowFreshBuilderRanks({...draft,selectedFeats:[]},withoutCanny,evidence).values[slot],before);
  assert.equal(shadowFreshBuilderRanks(draft,{...sheet,perception:sheet.perception+1},evidence).issues[0].code,'unknown-derived-base');
  rankCases++;
 }
 let dyingCases=0;
 for(const names of [[],['Toughness'],['Diehard'],['Toughness','Diehard']]){
  const draft={...createRecommendedDraft('Fighter',3),selectedFeats:names};
  const sheet=buildCharacterSheetFromDraft(draft);
  const selected=[toughness,diehard].filter(r=>names.includes(r.name)).map(r=>approve(sheet,r));
  const linked={...sheet,feats:sheet.feats.map(f=>selected.find(s=>s.feat.id===f.id)?.feat??f)};
  const actor=initializeCombatants([linked],{id:'derived-fixture',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData,[]).find(c=>c.side==='pc')!;
  const evidence={acquisitions:selected.map(s=>s.approval),choices:[],roots:[toughRoot,dieRoot]};
  for(let d=0;d<=5;d++)for(let doomed=0;doomed<=5;doomed++){
   const result=shadowDyingProfile(actor,d,doomed,evidence);assert.deepEqual(result.projection.issues,[]);
   const max=names.includes('Diehard')?5:4;
   assert.deepEqual(result.profile,{recoveryDC:playerRecoveryDC(d,names.includes('Toughness')),dyingMax:max,deathAt:Math.max(1,max-doomed)});
   assert.equal(result.projection.nativeOwnedOccurrenceIds.length,Number(names.includes('Toughness')));
   dyingCases++;
  }
 }
 console.log('Pinned published source shadow: '+rankCases+' fresh-builder Canny rank cases, '+dyingCases+' dying/recovery cases passed (not live activation).');
}
console.log('Typed derived projection: ordered mutations, rank encodings, fresh base, ownership, invalidation, contextual ternary and fail-closed boundaries passed.');
