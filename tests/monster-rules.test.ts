import './monster-rules.template-admission.cases';
import './monster-rules.innate-save-spells.cases';
import './monster-rules.creature-spellcasting.cases';
// Ordered regression suite. Keep this entry point for existing workflows.
import './monster-rules.traits-defenses-and-source-facts.cases';
import './monster-rules.shadow-and-wisp.cases';
import './monster-rules.wisp-and-dockhand.cases';
import './monster-rules.guard-watcher-and-stalker.cases';
import './monster-rules.pack-animals-and-orc.cases';
import './monster-rules.scavenger-and-dire-wolf.cases';
import './monster-rules.clockwork-sedacthy-and-grab.cases';
import './monster-rules.holds-constrict-and-moray.cases';
import './monster-rules.published-constrict.cases';

import assert from 'node:assert/strict';
import type {Combatant,EnemyAbility} from '../src/types/pf2e';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {defenseEncounter} from './monster-rules.traits-defenses-and-source-facts.cases';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {authoredMonsterSaveId,bindPublishedMonsterSave,routePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {reviewedSaveAbilityRequest} from '../src/lib/rules/integration/reviewedSaveAbility';
import {abilityGreenlightIssues} from '../src/lib/rules/integration/abilityGreenlight';

const authoredAbilities:EnemyAbility[]=[
 {name:'Consortium Taunt',description:'Will DC 14 or Frightened 1; once per target per encounter.',type:'debuff',actions:1,rangeFt:30,saveType:'will',dc:14,conditionApplied:{name:'Frightened',value:1},oncePerTargetPerEncounter:true},
 {name:'Dissonant Hex',description:'Will DC 13 or Sickened 1; once per target per encounter.',type:'debuff',actions:1,rangeFt:30,saveType:'will',dc:13,conditionApplied:{name:'Sickened',value:1},oncePerTargetPerEncounter:true},
 {name:'Incendiary Splash',description:'Basic Reflex DC 13, 1d4 fire, persistent 1 fire on failure; two uses per encounter.',type:'aoe',actions:2,rangeFt:25,areaShape:'burst',areaRadiusFt:10,saveType:'reflex',dc:13,damageFormula:'1d4',damageType:'fire',persistentDamage:{formula:'1',type:'fire'},frequency:{kind:'scope',scope:'encounter',limit:2}},
];
for(const ab of authoredAbilities){
 const fixture=defenseEncounter('Guard');
 const placed={...fixture.enemies[0],compendiumId:undefined,sourceBook:undefined,manualReview:undefined,level:-1,id:'authored',abilities:[ab],spawnX:0,spawnY:3};
 const enc={...fixture,id:'authored-save-fixture',enemies:[placed]};
 const actor=initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!;
 const g={encounter:enc,tileMap:buildTileMap([]),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true};
 const id=authoredMonsterSaveId(placed.id,0);
 assert.ok(bindPublishedMonsterSave(actor,id,g),ab.name+' exact source');
 assert.equal(bindPublishedMonsterSave({...actor,abilities:[{...ab,dc:99}]},id,g),undefined);
 assert.deepEqual(abilityGreenlightIssues(actor,actor.abilities![0],enc),[],ab.name);
 const victim={id:'authored-save-target',name:'Target',side:'pc',x:4,y:3,zFt:0,level:2,actionsRemaining:3,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:30,reflex:-10,will:30}} as unknown as Combatant;
 let snapshot=initialCombatantSnapshot([actor,victim]);
 const choice=ab.type==='aoe'?{kind:'area' as const,aim:{x:4,y:3}}:{kind:'direct' as const,targetId:victim.id};
 const limit=ab.oncePerTargetPerEncounter?1:2;
 for(let i=0;i<limit;i++){
  const routed=routePublishedMonsterSave(snapshot,reviewedSaveAbilityRequest('authored-use-'+i,actor.id,id,choice),g,{next:()=>0.5});
  assert.ok(routed.kind==='native'&&routed.result.status==='completed',ab.name+' native execution');
  if(routed.kind!=='native'||routed.result.status!=='completed')throw Error('Ability did not settle');
  assert.equal(routed.result.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,3-Number(ab.actions));
  snapshot={...routed.result.snapshot,state:routed.result.snapshot.state.map(c=>c.id===actor.id?{...c,actionsRemaining:3}:c)};
 }
 assert.equal(routePublishedMonsterSave(snapshot,reviewedSaveAbilityRequest('authored-over-limit',actor.id,id,choice),g,{next:()=>0.5}).kind,'unsupported',ab.name+' limit survives a successful save / multiple uses');
}
console.log('Authored enemy native save activities and scoped resources passed.');

