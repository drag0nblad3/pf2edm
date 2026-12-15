import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rawCalls,ownershipViolations} from '../scripts/check-mechanical-ownership.mjs';
test('new raw grant callers fail regardless of content or actor',()=>{
 const path='src/lib/rules/integration/newAction.ts';
 assert.equal(ownershipViolations(path,'','addOrUpdateCondition(conditions, grant)').length,1);
 assert.equal(ownershipViolations(path,'','settleCombatConditionGrants(state, id, grants)').length,0);
 assert.equal(ownershipViolations(path,'addOrUpdateCondition(a,b);','addOrUpdateCondition(a,b); addOrUpdateCondition(a,c);').length,1);
 assert.equal(ownershipViolations(path,'addOrUpdateCondition(a,b);','settleCombatConditionGrants(state,id,[b]);').length,0);
 assert.equal(ownershipViolations('src/lib/rules/integration/combatConditionGrants.ts','','addOrUpdateCondition(a,b)').length,0);
});
test('aliases and new direct mitigation paths are covered',()=>{
 assert.equal(rawCalls("import {addOrUpdateCondition as grant} from './conditionState'; grant(a,b)",'addOrUpdateCondition'),1);
 assert.equal(ownershipViolations('src/components/Board.tsx','','resolveDamagePackets(target,packets)').length,1);
 assert.equal(ownershipViolations('src/lib/rules/integration/combatDamageMitigation.ts','','resolveDamagePackets(target,packets)').length,0);
 assert.equal(ownershipViolations('src/lib/rules/integration/combatDamage.ts','','resolveDamagePackets(target,packets)').length,1);
});

test('fully migrated boundaries have a zero-call policy even for preexisting debt',()=>{
 const grant='addOrUpdateCondition(conditions,grant)';
 assert.equal(ownershipViolations('src/lib/rules/integration/newAction.ts',grant,grant).length,1);
 assert.equal(ownershipViolations('src/lib/rules/integration/dyingState.ts','',grant).length,0);
 assert.equal(ownershipViolations('src/lib/rules/combat/encounterInitialization.ts',grant,grant).length,0);
 assert.equal(ownershipViolations('src/lib/rules/combat/encounterInitialization.ts',grant.repeat(4),grant.repeat(4)).length,1);
 const raw='addOrUpdateCondition(conditions, grant)';
 assert.equal(ownershipViolations('src/components/Board.tsx',raw,raw).length,1);
 assert.equal(ownershipViolations('src/components/Board.tsx',raw,'applyCombatConditionGrants(actor,[grant])').length,0);
 const damage='resolveDamagePackets(target,packets)';
 assert.equal(ownershipViolations('src/lib/newAction.ts',damage,damage).length,1);
 assert.equal(ownershipViolations('src/lib/newAction.ts',damage,'resolveCombatDamageMitigation(state,target,input)').length,0);
});

test('vitality ratchet detects raw healing and direct HP arithmetic without counting reads',()=>{
 const path='src/lib/rules/integration/newAction.ts';
 assert.equal(rawCalls('actor.currentHp <= 0; const old = actor.currentHp;', 'currentHp arithmetic'),0);
 assert.equal(rawCalls('return x ? actor.currentHp : target.currentHp + 2;', 'currentHp arithmetic'),0);
 assert.equal(rawCalls('return {...actor,currentHp:Math.min(actor.maxHp,actor.currentHp + 5)};', 'currentHp arithmetic'),1);
 assert.equal(rawCalls('actor.currentHp -= amount;', 'currentHp arithmetic'),1);
 assert.equal(rawCalls('actor.currentHp++;', 'currentHp arithmetic'),1);
 const raw='return {...actor,currentHp:actor.currentHp - 2}';
 assert.equal(ownershipViolations(path,'',raw).length,1);
 assert.equal(ownershipViolations(path,raw,raw).length,0);
 assert.equal(ownershipViolations(path,raw,'settleCombatHpLoss(state,id,2)').length,0);
 assert.equal(ownershipViolations(path,'','healHp(vitality,5)').length,1);
 assert.equal(ownershipViolations('src/lib/rules/integration/combatHealing.ts','','healHp(vitality,5)').length,0);
 assert.equal(ownershipViolations('src/lib/campaigns/emergencyRecovery.ts','healHp(v,5)','healHp(v,5)').length,1);
 assert.equal(ownershipViolations('src/lib/rules/integration/sessionVitality.ts','','healHp(v,5)').length,0);
});
