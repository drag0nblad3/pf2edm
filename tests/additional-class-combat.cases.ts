import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
const necromancer=buildCharacterSheetFromDraft(createRecommendedDraft('Necromancer',1));
const inventor7=buildCharacterSheetFromDraft(createRecommendedDraft('Inventor',7));
import {focusPointMaximum} from '../src/lib/rules/spellcasting/focusPool';
import {necromancerGraveSpells,refreshGraveSpell} from '../src/lib/necromancerGraveSpells';
assert.equal(necromancer.focusPointsMax,2);
assert.equal(necromancer.focusPointsCurrent,2);
assert.deepEqual(necromancer.focusSpells.map(s=>s.name).sort(),['Bone Spear','Create Thrall','Necrotic Bomb','Thrall Charge']);
assert.equal(necromancer.focusSpells.filter(s=>s.isCantrip).length,2);
assert.ok(necromancer.focusSpells.every(s=>s.manualOnly&&s.isFocus));
assert.equal(focusPointMaximum(necromancer),2);
assert.deepEqual(necromancerGraveSpells(1,[]),[]);
for(const [pick,spell] of [['Blood','Blood Infusion'],['Flesh','Dead Weight'],['Spirit','Life Tap']]){
 const d=createRecommendedDraft('Necromancer',1);
 d.taggedClassChoices=d.taggedClassChoices!.map(c=>c.flag==='grimFascination'?{...c,value:pick}:c);
 const pc=buildCharacterSheetFromDraft(d);
 assert.ok(pc.focusSpells.some(s=>s.name===spell));
 assert.equal(pc.focusPointsMax,2);
}
for(const spell of necromancer.focusSpells){
 const advanced=refreshGraveSpell(spell,7);
 assert.equal(advanced?.publishedSpellSourceId,spell.publishedSpellSourceId);
 assert.equal(advanced?.rank,spell.isCantrip?0:4);
 assert.equal(advanced?.manualOnly,true);
}

import {planCreateThralls,advanceThrallLifetime,planThrallSacrifice,thrallProfile} from '../src/lib/rules/integration/thrallLifecycle';
import type {Combatant,GridTile} from '../src/types/pf2e';
const thrallOwner={id:'necromancer-owner',side:'pc',className:'Necromancer',level:1,feats:necromancer.feats,focusSpells:necromancer.focusSpells,focusPointsCurrent:2,actionsRemaining:3,attacksThisTurn:0,conditions:[],x:0,y:0,zFt:0,size:'Medium',defeated:false,skills:{},weapons:[],maxHp:20,currentHp:20,tempHp:0,speedFt:25,ac:15,perception:5,reactionAvailable:false,vision:'normal',tokenColor:'#888',initiative:10,saves:{fortitude:5,reflex:5,will:5}} as unknown as Combatant;
const thrallTiles=new Map<string,GridTile>();
for(let y=0;y<4;y++)for(let x=0;x<8;x++)thrallTiles.set(x+','+y,{x,y,terrain:'open'} as GridTile);
const geometry={gridWidth:8,gridHeight:4,tiles:thrallTiles};
const request={ownerId:thrallOwner.id,turnOwnerId:thrallOwner.id,occurrenceId:'cast-1',clock:{encounterId:'test-enc',round:1},placements:[{x:1,y:0,size:'Small' as const},{x:2,y:0,size:'Medium' as const},{x:3,y:0,size:'Medium' as const}]};
const initialThralls={combatants:[thrallOwner],thralls:[]};
assert.equal(thrallProfile(thrallOwner)?.speedFt,20);
assert.equal(thrallProfile({...thrallOwner,level:5})?.damageDice,2);
const createdThralls=planCreateThralls(initialThralls,geometry,request);
assert.ok(createdThralls);
assert.equal(createdThralls.created.length,3);
assert.equal(createdThralls.combatants[0].actionsRemaining,2);
assert.equal(createdThralls.combatants[0].focusPointsCurrent,2);
assert.equal(planCreateThralls(initialThralls,geometry,{...request,placements:[request.placements[0],request.placements[0]]}),undefined);
assert.equal(planCreateThralls(createdThralls,geometry,{...request,occurrenceId:'cast-2',placements:[{x:1,y:1,size:'Small'},{x:2,y:1,size:'Medium'},{x:3,y:1,size:'Medium'}]}),undefined);
assert.equal(planThrallSacrifice(createdThralls,'other',createdThralls.created[0].id,'test-enc',thrallTiles),undefined);
assert.equal(planThrallSacrifice(createdThralls,thrallOwner.id,createdThralls.created[0].id,'test-enc',thrallTiles)?.thralls.length,2);
let liveThralls=createdThralls.thralls;
for(let i=0;i<9;i++)liveThralls=advanceThrallLifetime(liveThralls,{kind:'turn',actorId:thrallOwner.id,boundary:'start'},'test-enc').active;
assert.equal(liveThralls.length,3);
assert.equal(advanceThrallLifetime(liveThralls,{kind:'turn',actorId:thrallOwner.id,boundary:'start'},'test-enc').expired.length,3);

