import assert from 'node:assert/strict';
import type {Combatant,DamagePacket} from '../src/types/pf2e';
import {hero,enemy,sword,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {rawPhysicalInterceptPackets} from '../src/lib/rules/integration/guardianIntercept';
import {INTERCEPT_ATTACK} from '../src/lib/rules/integration/guardianActions';

assert.ok(rawPhysicalInterceptPackets([{type:'slashing',amount:10}]));
assert.ok(rawPhysicalInterceptPackets([{type:'slashing',amount:10,precision:3},{type:'bludgeoning',amount:5}]));
for(const packets of [[],[{type:'slashing',amount:0}],[{type:'slashing',amount:10},{type:'fire',amount:2}],[{type:'slashing',amount:-1}],[{type:'slashing',amount:10,precision:11}]]){
 assert.equal(rawPhysicalInterceptPackets(packets as DamagePacket[]),false);
}
const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Guardian',1));
const ally:Combatant={...hero,currentHp:100,maxHp:100,resistances:[{type:'slashing',value:100}]};
const guard:Combatant={...hero,id:'raw-interceptor',className:'Guardian',feats:sheet.feats,x:0,y:1,currentHp:100,maxHp:100,resistances:[{type:'slashing',value:3}]};
const req=strikeRequest('raw-intercept',enemy.id,ally.id,sword.id);
const rng={next:()=>0.5};
const pending=dispatchCombatAction(initialCombatantSnapshot([enemy,ally,guard]),req,0,defensiveGeometry,rng);
assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
const prompt=pendingCombatPrompt(pending.snapshot)!;
const choice=prompt.choices.find(c=>c.actionId===INTERCEPT_ATTACK);
assert.ok(choice,JSON.stringify(prompt));
const done=resumeCombatAction(pending.snapshot,combatPromptDecision(prompt,choice.id),pending.snapshot.revision,defensiveGeometry,rng);
assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
assert.equal(done.snapshot.state.find(c=>c.id===ally.id)?.currentHp,100);
assert.equal(done.snapshot.state.find(c=>c.id===guard.id)?.reactionAvailable,false);
assert.ok(done.snapshot.state.find(c=>c.id===guard.id)!.currentHp<100);
const decline=resumeCombatAction(pending.snapshot,combatPromptDecision(prompt,null),pending.snapshot.revision,defensiveGeometry,rng);
assert.equal(decline.snapshot.state.find(c=>c.id===ally.id)?.currentHp,100);
assert.equal(decline.snapshot.state.find(c=>c.id===guard.id)?.reactionAvailable,true);
console.log('Guardian Intercept: pre-IWR eligibility and recipient mitigation; mixed packet refusal.');
