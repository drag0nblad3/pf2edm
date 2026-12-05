import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import { instantiateCreature } from '../../../lib/bestiary';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { puddlesBondedYardMap, RAW_FOUNDRY_RAID_ENCOUNTER, RAW_PIER_AMBUSH_ENCOUNTER } from './sessionThreeEncounterPart01';
import { RAW_WAREHOUSE_BREACH_ENCOUNTER, RAW_VAULT_CLIMAX_ENCOUNTER } from './sessionThreeEncounterPart02';

const RAW_BONDED_YARD_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s3-bonded-yard',
  title: 'Bonded Yard: Break the Evidence Lockup',
  subtitle: 'The Puddles · Aspis Bonded Lockup Yard (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  description: 'The cargo crew is holding two witnesses inside a fenced bonded yard. A five-strong Aspis lockup squad—a watch sergeant backed by three cargo enforcers and a captured earth wisp freed from a damaged relic crate—bars the route to the cages; break their line to free the witnesses and seize the duplicated freight seals.',
  gridWidth: 18,
  gridHeight: 16,
  ambientLight: 'dim',
  backgroundMapUrl: puddlesBondedYardMap,
  terrainTiles: [{"x":0,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":1,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":1,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":2,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":2,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":3,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":3,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":4,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":4,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":5,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":5,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":6,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":7,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":8,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":9,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":10,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":11,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":12,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":12,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":13,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":13,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":14,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":14,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":15,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":15,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":16,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":16,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":1,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":1,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":2,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":2,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":3,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":3,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":4,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":4,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":5,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":5,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":6,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":6,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":7,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":7,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":8,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":8,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":9,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":9,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":10,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":10,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":11,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":11,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":12,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":12,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":13,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":13,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":14,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":14,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":4,"y":4,"terrain":"cover","objectKind":"crate","label":"Cargo crates"},{"x":5,"y":4,"terrain":"cover","objectKind":"crate","label":"Cargo crates"},{"x":4,"y":5,"terrain":"cover","objectKind":"crate","label":"Cargo crates"},{"x":5,"y":5,"terrain":"cover","objectKind":"crate","label":"Cargo crates"},{"x":12,"y":8,"terrain":"cover","objectKind":"crate","label":"Cargo crates"},{"x":13,"y":8,"terrain":"cover","objectKind":"crate","label":"Cargo crates"},{"x":12,"y":9,"terrain":"cover","objectKind":"crate","label":"Cargo crates"},{"x":13,"y":9,"terrain":"cover","objectKind":"crate","label":"Cargo crates"},{"x":7,"y":5,"terrain":"difficult","label":"Flooded planks"},{"x":8,"y":5,"terrain":"difficult","label":"Flooded planks"},{"x":9,"y":5,"terrain":"difficult","label":"Flooded planks"},{"x":7,"y":6,"terrain":"difficult","label":"Flooded planks"},{"x":8,"y":6,"terrain":"difficult","label":"Flooded planks"},{"x":9,"y":6,"terrain":"difficult","label":"Flooded planks"},{"x":3,"y":11,"terrain":"difficult","label":"Flooded planks"},{"x":4,"y":11,"terrain":"difficult","label":"Flooded planks"}],
  pcSpawns: [{x:7,y:13},{x:8,y:13},{x:9,y:13},{x:10,y:13}],
  lootDrops: [{name:'Bonded-yard cashbox (12 gp)',gpValue:12,description:'Unclaimed Consortium payroll, inventoried for the Lodge.'}],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-npc-core:Aktz95gNNzfAiTzk',id:'s3-bonded-sergeant',name:'Bonded-Yard Watch Sergeant',spawnX:9,spawnY:4,portraitUrl:FULLBODY_TOKEN_ASSETS.bondedWatchSergeant,tokenColor:'#6D4C9E'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core-2:5YmEdbkqk1IYWL7B',id:'s3-bonded-crew-1',name:'Bonded-Yard Earth Wisp',spawnX:5,spawnY:7,portraitUrl:FULLBODY_TOKEN_ASSETS.earthWisp,tokenColor:'#4E8A57'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'s3-bonded-crew-2',name:'Bonded-Yard Cargo Guard (NE)',spawnX:12,spawnY:5,portraitUrl:FULLBODY_TOKEN_ASSETS.bondedCargoGuard,tokenColor:'#4E8A57'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'s3-bonded-crew-3',name:'Bonded-Yard Cargo Guard (West)',spawnX:6,spawnY:9,portraitUrl:FULLBODY_TOKEN_ASSETS.bondedCargoGuard,tokenColor:'#4E8A57'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'s3-bonded-crew-4',name:'Bonded-Yard Cargo Guard (East)',spawnX:11,spawnY:9,portraitUrl:FULLBODY_TOKEN_ASSETS.bondedCargoGuard,tokenColor:'#4E8A57'}),
  ],
};
export const BONDED_YARD_ENCOUNTER = prepareEncounterTokens(RAW_BONDED_YARD_ENCOUNTER).encounter;

export const FOUNDRY_RAID_ENCOUNTER = prepareEncounterTokens(RAW_FOUNDRY_RAID_ENCOUNTER).encounter;
export const PIER_AMBUSH_ENCOUNTER = prepareEncounterTokens(RAW_PIER_AMBUSH_ENCOUNTER).encounter;
export const WAREHOUSE_BREACH_ENCOUNTER = prepareEncounterTokens(RAW_WAREHOUSE_BREACH_ENCOUNTER).encounter;
export const VAULT_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_VAULT_CLIMAX_ENCOUNTER).encounter;
