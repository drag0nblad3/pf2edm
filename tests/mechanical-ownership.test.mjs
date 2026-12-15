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
});

test('fully migrated boundaries have a zero-call policy even for preexisting debt',()=>{
 const raw='addOrUpdateCondition(conditions, grant)';
 assert.equal(ownershipViolations('src/components/Board.tsx',raw,raw).length,1);
 assert.equal(ownershipViolations('src/components/Board.tsx',raw,'applyCombatConditionGrants(actor,[grant])').length,0);
 const damage='resolveDamagePackets(target,packets)';
 assert.equal(ownershipViolations('src/lib/newAction.ts',damage,damage).length,1);
 assert.equal(ownershipViolations('src/lib/newAction.ts',damage,'resolveCombatDamageMitigation(state,target,input)').length,0);
});
