import {useMemo,useState} from 'react';
import {SupportDot} from './SupportMark';
import {defaultMerchantFilters,filterMerchantStock,merchantStock,merchantLevelCap,type MerchantOffer,type MerchantFilters} from '../lib/merchantStock';
import {useInspect,buildConsumableInspect} from './InspectOverlay';
export function MerchantShop({campaignId,sessionNumber,partyLevel,gold,recipient,onBuy,onBargain,canBargain,personal=false}:{campaignId:string;sessionNumber:number;partyLevel:number;gold:number;recipient:string;personal?:boolean;onBuy:(offer:MerchantOffer,recipient:string)=>void;onBargain?:(offer:MerchantOffer)=>void;canBargain?:(offer:MerchantOffer)=>boolean}){
 const [filters,setFilters]=useState<MerchantFilters>(defaultMerchantFilters);
 const {inspect}=useInspect();
 const stock=useMemo(()=>merchantStock(campaignId,sessionNumber,partyLevel),[campaignId,sessionNumber,partyLevel]);
 const visible=useMemo(()=>filterMerchantStock(stock,filters,gold),[stock,filters,gold]);
 const types=[...new Set(stock.map(i=>i.type))].sort(),levels=[...new Set(stock.map(i=>i.level))].sort((a,b)=>a-b);
 const field='min-w-0 w-full min-h-[36px] rounded-md bg-[#11141B] border border-white/15 px-2 text-xs text-[#F3F4F6]';
 const set=<K extends keyof MerchantFilters,>(k:K,v:MerchantFilters[K])=>setFilters(f=>({...f,[k]:v}));
 return <div className="space-y-2">
 <p className="text-xs text-[#9CA3AF]">Session {sessionNumber} stock · Level 0–{merchantLevelCap(partyLevel)} · uncommon draws have 50% availability; rare and unique items excluded.</p>
 <input aria-label="Search merchant stock" placeholder="Search items, traits, effects…" className={field} value={filters.query} onChange={e=>set('query',e.target.value)}/>
 <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
 <select aria-label="Item type" className={field} value={filters.type} onChange={e=>set('type',e.target.value)}><option value="all">All types</option>{types.map(t=><option key={t}>{t}</option>)}</select>
 <select aria-label="Item level" className={field} value={filters.level} onChange={e=>set('level',e.target.value)}><option value="all">All levels</option>{levels.map(l=><option key={l} value={l}>Level {l}</option>)}</select>
 <select aria-label="Rarity" className={field} value={filters.rarity} onChange={e=>set('rarity',e.target.value)}><option value="all">All rarities</option><option value="common">Common</option><option value="uncommon">Uncommon</option></select>
 <select aria-label="Sort items" className={field} value={filters.sort} onChange={e=>set('sort',e.target.value as MerchantFilters['sort'])}><option value="level">Sort: Level</option><option value="price">Sort: Price</option><option value="name">Sort: Name</option></select>
 </div><div className="flex flex-wrap items-center gap-3 text-xs text-[#D1D5DB]">
 <label className="flex items-center gap-1"><input type="checkbox" checked={filters.affordable} onChange={e=>set('affordable',e.target.checked)}/> Affordable only</label>
 <label className="flex items-center gap-1"><input type="checkbox" checked={filters.automated} onChange={e=>set('automated',e.target.checked)}/> Combat-ready only</label>
 <button type="button" className="text-[#E5B85C] underline" onClick={()=>setFilters(defaultMerchantFilters)}>Reset</button><span className="ml-auto text-[#9CA3AF]">{visible.length} / {stock.length} items</span>
 </div>{!visible.length&&<p className="text-xs text-[#9CA3AF] py-3">No stock matches these filters.</p>}
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[480px] overflow-y-auto pr-1">
 {visible.map(item=><div key={item.id} className="rounded-lg bg-[#11141B] border border-white/10 p-2.5 flex flex-col justify-between gap-2 text-xs">
 <div className="space-y-1"><div className="flex items-start justify-between gap-2"><span className="font-semibold text-[#F3F4F6]"><SupportDot kind="item" name={item.name}/> {item.name}</span><span className="font-mono text-[#E5B85C] shrink-0">{item.priceGp} gp{item.pricePer>1?' / '+item.pricePer:''}</span></div>
 <div className="text-[11px] text-[#67D5E8] capitalize">Level {item.level} · {item.type} · {item.rarity}</div>
 <p className="text-[11px] text-[#B4BAC6] line-clamp-3">{item.description}</p>
 <p className="text-[10px] text-[#9CA3AF]">{item.kind==='supply'?'Combat-ready (existing effects)':personal?'Personal inventory · supported profiles or manual gear':'Vault purchase · manual equipment/effects'}</p></div>
 <div className="flex gap-2"><button type="button" className="px-2 py-2 text-[#E5B85C] border border-white/15 rounded" onClick={()=>inspect(item.kind==='supply'?buildConsumableInspect({id:item.id,quantity:1,usedThisSession:0,...item.supply.template}):{title:item.name,subtitle:'Compendium equipment',badge:item.priceGp+' gp',accent:'gold',traits:item.equipment.t,stats:[{label:'Level',value:String(item.level)},{label:'Rarity',value:item.rarity}],sections:[{heading:'Item rules',body:item.description},{heading:'Source',body:item.equipment.src},{heading:'Automation',body:'Vault purchase; equipping and effects require separate support.'}]})}>Details</button>
 <button type="button" disabled={!recipient||gold<item.priceGp} onClick={()=>onBuy(item,recipient)} className="flex-1 py-2 rounded bg-[#D4A24C]/20 text-[#E5B85C] hover:bg-[#D4A24C]/40 disabled:opacity-40">{gold<item.priceGp?'Need '+item.priceGp+' gp':item.kind==='supply'?'Buy supply':personal?'Buy to inventory':'Buy to vault'}</button>{onBargain&&<button type="button" disabled={!recipient||!canBargain?.(item)} onClick={()=>onBargain(item)} className="px-2 py-2 rounded border border-white/15 text-[#E5B85C] disabled:opacity-40">Bargain hunt</button>}</div></div>)}
 </div></div>;
}