import {planCommandThrallStride,planCreateAndStrideThrall,planCommandThrallStrike} from '../src/lib/rules/integration/thrallCommands';
import {settleThrallDestruction,settleThrallBoundary} from '../src/lib/rules/integration/thrallLifecycle';
import type {CombatEncounterData} from '../src/types/pf2e';
const commandOwner={...thrallOwner,spellcasters:necromancer.spellcasters};
const commandInitial={combatants:[commandOwner],thralls:[]};
const commandGeometry={encounter:{id:'test-enc',gridWidth:8,gridHeight:4} as CombatEncounterData,tileMap:thrallTiles};
const commandedCreate=planCreateAndStrideThrall(commandInitial,commandGeometry,{...request,placements:[request.placements[0]]},{x:1,y:2});
assert.ok(commandedCreate);
assert.equal(commandedCreate.combatants[0].actionsRemaining,2);
assert.equal(commandedCreate.thralls[0].y,2);
assert.equal(planCreateAndStrideThrall(commandInitial,commandGeometry,{...request,placements:[request.placements[0]]},{x:7,y:3}),undefined);
const commandedStride=planCommandThrallStride(commandedCreate,commandGeometry,{ownerId:commandOwner.id,turnOwnerId:commandOwner.id,encounterId:'test-enc',thrallId:commandedCreate.thralls[0].id,x:2,y:2});
assert.ok(commandedStride);
assert.equal(commandedStride.combatants[0].actionsRemaining,1);
const enemy={...commandOwner,id:'target',side:'enemy' as const,x:3,y:2,feats:[],focusSpells:[]};
const strikeIntent=planCommandThrallStrike({...commandedStride,combatants:[{...commandedStride.combatants[0],attacksThisTurn:1},enemy]},commandGeometry,{ownerId:commandOwner.id,turnOwnerId:commandOwner.id,encounterId:'test-enc',thrallId:commandedStride.thralls[0].id,targetId:enemy.id,damageType:'piercing'});
assert.ok(strikeIntent);
assert.equal(strikeIntent.map,-5);
assert.equal(strikeIntent.weapon.attackBonus,necromancer.spellcasters[0].attackBonus);
assert.equal(strikeIntent.debit.addAttacks,1);
const bloodDraft=createRecommendedDraft('Necromancer',1);
bloodDraft.taggedClassChoices=bloodDraft.taggedClassChoices!.map(c=>c.flag==='grimFascination'?{...c,value:'Blood'}:c);
const bloodPC=buildCharacterSheetFromDraft(bloodDraft);
const bloodOwner={...commandOwner,feats:bloodPC.feats,focusSpells:bloodPC.focusSpells,currentHp:5,maxHp:20};
const bloodCreated=planCreateThralls({combatants:[bloodOwner],thralls:[]},geometry,{...request,placements:request.placements.slice(0,2)});
assert.ok(bloodCreated);
const bloodDestroyed=settleThrallDestruction(bloodCreated,[bloodCreated.created[0].id],'test-enc');
assert.ok(bloodDestroyed);
assert.equal(bloodDestroyed.combatants[0].currentHp,6);
assert.equal(settleThrallDestruction(bloodDestroyed,[bloodCreated.created[0].id],'test-enc'),undefined);
const expiring={...bloodCreated,thralls:bloodCreated.thralls.map(t=>({...t,duration:{...t.duration,remaining:1}}))};
const expiredBlood=settleThrallBoundary(expiring,{kind:'turn',actorId:bloodOwner.id,boundary:'start'},'test-enc');
assert.equal(expiredBlood?.combatants[0].currentHp,7);
assert.equal(expiredBlood?.thralls.length,0);

