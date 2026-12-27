import {RAW_RAIDER_CAMP_ENCOUNTER} from '../src/data/campaigns/starstone/sessionFourEncounterPart01';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import assert from 'node:assert/strict';
import {followupAbility} from '../src/lib/monsterRules';
import {instantiateCreature} from '../src/lib/bestiary';
import type {Combatant} from '../src/types/pf2e';
import {decideEnemyAction,buildTileMap} from '../src/lib/combatEngine';
import {initializeCombatants} from '../src/lib/combatEngine';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {finishStrikeDamage,applyStrikeChange} from '../src/lib/rules/integration/atomicStrike';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {strikePilotIssues,resolvePilotStrike} from '../src/lib/rules/integration/atomicStrike';
import {dockhandBottleDrawRequest} from '../src/lib/rules/integration/dockhandBottle';
import {heftCrateRequest,planHeftCrate} from '../src/lib/rules/integration/dockhandHeftCrate';
import {reviewedPackAttack,wolfKnockdownRequest} from '../src/lib/rules/integration/packAnimals';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {packSeekRequest,packSeekCandidates} from '../src/lib/rules/integration/packAnimalSeek';
import {carriedThrowStockIssue} from '../src/lib/rules/integration/dockhandBottle';
import {SCAVENGER_DAGGER_ID,SCAVENGER_MELEE_DAGGER_ID,reviewedScavengerDagger,carriedMeleeReady} from '../src/lib/rules/integration/dockhandBottle';
import {boneArmorTemplate,planBoneArmor} from '../src/lib/rules/integration/ruggedTravel';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import {applyHeftCrateChange} from '../src/lib/rules/integration/dockhandHeftCrate';
import {direWolfRootId,DIRE_WOLF_JAWS_ID,reviewedWolfJaws} from '../src/lib/rules/integration/packAnimals';
import { defenseActor, one, actionInstance } from './monster-rules.traits-defenses-and-source-facts.cases';
import { bottleTarget, bottleGeometry, crateEncounter, crateActor, crateChoice, crateTiles, crateGeometry } from './monster-rules.wisp-and-dockhand.cases';
import { guardTarget, pounceG } from './monster-rules.guard-watcher-and-stalker.cases';
import { packEncounter, packTiles, ruggedFight } from './monster-rules.pack-animals-and-orc.cases';


