import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition} from '../core/contracts';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {sorcererBloodline} from '../spellcasting/sorcererAcquisition';
import {cannotAct} from '../combat/conditionState';

/** Tap into Blood (Player Core 2 sorcerer L1, feats concentrate): requires a
 * live blood magic effect on you. Occult: Step up to 10 feet. Divine: Step
 * (the Religion Reposition alternative is not native yet). Primal: Demoralize
 * with Nature (a social-check choice, see nativeSocialChecks). Arcane: Recall
 * Knowledge with Arcana for any subject, crit fail -> fail (see recallKnowledge). */
export const TAP_INTO_BLOOD='feat:tap-into-blood';
export const tapIntoBloodSource={id:TAP_INTO_BLOOD,kind:'feat',name:'Tap into Blood'} as const;
export const tapIntoBloodDefinition:ActionDefinition={id:TAP_INTO_BLOOD,source:tapIntoBloodSource,automation:'automated',
 traits:{action:[{id:'concentrate'},{id:'sorcerer'},{id:'move'}]},costs:[{id:TAP_INTO_BLOOD+':action',resource:'actions',amount:1}],
 target:{min:0,max:0,kind:'self'},effects:[{id:TAP_INTO_BLOOD+':movement',type:'ground.move',data:{}}]};
export function benefitingFromBloodMagic(actor:Pick<Combatant,'compiledEffects'>):boolean{
 return !!actor.compiledEffects?.groups.some(g=>g.sourceId.startsWith('sorcerer:blood-magic:'));
}
/** The bloodline tradition whose Tap into Blood option is usable now. */
export function tapIntoBloodTradition(actor:Combatant):'arcane'|'divine'|'occult'|'primal'|undefined{
 if(actor.defeated||cannotAct(actor)||!acquiredClassFeat(actor,'sorcerer','tap into blood',1)||!benefitingFromBloodMagic(actor))return undefined;
 const t=sorcererBloodline(actor.className??'',actor.playerSubclass??'')?.tradition;
 return t==='arcane'||t==='divine'||t==='occult'||t==='primal'?t:undefined;
}
/** Step distance for the movement option, or undefined when not available. */
export function tapIntoBloodStepFt(actor:Combatant|undefined):number|undefined{
 const t=actor&&tapIntoBloodTradition(actor);
 return t==='occult'?10:t==='divine'?5:undefined;
}
