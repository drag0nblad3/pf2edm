import {advanceCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildNativeHandoff} from '../scripts/foundry-native-handoff.mjs';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {initializeCombatants,initializeEncounterWithExploration} from '../src/lib/combatEngine';
import {preserveCampaignCharacterState} from '../src/lib/characterSync';
import {instantiateCreature,searchCreatures} from '../src/lib/bestiary';
import {expectedMonsterSaveRoots} from '../src/lib/rules/imports/monsterSaveModifiers';
import {expectedWornSaveAcquisitions} from '../src/lib/rules/imports/wornItemModifiers';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,encounterCheckpointIdentity} from '../src/lib/rules/integration/encounterCheckpoint';
import {applyReviewedFeatAcquisitions,collectStampedFeatSources,featSelectionKey} from '../src/lib/rules/integration/persistedFeatSources';
import {projectReviewedRoll,shadowReviewedStatistic} from '../src/lib/rules/core/reviewedRollProjection';
import {reconcileOwnedStatistic} from '../src/lib/rules/core/runtimeOwnership';
import {resolveInitiativeModifier} from '../src/lib/rules/imports/runtimeModifiers';
import {planReviewedInitiativeReplacement} from '../src/lib/rules/integration/reviewedInitiativeReplacement';
import catalog from '../src/data/compendium/runtime-feat-rules.json';

