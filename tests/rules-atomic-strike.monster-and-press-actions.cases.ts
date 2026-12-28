import { pairedActivityRequest } from '../src/lib/rules/integration/basicCombatActions';
import type {Combatant} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import assert from 'node:assert/strict';
import { initialCombatantSnapshot, previewBasicAction, equipmentRequest, strikeRequest, dispatchCombatAction, resumeCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { SeededRandom } from '../src/lib/rules/core/transactionSupport';
import {directSaveSpellRequest,previewDirectSaveSpell,executeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {SpellEntry} from '../src/types/pf2e';
import {getEffectiveAC,resolveEffectSave,tickConditionDurations} from '../src/lib/combatEngine';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {reviewedBosunPike,bosunPikeShift,bosunRootId,FORCED_STEP_EFFECT,applyPikeForcedStep} from '../src/lib/rules/integration/bosunPike';
import {reviewedBosunFist} from '../src/lib/rules/integration/bosunPike';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {bosunCommandRequest,chooseBosunCommand} from '../src/lib/rules/integration/bosunCommand';
import {combatStatusCandidates} from '../src/lib/rules/integration/combatConditionModifiers';
import {computeReachableCells} from '../src/lib/combatEngine';
import {dockhandSwigRequest,dockhandSwigIssue} from '../src/lib/rules/integration/dockhandSwig';
import {dockhandSwigModifiers} from '../src/lib/rules/integration/combatConditionModifiers';
import {strikeVariantRequest} from '../src/lib/rules/integration/strikeVariants';
import { sword, hero, enemy, encounter, tileMap, geometry, defensiveGeometry } from './rules-atomic-strike.core-reactions-checkpoints.cases';
import { directSpell, directCaster, spellHero, spellGeometry, spellSelection } from './rules-atomic-strike.spell-transactions.cases';


const bosunEncounter={...encounter,id:'pike-fixture',terrainTiles:[],pcSpawns:[],enemies:[instantiateCreature({compendiumId:bosunRootId,id:'bosun-fixture',spawnX:2,spawnY:2})]};
let bosun={...initializeCombatants([],bosunEncounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
const pike=reviewedBosunPike(bosun)!;
assert.ok(pike,'exact published melee pike recognized');
const pikeVictim={...hero,x:3,y:2,ac:1,maxHp:200,currentHp:200,reactionAvailable:false};
const pikeGeometry={encounter:bosunEncounter,tileMap,strike:{...geometry.strike,encounter:bosunEncounter,turnOwnerId:bosun.id}};
const pikeDraw=dispatchCombatAction(initialCombatantSnapshot([bosun,pikeVictim]),equipmentRequest('pike-draw',bosun.id,'basic:draw',{kind:'weapon',weaponId:pike.id}),0,pikeGeometry,new SeededRandom(42));
assert.equal(pikeDraw.route.route,'resolver');
assert.equal(pikeDraw.snapshot.state[0].actionsRemaining,2);
assert.equal(pikeDraw.snapshot.state[0].heldWeaponHands?.[pike.id],1);
bosun={...pikeDraw.snapshot.state[0],actionsRemaining:3};
const pikeReq=pairedActivityRequest('pike-reposition','pike-and-strike',bosun.id,pikeVictim.id,[pike.id]);
assert.ok(bosunPikeShift(bosun,pikeVictim,[bosun,pikeVictim],bosunEncounter,tileMap));
assert.equal(reviewedBosunPike({...bosun,monsterSaveRoot:undefined}),undefined);
assert.equal(bosunPikeShift(bosun,{...pikeVictim,conditions:[{name:'Grabbed'}]},[bosun,pikeVictim],bosunEncounter,tileMap),undefined);
const pikeResult=dispatchCombatAction(initialCombatantSnapshot([bosun,pikeVictim]),pikeReq,0,pikeGeometry,new SeededRandom(42));
assert.equal(pikeResult.snapshot.state[0].actionsRemaining,1);
assert.equal(pikeResult.snapshot.state[0].attacksThisTurn,1);
assert.ok(pikeResult.snapshot.state[1].currentHp<200);
assert.notDeepEqual([pikeResult.snapshot.state[1].x,pikeResult.snapshot.state[1].y],[3,2]);
const pikePlacement=pikeResult.snapshot.receipts.flatMap(r=>r.changes).find(c=>c.type===FORCED_STEP_EFFECT)!;
assert.ok(pikePlacement);
const coveredVictim={...pikeVictim,diagonalStepsThisTurn:2,conditions:[{name:'Taking Cover' as const}]};
const displacedVictim=applyPikeForcedStep([bosun,coveredVictim],pikePlacement)[1];
assert.equal(displacedVictim.diagonalStepsThisTurn,2);
assert.ok(!displacedVictim.conditions.some(c=>c.name==='Taking Cover'));
assert.throws(()=>applyPikeForcedStep([bosun,{...coveredVictim,x:4}],pikePlacement));
assert.throws(()=>applyPikeForcedStep([bosun,coveredVictim],{...pikePlacement,source:{...pikePlacement.source,id:'foreign'}}));
const pikeMiss={...pikeVictim,ac:100};
const missed=dispatchCombatAction(initialCombatantSnapshot([bosun,pikeMiss]),{...pikeReq,id:'pike-miss'},0,pikeGeometry,new SeededRandom(42));
assert.equal(missed.snapshot.state[0].actionsRemaining,1);
assert.equal(missed.snapshot.state[0].attacksThisTurn,1);
assert.equal(missed.snapshot.state[1].currentHp,200);
assert.deepEqual([missed.snapshot.state[1].x,missed.snapshot.state[1].y],[3,2]);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...bosun,monsterSaveRoot:undefined},pikeVictim]),pikeReq,0,pikeGeometry,new SeededRandom(42)).snapshot.revision,0);
console.log('Published Bosun two-action conditional pike reposition regression passed.');

