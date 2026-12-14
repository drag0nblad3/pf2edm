import {ADVENTURERS_KIT_ID,isKitComponentRecord} from '../data/campaigns/adventurersKit';
import { ABSALOM_OUTFITTER_CATALOG, type OutfitterSupplyItem } from '../data/outfitterCatalog';
import { lookupEquipmentByName, searchEquipment, equipmentMerchantType, type EquipmentRecord } from './equipmentCompendium';
import type { CampaignState } from '../types/pf2e';
export type MerchantOffer = {id:string;name:string;level:number;priceGp:number;type:string;rarity:'common'|'uncommon';description:string;tags:string[];pricePer:number} &
 ({kind:'supply';supply:OutfitterSupplyItem}|{kind:'equipment';equipment:EquipmentRecord});
const aliases:Record<string,[number,string?]>={
 'shop-minor-healing-potion':[1,'Healing Potion (Minor)'],'shop-lesser-healing-potion':[3,'Healing Potion (Lesser)'],'shop-moderate-healing-potion':[6,'Healing Potion (Moderate)'],
 'shop-minor-elixir-life':[1,'Elixir of Life (Minor)'],'shop-bottled-lightning':[1,'Bottled Lightning (Lesser)'],'shop-alchemists-fire':[1,"Alchemist's Fire (Lesser)"],'shop-acid-flask':[1,'Acid Flask (Lesser)'],
 'shop-potency-crystal':[1,'Potency Crystal'],'shop-smokestick':[1,'Smokestick (Lesser)'],'shop-scroll-heal':[1],'shop-scroll-force-barrage':[1],'shop-scroll-bless':[1],
 'shop-smelling-salts':[1],'shop-oil-of-potency':[2,'Oil of Potency'],'shop-moderate-bottled-lightning':[3,'Bottled Lightning (Moderate)'],'shop-moderate-alchemists-fire':[3,"Alchemist's Fire (Moderate)"],
 'shop-scroll-heal-2':[3],'shop-mistform-elixir':[4,'Mistform Elixir (Lesser)']
};
const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const key=(s:string)=>norm(s).split(' ').sort().join(' ');
const allowed=new Set(['weapon','armor','shield','consumable','equipment','backpack','book','ammo']);

