import type {CharacterSheet,Combatant,InventoryItemEntry,ImportedFeat} from '../../../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';

export const COMMANDER_BANNER_SOURCE='class-features:8NtRuNYGiU2iTwgL';
export const COMMANDER_BANNER_ITEM='class-commander-banner';
type Owner={className?:string;level:number;feats?:readonly Pick<ImportedFeat,'id'|'level'|'publishedFeatSourceId'|'actions'>[]};
function ownsBanner(a:Owner){
 const edge=classLevelFeatureRequirements('Commander',1)?.find(e=>e.sourceId===COMMANDER_BANNER_SOURCE);
 return characterSourceRevision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&a.className==='Commander'&&a.level>=1&&!!edge&&
  a.feats?.filter(f=>f.id==='class-edge:'+edge.classId+':'+edge.edge&&f.publishedFeatSourceId===COMMANDER_BANNER_SOURCE&&f.level===1&&f.actions==='passive').length===1;
}
export function isCommanderBannerGrant(a:Owner,i:InventoryItemEntry){
 return ownsBanner(a)&&i.id===COMMANDER_BANNER_ITEM&&i.quantity===1&&i.category==='held'&&i.hands===1&&!i.linkedWeaponId&&!i.linkedShield&&!i.linkedConsumableId;
}
/** Only new native construction supplies the physical starting grant.
 * Inventory reconciliation never recreates a lost or removed banner. */
export function initialCommanderBanner(pc:CharacterSheet):InventoryItemEntry[]{
 return pc.source==='builder'&&ownsBanner(pc)?[{id:COMMANDER_BANNER_ITEM,name:"Commander's Banner",quantity:1,category:'held',carryState:'worn',hands:1,bulk:0.1,bulkVerified:true,priceGp:0}]:[];
}
export type CommanderBanner={itemId:string;worn:boolean};
/** Encounter-start projection from structured inventory, not a name label. */
export function projectCommanderBanner(pc:CharacterSheet,inventory:readonly InventoryItemEntry[]|undefined=pc.inventory):CommanderBanner|undefined{
 const rows=inventory?.filter(i=>i.id===COMMANDER_BANNER_ITEM)??[];
 if(rows.length!==1||!isCommanderBannerGrant(pc,rows[0])||rows[0].carryState==='dropped'||rows[0].containerId)return;
 return {itemId:rows[0].id,worn:rows[0].carryState==='worn'};
}
export function commanderBannerReady(a:Combatant,brandish=false):boolean{
 if(!ownsBanner(a)||a.side!=='pc'||a.defeated||a.masterCombatantId||a.commanderBanner?.itemId!==COMMANDER_BANNER_ITEM)return false;
 if(a.commanderBanner.worn)return !brandish;
 return a.heldItemHands?.[COMMANDER_BANNER_ITEM]===1&&a.carriedItems?.filter(i=>i.id===COMMANDER_BANNER_ITEM&&i.hands===1).length===1;
}
