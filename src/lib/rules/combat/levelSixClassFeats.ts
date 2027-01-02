import {equipmentUsable} from '../resolution/equipmentDurability';
import type {Combatant,WeaponAttack,ImportedFeat} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {additionalArchetypeFeatRecords} from '../../archetypeClassFeatSources';
import {isDniFeat} from '../../compendium/contentDni';
import links from '../../../data/compendium/feats-source-links.json';
import type {ActivatedStrikeDamage} from '../effects/compiledTalismans';
import {rogueSneakAttackWeaponEligible} from '../integration/sneakAttack';
import {activeClassStance} from '../../earlyClassFeatures';

const bindings={
 awareness:{id:'feats:laAcB3bauWQxxdAo',name:"Medium's Awareness",classes:['animist']},
 farThrow:{id:'feats:VYilg64xX9XpHeJr',name:'Far Throw',classes:['rogue']},
 shield:{id:'feats:dHUoQVzDa9Cf4QCG',name:'Reflexive Shield',classes:['fighter','guardian']},
 pain:{id:'feats:FqrfyUtoBWJNnSi6',name:'Pain Tolerance',classes:['barbarian','fighter']},
 fire:{id:'feats:PdQAAKtCW5dS9IYj',name:'Inner Fire (Monk)',classes:['monk']},
 acute:{id:'feats:dgmjiToPHC3Yf5I3',name:'Acute Scent',classes:['barbarian'],level:2},
 furiousBully:{id:'feats:cA1IIy6UEsgETXiX',name:'Furious Bully',classes:['barbarian'],level:8},
 brutalBully:{id:'feats:oUhwrijg4rClCplO',name:'Brutal Bully',classes:['barbarian']},
 lightStep:{id:'feats:4o9g5g12yyrfZ3Xd',name:'Light Step',classes:['rogue']},
 instinctive:{id:'feats:LVTquA3DpqCJDika',name:'Instinctive Strike',classes:['barbarian'],level:8},
 animalSkin:{id:'feats:ZPclfDmiHzEqblry',name:'Animal Skin',classes:['barbarian']},
 poison:{id:'feats:9Eufa07qvXG41QmG',name:'Improved Poison Weapon',classes:['rogue'],level:8},
 senses:{id:'feats:k0NNa5Ko4XhDdBYB',name:'Nocturnal Senses',classes:['barbarian']},
} as const;
type Binding={id:string;name:string;classes:readonly string[];level?:number};
type Owner={side?:string;level?:number;className?:string;masterCombatantId?:string;feats?:readonly (Pick<ImportedFeat,'id'|'name'|'level'|'sourceLink'|'publishedFeatSourceId'>&Partial<Pick<ImportedFeat,'category'>>)[]};
function owns(a:Owner,b:Binding){
 if(a.side==='pc'&&!a.masterCombatantId&&additionalArchetypeFeatRecords({level:a.level??0,feats:a.feats as readonly ImportedFeat[]|undefined},b.name,b.id).length)return true;
 return a.side==='pc'&&!a.masterCombatantId&&Number.isSafeInteger(a.level)&&a.level!>=(b.level??6)&&b.classes.includes(a.className?.trim().toLowerCase()??'')&&!isDniFeat(b.name,b.id)&&
 a.feats?.some(f=>f.category==='Class'&&f.level>=(b.level??6)&&f.level<=a.level!&&
 (f.sourceLink?f.sourceLink.documentId===b.id&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===b.id):f.publishedFeatSourceId===b.id||!f.publishedFeatSourceId&&f.id===b.id))===true;
}
export function mediumAwareness(a:Owner,applies:boolean):NumericModifier[]{
 return applies&&owns(a,bindings.awareness)?[{source:bindings.awareness.id,type:'status',value:a.level!>=20?4:a.level!>=12?3:2}]:[];
}
export function farThrowPenalty(a:Owner,w:WeaponAttack,increments:number):number{
 return -Math.max(0,increments)*(w.isRanged&&w.traits.some(t=>/^thrown(?:(?:-|\s+)\d+(?:\s*(?:ft\.?|feet))?)?$/i.test(t.trim()))&&owns(a,bindings.farThrow)?1:2);
}
export function levelSixSaveModifiers(a:Combatant,save:string,inflicts?:readonly string[]):NumericModifier[]{
 const out:NumericModifier[]=[];
 const shield=a.shield;
 if(save==='reflex'&&owns(a,bindings.shield)&&shield&&a.shieldHeld!==false&&equipmentUsable(shield)&&a.conditions.some(c=>c.name==='Shield Raised'))
  out.push({source:bindings.shield.id,type:'circumstance',value:shield.acBonus});
 if(owns(a,bindings.pain)&&inflicts?.some(c=>['clumsy','drained','enfeebled'].includes(c.trim().toLowerCase())))out.push({source:bindings.pain.id,type:'circumstance',value:1});
 return out;
}
export function levelSixResistances(a:Combatant):{type:string;value:number}[]{
 const out:{type:string;value:number}[]=[];
 if(owns(a,bindings.pain))out.push({type:'mental',value:Math.floor(a.level/2)});
 if(owns(a,bindings.fire)&&activeClassStance(a)==='Stoked Flame Stance')out.push(...['cold','fire'].map(type=>({type,value:Math.floor(a.level/2)})));
 return out;
}
export function nocturnalDarkvision(a:Owner&Pick<Combatant,'conditions'|'vision'>):boolean{
 return a.vision==='low-light'&&owns(a,bindings.senses)&&a.conditions.some(c=>c.name==='Raging');
}
export function nocturnalScentRange(a:Owner&Pick<Combatant,'conditions'>,existing:number|undefined):number|undefined{
 const raging=a.conditions.some(c=>c.name==='Raging');
 const baseline=raging&&owns(a,bindings.acute)?Math.max(existing??0,30):existing;
 return typeof baseline==='number'&&Number.isFinite(baseline)&&baseline>0&&owns(a,bindings.senses)&&raging?Math.max(baseline,60):baseline;
}
export {bindings as levelSixClassFeatBindings};

