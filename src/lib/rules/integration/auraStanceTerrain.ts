import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import type {TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';
import {creatureDistanceFt,footprintCells,getTileElevationFt,tileKey} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {safeFromAura} from './safeElements';
import {exclusiveScopedEffect,removeScopedSource,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';

/** Ground a stance changes throughout its owner's kinetic aura. It is derived from
 * the stance and never stored as a zone: it is there while its owner keeps the
 * stance and the aura. Thorns stay where they grew; ice goes where its owner goes. */
export const RAVEL_OF_THORNS='feats:mHvkBdBN4gs6CH1g',WINTER_SLEET='feats:xn6EaAbQlAB5ZGe6';
type AuraGround=typeof RAVEL_OF_THORNS|typeof WINTER_SLEET;
const isGround=(id:string|undefined):id is AuraGround=>id===RAVEL_OF_THORNS||id===WINTER_SLEET;
const HINDERED=RAVEL_OF_THORNS+':hindered';
interface Growth {readonly x:number;readonly y:number;readonly zFt:number;readonly wet:boolean;readonly cells:readonly (readonly [number,number])[]}

/** The ground the creature's stance keeps up now. */
function keptGround(c:Combatant):AuraGround|undefined{
 const id=c.stanceState?.active?.id;
 return isGround(id)&&!c.defeated&&c.currentHp>0&&!!c.kineticAuraActive&&!c.conditions.some(k=>k.name==='Unconscious')?id:undefined;
}
const own=(c:Combatant,sourceId:string)=>c.sourceScopedEffects?.some(e=>e.sourceId===sourceId)?exclusiveScopedEffect(c.sourceScopedEffects,c.id,sourceId):undefined;
function growthOf(c:Combatant,ground:AuraGround):Growth|undefined{
 const mark=own(c,ground);
 if(!mark)return;
 try{const g=JSON.parse(mark.option) as Growth;return Number.isSafeInteger(g.x)&&Number.isSafeInteger(g.y)&&Number.isFinite(g.zFt)&&typeof g.wet==='boolean'&&Array.isArray(g.cells)?g:undefined;}catch{return;}
}
/** 2 piercing damage at 4th level and 1 more every 4 levels, doubled if any thorns grow on water or soil. */
export const ravelDamage=(level:number,wet:boolean)=>(2+Math.floor((level-4)/4))*(wet?2:1);

const PLACED_IMPULSE_ZONES=new Set(['feats:9L6c9sxweM4IdOse','feats:KdKkLGcUYOpI0deP']);
interface PlacedZone{readonly cells:readonly (readonly [number,number,number])[];readonly difficult:boolean;readonly concealment?:true;readonly damage?:{readonly formula:string;readonly type:string;readonly trigger:'enter-square'};readonly barriers?:{readonly clearedBy:'interact';readonly fliers:boolean};readonly traits:readonly string[]}
function placedImpulseZones(owner:Combatant,encounterId:string):TemporaryTerrainGrant[]{
 const out:TemporaryTerrainGrant[]=[];
 for(const e of owner.sourceScopedEffects??[]){
  if(e.ownerId!==owner.id||!PLACED_IMPULSE_ZONES.has(e.sourceId))continue;
  try{
   const z=JSON.parse(e.option) as PlacedZone;
   if(!Array.isArray(z.cells)||!z.cells.length)continue;
   out.push({id:'placed:'+owner.id+':'+e.sourceId,sourceId:e.sourceId,originId:owner.id,encounterId,difficult:z.difficult,
    ...(z.concealment?{concealment:true as const}:{}),...(z.damage?{damage:z.damage}:{}),...(z.barriers?{barriers:z.barriers}:{}),
    cells:z.cells.map(([x,y,elevationFt])=>({x,y,elevationFt})),sourceTraits:z.traits,duration:{kind:'turns',actorId:owner.id,boundary:'end',remaining:1}});
  }catch{continue;}
 }
 return out;
}
/** Walls an impulse raises: solid sections, each two squares long, with Hit Points of their own. */
export const SCRAP_BARRICADE='feats:f01ieQOcJFY7Ta7m',WOODEN_PALISADE='feats:zwxRIi0qqmyWlaTd';
export const WALL_AC=10,WALL_HARDNESS=10,WALL_ROUNDS=10;
export interface RaisedWall {readonly cells:readonly (readonly [number,number])[];readonly hp:readonly number[];readonly maxHp:number;readonly raised:number;readonly renewed:number}
const wallNames:Readonly<Record<string,{name:string;spriteId:NonNullable<GridTile['spriteId']>;floorMaterial:'wood'|'metal';heightFt:number}>>={
 [SCRAP_BARRICADE]:{name:'Scrap Barricade',spriteId:'prop_steel_baffle',floorMaterial:'metal',heightFt:15},[WOODEN_PALISADE]:{name:'Wooden Palisade',spriteId:'prop_timber_barricade',floorMaterial:'wood',heightFt:20},
};
export const wallName=(sourceId:string)=>wallNames[sourceId]?.name??'Wall';
const whole=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
export function raisedWall(owner:Combatant,sourceId:string):RaisedWall|undefined{
 const mark=Object.hasOwn(wallNames,sourceId)?own(owner,sourceId):undefined;
 if(!mark)return;
 try{
  const w=(JSON.parse(mark.option) as {wall?:RaisedWall}).wall;
  return w&&Array.isArray(w.cells)&&Array.isArray(w.hp)&&w.cells.length===w.hp.length*2&&w.cells.every(c=>Array.isArray(c)&&whole(c[0])&&whole(c[1]))&&w.hp.every(whole)&&whole(w.maxHp)&&whole(w.raised)&&whole(w.renewed)?w:undefined;
 }catch{return;}
}
/** Keeps, mends or, without one, removes the wall. The effect's own duration ends it when nobody Sustains it. */
export function setRaisedWall(owner:Combatant,sourceId:string,wall:RaisedWall|undefined,remaining?:number):Combatant{
 const mark=own(owner,sourceId);
 if(!wall||!wall.hp.some(n=>n>0))return {...owner,sourceScopedEffects:removeScopedSource(owner.sourceScopedEffects??[],owner.id,sourceId)};
 const duration=remaining!==undefined?{kind:'turns' as const,actorId:owner.id,boundary:'end' as const,remaining}:mark?.duration;
 if(!duration)throw Error('A raised wall needs a duration');
 return {...owner,sourceScopedEffects:replaceExclusiveScopedEffect(owner.sourceScopedEffects??[],owner.id,sourceId,{targetId:owner.id,option:JSON.stringify({wall}),duration})};
}
/** The map with every standing wall on it. Walls are read from their owners, so the ground comes back when one goes. */
export function projectRaisedWalls(tiles:Map<string,GridTile>,state:readonly Combatant[]):Map<string,GridTile>{
 const walls=state.flatMap(owner=>!owner.sourceScopedEffects?.length?[]:Object.keys(wallNames).flatMap(sourceId=>{const wall=raisedWall(owner,sourceId);return wall?[{owner,sourceId,wall}]:[];}));
 const old=[...tiles].filter(([,t])=>t.raisedWall);
 if(!walls.length&&!old.length)return tiles;
 const next=new Map(tiles);
 for(const [key,t] of old)if(t.raisedWall!.over)next.set(key,t.raisedWall!.over);else next.delete(key);
 for(const {owner,sourceId,wall} of walls)wall.cells.forEach(([x,y],i)=>{
  const section=Math.floor(i/2),hp=wall.hp[section],key=tileKey(x,y),over=next.get(key);
  if(hp<=0||over?.terrain==='wall')return;
  const [first,second]=wall.cells,{name,spriteId,floorMaterial,heightFt}=wallNames[sourceId];
  next.set(key,{x,y,terrain:'wall',blocksLight:true,floorMaterial,spriteId,label:name+' ('+hp+'/'+wall.maxHp+' HP)',...(over?.elevationFt!==undefined?{elevationFt:over.elevationFt}:{}),
   durableObject:{sourceId,ac:WALL_AC,hp,maxHp:wall.maxHp,hardness:WALL_HARDNESS,brokenThreshold:0},raisedWall:{ownerId:owner.id,sourceId,section,heightFt,angleDeg:Math.round(Math.atan2(second[1]-first[1],second[0]-first[0])*180/Math.PI),...(over?{over}:{})}});
 });
 return next;
}
/** The thorns, ice, or placed impulse terrain owned by this creature right now, as the same kind of ground a spell leaves. */
export function stanceTerrain(owner:Combatant,encounterId:string):TemporaryTerrainGrant[]{
 const placed=placedImpulseZones(owner,encounterId);
 const ground=keptGround(owner),g=ground&&growthOf(owner,ground);
 if(!g||!g.cells.length||owner.x!==g.x||owner.y!==g.y)return placed;
 const zone={id:'stance:'+owner.id+':'+ground,sourceId:ground,originId:owner.id,encounterId,difficult:false,cells:g.cells.map(([x,y])=>({x,y,elevationFt:g.zFt}))};
 // Whoever walks onto the ice falls unless it Balances, against the impulse DC - 2.
 if(ground===WINTER_SLEET)return [...placed,...(owner.classDC&&owner.classDC>2?[{...zone,balance:{statistic:'reflex' as const,alternativeSkill:'acrobatics' as const},saveDC:owner.classDC-2,
  sourceTraits:['cold','impulse','kineticist','primal','stance','water'],duration:{kind:'turns' as const,actorId:owner.id,boundary:'end' as const,remaining:1}}]:[])];
 return [...placed,{...zone,damage:{formula:String(ravelDamage(owner.level,g.wet)),type:'piercing',trigger:'enter-square'},
  sourceTraits:['impulse','kineticist','plant','primal','stance','wood'],duration:{kind:'turns',actorId:owner.id,boundary:'end',remaining:1}}];
}
export const hasStanceTerrain=(c:Combatant)=>!!c.sourceScopedEffects?.some(e=>isGround(e.sourceId)||PLACED_IMPULSE_ZONES.has(e.sourceId))&&stanceTerrain(c,'').length>0;

/** Unspecified open ground is earth, the board's default. */
const soil=(tile:GridTile|undefined)=>tile?.terrain==='water'||tile?.floorMaterial==='earth'||tile?.floorMaterial===undefined&&(!tile||tile.terrain==='open');
/** Thorns or ice cover the ground of the 10-foot aura, around where its owner stands now. */
export function growStanceTerrain(state:readonly Combatant[],ownerId:string,board:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>,tiles:Map<string,GridTile>):Combatant[]{
 return state.map(c=>{
  const ground=c.id===ownerId?keptGround(c):undefined;
  if(!ground)return c;
  const cells:[number,number][]=[],floor=getTileElevationFt(c.x,c.y,tiles),reach=5;
  for(let y=Math.max(0,c.y-reach);y<Math.min(board.gridHeight,c.y+reach+1);y++)for(let x=Math.max(0,c.x-reach);x<Math.min(board.gridWidth,c.x+reach+1);x++){
   const at={x,y,zFt:getTileElevationFt(x,y,tiles)};
   if(tiles.get(tileKey(x,y))?.terrain==='wall'||at.zFt!==floor||creatureDistanceFt(c,at)>10||checkCreatureLine(c,at,tiles).blocked)continue;
   cells.push([x,y]);
  }
  const growth:Growth={x:c.x,y:c.y,zFt:floor,wet:cells.some(([x,y])=>soil(tiles.get(tileKey(x,y)))),cells};
  return {...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,ground,{targetId:c.id,option:JSON.stringify(growth),duration:{kind:'until-removed'}})};
 });
}
const stands=(c:Combatant,owner:Combatant)=>c.id!==owner.id&&!safeFromAura(owner,c.id)&&stanceTerrain(owner,'').some(z=>{const under=new Set(footprintCells(c).map(p=>tileKey(p.x,p.y)));return z.cells.some(p=>p.elevationFt===c.zFt&&under.has(tileKey(p.x,p.y)));});
/** Whoever starts a turn in the thorns is slowed until it leaves them. */
export function hinderInStanceTerrain(state:readonly Combatant[],startIds:readonly string[]):Combatant[]{
 const owners=state.filter(c=>keptGround(c)===RAVEL_OF_THORNS&&hasStanceTerrain(c));
 if(!owners.length&&!state.some(c=>startIds.includes(c.id)&&own(c,HINDERED)))return [...state];
 return state.map(c=>{
  if(!startIds.includes(c.id))return c;
  const owner=c.defeated?undefined:owners.find(o=>stands(c,o));
  if(!owner&&!own(c,HINDERED))return c;
  return {...c,sourceScopedEffects:owner?replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,HINDERED,{targetId:owner.id,option:'speed',duration:{kind:'until-removed'}}):removeScopedSource(c.sourceScopedEffects??[],c.id,HINDERED)};
 });
}
export function stanceTerrainSpeedModifiers(actor:Combatant,state:readonly Combatant[]):NumericModifier[]{
 const mark=own(actor,HINDERED),owner=mark&&state.find(c=>c.id===mark.targetId);
 return owner&&keptGround(owner)===RAVEL_OF_THORNS&&stands(actor,owner)?[{source:RAVEL_OF_THORNS,type:'circumstance',value:-10}]:[];
}
/** After anyone is placed elsewhere: thorns whose owner moved are gone, ice has moved along (its edge is
 * measured again at the end of the turn), and whoever left the thorns is no longer slowed. */