const daggerFight={...ruggedFight,id:'dagger-fight',gridWidth:16,gridHeight:2};
const daggerActor={...initializeCombatants([],daggerFight,[]).find(c=>c.side==='enemy')!,x:0,y:0,zFt:0,actionsRemaining:3};
const daggerTarget={...bottleTarget,x:2,y:0,zFt:0};
const daggerGeometry={...bottleGeometry,encounter:daggerFight,strike:{...bottleGeometry.strike,encounter:daggerFight,turnOwnerId:daggerActor.id}};
const meleeDagger=daggerActor.weapons.find(w=>w.id===SCAVENGER_MELEE_DAGGER_ID)!;
assert.equal(reviewedScavengerDagger(daggerActor)?.loaded,true);
assert.ok(carriedMeleeReady(daggerActor,meleeDagger));
assert.equal(decideEnemyAction(daggerActor,[daggerActor,daggerTarget],daggerFight,daggerGeometry.tileMap,1).weapon?.id,SCAVENGER_DAGGER_ID);
let daggerSnapshot=initialCombatantSnapshot([daggerActor,daggerTarget]);
for(let i=0;i<2;i++){
 const g={...daggerGeometry,strike:{...daggerGeometry.strike,round:i+1}};
 daggerSnapshot=initialCombatantSnapshot(daggerSnapshot.state.map(c=>c.id===daggerActor.id?{...c,actionsRemaining:3,attacksThisTurn:0}:c));
 if(i>0){
  const draw=dispatchCombatAction(daggerSnapshot,dockhandBottleDrawRequest('dagger-draw',daggerActor.id),0,g,{next:()=>0.5});
  assert.equal(draw.snapshot.receipts.at(-1)?.changes.filter(c=>c.type==='weapon.ready').length,1);
  assert.ok(draw.route.route==='resolver'&&draw.route.result.status==='completed',JSON.stringify(draw.route));
  assert.ok(carriedMeleeReady(draw.snapshot.state[0],meleeDagger));daggerSnapshot=draw.snapshot;
 }
 const thrown=dispatchCombatAction(daggerSnapshot,strikeRequest('dagger-throw-'+i,daggerActor.id,daggerTarget.id,SCAVENGER_DAGGER_ID),daggerSnapshot.revision,g,{next:()=>0});
 assert.ok(thrown.route.route==='resolver'&&thrown.route.result.status==='completed',JSON.stringify(thrown.route));
 assert.equal(thrown.snapshot.state[0].attacksThisTurn,1);
 assert.equal(thrown.snapshot.state[1].currentHp,daggerTarget.currentHp);
 assert.equal(carriedMeleeReady(thrown.snapshot.state[0],meleeDagger),false);
 daggerSnapshot=JSON.parse(JSON.stringify(thrown.snapshot));
}
const daggerEmpty={...daggerSnapshot.state[0],actionsRemaining:3,attacksThisTurn:0};
assert.ok(carriedThrowStockIssue(daggerEmpty,{encounterId:daggerFight.id,round:3},SCAVENGER_DAGGER_ID));
assert.ok(strikePilotIssues([daggerEmpty,{...daggerTarget,x:1}],daggerEmpty.id,daggerTarget.id,SCAVENGER_MELEE_DAGGER_ID,daggerGeometry.strike,'ordinary',1).length);
assert.equal(decideEnemyAction(daggerEmpty,[daggerEmpty,{...daggerTarget,x:1}],daggerFight,daggerGeometry.tileMap,3).weapon?.name,'Jaws');
console.log('Bone Scavenger dagger stock, shared held melee/throw state, exhaustion and jaws fallback passed.');

const armorActor={...daggerActor,currentHp:16,reactionAvailable:true};
const armorEnemy={...daggerActor,id:'armor-friendly',monsterSaveRoot:undefined,x:0,y:1,currentHp:30,maxHp:30,saves:{fortitude:0,reflex:0,will:0}};
const armorPc={...bottleTarget,id:'armor-pc',x:1,y:0,currentHp:30,maxHp:30,saves:{fortitude:0,reflex:0,will:0},conditions:[]};
const armorFar={...armorPc,id:'armor-far',x:3};
const armorState=[armorActor,armorEnemy,armorPc,armorFar];
assert.equal(boneArmorTemplate(armorActor),0);
assert.equal(boneArmorTemplate({...armorActor,monsterSaveRoot:undefined}),undefined);
assert.equal(boneArmorTemplate({...armorActor,abilities:[...armorActor.abilities!,...armorActor.abilities!]}),undefined);
const armorPlan=planBoneArmor(armorActor,armorState,buildTileMap([]))!;
assert.deepEqual(armorPlan.targets.map(x=>x.id),[armorEnemy.id,armorPc.id]);
assert.equal(planBoneArmor(armorActor,[armorActor,armorEnemy],buildTileMap([])),undefined);
const armorHit=(state:Combatant[],type:string,amount:number,roll:()=>number=()=>1)=>applyCombatDamage(state,{targetId:armorActor.id,rawDamage:amount,damageType:type,extra:{boneArmor:armorPlan}},armorPc.id,roll);
const armorTriggered=armorHit(armorState,'bludgeoning',2);
assert.equal(armorTriggered.state[0].currentHp,14);
assert.equal(armorTriggered.state[0].reactionAvailable,false);
assert.equal(armorTriggered.boneArmor?.hits.length,2);
assert.equal(armorTriggered.state.find(c=>c.id===armorPc.id)?.currentHp,26);
assert.equal(armorTriggered.state.find(c=>c.id===armorEnemy.id)?.currentHp,26);
assert.equal(armorTriggered.state.find(c=>c.id===armorFar.id)?.currentHp,30);
assert.equal(armorHit(armorState,'piercing',2).boneArmor,undefined);
assert.equal(armorHit(armorState,'bludgeoning',0).boneArmor,undefined);
assert.equal(armorHit(armorState,'bludgeoning',100).boneArmor,undefined);
assert.equal(armorHit(armorTriggered.state,'bludgeoning',2).boneArmor,undefined);
assert.equal(armorHit([{...armorActor,conditions:[{name:'Stunned',value:1}]},...armorState.slice(1)],'bludgeoning',2).boneArmor,undefined);
const armorStrike=finishStrikeDamage(armorState,actionInstance,{targetId:armorActor.id,damageType:'bludgeoning',packets:one('bludgeoning',2),persistent:[],critical:false,attackerId:armorPc.id,turnOwnerId:armorPc.id,boneArmor:armorPlan},new SeededRandom(42));
assert.deepEqual(applyStrikeChange(armorState,JSON.parse(JSON.stringify(armorStrike.changes[0]))),armorStrike.state);
assert.equal(armorStrike.events.filter(e=>e.actionId==='creature:bone-armor'&&e.type==='damage.after').length,2);
console.log('Bone Armor source, adjacency, friendly fire, reaction debit, damage trigger and native Strike replay passed.');

