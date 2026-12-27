import type {CharacterSheet,DailyResources,SpellcasterProfile} from '../types/pf2e';
import {cantripLimit} from '../lib/spellcasting';
import {prepareStaff} from '../lib/dailyResources';
import {blendChoices,blendSlots,canTradeForCantrips,currentBlends,givableRanks,giveUpSlot,preparationsOpen,slotsInUse,staffSpellLimit,takeBackSlot,undoBlend} from '../lib/rules/spellcasting/dailySlotUses';

const add='px-2 py-1 min-h-[32px] rounded border border-[#D4A24C]/40 text-[11px] text-[#E5B85C] disabled:opacity-40';
const undo='px-2 py-1 min-h-[32px] rounded border border-white/15 text-[11px] text-[#F3F4F6] disabled:opacity-40';
interface Props {
 pc:CharacterSheet;caster:SpellcasterProfile;daily:DailyResources;
 onChange:(caster:SpellcasterProfile,daily:DailyResources)=>void;
}
/** Slots traded at daily preparations: Spell Blending, and spells put into the prepared staff. */
export function DailySlotUses({pc,caster,daily,onChange}:Props){
 const main=!caster.castingSource||caster.castingSource==='class',staff=main?daily.staff:undefined;
 const open=preparationsOpen(caster,daily.staff),blender=pc.className==='Wizard'&&pc.wizardThesis==='Spell Blending'&&main;
 const traded=slotsInUse(caster,'cantrips'),charged=staff?slotsInUse(caster,'staff'):[];
 if(!blender&&!staff)return null;
 const withoutExtra=(sc:SpellcasterProfile)=>({...sc,preparedCantrips:sc.preparedCantrips?.slice(0,cantripLimit(pc,sc))});
 const charge=(sc:SpellcasterProfile)=>onChange(sc,{...daily,staff:prepareStaff({spellcasters:[...pc.spellcasters.filter(s=>s.name!==sc.name),sc]},staff!.name,{...staff!,expendedRanks:slotsInUse(sc,'staff')})});
 return <div className="space-y-2 rounded-md border border-[#D4A24C]/25 p-2">
  {blender&&<div className="space-y-1" data-testid="spell-blending">
   <p className="text-[11px] font-semibold text-[#E5B85C]">Spell Blending</p>
   <p className="text-[10px] text-[#9CA3AF]">Trade two slots of one rank for a slot up to two ranks higher (one bonus slot of each rank), or one slot for two more cantrips.</p>
   <div className="flex flex-wrap gap-1">
    {currentBlends(caster).map(b=><button key={'u'+b.to} type="button" className={undo} disabled={!open} onClick={()=>onChange(undoBlend(caster,b),daily)}>Undo: two rank {b.from} for one rank {b.to}</button>)}
    {traded.map(r=><button key="cantrips" type="button" className={undo} disabled={!open} onClick={()=>onChange(withoutExtra(takeBackSlot(caster,r,'cantrips')),daily)}>Undo: rank {r} slot for two cantrips</button>)}
    {open&&blendChoices(pc,caster).map(b=><button key={b.from+'-'+b.to} type="button" className={add} onClick={()=>onChange(blendSlots(pc,caster,b),daily)}>Two rank {b.from} → one rank {b.to}</button>)}
    {open&&canTradeForCantrips(pc,caster)&&givableRanks(caster).map(r=><button key={'c'+r} type="button" className={add} onClick={()=>onChange(giveUpSlot(caster,r,'cantrips'),daily)}>Rank {r} slot → two cantrips</button>)}
   </div>
  </div>}
  {staff&&<div className="space-y-1" data-testid="staff-charging">
   <p className="text-[11px] font-semibold text-[#E5B85C]">{staff.name} · {staff.charges}/{staff.maxCharges} charges</p>
   <p className="text-[10px] text-[#9CA3AF]">Put {staffSpellLimit(pc)===1?'one spell':'up to '+staffSpellLimit(pc)+' spells'} into the staff for extra charges equal to the slot’s rank.</p>
   <div className="flex flex-wrap gap-1">
    {charged.map((r,i)=><button key={i} type="button" className={undo} disabled={!open} onClick={()=>charge(takeBackSlot(caster,r,'staff'))}>Undo: rank {r} slot (+{r})</button>)}
    {open&&charged.length<staffSpellLimit(pc)&&givableRanks(caster).map(r=><button key={'s'+r} type="button" className={add} onClick={()=>charge(giveUpSlot(caster,r,'staff'))}>Rank {r} slot → +{r} {r===1?'charge':'charges'}</button>)}
   </div>
  </div>}
  {!open&&<p className="text-[10px] text-[#9CA3AF]">Spells have been cast today. Change this at your next daily preparations.</p>}
 </div>;
}
