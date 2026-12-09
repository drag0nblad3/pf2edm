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
assert.deepEqual(byName('Heal')?.issues,['bind:no-native-route:healing']);
assert.deepEqual(byName('Fire Ray')?.issues,['bind:no-native-route:spell-attack']);
assert.deepEqual(byName('Grease')?.issues,['bind:manual-only-spell']);
assert.equal(missingRoute({summonSubtype:'construct'} as SpellEntry),'summon');
console.log('Spell greenlight: real level-5 campaign casters execute native direct/area save routes; unrouted spells name their missing route family passed');

 // Published ordinary area casts with complete existing save profiles.
 import {resolveSpellEntry as resolveAreaContent} from '../src/lib/pf2eCompendium';
 import {reviewedAtomicDirectSaveSource as areaContentSource} from '../src/lib/pf2eRulesCompendium';
 import {spellHero as areaContentHero,directCaster as areaContentCaster} from './rules-atomic-strike.spell-transactions.cases';
 for(const [name,id,rank,level,tradition,formula] of [
  ['Haunting Hymn','spells:b5BQbwmuBhgPXTyi',0,1,'divine','1d8'],
  ['Haunting Hymn','spells:b5BQbwmuBhgPXTyi',0,5,'divine','2d8'],
  ['Feral Shades','spells:Ru9v8U9IRk3LtWx8',2,3,'primal','2d4'],
  ['Feral Shades','spells:Ru9v8U9IRk3LtWx8',3,5,'primal','3d4'],
 ] as const){
  const spell=resolveAreaContent(name,rank,tradition,level);
  assert.equal(spell.damageFormula,formula,name);
  assert.equal(areaContentSource(spell,level),id,name);
  const caster={...areaContentHero,level,spellcasters:[{...areaContentCaster,tradition,slotsMax:rank?{[rank]:1}:{},slotsUsed:{},spells:[spell]}]};
  const proof=probeCasterSpells(caster).find(p=>p.name===name);
  assert.ok(proof,name+' missing cast option');
  assert.equal(proof.route,'area-save',JSON.stringify(proof));
  assert.deepEqual(proof.issues,[],JSON.stringify(proof));
 }
 console.log('Haunting Hymn and Feral Shades: basic native area casts through effective rank 3.');
