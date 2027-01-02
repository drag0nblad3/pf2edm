import {publishedAllAroundVision} from '../src/lib/rules/integration/monsterAllAroundVision';
import {isFlankedBy,isOffGuardAgainst} from '../src/lib/rules/combat/defensiveGeometry';
import assert from 'node:assert/strict';
import {publishedMonsterFeatures,followupAbility} from '../src/lib/monsterRules';
import {instantiateCreature,searchCreatures} from '../src/lib/bestiary';
import type {Combatant} from '../src/types/pf2e';
import {publishedEnemyCantrip} from '../src/lib/monsterSpells';
import {planCombatActionDebit,applyCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
import {decideEnemyAction,buildTileMap} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from '../src/lib/rules/integration/creatureImmunity';
import {spellEffectImmunity} from '../src/lib/rules/integration/spellDisruption';
import {applySpellOutcomeConditions} from '../src/lib/rules/integration/spellSaveOutcomes';
import {initializeCombatants} from '../src/lib/combatEngine';
import {expectedMonsterSaveRoots,monsterSaveOwnershipIssue} from '../src/lib/rules/imports/monsterSaveModifiers';
import {resolveReviewedMonsterDamage} from '../src/lib/rules/imports/monsterDamageDefenses';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {strikeDamageSource,shadowStrikeLight} from '../src/lib/rules/integration/strikeDamageSource';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {finishStrikeDamage,applyStrikeChange} from '../src/lib/rules/integration/atomicStrike';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';

export const enemy=(name:string)=>{const c=searchCreatures({query:name}).find(c=>c.name===name)!;return instantiateCreature({compendiumId:c.id,id:'test',spawnX:0,spawnY:0});};
const zombie=enemy('Zombie Shambler');
assert.equal(publishedMonsterFeatures(zombie.abilities).innateSlow,true);
assert.equal(publishedMonsterFeatures(zombie.abilities).voidHealing,true);
export const wolf=enemy('Wolf');assert.equal(publishedMonsterFeatures(wolf.abilities).packAttackFormula,'1d4');
export const w=wolf.weapons.find(w=>w.attackEffects?.includes('knockdown'))!;
assert.ok(w);
export const target={id:'hero',conditions:[],defeated:false} as unknown as Combatant;
export const c={...wolf,actionsRemaining:1,lastStrikeHit:{targetId:'hero',weaponId:w.id}} as unknown as Combatant;
assert.equal(followupAbility(c,target,w),'knockdown');
assert.equal(followupAbility({...c,lastStrikeHit:undefined},target,w),undefined);
assert.equal(followupAbility(c,{...target,conditions:[{name:'Prone'}]},w),undefined);
console.log('Published monster features passed.');

const adept=enemy('Adept');assert.ok(adept.abilities.some(a=>a.name==='Daze'&&a.type==='spell'&&a.dc===15));
assert.equal(publishedEnemyCantrip('Daze',1,['Manual spellcasting: Arcane (DC 16, attack 8).','Manual spellcasting: Occult (DC 15, attack 7).']),undefined);
assert.equal(publishedEnemyCantrip('Fireball',5,['Manual spellcasting: Arcane (DC 21, attack 11).']),undefined);

export const ready={...c,side:'enemy' as const,actionsRemaining:3,attacksThisTurn:1,conditions:[],defeated:false,x:1,y:1,zFt:0};
export const victim={...target,side:'pc' as const,x:2,y:1,zFt:0,currentHp:20,maxHp:20};
export const state=[ready,victim];
export const pay=(cost:number,attacks=0)=>{
 const debit=planCombatActionDebit(state,ready.id,cost,attacks);
 assert.ok(debit);
 return applyCombatActionDebit(state,debit)[0];
};
assert.equal(followupAbility(ready,victim,w),'knockdown');
assert.equal(pay(1).lastStrikeHit,undefined,'intervening action clears preceding hit');
assert.equal(pay(1,1).lastStrikeHit,undefined,'new Strike clears prior hit before any roll, including flat-check failure');
assert.equal(pay(1,1).attacksThisTurn,2);
assert.equal(pay(0).lastStrikeHit,ready.lastStrikeHit,'off-turn reaction payment does not grant or consume the preceding hit');
assert.equal(pay(1).attacksThisTurn,1,'follow-up action debit does not advance MAP');
assert.equal(followupAbility(pay(1),victim,w),undefined);
assert.equal(followupAbility({...ready,skills:{athletics:NaN}},victim,w),undefined);
assert.equal(followupAbility({...ready,conditions:[{name:'Restrained'}]},victim,w),undefined);
assert.equal(followupAbility({...ready,defeated:true},victim,w),undefined);
assert.equal(followupAbility(ready,victim,{...w,isRanged:true}),undefined);
assert.equal(followupAbility({...ready,abilities:[...ready.abilities!,...ready.abilities!]},victim,w),undefined);
export const encounter={gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
assert.equal(decideEnemyAction(ready,state,encounter,buildTileMap([])).type,'followup');
const longReach={...w,reachFt:10};
const longEnemy={...ready,weapons:[longReach]};
const farVictim={...victim,x:3};
export const wall=buildTileMap([{x:2,y:1,terrain:'wall'}]);
assert.notEqual(decideEnemyAction(longEnemy,[longEnemy,farVictim],encounter,wall).type,'followup','blocked line of effect prevents follow-up');
assert.notEqual(decideEnemyAction(ready,[ready,{...victim,x:4}],encounter,buildTileMap([])).type,'followup','out of reach prevents follow-up');
console.log('Monster immediate-Strike follow-up, debit and geometry regressions passed.');

for(const name of ['Shadow','Brine Shark','Living Waterfall','Mist Stalker']){
 const actor={...ready,...enemy(name),conditions:[]} as unknown as Combatant;
 assert.deepEqual(spellEffectImmunity(actor,{id:'poison-effect',traits:['poison']}),['poison'],name);
 assert.deepEqual(spellEffectImmunity(actor,{id:'poison-name-only'}),[],name+' unknown trait');
 assert.deepEqual(spellEffectImmunity(actor,{id:'unrelated',traits:['fire']}),[],name+' damage resistance is not effect immunity');
 assert.equal(explicitConditionImmunity(actor,{name:'Paralyzed'}),'paralyzed',name);
 assert.equal(explicitConditionImmunity(actor,{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d4'}),'bleed',name);
 const result=applySpellOutcomeConditions(actor,[{name:'Paralyzed'},{name:'Clumsy',value:1}]);
 assert.deepEqual(result.conditions,[{name:'Clumsy',value:1}],name);
 assert.deepEqual(actor.conditions,[],name+' immutable input');
 const restored=JSON.parse(JSON.stringify(actor)) as Combatant;
 assert.equal(explicitConditionImmunity(restored,{name:'Paralyzed'}),'paralyzed',name+' JSON restore');
 if(name==='Shadow'){
  assert.deepEqual(explicitEffectTraitImmunities(actor,['death','disease','poison']),['poison','disease','death-effects']);
  assert.equal(explicitConditionImmunity(actor,{name:'Unconscious'}),'unconscious');
 }else{
  assert.deepEqual(explicitEffectTraitImmunities(actor,['sleep']),['sleep']);
  assert.equal(explicitConditionImmunity(actor,{name:'Unconscious'}),undefined,'sleep immunity is not unconditional unconscious immunity');
 }
}
assert.deepEqual(explicitEffectTraitImmunities({immunities:['mental','poison']},['mental','poison','poison']),['mental','poison']);
assert.deepEqual(explicitEffectTraitImmunities({immunities:['disease']},undefined),[]);
assert.equal(explicitConditionImmunity({immunities:['poison']},{name:'Sickened',value:2}),undefined,'condition does not prove poison origin');
assert.equal(explicitConditionImmunity({immunities:['mental']},{name:'Frightened',value:1}),undefined,'condition does not prove mental origin');
console.log('Exact creature condition and trait immunities passed.');

export const defenseEncounter=(name:string,flag=false):CombatEncounterData=>({
 id:'defense',title:'Defense fixture',subtitle:'test',description:'test',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,
 ambientLight:'bright',terrainTiles:[],pcSpawns:[],enemies:[enemy(name)],
 flagEffects:flag?[{flag:'suppress',description:'Fixture',effectType:'remove_construct_resistance'}]:[]
});
export const defenseActor=(name:string,flags:string[]=[],flag=false)=>initializeCombatants([],defenseEncounter(name,flag),flags).find(a=>a.side==='enemy')!;
export const shadow=defenseActor('Shadow'),automaton=defenseActor('Stalker Automaton'),soldier=defenseActor('Clockwork Soldier');
 // The actual campaign Aqudel's passive must prevent ordinary flanking,
 // while an independently acquired Off-Guard condition still applies.
 const aqudel={...defenseActor('Aqudel'),x:2,y:2,zFt:0};
 const leftFlanker={...defenseActor('Guard'),id:'vision-left',side:'pc' as const,x:1,y:2,zFt:0};
 const rightFlanker={...leftFlanker,id:'vision-right',x:4};
 const flankers=[aqudel,leftFlanker,rightFlanker];
 assert.equal(publishedAllAroundVision(aqudel),true);
 assert.equal(publishedAllAroundVision(defenseActor('Zoaem')),true);
 assert.equal(publishedAllAroundVision(defenseActor('Giant Chameleon')),true);
 assert.equal(isFlankedBy(aqudel,leftFlanker,flankers),false);
 assert.deepEqual(isOffGuardAgainst(aqudel,leftFlanker,flankers,true),{offGuard:false,flanked:false});
 const noVision={...aqudel,abilities:aqudel.abilities?.filter(a=>a.name!=='All-Around Vision')};
 assert.equal(isFlankedBy(noVision,leftFlanker,[noVision,leftFlanker,rightFlanker]),true);
 const exposed={...aqudel,conditions:[{name:'Off-Guard' as const}]};
 assert.deepEqual(isOffGuardAgainst(exposed,leftFlanker,[exposed,leftFlanker,rightFlanker],true),{offGuard:true,flanked:false});
 assert.equal(publishedAllAroundVision({...aqudel,monsterSaveRoot:undefined}),false);
 assert.equal(publishedAllAroundVision({...aqudel,sourceEnemyId:'wrong'}),false);

const mundane={magical:false,ghostTouch:false,materials:[]};
const magic={magical:true,ghostTouch:false,materials:[]};
export const one=(type:string,amount=15)=>[{type,amount}];
export const reviewed=(a:Combatant,type:string,ctx:Parameters<typeof resolveReviewedMonsterDamage>[2],amount=15)=>{
 const result=resolveReviewedMonsterDamage(a,one(type,amount),ctx);
 assert.ok(result,a.name+' '+type+' expected reviewed settlement');
 return result.total;
};
assert.equal(reviewed(shadow,'fire',magic),10);
assert.equal(reviewed(shadow,'slashing',mundane),5);
assert.equal(reviewed(shadow,'slashing',{...magic,ghostTouch:true}),15);
for(const type of ['force','vitality','spirit'])assert.equal(reviewed(shadow,type,undefined),15);
assert.equal(resolveReviewedMonsterDamage(shadow,one('fire'),undefined),undefined,'unknown magic is not nonmagical');
assert.equal(resolveReviewedMonsterDamage(shadow,one('fire'),{magical:true}),undefined,'unknown ghost touch is not false');
assert.equal(resolveReviewedMonsterDamage(shadow,one('fire'),{ghostTouch:false}),undefined,'unknown magical light context stays unresolved');
export const mixed=resolveReviewedMonsterDamage(shadow,[{type:'fire',amount:12},{type:'cold',amount:8}],magic)!;
assert.equal(mixed.total,15,'one application of broad resistance per effect');
assert.equal(mixed.resistances.length,1);
assert.equal(resolveReviewedMonsterDamage(shadow,[{type:'piercing',amount:15,precision:5}],mundane)?.total,0);
assert.equal(reviewed(automaton,'slashing',mundane),10);
assert.equal(reviewed(automaton,'slashing',{...mundane,materials:['adamantine']}),15);
assert.equal(reviewed(soldier,'slashing',{...mundane,materials:['orichalcum']}),20);
assert.equal(reviewed(soldier,'electricity',undefined),20);
assert.equal(resolveReviewedMonsterDamage(soldier,one('slashing'),{magical:false}),undefined,'unknown material is not ordinary material');
const suppressed=defenseActor('Clockwork Soldier',['suppress'],true);
assert.equal(suppressed.monsterSaveRoot?.resistanceSuppressed,true);
assert.equal(reviewed(suppressed,'slashing',mundane),15);
assert.equal(reviewed(suppressed,'slashing',{...mundane,materials:['orichalcum']}),20);
export const expected=expectedMonsterSaveRoots(defenseEncounter('Clockwork Soldier',true).enemies,['suppress'],defenseEncounter('Clockwork Soldier',true).flagEffects);
assert.equal(monsterSaveOwnershipIssue(suppressed,expected),undefined);
assert.ok(monsterSaveOwnershipIssue({...suppressed,monsterSaveRoot:{...suppressed.monsterSaveRoot!,resistanceSuppressed:undefined}},expected));
assert.equal(resolveReviewedMonsterDamage({...shadow,monsterSaveRoot:undefined},one('fire'),magic),undefined,'legacy remains inert');
assert.equal(resolveReviewedMonsterDamage({...shadow,monsterSaveRoot:{...shadow.monsterSaveRoot!,revision:'old'}},one('fire'),magic),undefined);
assert.equal(resolveReviewedMonsterDamage({...shadow,id:'other'},one('fire'),magic),undefined);
assert.equal(resolveDamagePackets(shadow,one('fire'),undefined,magic).total,10);
// The exact reviewed resistance still applies to the non-bypassing packet;
// neither magical context nor packet-local bypass changes the next attack.
const bypassedShadow=resolveReviewedMonsterDamage(shadow,[{type:'fire',amount:3},{type:'fire',amount:10}],{
 ...magic,packetResistanceIgnores:[{packetIndex:1,ignores:[{sourceId:'fixture:local-bypass',defenseType:'all-damage'}]}],
});
assert.equal(bypassedShadow?.total,10);
assert.equal(bypassedShadow?.resistances[0]?.value,3);
assert.equal(bypassedShadow?.partiallyIgnoredResistances?.length,1);
assert.equal(resolveDamagePackets(shadow,[{type:'fire',amount:3},{type:'fire',amount:10}],undefined,magic).total,8);
export const hit=applyCombatDamage([shadow],{targetId:shadow.id,rawDamage:15,damageType:'fire',extra:{damageSource:magic}},undefined,()=>1);
assert.equal(hit.damage,10);
assert.equal(hit.state[0].currentHp,shadow.currentHp-10);
console.log('Reviewed monster damage contexts, resistance exceptions, suppression and HP settlement passed.');

const weaponDraft=createRecommendedDraft('Fighter',2);
export const weaponSheet=buildCharacterSheetFromDraft({...weaponDraft,level:2,primaryWeaponId:'longsword'});
const mundaneWeapon=weaponSheet.weapons.find(w=>w.id==='wpn-b-longsword')!;
assert.ok(mundaneWeapon);
assert.equal(mundaneWeapon.potency,0,'level alone does not grant a rune');
// This damage-source fixture explicitly supplies an etched rune, rather than
// relying on the former automatic level-based equipment grant.
const sourceWeapon={...mundaneWeapon,potency:1 as const};
assert.deepEqual(strikeDamageSource({conditions:[]},sourceWeapon),{magical:true,ghostTouch:false,materials:[]});
export const ordinary={...sourceWeapon,potency:0 as const,striking:0 as const};
assert.deepEqual(strikeDamageSource({conditions:[]},ordinary),{ghostTouch:false,materials:[]});
assert.deepEqual(strikeDamageSource({conditions:[]},ordinary,{magicalLight:false}),mundane);
assert.equal(strikeDamageSource({conditions:[]},{...ordinary,damageSourceInventory:undefined}),undefined);
assert.deepEqual(strikeDamageSource({conditions:[]},{...ordinary,name:'Ghost Touch Adamantine Sword'}),{ghostTouch:false,materials:[]});
const ghost={...ordinary,propertyRunes:[{name:'Ghost Touch'}]};
assert.deepEqual(strikeDamageSource({conditions:[]},ghost),{magical:true,ghostTouch:true,materials:[]});
const adamantine={...ordinary,damageSourceInventory:{materials:['adamantine'],propertyRunesKnown:true as const}};
assert.equal(reviewed(automaton,'slashing',strikeDamageSource({conditions:[]},adamantine)),15);
assert.equal(reviewed(automaton,'slashing',strikeDamageSource({conditions:[]},ordinary)),10);
assert.equal(reviewed(shadow,'slashing',strikeDamageSource({conditions:[]},sourceWeapon)),10);
assert.equal(reviewed(shadow,'slashing',strikeDamageSource({conditions:[]},ghost)),15);
assert.equal(strikeDamageSource({conditions:[]},sourceWeapon,{mixed:true}),undefined);
assert.equal(strikeDamageSource({conditions:[]},{...sourceWeapon,isRanged:true}),undefined);

// Shadow Light Vulnerability is target scoped and changes the attack's
// magical fact without manufacturing a rune or unknown ammunition facts.
const litAttacker={x:2,y:0};
const shadowEncounter=defenseEncounter('Shadow');
const magicLamp={id:'shadow-test-lamp',label:'Magical light',x:0,y:0,brightRadiusFt:10,dimRadiusFt:20,magical:true as const};
const litTiles=buildTileMap([]);
const lightFact=shadowStrikeLight(litAttacker,shadow,[],shadowEncounter,litTiles,[magicLamp],[]);
assert.equal(lightFact,true);
assert.notEqual(shadowStrikeLight(litAttacker,automaton,[],shadowEncounter,litTiles,[magicLamp],[]),true);
assert.notEqual(shadowStrikeLight(litAttacker,{...shadow,sourceEnemyId:'other'},[],shadowEncounter,litTiles,[magicLamp],[]),true);
assert.notEqual(shadowStrikeLight(litAttacker,shadow,[],shadowEncounter,litTiles,[{...magicLamp,magical:undefined}],[]),true);
const lightWall=buildTileMap([{x:1,y:0,terrain:'wall'}]);
assert.notEqual(shadowStrikeLight(litAttacker,shadow,[],shadowEncounter,lightWall,[magicLamp],[]),true);
assert.equal(shadowStrikeLight(litAttacker,shadow,[],shadowEncounter,lightWall,[{...magicLamp,unoccludedBright:true}],[]),true);
const unknownShot={...ordinary,isRanged:true};
assert.deepEqual(strikeDamageSource({conditions:[]},unknownShot,{magicalLight:lightFact}),{magical:true});
assert.equal(strikeDamageSource({conditions:[]},unknownShot,{magicalLight:lightFact,mixed:true}),undefined);
const litBomb={...ordinary,isRanged:true,reload:0,traits:['alchemical','bomb','splash']};
const bombOwner={conditions:[],side:'enemy' as const};
assert.deepEqual(strikeDamageSource(bombOwner,litBomb),{magical:false,ghostTouch:false});
const litBombSource=strikeDamageSource(bombOwner,litBomb,{magicalLight:lightFact});
assert.deepEqual(litBombSource,{magical:true,ghostTouch:false});
assert.equal(reviewed(shadow,'fire',litBombSource),10);

assert.equal(strikeDamageSource({conditions:[{name:'Runic Weapon',weaponId:'other'}]},ordinary)?.magical,undefined);
assert.equal(strikeDamageSource({conditions:[{name:'Runic Weapon',weaponId:ordinary.id}]},ordinary)?.magical,true);
assert.deepEqual(strikeDamageSource({conditions:[]},JSON.parse(JSON.stringify(sourceWeapon))),strikeDamageSource({conditions:[]},sourceWeapon));
const strikeState=[shadow];
const strikePlan={targetId:shadow.id,damageType:'slashing',packets:one('slashing'),persistent:[],critical:false,attackerId:'fixture-weapon-owner',turnOwnerId:'fixture-weapon-owner',damageSource:strikeDamageSource({conditions:[]},sourceWeapon)};
export const actionInstance={id:'defense-strike',rootId:'defense-strike',actorId:'fixture-weapon-owner',actionId:'basic:strike',mode:'ordinary' as const};
export const settlement=finishStrikeDamage(strikeState,actionInstance,strikePlan,new SeededRandom(42));
assert.equal(settlement.state[0].currentHp,shadow.currentHp-10);
const restoredDelta=JSON.parse(JSON.stringify(settlement.changes[0]));
assert.deepEqual(applyStrikeChange(strikeState,restoredDelta),settlement.state,'replayed Strike retains contextual mitigation');
console.log('Weapon source facts, actual native builder inventory, unknown/mixed source gates and deterministic Strike replay passed.');

import {resolveCombatPerceptionCheck,resolveCombatSkillCheck,resolveAthleticsDefenseDC,maneuverDefenseDC,resolveEffectiveSave} from '../src/lib/rules/combat/statistics';
for(const [name,value] of [['Kobold Trapper',2],['Saboteur',2],['Burglar',1]] as const){
 const npc=defenseActor(name);
 assert.ok(npc.monsterSaveRoot,name);
 assert.equal(resolveCombatPerceptionCheck(npc,{findingTrap:true}).total-resolveCombatPerceptionCheck(npc).total,value,name);
 assert.equal(resolveCombatPerceptionCheck(npc,{findingTrap:true,initiative:true}).total-resolveCombatPerceptionCheck(npc,{initiative:true}).total,0,name);
 assert.equal(ownedCheckModifiers({...npc,monsterSaveRoot:undefined},{kind:'perception',statistic:'perception',finding:'trap'}).length,0);
}
const palaceGuardCheck=defenseActor('Palace Guard');
assert.equal(resolveCombatPerceptionCheck(palaceGuardCheck,{initiative:true}).total-resolveCombatPerceptionCheck(palaceGuardCheck).total,2);
const slurkCheck=defenseActor('Slurk');
assert.equal(resolveAthleticsDefenseDC(slurkCheck,'fortitude','grapple')-resolveAthleticsDefenseDC(slurkCheck,'fortitude'),2);
assert.equal(maneuverDefenseDC(slurkCheck,'fortitude','shove')-10-resolveEffectiveSave(slurkCheck,'fortitude').total,2);
assert.equal(maneuverDefenseDC(slurkCheck,'fortitude','reposition')-10-resolveEffectiveSave(slurkCheck,'fortitude').total,2);
assert.equal(maneuverDefenseDC(slurkCheck,'reflex','trip')-10-resolveEffectiveSave(slurkCheck,'reflex').total,0);
const flexibleCheck=defenseActor('Vishkanya Infiltrator');
for(const skill of ['athletics','acrobatics'] as const){
 assert.equal(resolveCombatSkillCheck(flexibleCheck,skill,[],'rolled-skill','escape').total-resolveCombatSkillCheck(flexibleCheck,skill,[],'rolled-skill').total,1);
 assert.equal(resolveCombatSkillCheck(flexibleCheck,skill,[{source:'other',type:'circumstance',value:2}],'rolled-skill','escape').total-resolveCombatSkillCheck(flexibleCheck,skill,[{source:'other',type:'circumstance',value:2}],'rolled-skill').total,0);
}

import {spawnEncounterEnemies} from '../src/lib/rules/combat/encounterEnemies';
const palaceEncounter=defenseEncounter('Palace Guard');
const spawnPalace=(ambush:boolean,strip=false)=>{
 const placement=palaceEncounter.enemies[0];
 const encounter={...palaceEncounter,isAmbush:ambush,enemies:[{...placement,skills:{...placement.skills,stealth:7},...(strip?{abilities:placement.abilities.filter(a=>a.name!=='+2 to Perception to Initiative')}:{})}]};
 const actors:Combatant[]=[];
 let rolls=0;
 spawnEncounterEnemies(actors,encounter,[],new Set(),buildTileMap([]),'none',false,false,()=>{rolls++;return 10;});
 assert.equal(rolls,1);
 return actors[0];
};
const rolledPalace=spawnPalace(false);
assert.equal(rolledPalace.initiative,10+rolledPalace.perception+2);
assert.equal(spawnPalace(false,true).initiative,10+rolledPalace.perception);
const stealthPalace=spawnPalace(true);
assert.equal(stealthPalace.initiative,17,'Stealth ambush does not receive Perception initiative bonus');
assert.equal(stealthPalace.initiative,10+resolveCombatSkillCheck(stealthPalace,'stealth',[],'rolled-skill','initiative').total,'Stealth initiative uses the live native skill total');

import {applyEnemyEscapeChange,nativeEnemyEscapeChoice,ENEMY_ESCAPE} from '../src/lib/rules/integration/enemyEscape';
import {evaluateDegreeOfSuccess} from '../src/lib/pf2eRules';
const restrainedInfiltrator:Combatant={...flexibleCheck,conditions:[{name:'Grabbed',spellDC:15}],attacksThisTurn:0};
const flexibleEscape=nativeEnemyEscapeChoice([restrainedInfiltrator],restrainedInfiltrator.id);
assert.ok(flexibleEscape);
const escapeNatural=15;
const escapeTotal=escapeNatural+Math.max(...(['athletics','acrobatics'] as const).map(skill=>resolveCombatSkillCheck(restrainedInfiltrator,skill,[],'rolled-skill').total))+1;
const escapeDegree=evaluateDegreeOfSuccess(escapeNatural,escapeTotal,flexibleEscape.choice.dc);
const escaped=applyEnemyEscapeChange([restrainedInfiltrator],{id:'flexible-escape',type:'enemy.escape',entityId:restrainedInfiltrator.id,source:{id:ENEMY_ESCAPE,kind:'basic',name:'Escape'},data:{condition:JSON.stringify(flexibleEscape.choice.condition),dc:flexibleEscape.choice.dc,natural:escapeNatural,total:escapeTotal,degree:escapeDegree}});
assert.equal(escaped[0].attacksThisTurn,1);
assert.equal(escaped[0].conditions.some(c=>c.name==='Grabbed'),false);

import {reconcileWaterbound,waterboundReactionBlocked} from '../src/lib/rules/integration/monsterWaterbound';
import {recoverLiveActorTurn} from '../src/lib/rules/combat/conditionState';
import {combatReactionEligible} from '../src/lib/rules/integration/combatReactionDebit';
import {applyLegacyMovementPlacement as waterboundPlace,settleForcedMovementPath as waterboundForce} from '../src/lib/rules/combat/legacyBoardMovement';
{
 const dryEncounter=defenseEncounter('Living Waterfall');
 const waterfall=initializeCombatants([],dryEncounter,[])[0];
 assert.ok(waterboundReactionBlocked(waterfall));
 assert.equal(waterfall.actionsRemaining,2);
 assert.equal(combatReactionEligible(waterfall),false);
 const a:Combatant={...waterfall,x:0,y:0,zFt:0,size:'Medium',spaceSquares:undefined,reactionAvailable:true,actionsRemaining:1};
 const tiles=buildTileMap([{x:1,y:0,terrain:'water'}]);
 const wet=reconcileWaterbound({...a,x:1},tiles);
 assert.equal(waterboundReactionBlocked(wet),false);
 assert.equal(combatReactionEligible(wet),true);
 assert.equal(wet.actionsRemaining,1,'regaining contact does not grant mid-turn actions');
 assert.equal(recoverLiveActorTurn(wet).actionsRemaining,3);
 assert.equal(recoverLiveActorTurn(a).actionsRemaining,2);
 const unrelated:Combatant={...a,conditions:[...a.conditions,{name:'Slowed',value:2,sourceId:'other'}]};
 const restored=reconcileWaterbound({...unrelated,x:1},tiles);
 assert.equal(restored.conditions.filter(c=>c.name==='Slowed').length,1);
 assert.equal(recoverLiveActorTurn(restored).actionsRemaining,1);
 const spent=reconcileWaterbound({...a,x:1,reactionAvailable:false},tiles);
 assert.equal(combatReactionEligible(spent),false,'returning to water cannot refund spent reactions');
 assert.equal(waterboundReactionBlocked({...a,monsterSaveRoot:undefined}),false);
 const entered=waterboundPlace([a],a,1,0,0,undefined,{encounter:dryEncounter,tileMap:tiles})[0];
 assert.equal(waterboundReactionBlocked(entered),false);
 const left=waterboundForce([entered],entered.id,[{x:2,y:0,zFt:0,cost:5}],dryEncounter,tiles)[0];
 assert.equal(waterboundReactionBlocked(left),true);
 console.log('Living Waterfall Waterbound: contact, independent Slowed, turn recovery, reaction debit, voluntary and forced placement.');
}

// Exact published magical-save predicates share the ordinary rolled save path.
import {ownedCheckModifiers} from '../src/lib/rules/imports/ownedCheckRules';
import {resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import {resolveSpellSave} from '../src/lib/rules/integration/spellChecks';
const magicSave=(actor:Combatant,save:'fortitude'|'reflex'|'will')=>ownedCheckModifiers(actor,{kind:'save',statistic:save,effectTraits:[],magical:true});
for(const name of ['Axiomite','Dweomercat','Hryngar Bombardier']){
 const actor=defenseActor(name);
 const bonus=name==='Hryngar Bombardier'?2:1;
 assert.ok(actor.monsterSaveRoot,name+' exact placement');
 for(const save of ['fortitude','reflex','will'] as const){
  const mundane=resolveRolledEffectSave(actor,save,10,20,[],[],undefined,{magical:false});
  const magical=resolveRolledEffectSave(actor,save,10,20,[],[],undefined,{magical:true});
  assert.equal(magical.total,mundane.total+bonus,name+' '+save+' magic bonus');
  assert.equal(resolveRolledEffectSave(actor,save,10,20,[]).total,mundane.total,name+' unknown magic');
  // A tradition trait makes the effect magical, unless the caller knows better.
  assert.equal(resolveRolledEffectSave(actor,save,10,20,['arcane']).total,
   resolveRolledEffectSave(actor,save,10,20,['arcane'],[],undefined,{magical:false}).total+bonus,name+' tradition trait');
  assert.equal(magicSave({...actor,monsterSaveRoot:undefined},save).length,0);
  const absent={...actor,abilities:actor.abilities?.filter(a=>!a.name.includes('Saves vs. Magic'))};
  assert.equal(magicSave(absent,save).some(m=>m.source===magicSave(actor,save).find(v=>v.type==='status'&&v.value===bonus)?.source),false);
  const stacked=resolveRolledEffectSave(actor,save,10,20,[],[{source:'test:larger-status',type:'status',value:3}],undefined,{magical:true});
  // Irresistible Magic (wizard 6) takes 1 off that bonus, and off nothing else.
  const caster={id:'w',side:'pc' as const,level:6,className:'Wizard',feats:[{name:'Irresistible Magic',level:6,category:'Class' as const,publishedFeatSourceId:'feats:52cygjzHfSD0YhEA'}]},fireball={rank:3,isCantrip:false,isFocus:false,traits:['fire']};
  assert.equal(resolveSpellSave({...caster,feats:[]},actor,fireball,save,10,20).total-resolveSpellSave(caster as never,actor,fireball,save,10,20).total,1,name+' irresistible');
  assert.equal(resolveSpellSave({...caster,feats:[]},shadow,fireball,save,10,20).total-resolveSpellSave(caster as never,shadow,fireball,save,10,20).total,magicSave(shadow,save).some(m=>m.type==='status'&&m.value>0)?1:0);
  const ordinaryStack=resolveRolledEffectSave(actor,save,10,20,[],[{source:'test:larger-status',type:'status',value:3}],undefined,{magical:false});
  assert.equal(stacked.total,ordinaryStack.total,name+' no status double-counting');
 }
}
console.log('Published magical-effect save bonuses: source ownership, all saves, unknown origin and typed stacking.');

import {S5_GILDED_BARNACLE_ENCOUNTER} from '../src/data/sessionFive';
import {publishedEnemyMagicalRangedStrike} from '../src/lib/rules/integration/lowLevelMonsterPassives';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {strikeGreenlightIssues} from '../src/lib/rules/integration/strikeGreenlight';
import {strikeWeaponNativeIssues} from '../src/lib/rules/integration/strikeWeaponCapability';
{
 const placement=S5_GILDED_BARNACLE_ENCOUNTER.enemies.find(e=>e.id==='s5-boss-tide-arcanist')!;
 assert.equal(placement.compendiumId,'pathfinder-npc-core:SK7BA4K7ALWtfNBe');
 const encounter={...S5_GILDED_BARNACLE_ENCOUNTER,enemies:[placement]};
 const watchmage=initializeCombatants([],encounter,[]).find(a=>a.side==='enemy')!;
 const bow=watchmage.weapons.find(w=>w.id==='eG1I4q5ccO1NpjXb')!,fist=watchmage.weapons.find(w=>w.id==='ZP5SzIci8DlvSpg8')!;
 const prey={...defenseActor('Guard'),side:'pc' as const,conditions:[],x:watchmage.x+1,y:watchmage.y,zFt:watchmage.zFt};
 const tiles=buildTileMap([]);
 const force=(a:Combatant,w:typeof bow,critical=false)=>planStrikeDamage(a,prey,w,[a,prey],1,critical,false,false,{tileMap:tiles},()=>1).extraPackets.filter(p=>p.type==='force');
 // The ritual takes place before initiative: the initial, unmodified spawn
 // must have its selected bow empowered and all three combat actions.
 assert.equal(watchmage.actionsRemaining,3);
 assert.equal(watchmage.attacksThisTurn,0);
 assert.equal(bow.name,'Shortbow');
 assert.ok(publishedEnemyMagicalRangedStrike(watchmage,bow));
 assert.equal(strikeDamageSource(watchmage,bow)?.magical,true);
 assert.deepEqual(strikeWeaponNativeIssues(watchmage,bow,encounter),[]);
 assert.deepEqual(force(watchmage,bow),[{amount:1,type:'force'}]);
 assert.deepEqual(force(watchmage,bow,true),[{amount:2,type:'force'}]);
 assert.deepEqual(force(watchmage,fist),[]);
 const unowned={...watchmage,abilities:watchmage.abilities?.filter(a=>a.name!=='Eldritch Arms')};
 assert.equal(publishedEnemyMagicalRangedStrike(unowned,bow),false);
 assert.deepEqual(force(unowned,bow),[]);
 assert.notEqual(strikeDamageSource(unowned,bow)?.magical,true);
 assert.ok(strikeWeaponNativeIssues(unowned,bow,encounter).length);
 assert.deepEqual(strikeGreenlightIssues(watchmage,bow.id,encounter),[]);
 console.log('Campaign Watchmage Eldritch Arms: precombat ritual, full first-turn actions, selected magical bow, force packet, source loss, native Strike.');
}

// The actual Session 5 boss has a Parry-trait offhand weapon. Ordinary
// Strike must not require the separate Parry action or grant passive AC.
{
 const placement=S5_GILDED_BARNACLE_ENCOUNTER.enemies.find(e=>e.id==='s5-boss-captain-varnish')!;
 const encounter={...S5_GILDED_BARNACLE_ENCOUNTER,enemies:[placement]};
 const captain=initializeCombatants([],encounter,[]).find(a=>a.side==='enemy')!;
 const w=captain.weapons.find(w=>w.name==='Main-Gauche')!;
 assert.ok(w.traits.includes('parry'));
 assert.deepEqual(strikeWeaponNativeIssues(captain,w,encounter),[]);
 assert.deepEqual(strikeGreenlightIssues(captain,w.id,encounter),[]);
 console.log('Actual Session 5 captain Main-Gauche ordinary native Strike passed.');
}

import {S5_WHARF_SHAKEDOWN_ENCOUNTER,S5_CUSTOMS_LOCKUP_ENCOUNTER} from '../src/data/sessionFive';
import {abilityGreenlightIssues} from '../src/lib/rules/integration/abilityGreenlight';
import {ownedNaturalMagicStrike} from '../src/lib/rules/integration/publishedNaturalMagic';
import {fixedStrikeRange,rangedStrikeLimitFt} from '../src/lib/rules/combat/weaponRange';
{
 const placement=S5_WHARF_SHAKEDOWN_ENCOUNTER.enemies.find(e=>e.id==='s5-wharf-draxie-1')!;
 assert.ok(placement);
 const encounter={...S5_WHARF_SHAKEDOWN_ENCOUNTER,enemies:[placement]};
 const draxie=initializeCombatants([],encounter,[]).find(a=>a.side==='enemy')!;
 const spark=draxie.weapons.find(w=>w.id==='hfMabMzyolY9p2Gw')!;
 assert.ok(ownedNaturalMagicStrike(draxie,spark));
 assert.deepEqual(fixedStrikeRange(spark),{limitFt:20});
 assert.equal(rangedStrikeLimitFt(spark,20,6),20);
 assert.deepEqual(strikeDamageSource(draxie,spark),{magical:true,ghostTouch:false,materials:[]});
 assert.deepEqual(strikeWeaponNativeIssues(draxie,spark,encounter),[]);
 assert.deepEqual(strikeGreenlightIssues(draxie,spark.id,encounter),[]);
 const noRoot={...draxie,monsterSaveRoot:undefined};
 assert.equal(ownedNaturalMagicStrike(noRoot,spark),false);
 assert.notEqual(strikeDamageSource(noRoot,spark)?.magical,true);
 assert.ok(strikeWeaponNativeIssues(noRoot,spark,encounter).length);
 assert.equal(ownedNaturalMagicStrike(draxie,{...spark,rangeIncrementFt:40}),false);
 assert.equal(ownedNaturalMagicStrike(draxie,{...spark,damageBonus:99}),false);
 const jaws=draxie.weapons.find(w=>w.name==='Jaws')!;
 assert.equal(ownedNaturalMagicStrike(draxie,jaws),false);
 assert.equal(jaws.reachFt,0);
 assert.deepEqual(strikeGreenlightIssues(draxie,jaws.id,encounter),[]);
 console.log('Pearl-Lure Draxie: exact magical ranged source, native Strike and 20-foot maximum; zero-reach Jaws native in shared square.');
}

// Actual Session 5 Pip uses Backstabber and Sneak Attack on the same Strike.
{
 const encounter=S5_CUSTOMS_LOCKUP_ENCOUNTER;
 const pip=initializeCombatants([],encounter,[]).find(a=>a.sourceEnemyId==='s5-customs-smuggler-1')!;
 const sneak=pip.abilities!.find(a=>a.ruleSlug==='sneak-attack')!;
 assert.ok(pip.weapons.some(w=>w.traits.some(t=>t.toLowerCase()==='backstabber')));
 assert.deepEqual(abilityGreenlightIssues(pip,sneak,encounter),[]);
 console.log('Session 5 Pip: native Sneak Attack and Backstabber are independently accounted in the Strike probe.');
}

import {activateCompiledEffect as activatePacketDefense,emptyCompiledEffects as emptyPacketDefense,type CompiledEffectDefinition as PacketDefenseDefinition} from '../src/lib/rules/effects/compiledEffects';
{
 // Independent live grants must not disappear when a reviewed innate
 // conditional resistance is selected, including its material exceptions.
 const grant=(actor:Combatant,defense:'immunity'|'resistance'|'weakness',damageType:string,value:number)=>{
  const sourceId='spell-effects:shared-packet-defense-'+defense;
  const definition:PacketDefenseDefinition={source:{id:sourceId,kind:'spell',name:'Packet defense fixture',origin:'fixture:packet-defense'},duration:{kind:'until-removed'},members:[{id:sourceId+'/rule:0',kind:'damage-defense',defense,damageType,value}]};
  return {...actor,compiledEffects:activatePacketDefense(emptyPacketDefense(),definition,{id:sourceId+':application',originId:actor.id,recipientId:actor.id,clock:{kind:'elapsed',nowSeconds:100}})};
 };
 const immune=grant(shadow,'immunity','fire',1);
 const immuneResult=resolveDamagePackets(immune,one('fire'),undefined,magic);
 assert.equal(immuneResult.total,0);
 assert.ok('conditionalSource' in immuneResult);
 assert.ok(immuneResult.immunities.includes('fire'));
 const resistant=grant(shadow,'resistance','fire',8);
 assert.equal(reviewed(resistant,'fire',magic),7);
 const weak=grant(shadow,'weakness','fire',3);
 assert.equal(reviewed(weak,'fire',magic),13);
 const metal=grant(automaton,'resistance','slashing',8);
 assert.equal(reviewed(metal,'slashing',{...mundane,materials:['adamantine']}),7);
 assert.equal(reviewed(automaton,'slashing',{...mundane,materials:['adamantine']}),15);
 const landed=applyCombatDamage([immune],{targetId:immune.id,rawDamage:15,damageType:'fire',extra:{damageSource:magic}},undefined,()=>1);
 assert.equal(landed.damage,0);
 assert.equal(landed.state[0].currentHp,immune.currentHp);
 const id='spell-effects:elapsed-packet-defense-fixture';
 const timedDefinition:PacketDefenseDefinition={source:{id,kind:'spell',name:'Timed fire immunity',origin:'fixture:packet-defense'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{id:id+'/rule:0',kind:'damage-defense',defense:'immunity',damageType:'fire',value:1}]};
 const timed={...shadow,compiledEffects:activatePacketDefense(emptyPacketDefense(),timedDefinition,{id:id+':application',originId:shadow.id,recipientId:shadow.id,clock:{kind:'elapsed',nowSeconds:100}})};
 for(const [nowSeconds,damage] of [[159,0],[160,10],[undefined,10]] as const){
  const result=applyCombatDamage([timed],{targetId:timed.id,rawDamage:15,damageType:'fire',extra:{damageSource:magic,nowSeconds}},undefined,()=>1);
  assert.equal(result.damage,damage);
  assert.equal(result.state[0].currentHp,timed.currentHp-damage);
  const generic={...timed,monsterSaveRoot:undefined,resistances:[]};
  assert.equal(resolveDamagePackets(generic,one('fire'),undefined,magic,{nowSeconds}).total,damage===0?0:15);
 }

}

import {hasCriticalHitImmunity} from '../src/lib/damagePackets';
{
 const ooze=defenseActor('Sewer Ooze');
 assert.ok(hasCriticalHitImmunity(ooze));
 assert.deepEqual(explicitEffectTraitImmunities(ooze,['visual']),['visual']);
 assert.deepEqual(explicitEffectTraitImmunities(ooze,['auditory']),[]);
 assert.equal(hasCriticalHitImmunity(defenseActor('Guard')),false);
}

// Guard source predicate is object-only, not a general Seek or initiative bonus.
{
 const guard=defenseActor('Guard');
 const base=resolveCombatPerceptionCheck(guard,{action:'seek'}).total;
 assert.equal(resolveCombatPerceptionCheck(guard,{action:'seek',findingConcealedObject:true}).total,base+1);
 assert.equal(resolveCombatPerceptionCheck(guard,{initiative:true,findingConcealedObject:true}).total,resolveCombatPerceptionCheck(guard,{initiative:true}).total);
 assert.equal(ownedCheckModifiers({...guard,monsterSaveRoot:undefined},{kind:'perception',statistic:'perception',action:'seek',finding:'concealed-object'}).length,0);
 const mitflit=defenseActor('Mitflit');
 assert.equal(mitflit.abilities?.find(a=>a.name==='Speak with Animals (Arthropods Only, At Will)')?.publishedSpellSourceId,'spells:BBvV7qoXGdw09q1C');
}

// A published board-dependent defense uses the actual adjacent allied bodies,
// not a manual toggle or a campaign-specific statblock adjustment.
import {getEffectiveAC} from '../src/lib/rules/combat/statistics';
import {classFeatSpatialSaveModifiers} from '../src/lib/rules/combat/classFeatPassives';
import {checkCreatureLine} from '../src/lib/rules/combat/visibility';
for(const name of ['Hobgoblin Soldier','Hobgoblin Archer','Hobgoblin General']){
 const a={...defenseActor(name),x:3,y:3,zFt:0};
 const left={...a,id:'formation-left',x:2};
 const right={...a,id:'formation-right',x:4};
 const tiles=buildTileMap([]);
 const unblocked=(u:Combatant,v:Combatant)=>!checkCreatureLine(u,v,tiles).blocked;
 const ac=(owner:Combatant,allies:Combatant[])=>getEffectiveAC(owner,null,[owner,...allies],tiles).ac;
 const total=(owner:Combatant,allies:Combatant[],save:'fortitude'|'reflex'|'will',area:boolean,extra:import('../src/lib/rules/resolution/modifiers').NumericModifier[]=[])=>{
  const modifiers=classFeatSpatialSaveModifiers([owner,...allies],owner,save,[],area,unblocked);
  return resolveRolledEffectSave(owner,save,10,20,[],[...modifiers,...extra]).total;
 };
 assert.equal(ac(a,[left,right]),ac(a,[])+1,name+' two adjacent allies');
 for(const invalid of [[left],[left,left],[left,{...right,x:6}],[left,{...right,zFt:15}],[left,{...right,defeated:true}],[left,{...right,side:'pc' as const}],[left,{...right,mergedFamiliar:true}]]){
  assert.equal(ac(a,invalid),ac(a,[]),name+' no second adjacent ally');
  assert.equal(total(a,invalid,'reflex',true),total(a,[],'reflex',true));
 }
 for(const save of ['fortitude','reflex','will'] as const){
  assert.equal(total(a,[left,right],save,false),total(a,[],save,false)+1);
  assert.equal(total(a,[left,right],save,true),total(a,[],save,true)+(save==='reflex'?2:1));
  assert.equal(total(a,[left,right],save,true,[{source:'cover',type:'circumstance',value:4}]),total(a,[],save,true,[{source:'cover',type:'circumstance',value:4}]),'typed bonus does not stack with stronger cover');
 }
 const unowned={...a,abilities:a.abilities?.filter(x=>x.name!=='Formation')};
 const rewritten={...a,abilities:a.abilities?.map(x=>x.name==='Formation'?{...x,description:'Modified formation'}:x)};
 for(const owner of [unowned,rewritten,{...a,monsterSaveRoot:undefined}]){
  assert.equal(ac(owner,[left,right]),ac(owner,[]));
  assert.equal(total(owner,[left,right],'reflex',true),total(owner,[],'reflex',true));
 }
 assert.equal(classFeatSpatialSaveModifiers([a,left,right],a,'reflex',[],true,(_u,v)=>v.id===left.id).length,0);
}
console.log('Published spatial defensive modifiers passed.');
