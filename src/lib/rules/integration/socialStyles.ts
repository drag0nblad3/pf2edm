import type {Combatant,SkillKey,WeaponAttack} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import type {SocialChoice,SocialKind} from './nativeSocialChecks';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {weaponReady} from '../../playerEquipmentRules';
import {creatureDistanceFt,withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {unseenStateFor} from '../combat/conditionState';

/** Class feats that are an ordinary Feint or Demoralize made another way. The
 * check, fortune options and results stay with nativeSocialChecks.ts. */
export interface SocialStyle{
 id:string;name:string;className:string;level:number;kind:Extract<SocialKind,'feint'|'demoralize'>;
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
}
const loadedFirearm=(w:WeaponAttack)=>w.isRanged&&w.group==='firearm'&&w.loaded!==false;
export const SOCIAL_STYLES:readonly SocialStyle[]=[
 {id:'feats:XQEoKoFtq8n3wgA3',name:'Warning Shot',className:'gunslinger',level:2,kind:'demoralize',weapon:loadedFirearm,rangeFt:w=>6*(w?.rangeIncrementFt??0),ignoresLanguage:true,fires:true},
 {id:'feats:A2EBy2L4acrehiAA',name:'Pistol Twirl',className:'gunslinger',level:2,kind:'feint',weapon:w=>w.isRanged&&!!w.rangeIncrementFt&&w.loaded!==false&&(w.attackHands??w.handsRequired??1)===1,rangeFt:w=>w?.rangeIncrementFt??0,bothRanges:true},
 {id:'feats:0HoViOwAXOAb6uBy',name:'Misdirecting Composition',className:'bard',level:4,kind:'feint',rangeFt:()=>30,skill:'performance',allyOpening:true,afterComposition:true,everySeconds:3600},
];
export const socialStyle=(id:string)=>SOCIAL_STYLES.find(s=>s.id===id);
const owns=(a:Combatant,s:SocialStyle)=>acquiredClassFeat(a,s.className,s.name.toLowerCase(),s.level);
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
 const weapon=socialStyleWeapons(actor,s).find(w=>w.id===choice.weaponId);
 if(!s.weapon!==(choice.weaponId===undefined)||s.weapon&&!weapon)return `${s.name} needs a loaded ${s.fires?'firearm':'one-handed ranged weapon'}`;
 if(creatureDistanceFt(actor,target)>s.rangeFt(weapon))return 'The foe is too far away';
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
