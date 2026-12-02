import React,{useMemo,useState} from 'react';
import type { CampaignVaultItem,CharacterSheet,ProficiencyRank } from '../types/pf2e';
import { ensureInventory, inventoryBulk, inventoryRecord, isOrdinaryBackpack, containerLoad, type InventoryAction } from '../lib/inventory';
import { searchEquipment,equipmentPrice } from '../lib/equipmentCompendium';
import { weaponAmmunition } from '../lib/ammunition';
import { weaponHands,twoHandOption,gripWithWeapon,gripWithShield,handsUsed } from '../lib/equipmentHands';
const btn='px-2 py-1.5 rounded border border-white/15 text-xs disabled:opacity-40';
export function CharacterInventoryPanel({character,roster,vault,treasury,onAction}:{character:CharacterSheet;roster:CharacterSheet[];vault:CampaignVaultItem[];treasury:number;onAction:(a:InventoryAction)=>string}){
 const pc=ensureInventory(character),bulk=inventoryBulk(pc);
 const [query,setQuery]=useState(''),[notice,setNotice]=useState(''),[lots,setLots]=useState('1'),[target,setTarget]=useState(''),[rank,setRank]=useState<ProficiencyRank>(0);
 const results=useMemo(()=>query.trim().length>=2?searchEquipment({query,commonOnly:true}).filter(e=>e.priceGp!==undefined).slice(0,25):[],[query]);
 const act=(a:InventoryAction)=>setNotice(onAction(a));
 return <section className="space-y-3 text-xs">
 <div className="rounded-lg bg-[#11141B] p-3 space-y-1">
 <div className="font-semibold text-sm text-[#E5B85C]">Owned inventory</div>
 <div>Estimated carried Bulk: <strong>{bulk.bulk} Bulk + {bulk.light} L</strong> · Encumbrance above {bulk.encumberedAbove} · Maximum {bulk.maximum}</div>
 <p className="text-[#9CA3AF]">Ordinary worn backpacks ignore up to 2 Bulk of contents. Special stacking, extradimensional containers and unresolved gear require review.</p>
 {bulk.unresolved.length>0&&<details><summary>Unresolved Bulk ({bulk.unresolved.length})</summary>{bulk.unresolved.join(', ')}</details>}
 </div>
 {notice&&<p role="status" className="text-[#E5B85C]">{notice}</p>}
 <label>Actual proficiency for item being equipped <select className="bg-[#11141B] p-2" value={rank} onChange={e=>setRank(Number(e.target.value) as ProficiencyRank)}>{[[0,'Untrained'],[2,'Trained'],[4,'Expert'],[6,'Master'],[8,'Legendary']].map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
 <p className="text-[#9CA3AF]">Confirm the actual weapon group or armor proficiency. No automatic rune or proficiency grant.</p>
 <div className="space-y-2">
 {pc.inventory?.map(item=><div className="rounded border border-white/10 p-2 space-y-1" key={item.id}>
 <div className="font-semibold">{item.name} ×{item.quantity} · {item.location}{item.containerId?' · Packed':''}</div>
 {isOrdinaryBackpack(item)&&<div>Contents: {(containerLoad(pc.inventory??[],item.id)??0)/10}/4 Bulk · {item.wornContainer?'Worn':'Not worn'}</div>}
 <div className="text-[#9CA3AF]">{inventoryRecord(item)?.type??'Unresolved item'}{item.review?' · Legacy gear needs review before moving':''}</div>
 {item.review&&inventoryRecord(item)?.type==='armor'&&!pc.equippedArmor&&<button className={btn} onClick={()=>act({type:'adoptArmor',pcId:pc.id,itemId:item.id,rank})}>Link as currently worn armor</button>}
 {!item.review&&<div className="flex flex-wrap gap-1">
 {isOrdinaryBackpack(item)&&item.location==='carried'&&<button className={btn} onClick={()=>act({type:'wearContainer',pcId:pc.id,itemId:item.id,worn:!item.wornContainer})}>{item.wornContainer?'Remove backpack':'Wear backpack'}</button>}
 {!isOrdinaryBackpack(item)&&item.location==='carried'&&<select className="bg-[#11141B] border border-white/15 rounded p-1" value={item.containerId??''} onChange={e=>act({type:'packContainer',pcId:pc.id,itemId:item.id,containerId:e.target.value||null})}><option value="">Unpacked</option>{pc.inventory?.filter(i=>isOrdinaryBackpack(i)&&i.location==='carried').map(i=><option key={i.id} value={i.id}>Pack in {i.name}</option>)}</select>}
 {item.quantity>1&&<button className={btn} onClick={()=>act({type:'split',pcId:pc.id,itemId:item.id,quantity:1,newId:'item:'+crypto.randomUUID()})}>Split one</button>}
 {item.location==='carried'&&item.quantity===1&&inventoryRecord(item)?.type==='weapon'&&<button className={btn} onClick={()=>act({type:'equipWeapon',pcId:pc.id,itemId:item.id,rank})}>Equip weapon</button>}
 {item.location==='carried'&&item.quantity===1&&inventoryRecord(item)?.type==='shield'&&<button className={btn} onClick={()=>act({type:'equipShield',pcId:pc.id,itemId:item.id})}>Equip shield</button>}
 {item.location==='carried'&&item.quantity===1&&inventoryRecord(item)?.type==='armor'&&<button className={btn} onClick={()=>act({type:'equipArmor',pcId:pc.id,itemId:item.id,rank})}>Equip armor</button>}
 <button className={btn} onClick={()=>act({type:'move',pcId:pc.id,itemId:item.id,location:item.location==='carried'?'stored':'carried'})}>{item.location==='carried'?'Store at Lodge':'Carry'}</button>
 <button className={btn} onClick={()=>act({type:'deposit',pcId:pc.id,itemId:item.id})}>Deposit in vault</button>
 <select className="bg-[#11141B] border border-white/15 rounded p-1" value={target} onChange={e=>setTarget(e.target.value)}><option value="">Transfer to...</option>{roster.filter(p=>p.id!==pc.id).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
 <button className={btn} disabled={!target||target===pc.id} onClick={()=>act({type:'transfer',pcId:pc.id,itemId:item.id,toPcId:target})}>Transfer</button>
 </div>}
 </div>)}
 </div>
 <details className="rounded border border-white/10 p-2" open><summary>Combat loadout</summary>{pc.weapons.map(w=><div key={w.id} className="flex justify-between gap-2"><span>{w.name} · {w.attackBonus>=0?'+':''}{w.attackBonus} · {w.damageDice}d{w.damageDie}+{w.damageBonus}</span>{!w.ownedItem&&w.isRanged&&weaponAmmunition(w.name)&&<button className={btn} onClick={()=>act({type:'trackAmmunition',pcId:pc.id,weaponId:w.id,enabled:!w.ammunition})}>{w.ammunition?'Ammo tracked':'Track ammo'}</button>}{w.ownedItem&&<><button className={btn} onClick={()=>act({type:'weaponRank',pcId:pc.id,weaponId:w.id,rank})}>Set rank</button><button className={btn} onClick={()=>act({type:'stowWeapon',pcId:pc.id,weaponId:w.id})}>Stow</button></>}</div>)}<div>Shield: {pc.shield?.name??'None'} {pc.shield?.ownedItem&&<button className={btn} onClick={()=>act({type:'stowShield',pcId:pc.id})}>Stow</button>}</div><div>Armor: {pc.equippedArmor?.item.name??'Legacy / unlinked'}</div><p className="text-[#9CA3AF]">Mundane equipment only; special weapons, armor traits, and hands require review. Legacy stats are preserved until linked.</p></details>
 <details className="rounded border border-white/10 p-2" open><summary>Starting hand occupancy</summary>
 {pc.startingGrip?<><p>{handsUsed(pc.startingGrip)}/2 hands occupied.</p>{pc.weapons.filter(w=>weaponHands(w)).map(w=><div key={w.id} className="flex flex-wrap gap-1 items-center"><span>{w.name}</span>{([0,1,2] as const).filter(n=>n===0||n===weaponHands(w)||(n===2&&twoHandOption(w))).map(n=>{const next=gripWithWeapon(pc,pc.startingGrip!,w.id,n);return <button key={n} className={btn} disabled={!next} onClick={()=>next&&act({type:'startingGrip',pcId:pc.id,grip:next})}>{n===0?'Stowed':n+' hand'+(n===2?'s':'')}{(pc.startingGrip!.weapons[w.id]??0)===n?' ✓':''}</button>})}</div>)}{pc.shield&&<button className={btn} disabled={!gripWithShield(pc,pc.startingGrip,!pc.startingGrip.shield)} onClick={()=>{const next=gripWithShield(pc,pc.startingGrip!,!pc.startingGrip!.shield);if(next)act({type:'startingGrip',pcId:pc.id,grip:next})}}>{pc.startingGrip.shield?'Stow shield':'Hold shield'}</button>}<button className={btn} onClick={()=>act({type:'startingGrip',pcId:pc.id,grip:null})}>Disable hand tracking</button></>:<button className={btn} onClick={()=>act({type:'startingGrip',pcId:pc.id,grip:{weapons:{},shield:false}})}>Enable hand tracking</button>}
 <p className="text-[#9CA3AF]">Choose held items before combat. Unknown grips and special weapons remain manual.</p></details>
 <details className="rounded border border-white/10 p-2"><summary>Consumable stacks ({pc.consumables?.length??0})</summary>{pc.consumables?.map(c=><div key={c.id}>{c.name} ×{c.quantity}{c.manualOnly?' · Manual activation':''}</div>)}</details>
 <details className="rounded border border-white/10 p-2 space-y-2"><summary>Claim party vault gear</summary>{vault.filter(v=>!v.sold).map(v=><div className="flex justify-between gap-2" key={v.id}><span>{v.name}</span><button className={btn} onClick={()=>act({type:'claim',pcId:pc.id,vaultId:v.id})}>Claim</button></div>)}</details>
 <details className="rounded border border-white/10 p-2 space-y-2"><summary>Requisition published gear · {treasury.toFixed(2)} gp</summary>
 <input type="search" value={query} onChange={e=>setQuery(e.target.value)} className="w-full bg-[#11141B] rounded p-2" placeholder="Search common items"/>
 <label>Purchase lots <input className="w-20 bg-[#11141B] p-1" type="number" min="1" max="999" value={lots} onChange={e=>setLots(e.target.value)}/></label>
 {results.map(r=><div key={r.id} className="flex items-center justify-between gap-2"><span>{r.n} · {equipmentPrice(r)} · Lv {r.l}</span><button className={btn} disabled={!Number.isSafeInteger(Number(lots))||Number(lots)<1||Number(lots)>999||(r.priceGp??Infinity)*Number(lots)>treasury} onClick={()=>act({type:'buy',pcId:pc.id,compendiumId:r.id,lots:Number(lots),id:'item:'+crypto.randomUUID()})}>Buy</button></div>)}
 <p className="text-[#9CA3AF]">Common items only. GM decides settlement availability. Purchased weapons and armor are carried, not automatically equipped.</p>
 </details>
 </section>;
}
