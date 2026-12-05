import { equipmentRequest } from '../src/lib/rules/integration/basicCombatActions';
import assert from 'node:assert/strict';
import type { Combatant, WeaponAttack, CombatEncounterData } from '../src/types/pf2e';
import { initialCombatantSnapshot, previewBasicAction, strikeRequest, dispatchCombatAction, resumeCombatAction, moveRequest, updateLegacyCombatants } from '../src/lib/rules/integration/basicCombatActions';
import { SeededRandom } from '../src/lib/rules/core/transactionSupport';
import type {SpellEntry,SpellcasterProfile} from '../src/types/pf2e';
import {previewEffectLifecycleAction,executeEffectLifecycleAction,effectLifecycleRequest} from '../src/lib/rules/integration/atomicEffectAction';
import { huntersAimRequest } from '../src/lib/rules/integration/basicCombatActions';
import {CROSSBOW_ACE_COVER} from '../src/lib/rules/integration/equipmentActions';
import {CROSSBOW_ACE_DIVERSION} from '../src/lib/rules/integration/equipmentActions';
import {diversionAlertDC} from '../src/lib/rules/integration/createDiversion';
import {compiledSustainChoices,planLiveCompiledSustain} from '../src/lib/rules/integration/combatSustain';
import {planCompiledCackle} from '../src/lib/rules/integration/witchHexEffects';
import { sword, hero, enemy, geometry, attack, loaded } from './rules-atomic-strike.core-reactions-checkpoints.cases';
import { fist, bow } from './rules-atomic-strike.outcome-and-paired-actions.cases';
import { liveHero } from './rules-atomic-strike.spell-transactions.cases';
import { liveSustainReady } from './rules-atomic-strike.published-spells-and-effect-lifecycle.cases';

// Hunter's Aim: native two-action cost, one attack, prey and feat ownership,
// circumstance attack bonus and concealment bypass, never hidden bypass.
const aimBow:WeaponAttack={...sword,id:'aim-bow',name:'Bow',isRanged:true,rangeIncrementFt:60,traits:[]};
const aimHunter:Combatant={...hero,level:2,className:'Ranger',huntedPreyId:enemy.id,weapons:[aimBow],feats:[
 {id:'hunters-aim',name:"Hunter's Aim",category:'Class',level:2,actions:2,summary:'',ruleStatus:'automated'}
]};
const aimEnemy:Combatant={...enemy,conditions:[{name:'Concealed'}],x:2,currentHp:100,maxHp:100};
const aimReq=huntersAimRequest('aim-test',hero.id,enemy.id,aimBow.id);
const aimStart=initialCombatantSnapshot([aimHunter,aimEnemy]);
const aimPreview=previewBasicAction(aimStart,aimReq,geometry);
assert.ok(aimPreview.route==='resolver'&&aimPreview.result.allowed,JSON.stringify(aimPreview));
const aimRun=dispatchCombatAction(aimStart,aimReq,0,geometry,new SeededRandom(42));
assert.equal(aimRun.snapshot.state[0].actionsRemaining,1);
assert.equal(aimRun.snapshot.state[0].attacksThisTurn,1);
assert.ok(aimRun.snapshot.state[1].currentHp<100);
for(const a of [{...aimHunter,feats:[]},{...aimHunter,huntedPreyId:'different'},{...aimHunter,level:1},{...aimHunter,actionsRemaining:1},{...aimHunter,weapons:[{...aimBow,isRanged:false}]}]){
 const rejected=dispatchCombatAction(initialCombatantSnapshot([a,aimEnemy]),aimReq,0,geometry,new SeededRandom(42));
 assert.equal(rejected.snapshot.revision,0);
}
console.log("Hunter's Aim resolver: action cost, single attack, concealment, feat and prey validation passed.");

