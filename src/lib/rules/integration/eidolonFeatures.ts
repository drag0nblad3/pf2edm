import {hasCondition} from '../combat/conditionState';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
export const HALLOWED_STRIKES='class-features:hippAZGFRtFd26dd';
export const CONSTRUCT_HEART='class-features:rwPx9D4PjZhinmmH';
type Owner=Partial<Pick<Combatant,'id'|'side'|'companionKind'|'masterCombatantId'|'eidolonFeatureSourceId'|'level'>>;
export function ownsEidolonFeature(actor:Owner|undefined,source:string):boolean{
 return !!actor&&actor.side==='pc'&&actor.companionKind==='eidolon'&&!!actor.masterCombatantId&&!!actor.id?.startsWith('comb-comp-')&&
 Number.isSafeInteger(actor.level)&&actor.level!>=1&&actor.level!<=20&&actor.eidolonFeatureSourceId===source;
}
const DEMONIC_STRIKES='class-features:f2JzGk76CPjA2mcV',SPIRIT_TOUCH='class-features:v7DxQ3QRa1WyTLTd';
export const ELEMENTAL_CORE='class-features:sZEQCWsq8MxAmEHp',OOZE_PHYSIOLOGY='class-features:Xd7ckEkWTQ5h2jrV',VOID_ESSENCE='class-features:wDSb9LGZhTa0FZB5';
/** Eidolons whose nature guards them: +2 circumstance to saves against these
 * effect traits or inflicted conditions, and an easier end to bleeding. */
const NATURES:Readonly<Record<string,{traits:readonly string[];conditions:readonly string[]}>>={
 [CONSTRUCT_HEART]:{traits:['death','disease','poison','spirit'],conditions:['fatigued','sickened']},
 [ELEMENTAL_CORE]:{traits:['poison','sleep'],conditions:['paralyzed']},
 [OOZE_PHYSIOLOGY]:{traits:['mental'],conditions:[]},
 [VOID_ESSENCE]:{traits:['death','disease','poison'],conditions:[]},
};
const natureOf=(actor:Owner|undefined)=>{
 const source=actor?.eidolonFeatureSourceId;
 return source&&Object.hasOwn(NATURES,source)&&ownsEidolonFeature(actor,source)?{source,...NATURES[source]}:undefined;
};
type Cored=Owner&{traits?:readonly string[]};
/** The element of an elemental eidolon is one of its creature traits. */
export const hasElementalCore=(actor:Cored|undefined,core:string)=>ownsEidolonFeature(actor,ELEMENTAL_CORE)&&!!actor?.traits?.includes(core);
/** Actual effect tags or reviewed outcome branches, never the attacker's
 * creature traits or the mere presence of an existing condition. */
/** The two link cantrips; an eidolon has one at a time. */
export const isEidolonBoost=(name:string)=>name==='Boosted'||name==='Reinforced';
const HOLDS=['grabbed','immobilized','restrained'];
/** Unfetter Eidolon: saves and DCs against whatever would hold the eidolon in place. */
export const unfetteredModifiers=(actor:Partial<Pick<Combatant,'conditions'>>,outcomes?:readonly string[]):NumericModifier[]=>
 outcomes?.some(c=>HOLDS.includes(c.trim().toLowerCase()))&&hasCondition(actor as Combatant,'Unfettered')?[{source:'spells:hW9pgce6vTme61g1',type:'status',value:1}]:[];
