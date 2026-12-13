import type {CharacterSheet,InventoryItemEntry} from '../types/pf2e';
import {ownedAffixableWeapons,recordCompletedTalismanAffix} from '../lib/rules/integration/talismanAffix';

type Props={selected:CharacterSheet;item:InventoryItemEntry;items:InventoryItemEntry[];onUpdateCharacter:(sheet:CharacterSheet)=>void;setNotice:(message:string|null)=>void};
export function RosterTalismanAffix({selected,item,items,onUpdateCharacter,setNotice}:Props){
 return <div className="space-y-1 text-[11px] text-[#E5B85C]">
                    {item.affixedToWeaponId?<><div>Affixed to {selected.weapons.find(w=>w.id===item.affixedToWeaponId)?.name??'unavailable weapon'} (not activated)</div><button type="button" className="border border-white/15 rounded px-2 py-1" onClick={()=>{if(!window.confirm('Record a completed 10-minute removal activity? Time is tracked manually here.'))return;const result=recordCompletedTalismanAffix(selected,item.id,undefined,600);if(result.ok){onUpdateCharacter(result.sheet);setNotice(null);}else setNotice(result.reason);}}>Record completed removal (10 min)</button></>:<label>Record completed Affix (10 min, manual time) <select value="" className="bg-[#11141B] border border-white/15 rounded" onChange={e=>{const weaponId=e.target.value;if(!weaponId||!window.confirm('Record a completed 10-minute Affix activity? Time is tracked manually here.'))return;const result=recordCompletedTalismanAffix(selected,item.id,weaponId,600);if(result.ok){onUpdateCharacter(result.sheet);setNotice(null);}else setNotice(result.reason);}}><option value="">Choose weapon</option>{ownedAffixableWeapons(selected,items).filter(w=>!items.some(i=>i.affixedToWeaponId===w.id)).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
                  </div>}
                  {item.armorRunes&&<div className="text-[11px] text-[#B4BAC6]">Armor runes: potency +{item.armorRunes.potency} · resilient {item.armorRunes.resilient}</div>;
}
