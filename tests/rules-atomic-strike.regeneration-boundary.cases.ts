import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {endTurnRequest,executeEndTurn,previewEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {hero,enemy} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {equipmentGeometry} from './rules-atomic-strike.outcome-and-paired-actions.cases';

// Native boundary owns regeneration when an independent encounter authority
// supplies the exact source and the latest recipient-slot clock.
{
 const id='regen-boundary',recipient:Combatant={...hero,id:'regen-owner',currentHp:10,maxHp:100,conditions:[{name:'Persistent Damage',damageType:'fire',damageFormula:'1'}],heroPoints:0};
 const g={turnOwnerId:recipient.id,round:1,encounterId:id,sizeGeometry:{encounter:{...equipmentGeometry.strike.encounter,id},tileMap:equipmentGeometry.strike.tileMap}};
 const grant={recipientId:recipient.id,sourceId:'reviewed:regeneration-fixture',amount:5,deactivationTypes:['fire'],activation:'active' as const};
 const authority={grants:[grant],encounterId:id,recipientTurnIndices:new Map([[recipient.id,1]])};
 const start=initialCombatantSnapshot([recipient,{...enemy,currentHp:100,maxHp:100}]);
 const request=endTurnRequest('regen-end-one',recipient.id);
 const first=executeEndTurn(start,request,{...g,regeneration:authority},0,{next:()=>.99});
 assert.equal(first.status,'completed',JSON.stringify(first));
 assert.equal(first.snapshot.state[0].currentHp,9);
 assert.equal(first.snapshot.state[0].regenerationState?.lastEnd,1);
 assert.equal(first.snapshot.state[0].regenerationState?.suppressions[0].throughTurnEnd,2);
 assert.equal(previewEndTurn(first.snapshot,endTurnRequest('missing-authority',enemy.id),{...g,turnOwnerId:enemy.id}).allowed,false);
 const second=executeEndTurn(first.snapshot,endTurnRequest('regen-enemy-end',enemy.id),{...g,turnOwnerId:enemy.id,regeneration:authority},first.snapshot.revision,new SeededRandom(1));
 assert.equal(second.status,'completed',JSON.stringify(second));
 assert.equal(second.snapshot.state[0].currentHp,9); // suppressed next start
 assert.equal(second.snapshot.state[0].regenerationState?.lastStart,2);
 const updated={...authority,recipientTurnIndices:new Map([[recipient.id,2]])};
 const third=executeEndTurn(second.snapshot,endTurnRequest('regen-end-two',recipient.id),{...g,round:2,regeneration:updated},second.snapshot.revision,new SeededRandom(2));
 assert.equal(third.status,'completed',JSON.stringify(third));
 assert.deepEqual(third.snapshot.state[0].regenerationState?.suppressions,[]);
 const fourth=executeEndTurn(third.snapshot,endTurnRequest('regen-enemy-end-two',enemy.id),{...g,round:2,turnOwnerId:enemy.id,regeneration:updated},third.snapshot.revision,new SeededRandom(3));
 assert.equal(fourth.status,'completed',JSON.stringify(fourth));
 assert.equal(fourth.snapshot.state[0].currentHp,14);
 assert.equal(fourth.snapshot.state[0].regenerationState?.lastStart,3);
 assert.equal(fourth.snapshot.state[0].actionsRemaining,3);
 assert.deepEqual(fourth.snapshot.receipts.at(-1)?.changes[0].data.regenerationClock,[{actorId:recipient.id,turn:3}]);
 assert.deepEqual(executeEndTurn(fourth.snapshot,endTurnRequest('regen-enemy-end-two',enemy.id),{...g,round:2,turnOwnerId:enemy.id,regeneration:updated},third.snapshot.revision,{next:()=>{throw Error('Replay must not roll');}}).snapshot,fourth.snapshot);
 const foreign={...authority,encounterId:'wrong'};
 assert.equal(previewEndTurn(start,request,{...g,regeneration:foreign}).allowed,false);
}