import {OVERDRIVE,planOverdrive,overdriveStrikeDamage} from '../src/lib/rules/integration/inventorOverdrive';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
const overdriveActor={...thrallOwner,id:'inventor-overdrive',className:'Inventor',level:7,feats:inventor7.feats,skills:{crafting:inventor7.skills.crafting.modifier},playerAttributes:inventor7.attributes,maxHp:100,currentHp:100,tempHp:0,conditions:[],actionsRemaining:3} as Combatant;
assert.ok(overdriveActor.feats?.some(f=>f.publishedFeatSourceId===OVERDRIVE));
const overdriveGrant=overdriveActor.feats!.find(f=>f.publishedFeatSourceId===OVERDRIVE)!;
for(const forged of [
 {...overdriveActor,feats:[...overdriveActor.feats!,overdriveGrant]},
 {...overdriveActor,feats:overdriveActor.feats!.filter(f=>f.publishedFeatSourceId!=='class-features:oP5zM5Yu41xcx3iu')},
 {...overdriveActor,feats:overdriveActor.feats!.map(f=>f===overdriveGrant?{...f,id:'forged-overdrive'}:f)}
]){
 assert.equal(planOverdrive([forged],forged.id,forged.id,{encounterId:'forged',round:1},thrallTiles,()=>20).ok,false);
 assert.equal(forged.actionsRemaining,3);
}

const overdriveClock={encounterId:'inventor-test',round:1};
const firstOverdrive=planOverdrive([overdriveActor],overdriveActor.id,overdriveActor.id,overdriveClock,thrallTiles,()=>20);
assert.ok(firstOverdrive.ok);
assert.equal(firstOverdrive.state[0].actionsRemaining,2);
assert.equal(overdriveStrikeDamage(firstOverdrive.state[0]).base,inventor7.attributes.int+2);
assert.equal(planOverdrive(firstOverdrive.state,overdriveActor.id,overdriveActor.id,overdriveClock,thrallTiles,()=>20).ok,false);
let cooldownActor=firstOverdrive.state[0];
for(let i=0;i<10;i++)cooldownActor=advanceCombatOwnedEffects(cooldownActor,{kind:'turn',actorId:cooldownActor.id,boundary:'start'});
assert.equal(overdriveStrikeDamage(cooldownActor).base,0);
assert.equal(planOverdrive([cooldownActor],cooldownActor.id,cooldownActor.id,{...overdriveClock,round:11},thrallTiles,()=>20).ok,false);
for(let i=0;i<10;i++)cooldownActor=advanceCombatOwnedEffects(cooldownActor,{kind:'turn',actorId:cooldownActor.id,boundary:'start'});
assert.equal(planOverdrive([cooldownActor],cooldownActor.id,cooldownActor.id,{...overdriveClock,round:21},thrallTiles,()=>20).ok,true);

