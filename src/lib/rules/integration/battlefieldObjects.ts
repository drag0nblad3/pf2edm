import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import type {TransactionReceipt,PendingTransaction} from '../core/transactions';
import {buildTileMap,tileKey,getTileElevationFt,getPf2eDistanceFt} from '../combat/gridGeometry';
import {getBurstCells} from '../combat/areaGeometry';
import {checkLineAndCover} from '../combat/visibility';
import {ACTIVATE_OBJECT_ITEM,isObjectItemReceipt,projectObjectItemReceipt} from './transformedObjectItems';

export const HEFT_CRATE='creature:dockhand-heft-crate';
export const CRATE_TERRAIN_CHANGE='battlefield.heft-crate';
export type CrateThrow={crateX:number;crateY:number;x:number;y:number};
const integer=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v);
export function readCrateThrow(d:Readonly<Record<string,unknown>>|undefined):CrateThrow|undefined{
 if(!d||!integer(d.crateX)||!integer(d.crateY)||!integer(d.x)||!integer(d.y))return;
 return {crateX:d.crateX,crateY:d.crateY,x:d.x,y:d.y};
}
/** Only explicitly authored, single-square, ground-level liftable crates.
 * Never treat arbitrary labels, stacked cargo, walls, or hazards as objects. */
export function crateTerrainPlan(encounter:CombatEncounterData,tileMap:Map<string,GridTile>,choice:CrateThrow){
 const {crateX,crateY,x,y}=choice;
 const inside=(a:number,b:number)=>integer(a)&&integer(b)&&a>=0&&b>=0&&a<encounter.gridWidth&&b<encounter.gridHeight;
 if(!inside(crateX,crateY)||!inside(x,y))return;
 const key=tileKey(crateX,crateY),crate=tileMap.get(key);
 if(crate?.objectKind!=='crate'||crate.terrain!=='cover'||crate.blocksLight||getTileElevationFt(crateX,crateY,tileMap)!==0)return;
 const after=new Map(tileMap);
 const {spriteId:removedCrateSprite,...bareCrate}=crate;
 after.set(key,{...bareCrate,terrain:'open',objectKind:undefined,label:undefined,blocksLight:false});
 if(getTileElevationFt(x,y,after)!==0||after.get(tileKey(x,y))?.terrain==='wall')return;
 const impactTiles=new Map(after);
 const cells=getBurstCells(x,y,5,encounter,impactTiles);
 if(!cells.size)return;
 for(const k of cells){
  const tile=after.get(k);
  // Do not overwrite any independent object, hazard, water, cover, or
  // elevated terrain. The initial ground-only slice fails closed.
  if(tile&&(tile.objectKind||!['open','difficult'].includes(tile.terrain)||(tile.elevationFt??0)!==0||tile.blocksLight))return;
 }
 for(const k of cells){
  const [cx,cy]=k.split(',').map(Number);
  const {spriteId:replacedSprite,...ground}=after.get(k)??{};
  after.set(k,{...ground,x:cx,y:cy,terrain:'difficult',label:'Crate debris'});
 }
 return {cells:[...cells].sort(),tileMap:after,impactTiles};
}
export function validateCrateTerrainChange(change:StateChange):CrateThrow{
 const d=change.data,choice=readCrateThrow(d);
 if(change.type!==CRATE_TERRAIN_CHANGE||change.source.id!==HEFT_CRATE||!choice||!Array.isArray(d.cells)||d.cells.length===0||d.cells.some(k=>typeof k!=='string')||new Set(d.cells).size!==d.cells.length)throw Error('Malformed crate terrain change');
 return choice;
}
/** Any committed receipt that may change the projected battlefield. */
export const battlefieldTerrainReceipt=(r:TransactionReceipt)=>r.request.actionId===HEFT_CRATE||r.changes.some(c=>c.type===CRATE_TERRAIN_CHANGE)||isObjectItemReceipt(r);
/** Receipts are the single persistent terrain journal. Replay only committed,
 * source-owned changes against the authored map, not pending state or UI. */
export function projectBattlefieldTiles(encounter:CombatEncounterData,receipts:readonly TransactionReceipt[],actors:readonly Combatant[],base?:Map<string,GridTile>):Map<string,GridTile>{
 const hasChanges=receipts.some(battlefieldTerrainReceipt);
 if(!hasChanges)return base??buildTileMap(encounter.terrainTiles);
 let tiles=buildTileMap(encounter.terrainTiles);
 for(const r of receipts){
  const changes=r.changes.filter(c=>c.type===CRATE_TERRAIN_CHANGE);
  if(r.request.actionId===ACTIVATE_OBJECT_ITEM||isObjectItemReceipt(r)){if(changes.length)throw Error('Foreign battlefield terrain change');tiles=projectObjectItemReceipt(encounter,tiles,r,actors);continue;}
  if(r.request.actionId!==HEFT_CRATE){if(changes.length)throw Error('Foreign battlefield terrain change');continue;}
  // A critically disrupted throw has paid its action cost but has not lifted
  // or broken the crate. Never project terrain or crate damage from it.
  if(r.status==='disrupted'&&!changes.length&&!r.changes.some(c=>c.type==='dockhand.crate-damage'))continue;
  if(r.status!=='completed'||changes.length!==1)throw Error('Invalid committed Heft Crate receipt');
  const c=changes[0],choice=validateCrateTerrainChange(c),req=readCrateThrow(r.request.choices);
  const actor=actors.find(a=>a.id===r.request.actorId),root=actor?.monsterSaveRoot;
  if(!actor||actor.side!=='enemy'||root?.parentId!=='pathfinder-npc-core:Wv4jaiD6X8negvH2'||root.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId||
   c.entityId!==actor.id||!req||Object.keys(choice).some(k=>choice[k as keyof CrateThrow]!==req[k as keyof CrateThrow]))throw Error('Foreign crate terrain receipt');
  const d=c.data;
  if(!integer(d.originX)||!integer(d.originY)||getPf2eDistanceFt(d.originX,d.originY,choice.crateX,choice.crateY)!==5||
    getPf2eDistanceFt(d.originX,d.originY,choice.x,choice.y)>15||checkLineAndCover(d.originX,d.originY,choice.x,choice.y,tiles).blocked)throw Error('Invalid recorded crate origin');
  const plan=crateTerrainPlan(encounter,tiles,choice);
  if(!plan||JSON.stringify(plan.cells)!==JSON.stringify(d.cells))throw Error('Invalid or already consumed crate terrain');
  tiles=plan.tileMap;
 }
 return tiles;
}

/** Only the pre-effect paid root reaction may suspend a crate throw.
 * Terrain and direct crate damage remain atomic at final commitment. */
export function pendingCrateTerrainIssue(p:PendingTransaction<Combatant[]>):string|undefined{
 if(p.changes?.some(c=>c.type===CRATE_TERRAIN_CHANGE||c.type==='dockhand.crate-damage'))return 'Unsupported pending crate terrain';
 if(p.request?.actionId!==HEFT_CRATE)return;
 const continuation=p.continuation as {kind?:string;actionId?:string}|undefined;
 if(p.phase!=='start'||continuation?.kind!=='root-manipulate-v1'||continuation.actionId!==HEFT_CRATE)return 'Unsupported pending crate terrain';
}
