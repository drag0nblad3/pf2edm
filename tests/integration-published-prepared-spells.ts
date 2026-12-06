// Independent published spell journey. No injected spellcaster profile,
// modified DC, artificial HP or target save overrides.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from '../scripts/audit-content-fidelity.mjs';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {lookupCompendiumSpell,reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {areaSaveSpellRequest,directSaveSpellRequest,executeDirectSaveSpell,previewDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {encounterCheckpointIdentity,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {executeBoardTurnTransition} from '../src/lib/rules/integration/boardTurnLifecycle';
import {tickConditionDurations,removeLiveConditionSource} from '../src/lib/rules/combat/conditionState';
import {decodeFixtureCheckpoint} from './integration-checkpoint-authority';
import type {CombatEncounterData,CharacterSheet,DegreeOfSuccess,Combatant} from '../src/types/pf2e';

const rawRoot=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const manifest=JSON.parse(readFileSync(rawRoot+'manifest.json','utf8'));
assert.equal(manifest.revision,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7','Renew the independent source review if archive revision changes');
const source=readSourcePacks(rawRoot,manifest,['spells']);
const cases=[
 {id:'spells:J7Y7tl0bbdz7TcCc',name:'Enfeeble',rank:1,save:'fortitude',condition:'Enfeebled',levels:[1,2,3,4]},
 {id:'spells:CQb8HtQ1BPeZmu9h',name:'Stupefy',rank:2,save:'will',condition:'Stupefied',levels:[3,4]}
] as const;
// Pinned Player Core prose reviewed separately from native compiled tables:
// crit success no effect; success value 1 until caster's next turn starts;
// failure value 2 and crit failure value 3 for one minute; no damage.
const degrees:DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
function expectedDegree(die:number,modifier:number,dc:number){
 const margin=die+modifier-dc;
 const base=margin>=10?3:margin>=0?2:margin<=-10?0:1;
 return degrees[Math.max(0,Math.min(3,base+(die===20?1:die===1?-1:0)))];
}
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name==='Wolf');
assert.ok(wolf);
let count=0,expiryChecks=0;
for(const c of cases){
 const record=source.find(r=>r.id===c.id);
 assert.ok(record,c.id);
 assert.equal(record.publication.title,'Pathfinder Player Core');
 assert.equal(record.publication.remaster,true);
 assert.equal(record.system.level.value,c.rank);
 assert.equal(record.system.defense.save.statistic,c.save);
 assert.equal(record.system.time.value,'2');
 assert.equal(record.system.range.value,'30 feet');
 assert.deepEqual(record.system.rules,[]);
 assert.ok(record.system.traits.traditions.includes('arcane'));
 assert.equal(lookupCompendiumSpell(c.name)?.sourceId,c.id);
 const description=record.system.description.value;
 for(const phrase of ['target is unaffected',c.condition+' 1','start of your next turn',c.condition+' 2',c.condition+' 3','1 minute'])assert.ok(description.includes(phrase),c.id+' '+phrase);
 for(const level of c.levels){
  const recommended=createRecommendedDraft('Wizard',level);
  const picked=(names:string[])=>[c.name,...names.filter(n=>n!==c.name)];
  const draft={...recommended,name:'Published spell journey '+level,attachCompanion:false,
   ...(c.rank===1?{selectedRank1Spells:picked(recommended.selectedRank1Spells)}:{selectedRank2Spells:picked(recommended.selectedRank2Spells)})};
  const sheet=buildCharacterSheetFromDraft(draft);
  assert.equal(sheet.className,'Wizard');
  assert.equal(sheet.level,level);
  const restored=JSON.parse(JSON.stringify(sheet)) as CharacterSheet;
  const encounter:CombatEncounterData={id:'published-spell-'+c.rank+'-'+level,title:'Published spell journey',subtitle:'Independent verification',description:'Native acquisition, prepared resource and encounter receipt',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[instantiateCreature({compendiumId:wolf.id,id:'spell-wolf',spawnX:3,spawnY:1})]};
  const actors=initializeCombatants([restored],encounter,[]);
  const hero=actors.find(a=>a.side==='pc')!,enemy=actors.find(a=>a.side==='enemy')!;
  assert.ok(hero&&enemy);
  assert.equal(enemy.saves[c.save],wolf.saves[c.save]);
  const option=buildCastOptions(hero).find(o=>o.spell.name===c.name&&o.defaultRank===c.rank&&o.kind==='prepared'&&!o.bondedRecall);
  assert.ok(option?.usable,c.name+' not available from native prepared book at level '+level);
  assert.equal(reviewedAtomicDirectSaveSource(option.spell),c.id);
  const sc=hero.spellcasters![option.casterIndex];
  const dc=sc.spellDC;
  assert.ok(sc.spells.some(s=>s.name===c.name&&s.rank===c.rank));
  const geometry={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:hero.id};
  const selection={actorId:hero.id,optionKey:option.key,rank:c.rank,actionCost:2 as const};
  const initial=initialCombatantSnapshot(actors);
  const before=JSON.stringify(initial);
  const identity=encounterCheckpointIdentity('worker-g','published-spell','none',[restored],[]);
  // All four degrees on the actual enemy with its published save. Natural
  // 1/20 adjustments are calculated by this fixture, not the engine.
  for(const degree of degrees){
   const die=Array.from({length:20},(_,i)=>i+1).find(n=>expectedDegree(n,enemy.saves[c.save],dc)===degree);
   assert.ok(die,'Published enemy cannot exercise '+degree+' at level '+level);
   const request=directSaveSpellRequest(c.id+':'+level+':'+degree,selection,enemy.id);
   const preview=previewDirectSaveSpell(initial,request,geometry);
   assert.ok(preview.allowed,JSON.stringify(preview));
   assert.equal(JSON.stringify(initial),before);
   const result=executeDirectSaveSpell(initial,request,0,geometry,{next:()=>(die-.5)/20});
   assert.equal(result.status,'completed',JSON.stringify(result));
   const caster=result.snapshot.state.find(a=>a.id===hero.id)!;
   const target=result.snapshot.state.find(a=>a.id===enemy.id)!;
   assert.equal(caster.actionsRemaining,1);
   assert.equal(caster.attacksThisTurn,hero.attacksThisTurn);
   assert.equal(target.currentHp,enemy.currentHp);
   const condition=target.conditions.find(k=>k.name===c.condition);
   const value=3-degrees.indexOf(degree);
   if(value===0)assert.equal(condition,undefined);
   else{
    assert.ok(condition);
    assert.equal(condition.value,value);
    assert.equal(condition.durationRounds,value===1?1:10);
    assert.equal(condition.expiresOnId,hero.id);
    assert.equal(condition.expiresAt,'start');
    assert.equal(condition.sourceId,hero.id);
    assert.equal(condition.applicationId,request.id);
   }
   const remaining:number=buildCastOptions(caster).find(o=>o.key===option.key)?.remaining??0;
   assert.equal(remaining,option.remaining-1,'Exactly one prepared use spent');
   const receipt=result.snapshot.receipts[0];
   assert.equal(receipt.events.find(e=>e.type==='check.degree')?.data.degree,degree);
   assert.equal(receipt.changes.filter(x=>x.type==='spell.debit').length,1);
   assert.equal(JSON.stringify(initial),before);
   const checkpoint:EncounterCheckpoint={version:1,identity,snapshot:result.snapshot,ownerId:hero.id,round:1,sequence:1,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
   const saved=decodeFixtureCheckpoint(JSON.stringify(checkpoint),identity,[restored],encounter,[]);
   assert.deepEqual(saved.snapshot,JSON.parse(JSON.stringify(result.snapshot)));
   const replay=executeDirectSaveSpell(saved.snapshot,request,0,geometry,{next:()=>{throw Error('Replay must not roll');}});
   assert.equal(replay.status,'replayed');
   assert.deepEqual(replay.snapshot,saved.snapshot);
   const unaffordable=executeDirectSaveSpell(saved.snapshot,{...request,id:request.id+':repeat'},1,geometry,{next:()=>{throw Error('Rejected cast must not roll');}});
   assert.equal(unaffordable.status,'rejected');
   assert.deepEqual(unaffordable.snapshot,saved.snapshot);
   // Use the actual board turn transition, not a fabricated round counter.
   // These spells have no damage or recurring RNG; callbacks must not roll.
   if(value>0){
    let state=JSON.parse(JSON.stringify(saved.snapshot.state)) as Combatant[];
    let index=state.findIndex(a=>a.id===hero.id),round=1;
    const findEffect=()=>state.find(a=>a.id===enemy.id)!.conditions.find(k=>k.applicationId===request.id);
    const duration=value===1?1:10;
    for(let turn=0;turn<duration;turn++){
     assert.equal(findEffect()?.durationRounds,duration-turn);
     executeBoardTurnTransition({turnOwner:state[index],combatants:state,turnIndex:index,round,
      setRound:update=>{round=update(round);},setCombatants:update=>{state=update(state);},setTurnIndex:i=>{index=i;},
      applyDamageToCombatant:()=>{throw Error('No damage expected during spell expiration');},
      spawnVfx:()=>{},spawnFloat:()=>{},showResultBanner:()=>{},pushLog:()=>{}});
     assert.equal(state[index].id,enemy.id);
     assert.equal(findEffect()?.durationRounds,duration-turn,'Recipient turn cannot advance caster-owned clock');
     executeBoardTurnTransition({turnOwner:state[index],combatants:state,turnIndex:index,round,
      setRound:update=>{round=update(round);},setCombatants:update=>{state=update(state);},setTurnIndex:i=>{index=i;},
      applyDamageToCombatant:()=>{throw Error('No damage expected during spell expiration');},
      spawnVfx:()=>{},spawnFloat:()=>{},showResultBanner:()=>{},pushLog:()=>{}});
     assert.equal(state[index].id,hero.id);
     if(turn+1<duration)assert.equal(findEffect()?.durationRounds,duration-turn-1);
     else assert.equal(findEffect(),undefined,'Application must expire on its last caster-start boundary');
     assert.equal(state.find(a=>a.id===enemy.id)!.currentHp,enemy.currentHp);
    }
    expiryChecks++;
    // Narrow source-removal negative case: unrelated source and application
    // IDs must not remove the actual transaction-owned condition.
    assert.deepEqual(removeLiveConditionSource(target.conditions,c.condition,'unrelated'),target.conditions);
    assert.deepEqual(removeLiveConditionSource(target.conditions,c.condition,hero.id,'unrelated'),target.conditions);
    assert.ok(!removeLiveConditionSource(target.conditions,c.condition,hero.id,request.id).some(k=>k.applicationId===request.id));
    assert.deepEqual(tickConditionDurations(saved.snapshot.state,[hero.id],'end').combatants.find(a=>a.id===enemy.id)!.conditions,target.conditions);
   }
   count++;
  }
  const wrongTarget=directSaveSpellRequest(c.id+':self:'+level,selection,hero.id);
  const rejected=executeDirectSaveSpell(initial,wrongTarget,0,geometry,{next:()=>{throw Error('Wrong target must not roll');}});
  assert.equal(rejected.status,'rejected');
  assert.deepEqual(rejected.snapshot,initial);
 }
}
for(const level of [1,2]){
 const d=createRecommendedDraft('Wizard',level);
 const sheet=buildCharacterSheetFromDraft({...d,selectedRank2Spells:['Stupefy'],attachCompanion:false});
 assert.ok(!sheet.spellcasters?.some(s=>s.spells.some(x=>x.name==='Stupefy')),'Rank 2 unavailable before character level 3');
}
assert.equal(count,24);
assert.equal(expiryChecks,18);
console.log('Independent published prepared spell journeys: '+count+' native rank/level/degree transactions; '+expiryChecks+' application expiration journeys; no whole-entry certification.');


// A ranked damage spell requires a level-five caster. Do not smuggle rank
// three into the level 1–4 builder cohort or use a synthetic spellcaster.
const agonyId='spells:nplNt08TvokZUxtR',agonyName='Agonizing Despair';
const agonyRaw=source.find(r=>r.id===agonyId);
assert.ok(agonyRaw);
assert.equal(agonyRaw.publication.title,"Pathfinder Advanced Player's Guide");
assert.equal(agonyRaw.system.level.value,3);
assert.equal(agonyRaw.system.defense.save.statistic,'will');
assert.equal(agonyRaw.system.damage['0'].formula,'4d6');
assert.equal(agonyRaw.system.damage['0'].type,'mental');
assert.equal(agonyRaw.system.heightening.damage['0'],'2d6');
assert.equal(lookupCompendiumSpell(agonyName)?.sourceId,agonyId);
for(const phrase of ['half damage','full damage','double damage','Frightened 1','Frightened 2','Frightened 3'])assert.ok(agonyRaw.system.description.value.includes(phrase));
for(const level of [1,2,3,4]){
 const draft=createRecommendedDraft('Wizard',level);
 const illegal=buildCharacterSheetFromDraft({...draft,selectedRank3Spells:[agonyName],attachCompanion:false});
 assert.ok(!illegal.spellcasters?.some(sc=>sc.spells.some(x=>x.name===agonyName)));
}
const agonyDraft=createRecommendedDraft('Wizard',5);
const agonySheet=buildCharacterSheetFromDraft({...agonyDraft,selectedRank3Spells:[agonyName,...agonyDraft.selectedRank3Spells.filter(x=>x!==agonyName)],attachCompanion:false});
const agonyParty=[JSON.parse(JSON.stringify(agonySheet)) as CharacterSheet];
const agonyEncounter:CombatEncounterData={id:'g-published-rank-three',title:'Published rank three',subtitle:'Independent verification',description:'Ranked damage, conditions, and actual prepared resource',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[instantiateCreature({compendiumId:wolf.id,id:'agony-wolf',spawnX:3,spawnY:1})]};
const agonyActors=initializeCombatants(agonyParty,agonyEncounter,[]);
const agonyCaster=agonyActors.find(a=>a.side==='pc')!,agonyTarget=agonyActors.find(a=>a.side==='enemy')!;
const agonyOption=buildCastOptions(agonyCaster).find(o=>o.spell.name===agonyName&&o.kind==='prepared'&&o.defaultRank===3&&!o.bondedRecall);
assert.ok(agonyOption?.usable);
assert.equal(reviewedAtomicDirectSaveSource(agonyOption.spell),agonyId);
const agonyGeometry={encounter:agonyEncounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:agonyCaster.id};
const agonyInitial=initialCombatantSnapshot(agonyActors);
const agonyBefore=JSON.stringify(agonyInitial);
const agonyDC=agonyCaster.spellcasters![agonyOption.casterIndex].spellDC;
assert.ok(agonyTarget.currentHp>8,'Use a real target that survives minimum damage at all degrees');
for(const [i,degree] of degrees.entries()){
 const die=Array.from({length:20},(_,j)=>j+1).find(n=>expectedDegree(n,agonyTarget.saves.will,agonyDC)===degree);
 assert.ok(die,'Actual Wolf cannot exercise '+degree+' for rank three');
 const request=directSaveSpellRequest(agonyId+':'+degree,{actorId:agonyCaster.id,optionKey:agonyOption.key,rank:3,actionCost:2},agonyTarget.id);
 assert.ok(previewDirectSaveSpell(agonyInitial,request,agonyGeometry).allowed);
 let rolls=0;
 const done=executeDirectSaveSpell(agonyInitial,request,0,agonyGeometry,{next:()=>rolls++===0?(die-.5)/20:0});
 assert.equal(done.status,'completed',JSON.stringify(done));
 assert.equal(rolls,5,'One save and exactly four minimum damage dice');
 const caster=done.snapshot.state.find(a=>a.id===agonyCaster.id)!,target=done.snapshot.state.find(a=>a.id===agonyTarget.id)!;
 const value=3-i;
 assert.equal(target.currentHp,agonyTarget.currentHp-[8,4,2,0][i]);
 assert.equal(target.conditions.find(k=>k.name==='Frightened')?.value,value||undefined);
 assert.equal(caster.actionsRemaining,1);
 assert.equal(caster.attacksThisTurn,0);
 assert.equal(buildCastOptions(caster).find(o=>o.key===agonyOption.key)?.remaining??0,agonyOption.remaining-1);
 assert.equal(done.snapshot.receipts[0].events.find(e=>e.type==='check.degree')?.data.degree,degree);
 assert.equal(JSON.stringify(agonyInitial),agonyBefore);
 // Actual board end-of-turn reduces Frightened, independent of who cast it.
 let state=done.snapshot.state,turnIndex=state.findIndex(a=>a.id===agonyCaster.id),round=1;
 const endTurn=()=>executeBoardTurnTransition({turnOwner:state[turnIndex],combatants:state,turnIndex,round,
  setRound:update=>{round=update(round);},setCombatants:update=>{state=update(state);},setTurnIndex:i=>{turnIndex=i;},
  applyDamageToCombatant:()=>{throw Error('Frightened itself must not deal damage');},
  spawnVfx:()=>{},spawnFloat:()=>{},showResultBanner:()=>{},pushLog:()=>{}});
 for(let remaining=value;remaining>0;remaining--){
  endTurn();
  assert.equal(state[turnIndex].id,agonyTarget.id);
  assert.equal(state.find(a=>a.id===agonyTarget.id)!.conditions.find(k=>k.name==='Frightened')?.value,remaining);
  endTurn();
  assert.equal(state[turnIndex].id,agonyCaster.id);
  assert.equal(state.find(a=>a.id===agonyTarget.id)!.conditions.find(k=>k.name==='Frightened')?.value,(remaining-1)||undefined);
 }
}
console.log('Independent rank-three Agonizing Despair: four planned degree/damage and Frightened recovery journeys.');

export const publishedPreparedSpellChecks=cases.map<{id:string;sourceFile:string;scope:string;variants:number[];test:string}>(c=>({
 id:c.id,sourceFile:source.find(r=>r.id===c.id)!.file,
 scope:'native-builder-prepared-spell-cast-and-turn-expiration',variants:[Number(c.rank)],
 test:'tests/integration-published-prepared-spells.ts'
})).concat([{id:agonyId,sourceFile:agonyRaw.file,scope:'native-builder-prepared-spell-cast-and-turn-expiration',variants:[3],test:'tests/integration-published-prepared-spells.ts'}]);

// Rank-one Breathe Fire: actual prepared source, directional geometry and one
// shared damage roll. A forged recipient list must not select away a creature.
{
 const id='spells:y6rAdMK6EFlV6U0t',name='Breathe Fire';
 const raw=source.find(r=>r.id===id);assert.ok(raw);
 assert.equal(raw.publication.title,'Pathfinder Player Core');
 assert.equal(raw.system.level.value,1);
 assert.deepEqual(raw.system.defense.save,{basic:true,statistic:'reflex'});
 assert.equal(raw.system.area.type,'cone');assert.equal(raw.system.area.value,15);
 assert.equal(raw.system.time.value,'2');
 assert.deepEqual(raw.system.rules,[]);
 const component=Object.values(raw.system.damage)[0] as {formula:string;type:string};
 assert.equal(component.formula,'2d6');assert.equal(component.type,'fire');
 const draft=createRecommendedDraft('Wizard',1);
 const sheet=buildCharacterSheetFromDraft({...draft,selectedRank1Spells:[name,...draft.selectedRank1Spells.filter(n=>n!==name)],attachCompanion:false});
 const encounter:CombatEncounterData={id:'g-cone',title:'Area spell',subtitle:'Independent geometry',description:'Pinned spell and creatures',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[
  instantiateCreature({compendiumId:wolf.id,id:'cone-one',spawnX:2,spawnY:1}),
  instantiateCreature({compendiumId:wolf.id,id:'cone-two',spawnX:3,spawnY:1}),
  instantiateCreature({compendiumId:wolf.id,id:'cone-outside',spawnX:1,spawnY:7})
 ]};
 const actors=initializeCombatants([sheet],encounter,[]),caster=actors.find(a=>a.side==='pc')!;
 const victims=actors.filter(a=>a.side==='enemy'&&a.y===1);
 const outside=actors.find(a=>a.side==='enemy'&&a.y===7)!;
 assert.equal(victims.length,2);
 const option=buildCastOptions(caster).find(o=>o.kind==='prepared'&&o.spell.name===name&&o.defaultRank===1&&!o.bondedRecall);
 assert.ok(option?.usable);
 assert.equal(reviewedAtomicDirectSaveSource(option.spell),id);
 assert.equal(reviewedAtomicDirectSaveSource({...option.spell,areaRadiusFt:30}),undefined);
 const selection={actorId:caster.id,optionKey:option.key,rank:1,actionCost:2 as const};
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id};
 const snapshot=initialCombatantSnapshot(actors);
 const request=areaSaveSpellRequest('g-area',selection,{x:4,y:1},actors,option.spell,g);
 assert.ok(request);assert.deepEqual(request.targetIds,victims.map(v=>v.id));
 assert.ok(previewDirectSaveSpell(snapshot,request,g).allowed,JSON.stringify(previewDirectSaveSpell(snapshot,request,g)));
 const noRoll={next:()=>{throw Error('Rejected or replayed cast must not roll');}};
 for(const targetIds of [[victims[0].id],[victims[0].id,outside.id],[],[victims[0].id,victims[0].id]]){
  const rejected=executeDirectSaveSpell(snapshot,{...request,targetIds},0,g,noRoll);
  assert.equal(rejected.status,'rejected');assert.deepEqual(rejected.snapshot,snapshot);
 }
 const dc=caster.spellcasters![option.casterIndex].spellDC;
 const tape:number[]=[.025, .25,.25,.975];
 const result=executeDirectSaveSpell(snapshot,request,0,g,{next:()=>{const n=tape.shift();assert.ok(n!==undefined);return n;}});
 assert.equal(result.status,'completed',JSON.stringify(result));assert.equal(tape.length,0);
 const actualCaster=result.snapshot.state.find(a=>a.id===caster.id)!;
 assert.equal(actualCaster.actionsRemaining,1);
 assert.equal(buildCastOptions(actualCaster).find(o=>o.key===option.key)?.remaining??0,option.remaining-1);
 for(const [i,victim] of victims.entries()){
  const degree=expectedDegree(i===0?1:20,victim.saves.reflex,dc);
  const damage=degree==='criticalFailure'?8:degree==='failure'?4:degree==='success'?2:0;
  assert.equal(result.snapshot.state.find(a=>a.id===victim.id)?.currentHp,victim.currentHp-damage);
 }
 assert.equal(result.snapshot.state.find(a=>a.id===outside.id)?.currentHp,outside.currentHp);
 assert.equal(result.snapshot.receipts[0].changes.filter(c=>c.type==='spell.debit').length,1);
 assert.equal(executeDirectSaveSpell(result.snapshot,request,0,g,noRoll).status,'replayed');

 const empty=areaSaveSpellRequest('g-empty-cone',selection,{x:1,y:0},actors,option.spell,g);
 assert.ok(empty);assert.deepEqual(empty.targetIds,[]);
 assert.ok(previewDirectSaveSpell(snapshot,empty,g).allowed);
 const wasted=executeDirectSaveSpell(snapshot,empty,0,g,noRoll);
 assert.equal(wasted.status,'completed',JSON.stringify(wasted));
 assert.equal(wasted.snapshot.state.find(a=>a.id===caster.id)?.actionsRemaining,1);
 assert.equal(buildCastOptions(wasted.snapshot.state.find(a=>a.id===caster.id)!).find(o=>o.key===option.key)?.remaining??0,option.remaining-1);
 assert.deepEqual(wasted.snapshot.state.filter(a=>a.id!==caster.id),actors.filter(a=>a.id!==caster.id));
 assert.equal(wasted.snapshot.receipts[0].changes.filter(c=>c.type==='spell.debit').length,1);
 assert.ok(wasted.snapshot.receipts[0].events.some(e=>e.data.emptyArea===true));
 const invalidAim={...empty,choices:{...empty.choices,aimX:caster.x,aimY:caster.y}};
 assert.equal(executeDirectSaveSpell(snapshot,invalidAim,0,g,noRoll).status,'rejected');
 // An empty cast does not bypass source/caster/action restrictions.
 assert.equal(executeDirectSaveSpell(snapshot,empty,0,{...g,turnOwnerId:outside.id},noRoll).status,'rejected');
 const allySheet={...sheet,id:'cone-friendly-agent',name:'Cone ally'};
 const mixedEncounter={...encounter,pcSpawns:[{x:1,y:1},{x:2,y:1}],enemies:encounter.enemies.filter(e=>e.id!=='cone-one')};
 const mixed=initializeCombatants([sheet,allySheet],mixedEncounter,[]);
 const mixedCaster=mixed.find(a=>a.sourceCharacterId===sheet.id)!;
 const ally=mixed.find(a=>a.sourceCharacterId===allySheet.id)!;
 assert.ok(mixedCaster&&ally);
 const mixedOption=buildCastOptions(mixedCaster).find(o=>o.kind==='prepared'&&o.spell.name===name&&o.defaultRank===1&&!o.bondedRecall)!;
 const mixedGeometry={...g,encounter:mixedEncounter,turnOwnerId:mixedCaster.id};
 const mixedSelection={...selection,actorId:mixedCaster.id,optionKey:mixedOption.key};
 const mixedRequest=areaSaveSpellRequest('g-friendly-fire',mixedSelection,{x:4,y:1},mixed,mixedOption.spell,mixedGeometry);
 assert.ok(mixedRequest);assert.ok(mixedRequest.targetIds.includes(ally.id));
 const mixedSnapshot=initialCombatantSnapshot(mixed);
 assert.ok(previewDirectSaveSpell(mixedSnapshot,mixedRequest,mixedGeometry).allowed);
 const omitAlly={...mixedRequest,targetIds:mixedRequest.targetIds.filter(id=>id!==ally.id)};
 assert.equal(executeDirectSaveSpell(mixedSnapshot,omitAlly,0,mixedGeometry,noRoll).status,'rejected');
 const friendly=executeDirectSaveSpell(mixedSnapshot,mixedRequest,0,mixedGeometry,{next:()=>.025});
 assert.equal(friendly.status,'completed',JSON.stringify(friendly));
 const allyAfter=friendly.snapshot.state.find(a=>a.id===ally.id)!;
 assert.ok(allyAfter.currentHp<ally.currentHp,'Area damage must not exempt friendly creatures');
 assert.equal(friendly.snapshot.receipts[0].changes.filter(c=>c.type==='spell.debit').length,1);
 assert.ok(friendly.snapshot.receipts[0].events.some(e=>e.type==='damage.after'&&e.targetIds[0]===ally.id&&e.data.damageType==='fire'));
 assert.equal(executeDirectSaveSpell(friendly.snapshot,mixedRequest,0,mixedGeometry,noRoll).status,'replayed');
 console.log('Independent rank-one Breathe Fire: exact area recipients, friendly fire, empty-area debit, shared damage and replay.');

}