const bosunFist=reviewedBosunFist(bosun)!;
assert.ok(bosunFist);
const bothReq=pairedActivityRequest('pike-fist','pike-and-strike',bosun.id,pikeVictim.id,[pike.id,bosunFist.id]);
const both=dispatchCombatAction(initialCombatantSnapshot([bosun,pikeVictim]),bothReq,0,pikeGeometry,new SeededRandom(42));
assert.equal(both.snapshot.state[0].actionsRemaining,1);
assert.equal(both.snapshot.state[0].attacksThisTurn,2);
assert.deepEqual([both.snapshot.state[1].x,both.snapshot.state[1].y],[3,2]);
const bothMiss=dispatchCombatAction(initialCombatantSnapshot([bosun,pikeMiss]),{...bothReq,id:'pike-fist-miss'},0,pikeGeometry,new SeededRandom(42));
assert.equal(bothMiss.snapshot.state[0].attacksThisTurn,1);
assert.equal(bothMiss.snapshot.state[1].currentHp,200);
const ko={...pikeVictim,currentHp:3,maxHp:20};
const koResult=applyCombatDamage([bosun,ko],{targetId:ko.id,rawDamage:10,damageType:'bludgeoning',isCrit:true,extra:{attackerId:bosun.id,nonlethal:true}},bosun.id,()=>1);
const knocked=koResult.state.find(c=>c.id===ko.id)!;
assert.equal(knocked.currentHp,0);
assert.equal(knocked.conditions.some(c=>c.name==='Dying'),false);
assert.ok(knocked.conditions.some(c=>c.name==='Unconscious'));
assert.equal(knocked.defeated,false);
// Player Core p. 410: any primary-PC knockout at 0 HP relocates initiative,
// including a nonlethal knockout that never applies Dying.
assert.equal(koResult.initiativeShift?.actorId,ko.id);
assert.equal(koResult.initiativeShift?.ownerIndex,1);
assert.equal(koResult.state[0].id,ko.id);
assert.equal(koResult.state[1].id,bosun.id);
assert.equal(knocked.reactionAvailable,false);
console.log('Bosun conditional second Strike, deferred MAP and nonlethal knockout passed.');