// Gravity Weapon records a qualifying weapon Strike before the flat check
// and attack roll. Misses, including concealment, consume the first Strike.
const gravityHero:Combatant={...hero,conditions:[{name:'Gravity Weapon',durationRounds:10}]};
const concealedGravityEnemy:Combatant={...enemy,conditions:[{name:'Concealed'}]};
const gravityMiss=dispatchCombatAction(initialCombatantSnapshot([gravityHero,concealedGravityEnemy]),strikeRequest('gravity-flat-miss','hero','enemy','sword'),0,geometry,{next:()=>0});
assert.equal(gravityMiss.snapshot.state[0].lastWeaponStrikeRound,1);
assert.equal(gravityMiss.snapshot.state[1].currentHp,enemy.currentHp);
assert.equal(gravityMiss.snapshot.state[0].actionsRemaining,2);
const gravityHardEnemy={...enemy,ac:100};
const gravityRollMiss=dispatchCombatAction(initialCombatantSnapshot([gravityHero,gravityHardEnemy]),strikeRequest('gravity-roll-miss','hero','enemy','sword'),0,geometry,{next:()=>0});
assert.equal(gravityRollMiss.snapshot.state[0].lastWeaponStrikeRound,1);
assert.equal(gravityRollMiss.snapshot.state[1].currentHp,enemy.currentHp);
const gravFist:WeaponAttack={...sword,id:'gravity-fist',traits:['Unarmed']};
const gravityUnarmed=dispatchCombatAction(initialCombatantSnapshot([{...gravityHero,weapons:[gravFist]},gravityHardEnemy]),strikeRequest('gravity-unarmed','hero','enemy','gravity-fist'),0,geometry,{next:()=>0});
assert.equal(gravityUnarmed.snapshot.state[0].lastWeaponStrikeRound,undefined);
console.log('Gravity Weapon first Strike round ledger survives misses and excludes unarmed attacks.');

const hunterRewardHero:Combatant={...hero,conditions:[{name:'Monster Hunter',vsId:'enemy'},{name:'Monster Warden',vsId:'enemy'}]};
const hunterRewardEnemy:Combatant={...enemy,currentHp:100,maxHp:100,conditions:[{name:'Monster Warden',vsId:'hero'}]};
const hunterInit=initialCombatantSnapshot([hunterRewardHero,hunterRewardEnemy]);
const hunterCheck=dispatchCombatAction(hunterInit,strikeRequest('monster-hunter-use','hero','enemy','sword'),0,geometry,new SeededRandom(42));
assert.ok(hunterCheck.route.route==='resolver'&&hunterCheck.route.result.status==='completed');
assert.ok(!hunterCheck.snapshot.state[0].conditions.some(c=>c.name==='Monster Hunter'));
assert.ok(hunterCheck.snapshot.state[0].conditions.some(c=>c.name==='Monster Warden'));
assert.ok(!hunterCheck.snapshot.state[1].conditions.some(c=>c.name==='Monster Warden'));
const hunterHidden=dispatchCombatAction(initialCombatantSnapshot([hunterRewardHero,{...hunterRewardEnemy,conditions:[...hunterRewardEnemy.conditions,{name:'Concealed'}]}]),strikeRequest('monster-hunter-flat','hero','enemy','sword'),0,geometry,{next:()=>0});
assert.ok(hunterHidden.snapshot.state[0].conditions.some(c=>c.name==='Monster Hunter'));
assert.ok(hunterHidden.snapshot.state[1].conditions.some(c=>c.name==='Monster Warden'));
console.log('Monster Hunter and Warden typed rewards consume on real attack rolls, not visibility flat checks.');

const aceBow:WeaponAttack={...sword,id:'ace-crossbow',name:'Crossbow',group:'crossbow',isRanged:true,reload:1,loaded:false,rangeIncrementFt:120};
const ace:Combatant={...hero,className:'Ranger',weapons:[aceBow],heldWeaponHands:{[aceBow.id]:2},conditions:[{name:'Prone'}],feats:[{id:'ace',name:'Crossbow Ace',category:'Class',level:1,summary:'',ruleStatus:'resolved'}]};
const aceReq=equipmentRequest('crossbow-ace-cover','hero',CROSSBOW_ACE_COVER,{kind:'weapon',weaponId:aceBow.id});
const aceState=initialCombatantSnapshot([ace,enemy]);
const acePreview=previewBasicAction(aceState,aceReq,geometry);
assert.ok(acePreview.route==='resolver'&&acePreview.result.allowed,JSON.stringify(acePreview));
const aceDone=dispatchCombatAction(aceState,aceReq,0,geometry,new SeededRandom(42));
assert.equal(aceDone.snapshot.state[0].actionsRemaining,2);
assert.equal(aceDone.snapshot.state[0].weapons[0].loaded,true);
assert.ok(aceDone.snapshot.state[0].conditions.some(c=>c.name==='Taking Cover'));
assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...ace,conditions:[]},enemy]),aceReq,0,geometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...ace,feats:[]},enemy]),aceReq,0,geometry,new SeededRandom(42)).snapshot.revision,0);
console.log('Crossbow Ace Take Cover + Reload action costs one action and validates cover and acquisition.');