// Passives and lasting effects of the later class feats, each read where its rule applies.
const raging=(a:Pick<Combatant,'conditions'>)=>a.conditions.some(c=>c.name==='Raging');
const inStance=(a:Pick<Combatant,'stanceState'>,id:string)=>a.stanceState?.active?.id===id;
export const DISARMING_STANCE='feats:1p5ErCp33nGOzEsk',MOBILE_SHOT_STANCE='feats:rByA8NDI6ZtNgBeT',RICOCHET_STANCES:readonly string[]=['feats:tRHjUCl0xqG97nok','feats:RsNvCSrCN7czHC0G'];
/** The only held weapon: melee, in one hand, with every other hand empty. */
export function loneMeleeWeapon(a:Combatant):WeaponAttack|undefined{
 const held=a.weapons.filter(w=>(a.heldWeaponHands?.[w.id]??0)>0),w=held.length===1?held[0]:undefined;
 return w&&!w.isRanged&&w.handsRequired!==2&&!a.shieldHeld&&a.heldWeaponHands![w.id]===1&&(a.freeHands??0)>=1?w:undefined;
}
export const disarmingStance=(a:Combatant)=>inStance(a,DISARMING_STANCE)&&!!loneMeleeWeapon(a);
const ATHLETICS_ATTACKS=['disarm','escape','force-open','grapple','reposition','shove','trip'];
/** Disarming Stance and Furious Bully. */
export function athleticsAttackModifiers(a:Combatant,skill:string,action:string|undefined):NumericModifier[]{
 return [...(skill==='athletics'&&action==='disarm'&&disarmingStance(a)?[{source:'Disarming Stance',type:'circumstance' as const,value:1}]:[]),
  ...(ATHLETICS_ATTACKS.includes(action??'')&&skill==='athletics'&&raging(a)&&owns(a,bindings.furiousBully)?[{source:'Furious Bully',type:'circumstance' as const,value:2}]:[])];
}
/** Brutal Bully: bludgeoning damage with each maneuver that works while raging. */
export const brutalBullyDamage=(a:Combatant,degree:unknown):number=>
 (degree==='success'||degree==='criticalSuccess')&&raging(a)&&owns(a,bindings.brutalBully)?Math.max(0,a.playerAttributes?.str??0):0;