const commandEncounter={...bosunEncounter,enemies:[...bosunEncounter.enemies,instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'dockhand-fixture',spawnX:2,spawnY:3})]};
const commandState=initializeCombatants([],commandEncounter,[]);
const commander=commandState.find(c=>c.sourceEnemyId==='bosun-fixture')!;
const recipient=commandState.find(c=>c.sourceEnemyId==='dockhand-fixture')!;
const cmdGeometry={encounter:commandEncounter,tileMap,strike:{...pikeGeometry.strike,encounter:commandEncounter,turnOwnerId:commander.id}};
const cmdReq=bosunCommandRequest('command-one',commander.id,recipient.id,'attack');
const cmdSnapshot=initialCombatantSnapshot([commander,recipient]);
const cmd=dispatchCombatAction(cmdSnapshot,cmdReq,0,cmdGeometry,new SeededRandom(42));
const cmdActor=cmd.snapshot.state.find(c=>c.id===commander.id)!;
const cmdRecipient=cmd.snapshot.state.find(c=>c.id===recipient.id)!;
assert.equal(cmdActor.actionsRemaining,commander.actionsRemaining-1,JSON.stringify(cmd.route));
assert.equal(cmdActor.attacksThisTurn,commander.attacksThisTurn);
assert.equal(combatStatusCandidates(cmdRecipient,'attack').find(m=>m.source==='bosun-command')?.value,2);
assert.equal(dispatchCombatAction(cmd.snapshot,{...cmdReq,id:'command-repeat'},cmd.snapshot.revision,cmdGeometry,new SeededRandom(42)).snapshot.revision,cmd.snapshot.revision);
assert.equal(dispatchCombatAction(cmdSnapshot,{...cmdReq,id:'command-self',targetIds:[commander.id]},0,cmdGeometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([commander,{...recipient,languages:undefined}]),cmdReq,0,cmdGeometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([commander,{...recipient,conditions:[{name:'Deafened'}]}]),cmdReq,0,cmdGeometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(chooseBosunCommand(commander,[commander],{encounterId:commandEncounter.id,round:1},tileMap,commandEncounter),undefined);
// Speech must be able to travel around a wall without permitting sound
// through a fully sealed partition or via an off-board route.
const soundCommander={...commander,x:1,y:1};
const soundRecipient={...recipient,x:3,y:1};
const soundWall=new Map<string,import('../src/types/pf2e').GridTile>();
for(let y=0;y<commandEncounter.gridHeight;y++)soundWall.set('2,'+y,{x:2,y,terrain:'wall'});
const soundGap=new Map(soundWall);soundGap.delete('2,0');
for(const [tiles,legal] of [[soundGap,true],[soundWall,false]] as const){
 const acousticGeometry={...cmdGeometry,tileMap:tiles,strike:{...cmdGeometry.strike,tileMap:tiles}};
 const soundStart=initialCombatantSnapshot([soundCommander,soundRecipient]);
 const soundCommand=dispatchCombatAction(soundStart,cmdReq,0,acousticGeometry,new SeededRandom(42));
 assert.equal(soundCommand.snapshot.revision!==0,legal);
 assert.equal(!!chooseBosunCommand(soundCommander,[soundCommander,soundRecipient],{encounterId:commandEncounter.id,round:1},tiles,commandEncounter),legal);
 if(legal)assert.equal(soundCommand.snapshot.state.find(c=>c.id===recipient.id)?.conditions.some(c=>c.name==='Bosun Command Attack'),true);
}
const expiredCommand=tickConditionDurations(cmd.snapshot.state,[recipient.id],'end').combatants;
assert.equal(expiredCommand.find(c=>c.id===recipient.id)!.conditions.some(c=>c.name==='Bosun Command Attack'),false);
const nextCmd=dispatchCombatAction(initialCombatantSnapshot(JSON.parse(JSON.stringify(expiredCommand))),bosunCommandRequest('command-next',commander.id,recipient.id,'speed'),0,{...cmdGeometry,strike:{...cmdGeometry.strike,round:2}},new SeededRandom(42));
const fastRecipient=nextCmd.snapshot.state.find(c=>c.id===recipient.id)!;
assert.ok(fastRecipient.conditions.some(c=>c.name==='Bosun Command Speed'));
const roomy={...commandEncounter,gridWidth:20,gridHeight:20};
const reachable=computeReachableCells({...fastRecipient,x:1,y:1},roomy,tileMap,[],'stride');
assert.ok(reachable.has(`${1+(recipient.speedFt+10)/5},1`));
console.log('Bosun Command exact allied target, language, immunity, per-round resource and recipient duration passed.');

const swigGeometry={...cmdGeometry,strike:{...cmdGeometry.strike,turnOwnerId:recipient.id}};
const swigReq=dockhandSwigRequest('swig-test',recipient.id);
const swigInit=initialCombatantSnapshot([recipient,commander]);
const swig=dispatchCombatAction(swigInit,swigReq,0,swigGeometry,new SeededRandom(42));
const drinking=swig.snapshot.state.find(c=>c.id===recipient.id)!;
assert.equal(drinking.actionsRemaining,recipient.actionsRemaining-2,JSON.stringify(swig.route));
assert.equal(drinking.attacksThisTurn,recipient.attacksThisTurn);
assert.deepEqual(dockhandSwigModifiers(drinking,'melee-damage'),[{source:'dockhand-swig:melee-damage',type:'item',value:2}]);
assert.equal(resolveEffectSave(drinking,'will',['fear']).total-resolveEffectSave(recipient,'will',['fear']).total,2);
assert.equal(resolveEffectSave(drinking,'will',['mental']).total,resolveEffectSave(recipient,'will',['mental']).total);
assert.equal(getEffectiveAC(drinking,null,[drinking],tileMap).ac,getEffectiveAC(recipient,null,[recipient],tileMap).ac-2);
const rearmed={...drinking,actionsRemaining:3};
assert.ok(dockhandSwigIssue(rearmed,[rearmed],{encounterId:commandEncounter.id,round:2},tileMap),'carried bottle already consumed');
assert.ok(dockhandSwigIssue({...recipient,conditions:[{name:'Sickened',value:1}]},[recipient],{encounterId:commandEncounter.id,round:1},tileMap));
let swigExpired=[drinking];
for(let i=0;i<10;i++)swigExpired=tickConditionDurations(swigExpired,[drinking.id],'start').combatants;
assert.equal(swigExpired[0].conditions.some(c=>c.name==='Dockhand Swig'),false);
assert.equal(getEffectiveAC(swigExpired[0],null,swigExpired,tileMap).ac,getEffectiveAC(recipient,null,[recipient],tileMap).ac);
assert.ok(dockhandSwigIssue({...JSON.parse(JSON.stringify(swigExpired[0])),actionsRemaining:3},swigExpired,{encounterId:commandEncounter.id,round:11},tileMap),'expiry does not restore consumed bottle');
console.log('Dockhand Swig inventory, typed benefits, off-guard, duration and restore passed.');

const orcDefender={...hero,id:'comb-pc-ferocious',sourceCharacterId:'ferocious',playerAncestry:'Orc',playerHeritage:'Hold-Scarred Orc',currentHp:1,feats:[{id:'orc-ferocity',name:'Orc Ferocity',category:'Ancestry' as const,level:1,slot:'Ancestry Feat 1',summary:'Orc Ferocity fixture',ruleStatus:'automated' as const}]};
const orcInit=initialCombatantSnapshot([enemy,orcDefender]);
const orcRequest=strikeRequest('orc-ferocity-window','enemy',orcDefender.id,'sword');
const orcPending=dispatchCombatAction(orcInit,orcRequest,0,defensiveGeometry,new SeededRandom(42));
assert.ok(orcPending.snapshot.pending,JSON.stringify(orcPending.route));
const orcChoice=orcPending.snapshot.pending!.choices.find(c=>c.actionId==='reaction:orc-ferocity')!;
assert.ok(orcChoice);
const orcDecision={id:'orc-ferocity-accept',transactionId:orcRequest.id,windowId:orcPending.snapshot.pending!.windowId,choiceId:orcChoice.id};
const orcResolved=resumeCombatAction(JSON.parse(JSON.stringify(orcPending.snapshot)),orcDecision,orcPending.snapshot.revision,defensiveGeometry,new SeededRandom(999));
assert.ok(orcResolved.route.route==='resolver'&&orcResolved.route.result.status==='completed',JSON.stringify(orcResolved.route));
const orcAfter=orcResolved.snapshot.state.find(c=>c.id===orcDefender.id)!;
assert.equal(orcAfter.currentHp,1);assert.equal(orcAfter.reactionAvailable,false);
assert.deepEqual(orcAfter.daily?.classFeatureDailyUses,['feats:PlhPpdwIV0rIAJ8K/frequency']);
assert.equal(orcAfter.orcFerocityChoice,undefined);
assert.equal(orcAfter.conditions.find(c=>c.name==='Wounded')?.value,1);
assert.deepEqual(resumeCombatAction(orcResolved.snapshot,orcDecision,orcPending.snapshot.revision,defensiveGeometry,new SeededRandom(1)).snapshot,orcResolved.snapshot);
const orcDeclined=resumeCombatAction(orcPending.snapshot,{...orcDecision,id:'orc-decline',choiceId:null},orcPending.snapshot.revision,defensiveGeometry,new SeededRandom(999));
assert.equal(orcDeclined.snapshot.state.find(c=>c.id===orcDefender.id)?.currentHp,0);
console.log('Orc Ferocity transaction accept, decline, restore and idempotency passed.');
// Exacting Strike: real Press transaction, final degree controls MAP. A
// prior attack is required and Haste's extra basic Strike cannot pay the cost.
export const exactFeat={id:'exact',name:'Exacting Strike',category:'Class' as const,level:1,actions:1 as const,summary:'fixture',ruleStatus:'automated' as const};
const exactHero={...hero,className:'Fighter',attacksThisTurn:1,feats:[exactFeat],weapons:[{...sword,attackBonus:10}]};
export const exactEnemy={...enemy,ac:15,currentHp:100,maxHp:100};
for(const [natural,expectedDegree,expectedMap] of [[5,'failure',1],[1,'criticalFailure',2],[10,'success',2],[20,'criticalSuccess',2]] as const){
 const fixture=initialCombatantSnapshot([exactHero,exactEnemy]);
 const req=strikeVariantRequest('exact-'+natural,'hero','feats:8tS5NzytLmgbq5hF','enemy','sword');
 let rolls=0;
 const result=dispatchCombatAction(fixture,req,0,geometry,{next:()=>rolls++===0?(natural-0.5)/20:0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.equal(result.snapshot.state[0].attacksThisTurn,expectedMap);
 assert.ok(result.snapshot.receipts[0].changes.some(c=>c.type==='strike.check'&&c.data.degree===expectedDegree));
}
for(const patch of [{attacksThisTurn:0},{feats:[]},{actionsRemaining:0,quickenedAction:true}]){
 const fixture=initialCombatantSnapshot([{...exactHero,...patch},exactEnemy]);
 const p=previewBasicAction(fixture,strikeVariantRequest('exact-illegal','hero','feats:8tS5NzytLmgbq5hF','enemy','sword'),geometry);
 assert.ok(p.route==='resolver'&&!p.result.allowed);
}
console.log('Exacting Strike: transactional Press, all four degrees and MAP regressions passed.');

// Actual native direct-save action: exact published Bone Armor must trigger
// within the same spell receipt, not a later side-effect transaction.
const armorPublished=instantiateCreature({compendiumId:'pathfinder-npc-core:8IVbWVMYUhBE4Yyc',id:'spell-armor',spawnX:1,spawnY:0});
const armorCastEncounter={...encounter,id:'armor-spell-fight',enemies:[armorPublished],terrainTiles:[],pcSpawns:[],flagEffects:[]};
const armorCastTarget={...initializeCombatants([],armorCastEncounter,[]).find(c=>c.side==='enemy')!,currentHp:20,maxHp:20,reactionAvailable:true,saves:{fortitude:0,reflex:0,will:0}};
const armorCastSpell:SpellEntry={...directSpell,id:'test:armor-bludgeoning',damageType:'bludgeoning',damageFormula:'1d4',saveOutcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}}};
const armorCastHero={...spellHero,currentHp:30,maxHp:30,saves:{fortitude:0,reflex:0,will:0},spellcasters:[{...directCaster,spells:[armorCastSpell]}]};
const armorCastGeometry={...spellGeometry,encounter:armorCastEncounter};
const armorCastInitial=initialCombatantSnapshot([armorCastHero,armorCastTarget]);
const armorCastSelection={...spellSelection,optionKey:buildCastOptions(armorCastHero)[0].key};
const armorCastRequest=directSaveSpellRequest('armor-direct-cast',armorCastSelection,armorCastTarget.id);
assert.ok(previewDirectSaveSpell(armorCastInitial,armorCastRequest,armorCastGeometry).allowed);
const armorCast=executeDirectSaveSpell(armorCastInitial,armorCastRequest,0,armorCastGeometry,{next:()=>0});
assert.equal(armorCast.status,'completed',JSON.stringify(armorCast));
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastTarget.id)?.currentHp,18);
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastTarget.id)?.reactionAvailable,false);
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastHero.id)?.currentHp,26);
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastHero.id)?.actionsRemaining,1);
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastHero.id)?.spellcasters?.[0].slotsUsed[1],1);
assert.equal(armorCast.snapshot.receipts[0].events.filter(e=>e.actionId==='creature:bone-armor'&&e.type==='damage.after').length,1);
assert.equal(executeDirectSaveSpell(JSON.parse(JSON.stringify(armorCast.snapshot)),armorCastRequest,0,armorCastGeometry,{next:()=>{throw Error('Bone Armor duplicate replay rolled');}}).status,'replayed');
console.log('Native direct save spell triggers Bone Armor in the same paid receipt and replays without rerolling.');

