// Published multi-source condition overlap: two independently acquired copies
// of the same spell, separate owners and transactions, one effective penalty.
import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants,getEffectiveAttackBonus,getEffectiveSave} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot,updateLegacyCombatants} from '../src/lib/rules/integration/basicCombatActions';
import {directSaveSpellRequest,executeDirectSaveSpell,previewDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium';
import {removeLiveConditionSource,tickConditionDurations,getConditionValue} from '../src/lib/rules/combat/conditionState';
import {encounterCheckpointIdentity,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {decodeFixtureCheckpoint} from './integration-checkpoint-authority';
import type {CharacterSheet,CombatEncounterData,Combatant,DegreeOfSuccess} from '../src/types/pf2e';

const sourceId='spells:J7Y7tl0bbdz7TcCc';
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name==='Wolf');
assert.ok(wolf);
const party=['first','second'].map(label=>{
 const d=createRecommendedDraft('Wizard',3);
 const sheet=buildCharacterSheetFromDraft({...d,name:'Overlap '+label,selectedRank1Spells:['Enfeeble',...d.selectedRank1Spells.filter(s=>s!=='Enfeeble')],attachCompanion:false});
 return JSON.parse(JSON.stringify(sheet)) as CharacterSheet;
});
assert.notEqual(party[0].id,party[1].id);
const encounter:CombatEncounterData={id:'g-overlap',title:'Independent spell applications',subtitle:'Verification',description:'Two independently acquired Enfeeble spells',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1},{x:1,y:3}],ambientLight:'bright',enemies:[instantiateCreature({compendiumId:wolf.id,id:'overlap-wolf',spawnX:3,spawnY:2})]};
const actors=initializeCombatants(party,encounter,[]);
const a=actors.find(c=>c.sourceCharacterId===party[0].id)!,b=actors.find(c=>c.sourceCharacterId===party[1].id)!;
const enemy=actors.find(c=>c.side==='enemy')!;
assert.ok(a&&b&&enemy);
const jaws=enemy.weapons.find(w=>!w.isRanged&&(w.attackAttribute===undefined||w.attackAttribute==='str'));
assert.ok(jaws,'Need native Strength-based enemy weapon');
const initial=initialCombatantSnapshot(actors);
const target=(state:readonly Combatant[])=>state.find(c=>c.id===enemy.id)!;
const attack=(state:readonly Combatant[])=>getEffectiveAttackBonus(target(state),jaws,state.find(c=>c.id===a.id)!,0).bonus;
const baseAttack=attack(actors);
const baseFort=getEffectiveSave(enemy,'fortitude');
const geometry=(id:string)=>({encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:id});
const degrees:DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
function degreeFor(die:number,modifier:number,dc:number){
 const margin=die+modifier-dc,base=margin>=10?3:margin>=0?2:margin<=-10?0:1;
 return degrees[Math.max(0,Math.min(3,base+(die===20?1:die===1?-1:0)))];
}
function cast(snapshot:typeof initial,casterId:string,desired:DegreeOfSuccess,requestId:string){
 const caster=snapshot.state.find(c=>c.id===casterId)!;
 const option=buildCastOptions(caster).find(o=>o.kind==='prepared'&&o.defaultRank===1&&o.spell.name==='Enfeeble'&&!o.bondedRecall);
 assert.ok(option?.usable);
 assert.equal(reviewedAtomicDirectSaveSource(option.spell),sourceId);
 const dc=caster.spellcasters![option.casterIndex].spellDC;
 const die=Array.from({length:20},(_,i)=>i+1).find(n=>degreeFor(n,baseFort,dc)===desired);
 assert.ok(die,'Published target cannot exercise '+desired);
 const req=directSaveSpellRequest(requestId,{actorId:casterId,optionKey:option.key,rank:1,actionCost:2},enemy.id);
 assert.ok(previewDirectSaveSpell(snapshot,req,geometry(casterId)).allowed);
 const original=JSON.stringify(snapshot);
 const done=executeDirectSaveSpell(snapshot,req,snapshot.revision,geometry(casterId),{next:()=>(die-.5)/20});
 assert.equal(done.status,'completed',JSON.stringify(done));
 assert.equal(JSON.stringify(snapshot),original);
 assert.equal(done.snapshot.state.find(c=>c.id===casterId)!.actionsRemaining,1);
 assert.equal(done.snapshot.receipts.at(-1)?.events.find(e=>e.type==='check.degree')?.data.degree,desired);
 return {req,snapshot:done.snapshot};
}
const first=cast(initial,a.id,'criticalFailure','g-overlap-strong');
assert.equal(attack(first.snapshot.state),baseAttack-3);
assert.equal(getEffectiveSave(target(first.snapshot.state),'fortitude'),baseFort,'Enfeebled does not penalize Constitution');
const second=cast(first.snapshot,b.id,'failure','g-overlap-weak');
const original=JSON.stringify(second.snapshot);
const applications=target(second.snapshot.state).conditions.filter(c=>c.name==='Enfeebled');
assert.equal(applications.length,2);
assert.deepEqual(applications.map(c=>[c.sourceId,c.applicationId,c.value,c.durationRounds]).sort(),[
 [a.id,first.req.id,3,10],[b.id,second.req.id,2,10]
].sort());
assert.equal(getConditionValue(target(second.snapshot.state),'Enfeebled'),3);
assert.equal(attack(second.snapshot.state),baseAttack-3,'Two status penalties must not stack');
assert.equal(getEffectiveSave(target(second.snapshot.state),'fortitude'),baseFort);
const identity=encounterCheckpointIdentity('worker-g',encounter.id,'none',party,[]);
const checkpoint:EncounterCheckpoint={version:1,identity,snapshot:second.snapshot,ownerId:b.id,round:1,sequence:2,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
const loaded=decodeFixtureCheckpoint(JSON.stringify(checkpoint),identity,party,encounter,[]);
assert.deepEqual(loaded.snapshot,JSON.parse(JSON.stringify(second.snapshot)));
const replay=executeDirectSaveSpell(loaded.snapshot,first.req,0,geometry(a.id),{next:()=>{throw Error('Replay must not roll');}});
assert.equal(replay.status,'replayed');
assert.deepEqual(replay.snapshot,loaded.snapshot);

// Removal only affects the matching application and reveals the lower penalty.
const removed=updateLegacyCombatants(loaded.snapshot,state=>state.map(c=>c.id===enemy.id?{...c,conditions:removeLiveConditionSource(c.conditions,'Enfeebled',a.id,first.req.id)}:c));
assert.equal(attack(removed.state),baseAttack-2);
assert.equal(getConditionValue(target(removed.state),'Enfeebled'),2);
assert.equal(target(removed.state).conditions.find(c=>c.name==='Enfeebled')?.sourceId,b.id);
const cleared=updateLegacyCombatants(removed,state=>state.map(c=>c.id===enemy.id?{...c,conditions:removeLiveConditionSource(c.conditions,'Enfeebled',b.id,second.req.id)}:c));
assert.equal(attack(cleared.state),baseAttack);
assert.equal(getConditionValue(target(cleared.state),'Enfeebled'),0);

// Clock-specific unit boundary: the existing board calls this exact tick
// function. Tick nine rounds on both, then A's start before B's start.
let state=loaded.snapshot.state;
for(let i=0;i<9;i++){
 state=tickConditionDurations(state,[enemy.id],'start').combatants;
 state=tickConditionDurations(state,[a.id,b.id],'end').combatants;
 state=tickConditionDurations(state,[a.id],'start').combatants;
 state=tickConditionDurations(state,[b.id],'start').combatants;
 assert.equal(attack(state),baseAttack-3);
 assert.deepEqual(target(state).conditions.filter(c=>c.name==='Enfeebled').map(c=>c.durationRounds),[9-i,9-i]);
}
state=tickConditionDurations(state,[a.id],'start').combatants;
assert.equal(attack(state),baseAttack-2);
state=tickConditionDurations(state,[b.id],'start').combatants;
assert.equal(attack(state),baseAttack);
assert.equal(target(state).currentHp,enemy.currentHp);
assert.equal(JSON.stringify(second.snapshot),original);
console.log('Independent overlapping Enfeeble: separate cast owners, native enemy attack nonstacking, checkpoint replay, removal and expiration.');
export const overlapSpellCheck={id:sourceId,sourceFile:'spells/spells/rank-1/enfeeble.json',scope:'native-overlapping-spell-applications-enemy-statistics',variants:[1],test:'tests/integration-overlapping-spells.ts'};
