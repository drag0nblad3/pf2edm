import assert from 'node:assert/strict';
import {hero,enemy,sword,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
const rangedWeapon={...sword,isRanged:true,rangeIncrementFt:30,reload:1,loaded:true,traits:[]};

// Ordinary ranged attacks provoke before the roll. A critical response is
// damage, not automatic disruption (unlike a Manipulate reaction).
{
 const shooter={...hero,currentHp:100,maxHp:100,weapons:[rangedWeapon],attacksThisTurn:0};
 const threat={...enemy,hasReactiveStrike:true,attacksThisTurn:2,actionsRemaining:0,currentHp:100,maxHp:100};
 const g={...geometry,strike:{...geometry.strike,defensiveWindows:true,outcomeWindows:true}};
 const rng={next:()=>0.5};
 const req=strikeRequest('ranged-provocation',shooter.id,threat.id,rangedWeapon.id);
 const initial=initialCombatantSnapshot([shooter,threat]);
 const opened=dispatchCombatAction(initial,req,0,g,rng);
 const p=opened.snapshot.pending;
 assert.ok(p,JSON.stringify(opened.route));
 assert.equal(p.choices[0].actionId,'reaction:reactive-strike');
 assert.equal(p.phase,'start');
 assert.equal(p.workingState.find(c=>c.id===shooter.id)?.actionsRemaining,2);
 assert.equal(p.workingState.find(c=>c.id===shooter.id)?.weapons[0].loaded,true);
 assert.equal(p.random.draws.length,0);
 function respond(accept:boolean){
   const restored=JSON.parse(JSON.stringify(opened.snapshot));
   return resumeCombatAction(restored,{id:'ranged-response:'+accept,transactionId:req.id,windowId:p!.windowId,choiceId:accept?p!.choices[0].id:null},restored.revision,g,rng);
 }
 const accepted=respond(true),declined=respond(false);
 for(const result of [accepted,declined]){
   assert.equal(result.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(result.route));
   const a=result.snapshot.state.find(c=>c.id===shooter.id)!,b=result.snapshot.state.find(c=>c.id===threat.id)!;
   assert.equal(a.actionsRemaining,2);
   assert.equal(a.attacksThisTurn,1);
   assert.equal(a.weapons[0].loaded,false);
   assert.equal(b.actionsRemaining,0);
   assert.equal(b.attacksThisTurn,2);
   assert.ok(b.currentHp<100);
 }
 assert.equal(declined.snapshot.state[0].currentHp,100);
 assert.equal(declined.snapshot.state[1].reactionAvailable,true);
 assert.ok(accepted.snapshot.state[0].currentHp<100);
 assert.equal(accepted.snapshot.state[1].reactionAvailable,false);
 assert.ok(accepted.snapshot.receipts.at(-1)?.changes.some(c=>c.type==='strike.check'&&c.entityId===threat.id&&c.data.degree==='criticalSuccess'));
 for(const opponent of [{...threat,reactionAvailable:false},{...threat,x:4}]){
   const run=dispatchCombatAction(initialCombatantSnapshot([shooter,opponent]),req,0,g,rng);
   assert.equal(run.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(run.route));
   assert.ok(!run.snapshot.pending);
 }
 const helpless={...shooter,currentHp:1};
 const fatal=dispatchCombatAction(initialCombatantSnapshot([helpless,threat]),req,0,g,rng);
 assert.ok(fatal.snapshot.pending);
 const fp=fatal.snapshot.pending!;
 const stop=resumeCombatAction(fatal.snapshot,{id:'ranged-stop',transactionId:req.id,windowId:fp.windowId,choiceId:fp.choices[0].id},fatal.snapshot.revision,g,rng);
 assert.equal(stop.snapshot.receipts.at(-1)?.status,'disrupted',JSON.stringify(stop.route));
 assert.equal(stop.snapshot.state[0].currentHp,0);
 assert.equal(stop.snapshot.state[0].actionsRemaining,0); // incapacitation clears remaining actions
 assert.equal(fp.workingState[0].actionsRemaining,2); // action paid once before response
 assert.equal(stop.snapshot.state[0].attacksThisTurn,0);
 assert.equal(stop.snapshot.state[0].weapons[0].loaded,true);
}
console.log('Native ranged Strike reaction window: payment, decline, critical continuation, range, exhausted reaction, and incapacitation');
