import {settleRegenerationHpLoss} from '../src/lib/rules/integration/nativeRegenerationAuthority';
import {executeEndTurn,endTurnRequest} from '../src/lib/rules/integration/nativeTurnBoundary';
import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {wispFeedRequest} from '../src/lib/rules/integration/wispAbilities';
import {wispRootId} from '../src/lib/rules/integration/wispSpellImmunity';
import {replayRegenerationCheckpoint} from '../src/lib/rules/integration/regenerationCheckpointReplay';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {settleRegenerationActorBoundary} from '../src/lib/rules/integration/regeneration';
import {hero,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const placement=instantiateCreature({compendiumId:wispRootId,id:'regen-wisp',spawnX:1,spawnY:0});
const encounter={...geometry.encounter,id:'regen-ordinary-healing',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]};
const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,currentHp:20,maxHp:60,actionsRemaining:3};
const victim={...hero,conditions:[{name:'Frightened' as const,value:1}]};
const grant={recipientId:actor.id,sourceId:'fixture:wisp-regeneration',amount:5,deactivationTypes:['piercing'],activation:'active' as const};
const authority={encounterId:encounter.id,grants:[grant],recipientTurnIndices:new Map([[actor.id,1]])};
const ground={...geometry,encounter,strike:{...geometry.strike,encounter,turnOwnerId:actor.id,regeneration:authority}};
const initial=initialCombatantSnapshot([actor,victim]);
const request=wispFeedRequest('regen-feed',actor.id);
const done=dispatchCombatAction(initial,request,0,ground,{next:()=>.5});
assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
assert.equal(done.snapshot.state[0].currentHp,26);
assert.equal(done.snapshot.state[0].actionsRemaining,2);
assert.ok(done.snapshot.receipts[0].changes.some(c=>c.type==='primitive.native-healing'));
assert.equal(replayRegenerationCheckpoint(encounter.id,initial.state,[grant],{},JSON.parse(JSON.stringify(done.snapshot)),actor.id,1,ground).committed.size,0);
assert.equal(dispatchCombatAction(done.snapshot,{...request,id:'regen-feed-repeat'},done.snapshot.revision,ground,{next:()=>.5}).snapshot.revision,done.snapshot.revision);

// Ordinary healing remains available while regeneration is suppressed. It
// neither clears suppression nor replaces or advances the regeneration clock.
const damaged=applyCombatDamage(initial.state,{targetId:actor.id,rawDamage:1,damageType:'piercing'},actor.id,()=>1,authority).state;
const suppressions=damaged[0].regenerationState!.suppressions;
assert.equal(suppressions[0].throughTurnEnd,2);
const suppressed=initialCombatantSnapshot(damaged);
const healed=dispatchCombatAction(suppressed,request,0,ground,{next:()=>.5});
assert.ok(healed.route.route==='resolver'&&healed.route.result.status==='completed',JSON.stringify(healed.route));
assert.equal(healed.snapshot.state[0].currentHp,damaged[0].currentHp+6);
assert.deepEqual(healed.snapshot.state[0].regenerationState,damaged[0].regenerationState);
const atEnd=settleRegenerationActorBoundary(healed.snapshot.state,[grant],actor.id,encounter.id,1,'end');
const atStart=settleRegenerationActorBoundary(atEnd,[grant],actor.id,encounter.id,2,'start');
assert.equal(atStart[0].currentHp,healed.snapshot.state[0].currentHp);
console.log('Native ordinary healing preserves regeneration suppression and checkpoint ownership.');


// End-of-source-turn expiration must restore the effective cap before the
// next recipient regenerates. Removing Drained never itself restores HP.
{
 const owner={...hero,id:'expiry-owner'};
 const recipient={...actor,level:5,currentHp:55,maxHp:60,conditions:[{name:'Drained' as const,value:1,durationRounds:1,expiresOnId:owner.id,expiresAt:'end' as const}]};
 const clock={...authority,recipientTurnIndices:new Map([[recipient.id,0]])};
 const start=initialCombatantSnapshot([owner,recipient]);
 const g={turnOwnerId:owner.id,round:1,encounterId:encounter.id,regeneration:clock};
 const result=executeEndTurn(start,endTurnRequest('regen-expiry',owner.id),g,0,{next:()=>.5});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const healed=result.snapshot.state[1];
 assert.equal(healed.currentHp,60);
 assert.ok(!healed.conditions.some(c=>c.name==='Drained'));
 assert.equal(healed.regenerationState?.lastStart,1);
 assert.equal(healed.actionsRemaining,3);
 const replay=replayRegenerationCheckpoint(encounter.id,start.state,[grant],{},result.snapshot,recipient.id,1,{...ground,strike:{...ground.strike,turnOwnerId:owner.id,regeneration:clock}});
 assert.equal(replay.recipientTurnIndices.get(recipient.id),1);
 assert.equal(replay.committed.get(recipient.id)?.lastStart,1);
}
console.log('Regeneration observes prior-source condition expiration before next-turn healing.');


// Explicit HP loss and temporary HP are separate pools; the active grant
// protects a zero-HP recipient without suppression from a made-up type.
{
 const recipient={...actor,currentHp:2,tempHp:10};
 const start=initialCombatantSnapshot([recipient,victim]);
 const loss=settleRegenerationHpLoss(start.state,recipient.id,2,recipient.id,authority);
 assert.equal(loss.hpLost,2);
 assert.equal(loss.state[0].currentHp,0);
 assert.equal(loss.state[0].tempHp,10);
 assert.equal(loss.state[0].defeated,false);
 assert.ok(loss.state[0].conditions.some(c=>c.name==='Dying'));
 assert.equal(loss.state[0].regenerationState,undefined);
 const suppressed=applyCombatDamage([{...recipient,tempHp:0},victim],{targetId:recipient.id,rawDamage:1,damageType:'piercing'},recipient.id,()=>1,authority).state;
 const dead=settleRegenerationHpLoss(suppressed,recipient.id,1,recipient.id,authority);
 assert.equal(dead.state[0].defeated,true);
 assert.deepEqual(dead.state[0].regenerationState,suppressed[0].regenerationState);
 assert.throws(()=>settleRegenerationHpLoss(suppressed,recipient.id,1,recipient.id),/authority/);
}
console.log('Direct HP loss uses regeneration protection without damage or temporary-HP absorption.');
