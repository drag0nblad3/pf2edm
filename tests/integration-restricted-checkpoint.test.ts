// Independent D test: real builder, native resource preflight, checkpoint reload.
// Resource plans are not complete action transactions. No acquisition authority implied.
import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {buildCastOptions,refreshSlots} from '../src/lib/spellcasting';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {encounterCheckpointIdentity,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {saveFixtureCheckpoint,loadFixtureCheckpoint} from './integration-checkpoint-authority';
import type {CombatEncounterData,Combatant} from '../src/types/pf2e';

const data=new Map<string,string>();
const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)},removeItem:(k:string)=>{data.delete(k)}};
let positive=0,negative=0,reloads=0;
for(const level of [1,2,3,4,5]){
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Cleric',level));
 const rank=Math.ceil(level/2),fontCount=level===5?5:4;
 const encounter:CombatEncounterData={id:'d-font-'+level,title:'Font checkpoint',subtitle:'Candidate only',description:'Independent resource persistence probe',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]};
 const hero=initializeCombatants([sheet],encounter,[]).find(a=>a.side==='pc');assert.ok(hero);
 const sc=hero.spellcasters?.[0];assert.ok(sc);
 assert.equal(sc.fontSlots,fontCount);
 const font=sc.preparedSlots?.[rank]?.filter(s=>s.font);assert.equal(font?.length,fontCount);
 const option=buildCastOptions(hero).find(o=>Reflect.get(o,'preparedPool')==='divine-font'&&o.defaultRank===rank);assert.ok(option);
 assert.equal(option.remaining,fontCount);
 const initial=JSON.stringify(hero);
 for(const selection of [{actorId:'foreign',optionKey:option.key,rank},{actorId:hero.id,optionKey:'missing-option',rank},{actorId:hero.id,optionKey:option.key,rank:rank+1},{actorId:hero.id,optionKey:option.key,rank:NaN}]){
  assert.equal(planCastResources(hero,selection).ok,false);assert.equal(JSON.stringify(hero),initial);negative++;
 }
 const identity=encounterCheckpointIdentity('agent-d-font',encounter.id,'none',[sheet],[]);
 let current:Combatant=hero;
 for(let spent=1;spent<=fontCount;spent++){
  const before=JSON.stringify(current);
  const debit=planCastResources(current,{actorId:current.id,optionKey:option.key,rank});
  assert.ok(debit.ok&&debit.resources.spellcasters);
  assert.equal(JSON.stringify(current),before,'Preflight mutated its input');
  const previous=current.spellcasters![0];
  current={...current,spellcasters:debit.resources.spellcasters};
  const next=current.spellcasters![0];
  assert.equal(next.preparedSlots?.[rank]?.filter(s=>s.font&&s.expended).length,spent);
  assert.deepEqual(next.preparedSlots?.[rank]?.filter(s=>!s.font),previous.preparedSlots?.[rank]?.filter(s=>!s.font));
  for(const [r,slots] of Object.entries(previous.preparedSlots??{}))if(Number(r)!==rank)assert.deepEqual(next.preparedSlots?.[Number(r)],slots);
  assert.equal(next.slotsUsed[rank],(previous.slotsUsed[rank]??0)+1);positive++;
  const checkpoint:EncounterCheckpoint={version:1,identity,snapshot:initialCombatantSnapshot([current]),ownerId:current.id,round:1,sequence:spent,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
  const key='d-font:'+level;
  saveFixtureCheckpoint(storage,key,checkpoint,[sheet],encounter,[]);
  const loaded=loadFixtureCheckpoint(storage,key,identity,[sheet],encounter,[]);assert.equal(loaded.status,'loaded');
  if(loaded.status!=='loaded')throw Error('Missing checkpoint');
  const restored=loaded.value.snapshot.state.find(a=>a.id===current.id);assert.ok(restored);
  assert.deepEqual(restored.spellcasters,JSON.parse(JSON.stringify(current.spellcasters)));
  current=restored;reloads++;
  assert.equal(buildCastOptions(current).find(o=>o.key===option.key)?.remaining,fontCount-spent);
 }
 const exhausted=JSON.stringify(current);
 assert.equal(planCastResources(current,{actorId:current.id,optionKey:option.key,rank}).ok,false);
 assert.equal(JSON.stringify(current),exhausted);negative++;
 const refreshed={...current,spellcasters:[refreshSlots(current.spellcasters![0])]};
 assert.equal(buildCastOptions(refreshed).find(o=>o.key===option.key)?.remaining,fontCount);
 assert.equal(refreshed.spellcasters[0].slotsUsed[rank],0);positive++;
}
console.log(JSON.stringify({scope:'candidate-only legacy Font resource preflight and native checkpoint persistence; not a committed cast or verified deity acquisition',positive,negative,reloads}));