// The last missing requirements on the actual Session 1 construct are its
// physical resistance and bludgeoning weakness; both must settle together.
import {AZLANTI_SANCTUM_ENCOUNTER} from '../src/data/campaigns/starstone/sessionOneEncounters';
import {authoredDefenseGreenlight} from '../src/lib/rules/integration/enemyDefenseGreenlight';
{
 const enc=AZLANTI_SANCTUM_ENCOUNTER,placed=enc.enemies.find(e=>e.id==='resonance-construct')!;
 const actor=initializeCombatants([],enc,[]).find(c=>c.sourceEnemyId===placed.id)!;
 assert.ok(actor);
 assert.deepEqual(authoredDefenseGreenlight(placed,actor),[
  {occurrence:'resistances:0',type:'physical',value:3},
  {occurrence:'weaknesses:0',type:'bludgeoning',value:3},
 ]);
 assert.deepEqual(authoredDefenseGreenlight(placed,{...actor,resistances:[]}),[{occurrence:'weaknesses:0',type:'bludgeoning',value:3}]);
}
// Authored plain-string immunities: every facet (damage type, persistent
// damage, condition, effect trait) is blocked by the shared owners.
// Published enemy senses and Speeds: low-light vision, scent and a published
// climb Speed are proven through the shared visibility, Seek and movement owners.
import {LANTERN_ALLEY_AMBUSH_ENCOUNTER} from '../src/data/campaigns/starstone/sessionTwoEncounterPart01';
import {publishedEnemyGreenlight} from '../src/lib/rules/integration/enemyPublishedGreenlight';
{
 const rat=initializeCombatants([],LANTERN_ALLEY_AMBUSH_ENCOUNTER,[]).find(c=>c.sourceEnemyId==='s2-alley-rat-1')!;
 const ratPlacement=LANTERN_ALLEY_AMBUSH_ENCOUNTER.enemies.find(e=>e.id==='s2-alley-rat-1')!;
 assert.deepEqual(publishedEnemyGreenlight(ratPlacement,rat,LANTERN_ALLEY_AMBUSH_ENCOUNTER),[
  {domain:'senses',occurrence:'sense:0',type:'low-light-vision'},
  {domain:'senses',occurrence:'sense:1',type:'scent'},
  {domain:'movement',type:'climb',value:10},
 ]);
 assert.deepEqual(publishedEnemyGreenlight(ratPlacement,{...rat,monsterSaveRoot:undefined},LANTERN_ALLEY_AMBUSH_ENCOUNTER),[{domain:'senses',occurrence:'sense:0',type:'low-light-vision'}],'scent and climb need the owned source');
}
// Published Void Healing: shared HP transitions, vital spell polarity and the
// native Heal/Harm physiology programs.
import {SUNKEN_LANTERN_CLIMAX_ENCOUNTER as CELLAR_CLIMAX} from '../src/data/campaigns/starstone/sessionTwoEncounterPart02';
import {passiveVitalityGreenlightIssues} from '../src/lib/rules/integration/passiveVitalityGreenlight';
{
 const skeleton=initializeCombatants([],CELLAR_CLIMAX,[]).find(c=>c.sourceEnemyId==='s2-cutthroat-skeleton')!;
 const voidHealing=skeleton.abilities!.find(a=>a.name==='Void Healing')!;
 assert.deepEqual(passiveVitalityGreenlightIssues(skeleton,voidHealing,CELLAR_CLIMAX),[]);
 assert.notDeepEqual(passiveVitalityGreenlightIssues({...skeleton,voidHealing:false},voidHealing,CELLAR_CLIMAX),[]);
}
import {SUNKEN_LANTERN_CLIMAX_ENCOUNTER} from '../src/data/campaigns/starstone/sessionTwoEncounterPart02';
{
 const enc=SUNKEN_LANTERN_CLIMAX_ENCOUNTER,placed=enc.enemies.find(e=>e.id==='s2-vaelen-specter')!;
 const actor=initializeCombatants([],enc,[]).find(c=>c.sourceEnemyId===placed.id)!;
 const immunities=(a:Combatant)=>authoredDefenseGreenlight(placed,a).filter(e=>e.occurrence.startsWith('immunities'));
 assert.deepEqual(immunities(actor),[
  {occurrence:'immunities:0',type:'poison'},
  {occurrence:'immunities:1',type:'disease'},
  {occurrence:'immunities:2',type:'paralyzed'},
 ]);
 assert.deepEqual(immunities({...actor,immunities:['poison','disease']}),[{occurrence:'immunities:0',type:'poison'},{occurrence:'immunities:1',type:'disease'}]);
 assert.deepEqual(authoredDefenseGreenlight({...placed,immunities:['precision']},{...actor,immunities:['precision']}).filter(e=>e.occurrence.startsWith('immunities')),[{occurrence:'immunities:0',type:'precision'}],'precision immunity prevents the precision packet');
}


