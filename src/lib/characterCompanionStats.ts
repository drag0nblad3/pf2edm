import {grantedMulticlassFeatRecords} from './archetypeClassFeatSources';
import {ownsReviewedClassFeat,type ReviewedClassFeat} from './rules/imports/reviewedClassFeatOwnership';
import {ownsSpiritFamiliar} from './animistPractices';
import type { CharacterSheet, CompanionProfile } from '../types/pf2e';
import { normalizeRulesName } from './pf2eRulesCompendium';
import {ownedArchetypeGrant} from './rules/imports/archetypeGrants';
import {isDniFamiliarAbility} from './compendium/contentDni';
export function canPrepareMaskFreeze(owner:Pick<CharacterSheet,'level'|'feats'>){return !isDniFamiliarAbility('Mask Freeze')&&!!ownedArchetypeGrant({...owner,side:'pc'},'maskFamiliar');}

import { ALL_SKILLS } from './pf2eRules';

type SpecializedFamiliarRow={base:ReviewedClassFeat;enhanced?:ReviewedClassFeat;subtype:string;choices:number;enhancedChoices?:number;permanent:readonly string[]};
const specializedFamiliarRows:readonly SpecializedFamiliarRow[]=[
 {base:{source:'feats:IrR9DjX72s5RVCBs',name:'Undead Familiar',className:'necromancer',level:1},enhanced:{source:'feats:4aPFOrmMivmwyLUj',name:'Enhanced Undead Familiar',className:'necromancer',level:2},subtype:'Undead',choices:1,enhancedChoices:3,permanent:['Undead']},
 {base:{source:'feats:jabzOhd6ltoiQLpz',name:'Glyph Familiar',className:'runesmith',level:1},enhanced:{source:'feats:5NqVe7QureZyf6Yq',name:'Enhanced Glyph Familiar',className:'runesmith',level:2},subtype:'Glyph',choices:1,enhancedChoices:2,permanent:['Construct','Flier','Tough']},
 {base:{source:'feats:loC0wIyIrsG43Zrd',name:'Alchemical Familiar',className:'alchemist',level:1},subtype:'Alchemical',choices:2,permanent:['Construct']},
];
/** Permanent abilities are granted by the original owned class feat, not
 * daily choices or the familiar's editable display name. */
export function specializedFamiliarGrant(owner:Pick<CharacterSheet,'level'>&Partial<Pick<CharacterSheet,'className'|'feats'>>){
 const subject={...owner,side:'pc' as const};
 const leshy={source:'feats:7y1BCJLrdk9mKXlc',name:'Leshy Familiar',className:'druid',level:1};
 const child=grantedMulticlassFeatRecords(owner,leshy.source,leshy.name,leshy.className,leshy.level)[0];
 if(child?.extra==='Plant'||child?.extra==='Fungus'){
  const enhanced=['druid','wizard'].some(className=>ownsReviewedClassFeat(subject,{source:'feats:N7dTFxpjXGn4ddq8',name:'Enhanced Familiar',className,level:2},true));
  return {base:leshy,subtype:'Leshy',choices:2,permanent:[child.extra],selectable:enhanced?4:2};
 }
 const row=specializedFamiliarRows.find(r=>ownsReviewedClassFeat(subject,r.base,true));
 if(!row)return;
 return {...row,selectable:row.enhanced&&ownsReviewedClassFeat(subject,row.enhanced,true)?row.enhancedChoices!:row.choices};
}

export const familiarSkillChoices = ALL_SKILLS
  .filter(({key}) => key !== 'acrobatics' && key !== 'stealth')
  .map(({key,label}) => ({ key, name: `Skilled (${label})` }));

export const restorativeDiceAtLevel=(level:number)=>Math.max(1,Math.floor(level/2));