// Actual Session 4 Bonekeep placement, on a common raised surface.
// Merged familiars do not occupy a separately damageable position.
{
 const camp=initializeCombatants([],RAW_RAIDER_CAMP_ENCOUNTER,[]);
 const scav={...camp.find(c=>c.sourceEnemyId==='s4-camp-raider-1')!,x:10,y:10,zFt:5,currentHp:16,reactionAvailable:true};
 const pc={...armorPc,x:11,y:10,zFt:5};
 const merged={...pc,id:'merged-familiar',mergedFamiliar:true};
 const enemy={...armorEnemy,x:10,y:11,zFt:5};
 const raised=[scav,pc,merged,enemy];
 const plan=planBoneArmor(scav,raised,buildTileMap([]))!;
 assert.deepEqual(plan.targets.map(c=>c.id),[pc.id,enemy.id]);
 assert.equal(plan.zFt,5);
 const result=applyCombatDamage(raised,{targetId:scav.id,rawDamage:2,damageType:'bludgeoning',extra:{boneArmor:plan}},pc.id,()=>1);
 assert.equal(result.state[0].reactionAvailable,false);
 assert.equal(result.state[1].currentHp,26);
 assert.equal(result.state[2].currentHp,30);
 assert.equal(result.state[3].currentHp,26);
 assert.equal(planBoneArmor(scav,[scav,merged],buildTileMap([])),undefined);
}
console.log('Actual Session 4 Bonekeep Bone Armor: raised surface and merged familiar isolation passed.');

