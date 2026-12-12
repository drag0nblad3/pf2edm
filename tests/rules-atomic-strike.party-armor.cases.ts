import assert from 'node:assert/strict';
import type {CombatEncounterData} from '../src/types/pf2e';

// Worn armor and clothing probes against published stats.
import {probePartyArmor} from '../src/lib/rules/integration/partyArmorGreenlight';
import {createStarterRoster as armorRoster} from '../src/lib/pathbuilderParser';
import {initializeCombatants as projectParty} from '../src/lib/rules/combat/encounterInitialization';
{
 // Armor Speed and check penalties are proven from the published stats against
 // production projections, for a strong wearer and for one below the threshold.
 const armorArena={id:'armor-probe',gridWidth:8,gridHeight:8,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0}]} as unknown as CombatEncounterData;
 for(const str of [4,1]){
  const base=armorRoster(1).find(h=>h.id==='iconic-valeros')!;
  const pc={...base,attributes:{...base.attributes,str},playerAttributes:undefined} as typeof base;
  const actor=projectParty([pc],armorArena,[]).find(c=>c.sourceCharacterId===pc.id)!;
  const [proof]=probePartyArmor(pc,actor,armorArena);
  assert.equal(proof.name,'Breastplate');
  assert.equal(proof.acVerified,true,JSON.stringify(proof));
  assert.deepEqual(proof.issues,[],JSON.stringify({str,proof}));
 }
 // Unarmored clothing: the wearer stays unarmored, AC is unchanged and no
 // penalty or Strength threshold applies.
 const ezren=armorRoster(1).find(h=>h.id==='iconic-ezren')!;
 const [clothing]=probePartyArmor(ezren,projectParty([ezren],armorArena,[]).find(c=>c.sourceCharacterId===ezren.id)!,armorArena);
 assert.equal(clothing.name,'Explorer’s Clothing');
 assert.equal(clothing.acVerified,true,JSON.stringify(clothing));
 assert.deepEqual(clothing.issues,[],JSON.stringify(clothing));
 console.log('Armor: AC, Speed and check penalties verified against published Breastplate stats above and below its Strength threshold');
}

