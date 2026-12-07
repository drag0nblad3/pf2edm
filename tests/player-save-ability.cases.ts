import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {planDragonbloodBreath,spendDragonbloodBreath,canDragonbloodBreath} from '../src/lib/rules/integration/dragonbloodBreath';
import {routePlayerSaveAbility,type PlayerSaveChoice} from '../src/lib/rules/integration/playerSaveAbilities';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
export function checkBreathMigration(breathState:Combatant[],breath:NonNullable<ReturnType<typeof planDragonbloodBreath>>,encounter:CombatEncounterData){
 const [breathActor,breathAlly,breathEnemy]=breathState;
 const afterBreath=spendDragonbloodBreath(breathState,breath,1,3)[0];assert.equal(afterBreath.actionsRemaining,1);assert.equal(afterBreath.abilityResources?.entries[0].readyRound,4);
assert.equal(breathState[0].abilityResources,undefined);
assert.throws(()=>spendDragonbloodBreath(breathState,breath,1,5));
assert.equal(canDragonbloodBreath(afterBreath,3,encounter.id),false);assert.equal(canDragonbloodBreath(afterBreath,4,encounter.id),true);
assert.equal(canDragonbloodBreath(afterBreath,4,'foreign-encounter'),false);
assert.equal(planDragonbloodBreath([afterBreath,breathAlly,breathEnemy],afterBreath.id,afterBreath.id,3,{x:4,y:1},encounter,new Map()),undefined);

 const snapshot=initialCombatantSnapshot(breathState);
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
 }
 return afterBreath;
}
export function checkNativePsiBurst(actor:Combatant,foe:Combatant,encounter:CombatEncounterData){
 const snapshot=initialCombatantSnapshot([actor,foe]);
 const choice:PlayerSaveChoice={kind:'psi',mode:'mental',targetId:foe.id};
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const route=routePlayerSaveAbility(snapshot,'native-psi',actor.id,choice,g,{next:()=>0.5});
 assert.equal(route.kind,'native');
 if(route.kind==='native'){
  assert.equal(route.result.status,'completed');
  const next=route.result.snapshot;
  assert.equal(next.state.find(c=>c.id===actor.id)?.actionsRemaining,2);
  assert.equal(next.receipts.at(-1)?.changes.filter(c=>c.type==='ability.debit').length,1);
  assert.equal(next.receipts.at(-1)?.events.filter(e=>e.type==='check.degree').length,1);
  assert.equal(routePlayerSaveAbility(next,'native-psi-repeat',actor.id,choice,g,{next:()=>{throw Error('No roll on rejection');}}).kind,'unsupported');
 }
}