import {planGuardianTaunt,tauntedEnemy,guardianTauntContributions,settleTauntedHostileAction,guardianInterceptOptions} from '../src/lib/rules/integration/guardianActions';
const guardianSheet=buildCharacterSheetFromDraft(createRecommendedDraft('Guardian',1));
const guardianActor={...thrallOwner,id:'guardian',className:'Guardian',feats:guardianSheet.feats,actionsRemaining:3,reactionAvailable:true};
const ally={...thrallOwner,id:'ally',x:1,y:0};
const foe={...thrallOwner,id:'foe',side:'enemy' as const,x:2,y:0,traits:['mindless'],immunities:['mental']};
const guardianState=[guardianActor,ally,foe];
const tauntGeometry={...commandGeometry,lightSources:[],darknessZones:[]};
const taunted=planGuardianTaunt(guardianState,guardianActor.id,foe.id,guardianActor.id,tauntGeometry,'auditory');
assert.ok(taunted);
assert.equal(taunted[0].actionsRemaining,2);
assert.equal(tauntedEnemy(taunted[0]),foe.id);
assert.equal(guardianTauntContributions(taunted,foe.id,[ally.id],true).modifiers[0]?.value,-1);
assert.equal(guardianTauntContributions(taunted,foe.id,[ally.id,guardianActor.id],true).modifiers.length,0);
assert.equal(guardianTauntContributions(taunted,foe.id,[ally.id],false).modifiers.length,0);
assert.ok(settleTauntedHostileAction(taunted,foe.id,[ally.id],true,'taunt-check')?.find(c=>c.id===foe.id)?.conditions.some(c=>c.name==='Off-Guard'));
assert.equal(tauntedEnemy(advanceCombatOwnedEffects(taunted[0],{kind:'turn',actorId:guardianActor.id,boundary:'start'})),undefined);
assert.ok(guardianInterceptOptions(taunted,guardianActor.id,ally.id,foe.id,[{amount:5,type:'slashing'}],commandGeometry).some(o=>o.mode==='stay'));
assert.equal(guardianInterceptOptions(taunted,guardianActor.id,ally.id,foe.id,[{amount:5,type:'fire'}],commandGeometry).length,0);

// Multiple Guardians' circumstance penalties are candidates, not additive damage.
const secondGuardian={...guardianActor,id:'guardian-2',x:0,y:1};
const withSecond=planGuardianTaunt([...taunted,secondGuardian],secondGuardian.id,foe.id,secondGuardian.id,tauntGeometry,'auditory');
assert.ok(withSecond);
assert.equal(guardianTauntContributions(withSecond,foe.id,[ally.id],true).guardians.length,2);
assert.deepEqual(guardianTauntContributions(withSecond,foe.id,[ally.id,guardianActor.id],true).guardians,[secondGuardian.id]);
assert.equal(guardianTauntContributions(withSecond,foe.id,[guardianActor.id,secondGuardian.id],true).guardians.length,0);

import {COVERED_RELOAD,hasCoveredReload,planEquipmentAction} from '../src/lib/rules/integration/equipmentActions';
const sniper=buildCharacterSheetFromDraft(createRecommendedDraft('Gunslinger',1));
const sniperActor={...thrallOwner,id:'sniper',className:'Gunslinger',feats:sniper.feats};
assert.equal(hasCoveredReload(sniperActor),true);
assert.equal(hasCoveredReload({...sniperActor,feats:sniperActor.feats!.filter(f=>f.publishedFeatSourceId!==COVERED_RELOAD)}),false);
assert.equal(hasCoveredReload({...sniperActor,className:'Fighter'}),false);
assert.equal(planEquipmentAction([sniperActor],sniperActor.id,COVERED_RELOAD,{kind:'weapon',weaponId:'missing'},commandGeometry).route,'rejected');