export const avoidanceChoices = (['fortitude','reflex','will'] as const).map(save => ({
  save, name: `Damage Avoidance (${save[0].toUpperCase()}${save.slice(1)})`,
}));
const damageTypes = ['Acid','Cold','Electricity','Fire','Poison','Sonic'];
export const resistanceChoices = damageTypes.flatMap((first,i) =>
  damageTypes.slice(i+1).map(second => ({
    name: `Resistance (${first}, ${second})`,
    types: [first.toLowerCase(),second.toLowerCase()],
  }))
);

export const elementalChoices=['Air','Earth','Fire','Metal','Water','Wood'].map(element=>({
 name:'Elemental ('+element+')',trait:element.toLowerCase(),
}));
const forms=['Dragon','Plant','Fungus','Construct','Undead','Elemental',...elementalChoices.map(c=>c.name)];
export const speedChoices=['Fast Movement','Fast Movement (Fly)','Fast Movement (Climb)'];
export function removeFamiliarChoice(chosen:readonly string[],name:string){
 const removeOpinion=name.startsWith('Skilled (')&&!familiarSkillChoices.some(c=>c.name!==name&&chosen.includes(c.name));
 return chosen.filter(n=>n!==name&&!(removeOpinion&&n==='Second Opinion')&&!(name==='Manual Dexterity'&&(n==='Lab Assistant'||n==='Item Delivery'))&&!(name==='Flier'&&n===speedChoices[1])&&!(name==='Climber'&&n===speedChoices[2])&&!(name==='Tough'&&n==='Construct')&&
   !(name.startsWith('Resistance (')&&(n==='Greater Resistance'||n==='Major Resistance'||n==='Elemental'||elementalChoices.some(c=>c.name===n))));
}

export function familiarAbilityAvailable(name:string, chosen:readonly string[], level:number) {
  if (name.startsWith('Damage Avoidance (')) return !avoidanceChoices.some(c => chosen.includes(c.name));
  const hasPair = resistanceChoices.some(choice => chosen.includes(choice.name));
  if(speedChoices.includes(name))return !chosen.some(a=>speedChoices.includes(a))&&
    (name===speedChoices[0]||chosen.includes(name===speedChoices[1]?'Flier':'Climber'));
  if(forms.includes(name)&&chosen.some(n=>forms.includes(n)))return false;
  if(name==='Second Opinion')return familiarSkillChoices.some(c=>chosen.includes(c.name));
  if(name==='Lab Assistant'||name==='Item Delivery')return chosen.includes('Manual Dexterity');
  if(name==='Construct')return chosen.includes('Tough');
  if(name==='Elemental'||elementalChoices.some(c=>c.name===name))return hasPair;
  if (name === 'Greater Resistance') return hasPair;
  if (name === 'Major Resistance') return level >= 8 && hasPair;
  return !name.startsWith('Resistance (') || !hasPair;
}

export const familiarStatAbilities={hp:'Tough',speed:'Fast Movement',vision:'Darkvision'} as const;
// Shared existing familiar ability projection; no resource expenditure or preparation changes.
export function applyFamiliarStats(fam: CompanionProfile, masterLevel: number): CompanionProfile {
  const base = fam.baseStats ?? { speedFt: fam.speedFt, vision: fam.vision, hpBonus: 0 };
  const inherent=specializedFamiliarRows.find(row=>row.base.source===fam.familiarGrantSourceId)?.permanent??[];
  const has = (n: string) => [...(fam.dailyAbilities ?? []),...inherent].some((a) => normalizeRulesName(a) === normalizeRulesName(n));
  const hpBonus = has(familiarStatAbilities.hp) ? 2 * Math.max(1, masterLevel) : 0;
  const maxHp = fam.maxHp - base.hpBonus + hpBonus;
  const speedFt = has(familiarStatAbilities.speed) ? Math.max(base.speedFt, 40) : base.speedFt;
  const vision = has(familiarStatAbilities.vision) ? 'darkvision' : base.vision;
  return { ...fam, baseStats: { speedFt: base.speedFt, vision: base.vision, hpBonus }, maxHp, ...(fam.currentHp===undefined?{}:{currentHp:Math.max(0,Math.min(maxHp,fam.currentHp))}), speedFt, vision };
}

