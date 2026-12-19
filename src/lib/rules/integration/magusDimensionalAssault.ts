import type {Combatant,SpellEntry} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {planCastResources,type CastSelection} from './spellCastResources';
import {spellCastingIssue} from './spellDisruption';
import {effectiveSpellRank} from './spellChecks';
import {movementAllowanceFt} from '../combat/reachability';
import {canPlaceFootprint,footprintsOverlap,occupiedSquareKeys,getTileElevationFt,getPf2eDistanceFt3D} from '../combat/gridGeometry';
import {checkCreatureLine,computeSquareLightLevel} from '../combat/visibility';
import {effectiveRageVision} from '../../playerRules';
import {applyNonTraversalPlacement,forcedMovementPermission} from '../combat/legacyBoardMovement';
import {validateStrike} from './strikeCheck';
import type {StrikeGeometry} from './atomicStrike';
import {hasMovementTerrain} from './temporaryBattlefieldTerrain';

export const DIMENSIONAL_ASSAULT='spells:5p9Y4ACrtRM4gTpN';
export const isDimensionalAssault=(s:SpellEntry)=>s.publishedSpellSourceId===DIMENSIONAL_ASSAULT&&s.isFocus===true&&!s.isCantrip;
const traits=['concentrate','focus','magus','teleportation'];
export function dimensionalAssaultRange(actor:Combatant,state:readonly Combatant[],spell:SpellEntry){
 const speed=movementAllowanceFt(actor,state,'stride');
 return effectiveSpellRank(spell,actor.level)>=5?speed:Math.floor(speed/2);
}
function canTeleport(actor:Combatant,target:Combatant,state:readonly Combatant[],g:StrikeGeometry){
 return actor.side==='pc'&&actor.className==='Magus'&&!actor.defeated&&!actor.masterCombatantId&&!actor.mountedOnId&&!actor.mountedRiderId&&
 !isDniFeat('Dimensional Assault',DIMENSIONAL_ASSAULT)&&!target.defeated&&!target.mergedFamiliar&&target.side!==actor.side&&target.id!==actor.id&&
 !g.regeneration?.grants.length&&!g.reviewedAuras&&!hasMovementTerrain(state)&&!state.some(c=>c.masterCombatantId===actor.id&&(c.mergedFamiliar||c.companionKind==='eidolon'))&&
 forcedMovementPermission(state,actor).status==='allowed'&&!actor.conditions.some(c=>['Blinded','Hidden','Undetected','Petrified'].includes(c.name))&&
 actor.zFt===getTileElevationFt(actor.x,actor.y,g.tileMap);
}
export function dimensionalAssaultDestinations(actor:Combatant,target:Combatant,spell:SpellEntry,state:readonly Combatant[],g:StrikeGeometry){
 if(!isDimensionalAssault(spell)||!actor.focusSpells?.some(isDimensionalAssault)||!canTeleport(actor,target,state,g))return [];
 const cast={...spell,traits,actions:1 as const};
 if(spellCastingIssue(actor,cast,g.tileMap))return [];
 const range=dimensionalAssaultRange(actor,state,spell),radius=Math.floor(range/5);
 const destinations:{key:string;sourceLabel:string;x:number;y:number;weaponId:string}[]=[];
 for(let y=Math.max(0,actor.y-radius);y<=Math.min(g.encounter.gridHeight-1,actor.y+radius);y++)for(let x=Math.max(0,actor.x-radius);x<=Math.min(g.encounter.gridWidth-1,actor.x+radius);x++){
  if(x===actor.x&&y===actor.y)continue;
  const zFt=getTileElevationFt(x,y,g.tileMap),next={...actor,x,y,zFt};
  if(zFt!==actor.zFt||getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,x,y,zFt)>range||
    !canPlaceFootprint(next,g.encounter,g.tileMap,state)||state.some(c=>c.id!==actor.id&&!c.defeated&&!c.mergedFamiliar&&footprintsOverlap(c,next))||
    occupiedSquareKeys(next).some(k=>{const tile=g.tileMap.get(k);return (tile?.elevationFt??0)!==zFt||!!tile&&tile.terrain!=='open';})||
    checkCreatureLine(actor,{x,y,zFt},g.tileMap).blocked||
    computeSquareLightLevel(x,y,g.encounter,g.tileMap,g.lightSources,g.darknessZones)==='dark'&&effectiveRageVision(actor)!=='darkvision')continue;
  const moved=applyNonTraversalPlacement(state,actor.id,{x,y,zFt}),at=moved.find(c=>c.id===actor.id)!;
  const weapon=at.weapons.find(w=>!w.isRanged&&validateStrike(at,target,w,moved,g.tileMap,1,false).allowed);
  if(weapon)destinations.push({key:x+','+y,sourceLabel:'Square '+x+', '+y,x,y,weaponId:weapon.id});
 }
 return destinations;
}
export function planDimensionalAssault(actor:Combatant,target:Combatant,selection:CastSelection,state:readonly Combatant[],g:StrikeGeometry,weaponId?:string){
 if(actor.id!==g.turnOwnerId)return;
 const cast=planCastResources(actor,selection);
 if(!cast.ok||cast.option.kind!=='focus'||!isDimensionalAssault(cast.spell))return;
 const dest=dimensionalAssaultDestinations(actor,target,cast.spell,state,g).find(d=>d.key===selection.programChoice&&(!weaponId||d.weaponId===weaponId));
 if(!dest)return;
 const point={x:dest.x,y:dest.y,zFt:actor.zFt};
 const moved=applyNonTraversalPlacement(state,actor.id,point);
 const teleported=moved.find(c=>c.id===actor.id)!;
 const weapon=teleported.weapons.find(w=>w.id===dest.weaponId)!;
 return {spell:{...cast.spell,traits,actions:1 as const},resources:cast.resources,point,moved,actor:teleported,weapon};
}
