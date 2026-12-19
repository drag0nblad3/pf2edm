import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import type {DieRoller} from '../resolution/checks';
import {resolveRolledEffectSave} from '../combat/statistics';
import {validEffectSaveOrigin,type EffectSaveOrigin} from '../effects/effectSaveOrigin';
import {settleCombatConditionList} from './combatConditionGrants';

export const SOOTHING_VIALS_SOURCE='feats:BAsKBwlbJAQ6sLhN';
/** Soothing Vials (PC2 alchemist 1). */
export function ownsSoothingVials(a:Pick<Combatant,'className'|'level'|'feats'>):boolean{
 return a.className?.trim().toLowerCase()==='alchemist'&&!!a.feats?.some(f=>f.name.trim().toLowerCase()==='soothing vials'&&f.category==='Class'&&f.level>=1&&f.level<=a.level&&
  (!f.publishedFeatSourceId||f.publishedFeatSourceId===SOOTHING_VIALS_SOURCE));
}
/** One mental effect on a creature: every condition it applied, keyed by the
 * effect's source, application and save. */
export interface MentalEffect {key:string;label:string;origin:EffectSaveOrigin;conditions:readonly ConditionInstance[]}
const effectKey=(c:ConditionInstance)=>JSON.stringify([c.sourceId??null,c.applicationId??null,c.effectSave!.dc,c.effectSave!.save]);
export function mentalEffects(target:Pick<Combatant,'conditions'>):MentalEffect[]{
 const groups=new Map<string,ConditionInstance[]>();
 for(const c of target.conditions)if(validEffectSaveOrigin(c.effectSave)&&c.effectSave.traits.includes('mental'))groups.set(effectKey(c),[...(groups.get(effectKey(c))??[]),c]);
 return [...groups].map(([key,conditions])=>({key,origin:conditions[0].effectSave!,conditions,
  label:conditions.map(c=>c.name+(c.value?' '+c.value:'')).join(', ')+' (DC '+conditions[0].effectSave!.dc+')'}));
}
const living=(t:Combatant)=>!t.voidHealing&&!t.traits?.some(x=>['undead','construct'].includes(x.trim().toLowerCase()));
/** After a creature regains HP from the alchemist's versatile vial, it may
 * attempt a new Will save (+1 item) to end one mental effect it chose. */
export function settleSoothingVials(state:readonly Combatant[],alchemistId:string,targetId:string,effectKeyChoice:string|undefined,restored:number,roll:DieRoller):{state:Combatant[];detail?:string;degree?:DegreeOfSuccess}{
 const alchemist=state.find(c=>c.id===alchemistId),target=state.find(c=>c.id===targetId);
 if(!effectKeyChoice||!alchemist||!target||target.defeated||!(restored>0)||!ownsSoothingVials(alchemist)||!living(target))return {state:[...state]};
 const effect=mentalEffects(target).find(e=>e.key===effectKeyChoice);
 if(!effect)return {state:[...state]};
 const natural=roll(20);
 const save=resolveRolledEffectSave(target,'will',natural,effect.origin.dc,effect.origin.traits,[{source:'Soothing Vials',type:'item',value:1}]);
 const ended=save.degree==='success'||save.degree==='criticalSuccess';
 const next=ended?state.map(c=>c.id!==targetId?c:settleCombatConditionList(c,c.conditions.filter(k=>!effect.conditions.includes(k)))):[...state];
 return {state:next,degree:save.degree,detail:'Soothing Vials: Will '+save.rollTotal+' vs DC '+effect.origin.dc+(ended?', ends '+effect.label.replace(/ \(DC \d+\)$/,''):', the effect remains')+'.'};
}