// A redundant mindless trait must not mask proof of a printed mental row.
import {VAULT_CLIMAX_ENCOUNTER as CLOCKWORK_VAULT} from '../src/data/campaigns/starstone/sessionThreeEncounters';
import {explicitEffectTraitImmunities} from '../src/lib/rules/integration/creatureImmunity';
{
 const placement=CLOCKWORK_VAULT.enemies.find(e=>e.id==='s3-vault-warden')!;
 const actor=initializeCombatants([],CLOCKWORK_VAULT,[]).find(c=>c.sourceEnemyId===placement.id)!;
 assert.ok(authoredDefenseGreenlight(placement,actor).some(e=>e.occurrence==='immunities:0'&&e.type==='mental'));
 const withoutRow={...actor,immunities:actor.immunities?.filter(i=>i!=='mental')};
 assert.ok(explicitEffectTraitImmunities(withoutRow,['mental']).includes('mindless'));
 assert.ok(!authoredDefenseGreenlight(placement,withoutRow).some(e=>e.occurrence==='immunities:0'));
}

import './monster-rules.standalone-throws.cases';

import {S6_FOGFEN_AMBUSH_ENCOUNTER} from '../src/data/campaigns/starstone/sessionSixEncounters';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {executeEndTurn,endTurnRequest} from '../src/lib/rules/integration/nativeTurnBoundary';
import type {DarknessZone} from '../src/types/pf2e';
const fogfenActors=initializeCombatants([],S6_FOGFEN_AMBUSH_ENCOUNTER,[]).filter(c=>c.sourceEnemyId?.startsWith('s6-marsh-mandragora'));
assert.equal(fogfenActors.length,2);
const [fogfenFirst,fogfenSecond]=fogfenActors;
assert.ok(fogfenSecond.monsterSaveRoot);
const fogfenDark:DarknessZone={id:'magical-darkness',x:fogfenSecond.x,y:fogfenSecond.y,radiusFt:5,level:'dark'};
const fogfenTurn=(zones:DarknessZone[],target:Combatant=fogfenSecond)=>{
 const auraGeometry={encounter:{...S6_FOGFEN_AMBUSH_ENCOUNTER,ambientLight:'dark' as const},lightSources:[],darknessZones:zones};
 return settleTurnBoundary([fogfenFirst,target],fogfenFirst.id,1,new Set([fogfenFirst.id]),{auraGeometry}).state.find(c=>c.id===target.id)!;
};
const fogfenSlowed=fogfenTurn([fogfenDark]);
assert.equal(fogfenSlowed.actionsRemaining,2);
assert.ok(fogfenSlowed.reactionAvailable);
assert.ok(fogfenSlowed.conditions.some(c=>c.name==='Slowed'&&c.value===1&&c.expiresOnId===fogfenSecond.id&&c.expiresAt==='end'));
assert.equal(fogfenTurn([]).actionsRemaining,3,'ordinary darkness is not supernatural');
assert.equal(fogfenTurn([{...fogfenDark,level:'dim'}]).actionsRemaining,3);
assert.equal(fogfenTurn([{...fogfenDark,x:fogfenDark.x+10}]).actionsRemaining,3);
assert.equal(fogfenTurn([fogfenDark],{...fogfenSecond,abilities:[]}).actionsRemaining,3);
assert.equal(fogfenTurn([fogfenDark],{...fogfenSecond,conditions:[...fogfenSecond.conditions,{name:'Slowed',value:2,sourceId:'other'}]}).actionsRemaining,1);
const darkAura={encounter:S6_FOGFEN_AMBUSH_ENCOUNTER,lightSources:[],darknessZones:[fogfenDark]};
const nativeFogfen=executeEndTurn(initialCombatantSnapshot([fogfenFirst,fogfenSecond]),endTurnRequest('fogfen-darkness',fogfenFirst.id),{turnOwnerId:fogfenFirst.id,round:1,auraGeometry:darkAura},0,{next:()=>0.5});
assert.equal(nativeFogfen.status,'completed');
assert.equal(nativeFogfen.snapshot.state.find(c=>c.id===fogfenSecond.id)?.actionsRemaining,2);
const afterFogfen=settleTurnBoundary([fogfenFirst,fogfenSlowed],fogfenSecond.id,1,new Set([fogfenSecond.id]),{auraGeometry:darkAura});
assert.ok(!afterFogfen.state.find(c=>c.id===fogfenSecond.id)?.conditions.some(c=>c.applicationId==='pathfinder-monster-core-2:V96EY8vLy7alnun9/item:uQFiXxjHXOCxLHe8'));
console.log('Campaign Mandragora supernatural darkness: live turn recovery and expiration passed.');