import {hasRaconteurReload,raconteurDemoralizeChange,applyRaconteurDemoralizeChange} from '../src/lib/rules/integration/gunslingerReloadDemoralize';
const pistolDraft=createRecommendedDraft('Gunslinger',1);
pistolDraft.taggedClassChoices=[{sourceId:'class-features:LDqVxLKrwEqSegiu',flag:'way',value:'Way of the Pistolero — intimidation'}];
const pistolSheet=buildCharacterSheetFromDraft(pistolDraft);
const pistolActor={...sniperActor,id:'pistolero',feats:pistolSheet.feats,skills:{intimidation:15},languages:['Common']};
const pistolTarget={...foe,id:'pistol-target',traits:[],immunities:[],languages:['Common']};
assert.equal(hasRaconteurReload(pistolActor),true);
assert.equal(hasRaconteurReload(sniperActor),false);
const pistolCheck=raconteurDemoralizeChange([pistolActor,pistolTarget],pistolActor.id,pistolTarget.id,thrallTiles,'raconteur-test',()=>20);
assert.ok(pistolCheck);
const pistolResult=applyRaconteurDemoralizeChange([pistolActor,pistolTarget],pistolCheck.change);
assert.equal(pistolResult[1].conditions.find(c=>c.name==='Frightened')?.value,2);
assert.equal(raconteurDemoralizeChange(pistolResult,pistolActor.id,pistolTarget.id,thrallTiles,'repeat-test',()=>20),undefined);

import {hasReloadingStrike,reloadingStrikeWeapons} from '../src/lib/rules/integration/reloadingStrike';
const drifterDraft=createRecommendedDraft('Gunslinger',1);
drifterDraft.taggedClassChoices=[{sourceId:'class-features:LDqVxLKrwEqSegiu',flag:'way',value:'Way of the Drifter'}];
const drifterSheet=buildCharacterSheetFromDraft(drifterDraft);
const drifterActor={...sniperActor,feats:drifterSheet.feats};
assert.equal(hasReloadingStrike(drifterActor),true);
assert.equal(hasReloadingStrike(sniperActor),false);
assert.deepEqual(reloadingStrikeWeapons(drifterActor,'missing'),[]);

import './exemplar-spark.cases';

import {planOwnedEncounterEntities,advanceOwnedEncounterEntities} from '../src/lib/rules/integration/ownedEncounterEntities';
const constructPlacement={ownerId:thrallOwner.id,encounterId:'test-enc',occurrenceId:'construct-1',sourceId:'fixture:construct',placements:[{x:1,y:1,size:'Medium' as const}],allowedSizes:['Medium' as const],rangeFt:30,duration:{kind:'encounter' as const,encounterId:'test-enc'}};
const construct=planOwnedEncounterEntities([thrallOwner],[],geometry,constructPlacement);
assert.ok(construct);
assert.equal(construct[0].sourceId,'fixture:construct');
assert.equal(planOwnedEncounterEntities([thrallOwner],construct,geometry,{...constructPlacement,occurrenceId:'construct-2'}),undefined);
assert.equal(advanceOwnedEncounterEntities(construct,{kind:'turn',actorId:thrallOwner.id,boundary:'start'},'test-enc').active.length,1);
assert.deepEqual(advanceOwnedEncounterEntities(construct,{kind:'encounter-end',encounterId:'test-enc'},'test-enc'),{active:[],expired:[]});

