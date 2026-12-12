import type {CharacterBuilderDraft} from '../lib/characterBuilderDraft';
import {defaultDragonBreath,dragonBreathTypes,type DragonBreathChoice} from '../lib/rules/integration/eidolonBreathChoice';
export function DragonBreathChoiceFields({draft,setDraft}:{draft:CharacterBuilderDraft;setDraft:(fn:(prev:CharacterBuilderDraft)=>CharacterBuilderDraft)=>void}){
 if(draft.className!=='Summoner'||draft.subclassName!=='Dragon Eidolon')return null;
 const choice=draft.dragonBreathChoice??defaultDragonBreath;
 const style='w-full px-3 py-2 rounded bg-[#11141B] border border-white/15 text-sm';
 return <div className="grid grid-cols-2 gap-2 text-xs">
  <label>Dragon Breath shape<select className={style} value={choice.shape} onChange={e=>setDraft(prev=>({...prev,dragonBreathChoice:{...(prev.dragonBreathChoice??defaultDragonBreath),shape:e.target.value as DragonBreathChoice['shape']}}))}><option value="cone">30-foot cone</option><option value="line">60-foot line</option></select></label>
  <label>Dragon Breath damage<select className={style} value={choice.damageType} onChange={e=>setDraft(prev=>({...prev,dragonBreathChoice:{...(prev.dragonBreathChoice??defaultDragonBreath),damageType:e.target.value as DragonBreathChoice['damageType']}}))}>{dragonBreathTypes.map(t=><option key={t} value={t}>{t}</option>)}</select></label>
 </div>;
}
