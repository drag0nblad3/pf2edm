import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,pairedActivityRequest,quickDrawRequest,suddenChargeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {replayRegenerationCheckpoint} from '../src/lib/rules/integration/regenerationCheckpointReplay';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {hero,enemy} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {dual,armoredEnemy,outcomeGeometry,monk,fist,drawBlade,drawingHero,equipmentGeometry} from './rules-atomic-strike.outcome-and-paired-actions.cases';

function fixture(id:string,actor:Combatant,target:Combatant,base=outcomeGeometry,type='slashing'){
 const encounter={...base.encounter,id};
 const grant={recipientId:target.id,sourceId:'fixture:'+id,amount:5,deactivationTypes:[type],activation:'active' as const};
 const authority={encounterId:id,grants:[grant],recipientTurnIndices:new Map([[target.id,0]])};
 const ground={...base,encounter,strike:{...base.strike,encounter,turnOwnerId:actor.id,regeneration:authority}};
 const initial=initialCombatantSnapshot([actor,target]);
 return {initial,ground,authority,grant,restore:(snapshot:typeof initial)=>replayRegenerationCheckpoint(id,initial.state,[grant],{},JSON.parse(JSON.stringify(snapshot)),actor.id,1,ground)};
}

// Double Slice combines packets before resistance. The resulting typed
// damage owns precisely one suppression and one shared damage receipt.
for(const immune of [false,true]){
 const f=fixture('regen-double-'+immune,dual,{...armoredEnemy,immunities:immune?['slashing']:[]});
 const request=pairedActivityRequest('regen-double','double-slice',dual.id,armoredEnemy.id,['sword','other']);
 const result=dispatchCombatAction(f.initial,request,0,f.ground,new SeededRandom(42));
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const receipt=result.snapshot.receipts[0];
 assert.equal(receipt.changes.filter(c=>c.type==='strike.damage').length,1);
 assert.equal(receipt.changes.find(c=>c.type==='strike.damage')?.data.regenerationBound,true);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].attacksThisTurn,3);
 const raw=Number(receipt.events.find(e=>e.type==='damage.before')?.data.amount);
 assert.equal(result.snapshot.state[1].currentHp,immune?100:100-raw+5);
 assert.equal(f.restore(result.snapshot).committed.get(armoredEnemy.id)?.suppressions.length,immune?0:1);
}

// Fortune inside the first child must not lose grant authority, duplicate
// parent payment, or apply a second damage batch on restoration.
{
 const actor={...monk,heroPoints:1,weapons:[{...fist,attackBonus:-20}]};
 const f=fixture('regen-flurry-fortune',actor,armoredEnemy);
 const request=pairedActivityRequest('regen-flurry','flurry-of-blows',actor.id,armoredEnemy.id,['fist','fist']);
 const offered=dispatchCombatAction(f.initial,request,0,f.ground,new SeededRandom(42));
 assert.ok(offered.snapshot.pending,JSON.stringify(offered.route));
 const saved=JSON.parse(JSON.stringify(offered.snapshot)) as typeof f.initial;
 f.restore(saved);
 const prompt=pendingCombatPrompt(saved)!;
 const decision=combatPromptDecision(prompt,prompt.choices[0].id);
 const noAuthority={...f.ground,strike:{...f.ground.strike,regeneration:undefined}};
 assert.equal(resumeCombatAction(saved,decision,saved.revision,noAuthority,new SeededRandom(999)).snapshot.revision,saved.revision);
 const done=resumeCombatAction(saved,decision,saved.revision,f.ground,new SeededRandom(999));
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 assert.equal(done.snapshot.state[0].actionsRemaining,2);
 assert.equal(done.snapshot.state[0].attacksThisTurn,2);
 assert.equal(done.snapshot.state[0].heroPoints,0);
 f.restore(done.snapshot);
}

// Native equipment and sequential movement activities reuse their existing
// subordinate action dispatch rather than paying for a second ordinary Strike.
{
 const actor={...drawingHero,feats:[{id:'quick-draw',name:'Quick Draw'}] as Combatant['feats'],attacksThisTurn:1,quickenedAction:true};
 const target={...enemy,currentHp:100,maxHp:100};
 const f=fixture('regen-quickdraw',actor,target,equipmentGeometry,drawBlade.damageType);
 const done=dispatchCombatAction(f.initial,quickDrawRequest('regen-draw',actor.id,target.id,drawBlade.id),0,f.ground,new SeededRandom(42));
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 assert.equal(done.snapshot.state[0].actionsRemaining,2);
 assert.equal(done.snapshot.state[0].attacksThisTurn,2);
 assert.equal(done.snapshot.state[0].heldWeaponHands?.[drawBlade.id],1);
 assert.ok(done.snapshot.state[1].currentHp<100);
 assert.equal(f.restore(done.snapshot).committed.get(target.id)?.suppressions[0].throughTurnEnd,1);
}
{
 const actor={...hero,feats:[{id:'sudden-charge',name:'Sudden Charge'}] as Combatant['feats'],quickenedAction:true,attacksThisTurn:1};
 const target={...enemy,x:7,currentHp:100,maxHp:100};
 const f=fixture('regen-charge',actor,target,equipmentGeometry);
 const selection={actorId:actor.id,first:{x:3,y:0},second:{x:6,y:0},strike:{targetId:target.id,weaponId:'sword'}};
 const done=dispatchCombatAction(f.initial,suddenChargeRequest('regen-charge',selection),0,f.ground,new SeededRandom(42));
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 assert.equal(done.snapshot.state[0].x,6);
 assert.equal(done.snapshot.state[0].actionsRemaining,1);
 assert.equal(done.snapshot.state[0].attacksThisTurn,2);
 assert.ok(done.snapshot.state[1].currentHp<100);
 assert.equal(f.restore(done.snapshot).committed.get(target.id)?.suppressions[0].throughTurnEnd,1);
}
console.log('Regeneration native combined and sequential Strike activity replay passed.');
