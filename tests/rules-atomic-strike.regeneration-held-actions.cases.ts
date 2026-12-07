import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,updateLegacyCombatants} from '../src/lib/rules/integration/basicCombatActions';
import {wolfWorryRequest} from '../src/lib/rules/integration/monsterConstrict';
import {wolfKnockdownRequest,direWolfRootId,DIRE_WOLF_JAWS_ID} from '../src/lib/rules/integration/packAnimals';
import {replayRegenerationCheckpoint} from '../src/lib/rules/integration/regenerationCheckpointReplay';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {hero,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const placement=instantiateCreature({compendiumId:direWolfRootId,id:'regen-wolf',spawnX:1,spawnY:0});
const encounter={...geometry.encounter,id:'regen-held',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]};
const wolf={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:1};
const target={...hero,currentHp:100,maxHp:100,reactionAvailable:false,saves:{fortitude:0,reflex:0,will:0}};
const grant={recipientId:target.id,sourceId:'fixture:held',amount:5,deactivationTypes:['piercing','bludgeoning'],activation:'active' as const};
const authority={encounterId:encounter.id,grants:[grant],recipientTurnIndices:new Map([[target.id,0]])};
const ground={...geometry,encounter,strike:{...geometry.strike,encounter,turnOwnerId:wolf.id,regeneration:authority}};
const held={...target,conditions:[{name:'Grabbed' as const,sourceId:wolf.id,holdingReachFt:10,durationRounds:2,expiresOnId:wolf.id,expiresAt:'end' as const}]};
const initial=initialCombatantSnapshot([wolf,held]);
const worry=wolfWorryRequest('regen-worry',wolf.id,target.id);
const result=dispatchCombatAction(initial,worry,0,ground,{next:()=>0});
assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
assert.ok(result.snapshot.state[1].currentHp<100);
assert.equal(result.snapshot.state[0].attacksThisTurn,2);
assert.equal(result.snapshot.state[0].actionsRemaining,2);
assert.ok(result.snapshot.receipts[0].changes.some(c=>c.type==='damage.held-target'&&c.data.regenerationBound===true));
const replay=replayRegenerationCheckpoint(encounter.id,initial.state,[grant],{},result.snapshot,wolf.id,1,ground);
assert.equal(replay.committed.get(target.id)?.suppressions[0].throughTurnEnd,1);

// A published Knockdown is a followup Athletics check; the critical
// success damage belongs to the actual target, not the acting wolf.
const follow=initialCombatantSnapshot([{...wolf,lastStrikeHit:{targetId:target.id,weaponId:DIRE_WOLF_JAWS_ID},skills:{...wolf.skills,athletics:40}},target]);
const down=dispatchCombatAction(follow,wolfKnockdownRequest('regen-knockdown',wolf.id,target.id),0,ground,{next:()=>.95});
assert.ok(down.route.route==='resolver'&&down.route.result.status==='completed',JSON.stringify(down.route));
assert.ok(down.snapshot.state[1].conditions.some(c=>c.name==='Prone'));
assert.equal(down.snapshot.state[0].attacksThisTurn,1);
assert.ok(down.snapshot.receipts[0].changes.some(c=>c.type==='check.strike-followup'&&c.data.regenerationBound===true));
assert.equal(replayRegenerationCheckpoint(encounter.id,follow.state,[grant],{},down.snapshot,wolf.id,1,ground).committed.get(target.id)?.suppressions[0].throughTurnEnd,1);

// The guard must run before any callback or side effect, even with a clean
// initial state. A stamped recipient also blocks missing-authority writes.
let called=0;
const write=(s:typeof initial.state)=>{called++;return s.map(a=>({...a,currentHp:0}));};
assert.equal(updateLegacyCombatants(initial,write,authority),initial);
assert.equal(called,0);
const damaged=initialCombatantSnapshot(applyCombatDamage(initial.state,{targetId:target.id,rawDamage:1,damageType:'piercing'},wolf.id,()=>1,authority).state);
assert.equal(updateLegacyCombatants(damaged,write),damaged);
assert.equal(called,0);
assert.equal(updateLegacyCombatants(initial,write).revision,1);
assert.equal(called,1);
console.log('Regeneration held-target and followup damage replay; unjournaled mutation refusal passed.');