import {publishedBloodScentAcuity,publishedBloodScentRange} from '../src/lib/rules/integration/publishedSenseSource';
import {packSeekCandidates} from '../src/lib/rules/integration/packAnimalSeek';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
const bloodObserver={...fogfenFirst,x:1,y:1,zFt:0,conditions:[{name:'Blinded' as const}],actionsRemaining:3};
const bloodTarget={...fogfenSecond,id:'blood-target',side:'pc' as const,x:2,y:1,zFt:0,traits:['humanoid'],className:'Sorcerer',conditions:[],skills:{stealth:0}};
const bloodGeometry={encounter:{...S6_FOGFEN_AMBUSH_ENCOUNTER,ambientLight:'dark' as const},tileMap:buildTileMap([]),lightSources:[],darknessZones:[],round:1,turnOwnerId:bloodObserver.id,defensiveWindows:true,outcomeWindows:true};
assert.equal(publishedBloodScentRange(bloodObserver),30);
assert.equal(publishedBloodScentAcuity(bloodObserver,bloodTarget),'precise');
const ordinaryBlood={...bloodTarget,className:'Fighter'};
assert.equal(publishedBloodScentAcuity(bloodObserver,ordinaryBlood),'imprecise');
assert.equal(publishedBloodScentAcuity(bloodObserver,{...ordinaryBlood,traits:['fey']}),'precise');
assert.equal(publishedBloodScentAcuity(bloodObserver,{...bloodTarget,traits:['construct']}),undefined);
assert.equal(publishedBloodScentRange({...bloodObserver,abilities:[]}),undefined);
const bloodVisibility=(t:Combatant)=>getTargetVisibilityState(bloodObserver,t,bloodGeometry.encounter,bloodGeometry.tileMap,[],[]).state;
assert.equal(bloodVisibility(bloodTarget),'observed');
assert.equal(bloodVisibility(ordinaryBlood),'hidden');
assert.equal(bloodVisibility({...bloodTarget,x:9}),'hidden');
const bloodSeek=(t:Combatant)=>{const hidden={...t,conditions:[{name:'Undetected' as const,vsId:bloodObserver.id}]};return packSeekCandidates(bloodObserver,[bloodObserver,hidden],bloodGeometry);};
assert.equal(bloodSeek(bloodTarget)[0]?.precise,true);
assert.equal(bloodSeek(ordinaryBlood)[0]?.precise,false);
assert.equal(bloodSeek({...bloodTarget,traits:['construct']}).length,0);
console.log('Campaign Mandragora blood scent: target acuity, visibility and Seek passed.');

