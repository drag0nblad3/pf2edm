import type {Combatant,GridTile} from '../../../types/pf2e';
import {terrainStalkerChoice} from '../exploration/skillTrainingFeats';
import {hasActorHeritage} from '../../ancestryHeritageRules';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {effectiveCombatSkillRank} from '../integration/temporaryMutagenSkills';
import {creatureDistanceFt,footprintCells,getTileElevationFt,tileKey} from './gridGeometry';
import {detectionFor} from './stealthDetection';
import {contactsGroundDuringMove} from './groundContact';
import type {MovementPath} from '../integration/movementWindows';
import {combatTerrainRoster,temporaryDifficultTerrainCells} from '../integration/temporaryBattlefieldTerrain';
export const TERRAIN_STALKER='feats:beyw5bdA5hkQbmaG';
const selectedTerrain=(actor:Combatant)=>actor.feats?.flatMap(f=>ownsLowLevelSource({...actor,feats:[f]},TERRAIN_STALKER,1,'Skill')?[terrainStalkerChoice(f.name,f.extra)]:[]).filter(t=>t!==undefined)??[];
function occupiesSelectedTerrain(actor:Combatant,positions:readonly Combatant[],state:readonly Combatant[],board:Parameters<typeof combatTerrainRoster>[1],tiles:Map<string,GridTile>):boolean{
 const selected=selectedTerrain(actor);
 if(!selected.length)return false;
 const snow=selected.includes('snow')&&state.some(a=>a.temporaryTerrain?.some(g=>g.snow))?
  new Set(temporaryDifficultTerrainCells(combatTerrainRoster(state,board).filter(g=>g.snow),board,tiles).map(c=>tileKey(c.x,c.y))):undefined;
 return selected.some(kind=>positions.every(p=>footprintCells(p).every(c=>{
  const key=tileKey(c.x,c.y),tile=tiles.get(key);
  return p.zFt===getTileElevationFt(c.x,c.y,tiles)&&
   (tile?.terrain==='difficult'&&tile.movementTerrainCause===kind||kind==='snow'&&snow?.has(key));
 })));
}
/** Shelter is a permission to attempt the normal secret check, not free detection. */
export function selectedTerrainShelter(actor:Combatant,state:readonly Combatant[],board:Parameters<typeof combatTerrainRoster>[1],tiles:Map<string,GridTile>):boolean{
 return actor.side==='pc'&&(effectiveCombatSkillRank(actor,'stealth')??0)>=6&&(effectiveCombatSkillRank(actor,'survival')??0)>=2&&
  ownsLowLevelSource(actor,'feats:tP9Hs6hHkeeCJctS',7,'Skill')&&contactsGroundDuringMove(actor,'sneak')&&
  !actor.mountedOnId&&!actor.mountedRiderId&&occupiesSelectedTerrain(actor,[actor],state,board,tiles);
}
/** A Stalker Minotaur may go 10 feet instead of 5. */
const stalker=(actor:Combatant)=>hasActorHeritage(actor,'Minotaur','Stalker Minotaur');
/** A short Sneak in explicitly selected terrain bypasses only the secret
 * check. The normal movement path still pays terrain cost/action and handles
 * reactions and entry consequences. No free detection reset. */
export function terrainStalkerSneak(actor:Combatant,foes:readonly Combatant[],state:readonly Combatant[],path:MovementPath,board:Parameters<typeof combatTerrainRoster>[1],tiles:Map<string,GridTile>):boolean{
 if(actor.side!=='pc'||(effectiveCombatSkillRank(actor,'stealth')??0)<2||!contactsGroundDuringMove(actor,'sneak')||path.points.length<2||path.points.length>(stalker(actor)?3:2)||actor.mountedOnId||actor.mountedRiderId||
  !foes.length||foes.some(foe=>detectionFor(actor.conditions,foe.id)!=='undetected'))return false;
 const {points}=path,end=points[points.length-1],steps=points.slice(1).map((p,i)=>({x:Math.abs(p.x-points[i].x),y:Math.abs(p.y-points[i].y)}));
 // Two diagonal squares are 15 feet.
 if(end.x!==actor.x||end.y!==actor.y||end.zFt!==actor.zFt||points.some(p=>p.zFt!==end.zFt)||steps.some(s=>Math.max(s.x,s.y)!==1)||steps.filter(s=>s.x&&s.y).length>1)return false;
 const positions=points.map(p=>({...actor,...p}));
 if(foes.some(foe=>positions.some(p=>creatureDistanceFt(p,foe)<=10)))return false;
 return occupiesSelectedTerrain(actor,positions,state,board,tiles);
}
