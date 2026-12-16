import assert from 'node:assert/strict';
import {embeddedToothGrants,embeddedTooth,removeEmbeddedTooth} from '../src/lib/rules/integration/embeddedInjury';
import {removeCondition,reduceLiveCondition} from '../src/lib/rules/combat/conditionState';
import {mergePersistentCondition,removePersistentDamageType,strongestPersistentConditions} from '../src/lib/rules/integration/persistentDamage';
import {preserveConditionFloors,reconcileConditionDependencies} from '../src/lib/rules/integration/conditionDependencies';
import {firstAidChoices} from '../src/lib/rules/integration/nativeFirstAid';
import {guardTarget} from './monster-rules.guard-watcher-and-stalker.cases';

const grants=embeddedToothGrants('injury-test');
assert.equal(grants.length,3);
assert.equal(removeCondition(grants,'Embedded Tooth').length,3);
assert.equal(removeCondition(grants,'Drained').length,3);
assert.equal(reduceLiveCondition(grants,'Drained',1).length,3);
assert.equal(removePersistentDamageType(grants,'bleed').length,3);
const stronger=mergePersistentCondition(grants,{name:'Persistent Damage',damageType:'bleed',damageFormula:'2d6',sourceId:'unrelated'});
assert.equal(strongestPersistentConditions(stronger)[0].damageFormula,'2d6');
const recovered=removePersistentDamageType(stronger,'bleed');
assert.equal(strongestPersistentConditions(recovered)[0].damageFormula,'1d6');
assert.ok(recovered.some(embeddedTooth));
const actor={...guardTarget,conditions:recovered};
assert.equal(firstAidChoices(actor).find(c=>c.mode==='remove-tooth')?.dc,26);
const treated=reconcileConditionDependencies(preserveConditionFloors(recovered,removeEmbeddedTooth(recovered)));
assert.equal(treated.some(embeddedTooth),false);
assert.equal(treated.some(c=>c.name==='Drained'),false);
assert.equal(strongestPersistentConditions(treated)[0].damageFormula,'1d6');
assert.equal(removePersistentDamageType(treated,'bleed').length,0);
console.log('Poison Tooth: source-owned embedded injury, recovery locks, stronger bleed, DC 26 First Aid option, removal retains bleeding.');

import {embeddedInjuryIssue} from '../src/lib/rules/integration/embeddedInjury';
for(const template of ['weak','elite'] as const){
 const injury=embeddedToothGrants('template-injury',template);
 const restored=JSON.parse(JSON.stringify(injury)) as typeof injury;
 assert.equal(embeddedInjuryIssue(restored),undefined);
 assert.equal(firstAidChoices({...guardTarget,conditions:restored}).find(c=>c.mode==='remove-tooth')?.dc,template==='elite'?28:24);
 assert.equal(strongestPersistentConditions(restored)[0].damageFormula,'1d6');
 assert.equal(restored.find(c=>c.name==='Drained')?.value,1);
 const removed=removeEmbeddedTooth(restored);
 assert.ok(!removed.some(embeddedTooth));
 assert.equal(strongestPersistentConditions(removed)[0].damageFormula,'1d6');
 assert.ok(embeddedInjuryIssue(restored.map(c=>embeddedTooth(c)?{...c,spellDC:999}:c)));
}
