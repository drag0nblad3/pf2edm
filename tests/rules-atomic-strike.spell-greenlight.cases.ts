import assert from 'node:assert/strict';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {probeCasterSpells,missingRoute} from '../src/lib/rules/integration/spellGreenlight';
import type {CombatEncounterData,SpellEntry} from '../src/types/pf2e';

// Stable legacy caster fixtures: verify engine capabilities independently of
// the actual campaign's current prepared spells and selected feats.
const party=createStarterRoster(2).filter(pc=>['iconic-valeros','iconic-kyra','iconic-ezren','iconic-merisiel'].includes(pc.id)).map(hero=>{let pc=structuredClone(hero);while(pc.level<5)pc=applyPf2eLevelUp(pc);return pc;});
const arena={id:'spell-greenlight-test',gridWidth:12,gridHeight:12,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0},{x:1,y:1},{x:0,y:2},{x:1,y:3}]} as unknown as CombatEncounterData;
const probes=initializeCombatants(party,arena,[]).filter(c=>c.side==='pc').flatMap(c=>probeCasterSpells(c));
const byName=(n:string)=>probes.find(p=>p.name===n);
for(const [name,route] of [['Fear','direct-save'],['Fireball','area-save'],['Lightning Bolt','area-save']] as const){
 assert.deepEqual(byName(name)?.issues,[],name);
 assert.equal(byName(name)?.route,route,name);
}
// Spells without a native route report the exact route family they need.
assert.equal(byName('Heal')?.route,'direct-payload');
assert.deepEqual(byName('Heal')?.issues,['bind:opposing-vitality-and-area-save-responses-unverified']);
assert.deepEqual(byName('Fire Ray')?.issues,['bind:no-native-route:spell-attack']);
assert.deepEqual(byName('Grease')?.issues,['bind:manual-only-spell']);
assert.equal(missingRoute({summonSubtype:'construct'} as SpellEntry),'summon');
console.log('Spell greenlight: real level-5 campaign casters execute native direct/area save routes; unrouted spells name their missing route family passed');