export function eidolonNatureSaveModifiers(actor:Cored,traits?:readonly string[],context?:{defenseDC?:boolean;inflictedConditions?:readonly string[];inflictsProne?:boolean;forcedMovement?:boolean}):NumericModifier[]{
 // Earth core: harder to Shove or Trip, or to knock prone with any effect.
 const prone=context?.inflictsProne||context?.inflictedConditions?.some(c=>c.trim().toLowerCase()==='prone');
 if(hasElementalCore(actor,'earth')&&(prone||context?.defenseDC&&context.forcedMovement))return [{source:ELEMENTAL_CORE,type:'circumstance',value:2}];
 const nature=natureOf(actor);
 if(!nature||context?.defenseDC)return [];
 const tags=(traits??[]).map(t=>t.trim().toLowerCase()),outcomes=(context?.inflictedConditions??[]).map(t=>t.trim().toLowerCase());
 if(!tags.some(t=>nature.traits.includes(t))&&!outcomes.some(t=>nature.conditions.includes(t)))return [];
 return [{source:nature.source,type:'circumstance',value:2}];
}
export function eidolonBleedRecoveryDC(actor:Owner|undefined,type:string,assisted=false):number{
 return type==='bleed'&&natureOf(actor)?(assisted?5:10):15;
}
/** Ooze Physiology: resistance to critical hits lowers only the damage the critical added. */
export const eidolonCriticalResistance=(actor:Owner|undefined)=>ownsEidolonFeature(actor,OOZE_PHYSIOLOGY)?Math.max(1,Math.floor(actor!.level!/2)):0;

type StrikeOwner=Owner&Partial<Pick<Combatant,'weapons'|'traits'>>;
type StrikeWeapon=Pick<WeaponAttack,'traits'>&Partial<Pick<WeaponAttack,'id'|'isRanged'>>;
type Foe=Pick<Combatant,'traits'|'weaknesses'>&Partial<Pick<Combatant,'voidHealing'>>;
/** Factory eidolon attacks are unarmed even when shaped like a blade and
 * older profiles omitted the unarmed trait. Verify the exact owned ID. */
const ownAttack=(actor:StrikeOwner|undefined,source:string,weapon:StrikeWeapon)=>ownsEidolonFeature(actor,source)&&weapon.isRanged===false&&/^eid-.+-[12]$/.test(weapon.id??'')&&
 actor?.weapons?.filter(w=>w.id===weapon.id&&!w.isRanged).length===1;
const tagged=(traits:readonly string[]|undefined,trait:string)=>!!traits?.some(t=>t.trim().toLowerCase()===trait);
export function hallowedStrike(actor:StrikeOwner|undefined,weapon:StrikeWeapon):boolean{
 return ownAttack(actor,HALLOWED_STRIKES,weapon)&&!tagged(weapon.traits,'unholy');
}
export const demonicStrike=(actor:StrikeOwner|undefined,weapon:StrikeWeapon):boolean=>ownAttack(actor,DEMONIC_STRIKES,weapon)&&!tagged(weapon.traits,'holy');
/** Spirit Touch: these attacks reach the incorporeal as if etched with ghost touch. */
export const spiritTouch=(actor:StrikeOwner|undefined,weapon:StrikeWeapon):boolean=>ownAttack(actor,SPIRIT_TOUCH,weapon);
/** The 1 extra damage an eidolon's own nature adds to its starting attacks. */
export function eidolonStrikeRider(actor:StrikeOwner,weapon:StrikeWeapon,target:Foe):{type:string;amount:1;label:string}|undefined{
 const facing=(trait:string)=>tagged(target.traits,trait),weak=(type:string)=>!!target.weaknesses?.some(w=>w.type.trim().toLowerCase()===type&&w.value>0);
 if(hallowedStrike(actor,weapon))return facing('unholy')||weak('holy')?{type:'spirit',amount:1,label:'Hallowed Strikes'}:undefined;
 if(demonicStrike(actor,weapon))return facing('holy')||weak('unholy')?{type:'spirit',amount:1,label:'Demonic Strikes'}:undefined;
 if(spiritTouch(actor,weapon))return facing('undead')?{type:'vitality',amount:1,label:'Spirit Touch'}:facing('construct')?undefined:{type:'void',amount:1,label:'Spirit Touch'};
 if(hasElementalCore(actor,'fire')&&ownAttack(actor,ELEMENTAL_CORE,weapon))return {type:'fire',amount:1,label:'Elemental Core'};
}
