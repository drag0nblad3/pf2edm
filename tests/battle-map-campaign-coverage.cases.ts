import assert from 'node:assert/strict';
import {isBattleMapSpriteId, getSpriteLayer} from '../src/data/battleMapSpriteMetadata';
import { isClassifiedWall } from '../src/data/mapWalls';
import { createCampaignState } from '../src/data/campaigns/factory';
import { collectBattleMapSpritePlacements, isActiveMapObjective } from '../src/lib/battleMapSpriteResolver';
import { projectVisibleTiles } from '../src/lib/rules/integration/mapHazardKnowledge';
import { buildTileMap } from '../src/lib/rules/combat/gridGeometry';
import type { CombatEncounterData } from '../src/types/pf2e';

const counts = { encounters: 0, terrainVariants: 0, hazardTiles: 0, hiddenTraps: 0, crates: 0, objectives: 0, lights: 0, placements: 0 };
const used = new Map<string, number>();
const pressurePlateLabels = new Map<string, number>();
const inactiveArt = new Set<string>();
function checkEncounter(encounter: CombatEncounterData) {
 const map = buildTileMap(encounter.terrainTiles);
 const input = { encounter, lightSources: encounter.lightSources ?? [], areas: [], showEffectAreas: true, completedObjectiveIds: [], hazardsDisabled: false, mapLayerMode: 'art_rules' as const, round: 1 };
 const all = collectBattleMapSpritePlacements({...input, visibleTiles: map.values()});
 const visible = collectBattleMapSpritePlacements({...input, visibleTiles: projectVisibleTiles(map,new Set()).values()});
 const allKeys = new Set(all.map(p=>p.key)), playerKeys = new Set(visible.map(p=>p.key));
 assert.equal(allKeys.size,all.length,encounter.id+' duplicate sprite key');
 for(const p of all){
  assert.ok(isBattleMapSpriteId(p.spriteId),encounter.id+' unknown sprite '+p.spriteId);
  assert.equal(p.layer,getSpriteLayer(p.spriteId),encounter.id+' layer mismatch '+p.spriteId);
  used.set(p.spriteId,(used.get(p.spriteId)??0)+1);
  if(p.spriteId==='trap_pressure_plate'){
   const label=p.label??'Unlabelled hazard';
   pressurePlateLabels.set(label,(pressurePlateLabels.get(label)??0)+1);
  }
 }
 counts.placements+=all.length;
 for(const [key,tile] of map){
  if(tile.terrain==='wall'&&tile.label)assert.ok(isClassifiedWall(tile.label),encounter.id+': say in src/data/mapWalls.ts what "'+tile.label+'" is made of');
  if(tile.terrain==='hazard'){
   counts.hazardTiles++;
   assert.ok(allKeys.has('hazard:'+key),encounter.id+' hazard '+key);
   if(tile.hazardKind==='trap'){
    counts.hiddenTraps++;
    assert.ok(!playerKeys.has('hazard:'+key)&&!playerKeys.has('patch:'+key)&&!playerKeys.has('prop:'+key),encounter.id+' hidden trap '+key);
   }
  }else if(tile.objectKind==='crate'){
   counts.crates++;
   assert.ok(allKeys.has('prop:'+key),encounter.id+' crate '+key);
  }else if(tile.spriteId){
   assert.ok(allKeys.has('prop:'+key)||allKeys.has('patch:'+key),encounter.id+' authored sprite '+key);
  }else if(tile.label&&(tile.terrain==='wall'||tile.terrain==='cover'||tile.terrain==='difficult'||tile.terrain==='greater_difficult')&&!allKeys.has('prop:'+key)&&!allKeys.has('patch:'+key)){
   inactiveArt.add(tile.terrain+': '+tile.label);
  }
 }
 for(const objective of encounter.objectives??[]){
  if(objective.x===undefined||objective.y===undefined||!isActiveMapObjective(objective,new Set(),1))continue;
  counts.objectives++;
  assert.ok(allKeys.has('obj:'+objective.id),encounter.id+' objective '+objective.id);
 }
 for(const light of encounter.lightSources??[]){
  if(light.attachedToCombatantId)continue;
  if(!light.magical&&map.get(light.x+','+light.y)?.terrain==='hazard')continue;
  counts.lights++;
  assert.ok(allKeys.has('light:'+light.id),encounter.id+' light '+light.id);
 }
}
for(const session of createCampaignState().sessions){
 for(const node of Object.values(session.nodes)){
  if(node.type!=='combat')continue;
  counts.encounters++;
  checkEncounter(node.encounter);
  // Exercise each authored flag variant independently, not a fictitious
  // combination of potentially exclusive campaign outcomes.
  for(const modification of node.encounter.terrainModifications??[]){
   if(!modification.tiles?.length)continue;
   counts.terrainVariants++;
   const map=buildTileMap(node.encounter.terrainTiles);
   for(const tile of modification.tiles)map.set(tile.x+','+tile.y,tile);
   checkEncounter({...node.encounter,terrainTiles:[...map.values()]});
  }
 }
}
assert.ok(counts.encounters>0&&counts.hazardTiles>0&&counts.objectives>0&&counts.lights>0);
console.log('Starstone battlefield sprite projection coverage:', JSON.stringify(counts));
console.log('Sprite IDs exercised by authored encounters/variants:',JSON.stringify([...used.entries()].sort()));
console.log('Pressure plate visual labels (classification review, not rules inference):',JSON.stringify([...pressurePlateLabels.entries()].sort((a,b)=>b[1]-a[1])));
console.log('Distinct labelled walls, cover and rough terrain without extra scatter (often baked art):',inactiveArt.size,JSON.stringify([...inactiveArt].sort()));