export function reconcileStanceTerrain(state:Combatant[]):Combatant[]{
 if(!state.some(c=>c.sourceScopedEffects?.some(e=>isGround(e.sourceId)||e.sourceId===HINDERED)))return state;
 const settled=state.map(c=>{
  const thorns=growthOf(c,RAVEL_OF_THORNS),ice=growthOf(c,WINTER_SLEET);
  if(thorns&&(thorns.x!==c.x||thorns.y!==c.y))c={...c,sourceScopedEffects:removeScopedSource(c.sourceScopedEffects!,c.id,RAVEL_OF_THORNS)};
  if(!ice||ice.x===c.x&&ice.y===c.y)return c;
  const dx=c.x-ice.x,dy=c.y-ice.y,moved:Growth={...ice,x:c.x,y:c.y,zFt:c.zFt??0,cells:ice.cells.map(([x,y])=>[x+dx,y+dy] as const).filter(([x,y])=>x>=0&&y>=0)};
  return {...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects!,c.id,WINTER_SLEET,{targetId:c.id,option:JSON.stringify(moved),duration:{kind:'until-removed'}})};
 });
 return settled.map(c=>own(c,HINDERED)&&!stanceTerrainSpeedModifiers(c,settled).length?{...c,sourceScopedEffects:removeScopedSource(c.sourceScopedEffects!,c.id,HINDERED)}:c);
}
