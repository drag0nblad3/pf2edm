import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {isRecord} from '../core/predicates';

/** Astral Tether (feats:sM3nmDi3PHWI64SH): a benefit the psychic would gain from an amp may go to
 * the tethered creature instead. The mark sits on that creature; the thread ends beyond 60 feet,
 * with the psychic Unconscious, or once another is spun. */
export const ASTRAL_TETHER='feats:sM3nmDi3PHWI64SH',ASTRAL_TETHER_FT=60;
const mine=(casterId:string)=>(k:ConditionInstance)=>k.name==='Astral Tether'&&k.sourceId===casterId;
export function tetherTo(state:readonly Combatant[],casterId:string,targetId:string):Combatant[]{
 const mark:ConditionInstance={name:'Astral Tether',sourceId:casterId,endsBeyondFt:ASTRAL_TETHER_FT,endsWithSourceAwareness:true};
 return state.map(c=>{const kept=c.conditions.filter(k=>!mine(casterId)(k));return c.id===targetId?{...c,conditions:[...kept,mark]}:kept.length===c.conditions.length?c:{...c,conditions:kept};});
}
export const tetheredCreature=(state:readonly Combatant[],casterId:string):Combatant|undefined=>state.find(c=>!c.defeated&&c.conditions.some(mine(casterId)));
/** Whether the amp itself gives its caster something, apart from what the spell does. */
export function benefitsCaster(steps:unknown):boolean{
 if(Array.isArray(steps))return steps.some(benefitsCaster);
 if(!isRecord(steps))return false;
 const input=isRecord(steps.input)?steps.input:undefined;
 return !!input&&(steps.primitive==='vitality.temporary-hp'&&input.recipient==='origin'||steps.primitive==='effect.magic-sense'&&Number(input.saveBonus)>0||benefitsCaster(input.branches))||
  !input&&Object.values(steps).some(v=>Array.isArray(v)&&benefitsCaster(v));
}
