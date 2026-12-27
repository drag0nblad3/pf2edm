import type {CharacterSheet,DailyResources} from '../../types/pf2e';
import {addInventoryItem} from '../inventoryState';
import {inventoryEncumbrance} from '../inventoryEncumbrance';
import {merchantCatalog,type MerchantOffer} from '../merchantStock';
import {ownsLowLevelSource} from '../rules/exploration/lowLevelSkillFeats';
import {OUTLASTS_REST,absoluteActionReady,spendAbsoluteAction} from '../rules/integration/timedActionCooldown';
import {merchantCopper} from './merchantAccounting';

/** Prescient Planner (general 3): a minute with the backpack turns up a piece of
 * ordinary gear bought earlier, paid for now. Once an expedition, since the next
 * shop is the lodge at its end. */
export const PRESCIENT_PLANNER='feats:bh2jHyyYrkLMsIdX';
const EXPEDITION=365*86400;
const KINDS=new Set(['equipment','backpack','book']);
const EXCLUDED=new Set(['alchemical','arcane','artifact','consumable','cursed','divine','grafted','intelligent','invested','magical','occult','poison','precious','primal','staff','tattoo','wand']);
const key=(sessionId:string)=>OUTLASTS_REST+PRESCIENT_PLANNER+':'+sessionId;
export const ownsPrescientPlanner=(pc:CharacterSheet)=>ownsLowLevelSource(pc,PRESCIENT_PLANNER,3,'General');
export const plannerReady=(pc:CharacterSheet,daily:DailyResources|undefined,sessionId:string,nowSeconds:number|undefined)=>
 ownsPrescientPlanner(pc)&&pc.currentHp>0&&absoluteActionReady(daily,key(sessionId),nowSeconds,EXPEDITION);
type Gear=Extract<MerchantOffer,{kind:'equipment'}>;
/** Common, ordinary adventuring gear of at most half the owner's level. */
export const plannerGear=(pc:CharacterSheet):Gear[]=>merchantCatalog().filter((o):o is Gear=>o.kind==='equipment'&&o.rarity==='common'&&o.level<=Math.floor(pc.level/2)&&
 KINDS.has(o.equipment.type)&&!o.equipment.t.some(t=>EXCLUDED.has(t))&&!/^(?:etched|affixed|applied|bonded|tattooed)/.test(o.equipment.usage??'')).sort((a,b)=>a.name.localeCompare(b.name));
export function producePlannedGear(pc:CharacterSheet,daily:DailyResources|undefined,purseGp:number,offerId:string,sessionId:string,nowSeconds:number|undefined):
 {ok:true;sheet:CharacterSheet;daily:DailyResources;purseGp:number;name:string}|{ok:false;reason:string}{
 const offer=plannerGear(pc).find(o=>o.id===offerId);
 if(nowSeconds===undefined||!offer||!plannerReady(pc,daily,sessionId,nowSeconds))return {ok:false,reason:'Prescient Planner is spent until the party can shop again.'};
 const purse=merchantCopper(purseGp),price=merchantCopper(offer.priceGp);
 if(purse===undefined||price===undefined||price>purse)return {ok:false,reason:'The party purse cannot pay for it.'};
 const added=addInventoryItem(pc,{name:offer.name,equipmentSourceId:offer.equipment.id,quantity:offer.pricePer,carryState:'stowed'});
 if(!added.ok)return added;
 if(inventoryEncumbrance(added.sheet))return {ok:false,reason:'Carrying it would have made '+pc.name+' encumbered.'};
 return {ok:true,sheet:added.sheet,daily:spendAbsoluteAction(daily,key(sessionId),nowSeconds,EXPEDITION),purseGp:(purse-price)/100,name:offer.name};
}
