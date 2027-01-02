import type {Combatant} from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {additionalArchetypeFeatRecords} from '../../archetypeClassFeatSources';
import {isLiving} from '../../spellEffects';
import {MERCY_OPTIONS} from '../../mercyOptions';
import {isRecord} from '../core/predicates';
import {SHIELDS_OF_THE_SPIRIT} from '../combat/spiritShields';
import {isNear} from '../combat/gridGeometry';
import {championAuraActive} from '../progression/champion';
/** Allies in the champion's aura who can receive Security's companion shield. */
export function securityAllies(state:readonly Combatant[],caster:Combatant):Combatant[]{
 return championAuraActive(caster)?state.filter(a=>a.id!==caster.id&&a.side===caster.side&&!a.defeated&&isNear(caster,a,15)):[];
}

/** Champion L4 feats that cast a devotion spell with 2 actions instead of 1.
 * Cruelty (feats:vxA0VRN10OwUkGAr): Touch of the Void on a living creature;
 * Enfeebled 1 for 1 minute on a failed save, Enfeebled 2 on a critical failure.
 * Mercy (feats:zilwynzk8lIujgZo): Lay on Hands on a living creature also
 * counteracts one condition of the caster's choice from the owned mercies.
 * The extra action is paid with the cast; the choice is the player's. */