// M3 actual builder -> encounter -> checkpoint pilot. Independent test-only
// approval of the specific general feat selection is NOT production authority.
// Native builder currently audits class slots only. The native initiative
// provider remains exclusive until actual general-slot acquisition is bound.
const reportPath=process.argv[2];assert.ok(reportPath);
const report=JSON.parse(readFileSync(reportPath,'utf8'));
const id='feats:2kwXTUjYYhoAGySr',name='Incredible Initiative';
const source=catalog.records.find(x=>x.id===id),doc=report.documents.find(x=>x.id===id);
const rows=report.occurrences.filter(x=>x.sourceId===id);
assert.ok(source&&doc);assert.equal(source.name,name);
assert.equal(source.publication.license,'ORC');assert.equal(source.publication.remaster,true);
assert.equal(doc.revision,catalog.revision);assert.equal(doc.file,source.file);
assert.equal(rows.length,1);assert.deepEqual(doc.occurrenceIds,[id+'/rule:0']);assert.equal(doc.dependencyIds.length,0);
assert.deepEqual(rows[0].raw,{key:'FlatModifier',selector:'initiative',type:'circumstance',value:2});
assert.deepEqual(rows[0].raw,source.system.rules[0]);
const entry=lookupCompendiumFeat(name);assert.ok(entry);assert.equal(entry.n,name);assert.equal(entry.l,1);
const handoff=buildNativeHandoff(doc,rows[0],catalog.revision,{sourceFingerprint:doc.sourceFingerprint,rawFingerprint:rows[0].rawFingerprint,options:new Map(),selectors:new Map([['initiative',['initiative']]]),rollSelector:'initiative'});
assert.equal(handoff.status,'native-shape-review');
const draft=createRecommendedDraft('Fighter',3);
const bare=buildCharacterSheetFromDraft({...draft,selectedFeats:[]});
const selected=buildCharacterSheetFromDraft({...draft,selectedFeats:[name]});
const feat=selected.feats.find(f=>f.name===name);
assert.ok(feat);assert.equal(feat.category,'General');assert.equal(feat.actions,'passive');assert.equal(selected.level,3);
assert.equal(bare.feats.some(f=>f.name===name),false);
// A controlled general-slot selection at level 3, not a claim that the
// recommended draft meets all legal choices or that the builder enforces
// the general feat budget. No synthetic feat record is inserted.
const approved={documentId:id,revision:doc.revision,fingerprint:doc.sourceFingerprint,ownerId:selected.id,acquisitionId:'pilot:general-3',selectionKey:featSelectionKey(feat)};
const applied=applyReviewedFeatAcquisitions(selected,[approved]);assert.equal(applied.ok,true);
const sheet=applied.sheet;
const {sourceLink,...unchanged}=sheet.feats.find(f=>f.name===name);
assert.deepEqual(unchanged,feat);assert.equal(sourceLink.documentId,id);
assert.deepEqual({...sheet,feats:selected.feats},selected);
const occurrence={id:rows[0].id,rawFingerprint:rows[0].rawFingerprint};
const root={source:handoff.occurrence.source,revision:doc.revision,fingerprint:doc.sourceFingerprint,reviewId:'pilot:fixture-native-owned',inventory:[occurrence],rows:[{...occurrence,disposition:'native-owned',evidence:'Existing audited initiative provider remains exclusive',handoffs:[]}]};
const alternate={...root,reviewId:'pilot:fixture-alternate-only',rows:[{...occurrence,disposition:'disjoint',evidence:'Separate shadow replaces only the exact initiative occurrence',handoffs:[handoff]}]};
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name==='Wolf');assert.ok(wolf);
const placement=instantiateCreature({compendiumId:wolf.id,id:'initiative-wolf',spawnX:7,spawnY:7});
const encounter={id:'initiative-pilot',title:'Initiative pilot',subtitle:'Regression',description:'Regression only',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[placement],flagEffects:[{flag:'initiative-pilot-bonus',effectType:'pc_bonus_initiative'}]};
let cases=0;
const rng=Math.random;
try{
 Math.random=()=>0.45; // deterministic native d20 = 10
 for(const activity of ['Scout','Avoid Notice'])for(const flags of [[],['initiative-pilot-bonus']]){
  const party=[{...sheet,explorationActivity:activity}];
  const init=initializeEncounterWithExploration(party,encounter,flags);
  const actors=init.combatants;
  const hero=actors.find(a=>a.sourceCharacterId===sheet.id);assert.ok(hero);
  const statistic=activity==='Avoid Notice'?'stealth':'perception';
  const base=statistic==='stealth'?party[0].skills.stealth.modifier:party[0].perception;
  const circumstance=flags.length?2:activity==='Scout'?1:0;
  assert.equal(hero.initiative,10+base+2,'native initiative and typed circumstance stacking');
  const without=initializeCombatants([{...bare,explorationActivity:activity}],encounter,flags).find(a=>a.side==='pc');
  assert.equal(without.initiative,10+base+circumstance,'removed feat no longer contributes');
  const identity=encounterCheckpointIdentity('initiative-pilot',encounter.id,'none',party,flags);
  const checkpoint={version:1,identity,snapshot:initialCombatantSnapshot(actors),ownerId:hero.id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
  const restored=decodeEncounterCheckpoint(JSON.stringify(checkpoint),identity,expectedMonsterSaveRoots(encounter.enemies,flags),expectedWornSaveAcquisitions(party)).snapshot.state.find(a=>a.id===hero.id);
  assert.equal(restored.initiative,hero.initiative);
  const stamped=collectStampedFeatSources(restored,[approved]);assert.deepEqual(stamped.issues,[]);assert.equal(stamped.sources.length,1);
  assert.equal(stamped.sources[0].acquisition.ownerId,hero.id);
  const context={context:{actorId:hero.id,targetIds:[],source:handoff.occurrence.source,actionId:'initiative',traits:{},options:[],facts:{},roll:{id:'initiative-pilot:'+statistic,kind:'other',selector:'initiative',subjectId:hero.id}},selectors:['initiative'],knownOptions:[],completeTraits:[]};
  const existing=[{source:'encounter:initiative',type:'circumstance',value:circumstance}];
  const observation=init.initiativeObservations.find(x=>x.combatantId===hero.id);
  assert.ok(observation);assert.equal(init.initiativeObservations.length,1);
  assert.equal(observation.characterId,sheet.id);assert.equal(observation.statistic,statistic);
  assert.equal(observation.die,10);assert.equal(observation.total,hero.initiative);
  const native=observation.result;
  assert.equal(native.base,base);assert.deepEqual(native.issues,[]);assert.equal(native.total,hero.initiative-observation.die);
  const nativeRows=native.modifiers.filter(m=>m.source.id===id);assert.equal(nativeRows.length,1);
  const replacedTrace=native.trace.filter(t=>t.modifier.source===nativeRows[0].id);
  assert.equal(replacedTrace.length,1);assert.equal(replacedTrace[0].modifier.value,2);
  const remainingNative=native.trace.filter(t=>t.modifier.source!==nativeRows[0].id).map(t=>t.modifier);
  assert.deepEqual(remainingNative,existing);
  // Check restored actor still resolves identically, but use the actual
  // original native observation for parity and exclusive shadow replacement.
  assert.equal(resolveInitiativeModifier(restored,base,existing,statistic).total,native.total);
  const retained=projectReviewedRoll(context,stamped.sources,[root],[],[]);
  assert.deepEqual(retained.projection.issues,[]);assert.equal(retained.projection.candidates.length,0);
  const compared=shadowReviewedStatistic({kind:'unmodified',total:base},native.trace.map(t=>t.modifier),native.total,retained);
  assert.equal(compared.matchesNative,true);assert.equal(compared.shadow.ok,true);assert.equal(compared.shadow.total,native.total);
  const projected=projectReviewedRoll(context,stamped.sources,[alternate],[],[]);
  assert.deepEqual(projected.projection.issues,[]);
  const substitute=reconcileOwnedStatistic({kind:'unmodified',total:base},remainingNative,projected.projection);
  assert.equal(substitute.ok,true);assert.equal(substitute.total,native.total);
  // Exercise reusable exclusive replacement planner on the actual trusted
  // initializer observation. It never commits the alternate result.
  const plan=planReviewedInitiativeReplacement(party[0],observation,[approved],alternate);
  assert.equal(plan.ok,true);assert.equal(plan.total,hero.initiative);
  assert.equal(plan.nativeOccurrence,nativeRows[0].id);
  assert.deepEqual(plan.retained,remainingNative);
  assert.equal(plan.candidate.value,2);
  assert.equal(plan.trace.filter(t=>t.modifier.source===plan.nativeOccurrence).length,0);
  assert.equal(plan.trace.filter(t=>t.modifier.source===plan.compiledOccurrence).length,1);
  // Exercise explicit trusted-call activation of the same reusable port
  // inside the native encounter initializer. No production caller supplies
  // this authority yet. Final initiative and sorting use this selection.
  assert.equal(init.initiativeSettlements[0].selection.provider,'native');
  const authority={characterId:sheet.id,approvals:[approved],root:alternate};
  const activated=initializeEncounterWithExploration(party,encounter,flags,'none',[authority]);
  const settlement=activated.initiativeSettlements.find(x=>x.characterId===sheet.id).selection;
  assert.equal(settlement.provider,'reviewed-compiled');
  assert.equal(settlement.total,hero.initiative);
  assert.equal(activated.combatants.find(a=>a.id===hero.id).initiative,settlement.total);
  assert.equal(settlement.replacedOccurrence,plan.nativeOccurrence);
  assert.equal(settlement.compiledOccurrence,plan.compiledOccurrence);
  assert.equal(settlement.trace.filter(t=>t.modifier.source===plan.nativeOccurrence).length,0);
  assert.equal(settlement.trace.filter(t=>t.modifier.source===plan.compiledOccurrence).length,1);
  assert.deepEqual(activated.combatants.map(a=>[a.id,a.initiative]),init.combatants.map(a=>[a.id,a.initiative]));
  // The real checkpoint contains the settled combatants, not trusted review
  // inputs. Reload must preserve initiative without reroll or reapplication.
  const loaded=decodeEncounterCheckpoint(JSON.stringify({...checkpoint,snapshot:initialCombatantSnapshot(activated.combatants)}),identity,expectedMonsterSaveRoots(encounter.enemies,flags),expectedWornSaveAcquisitions(party)).snapshot.state;
  assert.equal(loaded.find(a=>a.id===hero.id).initiative,settlement.total);
  const fallback=(authorities,reason)=>{const x=initializeEncounterWithExploration(party,encounter,flags,'none',authorities);
    const s=x.initiativeSettlements[0].selection;assert.equal(s.provider,'native');assert.equal(s.rejected,reason);
    assert.equal(s.total,hero.initiative);assert.deepEqual(s.trace,native.trace);};
  fallback([authority,authority],'ambiguous-initiative-authority');
  fallback([{...authority,approvals:[]}],'invalid-acquisition');
  fallback([{...authority,characterId:'foreign'}],undefined);
  fallback([{...authority,root:{...alternate,rows:[{...alternate.rows[0],handoffs:[{...handoff,modifier:{...handoff.modifier,value:1}}]}]}}],'native-candidate-parity');

  const reject=(o=observation,r=alternate,approvals=[approved],owner=party[0])=>assert.equal(planReviewedInitiativeReplacement(owner,o,approvals,r).ok,false);
  reject({...observation,characterId:'foreign'});
  reject({...observation,total:observation.total+1});
  reject({...observation,result:{...native,trace:native.trace.filter(t=>t.modifier.source!==nativeRows[0].id)}});
  reject({...observation,result:{...native,trace:[...native.trace,native.trace[0]]}});
  reject(observation,{...alternate,inventory:[]});
  reject(observation,root);
  reject(observation,alternate,[]);
  reject(observation,alternate,[{...approved,fingerprint:'0'.repeat(64)}]);
  reject(observation,alternate,[approved],{...party[0],feats:party[0].feats.filter(f=>f.name!==name)});
  // Even when an equal/larger circumstance bonus conceals the wrong
  // handoff in total parity, candidate-level parity must reject it.
  reject(observation,{...alternate,rows:[{...alternate.rows[0],handoffs:[{...handoff,modifier:{...handoff.modifier,value:1}}]}]});
  assert.ok(projectReviewedRoll(context,stamped.sources,[{...root,rows:[]}],[],[]).projection.issues.length);
  assert.ok(collectStampedFeatSources({...restored,sourceCharacterId:'unrelated'},[approved]).issues.length);
  cases++;
 }
 // Scout Dedication benefits the party, including the scout, and uses
 // the existing circumstance stacking and Avoid Notice initiative path.
 const scoutFeat={id:'scout-regression',name:'Scout Dedication',category:'Archetype',level:2,publishedFeatSourceId:'feats:qMa2fIP2nqrFzHrq'};
 const scoutBase={...bare,explorationActivity:'Avoid Notice'};
 const ally={...bare,id:'scout-test-ally',name:'Ally',explorationActivity:'Search'};
 const initiativeFor=(feats,activity='Avoid Notice',flags=[])=>{
   const init=initializeEncounterWithExploration([{...scoutBase,feats,explorationActivity:activity},ally],{...encounter,pcSpawns:[{x:1,y:1},{x:2,y:1}]},flags);
   return [scoutBase.id,ally.id].map(id=>init.combatants.find(a=>a.sourceCharacterId===id).initiative);
 };
 const without=initiativeFor([]);
 const withDedication=initiativeFor([scoutFeat]);
 assert.deepEqual(withDedication,without.map(n=>n+2));
 assert.deepEqual(initiativeFor([scoutFeat],'Avoid Notice',['initiative-pilot-bonus']),withDedication);
 assert.deepEqual(initiativeFor([{...scoutFeat,publishedFeatSourceId:'feats:forged'}]),without);
 assert.deepEqual(initiativeFor([scoutFeat,scoutFeat]),without);
 const ordinary=initiativeFor([],'Scout');
 assert.deepEqual(initiativeFor([scoutFeat],'Scout'),ordinary.map(n=>n+1));
 // Gladiator: confirmed spectators are the only context that grants
 // the level-scaled pool and the optional Performance initiative roll.
 const gladiatorFeat={id:'gladiator-test',name:'Gladiator Dedication',category:'Archetype',level:2,publishedFeatSourceId:'feats:Dm0YMEvSY0qg0jA0'};
 const gladiator={...bare,feats:[gladiatorFeat],explorationActivity:'Gladiator Performance Initiative',tempHp:0,skills:{...bare.skills,performance:{...bare.skills.performance,modifier:12}}};
 const enter=(pc,hasSpectators)=>initializeEncounterWithExploration([pc],{...encounter,hasSpectators},[]).combatants.find(a=>a.sourceCharacterId===pc.id);
 const watched=enter(gladiator,true);
 assert.equal(watched.initiativeStatistic,'performance');
 assert.equal(watched.initiative,22);
 assert.equal(watched.tempHp,gladiator.level);
 assert.equal(watched.temporaryHpTurnDuration.remaining,10);
 assert.equal(enter(gladiator,false).initiativeStatistic,'perception');
 assert.equal(enter(gladiator,false).tempHp,0);
 assert.equal(enter({...gladiator,feats:[]},true).initiativeStatistic,'perception');
 assert.equal(enter({...gladiator,feats:[gladiatorFeat,gladiatorFeat]},true).tempHp,0);
 assert.equal(enter({...gladiator,explorationActivity:'Search'},true).initiativeStatistic,'perception');
 assert.equal(enter({...gladiator,explorationActivity:'Search'},true).tempHp,gladiator.level);
 assert.equal(enter({...gladiator,tempHp:9},true).tempHp,9);
 let expiring=watched;
 for(let turn=0;turn<9;turn++)expiring=advanceCombatTemporaryHp(expiring,new Set([watched.id]),'end');
 assert.equal(expiring.tempHp,gladiator.level);
 assert.equal(advanceCombatTemporaryHp(expiring,new Set([watched.id]),'end').tempHp,0);
}finally{Math.random=rng;}
const rebuilt=preserveCampaignCharacterState(sheet,{...selected,id:sheet.id});
assert.equal(collectStampedFeatSources(rebuilt,[approved]).sources.length,1);
const removed=preserveCampaignCharacterState(sheet,{...bare,id:sheet.id});
assert.equal(collectStampedFeatSources(removed,[approved]).sources.length,0);
assert.ok(collectStampedFeatSources(sheet,[{...approved,fingerprint:'0'.repeat(64)}]).issues.length);
assert.equal(doc.stages.verified,false);
console.log('Actual builder, native encounter initiative and authoritative checkpoint: '+cases+' cases; acquisition hint retention/removal and shadow parity. Explicit fixture-authorized settlement and rejected-authority native fallback; no production caller or general-slot legality certification.');
