import type {CharacterSheet,Combatant,DailyResources,DegreeOfSuccess} from '../../../types/pf2e';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {OUTLASTS_REST,absoluteActionReady} from './timedActionCooldown';

/** Mortal Healing (skill 2): a successful Treat Wounds is a critical success
 * for a patient no divine magic has healed in 24 hours. The time of that
 * healing is noted only while somebody at the table has the feat. */
export const MORTAL_HEALING='feats:mEk2POFNU1Q0TQg2';
const DAY=86400,KEY=OUTLASTS_REST+'divine-healing',MAGIC_KEY=OUTLASTS_REST+'magic-healing';
export const ownsMortalHealing=(owner:Parameters<typeof ownsLowLevelSource>[0])=>ownsLowLevelSource(owner,MORTAL_HEALING,2,'Skill');
export const noteDivineHealing=(daily:DailyResources|undefined,nowSeconds:number):DailyResources=>
 ({...daily,actionReadyAt:{...daily?.actionReadyAt,[KEY]:nowSeconds+DAY}});
/** Healing by any magic, which Paragon Battle Medicine asks about. */
export const noteMagicHealing=(daily:DailyResources|undefined,nowSeconds:number):DailyResources=>
 ({...daily,actionReadyAt:{...daily?.actionReadyAt,[MAGIC_KEY]:nowSeconds+DAY}});
/** No vitality or other healing magic has helped this creature in 24 hours. */
export const unhealedByMagic=(daily:DailyResources|undefined,nowSeconds:number|undefined)=>
 absoluteActionReady(daily,KEY,nowSeconds,DAY,true)&&absoluteActionReady(daily,MAGIC_KEY,nowSeconds,DAY,true);
export const mortalHealingDegree=(practitioner:CharacterSheet,patient:DailyResources|undefined,degree:DegreeOfSuccess,nowSeconds:number|undefined):DegreeOfSuccess=>
 degree==='success'&&ownsMortalHealing(practitioner)&&absoluteActionReady(patient,KEY,nowSeconds,DAY,true)?'criticalSuccess':degree;
const DIVINE_CLASSES=new Set(['animist','champion','cleric','oracle']);
/** The spell this creature has just cast is divine. Class focus spells carry no caster of their own. */
export function castDivine(actor:Combatant|undefined):boolean{
 const cast=actor?.mostRecentAction;
 if(!actor||cast?.kind!=='spell-cast')return false;
 const tradition=actor.spellcasters?.[cast.casterIndex??-1]?.tradition;
 return tradition?tradition==='divine':DIVINE_CLASSES.has(actor.className?.trim().toLowerCase()??'');
}
export function notedHealing(state:readonly Combatant[],targetId:string,nowSeconds:number|undefined,divine=true):Combatant[]{
 return nowSeconds===undefined||!state.some(c=>c.side==='pc'&&ownsMortalHealing(c))?[...state]:state.map(c=>c.id===targetId&&c.side==='pc'?{...c,daily:(divine?noteDivineHealing:noteMagicHealing)(c.daily,nowSeconds)}:c);
}