import {bloodDrainRequest,chooseBloodDrain} from '../src/lib/rules/integration/monsterConstrict';
import {dispatchCombatAction,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
import {BLOOD_DRAIN_APPLICATION} from '../src/lib/rules/integration/heldDamageDefinitions';
const drainActor={...fogfenFirst,x:1,y:1,zFt:0,actionsRemaining:3,conditions:[]};
const drainVictim={id:'drain-victim',name:'Sorcerer',side:'pc',className:'Sorcerer',traits:['humanoid'],x:2,y:1,zFt:0,size:'Medium',level:4,currentHp:100,maxHp:100,tempHp:0,conditions:[{name:'Grabbed',sourceId:drainActor.id,expiresOnId:drainActor.id,expiresAt:'end',durationRounds:2}],weapons:[],actionsRemaining:3,attacksThisTurn:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:10,reflex:10,will:10},skills:{}} as unknown as Combatant;
const drainArena={...S6_FOGFEN_AMBUSH_ENCOUNTER,gridWidth:8,gridHeight:8,terrainTiles:[]};
const drainTiles=buildTileMap([]),drainStrike={encounter:drainArena,tileMap:drainTiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:drainActor.id,defensiveWindows:true,outcomeWindows:true};
const drainG={encounter:drainArena,tileMap:drainTiles,strike:drainStrike};
assert.equal(chooseBloodDrain(drainActor,[drainActor,drainVictim],drainStrike),drainVictim.id);
assert.equal(chooseBloodDrain(drainActor,[drainActor,{...drainVictim,conditions:[]}],drainStrike),undefined);
const drain=dispatchCombatAction(initialCombatantSnapshot([drainActor,drainVictim]),bloodDrainRequest('native-blood-drain',drainActor.id,drainVictim.id),0,drainG,{next:()=>0.45});
assert.ok(drain.route.route==='resolver'&&drain.route.result.status==='completed',JSON.stringify(drain.route));
const drainAfter=drain.snapshot.state.find(c=>c.id===drainVictim.id)!;
const drainOrigin=drain.snapshot.state.find(c=>c.id===drainActor.id)!;
assert.equal(drainOrigin.actionsRemaining,2);
assert.equal(drainOrigin.attacksThisTurn,drainActor.attacksThisTurn);
assert.equal(drainOrigin.tempHp,6);
assert.equal(drainOrigin.temporaryHpTurnDuration?.remaining,10);
assert.equal(drainAfter.currentHp,90);
assert.ok(drainAfter.conditions.some(c=>c.name==='Drained'&&c.applicationId===BLOOD_DRAIN_APPLICATION));
const drainHealed=applyCombatHealing(drain.snapshot.state,drainVictim.id,1).state.find(c=>c.id===drainVictim.id)!;
assert.equal(drainHealed.currentHp,91);
assert.ok(!drainHealed.conditions.some(c=>c.name==='Drained'));
console.log('Campaign Mandragora Blood Drain: held target, basic save, temporary HP and healing removal passed.');
import './monster-rules.enemy-strike-riders.cases';

import './monster-rules.mandragora-shriek.cases';

import './monster-rules.clinging-attachment.cases';

import './monster-rules.grindylow-reaction.cases';
import './monster-rules.grindylow-jet.cases';

import './monster-rules.pyrophobia.cases';

import './monster-rules.water-vortex.cases';

import './monster-rules.steal-shadow.cases';

import './monster-rules.visual-save-activities.cases';

