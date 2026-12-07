import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {flingMagicRequest,drinkChaliceRequest} from '../src/lib/rules/integration/thaumaturgeActions';
import {IMPLEMENT_HAND_ID} from '../src/lib/rules/integration/thaumaturge';
import {replayRegenerationCheckpoint} from '../src/lib/rules/integration/regenerationCheckpointReplay';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {hero,enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const encounter={...geometry.encounter,id:'regen-implement-families'};
const implementer:Combatant={...hero,className:'Thaumaturge',level:3,classDC:28,heldWeaponHands:{[IMPLEMENT_HAND_ID]:1},thaumaturgeImplement:'wand',thaumaturgeWandType:'fire',actionsRemaining:3};
const target:Combatant={...enemy,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},reactionAvailable:false};
function fixture(actor:Combatant,recipient:Combatant){
 const grant={recipientId:recipient.id,sourceId:'fixture:implement',amount:5,deactivationTypes:['fire'],activation:'active' as const};
 const authority={encounterId:encounter.id,grants:[grant],recipientTurnIndices:new Map([[recipient.id,recipient.id===actor.id?1:0]])};
 const ground={...geometry,encounter,strike:{...geometry.strike,encounter,turnOwnerId:actor.id,regeneration:authority}};
 return {grant,authority,ground};
}

{
 const f=fixture(implementer,target);
 const initial=initialCombatantSnapshot([implementer,target]);
 const request=flingMagicRequest('regen-wand',implementer.id,target.id,true);
 const done=dispatchCombatAction(initial,request,0,f.ground,{next:()=>0.1});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 assert.equal(done.snapshot.state[0].actionsRemaining,1);
 assert.ok(done.snapshot.state[1].currentHp<100);
 assert.ok(done.snapshot.receipts[0].changes.some(c=>c.type==='thaumaturge.wand-damage'&&c.data.regenerationBound===true));
 assert.equal(replayRegenerationCheckpoint(encounter.id,initial.state,[f.grant],{},done.snapshot,implementer.id,1,f.ground).committed.get(target.id)?.suppressions[0].throughTurnEnd,1);
}
{
 const actor:Combatant={...implementer,thaumaturgeImplement:'chalice',currentHp:20,maxHp:100};
 const f=fixture(actor,actor);
 const initial=initialCombatantSnapshot([actor,target]);
 const request=drinkChaliceRequest('regen-chalice',actor.id,actor.id,'drain');
 const done=dispatchCombatAction(initial,request,0,f.ground,{next:()=>.5});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 assert.equal(done.snapshot.state[0].currentHp,29);
 assert.equal(done.snapshot.state[0].actionsRemaining,2);
 assert.equal(replayRegenerationCheckpoint(encounter.id,initial.state,[f.grant],{},done.snapshot,actor.id,1,f.ground).committed.size,0);
 const damaged=applyCombatDamage(initial.state,{targetId:actor.id,rawDamage:1,damageType:'fire'},actor.id,()=>1,f.authority).state;
 const suppressed=initialCombatantSnapshot(damaged);
 const healed=dispatchCombatAction(suppressed,request,0,f.ground,{next:()=>.5});
 assert.ok(healed.route.route==='resolver'&&healed.route.result.status==='completed',JSON.stringify(healed.route));
 assert.equal(healed.snapshot.state[0].currentHp,damaged[0].currentHp+9);
 assert.deepEqual(healed.snapshot.state[0].regenerationState,damaged[0].regenerationState);
}
console.log('Regeneration Thaumaturge damage and ordinary healing replay passed.');
