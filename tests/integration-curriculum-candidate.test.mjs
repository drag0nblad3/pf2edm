// Independent cross-school and multi-owner checkpoint verification.
// Source membership is independently checked by the source-review job.
// All school acquisition approvals here are fixture-only, not production.
import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {ensurePreparedSlots,buildCastOptions,refreshSlots} from '../src/lib/spellcasting';
import {installReviewedCurriculum,prepareCurriculumSpell,curriculumChoices} from '../src/lib/rules/integration/curriculumResources';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,encounterCheckpointIdentity,saveEncounterCheckpoint,loadEncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {expectedWornSaveAcquisitions} from '../src/lib/rules/imports/wornItemModifiers';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const schools=[
 {id:'class-features:E4GZDMn4DYk6qSEV',spells:['Shield','Force Barrage','Mist','Fireball']},
 {id:'class-features:wObrT6PytPdS5aUi',spells:['Message','Runic Weapon','Dispel Magic','Enthrall']}
];
let positive=0,rejected=0,reloads=0;
for(const level of [1,2,3,4,5]){
 const top=Math.ceil(level/2);
 const party=schools.map((school,i)=>{
  const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',level),name:'D school '+i});
  const sc=ensurePreparedSlots({...pc.spellcasters[0],spells:[...school.spells.slice(0,top+1).map((name,r)=>resolveSpellEntry(name,r,'arcane',level)),resolveSpellEntry(i===0?'Runic Weapon':'Force Barrage',1,'arcane',level)]});
  const choice={schoolId:school.id,revision,ownerId:pc.id};
  let profile=installReviewedCurriculum(sc,level,choice,pc.id,a=>a===choice);
  assert.ok(profile);
  assert.deepEqual(curriculumChoices(profile,1).map(x=>x[0]),[school.spells[1]]);
  assert.equal(prepareCurriculumSpell(profile,1,i===0?'Runic Weapon':'Force Barrage'),profile);rejected++;
  for(let r=0;r<=top;r++)profile=prepareCurriculumSpell(profile,r,school.spells[r]);
  for(let r=1;r<=top;r++){
   assert.equal(profile.preparedSlots[r].filter(s=>s.curriculum).length,1);
   // Explicitly prepare one ordinary copy, distinct from the restricted one.
   profile={...profile,preparedSlots:{...profile.preparedSlots,[r]:profile.preparedSlots[r].map((s,j)=>j===0?{...s,spellName:school.spells[r]}:s)}};
  }
  return {...pc,spellcasters:[profile]};
 });
 const encounter={id:'d-curriculum-'+level,title:'Curriculum checkpoint',subtitle:'Fixture',description:'Independent cross-school verification',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1},{x:2,y:1}],ambientLight:'bright',enemies:[]};
 let actors=initializeCombatants(party,encounter,[]);
 const authority=new Map(actors.filter(a=>a.side==='pc').map(a=>[a.id,new Map([[0,JSON.parse(JSON.stringify(party.find(p=>p.id===a.sourceCharacterId).spellcasters[0]))]])]));
 const identity=encounterCheckpointIdentity('d-curriculum',encounter.id,'none',party,[]);
 const worn=expectedWornSaveAcquisitions(party);
 const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 const checkpoint=state=>({version:1,identity,snapshot:initialCombatantSnapshot(state),ownerId:state[0].id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'});
 const decode=(state,auth=authority)=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(state)),identity,undefined,worn,auth);
 assert.throws(()=>decode(actors,new Map()),/Restricted spell acquisition/);rejected++;
 const initial=JSON.parse(JSON.stringify(actors));
 for(const original of initial.filter(a=>a.side==='pc'))for(let rank=1;rank<=top;rank++){
  const current=actors.find(a=>a.id===original.id);
  const other=actors.find(a=>a.id!==current.id);
  const option=buildCastOptions(current).find(o=>o.preparedPool==='curriculum'&&o.defaultRank===rank);
  assert.ok(option&&option.remaining===1);
  const before=JSON.stringify(current);
  const plan=planCastResources(current,{actorId:current.id,optionKey:option.key,rank});
  assert.ok(plan.ok&&plan.resources.spellcasters);
  assert.equal(JSON.stringify(current),before);
  const spent={...current,spellcasters:plan.resources.spellcasters};
  assert.equal(spent.spellcasters[0].preparedSlots[rank].find(s=>s.curriculum).expended,true);
  assert.deepEqual(spent.spellcasters[0].preparedSlots[rank].filter(s=>!s.curriculum),current.spellcasters[0].preparedSlots[rank].filter(s=>!s.curriculum));
  actors=actors.map(a=>a.id===spent.id?spent:a);
  saveEncounterCheckpoint(storage,'test',checkpoint(actors),undefined,worn,authority);
  const loaded=loadEncounterCheckpoint(storage,'test',identity,undefined,worn,authority);assert.equal(loaded.status,'loaded');
  actors=loaded.value.snapshot.state;
  const restored=actors.find(a=>a.id===spent.id);
  assert.deepEqual(restored.spellcasters,JSON.parse(JSON.stringify(spent.spellcasters)));
  assert.deepEqual(actors.find(a=>a.id===other.id).spellcasters,JSON.parse(JSON.stringify(other.spellcasters)));reloads++;
  assert.equal(planCastResources(restored,{actorId:restored.id,optionKey:option.key,rank}).ok,false);rejected++;
  const ordinary=buildCastOptions(restored).find(o=>o.preparedPool==='ordinary'&&o.defaultRank===rank&&o.spell.name===option.spell.name);
  assert.ok(ordinary?.usable);positive++;
  const restoredSlot=refreshSlots(restored.spellcasters[0]);
  assert.equal(restoredSlot.preparedSlots[rank].find(s=>s.curriculum).expended,false);positive++;
 }
 for(const actor of actors.filter(a=>a.side==='pc')){
  const other=actors.find(a=>a.id!==actor.id);
  const sc=actor.spellcasters[0],foreign=other.spellcasters[0];
  for(const invalid of [
   {...sc,curriculum:{...sc.curriculum,ownerId:other.sourceCharacterId}},
   {...sc,curriculum:{...sc.curriculum,schoolId:foreign.curriculum.schoolId}},
   {...sc,curriculum:undefined},
   {...sc,preparedSlots:{...sc.preparedSlots,1:sc.preparedSlots[1].map(s=>s.curriculum?{...s,spellName:foreign.preparedSlots[1].find(k=>k.curriculum).spellName}:s)}},
   {...sc,slotsMax:{...sc.slotsMax,1:sc.slotsMax[1]+1}}
  ]){
   assert.throws(()=>decode(actors.map(a=>a.id===actor.id?{...a,spellcasters:[invalid]}:a)),/Restricted spell acquisition/);rejected++;
  }
 }
}
console.log(JSON.stringify({scope:'two reviewed schools, explicit fixture authority, native resource preflight and checkpoint only',positive,rejected,reloads}));