import './monster-rules.published-damage-passives.cases';

import './monster-rules.drench.cases';

import './monster-rules.wriggling-rush.cases';

import './monster-rules.precise-surface-senses.cases';

import './monster-rules.swim-together.cases';

import './monster-rules.poison-tooth.cases';
import './monster-rules.solo-bosses-and-warden.cases';
import './monster-rules.fort-guards-and-fiends.cases';
import './monster-rules.water-fire-and-larvae.cases';

import {PUDDLES_DOCKS_ENCOUNTER} from '../src/data/campaigns/starstone/sessionOneEncounterPart02';
import {strikeGreenlightIssues} from '../src/lib/rules/integration/strikeGreenlight';
import {instantiateCreature} from '../src/lib/bestiary';
import {publishedPhysicalThrowBinding,publishedPhysicalThrowPlacementIssue} from '../src/lib/rules/integration/physicalWeaponModes';
import {bosunCommandIssue,chooseBosunCommand} from '../src/lib/rules/integration/bosunCommand';
{
 const enc=PUDDLES_DOCKS_ENCOUNTER,placed=enc.enemies.find(e=>e.id==='dock-bilge-grindylow')!;
 const actor=initializeCombatants([],enc,[]).find(c=>c.sourceEnemyId===placed.id)!;
 const evidence=publishedEnemyGreenlight(placed,actor,enc);
 assert.ok(evidence.some(p=>p.domain==='movement'&&p.type==='swim'&&p.value===25));
 const pair=evidence.find(p=>p.domain==='physical-mode');
 assert.ok(pair);
 if(pair.domain!=='physical-mode')throw Error('Missing carried spear');
 assert.deepEqual(strikeGreenlightIssues(actor,pair.meleeId,enc),[]);
 assert.deepEqual(strikeGreenlightIssues(actor,pair.thrownId,enc),[]);
 const bosun=initializeCombatants([],enc,[]).find(c=>c.sourceEnemyId==='dock-bosun-boss')!;
 assert.deepEqual(actor.languages,['thalassic']);
 assert.deepEqual(bosun.languages,['common']);
 const clock={encounterId:enc.id,round:1};
 assert.match(bosunCommandIssue(bosun,actor,'attack',clock,new Map(),enc)??'',/language-sharing/);
 assert.equal(chooseBosunCommand(bosun,[bosun,actor],clock,new Map(),enc),undefined);
 assert.deepEqual(abilityGreenlightIssues(bosun,bosun.abilities!.find(a=>a.name==="Bosun's Command")!,enc),[]);
 const pike=publishedPhysicalThrowBinding(bosun);
 assert.ok(pike?.meleeId);
 assert.deepEqual(strikeGreenlightIssues(bosun,pike.thrownId,enc),[]);
 assert.deepEqual(strikeGreenlightIssues(bosun,pike.meleeId,enc),[]);
 for(const template of ['weak','elite'] as const){
  const variant=instantiateCreature({compendiumId:placed.compendiumId!,id:placed.id,spawnX:placed.spawnX,spawnY:placed.spawnY,template});
  const scenario={...enc,enemies:[variant]};
  const projected=initializeCombatants([],scenario,[]).find(c=>c.sourceEnemyId===variant.id)!;
  const binding=publishedPhysicalThrowBinding(projected);
  assert.ok(binding,template+' paired source');
  assert.equal(publishedPhysicalThrowPlacementIssue(projected,binding,scenario),undefined);
  assert.equal(publishedPhysicalThrowBinding({...projected,weapons:projected.weapons.map(w=>w.id===binding.thrownId?{...w,attackBonus:w.attackBonus+1}:w)}),undefined);
 }
 console.log('Actual dock Grindylow both spear modes, Swim Speed, language eligibility and weak/elite physical ownership passed.');
}

