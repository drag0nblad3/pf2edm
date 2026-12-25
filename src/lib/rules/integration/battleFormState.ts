// What every rule asks about a creature in a battle form. It imports data only, so
// the lowest combat modules can read it; `battleForms.ts` casts and checks the form.
import type {Combatant,SpellEntry,WeaponAttack} from '../../../types/pf2e';
import type {Json} from '../core/contracts';
import type {NumericModifier} from '../resolution/modifiers';
import {findCompiledEntry} from '../imports/compiledEntries';

/** Battle forms, as `scripts/entry-battle-form.ts` compiled them. */
interface FormStrike {readonly name:string;readonly ability:'str'|'dex';readonly attack:number;readonly dice:number;readonly die:number;readonly bonus:number;readonly type:string;readonly traits:readonly string[];readonly reachFt?:number;readonly rangeFt?:number;readonly rangeMaxFt?:number;readonly group:WeaponAttack['group'];readonly category:NonNullable<WeaponAttack['weaponCategory']>;readonly material?:string;
 readonly extra?:readonly {readonly formula:string;readonly type:string;readonly category?:'persistent'|'precision';readonly critical?:true}[]}
interface FormDefense {readonly type:string;readonly value:number;readonly exceptions?:readonly string[]}
export interface FormRank {readonly rank:number;readonly ac:number;readonly temporaryHp:number;readonly size:NonNullable<Combatant['size']>;readonly speeds:Readonly<Partial<Record<'land'|'fly'|'climb'|'swim'|'burrow',number>>>;readonly skills:Readonly<Partial<Record<'acrobatics'|'athletics'|'stealth',number>>>;readonly fixedSkills?:readonly string[];readonly strikes:readonly FormStrike[];readonly resistances?:readonly FormDefense[];readonly weaknesses?:readonly FormDefense[];readonly breath?:FormBreath}
interface FormBreath {readonly name:string;readonly actions:number;readonly shape:'cone'|'line';readonly feet:number;readonly dice:string;readonly type:string;readonly save:'fortitude'|'reflex'|'will';readonly traits:readonly string[];readonly recharge:string}
export interface Form {readonly matched?:{readonly tradition:string;readonly resistances:readonly FormDefense[]};readonly key:string;readonly name:string;readonly traits:readonly string[];readonly hands:boolean;readonly senses:Readonly<Record<string,number>>;readonly ranks:readonly FormRank[]}
/** What the form replaced, put back when the form ends. */
export type Replaced=Pick<Combatant,typeof replaced[number]>;
export const replaced=['ac','armorClassBasis','speedFt','alternateSpeeds','size','spaceSquares','traits','vision','senseRanges','weapons','skills','resistances','weaknesses','shield','shieldHeld','freeHands','heldWeaponHands','nativeClassLandSpeed','armorCheck'] as const;
export interface BattleFormState {readonly sourceId:string;readonly form:string;readonly rank:number;readonly applicationId:string;readonly hands:boolean;/** Skills that use the form's own modifier. */readonly skills:readonly string[];/** The caster entry it was cast from, whose spell DC its breath uses. */readonly casterIndex?:number;/** Cast from the form's own tradition, which adds resistances. */readonly matched?:true;readonly materialResistances?:readonly {type:string;value:number;exceptMaterials:readonly string[]}[];readonly before:Replaced}

interface FormSpell {readonly seconds:number;/** Lasts while its caster Sustains it. */readonly sustained?:true;readonly forms:readonly Form[];
 /** Takes the forms these spells list, each from a rank on, as if cast at its own rank. */readonly borrows?:readonly {readonly from:string;readonly rank:number}[]}
