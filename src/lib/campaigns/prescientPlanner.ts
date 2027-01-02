import type {CharacterSheet,DailyResources} from '../../types/pf2e';
import {addInventoryItem} from '../inventoryState';
import {inventoryEncumbrance,characterBulkProjection} from '../inventoryEncumbrance';
import {searchEquipment,equipmentMerchantType,orcFirst} from '../equipmentCompendium';
import {recordedCompendiumBulk} from '../inventorySynthesis';
import {merchantCatalog,type MerchantOffer} from '../merchantStock';
import {ownsReviewedClassFeat} from '../rules/imports/reviewedClassFeatOwnership';
import {ownsLowLevelSource} from '../rules/exploration/lowLevelSkillFeats';
import {OUTLASTS_REST,absoluteActionReady,spendAbsoluteAction} from '../rules/integration/timedActionCooldown';
import {merchantCopper} from './merchantAccounting';

/** Prescient Planner (general 3): a minute with the backpack turns up a piece of
 * ordinary gear bought earlier, paid for now. Once an expedition, since the next
 * shop is the lodge at its end. */
export const PRESCIENT_PLANNER='feats:bh2jHyyYrkLMsIdX';
export const PRESCIENT_CONSUMABLE='feats:lHFz4MmebvPqTb0A';
// Predictive Purchase (investigator 6, rogue 8) grants both benefits, including the earlier consumable access.
const predictivePurchase=(pc:CharacterSheet)=>ownsReviewedClassFeat({...pc,side:'pc'},{source:'feats:QSuwyX84U26OLzZI',name:'Predictive Purchase (Investigator)',className:'investigator',level:6},true)||
 ownsReviewedClassFeat({...pc,side:'pc'},{source:'feats:Yw0qVCDu94Y5TgxQ',name:'Predictive Purchase (Rogue)',className:'rogue',level:8},true);
export const ownsPrescientConsumable=(pc:CharacterSheet)=>ownsPrescientPlanner(pc)&&(predictivePurchase(pc)||ownsLowLevelSource(pc,PRESCIENT_CONSUMABLE,7,'General'));
const EXPEDITION=365*86400;
const KINDS=new Set(['equipment','backpack','book']);
const EXCLUDED=new Set(['alchemical','arcane','artifact','consumable','cursed','divine','grafted','intelligent','invested','magical','occult','poison','precious','primal','staff','tattoo','wand']);
const key=(sessionId:string)=>OUTLASTS_REST+PRESCIENT_PLANNER+':'+sessionId;
export const ownsPrescientPlanner=(pc:CharacterSheet)=>predictivePurchase(pc)||ownsLowLevelSource(pc,PRESCIENT_PLANNER,3,'General');
export const plannerReady=(pc:CharacterSheet,daily:DailyResources|undefined,sessionId:string,nowSeconds:number|undefined)=>
 ownsPrescientPlanner(pc)&&pc.currentHp>0&&absoluteActionReady(daily,key(sessionId),nowSeconds,EXPEDITION);
type Gear=Extract<MerchantOffer,{kind:'equipment'}>;
/** The ordinary planner and its consumable extension share the same purchase
 * and expedition use. Read consumables from the pinned equipment catalog
 * rather than the merchant's randomized/aliased stock. */
export function plannerGear(pc:CharacterSheet):Gear[]{
 const cap=Math.floor(pc.level/2);
 const ordinary=merchantCatalog().filter((o):o is Gear=>o.kind==='equipment'&&o.rarity==='common'&&o.level<=cap&&
  KINDS.has(o.equipment.type)&&!o.equipment.t.some(t=>EXCLUDED.has(t))&&!/^(?:etched|affixed|applied|bonded|tattooed)/.test(o.equipment.usage??''));
 const consumables:Gear[]=[];
 if(ownsPrescientConsumable(pc)){
  const seen=new Set<string>();
  for(const e of orcFirst(searchEquipment({type:'consumable',commonOnly:true,maxLevel:cap}))){
   if(seen.has(e.n)||!Number.isFinite(e.priceGp)||e.priceGp!<=0||!Number.isSafeInteger(e.pricePer)||e.pricePer<1||recordedCompendiumBulk(e.bulk)===undefined)continue;
   seen.add(e.n);
   consumables.push({id:e.id,name:e.n,level:e.l,priceGp:e.priceGp!/e.pricePer,pricePer:1,type:equipmentMerchantType(e),rarity:'common',description:e.d,tags:e.t,kind:'equipment',equipment:e});
  }
 }
 return [...ordinary,...consumables].sort((a,b)=>a.name.localeCompare(b.name));
}
export function producePlannedGear(pc:CharacterSheet,daily:DailyResources|undefined,purseGp:number,offerId:string,sessionId:string,nowSeconds:number|undefined):
 {ok:true;sheet:CharacterSheet;daily:DailyResources;purseGp:number;name:string}|{ok:false;reason:string}{
 const offer=plannerGear(pc).find(o=>o.id===offerId);
 if(nowSeconds===undefined||!offer||!plannerReady(pc,daily,sessionId,nowSeconds))return {ok:false,reason:'Prescient Planner is spent until the party can shop again.'};
 const purse=merchantCopper(purseGp),price=merchantCopper(offer.priceGp);
 if(purse===undefined||price===undefined||price>purse)return {ok:false,reason:'The party purse cannot pay for it.'};
 const added=addInventoryItem(pc,{name:offer.name,equipmentSourceId:offer.equipment.id,quantity:offer.pricePer,carryState:'stowed'});
 if(!added.ok)return added;
 if(inventoryEncumbrance(added.sheet)||offer.equipment.type==='consumable'&&characterBulkProjection(added.sheet).bulk.isEncumbered)return {ok:false,reason:'Carrying it would have made '+pc.name+' encumbered.'};
 return {ok:true,sheet:added.sheet,daily:spendAbsoluteAction(daily,key(sessionId),nowSeconds,EXPEDITION),purseGp:(purse-price)/100,name:offer.name};
}
