import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {advanceScopedEffects} from '../src/lib/rules/effects/sourceScopedEffects';
import {combatReactionEligible,spendCombatReaction,grantRestrictedReaction,restrictedReactionEligible,spendRestrictedReaction,closeRestrictedReactionWindow,type RestrictedReactionPolicy} from '../src/lib/rules/integration/combatReactionDebit';
const actor:Pick<Combatant,'id'|'defeated'|'conditions'|'reactionAvailable'|'sourceScopedEffects'>={id:'recipient',defeated:false,conditions:[],reactionAvailable:true};
const clock={encounterId:'encounter',windowId:'tactic-transaction'};
const strike={id:'basic:strike',traits:['attack']},shield={id:'basic:raise-shield',traits:[]},intercept={id:'actions:vhO1f7oTD2s3Ncg9',traits:['guardian']};
// Commander Drilled Reactions: a granted reaction can be used only for a
// specific response within the current tactic, not a later ordinary Strike.
const tactic:RestrictedReactionPolicy={grantorId:'commander',recipientId:actor.id,sourceId:'class-features:A5nOG2HuM8ZhMJ5p',occurrenceId:'tactic-grant',actionIds:[strike.id],encounterId:clock.encounterId,scope:{kind:'window',windowId:clock.windowId}};
const drilled=grantRestrictedReaction(actor,tactic,clock);
assert.equal(restrictedReactionEligible(drilled,strike,tactic,clock),true);
assert.equal(restrictedReactionEligible(drilled,shield,tactic,clock),false);
assert.equal(restrictedReactionEligible(drilled,shield,{...tactic,actionIds:[shield.id]},clock),false);
assert.equal(restrictedReactionEligible(drilled,strike,tactic,{...clock,windowId:'another'}),false);
assert.equal(restrictedReactionEligible(drilled,strike,{...tactic,grantorId:'other'},clock),false);
assert.throws(()=>grantRestrictedReaction(drilled,tactic,clock));
const spent=spendRestrictedReaction(drilled,strike,tactic,clock);
assert.equal(spent.reactionAvailable,true);
assert.equal(restrictedReactionEligible(spent,strike,tactic,clock),false);
assert.equal(spendCombatReaction(spent,strike).reactionAvailable,false);
assert.equal(restrictedReactionEligible(closeRestrictedReactionWindow(drilled,tactic,clock),strike,tactic,clock),false);
// Guardian Reaction Time: a self-owned reaction pool only for Intercept
// Attack, with ordinary start-of-turn expiration.
const guardian:RestrictedReactionPolicy={grantorId:actor.id,recipientId:actor.id,sourceId:'class-features:qgEIQPhtEV6d1zB2',occurrenceId:'turn-3',actionIds:[intercept.id,'reaction:shield-block'],encounterId:clock.encounterId,scope:{kind:'recipient-start'}};
const guarded=grantRestrictedReaction({...actor,reactionAvailable:false},guardian,clock);
assert.equal(combatReactionEligible(guarded,intercept),false);
assert.equal(restrictedReactionEligible(guarded,intercept,guardian,clock),true);
assert.equal(restrictedReactionEligible(guarded,strike,guardian,clock),false);
assert.equal(restrictedReactionEligible(guarded,{id:'reaction:shield-block',traits:[]},guardian,clock),true);
assert.equal(restrictedReactionEligible({...guarded,conditions:[{name:'Confused'}]},intercept,guardian,clock),false);
const afterStart={...guarded,sourceScopedEffects:advanceScopedEffects(guarded.sourceScopedEffects??[],{kind:'turn',actorId:actor.id,boundary:'start'}).active};
assert.equal(restrictedReactionEligible(afterStart,intercept,guardian,clock),false);
assert.equal(spendRestrictedReaction(guarded,intercept,guardian,clock).reactionAvailable,false);
console.log('Source-scoped restricted reaction grants reuse native condition, reaction and duration owners');
