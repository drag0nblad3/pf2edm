import type {CharacterSheet,Combatant,InventoryItemEntry,ImportedFeat} from '../../../types/pf2e';
import {COMMANDERS_COMPANION_SOURCE,ownsCommandersCompanion} from '../../pf2eCompanions';
import {plantedBannerCorner} from './classFeatsL4NonCoreMartial';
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
/** Attachment is a character inventory choice outside encounters; do not copy
 * the item into the companion's inventory or grant a banner by feat name. */
export function commanderBannerCompanions(pc:CharacterSheet){
 return ownsCommandersCompanion(pc.className,pc.level,pc.feats)?(pc.companions??[]).filter(c=>c.kind==='animal_companion'&&c.companionGrantSourceId===COMMANDERS_COMPANION_SOURCE&&!c.purchasedMount&&!c.stabled&&pc.companions?.filter(x=>x.id===c.id).length===1):[];
}
export function setCommanderBannerCompanion(pc:CharacterSheet,companionId:string|undefined):CharacterSheet|undefined{
 const rows=pc.inventory?.filter(i=>i.id===COMMANDER_BANNER_ITEM)??[],item=rows[0];
 if(rows.length!==1||!isCommanderBannerGrant(pc,item)||item.carryState==='dropped'||item.containerId||item.affixedToWeaponId||item.affixedToArmorId||companionId!==undefined&&!commanderBannerCompanions(pc).some(c=>c.id===companionId))return;
 return {...pc,inventory:pc.inventory!.map(i=>i.id===COMMANDER_BANNER_ITEM?{...i,carryState:'worn',affixedToCompanionId:companionId}:i)};
}
export type CommanderBanner={itemId:string;worn:boolean;companionId?:string};
/** Encounter-start projection from structured inventory, not a name label. */
export function projectCommanderBanner(pc:CharacterSheet,inventory:readonly InventoryItemEntry[]|undefined=pc.inventory):CommanderBanner|undefined{
 const rows=inventory?.filter(i=>i.id===COMMANDER_BANNER_ITEM)??[];
 if(rows.length!==1||!isCommanderBannerGrant(pc,rows[0])||rows[0].carryState==='dropped'||rows[0].containerId)return;
 const row=rows[0];
 if(row.affixedToWeaponId||row.affixedToArmorId)return;
 if(row.affixedToCompanionId){
  if(row.carryState!=='worn'||!commanderBannerCompanions(pc).some(c=>c.id===row.affixedToCompanionId))return;
  return {itemId:row.id,worn:false,companionId:'comb-comp-'+row.affixedToCompanionId};
 }
 return {itemId:row.id,worn:row.carryState==='worn'};
}
/** Live physical source, rather than commander position. A mounted or remote
 * animal carries the same banner; an absent/invalid bearer cannot duplicate it. */
export function commanderBannerBearer(state:readonly Combatant[],a:Combatant,brandish=false):Combatant|undefined{
 if(!ownsBanner(a)||a.side!=='pc'||a.defeated||a.masterCombatantId||a.commanderBanner?.itemId!==COMMANDER_BANNER_ITEM||plantedBannerCorner(a))return;
 if(a.commanderBanner.companionId){
  if(brandish||a.commanderBanner.worn||!ownsCommandersCompanion(a.className,a.level,a.feats??[]))return;
  const rows=state.filter(c=>c.id===a.commanderBanner!.companionId),b=rows[0];
  return rows.length===1&&b.side===a.side&&!b.defeated&&b.masterCombatantId===a.id&&b.companionKind==='animal_companion'&&!b.purchasedMount&&!b.isSummoned&&b.companionGrantSourceId===COMMANDERS_COMPANION_SOURCE?b:undefined;
 }
 if(a.commanderBanner.worn)return brandish?undefined:a;
 return a.heldItemHands?.[COMMANDER_BANNER_ITEM]===1&&a.carriedItems?.filter(i=>i.id===COMMANDER_BANNER_ITEM&&i.hands===1).length===1?a:undefined;
}
export function commanderBannerReady(a:Combatant,brandish=false,state:readonly Combatant[]=[a]):boolean{
 return !!commanderBannerBearer(state,a,brandish);
}
