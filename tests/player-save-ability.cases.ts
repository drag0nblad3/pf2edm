import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {planDragonbloodBreath,spendDragonbloodBreath,canDragonbloodBreath} from '../src/lib/rules/integration/dragonbloodBreath';
import {routePlayerSaveAbility,type PlayerSaveChoice} from '../src/lib/rules/integration/playerSaveAbilities';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {RAW_WAREHOUSE_BREACH_ENCOUNTER} from '../src/data/campaigns/starstone/sessionThreeEncounterPart02';
export function checkBreathMigration(breathState:Combatant[],breath:NonNullable<ReturnType<typeof planDragonbloodBreath>>,encounter:CombatEncounterData){
 const [breathActor,breathAlly,breathEnemy]=breathState;
 const afterBreath=spendDragonbloodBreath(breathState,breath,1,3)[0];assert.equal(afterBreath.actionsRemaining,1);assert.equal(afterBreath.abilityResources?.entries[0].readyRound,4);
assert.equal(breathState[0].abilityResources,undefined);
assert.throws(()=>spendDragonbloodBreath(breathState,breath,1,5));
assert.equal(canDragonbloodBreath(afterBreath,3,encounter.id),false);assert.equal(canDragonbloodBreath(afterBreath,4,encounter.id),true);
assert.equal(canDragonbloodBreath(afterBreath,4,'foreign-encounter'),false);
assert.equal(planDragonbloodBreath([afterBreath,breathAlly,breathEnemy],afterBreath.id,afterBreath.id,3,{x:4,y:1},encounter,new Map()),undefined);

 const snapshot=initialCombatantSnapshot(breathState.map(c=>c.id===breathActor.id?c:{...c,heroPoints:0,currentHp:30,maxHp:30,tempHp:0,saves:{fortitude:-10,reflex:-10,will:-10},weaknesses:[],resistances:[],immunities:[],conditions:[]}));
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:breathActor.id};
 const choice={kind:'breath',aim:{x:4,y:1}} as const;
 const route=routePlayerSaveAbility(snapshot,'native-breath',breathActor.id,choice,g,{next:()=>0.5});
 assert.equal(route.kind,'native');
 if(route.kind==='native'){
  assert.equal(route.result.status,'completed');
  const next=route.result.snapshot;
  assert.equal(next.state.find(c=>c.id===breathActor.id)?.actionsRemaining,1);
  assert.equal(next.state.find(c=>c.id===breathActor.id)?.abilityResources?.entries[0].readyRound,4);
  assert.equal(next.receipts.at(-1)?.changes.filter(c=>c.type==='ability.debit').length,1);
  assert.equal(next.receipts.at(-1)?.events.filter(e=>e.type==='check.degree').length,2);
  assert.equal(next.state.find(c=>c.id===breathEnemy.id)?.currentHp,24);
  assert.equal(next.state.find(c=>c.id===breathAlly.id)?.currentHp,24);
  assert.equal(snapshot.state.find(c=>c.id===breathEnemy.id)?.currentHp,30);
  assert.equal(routePlayerSaveAbility(next,'native-breath-repeat',breathActor.id,choice,g,{next:()=>{throw Error('No roll on cooldown');}}).kind,'unsupported');
 }
 // Owned breath and monster abilities use the same save fortune contract.
 const fortune=initialCombatantSnapshot(snapshot.state.map(c=>c.id===breathAlly.id?{...c,heroPoints:1}:c));
 const fortuneGeometry={...g,outcomeWindows:true,defensiveWindows:true};
 assert.equal(routePlayerSaveAbility(fortune,'breath-disabled',breathActor.id,choice,g,{next:()=>{throw Error('Missing outcome window');}}).kind,'unsupported');
 const pending=routePlayerSaveAbility(fortune,'breath-fortune',breathActor.id,choice,fortuneGeometry,{next:()=>.5});
 assert.ok(pending.kind==='native'&&pending.result.status==='pending',JSON.stringify(pending));
 if(pending.kind==='native'&&pending.result.status==='pending'){
  assert.deepEqual(pending.result.snapshot.state,fortune.state);
  const prompt=pendingCombatPrompt(pending.result.snapshot)!;
  assert.equal(prompt.reactorId,breathAlly.id);
  assert.equal(prompt.choices[0].actionId,'fortune:hero-point');
  const accept=combatPromptDecision(prompt,prompt.choices[0].id);
  const yes=routePlayerSaveAbility(pending.result.snapshot,'breath-fortune',breathActor.id,choice,fortuneGeometry,{next:()=>.99},accept);
  const no=routePlayerSaveAbility(pending.result.snapshot,'breath-fortune',breathActor.id,choice,fortuneGeometry,{next:()=>.5},combatPromptDecision(prompt,null));
  assert.ok(yes.kind==='native'&&yes.result.status==='completed'&&no.kind==='native'&&no.result.status==='completed');
  if(yes.kind==='native'&&no.kind==='native'){
   const a=yes.result.snapshot,b=no.result.snapshot;
   assert.equal(a.state.find(c=>c.id===breathActor.id)?.actionsRemaining,1);
   assert.equal(a.state.find(c=>c.id===breathActor.id)?.abilityResources?.entries[0].readyRound,4);
   assert.equal(a.state.find(c=>c.id===breathAlly.id)?.heroPoints,0);
   assert.equal(b.state.find(c=>c.id===breathAlly.id)?.heroPoints,1);
   assert.ok(a.state.find(c=>c.id===breathAlly.id)!.currentHp>=b.state.find(c=>c.id===breathAlly.id)!.currentHp);
   assert.equal(a.receipts[0].changes.filter(c=>c.type==='ability.debit').length,1);
  }
 }
 // An ally's magical Shield can interrupt a real native breath batch.
 const shielded=initialCombatantSnapshot(snapshot.state.map(c=>c.id===breathAlly.id?{...c,reactionAvailable:true,conditions:[{name:'Magic Shield',value:5}]}:c));
 const geometry={...g,defensiveWindows:true};
 const waiting=routePlayerSaveAbility(shielded,'native-breath-shield',breathActor.id,choice,geometry,new SeededRandom(42));
 assert.ok(waiting.kind==='native'&&waiting.result.status==='pending',JSON.stringify(waiting));
 if(waiting.kind==='native'&&waiting.result.status==='pending'){
  const prompt=pendingCombatPrompt(waiting.result.snapshot)!;
  const accepted=routePlayerSaveAbility(waiting.result.snapshot,'native-breath-shield',breathActor.id,choice,geometry,new SeededRandom(1),combatPromptDecision(prompt,prompt.choices[0].id));
  const declined=routePlayerSaveAbility(waiting.result.snapshot,'native-breath-shield',breathActor.id,choice,geometry,new SeededRandom(2),combatPromptDecision(prompt,null));
  assert.ok(accepted.kind==='native'&&accepted.result.status==='completed'&&declined.kind==='native'&&declined.result.status==='completed');
  if(accepted.kind==='native'&&declined.kind==='native'){
   const a=accepted.result.snapshot,b=declined.result.snapshot;
   assert.equal(a.state.find(c=>c.id===breathActor.id)?.actionsRemaining,1);
   assert.equal(a.state.find(c=>c.id===breathAlly.id)?.reactionAvailable,false);
   assert.equal(b.state.find(c=>c.id===breathAlly.id)?.reactionAvailable,true);
   assert.equal(a.state.find(c=>c.id===breathEnemy.id)?.currentHp,b.state.find(c=>c.id===breathEnemy.id)?.currentHp);
   assert.ok(a.state.find(c=>c.id===breathAlly.id)!.currentHp>=b.state.find(c=>c.id===breathAlly.id)!.currentHp);
  }
 }
 return afterBreath;
}
export function checkNativePsiBurst(actor:Combatant,foe:Combatant,encounter:CombatEncounterData){
 const victim:Combatant={...foe,currentHp:30,maxHp:30,tempHp:0,saves:{fortitude:-10,reflex:-10,will:-10},conditions:[],weaknesses:[],resistances:[],immunities:[]};
 const snapshot=initialCombatantSnapshot([actor,victim]);
 const choice:PlayerSaveChoice={kind:'psi',mode:'mental',targetId:foe.id};
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const noRoll={next:()=>{throw Error('No randomness before native preflight');}};
 const rat=initializeCombatants([],RAW_WAREHOUSE_BREACH_ENCOUNTER,[]).find(a=>a.sourceEnemyId==='s3-warehouse-rat-swarm')!;
 assert.ok(rat.immunities?.includes('swarm-mind'));
 const swarm={...victim,immunities:rat.immunities};
 const immuneStart=initialCombatantSnapshot([actor,swarm]);
 const immune=routePlayerSaveAbility(immuneStart,'native-psi-swarm-immune',actor.id,choice,g,noRoll);
 assert.ok(immune.kind==='native'&&immune.result.status==='completed');
 assert.equal(immune.result.snapshot.state[0].actionsRemaining,2);
 assert.equal(immune.result.snapshot.state[1].currentHp,30);
 assert.equal(immune.result.snapshot.receipts.at(-1)?.events.some(e=>e.data.reason==='immune'),true);
 const physical=routePlayerSaveAbility(immuneStart,'native-psi-swarm-physical',actor.id,{...choice,mode:'bludgeoning'},g,{next:()=>0.5});
 assert.ok(physical.kind==='native'&&physical.result.status==='completed');
 assert.ok(physical.result.snapshot.state[1].currentHp<30);
 const blocked=initialCombatantSnapshot([actor,{...victim,reactionAvailable:true,conditions:[{name:'Magic Shield'}]}]);
 assert.equal(routePlayerSaveAbility(blocked,'shield-window',actor.id,choice,g,noRoll).kind,'unsupported');
 const knownBarrier=initialCombatantSnapshot([actor,{...victim,reactionAvailable:true,conditions:[{name:'Magic Shield',value:5}]}]);
 assert.equal(routePlayerSaveAbility(knownBarrier,'hostile-shield-window',actor.id,choice,{...g,defensiveWindows:true},noRoll).kind,'unsupported');
 assert.deepEqual(knownBarrier.receipts,[]);

 assert.equal(routePlayerSaveAbility(initialCombatantSnapshot([{...actor,feats:[]},victim]),'unowned',actor.id,choice,g,noRoll).kind,'unsupported');
 const route=routePlayerSaveAbility(snapshot,'native-psi',actor.id,choice,g,{next:()=>0.5});
 assert.equal(route.kind,'native');
 if(route.kind==='native'){
  assert.equal(route.result.status,'completed');
  const next=route.result.snapshot;
  assert.equal(next.state.find(c=>c.id===actor.id)?.actionsRemaining,2);
  assert.equal(next.receipts.at(-1)?.changes.filter(c=>c.type==='ability.debit').length,1);
  assert.equal(next.receipts.at(-1)?.events.filter(e=>e.type==='check.degree').length,1);
  assert.equal(next.state.find(c=>c.id===victim.id)?.currentHp,18);
  assert.equal(snapshot.state[1].currentHp,30);
  assert.equal(routePlayerSaveAbility(next,'native-psi-repeat',actor.id,choice,g,{next:()=>{throw Error('No roll on rejection');}}).kind,'unsupported');
 }
}