export const CRUELTY='feats:vxA0VRN10OwUkGAr',MERCY='feats:zilwynzk8lIujgZo',SECURITY='feats:YAr465ZVQ4blqDzT';
export const DEVOTION_FEAT_DEBIT='spell.devotion-feat-debit';
const LAY_ON_HANDS='spells:zNN9212H2FGfM7VS',TOUCH_OF_THE_VOID='spells:jFmWSIpJGGebim6y';
// Security (feats:YAr465ZVQ4blqDzT): a 2-action Shields of the Spirit also gives one ally in the aura a 1-minute companion shield.
const crueltyIds={Enfeebled:'conditions:MIRkyAjyBeXivMa7',Clumsy:'conditions:i3OJZU2nk64Df3xm',Stupefied:'conditions:e1XGnhKNSQIm5IXg'} as const;
type CrueltyCondition=keyof typeof crueltyIds;
const greater=(caster:Combatant,name:string,source:string)=>ownsReviewedClassFeat(caster,{source,name,className:'champion',level:8},true);
export function crueltyConditions(caster:Combatant):CrueltyCondition[]{
 return greater(caster,'Greater Cruelty','feats:u2rvvAqZBugZgcYg')?['Enfeebled','Clumsy','Stupefied']:['Enfeebled'];
}
export type DevotionFeatChoice={kind:'cruelty';condition?:CrueltyCondition}|{kind:'mercy';condition:string}|{kind:'security';allyId:string};
export function devotionFeatChoice(raw:unknown):DevotionFeatChoice|undefined{
 if(!isRecord(raw))return;
 if(raw.kind==='cruelty'&&Object.keys(raw).length===1)return {kind:'cruelty'};
 if(raw.kind==='cruelty'&&Object.keys(raw).length===2&&typeof raw.condition==='string'&&Object.hasOwn(crueltyIds,raw.condition))return {kind:'cruelty',condition:raw.condition as CrueltyCondition};
 if(raw.kind==='mercy'&&Object.keys(raw).length===2&&typeof raw.condition==='string')return {kind:'mercy',condition:raw.condition};
 if(raw.kind==='security'&&Object.keys(raw).length===2&&typeof raw.allyId==='string')return {kind:'security',allyId:raw.allyId};
}
/** Conditions the champion's Mercy selections allow (each selection records its option). */
export function mercyConditions(caster:Combatant):string[]{
 if(!acquiredClassFeat(caster,'champion','mercy',4))return [];
 const picks=[...(caster.feats?.filter(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='mercy')??[]),...additionalArchetypeFeatRecords(caster,'Mercy')].map(f=>f.extra).filter((x):x is string=>!!x&&Object.hasOwn(MERCY_OPTIONS,x));
 const improved=greater(caster,'Greater Mercy','feats:kZdcoaTD849QalR9');
 const extras:Record<string,string[]>={'Mercy of the Body':['Drained','Slowed'],'Mercy of Grace':['Immobilized','Restrained','Slowed',...(caster.level>=12?['Petrified']:[])],'Mercy of the Mind':['Confused','Controlled','Slowed',...(caster.level>=16?['Doomed']:[])]};
 return [...new Set(picks.flatMap(p=>[...MERCY_OPTIONS[p],...(improved?[...extras[p],...(caster.level>=16?['Stunned']:[])]:[])]))];
}
/** What a 2-action Lay on Hands can counteract: Mercy's conditions, and clumsy or enfeebled with Invigorating Mercy. */
export function layOnHandsConditions(caster:Combatant):string[]{
 const mercy=mercyConditions(caster);
 return mercy.length&&acquiredClassFeat(caster,'champion','invigorating mercy',6)?[...new Set([...mercy,'Clumsy','Enfeebled'])]:mercy;
}
/** The devotion feats this caster could apply to a cast of this spell. */
export function devotionFeatsFor(caster:Combatant,spellSourceId:string|undefined):('cruelty'|'mercy'|'security')[]{
 return [...(spellSourceId===SHIELDS_OF_THE_SPIRIT&&acquiredClassFeat(caster,'champion','security',4)?['security' as const]:[]),...(spellSourceId===TOUCH_OF_THE_VOID&&acquiredClassFeat(caster,'champion','cruelty',4)?['cruelty' as const]:[]),...(spellSourceId===LAY_ON_HANDS&&mercyConditions(caster).length?['mercy' as const]:[])];
}
export function devotionFeatIssue(state:readonly Combatant[],casterId:string,spellSourceId:string|undefined,targetIds:readonly string[],raw:unknown,actionCost:number):string|undefined{
 if(raw===undefined)return;
 const choice=devotionFeatChoice(raw),caster=state.find(a=>a.id===casterId),target=targetIds.length===1?state.find(a=>a.id===targetIds[0]):undefined;
 if(!choice||!caster||actionCost!==1||!devotionFeatsFor(caster,spellSourceId).includes(choice.kind))return 'Devotion feat unavailable for this cast';
 if(choice.kind==='security')return securityAllies(state,caster).some(a=>a.id===choice.allyId)?undefined:'Security needs an ally in your champion\'s aura';
 if(!target||!isLiving(target))return (choice.kind==='cruelty'?'Cruelty':'Mercy')+' needs a living target';
 if(choice.kind==='cruelty'&&!crueltyConditions(caster).includes(choice.condition??'Enfeebled'))return 'Cruelty condition unavailable';
 if(choice.kind==='mercy'&&!layOnHandsConditions(caster).includes(choice.condition))return 'Mercy cannot counteract '+choice.condition;
}
type Step={primitive:string;input:Record<string,unknown>};
const crueltyRider=(degree:string,value:number,name:CrueltyCondition)=>({primitive:'composition.branch',input:{on:'save-degree',when:{degree},then:[{primitive:'condition.apply',input:{recipient:'recipient',conditionId:crueltyIds[name],name,value,duration:{value:10,unit:'round'}}}]}});
/** Lower the feat into the devotion touch program: Cruelty's riders follow
 * the living creature's save; Mercy's counteract follows the healing. */
export function withDevotionFeat<P extends {steps:readonly unknown[];row:{sourceId:string}}>(profile:P,choice:DevotionFeatChoice):P|undefined{
 const [root,...rest]=profile.steps as Step[];
 if(rest.length||root?.primitive!=='composition.branch'||!Array.isArray(root.input.then)||!Array.isArray(root.input.otherwise))return;
 if(choice.kind==='cruelty'&&profile.row.sourceId===TOUCH_OF_THE_VOID)return {...profile,steps:[{...root,input:{...root.input,otherwise:[...root.input.otherwise,crueltyRider('failure',1,choice.condition??'Enfeebled'),crueltyRider('criticalFailure',2,choice.condition??'Enfeebled')]}}]};
 if(choice.kind==='mercy'&&profile.row.sourceId===LAY_ON_HANDS)return {...profile,steps:[{...root,input:{...root.input,then:[...root.input.then,{primitive:'effect.counteract-condition',input:{recipient:'recipient',condition:choice.condition}}]}}]};
}
