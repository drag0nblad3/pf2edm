import type {Combatant,ConditionInstance,SkillKey,WeaponAttack} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import type {SocialChoice,SocialKind} from './nativeSocialChecks';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {weaponReady} from '../../playerEquipmentRules';
import {withinCreatureReach,isNear} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {hasCondition,unseenStateFor} from '../combat/conditionState';
import {getEffectiveSkill} from '../combat/statistics';
import {checkPrograms,ownsCheckProgram,type CheckProgram} from '../imports/checkPrograms';
import {combatActionRestrictions} from './combatConditionProjection';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {explicitEffectTraitImmunities} from './creatureImmunity';

/** Class feats that are an ordinary Feint or Demoralize made another way. The
 * check, fortune options and results stay with nativeSocialChecks.ts. */
export interface SocialStyle{
 id:string;name:string;/** Whose feat it is; a program says so itself. */className?:string;level?:number;program?:CheckProgram;kind:Extract<SocialKind,'feint'|'demoralize'>;
 /** How far away the foe may be, with the weapon the feat uses. */
 rangeFt(weapon:WeaponAttack|undefined):number;
 weapon?(w:WeaponAttack):boolean;
 /** Roll this skill instead. */
 skill?:SkillKey;
 ignoresLanguage?:true;
 /** The Feint also counts for ranged attacks. */
 bothRanges?:true;
 /** On a success an ally in reach may get the opening instead. */
 allyOpening?:true;
 /** The shot is fired: the weapon needs reloading. */
 fires?:true;
 afterComposition?:true;
 everySeconds?:number;
 /** One roll against several foes: an action of its own makes it (casterFeatActions.ts). */
 many?:true;
}
const loadedFirearm=(w:WeaponAttack)=>w.isRanged&&w.group==='firearm'&&w.loaded!==false;
export const SOCIAL_STYLES:readonly SocialStyle[]=[
 {id:'feats:XQEoKoFtq8n3wgA3',name:'Warning Shot',className:'gunslinger',level:2,kind:'demoralize',weapon:loadedFirearm,rangeFt:w=>6*(w?.rangeIncrementFt??0),ignoresLanguage:true,fires:true},
 {id:'feats:A2EBy2L4acrehiAA',name:'Pistol Twirl',className:'gunslinger',level:2,kind:'feint',weapon:w=>w.isRanged&&!!w.rangeIncrementFt&&w.loaded!==false&&(w.attackHands??w.handsRequired??1)===1,rangeFt:w=>w?.rangeIncrementFt??0,bothRanges:true},
 {id:'feats:0HoViOwAXOAb6uBy',name:'Misdirecting Composition',className:'bard',level:4,kind:'feint',rangeFt:()=>30,skill:'performance',allyOpening:true,afterComposition:true,everySeconds:3600},
 {id:'feats:UFVw57jWNC4UCfyN',name:'Deimatic Display',className:'druid',level:8,kind:'demoralize',rangeFt:()=>30,ignoresLanguage:true,many:true},
 ...checkPrograms.flatMap((p):SocialStyle[]=>p.action==='feint'||p.action==='demoralize'?[{id:p.id,name:p.source.name,kind:p.action,program:p,rangeFt:()=>p.rangeFt??30,...(p.skill?{skill:p.skill}:{})}]:[]),
];
export const socialStyle=(id:string)=>SOCIAL_STYLES.find(s=>s.id===id);
const owns=(a:Combatant,s:SocialStyle)=>s.many?ownsPublishedFeat(a,s.id,['Class','Archetype']):s.program?ownsCheckProgram(a,s.program):acquiredClassFeat(a,s.className!,s.name.toLowerCase(),s.level!);
/** The skill a style rolls: a program's own only when it is the higher one. */
export const styleSkill=(a:Combatant,s:SocialStyle|undefined):SkillKey|undefined=>s?.program&&s.skill&&getEffectiveSkill(a,s.skill)<=getEffectiveSkill(a,s.kind==='feint'?'deception':'intimidation')?undefined:s?.skill;
/** Traits the action does not have when made this way. */
export const styleLoses=(a:Combatant,id:string|undefined):readonly string[]=>{const s=id===undefined?undefined:socialStyle(id);return s?.program?.loses&&styleSkill(a,s)?s.program.loses:[];};
export const socialStyleWeapons=(a:Combatant,s:SocialStyle)=>s.weapon?a.weapons.filter(w=>s.weapon!(w)&&weaponReady(a,w)):[];
/** Allies whose melee reach covers the foe. */
export const openingAllies=(state:readonly Combatant[],actor:Combatant,target:Combatant)=>state.filter(c=>c.id!==actor.id&&c.side===actor.side&&!c.defeated&&
 c.weapons.some(w=>!w.isRanged&&weaponReady(c,w)&&withinCreatureReach(c,target,meleeReachFt(c,w))));
