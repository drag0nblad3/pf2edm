import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {settlePersistentRecovery,persistentRecoveryDC} from '../src/lib/rules/integration/persistentDamage';
import {classifyImportedFeat as recoveryFeat} from '../src/lib/pf2eCompendium';
export function runFireRecoveryCases(turnActor:Combatant){
// Owned Stifle Flames affects the live persistent-fire recovery boundary.
const persistentFire={name:'Persistent Damage' as const,damageType:'fire',damageFormula:'2'};
const fireRecoveryActor={...turnActor,level:1,skillRanks:{nature:2 as const},feats:[recoveryFeat('Stifle Flames','Skill',1)],conditions:[persistentFire]};
assert.equal(persistentRecoveryDC(fireRecoveryActor,'fire'),10);
assert.equal(persistentRecoveryDC(fireRecoveryActor,'fire',true),5);
assert.equal(persistentRecoveryDC({...fireRecoveryActor,feats:[]},'fire',true),10);
assert.equal(persistentRecoveryDC(fireRecoveryActor,'bleed',true),10);
assert.equal(persistentRecoveryDC({...fireRecoveryActor,feats:[]},'fire'),15);
assert.equal(persistentRecoveryDC(fireRecoveryActor,'bleed'),15);
assert.equal(settlePersistentRecovery(fireRecoveryActor,[persistentFire],()=>10).actor.conditions.length,0);
assert.equal(settlePersistentRecovery({...fireRecoveryActor,feats:[]},[persistentFire],()=>10).actor.conditions.length,1);

}
