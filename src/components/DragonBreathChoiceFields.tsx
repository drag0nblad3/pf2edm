import type {CharacterBuilderDraft} from '../lib/characterBuilderDraft';
import {SPELL_POOL_BY_TRADITION} from '../data/characterBuilder/spellPools';
import {defaultDragonBreath,dragonBreathTypesFor,dragonEidolonTraditions,dragonEidolonTradition,type DragonBreathChoice,type DragonEidolonTradition} from '../lib/rules/integration/eidolonBreathChoice';
export function DragonBreathChoiceFields({draft,setDraft}:{draft:CharacterBuilderDraft;setDraft:(fn:(prev:CharacterBuilderDraft)=>CharacterBuilderDraft)=>void}){
 if(draft.className!=='Summoner'||draft.subclassName!=='Dragon Eidolon')return null;
 const choice=draft.dragonBreathChoice??defaultDragonBreath,tradition=dragonEidolonTradition(choice);
 const style='w-full px-3 py-2 rounded bg-[#11141B] border border-white/15 text-sm';
 return <div className="grid grid-cols-2 gap-2 text-xs">
  <label className="col-span-2">Dragon eidolon tradition<select className={style} value={tradition} onChange={e=>{const next=e.target.value as DragonEidolonTradition;if(!dragonEidolonTraditions.includes(next))return;setDraft(prev=>{
   const old=prev.dragonBreathChoice??defaultDragonBreath,pool=SPELL_POOL_BY_TRADITION[next];
   return {...prev,dragonBreathChoice:{...old,tradition:next,damageType:dragonBreathTypesFor(next).includes(old.damageType)?old.damageType:'fire'},
    selectedCantrips:pool.cantrips.slice(0,5),selectedRank1Spells:pool.rank1.slice(0,Math.min(3,prev.level+1)),selectedRank2Spells:prev.level>=3?pool.rank2.slice(0,prev.level===3?1:2):[],selectedRank3Spells:prev.level>=5?pool.rank3.slice(0,2):[],selectedRank4Spells:[],selectedRank5Spells:[]};
  });}}>{dragonEidolonTraditions.map(t=><option key={t} value={t}>{t[0].toUpperCase()+t.slice(1)}</option>)}</select></label>
  <label>Dragon Breath shape<select className={style} value={choice.shape} onChange={e=>setDraft(prev=>({...prev,dragonBreathChoice:{...(prev.dragonBreathChoice??defaultDragonBreath),shape:e.target.value as DragonBreathChoice['shape']}}))}><option value="cone">30-foot cone</option><option value="line">60-foot line</option></select></label>
  <label>Dragon Breath damage<select className={style} value={choice.damageType} onChange={e=>setDraft(prev=>({...prev,dragonBreathChoice:{...(prev.dragonBreathChoice??defaultDragonBreath),damageType:e.target.value as DragonBreathChoice['damageType']}}))}>{dragonBreathTypesFor(tradition).map(t=><option key={t} value={t}>{t}</option>)}</select></label>
 </div>;
}
