import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {checkPublishedLineAndHeightenedCone} from './integration-published-line-cone.cases';
import assert from 'node:assert/strict';
import type {readSourcePacks} from '../scripts/audit-content-fidelity.mjs';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {reviewedAtomicDirectSaveSource,lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {energyAblationResistances} from '../src/lib/rules/integration/spellshapes';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {areaSaveSpellRequest,shapedSaveSpellRequest,executeDirectSaveSpell,previewDirectSaveSpell,resumeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import type {Combatant,CombatEncounterData,DegreeOfSuccess} from '../src/types/pf2e';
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
 // Baseline fixture intentionally has no fortune resources; actual PC save
 // Hero Point choices are exercised by the dedicated native regression.
 const mixed=initializeCombatants([sheet,allySheet],mixedEncounter,[]).map(a=>a.sourceCharacterId===allySheet.id?{...a,heroPoints:0}:a);
 const mixedCaster=mixed.find(a=>a.sourceCharacterId===sheet.id)!;
 const ally=mixed.find(a=>a.sourceCharacterId===allySheet.id)!;
 assert.ok(mixedCaster&&ally);
 const mixedOption=buildCastOptions(mixedCaster).find(o=>o.kind==='prepared'&&o.spell.name===name&&o.defaultRank===1&&!o.bondedRecall)!;
 const mixedGeometry={...g,encounter:mixedEncounter,turnOwnerId:mixedCaster.id};
 const mixedSelection={...selection,actorId:mixedCaster.id,optionKey:mixedOption.key};
 const mixedRequest=areaSaveSpellRequest('g-friendly-fire',mixedSelection,{x:4,y:1},mixed,mixedOption.spell,mixedGeometry);
 assert.ok(mixedRequest);assert.ok(mixedRequest.targetIds.includes(ally.id));
 const mixedSnapshot=initialCombatantSnapshot(mixed);
 assert.ok(previewDirectSaveSpell(mixedSnapshot,mixedRequest,mixedGeometry).allowed,JSON.stringify(previewDirectSaveSpell(mixedSnapshot,mixedRequest,mixedGeometry)));
 const omitAlly={...mixedRequest,targetIds:mixedRequest.targetIds.filter(id=>id!==ally.id)};
 assert.equal(executeDirectSaveSpell(mixedSnapshot,omitAlly,0,mixedGeometry,noRoll).status,'rejected');
 const friendly=executeDirectSaveSpell(mixedSnapshot,mixedRequest,0,mixedGeometry,{next:()=>.025});
 assert.equal(friendly.status,'completed',JSON.stringify(friendly));
 const allyAfter=friendly.snapshot.state.find(a=>a.id===ally.id)!;
 assert.ok(allyAfter.currentHp<ally.currentHp,'Area damage must not exempt friendly creatures');
 assert.equal(friendly.snapshot.receipts[0].changes.filter(c=>c.type==='spell.debit').length,1);
 assert.ok(friendly.snapshot.receipts[0].events.some(e=>e.type==='damage.after'&&e.targetIds[0]===ally.id&&e.data.damageType==='fire'));
 assert.equal(executeDirectSaveSpell(friendly.snapshot,mixedRequest,0,mixedGeometry,noRoll).status,'replayed');
 const shielded=initialCombatantSnapshot(mixed.map(a=>a.id===ally.id?{...a,reactionAvailable:true,saves:{...a.saves,reflex:-10},conditions:[{name:'Magic Shield',value:5}]}:a));
 const reactGeometry={...mixedGeometry,defensiveWindows:true};
 const waiting=executeDirectSaveSpell(shielded,mixedRequest,0,reactGeometry,new SeededRandom(42));
 assert.equal(waiting.status,'pending',JSON.stringify(waiting));
 const prompt=pendingCombatPrompt(waiting.snapshot)!;
 const accept=combatPromptDecision(prompt,prompt.choices[0].id);
 const accepted=resumeDirectSaveSpell(waiting.snapshot,mixedRequest,accept,reactGeometry,new SeededRandom(1));
 const declined=resumeDirectSaveSpell(waiting.snapshot,mixedRequest,combatPromptDecision(prompt,null),reactGeometry,new SeededRandom(2));
 assert.equal(accepted.status,'completed',JSON.stringify(accepted));
 assert.equal(declined.status,'completed',JSON.stringify(declined));
 assert.equal(accepted.snapshot.state.find(a=>a.id===mixedCaster.id)?.actionsRemaining,1);
 assert.equal(accepted.snapshot.receipts[0].changes.filter(c=>c.type==='spell.debit').length,1);
 assert.equal(accepted.snapshot.state.find(a=>a.id===ally.id)?.reactionAvailable,false);
 assert.ok(accepted.snapshot.state.find(a=>a.id===ally.id)!.currentHp>=declined.snapshot.state.find(a=>a.id===ally.id)!.currentHp);
 assert.deepEqual(accepted.snapshot.state.filter(a=>a.side==='enemy'),declined.snapshot.state.filter(a=>a.side==='enemy'));
 assert.equal(resumeDirectSaveSpell(accepted.snapshot,mixedRequest,accept,reactGeometry,new SeededRandom(3)).status,'replayed');
 console.log('Independent rank-one Breathe Fire: exact area recipients, friendly fire, empty-area debit, shared damage, Shield reaction and replay.');

}


 // Published burst cantrip, including heightening and critical-failure
 // persistent damage. The origin corner touches four squares; both target
 // wolves are in the declared burst, the third is outside.
 {
 const id='spells:thAHF1zxNplLCJPO',name='Caustic Blast';
 const raw=source.find(r=>r.id===id);assert.ok(raw);
 assert.equal(raw.publication.title,'Pathfinder Player Core');
 assert.equal(raw.system.level.value,1);
 assert.ok(raw.system.traits.value.includes('cantrip'));
 assert.deepEqual(raw.system.defense.save,{basic:true,statistic:'reflex'});
 assert.equal(raw.system.time.value,'2');assert.equal(raw.system.range.value,'30 feet');
 assert.equal(raw.system.area.type,'burst');assert.equal(raw.system.area.value,5);
 const key=Object.keys(raw.system.damage)[0];
 assert.equal(raw.system.damage[key].formula,'1d8');assert.equal(raw.system.damage[key].type,'acid');
 assert.equal(raw.system.heightening.interval,2);assert.equal(raw.system.heightening.damage[key],'1d8');
 assert.match(raw.system.description.value,/critical failure, the creature also takes @Damage\[\(1\+floor\(\(@item\.rank -1\)\/2\)\)\[persistent,acid\]\] damage/);
 assert.match(raw.system.description.value,/persistent damage on a critical failure increases by 1/);
 assert.deepEqual(raw.system.rules,[]);
 for(const level of [1,3,5]){
  const draft=createRecommendedDraft('Wizard',level);
  const sheet=buildCharacterSheetFromDraft({...draft,attachCompanion:false,selectedCantrips:[name,...draft.selectedCantrips.filter(n=>n!==name)]});
  const encounter:CombatEncounterData={id:'g-burst-'+level,title:'Burst verification',subtitle:'Independent area geometry',description:'Pinned source and native wizard',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[
   instantiateCreature({compendiumId:wolf.id,id:'burst-wolf-a',spawnX:3,spawnY:2}),
   instantiateCreature({compendiumId:wolf.id,id:'burst-wolf-b',spawnX:4,spawnY:3}),
   instantiateCreature({compendiumId:wolf.id,id:'burst-outside',spawnX:6,spawnY:6})
  ]};
  const actors=initializeCombatants([sheet],encounter,[]),caster=actors.find(a=>a.side==='pc')!;
  const victims=actors.filter(a=>a.side==='enemy'&&a.x<5),outside=actors.find(a=>a.side==='enemy'&&a.x===6)!;
  assert.equal(victims.length,2);
  const option=buildCastOptions(caster).find(o=>o.kind==='cantrip'&&o.spell.name===name);assert.ok(option?.usable);
  const rank=Math.ceil(level/2),dice=rank===3?2:1;
  assert.equal(reviewedAtomicDirectSaveSource(option.spell,level),id);
  assert.equal(reviewedAtomicDirectSaveSource({...option.spell,areaRadiusFt:10},level),undefined);
  assert.equal(reviewedAtomicDirectSaveSource(option.spell),undefined);
  const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
  const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id};
  const snapshot=initialCombatantSnapshot(actors);
  const request=areaSaveSpellRequest('g-burst-cast-'+level,selection,{x:4,y:3},actors,option.spell,g);
  assert.ok(request);assert.deepEqual(request.targetIds,victims.map(v=>v.id));
  assert.ok(previewDirectSaveSpell(snapshot,request,g).allowed,JSON.stringify(previewDirectSaveSpell(snapshot,request,g)));
  const noRoll={next:()=>{throw Error('Invalid/replayed burst must not roll');}};
  assert.equal(executeDirectSaveSpell(snapshot,{...request,targetIds:[victims[0].id]},0,g,noRoll).status,'rejected');
  assert.equal(executeDirectSaveSpell(snapshot,{...request,choices:{...request.choices,aimX:11,aimY:11}},0,g,noRoll).status,'rejected');
  const dc=caster.spellcasters![option.casterIndex].spellDC;
  for(const [first,second] of [[1,20],[20,1],[10,10]]){
   const tape:number[]=[(first-.5)/20,...Array.from({length:dice},()=>1.5/8),(second-.5)/20];
   const result=executeDirectSaveSpell(snapshot,request,0,g,{next:()=>{const v=tape.shift();assert.ok(v!==undefined,'No additional damage rolls');return v;}});
   assert.equal(result.status,'completed',JSON.stringify(result));assert.equal(tape.length,0);
   const after=result.snapshot.state.find(a=>a.id===caster.id)!;
   assert.equal(after.actionsRemaining,1);assert.deepEqual(after.spellcasters,caster.spellcasters);
   for(const [index,v] of victims.entries()){
    const degree=expectedDegree(index===0?first:second,v.saves.reflex,dc),amount=dice*2;
    const damage=degree==='criticalFailure'?amount*2:degree==='failure'?amount:degree==='success'?Math.floor(amount/2):0;
    const target:Combatant=result.snapshot.state.find(a=>a.id===v.id)!;
    assert.equal(target.currentHp,v.currentHp-damage);
    const condition=target.conditions.find(k=>k.name==='Persistent Damage'&&k.damageType==='acid');
    if(degree==='criticalFailure')assert.equal(condition?.damageFormula,String(dice));
    else assert.equal(condition,undefined);
   }
   assert.equal(result.snapshot.state.find(a=>a.id===outside.id)?.currentHp,outside.currentHp);
   assert.equal(result.snapshot.receipts[0].changes.filter(c=>c.type==='spell.debit').length,1);
   assert.equal(executeDirectSaveSpell(result.snapshot,request,0,g,noRoll).status,'replayed');
  }
 }
 console.log('Independent Caustic Blast effective ranks 1–3: exact burst geometry, shared damage, persistent acid on critical failure, no slot cost, forged aim rejection and replay.');
 }

