import {FilterPicker} from './FilterPicker';
import {FORMULA_FILTERS,formulaPick} from '../lib/builderPickerOptions';
import type { FreeArchetypeRule } from '../lib/rules/core/campaignArchetypePolicy';
import {inventionChoices} from '../lib/campaigns/inventFormula';
import {supportMark} from '../lib/optionSupport';
import {innovationReconfigureChoices} from '../lib/campaigns/inventorReconfigure';
import {ownedPrototype} from '../lib/rules/integration/constructCompanion';
import {getLevelDC} from '../lib/pf2eRules';
import {useMemo,useState} from 'react';
import type {CampaignState,CharacterSheet} from '../types/pf2e';
import {acupunctureImmune,ownsAcupuncturist} from '../lib/campaigns/acupuncture';
import {canParticipate} from '../lib/campaigns/challengeChecks';
import {DOWNTIME_PROJECTS,getDowntimeBudget,type DowntimeProject} from '../lib/campaignDowntime';
import {craftingChoices,craftSetupDays,craftBatchLimit,communalCraftingHelpers} from '../lib/campaigns/crafting';
import {spellLearningChoices,shorthandDiscountTask,shorthandDiscountAffordable} from '../lib/campaigns/learnSpell';
import {skillRetrainingChoices,RETRAIN_SKILL_FEAT_DAYS} from '../lib/campaigns/skillRetraining';
import {formatGpAmount} from '../lib/campaigns/earnIncome';
interface Props{campaign?:CampaignState;pc?:CharacterSheet;days:number;treasuryGp:number;freeArchetype: FreeArchetypeRule;onRecord:(pcId:string,kind:DowntimeProject,days:number,description:string)=>boolean}
export function DowntimeProjectPanel({campaign,pc,days,treasuryGp,freeArchetype,onRecord}:Props){
 const [kind,setKind]=useState<DowntimeProject>('Research'),[choice,setChoice]=useState(''),[oldId,setOldId]=useState(''),[notice,setNotice]=useState(''),[quantity,setQuantity]=useState(1),[discount,setDiscount]=useState(false),[helperIds,setHelperIds]=useState<string[]>([]);
 const inventions=useMemo(()=>pc?inventionChoices(pc):[],[pc]);
 const crafts=useMemo(()=>pc&&kind==='Crafting'?craftingChoices(pc):[],[pc,kind]);
 const craftPicks=useMemo(()=>crafts.map(e=>formulaPick(e,e.n+(e.pricePer>1?' (lot of '+e.pricePer+')':'')+' · '+formatGpAmount(e.priceGp!))),[crafts]);
 const spells=useMemo(()=>pc&&kind==='Learn a Spell'?spellLearningChoices(pc,campaign):[],[pc,kind,campaign]);
 const retraining=useMemo(()=>pc&&kind==='Retraining'?skillRetrainingChoices(pc,freeArchetype):[],[pc,kind,freeArchetype]);
 const reconfigure=useMemo(()=>pc?innovationReconfigureChoices(pc):[],[pc]);
 const destroyed=pc?(pc.companions??[]).filter(c=>ownedPrototype(pc,c)&&c.constructDestroyed&&c.currentHp===0):[];
 const today=campaign&&pc?getDowntimeBudget(campaign,pc):undefined;
 const patients=campaign&&pc&&today&&ownsAcupuncturist(pc)?campaign.roster.filter(a=>a.id!==pc.id&&canParticipate(a)&&!acupunctureImmune(a,today.sessionNumber,Math.max(today.used+1,getDowntimeBudget(campaign,a).used))):[];
 const craft=crafts.find(e=>e.id===choice),spell=spells.find(s=>s.sourceId===choice),old=retraining.find(r=>r.oldId===oldId);
 const shorthand=pc?shorthandDiscountTask(pc):undefined;
 const useDiscount=discount&&!!shorthand;
 const invention=inventions.find(o=>o.sourceId===choice);
 const helpers=campaign&&pc&&craft?communalCraftingHelpers(campaign,pc,days):[];
 const blocked=!pc||days<1||(kind==='Crafting'?(!craft||helperIds.some(id=>!helpers.some(h=>h.id===id))||days<craftSetupDays(pc,craft)||quantity>craftBatchLimit(craft,pc)||treasuryGp<(craft?.priceGp??Infinity)*quantity):
 kind==='Recovery'&&!!campaign?.downtimeWindow?true:
 kind==='Reconfigure Innovation'?!reconfigure.some(m=>m.sourceId===choice):
 kind==='Acupuncture'?!patients.some(a=>a.id===choice):
 kind==='Reconstruct Construct'?!destroyed.some(c=>c.id===choice):
 kind==='Invent Formula'?(!invention||days<2||treasuryGp<invention.priceCopper/100):
 kind==='Learn a Spell'?(!spell||(useDiscount?!shorthandDiscountAffordable(pc,spell.priceCopper,days,Math.round(treasuryGp*100)):treasuryGp<spell.priceCopper/100)):
 kind==='Retraining'?(days<RETRAIN_SKILL_FEAT_DAYS||!old?.replacements.some(s=>s.sourceId===choice)):kind!=='Recovery'&&!choice.trim());
 const inputClass='w-full bg-[#1A1F2B] border border-white/15 rounded px-2 py-2 text-xs text-[#F3F4F6]';
 return <div className="rounded-lg bg-[#11141B] border border-white/10 p-3 space-y-2">
  <h4 className="text-sm font-semibold text-[#F3F4F6]">Allocate days to a personal project</h4>
  <p className="text-xs text-[#9CA3AF]">Craft equipment, learn common spells, retrain supported skill feats, or recover. Research, faction service and personal goals remain GM-adjudicated reservations.</p>
  <select value={kind} onChange={e=>{setKind(e.target.value as DowntimeProject);setDiscount(false);setQuantity(1);setHelperIds([]);setChoice('');setOldId('');setNotice('');}} className={inputClass}>{DOWNTIME_PROJECTS.filter(k=>k!=='Bargain Hunt'&&(k!=='Recovery'||!campaign?.downtimeWindow)&&(k!=='Reconstruct Construct'||destroyed.length>0)&&(k!=='Invent Formula'||inventions.length>0)&&(k!=='Reconfigure Innovation'||reconfigure.length>0)&&(k!=='Acupuncture'||patients.length>0)).map(k=><option key={k}>{k}</option>)}</select>
  {kind==='Acupuncture'?<><select value={choice} onChange={e=>setChoice(e.target.value)} className={inputClass}><option value="">Choose an ally to study</option>{patients.map(a=><option key={a.id} value={a.id}>{a.name} · DC {getLevelDC(a.level)}</option>)}</select><p className="text-xs text-[#9CA3AF]">One day; Medicine. Success: +1 (critical: +2) to the ally’s next Craft, Earn Income or Invent Formula check this week. Critical failure: −1 for the week.</p></>:
   kind==='Reconfigure Innovation'?<><select value={choice} onChange={e=>setChoice(e.target.value)} className={inputClass}><option value="">Choose new initial innovation modification</option>{reconfigure.map(m=><option key={m.sourceId} value={m.sourceId}>{supportMark('feature',m.name)}{m.oldName} → {m.name}</option>)}</select><p className="text-xs text-[#9CA3AF]">One day; Crafting DC {getLevelDC(pc?.level??1)+2}. Failure spends the day without replacing the modification.</p></>:kind==='Reconstruct Construct'?<><select value={choice} onChange={e=>setChoice(e.target.value)} className={inputClass}><option value="">Choose destroyed construct</option>{destroyed.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><p className="text-xs text-[#9CA3AF]">One day; Crafting DC {getLevelDC(pc?.level??1)+2}. A successful check rebuilds the construct at full HP.</p></>:kind==='Crafting'?<><FilterPicker label="Item to craft" placeholder="Choose what to make" value={choice} filters={FORMULA_FILTERS} options={craftPicks} onChange={id=>{setChoice(id);setQuantity(1);setHelperIds([]);}}/>{craft&&craftBatchLimit(craft,pc)>1&&<label className="block text-xs">Quantity<select className={inputClass} value={quantity} onChange={e=>setQuantity(Number(e.target.value))}>{Array.from({length:craftBatchLimit(craft,pc)},(_,i)=>i+1).map(n=><option key={n} value={n}>{n} · {formatGpAmount(craft.priceGp!*n)}</option>)}</select></label>}{(helpers.length>0||helperIds.length>0)&&<fieldset className="space-y-1 text-xs"><legend>Communal Crafting helpers</legend>{helpers.map(h=><label key={h.id} className="block"><input type="checkbox" checked={helperIds.includes(h.id)} onChange={e=>setHelperIds(ids=>e.target.checked?[...ids,h.id]:ids.filter(id=>id!==h.id))}/> {h.name} (Crafting)</label>)}{helperIds.some(id=>!helpers.some(h=>h.id===id))&&<button type="button" onClick={()=>setHelperIds([])}>Clear unavailable helpers</button>}<p>Helpers spend the entire project duration and can reduce material costs.</p></fieldset>}<p className="text-xs text-[#9CA3AF]">{pc&&craft?craftSetupDays(pc,craft):2} setup day(s) using the lodge workshop; a known formula (or Improvise Tool for its tool list) cuts setup to 1 day. Carried sterling artisan’s tools grant their item bonus to the Crafting check when the base is known. Extra selected days can reduce material costs to half price. Full price must be available before rolling. Finished gear goes to the assigned vault.</p></>:
   kind==='Invent Formula'?<><select value={choice} onChange={e=>setChoice(e.target.value)} className={inputClass}><option value="">Choose an unknown common formula</option>{inventions.map(o=><option key={o.sourceId} value={o.sourceId}>{supportMark('item',o.name)}{o.name} · {formatGpAmount(o.priceCopper/100)} · DC {getLevelDC(o.level)}</option>)}</select><p className="text-xs text-[#9CA3AF]">Inventor: two setup days, then extra days reduce the research cost to half price. Full formula price must be available before rolling. Success records the formula, not the item.</p></>:
   kind==='Learn a Spell'?<><select value={choice} onChange={e=>setChoice(e.target.value)} className={inputClass}><option value="">Choose an available common spell</option>{spells.map(s=><option key={s.sourceId} value={s.sourceId}>{supportMark('spell',s.name)}{s.name} · {s.rank===0?'cantrip':'rank '+s.rank} · {formatGpAmount(s.priceCopper/100)} · DC {s.dc}</option>)}</select>{shorthand&&<label className="block text-xs"><input type="checkbox" checked={useDiscount} onChange={e=>setDiscount(e.target.checked)}/> Magical Shorthand: spend up to {days} days to discount the learning cost ({shorthand.skill}, task level {shorthand.taskLevel}, DC {shorthand.dc}). If funds are insufficient after the roll, days are spent but no spell is learned. No excess gold is earned.</label>}<p className="text-xs text-[#9CA3AF]">Wizard, Magus and Witch main-class prepared spellbooks or familiar lists only. One downtime day; failure locks another attempt until gaining a level (or seven game days with Magical Shorthand and expert tradition proficiency).</p></>:
   kind==='Retraining'?<><select value={oldId} onChange={e=>{setOldId(e.target.value);setChoice('');}} className={inputClass}><option value="">Choose a skill feat to replace</option>{retraining.map(r=><option key={r.oldId} value={r.oldId}>{r.oldName}</option>)}</select>
    <select value={choice} onChange={e=>setChoice(e.target.value)} className={inputClass} disabled={!old}><option value="">Choose an eligible replacement</option>{old?.replacements.map(r=><option key={r.sourceId} value={r.sourceId}>{supportMark('feat',r.name)}{r.name}</option>)}</select>
    <p className="text-xs text-[#9CA3AF]">One week. Ordinary native skill feats without dependent acquisitions. Earlier slots require complete recorded proficiency history. The original slot is retained.</p></>:
   kind!=='Recovery'&&<input value={choice} onChange={e=>setChoice(e.target.value)} maxLength={240} placeholder="Describe this character’s project" className={inputClass}/>}
  <button type="button" disabled={blocked} onClick={()=>{if(pc&&onRecord(pc.id,kind,days,kind==='Retraining'?JSON.stringify([oldId,choice]):kind==='Crafting'?JSON.stringify([choice,quantity,helperIds]):kind==='Learn a Spell'&&useDiscount?JSON.stringify([choice,'shorthand']):choice)){
   setChoice('');setQuantity(1);setHelperIds([]);setOldId('');setNotice('Project recorded; check the downtime ledger for the result.');
  }else setNotice('Project could not be recorded.');}} className="px-3 py-2 rounded bg-[#D4A24C] disabled:opacity-40 text-[#11141B] text-xs font-semibold">{kind==='Acupuncture'?'Study (1 day)':kind==='Reconfigure Innovation'?'Reconfigure (1 day)':kind==='Reconstruct Construct'?'Reconstruct (1 day)':kind==='Crafting'?'Craft (up to '+days+' days)':kind==='Invent Formula'?'Invent formula (up to '+days+' days)':kind==='Learn a Spell'?(useDiscount?'Learn with discount (up to '+days+' days)':'Learn a Spell (1 day)'):kind==='Retraining'?'Retrain (7 days)':'Reserve '+days+' day(s)'}</button>
  {notice&&<p className="text-xs text-[#9CA3AF]">{notice}</p>}
 </div>;
}
