import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeAuthoredDamageFeat} from '../src/lib/rules/integration/nativeAuthoredDamageFeat';
import {hero,enemy,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const feat:ImportedFeat={id:'authored-test',name:'Custom Flame',category:'Class',level:1,summary:'Explicit authored damage',ruleStatus:'custom',combatActionKey:'custom_active',customRule:{actions:2,rollType:'none',damageFormula:'6',damageType:'fire',notes:'test'}};
const actor:Combatant={...hero,feats:[feat],actionsRemaining:3};
const victim:Combatant={...enemy,currentHp:30,maxHp:30,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[]};
const geometry={...defensiveGeometry.strike!,turnOwnerId:actor.id};
const snapshot=initialCombatantSnapshot([actor,victim]);
const run=(s:typeof snapshot,id:string)=>routeNativeAuthoredDamageFeat(s,id,actor.id,victim.id,feat.id,geometry,{next:()=>0.5});
const result=run(snapshot,'authored-feat');
assert.equal(result.kind,'native');
if(result.kind==='native'){
 assert.equal(result.result.status,'completed');
 const next=result.result.snapshot;
 assert.equal(next.state.find(c=>c.id===actor.id)?.actionsRemaining,1);
 assert.equal(next.state.find(c=>c.id===actor.id)?.attacksThisTurn,actor.attacksThisTurn);
 assert.equal(next.state.find(c=>c.id===victim.id)?.currentHp,24);
 assert.equal(snapshot.state.find(c=>c.id===victim.id)?.currentHp,30);
 assert.equal(next.receipts.at(-1)?.events.filter(e=>e.type==='damage.after').length,1);
 assert.equal(run(next,'authored-feat-repeat').kind,'unsupported');
 const replay=run(next,'authored-feat');
 assert.equal(replay.kind,'native');
 if(replay.kind==='native')assert.deepEqual(replay.result.snapshot,next);
}
for(const feats of [[],[feat,feat],[{...feat,customRule:{...feat.customRule!,rollType:'save' as const}}],[{...feat,customRule:{...feat.customRule!,damageFormula:'unbound'}}]]){
 assert.equal(run(initialCombatantSnapshot([{...actor,feats},victim]),'bad-feat').kind,'unsupported');
}
console.log('Authored damage-only custom feat native debit, damage, replay and ownership passed');
