import assert from 'node:assert/strict';
import type {readSourcePacks} from '../scripts/audit-content-fidelity.mjs';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {areaSaveSpellRequest,executeDirectSaveSpell,previewDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import type {CombatEncounterData,DegreeOfSuccess} from '../src/types/pf2e';
export function checkPublishedAreaSpells(source:ReturnType<typeof readSourcePacks>,wolf:ReturnType<typeof searchCreatures>[number],expectedDegree:(die:number,modifier:number,dc:number)=>DegreeOfSuccess){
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

}