// Spellshapes composed natively with the cast they shape: Widen Spell turns
// Breathe Fire's 15-foot cone into 20 feet; Nonlethal Spell makes its damage nonlethal.
{
 const shapeFeat=(name:string)=>{const f=lookupCompendiumFeat(name)!;return {id:'feat:'+name,name,level:f.l,category:'Class' as const,publishedFeatSourceId:f.sourceId,summary:'',ruleStatus:'automated' as const};};
 const draft=createRecommendedDraft('Wizard',2);
 const base=buildCharacterSheetFromDraft({...draft,selectedRank1Spells:['Breathe Fire',...draft.selectedRank1Spells.filter(n=>n!=='Breathe Fire')],attachCompanion:false});
 const encounter:CombatEncounterData={id:'g-shape',title:'Spellshape',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[
  instantiateCreature({compendiumId:wolf.id,id:'shape-near',spawnX:2,spawnY:1}),
  instantiateCreature({compendiumId:wolf.id,id:'shape-far',spawnX:5,spawnY:1})]};
 const setup=(feats:string[])=>{
  const actors=initializeCombatants([{...base,feats:[...base.feats,...feats.map(shapeFeat)]}],encounter,[]).map(a=>a.side==='enemy'?{...a,currentHp:1}:a);
  const caster=actors.find(a=>a.side==='pc')!;
  const option=buildCastOptions(caster).find(o=>o.kind==='prepared'&&o.spell.name==='Breathe Fire'&&o.defaultRank===1&&!o.bondedRecall)!;
  const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id};
  return {actors,caster,option,g,selection:{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2 as const}};
 };
 const tape=()=>{const t=[.025,.025,.025,.5,.5];return {next:()=>t.shift()??.5};};
 const wide=setup(['Widen Spell']);
 const plain=areaSaveSpellRequest('g-plain',wide.selection,{x:5,y:1},wide.actors,wide.option.spell,wide.g);
 const farId=wide.actors.find(a=>a.side==='enemy'&&a.x===5)!.id;
 assert.ok(plain&&!plain.targetIds.includes(farId),'15-foot cone misses the far wolf');
 const widened=shapedSaveSpellRequest('g-widen',wide.selection,'widen',{aim:{x:5,y:1},state:wide.actors,spell:wide.option.spell,g:wide.g});
 assert.ok(widened?.targetIds.includes(farId),'Widen Spell reaches 20 feet '+JSON.stringify(widened?.targetIds));
 const snap=initialCombatantSnapshot(wide.actors);
 assert.ok(previewDirectSaveSpell(snap,widened!,wide.g).allowed,JSON.stringify(previewDirectSaveSpell(snap,widened!,wide.g)));
 const done=executeDirectSaveSpell(snap,widened!,0,wide.g,tape());
 assert.equal(done.status,'completed',JSON.stringify(done).slice(0,400));
 assert.equal(done.snapshot.state.find(a=>a.id===wide.caster.id)!.actionsRemaining,0,'shape action plus two-action cast');
 assert.ok(done.snapshot.receipts[0].changes.some(c=>c.type==='spell.spellshape-debit'));
 // An animist's Spiritual Expansion Spell is the same shape.
 const spirit=setup(['Spiritual Expansion Spell']);
 const expanded=shapedSaveSpellRequest('g-expand',spirit.selection,'widen',{aim:{x:5,y:1},state:spirit.actors,spell:spirit.option.spell,g:spirit.g})!;
 const grown=executeDirectSaveSpell(initialCombatantSnapshot(spirit.actors),expanded,0,spirit.g,tape());
 assert.equal(grown.status,'completed',JSON.stringify(grown).slice(0,400));
 assert.ok(grown.snapshot.state.find(a=>a.side==='enemy'&&a.x===5)!.defeated,'the far wolf is burned');
 // Without the feat, or with Reach Spell (cones have no range), the shape is refused.
 const none=setup([]);
 const unowned=shapedSaveSpellRequest('g-unowned',none.selection,'widen',{aim:{x:5,y:1},state:none.actors,spell:none.option.spell,g:none.g})!;
 assert.equal(previewDirectSaveSpell(initialCombatantSnapshot(none.actors),unowned,none.g).allowed,false);
 assert.equal(shapedSaveSpellRequest('g-reach',wide.selection,'reach',{aim:{x:5,y:1},state:wide.actors,spell:wide.option.spell,g:wide.g}),undefined);
 // Nonlethal Spell: the same cast knocks the wolves out instead of killing them.
 const soft=setup(['Nonlethal Spell']);
 const softRequest=shapedSaveSpellRequest('g-nonlethal',soft.selection,'nonlethal',{aim:{x:4,y:1},state:soft.actors,spell:soft.option.spell,g:soft.g})!;
 const lethalRequest=areaSaveSpellRequest('g-lethal',soft.selection,{x:4,y:1},soft.actors,soft.option.spell,soft.g)!;
 const softDone=executeDirectSaveSpell(initialCombatantSnapshot(soft.actors),softRequest,0,soft.g,tape());
 const hardDone=executeDirectSaveSpell(initialCombatantSnapshot(soft.actors),lethalRequest,0,soft.g,tape());
 assert.equal(softDone.status,'completed',JSON.stringify(softDone).slice(0,400));
 const near=(r:{snapshot:{state:readonly Combatant[]}})=>r.snapshot.state.find(a=>a.side==='enemy'&&a.x===2)!;
 assert.equal(near(softDone).currentHp,0);
 assert.notDeepEqual([near(softDone).defeated,near(softDone).conditions.map(c=>c.name).sort()],[near(hardDone).defeated,near(hardDone).conditions.map(c=>c.name).sort()],'nonlethal knockout differs from a lethal kill '+JSON.stringify([near(softDone).conditions,near(hardDone).conditions,near(hardDone).defeated]));
 // Energy Ablation: fire resistance equal to the spell's rank until the end of the caster's next turn.
 const ablate=setup(['Energy Ablation']);
 const ablateRequest=shapedSaveSpellRequest('g-ablate',ablate.selection,'energy-ablation',{aim:{x:4,y:1},state:ablate.actors,spell:ablate.option.spell,g:ablate.g})!;
 const ablated=executeDirectSaveSpell(initialCombatantSnapshot(ablate.actors),ablateRequest,0,ablate.g,tape());
 assert.equal(ablated.status,'completed',JSON.stringify(ablated).slice(0,400));
 const ablator=ablated.snapshot.state.find(a=>a.id===ablate.caster.id)!;
 assert.deepEqual(energyAblationResistances(ablator),[{type:'fire',value:1}]);
 assert.ok(shapedSaveSpellRequest('g-ablate-cold',ablate.selection,'energy-ablation:cold',{aim:{x:4,y:1},state:ablate.actors,spell:ablate.option.spell,g:ablate.g}));
 // Melodious Spell (bard): the cast gains subtle like Conceal Spell, and pays the shape action.
 const melody0=setup(['Melodious Spell']),melody={...melody0,actors:melody0.actors.map(a=>a.side==='pc'?{...a,level:4}:a)};
 const sung=shapedSaveSpellRequest('g-melody',melody.selection,'melodious',{aim:{x:4,y:1},state:melody.actors,spell:melody.option.spell,g:melody.g})!;
 assert.ok(sung,'Melodious Spell shapes the cast');
 const sungDone=executeDirectSaveSpell(initialCombatantSnapshot(melody.actors),sung,0,melody.g,tape());
 assert.equal(sungDone.status,'completed',JSON.stringify((sungDone as {issues?:unknown}).issues));
 assert.ok(sungDone.snapshot.receipts[0].changes.some(c=>c.type==='spell.spellshape-debit'));
 assert.equal(sungDone.snapshot.state.find(a=>a.id===melody.caster.id)!.actionsRemaining,0);
 assert.equal(shapedSaveSpellRequest('g-melody-none',none.selection,'melodious',{aim:{x:4,y:1},state:none.actors,spell:none.option.spell,g:none.g})&&previewDirectSaveSpell(initialCombatantSnapshot(none.actors),shapedSaveSpellRequest('g-melody-none',none.selection,'melodious',{aim:{x:4,y:1},state:none.actors,spell:none.option.spell,g:none.g})!,none.g).allowed,false);
 console.log('Native spellshapes: Widen Spell area, Nonlethal Spell knockout, Energy Ablation resistance, shape action debit, refusal without the feat or when the shape changes nothing.');
}

checkPublishedLineAndHeightenedCone(source,wolf,expectedDegree);
}