const armorSpellContext={originId:armorPc.id,targetId:armorActor.id,turnOwnerId:armorPc.id,fallbackDamageType:'bludgeoning',criticalDamage:false,magical:true,tileMap:buildTileMap([])};
const armorSpellOutcome={packets:one('bludgeoning',2),conditions:[],persistent:[]};
const armorSpellDice:number[]=[];
const armorSpell=settleSaveOutcome(armorState,armorSpellOutcome,armorSpellContext,sides=>{armorSpellDice.push(sides);return 1;});
assert.equal(armorSpell.state[0].currentHp,14);
assert.equal(armorSpell.state[0].reactionAvailable,false);
assert.equal(armorSpell.state.find(c=>c.id===armorPc.id)?.currentHp,26);
assert.deepEqual(armorSpellDice,[4,4,20,20]);
assert.deepEqual(JSON.parse(JSON.stringify(settleSaveOutcome(JSON.parse(JSON.stringify(armorState)),armorSpellOutcome,armorSpellContext,()=>1).state)),JSON.parse(JSON.stringify(armorSpell.state)));
assert.equal(settleSaveOutcome(armorState,armorSpellOutcome,{...armorSpellContext,tileMap:undefined},()=>1).state[0].reactionAvailable,true);
assert.equal(settleSaveOutcome(armorState,{...armorSpellOutcome,packets:one('bludgeoning',0)},armorSpellContext,()=>1).state[0].reactionAvailable,true);
console.log('Shared save damage Bone Armor geometry, zero damage and deterministic replay passed.');
// The registered compiled spell path must supply real geometry and publish
// the same reaction receipt and deterministic recipient saves.
{
 const [wizard]=initializeCombatants(createStarterRoster(2).filter(p=>p.id==='iconic-ezren'),daggerFight,[]).filter(c=>c.side==='pc');
 const spell=resolveSpellEntry('Telekinetic Projectile',0,'arcane',2);
 const caster:Combatant={...wizard,x:4,y:0,zFt:0,level:2,actionsRemaining:3,attacksThisTurn:0,heroPoints:0,spellcasters:wizard.spellcasters!.map(sc=>({...sc,spells:[spell]}))};
 const option=buildCastOptions(caster).find(o=>o.usable&&o.spell.name===spell.name)!;
 assert.ok(option);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const,programChoice:'bludgeoning'};
 const scene={...daggerGeometry.strike,turnOwnerId:caster.id};
 const castState=initialCombatantSnapshot([{...armorActor,ac:10,currentHp:100,maxHp:100},armorPc,armorEnemy,armorFar,caster]);
 const request=compiledEffectSpellRequest('bone-armor-spell-attack',selection,armorActor.id);
 let rolls=0;
 const cast=executeCompiledEffectSpell(castState,request,0,scene,{next:()=>rolls++===0?.999:0});
 assert.equal(cast.status,'completed',JSON.stringify(cast.status==='rejected'?cast.issues:cast.status));
 const after=cast.snapshot.state;
 assert.equal(after.find(c=>c.id===armorActor.id)?.reactionAvailable,false);
 assert.equal(after.find(c=>c.id===armorPc.id)?.currentHp,26);
 assert.equal(after.find(c=>c.id===armorEnemy.id)?.currentHp,26);
 assert.equal(after.find(c=>c.id===armorFar.id)?.currentHp,30);
 assert.equal(cast.snapshot.receipts.at(-1)?.events.filter(e=>e.actionId==='creature:bone-armor'&&e.type==='damage.after').length,2);
}


// Native Heft Crate friendly fire can trigger the exact published Bone Armor.
// defenseActor fixtures reuse placement id 'test'; instantiate a distinct real placement.
const crateArmorEncounter={...crateEncounter,enemies:[...crateEncounter.enemies,instantiateCreature({compendiumId:armorActor.monsterSaveRoot!.parentId,id:'crate-bone-scavenger',spawnX:2,spawnY:2})]};
const crateArmor={...initializeCombatants([],crateArmorEncounter,[]).find(c=>c.sourceEnemyId==='crate-bone-scavenger')!,x:2,y:2,zFt:0,currentHp:30,maxHp:30,reactionAvailable:true,saves:{fortitude:0,reflex:0,will:0}};
const crateArmorGeometry={...crateGeometry,encounter:crateArmorEncounter,strike:{...crateGeometry.strike,encounter:crateArmorEncounter}};
const crateArmorPc={...armorPc,x:3,y:3,zFt:0};
const crateArmorState=[crateActor,crateArmor,crateArmorPc];
assert.equal(new Set(crateArmorState.map(c=>c.id)).size,crateArmorState.length);
assert.ok(planBoneArmor(crateArmor,crateArmorState,planHeftCrate(crateActor,crateArmorState,crateArmorEncounter,crateTiles,crateChoice)!.impactTiles));
const crateArmorInitial=initialCombatantSnapshot(crateArmorState);
const crateArmorRequest=heftCrateRequest('heft-bone-armor',crateActor.id,crateChoice);
const crateArmorResult=dispatchCombatAction(crateArmorInitial,crateArmorRequest,0,crateArmorGeometry,{next:()=>0.25});
assert.ok(crateArmorResult.route.route==='resolver'&&crateArmorResult.route.result.status==='completed',JSON.stringify(crateArmorResult.route));
const crateArmorReceipt=crateArmorResult.snapshot.receipts[0];
assert.equal(crateArmorResult.snapshot.state.find(c=>c.id===crateActor.id)?.actionsRemaining,1);
assert.equal(crateArmorResult.snapshot.state.find(c=>c.id===crateArmor.id)?.reactionAvailable,false);
assert.equal(crateArmorResult.snapshot.state.find(c=>c.id===crateArmor.id)?.currentHp,26);
assert.equal(crateArmorResult.snapshot.state.find(c=>c.id===crateArmorPc.id)?.currentHp,22);
const crateArmorChanges=crateArmorReceipt.changes.filter(c=>c.type==='dockhand.crate-damage');
assert.equal(crateArmorChanges.length,1,'adjacent PC outside the crate burst takes reaction damage only');
assert.ok(crateArmorChanges[0].data.boneArmor);
const replayedCrateArmor=applyHeftCrateChange(crateArmorState,JSON.parse(JSON.stringify(crateArmorChanges[0])));
for(const id of [crateArmor.id,crateArmorPc.id])assert.deepEqual(JSON.parse(JSON.stringify(replayedCrateArmor.find(c=>c.id===id))),JSON.parse(JSON.stringify(crateArmorResult.snapshot.state.find(c=>c.id===id))));
assert.equal(crateArmorReceipt.events.filter(e=>e.actionId==='creature:bone-armor'&&e.type==='damage.after').length,2);
assert.deepEqual(dispatchCombatAction(crateArmorResult.snapshot,crateArmorRequest,0,crateArmorGeometry,{next:()=>0}).snapshot,crateArmorResult.snapshot);
const spentArmorState=initialCombatantSnapshot([crateActor,{...crateArmor,reactionAvailable:false},crateArmorPc]);
const spentArmorResult=dispatchCombatAction(spentArmorState,heftCrateRequest('heft-spent-armor',crateActor.id,crateChoice),0,crateArmorGeometry,{next:()=>0.25});
assert.equal(spentArmorResult.snapshot.state.find(c=>c.id===crateArmorPc.id)?.currentHp,30);
console.log('Heft Crate Bone Armor friendly fire, one payment, reaction events, replay and spent reaction passed.');