/** The same owner-linked statistics used when creating a combat familiar.
 * The familiar's stored profile may contain older factory placeholders. */
export function familiarOwnerStatistics(fam:CompanionProfile,owner:Pick<CharacterSheet,'ac'|'saves'|'level'|'attributes'|'keyAbility'>&Partial<Pick<CharacterSheet,'className'|'feats'>>) {
 const check=owner.level+(owner.attributes?.[owner.keyAbility]??3);
 const grant=specializedFamiliarGrant(owner);
 const prepared = new Set([...(fam.dailyAbilities ?? []).filter(n=>!grant||!forms.some(f=>normalizeRulesName(f)===normalizeRulesName(n))),...(grant?.permanent??[])].map(normalizeRulesName));
 const skills: CompanionProfile['skills'] = {...fam.skills, acrobatics:check, stealth:check};
 for (const {key,name} of familiarSkillChoices) {
   if (prepared.has(normalizeRulesName(name))) skills[key] = check;
   else skills[key] ??= owner.level;
 }
 const pair = resistanceChoices.find(choice => prepared.has(normalizeRulesName(choice.name)));
 const half = Math.floor(owner.level / 2);
 const value = Math.max(1,half,prepared.has('greater resistance') ? 3+half : 0,
   owner.level >= 8 && prepared.has('major resistance') ? owner.level : 0);
 const fast=speedChoices.find(n=>prepared.has(normalizeRulesName(n)));
 const amphibious = prepared.has('amphibious');
 // Revalidate stored choices too. Contradictory forms grant no special defenses.
 const selected=forms.filter(n=>prepared.has(normalizeRulesName(n)));
 const form=selected.length===1?selected[0]:undefined;
 const element=pair&&elementalChoices.find(c=>c.name===form);
 const construct=form==='Construct'&&(prepared.has('tough')||grant?.subtype==='Alchemical');
 const undead=form==='Undead';
 const traits=element?['elemental',element.trait]:[construct?'construct':undead?'undead':
   form&&['Dragon','Plant','Fungus'].includes(form)?form.toLowerCase():'animal'];
 // The Rage of Elements abilities add a trait independently of Elemental's
 // type replacement. They do not grant that ability's immunity package.
 const elementalGift=(trait:string)=>prepared.has(normalizeRulesName('Elemental Familiar ('+trait+')'));
 for(const trait of ['earth','fire','metal']){
   if(elementalGift(trait)&&!traits.includes(trait))traits.push(trait);
 }
 const resistances=pair?.types.map(type=>({type,value}))??[];
 if(prepared.has('radiant')&&half>0)resistances.push({type:'void',value:half},{type:'evil',value:half});
 if(fam.subtype==='Spirit'&&ownsSpiritFamiliar(owner.className,owner.level,owner.feats??[]))traits.push('spirit');
 if(amphibious)traits.push('amphibious');
 const immunities=element?['bleed','paralyzed','poison','sleep',element.trait]:
   construct?['death-effects','disease','doomed','drained','fatigued','healing','nonlethal-attacks','paralyzed','poison','sickened','spirit','unconscious','vitality','void']:
   undead?(grant?.subtype==='Undead'?['bleed','death-effects','disease','mental','poison']:['death-effects','disease','poison','unconscious']):undefined;
 return {
   ac:owner.ac, saves:{...owner.saves}, perception:check, skills,
   maskFreeze:prepared.has('mask freeze')&&canPrepareMaskFreeze({level:owner.level,feats:owner.feats??[]}),
   spellDelivery: prepared.has('spell delivery'),
   leapDistanceFt: prepared.has('jet')?30:undefined,
   familiarLight: prepared.has('luminous')?'lit' as const:undefined,
   freeHands: prepared.has('manual dexterity')?2:0,
   labAssistant: prepared.has('manual dexterity')&&prepared.has('lab assistant'),
   valet:prepared.has('valet'),
   itemDelivery:prepared.has('manual dexterity')&&prepared.has('item delivery'),
   innateSurge:prepared.has('innate surge'),
   recallFamiliar: prepared.has('recall familiar'),
   extraVial: prepared.has('extra vial'),
   lifelink: prepared.has('lifelink'),
   aidChoices:fam.dailyAbilities??[],
   familiarSkilled:familiarSkillChoices.filter(c=>prepared.has(normalizeRulesName(c.name))).map(c=>c.key),
   medic: prepared.has('medic'),
   threatDisplay: prepared.has('threat display'),
   accompanist: prepared.has('accompanist'),
   familiarFocus: prepared.has('familiar focus'),
   restorativeFamiliarDice: prepared.has('restorative familiar') ? restorativeDiceAtLevel(owner.level) : undefined,
   independentFamiliar: prepared.has('independent') && !fam.isMount,
   damageAvoidance: avoidanceChoices.find(c => prepared.has(normalizeRulesName(c.name)))?.save,
   senseRanges: {
     scent: prepared.has('scent') ? 30 : undefined,
     wavesense: prepared.has('wavesense') ? 30 : undefined,
     tremorsense: prepared.has('tremorsense') ? 30 : undefined,
     lifesense: prepared.has('soul sight') ? 30 : undefined,
     echolocation: prepared.has('echolocation') ? 20 : undefined,
   },
   resistances:resistances.length?resistances:undefined,
   familiarFireLight:elementalGift('fire'),
   familiarEarthResistance:elementalGift('earth')&&half>0?half:undefined,
   familiarMetalResistance:elementalGift('metal')&&half>0?half:undefined,
   traits, immunities, voidHealing:undead,
   alternateSpeeds: {
     fly: prepared.has('flier') ? (fast===speedChoices[1]?40:25) : undefined,
     climb: prepared.has('climber') ? (fast===speedChoices[2]?40:25) : undefined,
     swim: amphibious ? fam.speedFt : undefined,
   },
 };
}

