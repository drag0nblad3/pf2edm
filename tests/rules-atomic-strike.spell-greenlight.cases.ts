import assert from 'node:assert/strict';
import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {probeCasterSpells,missingRoute} from '../src/lib/rules/integration/spellGreenlight';
import type {CombatEncounterData,SpellEntry} from '../src/types/pf2e';

// Real campaign casters at level 5, projected through production encounter
// initialization; every castable option is bound and executed natively.
const campaign=createInitialCampaignState();
const party=campaign.activePartyIds.map(id=>{let pc=structuredClone(campaign.roster.find(p=>p.id===id)!);while(pc.level<5)pc=applyPf2eLevelUp(pc);return pc;});
const arena={id:'spell-greenlight-test',gridWidth:12,gridHeight:12,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0},{x:1,y:1},{x:0,y:2},{x:1,y:3}]} as unknown as CombatEncounterData;
const probes=initializeCombatants(party,arena,[]).filter(c=>c.side==='pc').flatMap(c=>probeCasterSpells(c));
const byName=(n:string)=>probes.find(p=>p.name===n);
for(const [name,route] of [['Fear','direct-save'],['Fireball','area-save'],['Lightning Bolt','area-save']] as const){
 assert.deepEqual(byName(name)?.issues,[],name);
 assert.equal(byName(name)?.route,route,name);
}
// Spells without a native route report the exact route family they need.
assert.deepEqual(byName('Heal')?.issues,['bind:no-native-route:healing']);
assert.deepEqual(byName('Fire Ray')?.issues,['bind:no-native-route:spell-attack']);
assert.deepEqual(byName('Grease')?.issues,['bind:manual-only-spell']);
assert.equal(missingRoute({summonSubtype:'construct'} as SpellEntry),'summon');
console.log('Spell greenlight: real level-5 campaign casters execute native direct/area save routes; unrouted spells name their missing route family passed');