export const direEncounter={...packEncounter,enemies:[instantiateCreature({compendiumId:direWolfRootId,id:'dire-wolf',spawnX:1,spawnY:1})]};
export const dire={...initializeCombatants([],direEncounter,[]).find(c=>c.sourceEnemyId==='dire-wolf')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0};
const direJaws=dire.weapons.find(w=>w.id===DIRE_WOLF_JAWS_ID)!;
assert.equal(dire.size,'Large');assert.equal(direJaws.reachFt,10);assert.ok(reviewedWolfJaws(dire,direJaws));assert.ok(reviewedPackAttack(dire));
assert.equal(reviewedWolfJaws({...dire,monsterSaveRoot:undefined},direJaws),false);
assert.equal(reviewedWolfJaws(dire,{...direJaws,attackEffects:['knockdown']}),false);
export const direPrey={...guardTarget,id:'dire-prey',x:4,y:1,zFt:0,currentHp:100,maxHp:100,reactionAvailable:false,conditions:[]};
const direAlly1={...defenseActor('Wolf'),id:'dire-ally-1',x:4,y:2,zFt:0};
const direAlly2={...direAlly1,id:'dire-ally-2',x:5,y:1};
const direState=[dire,direPrey,direAlly1,direAlly2];
export const direG={encounter:direEncounter,tileMap:packTiles,strike:{...pounceG.strike,encounter:direEncounter,tileMap:packTiles,turnOwnerId:dire.id}};
const direDamage=(state:Combatant[],actor:Combatant,critical=false)=>planStrikeDamage(actor,direPrey,direJaws,state,1,critical,false,false,{tileMap:packTiles},sides=>sides);
const soloDire=direDamage(direState.slice(0,3),dire),packedDire=direDamage(direState,dire);
assert.equal(packedDire.baseDmg-soloDire.baseDmg,6);assert.equal(packedDire.precisionDmg,soloDire.precisionDmg);assert.equal(direDamage(direState,dire,true).baseDmg,2*packedDire.baseDmg);
const unownedDire={...dire,monsterSaveRoot:undefined};assert.equal(direDamage([unownedDire,...direState.slice(1)],unownedDire).baseDmg,soloDire.baseDmg);
const direBitten=dispatchCombatAction(initialCombatantSnapshot(direState),strikeRequest('dire-bite',dire.id,direPrey.id,direJaws.id),0,direG,{next:()=>0.99});
assert.ok(direBitten.route.route==='resolver'&&direBitten.route.result.status==='completed',JSON.stringify(direBitten.route));
const direAfter=direBitten.snapshot.state.find(c=>c.id===dire.id)!;
assert.equal(direAfter.actionsRemaining,2);assert.equal(direAfter.attacksThisTurn,1);assert.equal(followupAbility(direAfter,direPrey,direJaws),'knockdown');
assert.equal(decideEnemyAction(direAfter,direBitten.snapshot.state,direEncounter,packTiles,1,[],[],direG).followup,'knockdown');
// An activity's next subordinate Strike can fail its concealment check before
// strike.check exists. The earlier hit must not leak into Grab/Knockdown/Push.
{
 const concealed=direBitten.snapshot.state.map(c=>c.id===direPrey.id?{...c,conditions:[...c.conditions,{name:'Concealed' as const}]}:c);
 const child={id:'dire-flat-miss',rootId:'multi-strike',parentId:'multi-strike',actorId:dire.id,actionId:'basic:strike',mode:'subordinate' as const};
 const miss=resolvePilotStrike(concealed,child,direPrey.id,direJaws.id,direG.strike,{next:()=>0},{mapOverride:direAfter.attacksThisTurn});
 assert.ok(miss.events.some(e=>e.type==='check.after'&&e.data.kind==='flat'&&e.data.success===false));
 assert.equal(miss.state.find(c=>c.id===dire.id)?.lastStrikeHit,undefined);
 const denied=dispatchCombatAction(initialCombatantSnapshot(miss.state),wolfKnockdownRequest('dire-stale-knockdown',dire.id,direPrey.id),0,direG,{next:()=>{throw Error('Stale followup rolled');}});
 assert.ok(denied.route.route!=='resolver'||denied.route.result.status!=='completed');
 let replay=concealed;
 for(const change of miss.changes)replay=applyStrikeChange(replay,change,undefined,undefined,direG.strike);
 assert.deepEqual(replay,miss.state,'failed visibility check and hit invalidation must replay');
}
const direTrip=dispatchCombatAction(direBitten.snapshot,wolfKnockdownRequest('dire-knockdown',dire.id,direPrey.id),direBitten.snapshot.revision,direG,{next:()=>0.99});
assert.ok(direTrip.route.route==='resolver'&&direTrip.route.result.status==='completed',JSON.stringify(direTrip.route));
assert.equal(direTrip.snapshot.state.find(c=>c.id===dire.id)?.actionsRemaining,1);assert.equal(direTrip.snapshot.state.find(c=>c.id===dire.id)?.attacksThisTurn,1);assert.ok(direTrip.snapshot.state.find(c=>c.id===direPrey.id)?.conditions.some(c=>c.name==='Prone'));
const direHidden:Combatant={...direPrey,x:5,y:1,skills:{...direPrey.skills,stealth:0},conditions:[{name:'Undetected',vsId:dire.id}]};
const direDarkEncounter={...direEncounter,ambientLight:'dark' as const};const direDark={...direG,encounter:direDarkEncounter,strike:{...direG.strike,encounter:direDarkEncounter,lightSources:[],darknessZones:[]}};
assert.equal(packSeekCandidates(dire,[dire,direHidden],direDark.strike)[0]?.precise,false,'15 feet from nearest occupied square');
assert.equal(packSeekCandidates(dire,[dire,{...direHidden,x:6}],direDark.strike).length,0);
const direSeek=dispatchCombatAction(initialCombatantSnapshot([dire,direHidden]),packSeekRequest('dire-seek',dire.id),0,direDark,{next:()=>0.99});assert.ok(direSeek.route.route==='resolver'&&direSeek.route.result.status==='completed');assert.equal(direSeek.snapshot.state.find(c=>c.id===direHidden.id)?.conditions.find(c=>c.vsId===dire.id)?.name,'Hidden');
console.log('Dire Wolf exact-source Large jaws, 1d6 Pack Attack, native Knockdown and footprint-aware scent Seek passed.');
