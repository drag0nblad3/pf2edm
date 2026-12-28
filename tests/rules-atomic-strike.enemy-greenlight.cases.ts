import assert from 'node:assert/strict';
import {INITIAL_SESSION_ONE} from '../src/data/initialCampaign';
import {spawnEncounterEnemies} from '../src/lib/rules/combat/encounterEnemies';
import {enemyTurnIssues,enemyEncounterTurnIssues,statblockIssues,archiveStatistics,nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyGreenlight';
import type {Combatant,CombatEncounterData,EnemyStatblock} from '../src/types/pf2e';

// Whole-enemy greenlight on real session-one placements, through the
// production spawn projection, tactical AI, native resolver and checkpoint.
const encounterOf=(node:string)=>(INITIAL_SESSION_ONE.nodes as Record<string,{encounter:CombatEncounterData}>)[node].encounter;
const spawn=(enc:CombatEncounterData)=>{const out:Combatant[]=[];spawnEncounterEnemies(out,enc,[],new Set(),new Map(),'none',undefined,undefined,()=>10);return out;};
const vault=encounterOf('node-vault-combat');
const reinforcement=spawn(vault).find(c=>c.sourceEnemyId==='aspis-reinforcement')!;
assert.deepEqual(enemyTurnIssues(reinforcement,vault),{ai:[],persistence:[]});
// Native reload routing now makes this complete enemy eligible. Unsupported
// decisions must still be named blockers, never silently simulated.
const road=encounterOf('node-cairnlands-road-combat');
const arbalest=spawn(road).find(c=>c.sourceEnemyId==='causeway-arbalest')!;
assert.deepEqual(enemyTurnIssues(arbalest,road),{ai:[],persistence:[]});
assert.equal(nativeEnemyDecisionRequest('x',arbalest,{type:'ability',abilityIndex:0}),undefined);

// Exercise the real group probe as well as the isolated fixture. This
// catches spawn geometry failures even if the full census is not run.
const groupActors=spawn(vault),groupBefore=JSON.stringify(groupActors);
const group=enemyEncounterTurnIssues(groupActors,vault);
assert.deepEqual([...group.keys()].sort(),groupActors.map(a=>a.id).sort());
assert.equal(JSON.stringify(groupActors),groupBefore);
assert.ok(group.get(reinforcement.id));
assert.deepEqual(enemyEncounterTurnIssues([reinforcement,reinforcement],vault).get(reinforcement.id)?.ai,['Group spawn contains duplicate placement IDs']);


// Ordinary Session 5 movement: the placed Large watch-hound must choose a
// native-admitted route around the gantry, not stall on a mixed-height drop.
// The wharf group must settle pending compulsory movement before End Turn.
import {S5_CUSTOMS_LOCKUP_ENCOUNTER,S5_WHARF_SHAKEDOWN_ENCOUNTER} from '../src/data/campaigns/starstone/sessionFiveEncounters';
import {buildTileMap as sessionFiveTiles} from '../src/lib/rules/combat/gridGeometry';
{
 const customs=S5_CUSTOMS_LOCKUP_ENCOUNTER,customsTiles=sessionFiveTiles(customs.terrainTiles??[]),customsPlaced:Combatant[]=[];
 spawnEncounterEnemies(customsPlaced,customs,[],new Set(),customsTiles,'none',undefined,undefined,()=>10);
 const hound=customsPlaced.find(c=>c.sourceEnemyId==='s5-customs-hound-1')!;
 assert.ok(hound);
 assert.deepEqual(enemyTurnIssues(hound,customs,customsTiles),{ai:[],persistence:[]});
 const wharf=S5_WHARF_SHAKEDOWN_ENCOUNTER,tiles=sessionFiveTiles(wharf.terrainTiles??[]),placed:Combatant[]=[];
 spawnEncounterEnemies(placed,wharf,[],new Set(),tiles,'none',undefined,undefined,()=>10);
 assert.ok(placed.some(c=>c.sourceEnemyId==='s5-wharf-kelpie-1'));
 const settled=enemyEncounterTurnIssues(placed,wharf,tiles,[1]);
 for(const actor of placed)assert.deepEqual(settled.get(actor.id),{ai:[],persistence:[]},actor.name);
}
console.log('Session 5 mixed-height movement selection and pending compulsory approach passed.');
// A stationary probe victim must take a real turn, even if it never attacks.
// Otherwise the next enemy round attempts to re-expose an overdue poison.
import {S6_FOGFEN_AMBUSH_ENCOUNTER} from '../src/data/campaigns/starstone/sessionSixEncounters';
{
 const fogfen=S6_FOGFEN_AMBUSH_ENCOUNTER,tiles=sessionFiveTiles(fogfen.terrainTiles??[]),placed=spawn(fogfen);
 const venoms=placed.filter(c=>c.sourceEnemyId?.startsWith('s6-marsh-mandragora'));
 assert.equal(venoms.length,2);
 for(const actor of venoms)assert.deepEqual(enemyTurnIssues(actor,fogfen,tiles),{ai:[],persistence:[]},actor.name);
}


// Statblock: spawned numbers must equal the authored ones, which must equal
// the pinned archive after any baked template.
const authored=vault.enemies.find(e=>e.id==='aspis-reinforcement')! as EnemyStatblock;
const archive={level:authored.level,ac:authored.ac,maxHp:authored.maxHp,perception:authored.perception,saves:{...authored.saves} as {fortitude:number;reflex:number;will:number}};
const sourced={...authored,compendiumId:'pack:x'};
assert.deepEqual(statblockIssues(sourced,reinforcement,archive),[]);
assert.deepEqual(statblockIssues(sourced,reinforcement,{...archive,ac:archive.ac+1}),['Statblock ac differs from archive']);
const l=archive.level,elite={...sourced,appliedTemplate:'elite' as const,ac:archive.ac+2,level:l+(l<=0?2:1),maxHp:archive.maxHp+(l<=1?10:l<=4?15:l<=19?20:30),perception:archive.perception+2,saves:{fortitude:archive.saves.fortitude+2,reflex:archive.saves.reflex+2,will:archive.saves.will+2}};
const eliteActor={...reinforcement,level:elite.level,ac:elite.ac,maxHp:elite.maxHp,perception:elite.perception,saves:{...reinforcement.saves,...elite.saves}} as Combatant;
assert.deepEqual(statblockIssues(elite,eliteActor,archive),[]);
assert.deepEqual(statblockIssues({...elite,appliedTemplate:undefined},eliteActor,archive).length,7);
assert.deepEqual(statblockIssues(sourced,{...reinforcement,ac:reinforcement.ac-1},archive),['Spawned ac differs from statblock']);
assert.deepEqual(statblockIssues(sourced,reinforcement,undefined),['Archive source missing']);
assert.equal(archiveStatistics({system:{}}),null);
assert.deepEqual(archiveStatistics({system:{details:{level:{value:2}},attributes:{ac:{value:18},hp:{max:30}},perception:{mod:8},saves:{fortitude:{value:9},reflex:{value:7},will:{value:5}}}}),
 {level:2,ac:18,maxHp:30,perception:8,saves:{fortitude:9,reflex:7,will:5}});
console.log('Enemy greenlight: real session-one enemies run tactical turns natively with checkpoint restore; legacy-only decisions and statblock drift are named blockers passed');

import {probeMovementReaction} from '../src/lib/rules/integration/partyMovementReactionGreenlight';
import {hero} from './rules-atomic-strike.core-reactions-checkpoints.cases';
const fighter={...hero,className:'Fighter',level:2,sourceCharacterId:'fighter-probe',hasReactiveStrike:true};
const [reactionProof]=probeMovementReaction(fighter,vault);
assert.ok(reactionProof,'Class-progression Reactive Strike grant missing');
assert.ok(!reactionProof.issues.some(i=>i.startsWith('probe:reactive-strike-manipulate')),JSON.stringify(reactionProof));
assert.deepEqual(reactionProof.issues,[],'casting opens the shared window');
assert.equal(reactionProof.verified,true);
const [legacyProof]=probeMovementReaction({...fighter,className:'Rogue',feats:[]},vault);
assert.ok(legacyProof.issues.includes('bind:reactive-strike-exact-source-not-owned'));
assert.equal(legacyProof.verified,false);
console.log('Owned Reactive Strike equipment Manipulate probe and unowned source rejection passed');

import {probePartyWeapons} from '../src/lib/rules/integration/partyWeaponGreenlight';
import {sword} from './rules-atomic-strike.core-reactions-checkpoints.cases';
const stowedWeapon={...sword,equipmentSourceId:'equipment:probe-sword'};
const stowedOwner:Combatant={...hero,sourceCharacterId:'draw-strike-probe',weapons:[stowedWeapon],heldWeaponHands:{},shieldHeld:false,heldItemHands:{},freeHands:2};
const [drawStrike]=probePartyWeapons(stowedOwner,vault);
assert.equal(drawStrike.strikeVerified,true,JSON.stringify(drawStrike));
assert.deepEqual(stowedOwner.heldWeaponHands,{});
assert.equal(stowedOwner.actionsRemaining,3);
const [blockedDraw]=probePartyWeapons({...stowedOwner,heldItemHands:{'held-object':2},freeHands:0},vault);
assert.equal(blockedDraw.strikeVerified,false);
assert.ok(blockedDraw.issues.some(i=>i.includes('Native Draw')));
console.log('Stowed weapon greenlight: paid native Draw then Strike, occupied hand rejection, unchanged original owner');

import {optionalGripIssues} from '../src/lib/rules/integration/partyWeaponGripGreenlight';
const staffWeapon={...sword,id:'staff',name:'Staff',equipmentSourceId:'equipment:FVjTuBCIefAgloUU',damageDie:4,damageType:'bludgeoning',traits:['monk','two-hand-d8'],handsRequired:1 as const};
const staffOwner:Combatant={...stowedOwner,weapons:[staffWeapon],heldWeaponHands:{staff:1},freeHands:1};
assert.deepEqual(optionalGripIssues(staffOwner,staffWeapon,vault),[]);
assert.deepEqual(staffOwner.heldWeaponHands,{staff:1});
const [staffProof]=probePartyWeapons(staffOwner,vault);
assert.ok(staffProof.verifiedModes?.includes('two-hand'));
assert.ok(!staffProof.issues.includes('bind:additional-weapon-mode-verification-required'));
assert.ok(optionalGripIssues({...staffOwner,shieldHeld:true,freeHands:0},staffWeapon,vault).length);
assert.ok(optionalGripIssues(staffOwner,{...staffWeapon,traits:['monk','two-hand-d12']},vault).length);
console.log('Exact Staff Two-Hand native grip, normal hit damage, free release and wrong-source/occupied-hand refusal');
const longsword={...sword,id:'longsword',name:'Longsword',equipmentSourceId:'equipment:probe-longsword',traits:['Versatile P']};
const longswordOwner:Combatant={...stowedOwner,weapons:[longsword],heldWeaponHands:{longsword:1},freeHands:1};
const [longswordProof]=probePartyWeapons(longswordOwner,vault);
assert.ok(longswordProof.verifiedModes?.includes('versatile'),JSON.stringify(longswordProof));
assert.ok(!longswordProof.issues.includes('bind:additional-weapon-mode-verification-required'),JSON.stringify(longswordProof));
const [disarmProof]=probePartyWeapons({...longswordOwner,weapons:[{...longsword,traits:['Versatile P','Disarm']}]},vault);
assert.ok(disarmProof.issues.includes('bind:additional-weapon-mode-verification-required'),'Other unverified traits still block the item');
const scimitar={...sword,id:'scimitar',name:'Scimitar',equipmentSourceId:'equipment:probe-scimitar',traits:['Forceful','Sweep']};
const [scimitarProof]=probePartyWeapons({...stowedOwner,weapons:[scimitar],heldWeaponHands:{scimitar:1},freeHands:1},vault);
assert.deepEqual(scimitarProof.issues,[],JSON.stringify(scimitarProof));
assert.deepEqual([...(scimitarProof.verifiedModes??[])].sort(),['forceful','sweep']);
console.log('Forceful and sweep: second native Strike adds one damage per die, and +1 circumstance only against a different target');
console.log('Versatile weapon: native Strike picks the alternate damage type against base-type resistance and keeps the base type otherwise');

import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {refreshCantrip} from '../src/lib/rules/spellcasting/preparation';
import {settleOrdinaryStabilization} from '../src/lib/rules/integration/dyingState';
const stabilize=resolveSpellEntry('Stabilize',0,'divine',3);
assert.equal(stabilize.publishedSpellSourceId,'spells:SnjhtQYexDtNDdEg');
assert.equal(stabilize.manualOnly,false);
assert.equal(stabilize.targetType,'singleAlly');
assert.equal(stabilize.actions,2);
assert.equal(refreshCantrip({...stabilize,manualOnly:true},3).manualOnly,false);
const dyingAlly:Combatant={...hero,currentHp:0,conditions:[{name:'Dying',value:3},{name:'Wounded',value:1},{name:'Unconscious'}]};
const stable=settleOrdinaryStabilization(dyingAlly)!;
assert.equal(stable.currentHp,0);
assert.ok(!stable.conditions.some(c=>c.name==='Dying'));
assert.equal(stable.conditions.find(c=>c.name==='Wounded')?.value,2);
assert.ok(stable.conditions.some(c=>c.name==='Unconscious'));
assert.equal(stable.heroPoints,dyingAlly.heroPoints);
assert.equal(settleOrdinaryStabilization({...dyingAlly,defeated:true}),null);
assert.equal(settleOrdinaryStabilization(hero),null);
console.log('Stabilize source, prior manual save refresh and ordinary Dying removal without HP restoration');

import {AZLANTI_SANCTUM_ENCOUNTER} from '../src/data/initialCampaign';
import {STAKE_CLIMAX_ENCOUNTER} from '../src/data/campaigns/starstone/sessionFourEncounters';
import {SUNKEN_LANTERN_CLIMAX_ENCOUNTER} from '../src/data/campaigns/starstone/sessionTwoEncounters';
import {WAREHOUSE_BREACH_ENCOUNTER,VAULT_CLIMAX_ENCOUNTER as SESSION_THREE_VAULT} from '../src/data/campaigns/starstone/sessionThreeEncounters';
import {enemyAbilityIssue} from '../src/lib/rules/combat/enemyAbilityLimits';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {publishedMonsterSaveCandidates} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {abilityGreenlightIssues} from '../src/lib/rules/integration/abilityGreenlight';
import {authoredMonsterSaveId,bindPublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
// Actual differently shaped enemy actions use the same save/damage/condition
// settlement and authoritative placement binding, not named executors.
for(const [enc,enemyId,abilityName] of [
 [road,'causeway-captain','Cut-Off Bark'],
 [AZLANTI_SANCTUM_ENCOUNTER,'resonance-construct','Starstone Arc Pulse'],
 [STAKE_CLIMAX_ENCOUNTER,'s4-cabal-surveyor','Resonance Tuning Pulse'],
 [SUNKEN_LANTERN_CLIMAX_ENCOUNTER,'s2-vaelen-specter','Harmonic Archival Wail'],
 [WAREHOUSE_BREACH_ENCOUNTER,'s3-ledger-arcanist','Pyrite Ward Pulse'],
 [SESSION_THREE_VAULT,'s3-overseer-vexen','Split-Astrolabe Flashbang'],
 [STAKE_CLIMAX_ENCOUNTER,'s4-alpha-siege-hound','Starstone Resonance Howl'],
] as const){
 const actor=spawn(enc).find(c=>c.sourceEnemyId===enemyId)!;
 assert.ok(actor,enemyId);
 const index=actor.abilities!.findIndex(a=>a.name===abilityName);
 assert.ok(index>=0,abilityName);
 const g={...geometry.strike,encounter:enc,turnOwnerId:actor.id};
 const id=authoredMonsterSaveId(enemyId,index);
 const bound=bindPublishedMonsterSave(actor,id,g);
 assert.ok(bound,abilityName);
 assert.equal(bound.actions,actor.abilities![index].actions);
 assert.deepEqual(abilityGreenlightIssues(actor,actor.abilities![index],enc),[],abilityName);
 const forged={...actor,abilities:actor.abilities!.map((a,i)=>i===index?{...a,dc:99}:a)};
 assert.equal(bindPublishedMonsterSave(forged,id,g),undefined);
}
console.log('Enemy save compositions: ordinary repeatable debuff, basic emanation and scoped burst with timed condition use the shared native route.');

// These authored save casters previously selected a legacy ability after
// the native chooser declined its aim or after MAP advanced. Their actual
// campaign turns must continue through native actions and restore cleanly.
for(const [enc,id] of [[WAREHOUSE_BREACH_ENCOUNTER,'s3-ledger-arcanist'],[STAKE_CLIMAX_ENCOUNTER,'s4-cabal-surveyor']] as const){
 const actor=spawn(enc).find(c=>c.sourceEnemyId===id)!;
 assert.deepEqual(enemyTurnIssues(actor,enc),{ai:[],persistence:[]},actor.name);
}
console.log('Early authored save-caster turn routing and checkpoint regressions passed.');

const rechargeEncounter={...SUNKEN_LANTERN_CLIMAX_ENCOUNTER,ambientLight:'bright' as const,terrainTiles:[]};
const wailer=spawn(rechargeEncounter).find(c=>c.sourceEnemyId==='s2-vaelen-specter')!;
const wi=wailer.abilities!.findIndex(a=>a.name==='Harmonic Archival Wail'),wa=wailer.abilities![wi],wid=authoredMonsterSaveId(wailer.sourceEnemyId!,wi);
const worigin={...wailer,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
const prey={...hero,x:2,y:1,zFt:0,currentHp:100,maxHp:100,heroPoints:0,reactionAvailable:false,saves:{fortitude:0,reflex:0,will:0}};
const wg={...geometry.strike,encounter:rechargeEncounter,tileMap:new Map(),turnOwnerId:worigin.id,round:1};
const initial=initialCombatantSnapshot([worigin,prey]);
const wr=[...publishedMonsterSaveCandidates(initial,worigin.id,'wail-recharge',wg)].find(r=>r.actionId===wid);
assert.ok(wr);
const wresult=routeNativeDamageRequest(initial,wr,wg,{next:()=>.5});
assert.ok(wresult?.route.kind==='native'&&wresult.route.result.status==='completed');
const after=wresult.route.result.snapshot.state.find(a=>a.id===worigin.id)!;
assert.equal(after.actionsRemaining,1);
assert.equal(after.abilityResources?.entries[0].timers[0].readyTurn,4);
assert.ok(enemyAbilityIssue(after,wa,wi,rechargeEncounter.id,3));
assert.equal(enemyAbilityIssue(after,wa,wi,rechargeEncounter.id,4),undefined);
console.log('Authored recharge shares the source ledger and records the rolled delay; cone, emanation and burst compositions use the native save route.');

import {constantStrikeDice} from '../src/lib/rules/imports/creatureConstants';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
// Source-owned passive precision: exercise the real published NPC spawn,
// without needing a firearm-specific action or altering printed weapon damage.
const sniperPlacement=instantiateCreature({compendiumId:'pathfinder-npc-core:liMzj39g48s8ZtIf',id:'precision-rider-probe',spawnX:1,spawnY:1});
const sniperEncounter={...vault,enemies:[sniperPlacement],terrainTiles:[]};
const sniper=spawn(sniperEncounter).find(c=>c.sourceEnemyId===sniperPlacement.id)!;
const edge=sniper.abilities!.find(a=>a.name==="Sniper's Edge")!;
const firearm=sniper.weapons.find(w=>w.isRanged)!;
const meleeWeapon=sniper.weapons.find(w=>!w.isRanged)!;
const edgeTarget={...hero,x:2,y:1,zFt:0,conditions:[]};
const edgeDice=(owner:Combatant,w=firearm)=>constantStrikeDice(owner,w,edgeTarget,true).map(d=>[d.count,d.sides,d.category]);
assert.deepEqual(edgeDice(sniper),[[2,6,'precision']]);
assert.deepEqual(edgeDice(sniper,meleeWeapon),[]);
const precisionPlan=(owner:Combatant,w:typeof firearm,offGuard:boolean,crit:boolean)=>planStrikeDamage(owner,edgeTarget,w,[owner,edgeTarget],1,crit,offGuard,false,undefined,sides=>sides);
const plainSniper={...sniper,abilities:sniper.abilities!.filter(a=>a!==edge)};
for(const crit of [false,true]){
 const bonus=crit?24:12;
 assert.equal(precisionPlan(sniper,firearm,true,crit).precisionDmg-precisionPlan(plainSniper,firearm,true,crit).precisionDmg,bonus);
 assert.equal(precisionPlan(sniper,firearm,false,crit).precisionDmg,precisionPlan(plainSniper,firearm,false,crit).precisionDmg);
 assert.equal(precisionPlan(sniper,meleeWeapon,true,crit).precisionDmg,precisionPlan(plainSniper,meleeWeapon,true,crit).precisionDmg);
}
assert.deepEqual(edgeDice({...sniper,monsterSaveRoot:undefined}),[]);
assert.deepEqual(edgeDice({...sniper,abilities:[...sniper.abilities!,edge]}),[]);
assert.deepEqual(edgeDice({...sniper,abilities:sniper.abilities!.map(a=>a===edge?{...a,description:a.description.replace('2d6','3d6')}:a)}),[]);
assert.deepEqual(edgeDice({...sniper,monsterSaveRoot:{...sniper.monsterSaveRoot!,actorId:'other'}}),[]);
console.log('Published ranged precision rider: exact ownership, off-guard, ranged-only, critical doubling and modified-source refusal.');

// Exact standard published reaction acquisition uses the same existing
// native window probe as a player-owned Reactive Strike, without granting
// the reaction or a weapon inside the probe.
import {instantiateCreature,searchCreatures} from '../src/lib/bestiary';
import {publishedStandardReactiveStrike,monsterAbilityRuleKey} from '../src/lib/monsterRules';
import {enemyReactiveStrikeIssues} from '../src/lib/rules/integration/partyMovementReactionGreenlight';
const reactiveRoot=searchCreatures({maxLevel:7}).find(c=>c.strikes.some(w=>!w.isRanged)&&c.abilities.some(a=>a.action==='reaction'&&monsterAbilityRuleKey({name:a.name,ruleSlug:a.slug})==='reactive-strike'&&/^\[Reference: (?:ReactiveStrike|AttackOfOpportunity)\]$/.test(a.text)));
assert.ok(reactiveRoot,'No standard published reaction fixture');
const reactionPlacement=instantiateCreature({compendiumId:reactiveRoot.id,id:'standard-reactive-probe',spawnX:1,spawnY:1});
const reactionAbility=reactionPlacement.abilities!.find(a=>monsterAbilityRuleKey(a)==='reactive-strike')!;
assert.ok(publishedStandardReactiveStrike(reactionPlacement.abilities!,reactiveRoot));
const reactionArena={...vault,enemies:[{...reactionPlacement,hasReactiveStrike:undefined}]};
const enemyReactor=spawn(reactionArena)[0];
assert.equal(enemyReactor.hasReactiveStrike,true);
assert.equal(spawn({...reactionArena,enemies:[{...reactionPlacement,hasReactiveStrike:false}]})[0].hasReactiveStrike,false);
assert.equal(spawn({...reactionArena,enemies:[{...reactionPlacement,hasReactiveStrike:undefined,abilities:[]}]})[0].hasReactiveStrike,false);
assert.deepEqual(enemyReactiveStrikeIssues({...enemyReactor,abilities:[]},reactionAbility,reactionArena),['Exact standard published Reactive Strike source unavailable']);
const nativeReactionIssues=enemyReactiveStrikeIssues(enemyReactor,reactionAbility,reactionArena);
assert.deepEqual(nativeReactionIssues,[],'player spellcasting opens the shared window');
console.log('Published standard enemy Reactive Strike acquisition and shared native probe passed');

import {getEffectiveAC} from '../src/lib/combatEngine';
import {enemyEphemeralAbilityFamily,publishedEnemyOffGuard} from '../src/lib/rules/imports/enemyEphemeralOffGuard';
for(const [rootId,label,family] of [
 ['pathfinder-npc-core:FBq4bqtKUBpJUCMU','Dread Striker','frightened'],
 ['pathfinder-npc-core:liMzj39g48s8ZtIf','Surprise Attack','opening'],
 ['pathfinder-monster-core:wNkS1ArFjS6ZsrPS',"Predator's Advantage",'bleeding'],
] as const){
 const placement=instantiateCreature({compendiumId:rootId,id:'ephemeral-'+family,spawnX:1,spawnY:1});
 const enc={...vault,enemies:[placement]};
 const owner:Combatant={...spawn(enc)[0],x:1,y:1,zFt:0,firstRoundActive:true,firstTurnStarted:true,conditions:[]};
 const ability=owner.abilities!.find(a=>a.name===label)!;
 assert.ok(ability,label);
 assert.equal(enemyEphemeralAbilityFamily(owner,ability),family,label);
 if(family==='frightened')assert.deepEqual(abilityGreenlightIssues(owner,ability,enc),[],label+' native Strike census');
 const target:Combatant={...hero,x:2,y:1,zFt:0,ac:20,firstRoundActive:true,firstTurnStarted:false,conditions:family==='frightened'?[{name:'Frightened',value:1}]:family==='bleeding'?[{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d6'}]:[]};
 const unowned={...owner,abilities:owner.abilities!.filter(a=>a!==ability)};
 const active=getEffectiveAC(target,owner,[owner,target],new Map(),{ranged:true});
 const control=getEffectiveAC(target,unowned,[unowned,target],new Map(),{ranged:true});
 assert.equal(active.isOffGuard,true,label);
 assert.equal(control.isOffGuard,false,label);
 assert.equal(active.ac,control.ac-2,label);
 const options=new Set(family==='frightened'?['frightened']:[]);
 assert.equal(publishedEnemyOffGuard({...owner,monsterSaveRoot:undefined},target,[owner,target],options),false);
 assert.equal(publishedEnemyOffGuard({...owner,abilities:[...owner.abilities!,ability]},target,[owner,target],options),false);
 const inactive={...target,firstTurnStarted:true,conditions:[]};
 assert.equal(getEffectiveAC(inactive,owner,[owner,inactive],new Map(),{ranged:true}).isOffGuard,false,label);
}
console.log('Published enemy ephemeral Off-Guard: fear, opening and bleeding share attacker-relative AC; exact ownership and inactive predicates checked');

import {dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {radialFollowupRequest,reviewedRadialFollowupWeapon,chooseRadialFollowup} from '../src/lib/rules/integration/radialStrikeFollowup';
import {resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {classifyImportedFeat as classifyBrake} from '../src/lib/pf2eCompendium';
import {footprintWidth} from '../src/lib/rules/combat/gridGeometry';
{
 const placed=instantiateCreature({compendiumId:'pathfinder-monster-core:1AZoRkLec47xrTqY',id:'waterfall-followup',spawnX:1,spawnY:1});
 const enc={...vault,id:'waterfall-followup',gridWidth:12,gridHeight:8,terrainTiles:[],terrainModifications:[],enemies:[placed],flagEffects:[],pcSpawns:[]};
 const a={...spawn(enc)[0],actionsRemaining:3,conditions:[]};
 const t={...hero,x:a.x+footprintWidth(a)+1,y:a.y,zFt:a.zFt,currentHp:100,maxHp:100,ac:1,saves:{fortitude:0,reflex:0,will:0},reactionAvailable:false};
 const tileMap=new Map();
 const g={encounter:enc,tileMap,strike:{...geometry.strike,encounter:enc,tileMap,turnOwnerId:a.id}};
 const w=a.weapons[0];assert.ok(reviewedRadialFollowupWeapon(a,w));
 const start=initialCombatantSnapshot([a,t]),rng={next:()=>0.999999};
 const hit=dispatchCombatAction(start,strikeRequest('wave-hit',a.id,t.id,w.id),0,g,rng);
 assert.equal(hit.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(hit.route));
 const owner=hit.snapshot.state.find(c=>c.id===a.id)!;
 assert.equal(owner.lastStrikeHit?.targetId,t.id);
 assert.equal(chooseRadialFollowup(owner,hit.snapshot.state,g.strike),'toward');
 for(const direction of ['away','toward'] as const){
  const result=dispatchCombatAction(hit.snapshot,radialFollowupRequest('wave-'+direction,a.id,t.id,direction),hit.snapshot.revision,g,{next:()=>0.5});
  assert.equal(result.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(result.route));
  const moved=result.snapshot.state.find(c=>c.id===t.id)!,after=result.snapshot.state.find(c=>c.id===a.id)!;
  assert.ok(direction==='away'?moved.x>t.x:moved.x<t.x);
  assert.equal(after.actionsRemaining,1);
  assert.equal(after.attacksThisTurn,owner.attacksThisTurn);
  assert.equal(after.lastStrikeHit,undefined);
 }
 // Blade Brake: the fighter's player is asked before the push; no auto-spend.
 const brake={...classifyBrake('Blade Brake','Class',2),slot:'Level 2 Class'};
 // The hit itself is the earlier fixture; the fighter then has a reaction and the feat.
 const hitF={snapshot:{...hit.snapshot,state:hit.snapshot.state.map(c=>c.id===t.id?{...c,className:'Fighter',level:2,reactionAvailable:true,feats:[brake]}:c)}};
 const req=radialFollowupRequest('wave-brake',a.id,t.id,'away');
 const offered=dispatchCombatAction(hitF.snapshot,req,hitF.snapshot.revision,g,{next:()=>0.5});
 const prompt=pendingCombatPrompt(offered.snapshot)!;
 assert.ok(prompt,JSON.stringify(offered.route));
 assert.deepEqual([prompt.reactorId,prompt.choices.map(c=>c.actionId)],[t.id,['reaction:blade-brake']]);
 const used=resumeCombatAction(JSON.parse(JSON.stringify(offered.snapshot)),combatPromptDecision(prompt,prompt.choices[0].id),offered.snapshot.revision,g,{next:()=>{throw Error('no reroll');}}).snapshot;
 assert.equal(used.receipts.at(-1)?.status,'completed');
 const anchored=used.state.find(c=>c.id===t.id)!;
 assert.deepEqual([anchored.x,anchored.reactionAvailable],[t.x,false]);
 const declined=resumeCombatAction(offered.snapshot,combatPromptDecision(prompt,null),offered.snapshot.revision,g,{next:()=>0.5}).snapshot;
 const pushed=declined.state.find(c=>c.id===t.id)!;
 assert.ok(pushed.x>t.x&&pushed.reactionAvailable);
}
console.log('Living Waterfall Wave -> shared native Push/Pull, displacement and no MAP passed');
console.log('Blade Brake: asked before an enemy push; accept anchors, decline is pushed.');

import './rules-atomic-strike.dragon-maneuvers.cases';

import {applySubtierTemplate} from '../src/lib/pf2eRules';
{
 const base={...sourced,level:0,maxHp:7};
 const weak=applySubtierTemplate(base,'weak');
 const actor={...reinforcement,level:weak.level,ac:weak.ac,maxHp:weak.maxHp,perception:weak.perception,saves:weak.saves,effectiveCreatureTemplate:'weak' as const};
 assert.equal(weak.maxHp,4);
 assert.deepEqual(statblockIssues(weak,actor,{level:base.level,ac:base.ac,maxHp:base.maxHp,perception:base.perception,saves:base.saves}),[]);
}
