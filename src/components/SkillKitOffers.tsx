import {skillKitFacts,skillKitPicked,type SkillKit,type SkillKitChoices} from '../lib/skillKits';
import {ALL_SKILLS} from '../lib/pf2eRules';

const skillLabel=(kit:SkillKit)=>ALL_SKILLS.find(s=>s.key===kit.skill)?.label??kit.skill;

/** The kits that go with newly trained skills, one tick each. */
export function SkillKitOffers({kits,choices,paid=false,onChange}:{kits:readonly SkillKit[];choices?:SkillKitChoices;/** Bought from a starting budget instead of supplied. */paid?:boolean;onChange:(choices:SkillKitChoices)=>void}){
 if(!kits.length)return null;
 return <fieldset className="space-y-1.5 border-t border-white/10 pt-3" data-testid="skill-kit-offers">
  <legend className="float-left w-full text-xs font-semibold text-[#E5B85C]">Kits for your skills <span className="font-normal text-[#9CA3AF]">{paid?'(paid from your 15 gp)':'(free)'}</span></legend>
  <div className="clear-both grid grid-cols-1 sm:grid-cols-2 gap-1.5">
   {kits.map(kit=>{
    const {priceGp,bulk}=skillKitFacts(kit),light=bulk===0.1;
    return <label key={kit.key} className="flex items-start gap-2.5 min-h-[44px] rounded border border-white/10 bg-[#11141B] px-2.5 py-2 text-xs">
     <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={skillKitPicked(kit,choices,paid)} onChange={e=>onChange({...choices,[kit.key]:e.target.checked})}/>
     <span className="min-w-0"><span className="font-semibold text-[#F3F4F6]">{kit.name}</span> <span className="text-[#9CA3AF]">{skillLabel(kit)}{paid&&priceGp!==undefined?' · '+priceGp+' gp':''} · {light?'light':bulk+' Bulk'}</span>
      <span className="block text-[#B4BAC6]">{kit.use}</span></span>
    </label>;
   })}
  </div>
 </fieldset>;
}
