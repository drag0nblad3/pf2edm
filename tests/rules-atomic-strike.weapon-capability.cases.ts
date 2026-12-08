import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import {INITIAL_SESSION_ONE} from '../src/data/initialCampaign';
import {spawnEncounterEnemies} from '../src/lib/rules/combat/encounterEnemies';
import {strikeGreenlightIssues} from '../src/lib/rules/integration/strikeGreenlight';
import {strikeWeaponNativeIssues,strikeWeaponEffectIssue,strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';

// Real published placements from the authored campaign, spawned through the
// production enemy projection. The census uses this same static gate.
const encounters=Object.values(INITIAL_SESSION_ONE.nodes).flatMap(n=>n.type==='combat'?[n.encounter]:[]);
assert.ok(encounters.length>0,'Session one has combat encounters');
const placed:{actor:Combatant;weapon:WeaponAttack;encounter:(typeof encounters)[number]}[]=[];
for(const encounter of encounters){
 const spawned:Combatant[]=[];
 spawnEncounterEnemies(spawned,encounter,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
 for(const actor of spawned)for(const weapon of actor.weapons)placed.push({actor,weapon,encounter});
}
const clean=placed.find(p=>!p.weapon.attackEffects?.length&&!strikeWeaponNativeIssues(p.actor,p.weapon,p.encounter).length);
assert.ok(clean,'At least one real session-one Strike passes every static native gate');
const {actor,weapon,encounter}=clean!;
assert.deepEqual(strikeWeaponNativeIssues(actor,weapon,encounter),[]);

// An unreviewed on-hit rider fails closed, and supplied rider authority covers it.
const rider={...weapon,attackEffects:['Unreviewed rider']};
assert.equal(strikeWeaponEffectIssue(actor,rider),'On-hit effect not migrated');
assert.equal(strikeWeaponEffectIssue(actor,rider,true),undefined);
assert.deepEqual(strikeWeaponNativeIssues(actor,rider,encounter),['On-hit effect not migrated']);

// Traits outside the native Strike allowlist fail closed.
const odd={...weapon,traits:[...weapon.traits,'unheard-of-trait']};
assert.equal(strikeWeaponTraitIssue(actor,odd,encounter),'Unsupported weapon trait');
assert.ok(strikeWeaponNativeIssues(actor,odd,encounter).includes('Unsupported weapon trait'));

console.log('Static native Strike capability: real session-one placements, unreviewed riders and unsupported traits fail closed passed');

// Automatic greenlight by execution: the clean real placement settles native
// Strikes through the resolver; static failures never reach execution.
const executed=placed.find(p=>!strikeWeaponNativeIssues(p.actor,p.weapon,p.encounter).length&&!strikeGreenlightIssues(p.actor,p.weapon.id,p.encounter).length);
assert.ok(executed,'At least one real session-one Strike is greenlit by native execution');
assert.deepEqual(strikeGreenlightIssues({...actor,weapons:[odd]},odd.id,encounter),['Unsupported weapon trait']);
assert.deepEqual(strikeGreenlightIssues(actor,'missing-weapon',encounter),['Weapon not projected']);
console.log('Strike greenlight by native execution: real placement settles through the resolver; unsupported weapons fail before execution passed');