import {crateTerrainPlan} from '../src/lib/rules/integration/battlefieldObjects';
import {getPf2eDistanceFt} from '../src/lib/rules/combat/gridGeometry';
import {PRECIPICE_FOUNTAIN_ENCOUNTER} from '../src/data/campaigns/starstone/sessionTwoEncounterPart01';
import {TOWNHOUSE_UPPER_ENCOUNTER} from '../src/data/campaigns/starstone/sessionTwoEncounterPart02';
{
 const enc=PRECIPICE_FOUNTAIN_ENCOUNTER;
 for(const a of initializeCombatants([],enc,[])){
  const p=enc.enemies.find(e=>e.id===a.sourceEnemyId)!;
  if(a.sourceEnemyId==='s2-fountain-crossbow'){
   const crates=enc.terrainTiles!.filter(t=>t.objectKind==='crate'&&t.terrain==='cover');
   assert.equal(crates.length,8);
   assert.equal(crates.filter(t=>getPf2eDistanceFt(a.x,a.y,t.x,t.y)===5).length,2);
   const tiles=buildTileMap(enc.terrainTiles);
   const first={crateX:17,crateY:9,x:17,y:7};
   const second={crateX:17,crateY:10,x:17,y:7};
   const thrown=crateTerrainPlan(enc,tiles,first);
   assert.ok(thrown);
   assert.equal(crateTerrainPlan(enc,thrown.tileMap,first),undefined);
   assert.ok(crateTerrainPlan(enc,thrown.tileMap,second));
   assert.deepEqual(abilityGreenlightIssues(a,a.abilities!.find(b=>b.name==='Heft Crate')!,enc),[]);
   assert.ok(publishedEnemyGreenlight(p,a,enc).some(e=>e.domain==='carried-throw'&&e.quantity===3));
  }
  if(a.name.includes('Mitflit')){
   assert.ok(authoredDefenseGreenlight(p,a).some(e=>e.type==='cold-iron'&&e.value===2));
   assert.ok(publishedEnemyGreenlight(p,a,enc).some(e=>e.domain==='carried-throw'&&e.quantity===10));
  }
 }
 const cellar=TOWNHOUSE_UPPER_ENCOUNTER;
 const a=initializeCombatants([],cellar,[])[0];
 assert.ok(publishedEnemyGreenlight(cellar.enemies[0],a,cellar).some(e=>e.domain==='movement'&&e.type==='fly'&&e.value===30));
 assert.ok(authoredDefenseGreenlight(cellar.enemies[0],a).some(e=>e.conditionalRow?.type==='all-damage'&&e.conditionalRow.value===5));
 assert.deepEqual(abilityGreenlightIssues(a,a.abilities!.find(b=>b.name==='Light Vulnerability')!,cellar),[]);
 console.log('Session 2 actual fountain crate, finite carried throws, cold-iron weakness, and Shadow flight/light/resistance passed.');
}

import {hideRequest,ownsSlinkInShadows,encounterHideShelter,nativeHideAvailable} from '../src/lib/rules/integration/combatHide';