const speakingAce={...ace,conditions:[],languages:['Common'],skills:{deception:10}};
const speakingEnemy={...enemy,languages:['Common'],perception:6};
const distractionRequest=equipmentRequest('ace-diversion','hero',CROSSBOW_ACE_DIVERSION,{kind:'weapon',weaponId:aceBow.id,diversionTargetId:enemy.id});
const distractionState=initialCombatantSnapshot([speakingAce,speakingEnemy]);
assert.equal(previewBasicAction(distractionState,distractionRequest,geometry).route,'resolver');
const distractionDone=dispatchCombatAction(distractionState,distractionRequest,0,geometry,new SeededRandom(42));
assert.equal(distractionDone.snapshot.state[0].actionsRemaining,2);
assert.equal(distractionDone.snapshot.state[0].weapons[0].loaded,true);
assert.equal(distractionDone.snapshot.state[0].conditions.some(c=>c.name==='Hidden'),false);
assert.equal(diversionAlertDC(distractionDone.snapshot.state[1],hero.id),20);
assert.equal(diversionAlertDC(distractionDone.snapshot.state[1],'another-actor'),16);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([speakingAce,{...speakingEnemy,languages:['Draconic']}]),distractionRequest,0,geometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([speakingAce,{...speakingEnemy,conditions:[{name:'Deafened'}]}]),distractionRequest,0,geometry,new SeededRandom(42)).snapshot.revision,0);

// Native board compiled Sustain and the atomic lifecycle resolver share settlement.
const liveSustainChoice=compiledSustainChoices(liveSustainReady,liveHero.id)[0];
assert.ok(liveSustainChoice);
const liveSustainPaid=planLiveCompiledSustain(liveSustainReady,liveHero.id,liveHero.id,liveSustainChoice);
assert.ok(liveSustainPaid);
assert.equal(liveSustainPaid[0].actionsRemaining,2);
assert.equal(compiledSustainChoices(liveSustainPaid,liveHero.id).length,0);
const liveSustainBroken=planLiveCompiledSustain(liveSustainReady,liveHero.id,liveHero.id,liveSustainChoice,'disrupted');
assert.ok(liveSustainBroken);
assert.equal(liveSustainBroken[0].compiledEffects,undefined);
const liveAtomicSustain=executeEffectLifecycleAction(initialCombatantSnapshot(liveSustainReady),effectLifecycleRequest('live-atomic-sustain',liveHero.id,'sustain',liveHero.id,liveSustainChoice.groupId),{effectId:liveSustainChoice.groupId,ownerId:liveHero.id,recipientId:liveHero.id,sourceId:liveSustainChoice.sourceId},{turnOwnerId:liveHero.id},0,{next:()=>{throw Error('Unexpected roll');}});
assert.equal(liveAtomicSustain.status,'completed');
assert.deepEqual(liveAtomicSustain.snapshot.state,liveSustainPaid);

const liveCackleSpell={id:'cackle-fixture',name:'Cackle',isFocus:true,isCantrip:false,actions:'free',traits:['concentrate','hex']} as import('../src/types/pf2e').SpellEntry;
const liveCackleState=liveSustainReady.map(c=>c.id===liveHero.id?{...c,focusSpells:[liveCackleSpell],focusPointsCurrent:1,hexCastThisTurn:false,actionsRemaining:0}:c);
const liveCackleResult=planCompiledCackle(liveCackleState,liveHero.id,liveHero.id,liveSustainChoice,20);
assert.ok(liveCackleResult&&!liveCackleResult.disrupted);
assert.equal(liveCackleResult.state[0].focusPointsCurrent,0);
assert.equal(liveCackleResult.state[0].actionsRemaining,0);
assert.equal(compiledSustainChoices(liveCackleResult.state,liveHero.id).length,0);

