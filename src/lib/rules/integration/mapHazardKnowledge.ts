import type {Combatant,GridTile} from '../../../types/pf2e';
import type {RuleSnapshot} from '../core/transactions';

/** Receipt-backed, party-known trap entries. No new authoritative save field.
 * The map view must not infer discovery from an enemy's private movement. */
export function partyTriggeredTrapKeys(snapshot:RuleSnapshot<Combatant[]>):Set<string>{
 const party=new Set(snapshot.state.filter(c=>c.side!=='enemy').map(c=>c.id));
 const keys=new Set<string>();
 for(const batch of [...snapshot.receipts,...(snapshot.pending?[snapshot.pending]:[])]){
   for(const e of batch.events){
     if(e.actionId==='movement:entry-consequence'&&e.type==='check.degree'&&party.has(e.actorId)&&typeof e.data.square==='string')keys.add(e.data.square);
   }
 }
 return keys;
}
/** Presentation only: the executor still receives the original battlefield. */
export function projectVisibleTiles(tiles:Map<string,GridTile>,known:ReadonlySet<string>,dmMode=false):Map<string,GridTile>{
 if(dmMode)return tiles;
 const result=new Map(tiles);
 for(const [key,tile] of tiles){
   if(tile.terrain!=='hazard'||tile.hazardKind!=='trap'||known.has(key))continue;
   const {hazardDC,hazardDamage,hazardKind,label,spriteId,...rest}=tile;
   result.set(key,{...rest,terrain:'open'});
 }
 return result;
}
