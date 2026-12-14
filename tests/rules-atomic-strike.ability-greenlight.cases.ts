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

// Session 3 Rat Swarm: the target must be inside its footprint; the probe
// must execute all four Reflex degrees and the separate disease exposure.
import {bindPublishedMonsterSave,publishedMonsterSaveCandidates,PUBLISHED_MONSTER_SAVE_PREFIX} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {footprintWidth} from '../src/lib/rules/combat/gridGeometry';
{
 const root='pathfinder-monster-core:6wPW2dvpt86Ou6bL';
 let found=false;
 for(const n of Object.values(INITIAL_SESSION_THREE.nodes)){
  if(n.type!=='combat'||!n.encounter.enemies.some(e=>e.compendiumId===root))continue;
  const actors:Combatant[]=[];
  spawnEncounterEnemies(actors,n.encounter,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
  const placement=n.encounter.enemies.find(e=>e.compendiumId===root)!;
  const actor=actors.find(a=>a.sourceEnemyId===placement.id)!;
  const ability=actor.abilities!.find(a=>monsterAbilityRuleKey(a)==='swarming-bites')!;
  assert.ok(ability);
  assert.deepEqual(abilityGreenlightIssues(actor,ability,n.encounter),[]);
  const origin={...actor,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
  const encounter={...n.encounter,ambientLight:'bright' as const};
  const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:origin.id,nowSeconds:0,defensiveWindows:true,outcomeWindows:true};
  const id=PUBLISHED_MONSTER_SAVE_PREFIX+root+'/swarming-bites';
  assert.ok(bindPublishedMonsterSave(origin,id,g));
  const pc={...origin,id:'swarm-probe',side:'pc' as const,size:'Medium' as const,spaceSquares:undefined,monsterSaveRoot:undefined,abilities:[],weapons:[],conditions:[],saves:{fortitude:0,reflex:0,will:0},reactionAvailable:false};
  const candidates=(t:Combatant)=>[...publishedMonsterSaveCandidates(initialCombatantSnapshot([origin,t]),origin.id,'swarm-position',g)].filter(r=>r.actionId===id);
  assert.equal(candidates(pc).length,1);
  assert.equal(candidates({...pc,x:origin.x+footprintWidth(origin)}).length,0);
  assert.equal(candidates({...pc,zFt:10}).length,0);
  found=true;
 }
 assert.ok(found,'Campaign Rat Swarm placement missing');
}
console.log('Session 3 Rat Swarm: native occupied-space save, secondary affliction and legal target geometry.');

import {INITIAL_SESSION_FIVE} from '../src/data/sessionFive';
import {enemyEphemeralAbilityFamily} from '../src/lib/rules/imports/enemyEphemeralOffGuard';
// Actual Session 5 placement: verify the existing Surprise Attack source
// with a native ordinary Strike and the explicit first-turn boundary.
const cliffSniper=placed(INITIAL_SESSION_FIVE,'s5-picket-sniper-1','surprise-attack');
assert.equal(enemyEphemeralAbilityFamily(cliffSniper.actor,cliffSniper.ability),'opening');
assert.deepEqual(abilityGreenlightIssues(cliffSniper.actor,cliffSniper.ability,cliffSniper.encounter),[]);
const withoutSurprise={...cliffSniper.actor,abilities:cliffSniper.actor.abilities?.filter(a=>a.ruleSlug!=='surprise-attack')};
assert.equal(abilityGreenlightIssues(withoutSurprise,cliffSniper.ability,cliffSniper.encounter),undefined);
