import type {Combatant} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
export const CONSTRUCT_HEART='class-features:rwPx9D4PjZhinmmH';
type Owner=Partial<Pick<Combatant,'id'|'side'|'companionKind'|'masterCombatantId'|'eidolonFeatureSourceId'|'level'>>;
export function ownsConstructHeart(actor:Owner|undefined):boolean{
 return !!actor&&actor.side==='pc'&&actor.companionKind==='eidolon'&&!!actor.masterCombatantId&&!!actor.id?.startsWith('comb-comp-')&&
 Number.isSafeInteger(actor.level)&&actor.level!>=1&&actor.level!<=20&&actor.eidolonFeatureSourceId===CONSTRUCT_HEART;
}
/** Actual effect tags or reviewed outcome branches, never the attacker's
 * creature traits or the mere presence of an existing condition. */
export function constructHeartSaveModifiers(actor:Owner,traits?:readonly string[],context?:{defenseDC?:boolean;inflictedConditions?:readonly string[]}):NumericModifier[]{
 if(!ownsConstructHeart(actor)||context?.defenseDC)return [];
 const tags=(traits??[]).map(t=>t.trim().toLowerCase()),outcomes=(context?.inflictedConditions??[]).map(t=>t.trim().toLowerCase());
 if(!tags.some(t=>['death','disease','poison','spirit'].includes(t))&&!outcomes.some(t=>['fatigued','sickened'].includes(t)))return [];
 return [{source:CONSTRUCT_HEART,type:'circumstance',value:2}];
}
export function constructHeartRecoveryDC(actor:Owner|undefined,type:string):number{
 return type==='bleed'&&ownsConstructHeart(actor)?10:15;
}
