import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable,isOrdinaryHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {hero,enemy,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const item:ConsumableItem={id:'healing-elixir',name:'Test elixir',category:'elixir',healFormula:'1d6+2',quantity:1,usedThisSession:0};
const actor:Combatant={...hero,currentHp:10,maxHp:30,tempHp:0,actionsRemaining:3,conditions:[],consumables:[item],attacksThisTurn:2};
const geometry={...defensiveGeometry.strike!,turnOwnerId:actor.id};
const run=(a:Combatant,id='healing')=>routeNativeHealingConsumable(initialCombatantSnapshot([a]),id,a.id,item.id,geometry,{next:()=>0.5});
const snapshot=initialCombatantSnapshot([actor]);
const first=routeNativeHealingConsumable(snapshot,'heal-1',actor.id,item.id,geometry,{next:()=>0.5});
assert.equal(first.kind,'native');
if(first.kind!=='native'||first.result.status!=='completed')throw Error('Healing route failed');
const after=first.result.snapshot;
assert.equal(after.state[0].currentHp,16);
assert.equal(after.state[0].actionsRemaining,2);
assert.equal(after.state[0].attacksThisTurn,2);
assert.equal(after.state[0].consumables?.[0].usedThisSession,1);
assert.equal(snapshot.state[0].currentHp,10);
assert.equal(snapshot.state[0].consumables?.[0].usedThisSession,0);
assert.ok(first.result.receipt.events.some(e=>e.type==='effect.outcome'&&e.data.kind==='healing'&&e.data.restored===6));
const replay=routeNativeHealingConsumable(after,'heal-1',actor.id,item.id,geometry,{next:()=>{throw Error('Replay rolled again');}});
assert.equal(replay.kind,'native');
if(replay.kind==='native'){assert.equal(replay.result.status,'replayed');assert.deepEqual(replay.result.snapshot,after);}
assert.equal(routeNativeHealingConsumable(after,'heal-2',actor.id,item.id,geometry,{next:()=>0.5}).kind,'unsupported');
// Independent reconstruction from the recorded command uses the same native route.
const restored=routeNativeDamageRequest(snapshot,first.result.receipt.request,geometry,{next:()=>0.5});
assert.equal(restored?.route.kind,'native');
if(restored?.route.kind==='native')assert.deepEqual(restored.route.result.snapshot,after);
const capped=run({...actor,currentHp:29});
assert.equal(capped.kind,'native');
if(capped.kind==='native')assert.equal(capped.result.snapshot.state[0].currentHp,30);
for(const a of [
 {...actor,actionsRemaining:0},
 {...actor,conditions:[{name:'Sickened' as const,value:1}]},
 {...actor,consumables:[]},
 {...actor,consumables:[item,item]},
 {...actor,consumables:[{...item,usedThisSession:1}]},
 {...actor,consumables:[{...item,healFormula:'unbound'}]},
 {...actor,consumables:[{...item,removesConditions:['Frightened' as const]}]}
])assert.equal(run(a,'rejected').kind,'unsupported');
assert.equal(isOrdinaryHealingConsumable({...item,category:'scroll'}),false);
const hostile={...enemy,x:actor.x+1,y:actor.y,zFt:actor.zFt,hasReactiveStrike:true,reactionAvailable:true};
const threatened=routeNativeHealingConsumable(initialCombatantSnapshot([actor,hostile]),'threatened',actor.id,item.id,geometry,{next:()=>0.5});
assert.equal(threatened.kind,'unsupported');
console.log('Native healing consumable action/stock payment, healing cap, replay, ownership and interruption gates passed');