import {STAKE_CLIMAX_ENCOUNTER} from '../src/data/campaigns/starstone/sessionFourEncounters';
import {authoredEnemyHealingId,authoredEnemyHealingIssues,chooseAuthoredEnemyHealing} from '../src/lib/rules/integration/authoredEnemyHealing';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
{
 const enc={...STAKE_CLIMAX_ENCOUNTER,ambientLight:'bright' as const,terrainTiles:[]};
 const enemies=initializeCombatants([],enc,[]).filter(c=>c.side==='enemy');
 const source=enemies.find(c=>c.sourceEnemyId==='s4-cabal-surveyor')!;
 const index=source.abilities!.findIndex(a=>a.healingTarget!==undefined),ability=source.abilities![index];
 assert.ok(ability);assert.deepEqual(authoredEnemyHealingIssues(source,ability,enc),[]);
 const origin={...source,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3};
 const construct=enemies.find(c=>c.sourceEnemyId==='s4-alpha-siege-hound')!;
 const recipient={...construct,x:4,y:1,zFt:0,currentHp:1,conditions:[]};
 const g={encounter:enc,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:origin.id};
 const initial=initialCombatantSnapshot([origin,recipient]);
 const req=chooseAuthoredEnemyHealing(initial,origin.id,'mend-one',g)!;
 assert.ok(req);assert.equal(req.actionId,authoredEnemyHealingId(origin.sourceEnemyId!,index));
 const first=routeNativeDamageRequest(initial,req,g,{next:()=>.5});
 assert.ok(first?.route.kind==='native'&&first.route.result.status==='completed');
 assert.equal(first.route.result.snapshot.state[1].currentHp,26);
 assert.equal(first.route.result.snapshot.state[0].actionsRemaining,1);
 const reset=(s:typeof initial)=>({...s,state:s.state.map(a=>a.id===origin.id?{...a,actionsRemaining:3}:a)});
 const second=routeNativeDamageRequest(reset(first.route.result.snapshot),{...req,id:'mend-two'},g,{next:()=>.5});
 assert.ok(second?.route.kind==='native'&&second.route.result.status==='completed');
 assert.equal(routeNativeDamageRequest(reset(second.route.result.snapshot),{...req,id:'mend-three'},g,{next:()=>{throw Error('Exhausted healing must not roll');}})?.route.kind,'unsupported');
 const wrong=initialCombatantSnapshot([origin,{...recipient,traits:['human']}]);
 assert.equal(routeNativeDamageRequest(wrong,req,g,{next:()=>{throw Error('Invalid recipient must not roll');}})?.route.kind,'unsupported');
 console.log('Authored allied construct healing: shared effect, two-use ledger, action debit and invalid recipient rejection.');
}