let cached:MerchantOffer[]|undefined;
export function merchantCatalog():readonly MerchantOffer[]{
 if(cached)return cached;
 const seen=new Set<string>(), result:MerchantOffer[]=[];
 for(const supply of ABSALOM_OUTFITTER_CATALOG){
  const [fallback,alias]=aliases[supply.catalogId]??[supply.minLevel??1];
  const source=alias?lookupEquipmentByName(alias):undefined;
  if(source&&source.ra!=='common'&&source.ra!=='uncommon')continue;
  seen.add(key(supply.name));if(alias)seen.add(key(alias));
  const priceGp=source?.pricePer===1&&source.priceGp!==undefined&&source.priceGp>0?source.priceGp:supply.priceGp;
  result.push({kind:'supply',id:supply.catalogId,name:supply.name,level:source?.l??fallback,priceGp,pricePer:1,type:supply.category,rarity:source?.ra==='uncommon'?'uncommon':'common',description:supply.description,tags:[supply.shortTag,supply.tacticalTip,...(source?.t??[])],supply:{...supply,priceGp,template:{...supply.template,priceGp}}});
 }
 const records=searchEquipment().filter(e=>!isKitComponentRecord(e)&&allowed.has(e.type)&&Number.isInteger(e.l)&&e.l>=0&&e.l<=20&&Number.isFinite(e.priceGp)&&e.priceGp!>0&&Number.isInteger(e.pricePer)&&e.pricePer>=1)
  .sort((a,b)=>Number(b.rm)-Number(a.rm)||a.id.localeCompare(b.id));
 for(const e of records){
  if(seen.has(key(e.n)))continue;seen.add(key(e.n));
  if(e.ra!=='common'&&e.ra!=='uncommon')continue;
  result.push({kind:'equipment',id:e.id,name:e.n,level:e.l,priceGp:e.priceGp!,pricePer:e.pricePer,type:equipmentMerchantType(e),rarity:e.ra,description:e.d,tags:[...e.t,e.src,e.category??'',e.usage??''],equipment:e});
 }
 return cached=result;
}
export const merchantLevelCap=(level:number)=>Math.min(20,Math.max(0,Math.floor(level)+1));
export function nextMerchantSession(c:Pick<CampaignState,'activeSessionId'|'sessions'|'completedSessions'>){
 return c.sessions.find(s=>s.id===c.activeSessionId)?.sessionNumber??Math.max(0,...c.completedSessions.map(s=>s.sessionNumber))+1;
}
function hash(s:string){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);return(h^(h>>>16))>>>0;}
/** Draw per category, then independently accept uncommon draws with probability 1/2. No replacement draw. */
const FORMULA_BOOKS=['equipment:qCEOZ6109Yo34tRx','equipment:w4Hd6nunVVqw3GWj'];
const BASIC_AMMUNITION=['Arrows','Bolts','Sling Bullets','Blowgun Darts'];
export function selectMerchantStock(pool:readonly MerchantOffer[],campaignId:string,sessionNumber:number,partyLevel:number,merchantId='grand-lodge-quartermaster'){
 const seed=JSON.stringify([campaignId,sessionNumber,merchantId]),cap=merchantLevelCap(partyLevel),groups=new Map<string,MerchantOffer[]>();
 for(const i of pool){if(i.level>cap||(i.rarity!=='common'&&i.rarity!=='uncommon'))continue;const g=groups.get(i.type)??[];g.push(i);groups.set(i.type,g);}
 const selected:MerchantOffer[]=[];
 for(const g of groups.values()){
  const count=Math.min(6,Math.max(1,Math.ceil(g.length*.6)));
  const ordered=[...g].sort((a,b)=>hash(seed+'|draw|'+a.id)-hash(seed+'|draw|'+b.id)||a.id.localeCompare(b.id));
  const max=Math.max(...g.map(i=>i.level));const top=ordered.find(i=>i.level===max)!;
  const drawn=[top,...ordered.filter(i=>i.id!==top.id).slice(0,count-1)];
  selected.push(...drawn.filter(i=>i.rarity==='common'||hash(seed+'|rarity|'+i.id)<0x80000000));
 }
 const staple=pool.find(i=>i.id==='shop-minor-healing-potion'&&i.rarity==='common'&&i.level<=cap);
 if(staple&&!selected.some(i=>i.id===staple.id))selected.push(staple);
 const kit=pool.find(i=>i.id===ADVENTURERS_KIT_ID&&i.kind==='equipment'&&i.rarity==='common'&&i.level<=cap);
 if(kit&&!selected.some(i=>i.id===kit.id))selected.push(kit);
 // Basic ammunition is always on the shelf so a ranged character can restock mid-expedition.
 for(const name of BASIC_AMMUNITION){const ammo=pool.find(i=>i.kind==='equipment'&&i.name===name&&i.equipment.type==='ammo'&&i.rarity==='common'&&i.level<=cap);if(ammo&&!selected.some(i=>i.id===ammo.id))selected.push(ammo);}
 // Formula books are always on the shelf so any character can record formulas.
 for(const id of FORMULA_BOOKS){const book=pool.find(i=>i.kind==='equipment'&&i.equipment.id===id);if(book&&!selected.some(i=>i.id===book.id))selected.push(book);}
 return selected.sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}
export const merchantStock=(campaignId:string,sessionNumber:number,partyLevel:number)=>selectMerchantStock(merchantCatalog(),campaignId,sessionNumber,partyLevel);
export type MerchantFilters={query:string;type:string;level:string;rarity:string;affordable:boolean;automated:boolean;sort:'level'|'price'|'name'};
export const defaultMerchantFilters:MerchantFilters={query:'',type:'all',level:'all',rarity:'all',affordable:false,automated:false,sort:'level'};
export function filterMerchantStock(stock:readonly MerchantOffer[],f:MerchantFilters,gold:number){
 const words=norm(f.query).split(' ').filter(Boolean);
 return stock.filter(i=>(f.type==='all'||i.type===f.type)&&(f.level==='all'||i.level===Number(f.level))&&(f.rarity==='all'||i.rarity===f.rarity)&&(!f.affordable||i.priceGp<=gold)&&(!f.automated||i.kind==='supply')&&words.every(w=>norm([i.name,i.type,i.description,...i.tags].join(' ')).includes(w)))
 .sort((a,b)=>(f.sort==='price'?a.priceGp-b.priceGp:f.sort==='name'?a.name.localeCompare(b.name):a.level-b.level)||a.name.localeCompare(b.name));
}
export function merchantEquipmentLoot(offer:Extract<MerchantOffer,{kind:'equipment'}>,id:string,recipient:string){
 return {id,name:offer.name+(offer.pricePer>1?' (lot of '+offer.pricePer+')':''),gpValue:offer.priceGp,description:offer.description,assignedToPcId:recipient,equipmentSourceId:offer.equipment.id,quantity:offer.pricePer};
}