/** Light Step: a Stride or a Step is not slowed by difficult ground. */
export const lightStep=(a:Combatant,mode:string)=>(mode==='stride'||mode==='step')&&owns(a,bindings.lightStep);
export const mobileShot=(a:Combatant)=>inStance(a,MOBILE_SHOT_STANCE);
/** Ricochet Stance: a thrown weapon that bludgeons or slashes flies back to a free hand within its range increment. */
export const ricochets=(a:Combatant,w:WeaponAttack,distanceFt:number)=>RICOCHET_STANCES.some(id=>inStance(a,id))&&w.isRanged&&w.traits.some(t=>/^thrown\b/i.test(t.trim()))&&
 ['bludgeoning','slashing'].includes(w.damageType.toLowerCase())&&distanceFt<=(w.rangeIncrementFt??0);
/** Instinctive Strike: whoever is smelled within range is not lost to the eye. */
export const strikesByScent=(a:Combatant,w:WeaponAttack)=>!w.isRanged&&owns(a,bindings.instinctive);
export const SPIRITS_INTERFERENCE='feats:hjApw8AvYVuqQk2W',BULLSEYE='feats:0XGLdVbEIISOOuuO',ANALYZE_WEAKNESS='feats:3PHHiZjX16Dwyt65';
/** What a once-a-rage ability leaves behind is gone when the next rage begins. */
export const ONCE_A_RAGE='rage';
const marked=(a:Pick<Combatant,'id'|'sourceScopedEffects'>,id:string)=>a.sourceScopedEffects?.find(e=>e.ownerId===a.id&&e.sourceId===id);
/** Spirits' Interference: a DC 5 flat check for every ranged attack against the raging barbarian. */
export const spiritsInterfere=(target:Combatant)=>raging(target)&&!!marked(target,SPIRITS_INTERFERENCE);
/** Bullseye: the next thrown Strike this turn. */
export const bullseyeAimed=(a:Combatant,w:WeaponAttack)=>!!marked(a,BULLSEYE)&&w.isRanged&&w.traits.some(t=>/^thrown\b/i.test(t.trim()));
/** Analyze Weakness: more precision damage with the next sneak attack on the creature studied. */
export const studiedDamage=(a:Combatant,targetId:string):ActivatedStrikeDamage[]=>marked(a,ANALYZE_WEAKNESS)?.targetId===targetId?[{category:'precision',requires:'sneak-attack',formula:(a.level>=17?4:a.level>=11?3:2)+'d6'}]:[];
/** The Strike was rolled: the aim is spent, and so is the study once sneak attack damage lands. */
export function spendStrikeStudy(a:Combatant,targetId:string,w:WeaponAttack|undefined,sneaks:boolean):Combatant{
 const spent=[...(w&&bullseyeAimed(a,w)?[BULLSEYE]:[]),...(w&&sneaks&&studiedDamage(a,targetId).length&&rogueSneakAttackWeaponEligible(a,w,w.damageDie)?[ANALYZE_WEAKNESS]:[])];
 return spent.length?{...a,sourceScopedEffects:a.sourceScopedEffects!.filter(e=>!(e.ownerId===a.id&&spent.includes(e.sourceId)))}:a;
}
/** Animal Skin: a raging, unarmored hide. */
export function animalSkinAC(a:Combatant):NumericModifier[]{
 // The bonus stacks with potency runes and their like, so it is not an item bonus that competes with them.
 return raging(a)&&a.wearingArmor!==true&&owns(a,bindings.animalSkin)?[{source:'Animal Skin',type:'untyped',value:(a.level>=13?3:2)-Math.max(0,(a.playerAttributes?.dex??0)-3)}]:[];
}
/** Improved Poison Weapon: 2d4 from the day's simple poisons, and a fumble wastes none. */
export const improvedPoisonWeapon=(a:Combatant)=>owns(a,bindings.poison);
