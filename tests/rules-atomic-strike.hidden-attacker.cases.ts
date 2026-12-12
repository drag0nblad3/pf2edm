import assert from 'node:assert/strict';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {strikePilotIssues} from '../src/lib/rules/integration/atomicStrike';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {hero,enemy,geometry,tileMap} from './rules-atomic-strike.core-reactions-checkpoints.cases';

// Player Core Hide: a Strike from a hidden attacker is made against an
// off-guard target, and the attacker is observed after the attack.
for(const name of ['Hidden','Undetected'] as const){
 const attacker={...hero,conditions:[{name,vsId:'enemy'}]};
 const state=[attacker,enemy];
 assert.deepEqual(strikePilotIssues(state,'hero','enemy','sword',geometry.strike,'ordinary',1),[]);
 assert.equal(getEffectiveAC(enemy,attacker,state,tileMap,{ranged:false}).isOffGuard,true);
 const result=dispatchCombatAction(initialCombatantSnapshot(state),strikeRequest('hidden-'+name,'hero','enemy','sword'),0,geometry,new SeededRandom(7));
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state.find(c=>c.id==='hero')!.conditions.some(c=>c.name===name),false);
}
// Forced-action conditions still name their missing owner.
assert.deepEqual(strikePilotIssues([{...hero,conditions:[{name:'Confused'}]},enemy],'hero','enemy','sword',geometry.strike,'ordinary',1),['Forced action not migrated']);
console.log('Hidden attacker Strike: off-guard target, attacker observed afterward, forced actions still blocked passed');