/** Restricted bonus choices have their own entitlement, not an extra generic slot. */
export const LESHY_SECRET_ABILITIES:readonly string[]=['Grasping Tendrils','Purify Air','Verdant Burst'];
export function leshySecretChoices(owner:Pick<CharacterSheet,'className'|'level'|'feats'|'spellcasters'>):string[]{
 if(!ownsReviewedClassFeat({...owner,side:'pc'},{source:'feats:baz18CdB13DVMHV9',name:'Leshy Familiar Secrets',className:'druid',level:4},true))return [];
 const ranked=(owner.spellcasters??[]).some(sc=>sc.castingType!=='innate'&&sc.castingSource!=='focus'&&sc.castingSource!=='items'&&Object.entries(sc.slotsMax??{}).some(([rank,count])=>Number(rank)>=2&&count>0));
 return LESHY_SECRET_ABILITIES.filter(name=>!isDniFamiliarAbility(name)&&(name!=='Verdant Burst'||ranked));
}
export function canAddFamiliarDailyChoice(owner:Pick<CharacterSheet,'className'|'level'|'feats'|'spellcasters'>,chosen:readonly string[],name:string,ordinaryLimit:number):boolean{
 const permanent=specializedFamiliarGrant(owner)?.permanent??[];
 if(isDniFamiliarAbility(name)||chosen.includes(name)||permanent.includes(name))return false;
 if(LESHY_SECRET_ABILITIES.includes(name))return leshySecretChoices(owner).includes(name)&&!chosen.some(n=>LESHY_SECRET_ABILITIES.includes(n));
 return chosen.filter(n=>!LESHY_SECRET_ABILITIES.includes(n)).length<ordinaryLimit&&familiarAbilityAvailable(name,[...chosen,...permanent],owner.level);
}