/** `rank` leaves out the forms a cast at that rank cannot take. */
export function formsOf(sourceId:string|undefined,rank=10){
 const action=findCompiledEntry(sourceId)?.actions[0],effect=action?.effects[0];
 if(!action||effect?.type!=='spell.battle-form')return;
 const data=effect.data as Json as unknown as FormSpell;
 return {action,...data,forms:[...data.forms,...(data.borrows??[]).flatMap(b=>rank<b.rank?[]:lentForms(b.from))]};
}
const lentForms=(from:string):readonly Form[]=>(findCompiledEntry(from)?.actions[0].effects[0].data as unknown as FormSpell|undefined)?.forms??[];
export const isBattleFormSpell=(spell:Partial<Pick<SpellEntry,'publishedSpellSourceId'|'ruleStatus'>>):boolean=>spell.ruleStatus!=='custom'&&!!formsOf(spell.publishedSpellSourceId);
/** The forms a caster picks from. A spell with one form asks nothing. */
export function battleFormChoices(spell:Partial<Pick<SpellEntry,'publishedSpellSourceId'|'ruleStatus'|'rank'|'isFocus'>>):{key:string;sourceLabel:string}[]|undefined{
 const forms=isBattleFormSpell(spell)?formsOf(spell.publishedSpellSourceId,spell.isFocus?spell.rank:undefined)!.forms:[];
 return forms.length>1?forms.map(f=>({key:f.key,sourceLabel:f.name})):undefined;
}
export const formPrefix='battle-form:';
export const isBattleFormWeapon=(w:Pick<WeaponAttack,'id'>):boolean=>w.id?.startsWith(formPrefix)===true;
/** One of the Strikes the creature's current form gives it. */
export const ownedFormStrike=(actor:Pick<Combatant,'battleForm'|'weapons'>,w:Pick<WeaponAttack,'id'>):boolean=>!!actor.battleForm&&isBattleFormWeapon(w)&&actor.weapons.some(own=>own.id===w.id);
/** The creature with its own statistics, for whatever compares it with its sheet. */
export function beforeBattleForm<T extends Combatant>(actor:T):T{
 const form=actor.battleForm;
 return form?reconcileBattleForm({...actor,conditions:actor.conditions.filter(c=>c.applicationId!==form.applicationId)}):actor;
}
/** Every condition boundary calls this; the form ends with its condition. */
export function reconcileBattleForm<T extends Partial<Pick<Combatant,'battleForm'|'conditions'|'burrowDepthFt'>>>(actor:T):T{
 const form=actor.battleForm;
 if(!form||actor.conditions?.some(c=>c.name==='Battle Form'&&c.applicationId===form.applicationId))return actor;
 return {...actor,...Object.fromEntries(replaced.map(k=>[k,form.before[k]])),battleForm:undefined,/** Without the form's burrow Speed the creature surfaces. */burrowDepthFt:undefined};
}
/** Only circumstance and status bonuses, and penalties, adjust a form's own statistics. */
export const formModifiers=<T extends NumericModifier>(actor:Pick<Combatant,'battleForm'>|null|undefined,candidates:readonly T[]):T[]=>actor?.battleForm?candidates.filter(m=>m.value<0||m.type==='status'||m.type==='circumstance'):[...candidates];
/** The attacker as a form's Strike sees them: its listed damage takes no class, ancestry or item extras. */
export function formAttacker(actor:Combatant,weapon:WeaponAttack):Combatant{
 return actor.battleForm&&isBattleFormWeapon(weapon)?{...actor,feats:[],className:undefined,playerSubclass:undefined,playerSpecials:undefined,playerAncestry:undefined,playerHeritage:undefined,rangerEdge:undefined,sneakAttackDice:0,wornSkillState:undefined,
  conditions:actor.conditions.filter(c=>c.name!=='Raging')}:actor;
}
/** Gear melds into the form: nothing worn or held can be used or activated. */
export const gearAbsorbed=(actor:Pick<Combatant,'battleForm'>|undefined):boolean=>!!actor?.battleForm;
/** What a battle form cannot do at all. */
export function battleFormRestriction(actor:Partial<Pick<Combatant,'battleForm'>>,action:{readonly traits?:readonly string[]}):string|undefined{
 if(!actor.battleForm)return;
 const traits=(action.traits??[]).map(t=>t.toLowerCase());
 if(traits.includes('polymorph'))return 'A battle form must end before another shape';
 if(traits.includes('linguistic'))return 'A battle form cannot speak';
 if(traits.includes('manipulate')&&!actor.battleForm.hands)return 'This battle form has no hands';
}
/** What the creature's current form lists at the rank it was cast. */
export const battleFormRank=(actor:Pick<Combatant,'battleForm'>)=>{const saved=actor.battleForm;return formsOf(saved?.sourceId)?.forms.find(f=>f.key===saved!.form)?.ranks.filter(r=>r.rank<=saved!.rank).at(-1);};
