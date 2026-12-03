// Independent exact-archive acquisition-to-encounter candidate evidence.
// No production authorization or legal-build certification.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildNativeHandoff} from '../scripts/foundry-native-handoff.mjs';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {createRecommendedDraft,buildCharacterSheetFromDraft,BUILDER_CLASSES} from '../src/lib/pf2eBuilderData';
import {buildReviewedGeneralCharacter} from '../src/lib/rules/integration/reviewedGeneralAcquisition';
import {collectStampedFeatSources} from '../src/lib/rules/integration/persistedFeatSources';
import {generalFeatSlots} from '../src/lib/generalFeatSlots';
import {initializeEncounterWithExploration} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,shieldRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {isShieldBroken} from '../src/lib/combatEngine';
import {encounterCheckpointIdentity} from '../src/lib/rules/integration/encounterCheckpoint';
import {saveFixtureCheckpoint,loadFixtureCheckpoint} from './integration-checkpoint-authority';
import {readFileSync} from 'node:fs';
const archive=loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)));
const ids=['feats:2kwXTUjYYhoAGySr','feats:jM72TjJ965jocBV8'];
const names=['Incredible Initiative','Shield Block'];
const featsPack=archive.manifest.packs.find(p=>p.pack==='feats');assert.ok(featsPack);
const records=featsPack.source.files.flatMap(f=>readFileSync(new URL('../data/pf2e-source/'+f.file,import.meta.url),'utf8').trim().split('\n').map(JSON.parse));
const reviews=ids.map((id,i)=>{
 const row=records.find(r=>r.id===id);assert.ok(row);
 assert.equal(row.name,names[i]);assert.equal(row.publication.remaster,true);assert.equal(row.license,'ORC');
 assert.equal(row.system.level.value,1);assert.ok(row.system.traits.value.includes('general'));
 assert.equal(row.system.prerequisites.value.length,0);
 const archiveFingerprint=archive.documentFingerprints.get(id);assert.match(archiveFingerprint,/^[a-f0-9]{64}$/);
 // Standalone feats have no spell/effect companion fingerprints. Independently
 // calculate the composite stamp using sorted object keys, not the compiler's output.
 const canonical=x=>Array.isArray(x)?x.map(canonical):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
 const fingerprint=createHash('sha256').update(JSON.stringify(canonical([archive.docs.get(id),archiveFingerprint,null,null]))).digest('hex');
 return {documentId:id,revision:archive.manifest.revision,fingerprint};
});
let slotCases=0,accepted=0,rejected=0,checkpointCases=0;
for(const cls of BUILDER_CLASSES)for(const level of [1,2,3,4,5])for(const heritage of ['Versatile Human','Skilled Human']){
 const draft={...createRecommendedDraft(cls.name,level),ancestryName:'Human',heritageName:heritage,selectedFeats:[],freeArchetypeFeats:[],reviewedGeneralChoices:[]};
 const expected=[...(heritage==='Versatile Human'?['Versatile Human']:[]),...(level>=3?['General Feat 3']:[])];
 assert.deepEqual(generalFeatSlots(draft).map(x=>x.label),expected);slotCases++;
 for(const slot of ['Versatile Human','General Feat 3']){
  const pick={...draft,reviewedGeneralChoices:[{slotLabel:slot,documentId:ids[0]}]};
  const result=buildReviewedGeneralCharacter(pick,[reviews[0]]);
  assert.equal(result.ok,expected.includes(slot),cls.name+' '+level+' '+heritage+' '+slot);
  if(!result.ok){rejected++;continue;}
  accepted++;
  const feat=result.sheet.feats.find(f=>f.name===names[0]);assert.ok(feat);
  assert.equal(feat.slot,slot);assert.equal(feat.level,slot==='Versatile Human'?1:3);
  assert.equal(feat.sourceLink.fingerprint,reviews[0].fingerprint);
  assert.equal(collectStampedFeatSources(result.sheet,[]).sources.length,0);
  assert.equal(collectStampedFeatSources(result.sheet,result.approvals).sources.length,1);
 }
}
// Two distinct general acquisitions in actual slots; class-granted Shield
// Block must not duplicate the native Fighter grant.
const draft={...createRecommendedDraft('Wizard',3),ancestryName:'Human',heritageName:'Versatile Human',selectedFeats:[],freeArchetypeFeats:[],reviewedGeneralChoices:[{slotLabel:'Versatile Human',documentId:ids[0]},{slotLabel:'General Feat 3',documentId:ids[1]}]};
const valid=buildReviewedGeneralCharacter(draft,reviews);assert.ok(valid.ok);
assert.equal(valid.approvals.length,2);
const plain=buildCharacterSheetFromDraft(draft);assert.equal(collectStampedFeatSources(plain,reviews).sources.length,0);
for(const bad of [
 {...draft,className:'Fighter'},
 {...draft,reviewedGeneralChoices:[draft.reviewedGeneralChoices[0],{slotLabel:'Versatile Human',documentId:ids[1]}]},
 {...draft,reviewedGeneralChoices:[draft.reviewedGeneralChoices[0],{slotLabel:'General Feat 3',documentId:ids[0]}]},
 {...draft,reviewedGeneralChoices:[{slotLabel:'General Feat 3',documentId:'feats:unknown'}]},
 {...draft,level:2}
]){
 assert.equal(buildReviewedGeneralCharacter(bad,reviews).ok,false);rejected++;
}
for(const bad of [[],[reviews[0]],[...reviews,reviews[0]],[{...reviews[0],revision:'stale'},reviews[1]]]){
 assert.equal(buildReviewedGeneralCharacter(draft,bad).ok,false);rejected++;
}
const sheet=valid.sheet;
const encounter={id:'d-general-feat',title:'General acquisition',subtitle:'Fixture',description:'Independent candidate test',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]};
const memory=new Map();
const storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
const init=initializeEncounterWithExploration([sheet],encounter,[]);
const hero=init.combatants.find(a=>a.side==='pc');assert.ok(hero);
assert.equal(init.initiativeSettlements[0].selection.provider,'native','No implicit compiled authorization');
const stamp=collectStampedFeatSources(hero,valid.approvals);assert.equal(stamp.sources.length,2);assert.deepEqual(stamp.issues,[]);
const identity=encounterCheckpointIdentity('d-general',encounter.id,'none',[sheet],[]);
const checkpoint={version:1,identity,snapshot:initialCombatantSnapshot(init.combatants),ownerId:hero.id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
saveFixtureCheckpoint(storage,'d-general',checkpoint,[sheet],encounter,[]);
const loaded=loadFixtureCheckpoint(storage,'d-general',identity,[sheet],encounter,[]);assert.equal(loaded.status,'loaded');
const actor=loaded.value.snapshot.state.find(a=>a.id===hero.id);assert.ok(actor);
assert.equal(collectStampedFeatSources(actor,valid.approvals).sources.length,2);checkpointCases++;
assert.equal(collectStampedFeatSources(actor,[]).sources.length,0);checkpointCases++;
const first=actor.feats.find(f=>f.sourceLink);assert.ok(first);
for(const forged of [
 {...actor,sourceCharacterId:'foreign'},
 {...actor,feats:[...actor.feats,first]},
 {...actor,feats:actor.feats.map(f=>f===first?{...f,slot:'tampered'}:f)},
 {...actor,feats:actor.feats.map(f=>f===first?{...f,sourceLink:{...f.sourceLink,fingerprint:'0'.repeat(64)}}:f)}
]){
 assert.equal(collectStampedFeatSources(forged,valid.approvals).sources.length,0);checkpointCases++;
}
console.log(JSON.stringify({scope:'independent archive-stamped general acquisition candidate only; no compiled execution approval',slotCases,accepted,rejected,checkpointCases,revision:archive.manifest.revision}));

// Real acquisition port -> actual exclusive initializer settlement.
// Derive independent source fingerprints above; compiler rows are checked
// against literal reviewed source before constructing a test-only authority.
const report=JSON.parse(readFileSync(process.argv[2],'utf8'));
const doc=report.documents.find(d=>d.id===ids[0]);assert.ok(doc);
assert.equal(doc.revision,reviews[0].revision);assert.equal(doc.archiveFingerprint,archive.documentFingerprints.get(ids[0]));assert.equal(doc.sourceFingerprint,reviews[0].fingerprint);
const rows=report.occurrences.filter(o=>o.sourceId===ids[0]);assert.equal(rows.length,1);
assert.deepEqual(doc.occurrenceIds,[ids[0]+'/rule:0']);assert.equal(doc.dependencyIds.length,0);
const row=rows[0],archived=records.find(r=>r.id===ids[0]);
assert.deepEqual(row.raw,archived.system.rules[0]);
assert.deepEqual(row.raw,{key:'FlatModifier',selector:'initiative',type:'circumstance',value:2});
const handoff=buildNativeHandoff(doc,row,archive.manifest.revision,{sourceFingerprint:reviews[0].fingerprint,rawFingerprint:row.rawFingerprint,options:new Map(),selectors:new Map([['initiative',['initiative']]]),rollSelector:'initiative'});
assert.equal(handoff.status,'native-shape-review');
const occurrence={id:row.id,rawFingerprint:row.rawFingerprint};
const root={source:handoff.occurrence.source,revision:doc.revision,fingerprint:doc.sourceFingerprint,reviewId:'d:general-acquisition-exclusive-pilot',inventory:[occurrence],rows:[{...occurrence,disposition:'disjoint',evidence:'Independent exact archived initiative occurrence and real general slot approval',handoffs:[handoff]}]};
const other=buildReviewedGeneralCharacter(draft,reviews);assert.ok(other.ok);
const e={...encounter,pcSpawns:[{x:1,y:1},{x:2,y:1}],flagEffects:[{flag:'d-initiative',effectType:'pc_bonus_initiative'}]};
let settlementCases=0,negativeAuthorityCases=0;
const random=Math.random;
try{
 Math.random=()=>0.45;
 for(const activity of ['Scout','Avoid Notice'])for(const flags of [[],['d-initiative']]){
  const party=[{...sheet,explorationActivity:activity},{...other.sheet,explorationActivity:activity}];
  const authority={characterId:sheet.id,approvals:valid.approvals,root};
  const native=initializeEncounterWithExploration(party,e,flags,'none');
  const activated=initializeEncounterWithExploration(party,e,flags,'none',[authority]);
  const selected=activated.initiativeSettlements.find(x=>x.characterId===sheet.id).selection;
  const untouched=activated.initiativeSettlements.find(x=>x.characterId===other.sheet.id).selection;
  assert.equal(selected.provider,'reviewed-compiled');assert.equal(untouched.provider,'native');
  const base=activity==='Avoid Notice'?party[0].skills.stealth.modifier:party[0].perception;
  assert.equal(selected.total,10+base+2);
  assert.equal(selected.trace.filter(t=>t.modifier.source===selected.replacedOccurrence).length,0);
  assert.equal(selected.trace.filter(t=>t.modifier.source===selected.compiledOccurrence).length,1);
  assert.deepEqual(activated.combatants.map(a=>[a.id,a.initiative]),native.combatants.map(a=>[a.id,a.initiative]));
  settlementCases++;
  // Same owned source on two characters does not imply shared approval.
  // A masked one-point replacement must still be rejected when total parity
  // happens to survive because the encounter grants +2 circumstance.
  for(const auth of [
   {...authority,approvals:other.approvals},
   {...authority,approvals:[]},
   {...authority,root:{...root,fingerprint:'0'.repeat(64)}},
   {...authority,root:{...root,rows:[{...root.rows[0],handoffs:[{...handoff,modifier:{...handoff.modifier,value:1}}]}]}}
  ]){
   const fallback=initializeEncounterWithExploration(party,e,flags,'none',[auth]);
   const s=fallback.initiativeSettlements.find(x=>x.characterId===sheet.id).selection;
   assert.equal(s.provider,'native');assert.ok(s.rejected);
   assert.deepEqual(fallback.combatants.map(a=>[a.id,a.initiative]),native.combatants.map(a=>[a.id,a.initiative]));
   negativeAuthorityCases++;
  }
  const duplicate=initializeEncounterWithExploration(party,e,flags,'none',[authority,authority]);
  assert.equal(duplicate.initiativeSettlements.find(x=>x.characterId===sheet.id).selection.rejected,'ambiguous-initiative-authority');negativeAuthorityCases++;
 }
}finally{Math.random=random;}
console.log(JSON.stringify({scope:'candidate native acquisition to explicit exclusive initiative settlement, no production caller',settlementCases,negativeAuthorityCases}));

// Shield Block ownership and equipment boundary, not reaction execution.
// A stamped acquisition is distinct from the native equipment-dependent flag.
let shieldCases=0;
for(const shieldId of ['none','steel_shield','wooden_shield']){
 const shieldDraft={...draft,shieldId,reviewedGeneralChoices:[{slotLabel:'General Feat 3',documentId:ids[1]}]};
 const acquired=buildReviewedGeneralCharacter(shieldDraft,[reviews[1]]);assert.ok(acquired.ok);
 const bare=buildCharacterSheetFromDraft({...shieldDraft,reviewedGeneralChoices:[]});
 assert.equal(acquired.sheet.hasShieldBlock,shieldId!=='none');
 assert.equal(bare.hasShieldBlock,false);
 for(const [s,owned] of [[acquired.sheet,true],[bare,false]]){
  const actor=initializeEncounterWithExploration([s],encounter,[]).combatants.find(a=>a.side==='pc');assert.ok(actor);
  assert.equal(actor.hasShieldBlock,owned&&shieldId!=='none');
  assert.equal(collectStampedFeatSources(actor,acquired.approvals).sources.length,owned?1:0);
  shieldCases++;
 }
 const restored=JSON.parse(JSON.stringify(acquired.sheet));
 assert.equal(collectStampedFeatSources(restored,acquired.approvals).sources.length,1);
 assert.equal(collectStampedFeatSources(restored,[]).sources.length,0);
 shieldCases++;
}
console.log(JSON.stringify({scope:'Shield Block exact acquisition and equipment-dependent native encounter flag only; no damage reaction execution',shieldCases}));

// Exact acquired feat -> actual Raise Shield action -> native Strike damage
// reaction. Controlled attack statistics/HP isolate the damage oracle.
let damageCases=0,negativeDamageCases=0;
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name==='Wolf');assert.ok(wolf);
for(const shieldId of ['steel_shield','wooden_shield']){
 const selected=buildReviewedGeneralCharacter({...draft,primaryWeaponId:'dagger',secondaryWeaponId:'none',shieldId,reviewedGeneralChoices:[{slotLabel:'General Feat 3',documentId:ids[1]}]},[reviews[1]]);
 assert.ok(selected.ok);
 const party=[selected.sheet];
 const fight={...encounter,id:'d-shield-damage-'+shieldId,enemies:[instantiateCreature({compendiumId:wolf.id,id:'d-shield-wolf',spawnX:2,spawnY:1})]};
 const initialized=initializeEncounterWithExploration(party,fight,[]).combatants;
 const pc=initialized.find(a=>a.side==='pc'),enemy=initialized.find(a=>a.side==='enemy');assert.ok(pc&&enemy&&pc.shield);
 assert.equal(collectStampedFeatSources(pc,selected.approvals).sources.length,1);
 const defender={...pc,currentHp:100,maxHp:100,tempHp:0,shieldHeld:true,reactionAvailable:true,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const weapon={...enemy.weapons[0],attackBonus:100,damageDice:1,damageDie:4,damageBonus:12,damageType:'slashing',traits:[],propertyRunes:[],isRanged:false,reachFt:5,reload:0,attackEffects:[],additionalDamage:[]};
 const attacker={...enemy,weapons:[weapon],x:2,y:1,actionsRemaining:3,attacksThisTurn:0,hasCritSpecialization:false};
 const tileMap=new Map();
 const geom={encounter:fight,tileMap,strike:{encounter:fight,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:defender.id,defensiveWindows:true}};
 const start=initialCombatantSnapshot([defender,attacker]);
 const raised=dispatchCombatAction(start,shieldRequest('raise-'+shieldId,defender.id),0,geom,new SeededRandom(42)).snapshot;
 const ready=raised.state.find(a=>a.id===defender.id);assert.ok(ready);
 assert.ok(ready.conditions.some(c=>c.name==='Shield Raised'));
 assert.equal(ready.actionsRemaining,defender.actionsRemaining-1);
 const strikeGeom={...geom,strike:{...geom.strike,turnOwnerId:attacker.id}};
 const req=strikeRequest('strike-'+shieldId,attacker.id,defender.id,weapon.id);
 const pending=dispatchCombatAction(raised,req,raised.revision,strikeGeom,new SeededRandom(42)).snapshot;
 assert.ok(pending.pending,'Expected physical damage reaction');
 const choice=pending.pending.choices.find(c=>c.actionId==='reaction:shield-block');assert.ok(choice);
 const identity=encounterCheckpointIdentity('d-shield',fight.id,'none',party,[]);
 const cp={version:1,identity,snapshot:pending,ownerId:attacker.id,round:1,sequence:1,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
 saveFixtureCheckpoint(storage,shieldId,cp,party,fight,[]);
 const saved=loadFixtureCheckpoint(storage,shieldId,identity,party,fight,[]);assert.equal(saved.status,'loaded');
 const restored=saved.value.snapshot;
 const decision={id:'block-'+shieldId,transactionId:req.id,windowId:restored.pending.windowId,choiceId:choice.id};
 const blocked=resumeCombatAction(restored,decision,restored.revision,strikeGeom,new SeededRandom(1)).snapshot;
 const declined=resumeCombatAction(restored,{...decision,id:'decline-'+shieldId,choiceId:null},restored.revision,strikeGeom,new SeededRandom(999)).snapshot;
 const a=blocked.state.find(c=>c.id===defender.id),b=declined.state.find(c=>c.id===defender.id);
 assert.equal(blocked.pending,undefined);assert.equal(declined.pending,undefined);
 const raw=defender.currentHp-b.currentHp;
 assert.ok(raw>defender.shield.hardness);
 const remaining=raw-defender.shield.hardness;
 assert.equal(a.currentHp,defender.currentHp-remaining);
 assert.equal(a.shield.currentHp,Math.max(0,defender.shield.currentHp-remaining));
 assert.equal(a.reactionAvailable,false);assert.equal(b.reactionAvailable,true);
 assert.equal(b.shield.currentHp,defender.shield.currentHp);
 assert.equal(isShieldBroken(a.shield),true);
 assert.deepEqual(resumeCombatAction(blocked,decision,restored.revision,strikeGeom,new SeededRandom(1)).snapshot,blocked);
 damageCases++;
 // Re-run the same fixed attack with each missing prerequisite in isolation.
 for(const unavailable of [{...ready,reactionAvailable:false},{...ready,shieldHeld:false},{...ready,conditions:ready.conditions.filter(c=>c.name!=='Shield Raised')},{...ready,shield:{...ready.shield,currentHp:0}}]){
  const invalid=initialCombatantSnapshot([attacker,unavailable]);
  const result=dispatchCombatAction(invalid,req,invalid.revision,strikeGeom,new SeededRandom(42)).snapshot;
  assert.ok(!result.pending?.choices.some(c=>c.actionId==='reaction:shield-block'));
  negativeDamageCases++;
 }
}
console.log(JSON.stringify({scope:'candidate exact general Shield Block acquisition to native Raise Shield and Strike reaction, checkpoint, decline and replay; controlled attack fixture',damageCases,negativeDamageCases}));
