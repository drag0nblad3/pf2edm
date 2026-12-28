import type {CharacterSheet,InventoryItemEntry} from '../types/pf2e';
import {recordCompletedTalismanAffix,talismanHosts,talismanAffixSeconds} from '../lib/rules/integration/talismanAffix';
import {isAffixed} from '../lib/rules/integration/talismanStock';

type Props={selected:CharacterSheet;item:InventoryItemEntry;items:InventoryItemEntry[];onUpdateCharacter:(sheet:CharacterSheet)=>void;setNotice:(message:string|null)=>void};
export function RosterTalismanAffix({selected,item,items,onUpdateCharacter,setNotice}:Props){
 const affixMinutes=talismanAffixSeconds(selected,'host')/60;
 const record=(hostId:string|undefined,question:string)=>{
  if(!window.confirm(question+' Time is tracked manually here.'))return;
  const result=recordCompletedTalismanAffix(selected,item.id,hostId,talismanAffixSeconds(selected,hostId));
  if(result.ok){onUpdateCharacter(result.sheet);setNotice(null);}else setNotice(result.reason);
 };
 const host=item.affixedToWeaponId?selected.weapons.find(w=>w.id===item.affixedToWeaponId)?.name??'unavailable weapon':items.find(i=>i.id===item.affixedToArmorId)?.name??'unavailable armor';
 return <div className="space-y-1 text-[11px] text-[#E5B85C]">
  {isAffixed(item)?<>
   <div>Affixed to {host}{item.linkedConsumableId?' (not activated)':''}</div>
   <button type="button" className="border border-white/15 rounded px-2 py-1" onClick={()=>record(undefined,'Record a completed 10-minute removal activity?')}>Record completed removal (10 min)</button>
  </>:<label>Record completed Affix ({affixMinutes} min, manual time) <select value="" className="bg-[#11141B] border border-white/15 rounded" onChange={e=>{if(e.target.value)record(e.target.value,'Record a completed '+affixMinutes+'-minute Affix activity?');}}>
   <option value="">Choose item</option>{talismanHosts(selected,item,items).map(h=><option key={h.id} value={h.id}>{h.name}</option>)}
  </select></label>}
 </div>;
}