// Draining Strike from the board: the button asks which thralls to destroy, up to the level's number, before the roll.
{
 const {createBoardClassActions}=await import('../src/lib/rules/integration/boardClassActions'),{classifyImportedFeat}=await import('../src/lib/pf2eCompendium');
 const {dispatchCombatAction,initialCombatantSnapshot}=await import('../src/lib/rules/integration/basicCombatActions'),{CREATE_THRALL}=await import('../src/lib/rules/integration/thrallLifecycle');
 const draining={...classifyImportedFeat('Draining Strike','Class',2),slot:'class-2'},encounter={id:'drain',gridWidth:8,gridHeight:8,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map<string,GridTile>();
 const thrall=(i:number,x:number,y:number)=>({id:JSON.stringify(['drain',thrallOwner.id,'cast',i]),ownerId:thrallOwner.id,encounterId:'drain',sourceId:CREATE_THRALL,x,y,zFt:0,size:'Medium' as const,duration:{kind:'turns' as const,actorId:thrallOwner.id,boundary:'start' as const,remaining:9}});
 const scythe={id:'scythe',name:'Scythe',group:'polearm',attackBonus:20,damageDice:1,damageDie:10,damageBonus:0,damageType:'slashing',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:[],handsRequired:2} as unknown as Combatant['weapons'][number];
 const caster={...commandOwner,level:10,x:2,y:2,currentHp:20,maxHp:100,heroPoints:0,feats:[...thrallOwner.feats!,draining],weapons:[scythe],heldWeaponHands:{scythe:2},freeHands:0,thralls:[thrall(0,1,3),thrall(1,1,1),thrall(2,7,7)]} as unknown as Combatant;
 const foe={...caster,id:'foe',name:'Foe',side:'enemy',className:undefined,feats:[],focusSpells:[],spellcasters:[],thralls:undefined,weapons:[],heldWeaponHands:{},x:3,y:2,ac:15,currentHp:90,maxHp:100} as unknown as Combatant;
 const press=(level:number,...answers:string[])=>{
  const owner={...caster,level},asked:string[][]=[];let state:readonly Combatant[]|undefined;
  const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,nowSeconds:0,turnOwnerId:owner.id,defensiveWindows:true,outcomeWindows:true}};
  const ports={activeCombatant:owner,selectedTarget:foe,combatants:[owner,foe],storedCombatants:[owner,foe],encounter,tileMap,round:1,lightSources:[],darknessZones:[],pilotSequence:{current:0},canPay:()=>true,boardStrikeGeometry:()=>geometry,pushLog:(l:{detail:string})=>assert.fail(l.detail),
   setBoardChoice:(c:{options:{label:string;square?:object}[];onPick:(i:number)=>void})=>{asked.push(c.options.map(o=>o.label));const i=c.options.findIndex(o=>o.label===answers[0]);answers.shift();assert.ok(i>=0,c.options.map(o=>o.label).join(' / '));assert.ok(c.options.slice(0,-1).every(o=>o.square),'each thrall is shown on the map');c.onPick(i);},
   dispatchBoardTransaction:(r:Parameters<typeof dispatchCombatAction>[1])=>{const done=dispatchCombatAction(initialCombatantSnapshot([owner,foe]),r,0,geometry as never,{next:()=>.5});assert.equal(done.route.route==='resolver'&&done.route.result.status,'completed',JSON.stringify(done.route).slice(0,300));state=done.snapshot.state;return true;}};
  createBoardClassActions(ports as never).handleClassFeat(draining as never);
  assert.ok(state&&!answers.length);
  const me=state.find(c=>c.id===owner.id)!;
  return {asked,left:me.thralls!.map(t=>t.id),healed:me.currentHp-20,lost:90-state.find(c=>c.id==='foe')!.currentHp,attacks:me.attacksThisTurn};
 };
 // A critical hit: 1d10 (6) and a 4 for each thrall, doubled. The third thrall is too far away to be offered.
 const both=press(10,'Thrall 1, 5 ft away','Thrall 1, 5 ft away');
 assert.deepEqual([both.asked.map(a=>a.length),both.left.length,both.healed,both.lost,both.attacks],[[3,2],1,16,28,2]);
 const one=press(10,'Thrall 2, 5 ft away','No more');
 assert.deepEqual([one.left,one.healed,one.lost],[[thrall(0,0,0).id,thrall(2,0,0).id],8,20]);
 assert.deepEqual([press(9,'Thrall 1, 5 ft away').asked.length,press(10,'None').left.length,press(10,'None').healed],[1,3,0],'one below level 10, and none if you keep them');
}