import {detectionFor} from '../src/lib/rules/combat/stealthDetection';
import {decideEnemyAction} from '../src/lib/rules/combat/enemyAI';
import {computeReachableCells,movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {isAirborne} from '../src/lib/rules/combat/groundContact';
{
 const cellar=TOWNHOUSE_UPPER_ENCOUNTER,a={...initializeCombatants([],cellar,[])[0],x:3,y:3,zFt:0,actionsRemaining:3,conditions:[]};
 const observer={...a,id:'slink-observer',name:'Observer',side:'pc' as const,x:3,y:5,perception:0,traits:['humanoid'],vision:'darkvision' as const,monsterSaveRoot:undefined,sourceEnemyId:undefined};
 const occluder={...observer,id:'slink-occluder',side:'enemy' as const,x:1,y:3};
 const enc={...cellar,gridWidth:10,gridHeight:10,ambientLight:'dark' as const,terrainTiles:[]};
 const tileMap=buildTileMap([]),lightSources=[{id:'slink-lamp',label:'Lamp',x:0,y:3,brightRadiusFt:30,dimRadiusFt:40}];
 const strike={encounter:enc,tileMap,lightSources,darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true};
 const g={encounter:enc,tileMap,strike};
 const state=[a,observer,occluder];
 assert.ok(ownsSlinkInShadows(a));
 assert.deepEqual(abilityGreenlightIssues(a,a.abilities!.find(b=>b.name==='Slink in Shadows')!,cellar),[]);
 const shelter=encounterHideShelter(state,a,strike)(observer);
 assert.equal(shelter.specialShelter,true);
 assert.equal(shelter.cover,0);
 assert.equal(encounterHideShelter([a,observer],a,strike)(observer).specialShelter,false);
 assert.equal(encounterHideShelter(state,a,{...strike,lightSources:[]})(observer).specialShelter,false);
 const crateMap=buildTileMap([{x:2,y:3,terrain:'cover',objectKind:'crate'},{x:2,y:4,terrain:'cover',objectKind:'crate'}]);
 assert.equal(encounterHideShelter([a,observer],a,{...strike,tileMap:crateMap},'sneak')(observer).specialShelter,true);
 assert.equal(nativeHideAvailable([a,observer],a,strike),false);
 assert.equal(encounterHideShelter(state,{...a,monsterSaveRoot:undefined},strike)(observer).specialShelter,false);
 assert.ok(nativeHideAvailable(state,a,strike));
 assert.equal(decideEnemyAction(a,state,enc,tileMap,1,lightSources,[],g).type,'hide');
 const start=initialCombatantSnapshot(state);
 const hidden=dispatchCombatAction(start,hideRequest('slink-native-hide',a.id),0,g,{next:()=>0.95});
 assert.ok(hidden.route.route==='resolver'&&hidden.route.result.status==='completed',JSON.stringify(hidden.route));
 assert.equal(hidden.snapshot.state[0].actionsRemaining,2);
 assert.equal(detectionFor(hidden.snapshot.state[0].conditions,observer.id),'hidden');
 assert.ok(!nativeHideAvailable(hidden.snapshot.state,hidden.snapshot.state[0],strike));
 // A legal horizontal flight-Sneak remains within the same projected shadow.
 const sneaking=hidden.snapshot.state[0],distant={...observer,x:8,y:3};
 const sneakTiles=buildTileMap([{x:5,y:3,terrain:'difficult'}]);
 const sneakEncounter={...enc,terrainTiles:[...sneakTiles.values()]};
 const sneakStrike={...strike,encounter:sneakEncounter,tileMap:sneakTiles};
 const sneakG={encounter:sneakEncounter,tileMap:sneakTiles,strike:sneakStrike};
 const sneakState=[sneaking,distant,occluder];
 assert.equal(sneaking.speedFt,0);
 assert.ok(isAirborne(sneaking));
 assert.equal(movementAllowanceFt(sneaking,sneakState,'sneak'),15);
 const reachable=computeReachableCells(sneaking,sneakEncounter,sneakTiles,sneakState,'sneak');
 assert.equal(reachable.get('6,3')?.cost,15,'half of Fly Speed, ignoring ordinary difficult ground');
 assert.ok(!reachable.has('7,3'));
 const decision=decideEnemyAction(sneaking,sneakState,sneakEncounter,sneakTiles,1,lightSources,[],sneakG);
 assert.equal(decision.moveMode,'sneak',JSON.stringify(decision));
 const sneaked=dispatchCombatAction(initialCombatantSnapshot(sneakState),moveRequest('slink-fly-sneak',a.id,'sneak',6,3),0,sneakG,{next:()=>0.95});
 assert.ok(sneaked.route.route==='resolver'&&sneaked.route.result.status==='completed',JSON.stringify(sneaked.route));
 assert.equal(sneaked.snapshot.state[0].actionsRemaining,1);
 assert.equal(sneaked.snapshot.state[0].x,6);
 assert.equal(detectionFor(sneaked.snapshot.state[0].conditions,observer.id),'undetected');
 console.log('Actual Shadow Hide and half-speed flight Sneak, paid native actions and AI passed.');
}
import './monster-rules.death-blasts-and-engulf.cases';
import './monster-rules.rushes-and-smoke.cases';
import './monster-rules.landings-and-tar.cases';