import {heftCrateRequest} from '../src/lib/rules/integration/dockhandHeftCrate';
import {projectBattlefieldTiles,CRATE_TERRAIN_CHANGE} from '../src/lib/rules/integration/battlefieldObjects';
import {buildTileMap} from '../src/lib/rules/combat/gridGeometry';
{
 const dock={...recipient,x:2,y:3,currentHp:100,maxHp:100,actionsRemaining:3};
 const reactor={...hero,x:3,y:3,hasReactiveStrike:true,actionsRemaining:0,attacksThisTurn:2,currentHp:100,maxHp:100,saves:{fortitude:5,reflex:5,will:5}};
 const enc={...commandEncounter,terrainTiles:[{x:2,y:2,terrain:'cover' as const,objectKind:'crate' as const}],enemies:[commandEncounter.enemies[1]]};
 const tiles=buildTileMap(enc.terrainTiles);
 const g={encounter:enc,tileMap:tiles,strike:{...swigGeometry.strike,encounter:enc,tileMap:tiles,defensiveWindows:true,outcomeWindows:true}};
 const req=heftCrateRequest('heft-reactive',dock.id,{crateX:2,crateY:2,x:4,y:3});
 const rng={next:()=>0.999999};
 const opened=dispatchCombatAction(initialCombatantSnapshot([dock,reactor]),req,0,g,rng);
 const p=opened.snapshot.pending;
 assert.ok(p,JSON.stringify(opened.route));
 assert.equal(p.phase,'start');
 assert.equal(p.workingState.find(c=>c.id===dock.id)?.actionsRemaining,1);
 assert.ok(!p.changes.some(c=>c.type===CRATE_TERRAIN_CHANGE));
 const choice=p.choices.find(c=>c.actionId==='reaction:reactive-strike'&&c.reactorId===reactor.id);
 assert.ok(choice);
 for(const accept of [true,false]){
  const restored=JSON.parse(JSON.stringify(opened.snapshot));
  const result=resumeCombatAction(restored,{id:'heft-response:'+accept,transactionId:req.id,windowId:p.windowId,choiceId:accept?choice.id:null},restored.revision,g,rng);
  const receipt=result.snapshot.receipts.at(-1);
  assert.equal(receipt?.status,accept?'disrupted':'completed',JSON.stringify(result.route));
  assert.equal(result.snapshot.state.find(c=>c.id===dock.id)?.actionsRemaining,1);
  assert.equal(result.snapshot.state.find(c=>c.id===reactor.id)?.reactionAvailable,!accept);
  assert.equal(result.snapshot.state.find(c=>c.id===reactor.id)?.attacksThisTurn,2);
  const projected=projectBattlefieldTiles(enc,result.snapshot.receipts,result.snapshot.state,tiles);
  assert.equal(projected.get('2,2')?.objectKind,accept?'crate':undefined);
  assert.equal(receipt?.changes.some(c=>c.type===CRATE_TERRAIN_CHANGE),!accept);
 }
}
console.log('Heft Crate shared root Manipulate reaction, paid disruption and terrain journal passed.');
// Blade Brake (fighter 2 reaction): the shared forced-movement settlement
// anchors a fighter against a hostile push. 20+ ft becomes 5 ft; less is none.
import {settleRadialForcedMovement} from '../src/lib/rules/combat/legacyBoardMovement';
import {hero as brakeHero,enemy as brakeEnemy,encounter as brakeEncounter,tileMap as brakeTiles} from './rules-atomic-strike.core-reactions-checkpoints.cases';
{
 const fighter:Combatant={...brakeHero,id:'brake-fighter',className:'Fighter',level:2,x:3,y:3,feats:[{...classifyImportedFeat('Blade Brake','Class',2),slot:'Level 2 Class'}]};
 const pusher:Combatant={...brakeEnemy,id:'brake-pusher',x:2,y:3};
 const push=(feet:number,f:Combatant=fighter,origin:Combatant=pusher,bladeBrake=true)=>settleRadialForcedMovement([origin,f],origin.id,f.id,{direction:'away',feet},brakeEncounter,brakeTiles,{bladeBrake});
 const short=push(10),after=(r:ReturnType<typeof push>)=>r.state.find(c=>c.id===fighter.id)!;
 assert.deepEqual([short.status,short.distanceFt,after(short).x,after(short).reactionAvailable],['blocked',0,3,false]);
 const long=push(20);
 assert.deepEqual([long.status,long.distanceFt,after(long).x,after(long).reactionAvailable],['moved',5,4,false]);
 // Not chosen, no feat, no reaction, no melee weapon, or an ally's push: full movement. A foe who could answer the brake is no reason to go without it.
 for(const r of [push(10,fighter,pusher,false),push(10,{...fighter,feats:[]}),push(10,{...fighter,reactionAvailable:false}),push(10,{...fighter,weapons:fighter.weapons.map(w=>({...w,isRanged:true}))}),push(10,fighter,{...brakeHero,id:'brake-ally',x:2,y:3})])
  assert.deepEqual([r.status,r.distanceFt],['moved',10]);
 assert.equal(push(10,fighter,{...pusher,hasReactiveStrike:true} as Combatant).status,'blocked');
}
console.log('Blade Brake: chosen forced-movement anchor (20+ ft to 5 ft, less to none), reaction debit, requirements passed.');