/** Paying for the action moves the record of the cast before it to castBeforeThisAction. */
export const afterComposition=(a:Combatant,paid=false)=>(paid?a.castBeforeThisAction:a.mostRecentAction)?.composition===true;
/** Everything about the style except what the actor did just before
 * (afterComposition), which reads differently once the action is paid. */
export function socialStyleIssue(state:readonly Combatant[],actor:Combatant,target:Combatant,kind:SocialKind,choice:SocialChoice,g:Pick<StrikeGeometry,'nowSeconds'>):string|undefined{
 const s=choice.style===undefined?undefined:socialStyle(choice.style);
 if(!s||s.kind!==kind||!owns(actor,s))return 'Feat required';
 if(choice.assured||choice.performance||choice.overextend||choice.tapIntoBlood||choice.raisedItemActivation)return 'Choose one way to make the check';
 const p=s.program,lost=styleLoses(actor,s.id);
 if(p?.targetTrait&&!target.traits?.some(t=>t.trim().toLowerCase()===p.targetTrait))return `${s.name} works only on a creature with the ${p.targetTrait} trait`;
 if(p&&(combatActionRestrictions(actor,{id:p.id,traits:p.traits}).length||p.traits.includes('auditory')&&target.conditions.some(c=>c.name==='Deafened')||
  explicitEffectTraitImmunities(target,p.traits.filter(t=>!lost.includes(t)),'limited',actor).length))return `${s.name} does not work on this creature now`;
 const weapon=socialStyleWeapons(actor,s).find(w=>w.id===choice.weaponId);
 if(!s.weapon!==(choice.weaponId===undefined)||s.weapon&&!weapon)return `${s.name} needs a loaded ${s.fires?'firearm':'one-handed ranged weapon'}`;
 if(!isNear(actor,target,s.rangeFt(weapon)))return 'The foe is too far away';
 if(choice.allyId!==undefined&&(!s.allyOpening||!openingAllies(state,actor,target).some(c=>c.id===choice.allyId)))return 'Choose an ally whose reach covers the foe';
 if(s.everySeconds&&(actor.daily?.actionReadyAt?.[s.id]??-Infinity)>(g.nowSeconds??0))return `${s.name} can be used once per hour`;
 return unseenStateFor(target,actor)==='undetected'?'You cannot tell where the foe is':undefined;
}
/** Fires the shot and starts the feat's cooldown. */
export function paySocialStyle(actor:Combatant,choice:SocialChoice,nowSeconds:number|undefined):Partial<Combatant>{
 const s=choice.style===undefined?undefined:socialStyle(choice.style);
 if(!s)return {};
 return {
  ...(s.fires?{weapons:actor.weapons.map(w=>w.id===choice.weaponId&&w.reload>0?{...w,loaded:false}:w)}:{}),
  ...(s.everySeconds?{daily:{...actor.daily,actionReadyAt:{...actor.daily?.actionReadyAt,[s.id]:(nowSeconds??0)+s.everySeconds}}}:{}),
 };
}

/** Agonizing Rebuke (hobgoblin 5): a creature you Demoralize takes mental damage at the
 * start of each of its turns while it stays frightened and within 30 feet of you, for a minute. */
const REBUKE='feats:7hwTeZNq6Jmzmtz4',REBUKED='Agonizing Rebuke';
export function agonizingRebuke(actor:Combatant):ConditionInstance[]{
 if(!ownsPublishedFeat(actor,REBUKE,['Ancestry']))return [];
 const rank=effectiveCombatSkillRank(actor,'intimidation')??0;
 return [{name:REBUKED,sourceId:actor.id,applicationId:REBUKE,damageFormula:(rank>=8?3:rank>=6?2:1)+'d4',damageType:'mental',expiresWhileCondition:'Frightened',durationRounds:10,expiresOnId:actor.id,expiresAt:'start'}];
}
/** What the start of this creature's turn brings. Whoever it has left behind no longer hurts it. */
export function rebukesAt(state:readonly Combatant[],targetId:string):{state:Combatant[];ticks:{sourceId:string;formula:string}[]}{
 const target=state.find(c=>c.id===targetId),held=target&&!target.defeated?target.conditions.filter(k=>k.name===REBUKED):[];
 if(!target||!held.length)return {state:[...state],ticks:[]};
 const near=held.filter(k=>{const source=state.find(c=>c.id===k.sourceId);return !!source&&hasCondition(target,'Frightened')&&isNear(source,target,30);});
 return {state:near.length===held.length?[...state]:state.map(c=>c===target?{...c,conditions:c.conditions.filter(k=>k.name!==REBUKED||near.includes(k))}:c),
  ticks:near.map(k=>({sourceId:k.sourceId!,formula:k.damageFormula!}))};
}
