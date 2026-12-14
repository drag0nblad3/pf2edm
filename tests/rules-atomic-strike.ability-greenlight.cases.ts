import assert from 'node:assert/strict';
import type {Combatant,EnemyAbility} from '../src/types/pf2e';
import {INITIAL_SESSION_TWO} from '../src/data/sessionTwo';
import {INITIAL_SESSION_THREE} from '../src/data/sessionThree';
import {spawnEncounterEnemies} from '../src/lib/rules/combat/encounterEnemies';
import {abilityGreenlightIssues} from '../src/lib/rules/integration/abilityGreenlight';
import {monsterAbilityRuleKey} from '../src/lib/monsterRules';

// Real placements from the authored campaign, spawned through the production
// enemy projection, exactly as the census probe does.
function placed(session:typeof INITIAL_SESSION_TWO,enemyId:string,slug:string){
 for(const n of Object.values(session.nodes)){
  if(n.type!=='combat')continue;
  const spawned:Combatant[]=[];
  spawnEncounterEnemies(spawned,n.encounter,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
  const actor=spawned.find(c=>c.sourceEnemyId===enemyId||c.id.startsWith('comb-en-'+enemyId+'-'));
  const ability=actor?.abilities?.find(a=>monsterAbilityRuleKey(a)===slug);
  if(actor&&ability)return {actor,ability,encounter:n.encounter};
 }
 throw Error('Placement not found '+enemyId);
}

// Pack Attack (Monster Core guard dog) and Sneak Attack (weak stalker): the
// native Strike deals exactly the rider's extra dice when its predicate holds.
const dog=placed(INITIAL_SESSION_TWO,'s2-alley-hound-1','pack-attack');
assert.deepEqual(abilityGreenlightIssues(dog.actor,dog.ability,dog.encounter),[]);
const stalker=placed(INITIAL_SESSION_THREE,'s3-clockwork-stalker-boss','sneak-attack');
assert.deepEqual(abilityGreenlightIssues(stalker.actor,stalker.ability,stalker.encounter),[]);

// Text beyond the single rider clause is not claimed.
const extra:EnemyAbility={...dog.ability,description:dog.ability.description+' It also howls.'};
assert.deepEqual(abilityGreenlightIssues({...dog.actor,abilities:[extra]},extra,dog.encounter),['Text beyond the rider clause']);

// A rider the native damage plan does not apply is observed, not assumed:
// an altered pack-animal record fails the reviewed-source check, so the
// Strike deals no extra damage and the probe blocks it.
const altered:EnemyAbility={...dog.ability,description:dog.ability.description.replace('1d4','1d6')};
const issues=abilityGreenlightIssues({...dog.actor,abilities:dog.actor.abilities!.map(a=>a===dog.ability?altered:a)},altered,dog.encounter);
assert.ok(issues?.length&&issues.every(i=>/rider delta 0, expected 12/.test(i)),String(issues));

// Abilities outside every primitive family keep their prior census disposition.
const other:EnemyAbility={...dog.ability,name:'Scent',ruleSlug:'scent'};
assert.equal(abilityGreenlightIssues(dog.actor,other,dog.encounter),undefined);

import {INITIAL_SESSION_FIVE} from '../src/data/sessionFive';
import {enemyEphemeralAbilityFamily} from '../src/lib/rules/imports/enemyEphemeralOffGuard';
// Actual Session 5 placement: verify the existing Surprise Attack source
// with a native ordinary Strike and the explicit first-turn boundary.
const cliffSniper=placed(INITIAL_SESSION_FIVE,'s5-picket-sniper-1','surprise-attack');
assert.equal(enemyEphemeralAbilityFamily(cliffSniper.actor,cliffSniper.ability),'opening');
assert.deepEqual(abilityGreenlightIssues(cliffSniper.actor,cliffSniper.ability,cliffSniper.encounter),[]);
const withoutSurprise={...cliffSniper.actor,abilities:cliffSniper.actor.abilities?.filter(a=>a.ruleSlug!=='surprise-attack')};
assert.equal(abilityGreenlightIssues(withoutSurprise,cliffSniper.ability,cliffSniper.encounter),undefined);
