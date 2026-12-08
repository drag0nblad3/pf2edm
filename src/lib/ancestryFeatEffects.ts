import {resolveVersatileChoices,VERSATILE_ATTACKS,type VersatileChoices} from './versatileHeritageChoices';
import { ancestryIdentity, matchesAncestryFeat } from './ancestryFeatSlots';
import { ALL_SKILLS } from './pf2eRules';
import { getClassWeaponRank, type WeaponProficiencyCategory } from './pf2eClassProgression';
import type { ImportedFeat, SkillKey, ProficiencyRank, AttributeKey, WeaponAttack, SpellcasterProfile, WeaponGroup, Combatant, GridTile, DegreeOfSuccess, DamageComponent } from '../types/pf2e';
import { heritageCantripOptions, resolveHeritageMagic, type HeritageMagicChoice } from './ancestryHeritageRules';
import { resolveSpellEntry } from './pf2eCompendium';
import type { NumericModifier } from './rules/resolution/modifiers';
import {exclusiveScopedEffect,replaceExclusiveScopedEffect,removeScopedSource} from './rules/effects/sourceScopedEffects';
import { normalizeRulesName, listCompendiumFeats, lookupCompendiumFeat } from './pf2eRulesCompendium';
/** Native builder grants require an assigned ancestry acquisition. No source
 * approval is inferred from a display name on an arbitrary imported sheet. */
export const hasNativeAncestryFeat=(feats:readonly ImportedFeat[],name:string)=>
  feats.some(f=>f.category==='Ancestry'&&!!f.slot&&normalizeRulesName(f.name)===normalizeRulesName(name));
/** A player-defined Lore subcategory; not a substitute for another ordinary skill.
 * Topic breadth is adjudicated by the GM. The chosen string is persisted on
 * the ancestry acquisition so advancement does not need a transient draft. */
export function normalizeObsessionLore(choice?:string):string|undefined{
 if(typeof choice!=='string')return undefined;
 const topic=choice.trim().replace(/\s+/g,' ').replace(/\s+Lore$/i,'').trim();
 if(!topic||topic.length>60||/^lore$/i.test(topic)||ALL_SKILLS.some(s=>normalizeRulesName(s.label)===normalizeRulesName(topic)||s.key===normalizeRulesName(topic)))return undefined;
 return topic+' Lore';
}
export function resolveGnomeObsession(feats:readonly ImportedFeat[],choice:string|undefined,existingLore:readonly string[]):string|undefined{
 if(!hasNativeAncestryFeat(feats,'Gnome Obsession'))return undefined;
 const name=normalizeObsessionLore(choice);
 return name&&!existingLore.some(l=>normalizeRulesName(l)===normalizeRulesName(name))?name:undefined;
}
/** Explicit opt-in Assurance result, excluding ability and other modifiers.
 * A live Lore check caller must choose this instead of rolling; it is not a
 * global minimum or a bonus to ordinary skill checks. */
export function gnomeObsessionAssurance(feats:readonly ImportedFeat[],lores:readonly {name:string;profRank:ProficiencyRank}[],level:number,topic:string):number|undefined{
 const name=normalizeObsessionLore(topic);
 const root=feats.find(f=>f.category==='Ancestry'&&!!f.slot&&normalizeRulesName(f.name)==='gnome obsession');
 const key=normalizeRulesName(name??'');
 if(!name||!root||normalizeRulesName(root.extra??'')!==key||!Number.isSafeInteger(level)||level<1||level>20)return undefined;
 if(!feats.some(f=>f.slot==='Gnome Obsession grant'&&normalizeRulesName(f.name)==='assurance'&&normalizeRulesName(f.extra??'')===key))return undefined;
 const lore=lores.find(l=>normalizeRulesName(l.name)===key);
 return lore&&[2,4,6,8].includes(lore.profRank)?10+level+lore.profRank:undefined;
}
const loreRows:readonly {feat:string;name:string;skills:readonly SkillKey[]}[]=[
  {feat:'Dwarven Lore',name:'Dwarf Lore',skills:['crafting','religion']},
  {feat:'Elven Lore',name:'Elf Lore',skills:['arcana','nature']},
  {feat:'Goblin Lore',name:'Goblin Lore',skills:['nature','stealth']},
  {feat:'Halfling Lore',name:'Halfling Lore',skills:['acrobatics','stealth']},
  {feat:'Orc Lore',name:'Orc Lore',skills:['athletics','survival']},
  {feat:'Catfolk Lore',name:'Catfolk Lore',skills:['acrobatics','survival']},
  {feat:'Kobold Lore',name:'Kobold Lore',skills:['stealth','thievery']},
  {feat:'Leshy Lore',name:'Leshy Lore',skills:['nature','stealth']},
  {feat:'Changeling Lore',name:'Hag Lore',skills:['deception','occultism']},
  {feat:'Vampire Lore',name:'Vampire Lore',skills:['religion','society']},
  {feat:'Dragon Lore',name:'Dragon Lore',skills:['diplomacy','intimidation']},
  {feat:'Duskwalker Lore',name:'Boneyard Lore',skills:['medicine','religion']},
];
export function ancestryLoreGrants(feats:readonly ImportedFeat[],level:number,int:number){
  const profRank:ProficiencyRank=level>=15?8:level>=7?6:level>=3?4:2;
  const rows=loreRows.filter(r=>hasNativeAncestryFeat(feats,r.feat)).map(r=>({...r,profRank,modifier:int+level+profRank}));
  const obsession=feats.find(f=>f.category==='Ancestry'&&!!f.slot&&normalizeRulesName(f.name)==='gnome obsession');
  const name=normalizeObsessionLore(obsession?.extra);
  if(name)rows.push({feat:'Gnome Obsession',name,skills:[],profRank,modifier:int+level+profRank});
  return rows;
}
export function ancestryTrainingPlan(base:Iterable<SkillKey>,heritage:readonly SkillKey[],feats:readonly ImportedFeat[],replaceableHeritage:readonly SkillKey[]=[]){
 const locked=new Set(base);
 // Only source-reviewed duplicate replacement grants increase the free budget.
 let replacements=0;
 for(const s of heritage){if(locked.has(s)&&replaceableHeritage.includes(s))replacements++;else locked.add(s);}
 const fallbackFeats:AncestryBonusGrant[]=[];
 for(const lore of ancestryLoreGrants(feats,1,0))for(const skill of lore.skills){
   if(locked.has(skill))replacements++;else locked.add(skill);
 }
 for(const row of ancestryTrainingRows){
   if(!hasNativeAncestryFeat(feats,row.feat))continue;
   if(!locked.has(row.skill))locked.add(row.skill);
   else if(row.feat==="Stonemason's Eye")fallbackFeats.push({name:'Specialty Crafting',category:'Skill',sourceFeat:row.feat,extra:'Stonemasonry'});
   else replacements++;
 }
 return {locked,replacements,fallbackFeats,extraNaturalSkillPicks:hasNativeAncestryFeat(feats,'Natural Skill')?2:0};
}
export function mergeAncestryLores(base:readonly {name:string;modifier:number;profRank:ProficiencyRank}[],feats:readonly ImportedFeat[],level:number,int:number){
 const out=base.map(l=>({...l}));
 if(hasNativeAncestryFeat(feats,'Hellspawn')&&!out.some(l=>normalizeRulesName(l.name)==='legal lore'))out.push({name:'Legal Lore',profRank:2,modifier:int+level+2});
 for(const grant of ancestryLoreGrants(feats,level,int)){
   const previous=out.find(l=>normalizeRulesName(l.name)===normalizeRulesName(grant.name));
   if(previous){if(previous.profRank<grant.profRank){previous.profRank=grant.profRank;previous.modifier=grant.modifier;}}
   else out.push({name:grant.name,profRank:grant.profRank,modifier:grant.modifier});
 }
 return out;
}
type StrikeSpec={id:string;name:string;die:number;type:string;traits:string[];range?:number;materials?:string[]};
const strikeRows:readonly {feats:readonly string[];strike:StrikeSpec;heritageTrait?:string}[]=[
 {feats:['Tusks (Orc)','Tusks'],strike:{id:'tusks',name:'Tusks',die:6,type:'piercing',traits:['finesse','unarmed']}},
 {feats:['Saber Teeth'],strike:{id:'saber-teeth',name:'Jaws',die:6,type:'piercing',traits:['unarmed']}},
 {feats:['Seedpod'],strike:{id:'seedpod',name:'Seedpod',die:4,type:'bludgeoning',traits:['manipulate','unarmed'],range:30}},
 {feats:['Hag Claws'],heritageTrait:'changeling',strike:{id:'hag-claws',name:'Claw',die:4,type:'slashing',traits:['agile','finesse','unarmed']}},
 {feats:['Slag May'],heritageTrait:'changeling',strike:{id:'slag-may-claw',name:'Claw',die:6,type:'slashing',traits:['grapple','unarmed'],materials:['cold-iron']}},
 {feats:['Fangs'],heritageTrait:'dhampir',strike:{id:'dhampir-fangs',name:'Fangs',die:6,type:'piercing',traits:['grapple','unarmed']}},
 {feats:['Tusks (Half-Orc)'],heritageTrait:'dromaar',strike:{id:'dromaar-tusks',name:'Jaws',die:6,type:'piercing',traits:['unarmed']}},
 {feats:['Smashing Tail'],heritageTrait:'nephilim',strike:{id:'nephilim-tail',name:'Tail',die:6,type:'bludgeoning',traits:['sweep','unarmed']}},
];
export function ancestryFeatWeapons(feats:readonly ImportedFeat[],level:number,mods:Record<AttributeKey,number>,rank:ProficiencyRank,spec:number,thief=false,ancestry='',heritage='',choices?:VersatileChoices):WeaponAttack[]{
 const selected=resolveVersatileChoices(heritage,feats,choices).choices;
 const chosen: {strike:StrikeSpec}[]=[];
 for(const [name,pick] of [['Draconic Aspect',selected.draconicAspect],['Bestial Manifestation',selected.bestialManifestation]] as const){const a=VERSATILE_ATTACKS[name].find(x=>x.name===pick);if(a)chosen.push({strike:{...a,id:name.toLowerCase().replace(/ /g,'-')+'-'+a.name.toLowerCase(),traits:[...a.traits]}});}
 return [...strikeRows.filter(r=>(!r.heritageTrait||matchesAncestryFeat([r.heritageTrait],ancestry,heritage))&&r.feats.some(n=>hasNativeAncestryFeat(feats,n))),...chosen].map(({strike:s})=>{
  const finesse=s.traits.includes('finesse'),attribute=s.range||finesse&&mods.dex>mods.str?'dex':'str';
  return {id:'ancestry-feat-'+s.id,name:s.name,group:s.range?'other':'brawling',weaponCategory:'unarmed',attackBonus:mods[attribute]+(rank?level+rank:0),attackAttribute:attribute,
   potency:0,striking:0,damageSourceInventory:{materials:s.materials??[],propertyRunesKnown:true},handsRequired:0,attackHands:0,
   damageDice:1,damageDie:s.die,damageBonus:(s.range?0:thief&&finesse?mods.dex:mods.str)+spec,damageType:s.type,
   propertyRunes:[],isRanged:!!s.range,rangeIncrementFt:s.range,reachFt:5,reload:0,loaded:true,traits:[...s.traits]};
 });
}

/** A first-level General Training choice grants a separate feat. Restrict this
 * first port to common feats with no published prerequisites; choices needing
 * chronological skill/ability/feat proof remain GM-adjudicated. */
export function generalTrainingOptions(owned:readonly string[]){
 const keys=new Set(owned.map(normalizeRulesName));
 return listCompendiumFeats(f=>f.l===1&&f.t.includes('general')&&!f.t.includes('archetype')&&
   !f.pre&&(!f.ra||f.ra==='common')&&!keys.has(normalizeRulesName(f.n))).sort((a,b)=>a.n.localeCompare(b.n));
}
export function resolveGeneralTraining(feats:readonly ImportedFeat[],choice?:string){
 if(!hasNativeAncestryFeat(feats,'General Training')||!choice)return undefined;
 const hit=lookupCompendiumFeat(choice);
 return hit&&generalTrainingOptions(feats.map(f=>f.name)).some(f=>f.n===hit.n)?hit:undefined;
}
export const ancestryMagicFeats=['Otherworldly Magic','First World Magic'] as const;
export type AncestryMagicFeat=typeof ancestryMagicFeats[number];
export type AncestryMagicChoices=Partial<Record<AncestryMagicFeat,string>>;
export function ancestryFeatMagicTradition(feat:AncestryMagicFeat,ancestry:string,heritage:string,heritageChoice?:HeritageMagicChoice){
 if(feat==='Otherworldly Magic')return 'arcane' as const;
 const wellspring=heritage==='Wellspring Gnome'?resolveHeritageMagic(ancestry,heritage,heritageChoice):undefined;
 return wellspring?.required&&wellspring.complete?wellspring.tradition:'primal' as const;
}
export function ancestryFeatCantripOptions(feat:AncestryMagicFeat,ancestry:string,heritage:string,heritageChoice?:HeritageMagicChoice){
 return heritageCantripOptions(ancestryFeatMagicTradition(feat,ancestry,heritage,heritageChoice));
}
export function ancestryFeatInnateCasters(feats:readonly ImportedFeat[],ancestry:string,heritage:string,choices:AncestryMagicChoices|undefined,heritageChoice:HeritageMagicChoice|undefined,level:number,cha:number,rank:ProficiencyRank):SpellcasterProfile[]{
 const fixed=[{feat:'Moon May',spell:'Guidance'},{feat:'Virga May',spell:'Electric Arc'}].filter(r=>ancestryIdentity(heritage)==='changeling'&&hasNativeAncestryFeat(feats,r.feat)).map(r=>({name:r.feat+' (Innate)',tradition:'occult' as const,castingType:'innate' as const,ability:'cha' as const,attackBonus:level+Math.max(2,rank)+cha,spellDC:10+level+Math.max(2,rank)+cha,slotsMax:{},slotsUsed:{},spells:[resolveSpellEntry(r.spell,0,'occult',level,false,true)]}));
 return [...fixed,...ancestryMagicFeats.flatMap(feat=>{
   if(!hasNativeAncestryFeat(feats,feat))return [];
   const tradition=ancestryFeatMagicTradition(feat,ancestry,heritage,heritageChoice);
   const choice=ancestryFeatCantripOptions(feat,ancestry,heritage,heritageChoice).find(s=>normalizeRulesName(s.n)===normalizeRulesName(choices?.[feat]??''));
   if(!choice)return [];
   const attackBonus=level+Math.max(2,rank)+cha;
   return [{name:feat+' (Innate)',tradition,castingType:'innate' as const,ability:'cha' as const,attackBonus,spellDC:10+attackBonus,slotsMax:{},slotsUsed:{},spells:[resolveSpellEntry(choice.n,0,tradition,level,false,true)]}];
 })];
}

/** Reviewed native weapon familiarity, limited to actual granted feats.
 * The listed familiar weapons are the named exceptions to the ancestry-trait
 * rule. Access/rarity and level-five critical specialization are separate. */
const familiarityRows:readonly {feat:string;trait:string;names:readonly string[]}[]=[
 {feat:'Elven Weapon Familiarity',trait:'elf',names:['longbow','composite longbow','rapier','shortbow','composite shortbow']},
 {feat:'Dwarven Weapon Familiarity',trait:'dwarf',names:['battle axe','battleaxe','pick','warhammer']},
 {feat:'Gnome Weapon Familiarity',trait:'gnome',names:['glaive','kukri']},
 {feat:'Goblin Weapon Familiarity',trait:'goblin',names:[]},
 {feat:'Halfling Weapon Familiarity',trait:'halfling',names:['sling','shortsword']},
 {feat:'Orc Weapon Familiarity',trait:'orc',names:['falchion','greataxe']},
 {feat:'Catfolk Weapon Familiarity',trait:'catfolk',names:['kama','kukri','scimitar','sickle']},
 {feat:'Kobold Weapon Familiarity',trait:'kobold',names:['greatpick','light pick','pick']},
 {feat:'Duskwalker Weapon Familiarity',trait:'duskwalker',names:['bo staff','longbow','composite longbow','scythe','staff']},
];
type FamiliarWeapon={name:string;category:WeaponProficiencyCategory;group:WeaponGroup;traits:readonly string[]};
export function nativeFamiliarCategory(weapon:FamiliarWeapon,feats:readonly ImportedFeat[]):WeaponProficiencyCategory{
 const name=normalizeRulesName(weapon.name).replace(/^\+\d+\s+/,'').replace(/^(?:major |greater )?striking /,'');
 const traits=new Set(weapon.traits.map(normalizeRulesName));
 const match=familiarityRows.some(row=>hasNativeAncestryFeat(feats,row.feat)&&(row.names.includes(name)||traits.has(row.trait)));
 return !match?weapon.category:weapon.category==='advanced'?'martial':weapon.category==='martial'?'simple':weapon.category;
}
export function nativeAncestryWeaponRank(className:string,level:number,weapon:FamiliarWeapon,feats:readonly ImportedFeat[],selectedGroup?:WeaponGroup,subclass?:string):ProficiencyRank{
 const base=getClassWeaponRank(className,level,weapon.category,weapon.group,selectedGroup,subclass);
 const familiar=getClassWeaponRank(className,level,nativeFamiliarCategory(weapon,feats),weapon.group,selectedGroup,subclass);
 return Math.max(base,familiar) as ProficiencyRank;
}

export interface AncestrySkillChoices {
 heritageSkillChoice?:SkillKey;
 naturalSkillChoices?:readonly SkillKey[];
}
/** Separate recorded choices from ordinary class/background/free training.
 * Every grant must train a distinct, currently untrained skill. A free pick
 * can be reassigned to the ancestry grant, freeing the original budget. */
export function resolveAncestrySkillChoices(ancestry:string,heritage:string,base:ReadonlySet<SkillKey>,feats:readonly ImportedFeat[],choices:AncestrySkillChoices){
 const legal=new Set(ALL_SKILLS.map(s=>s.key)),locked=new Set(base);
 const skilled=ancestryIdentity(ancestry)==='human'&&ancestryIdentity(heritage)==='skilled human';
 const natural=hasNativeAncestryFeat(feats,'Natural Skill');
 const available=(excluding:ReadonlySet<SkillKey>)=>ALL_SKILLS.filter(s=>!excluding.has(s.key));
 const heritageOptions=available(locked);
 const take=(s:SkillKey|undefined)=>{if(!s||!legal.has(s)||locked.has(s))return undefined;locked.add(s);return s;};
 const heritageChoice=skilled?take(choices.heritageSkillChoice):undefined;
 const naturalOptions=available(locked);
 const naturalChoices:SkillKey[]=[];
 if(natural)for(const key of choices.naturalSkillChoices??[]){if(naturalChoices.length>=2)break;const picked=take(key);if(picked)naturalChoices.push(picked);}
 return {locked,skilled,natural,heritageOptions,naturalOptions,heritageChoice,naturalChoices,
  complete:(!skilled||!!heritageChoice)&&(!natural||naturalChoices.length===2)};
}

/** Require the native ancestry acquisition and its legal ancestry identity. */
export function hasDwarfFeat(actor:Pick<Combatant,'side'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'feats'>,name:string):boolean{
 return actor.side==='pc'&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat(['dwarf'],actor.playerAncestry,actor.playerHeritage)&&hasNativeAncestryFeat(actor.feats??[],name);
}
export function ancestryFrightenedReduction(actor:Combatant):number{
 return hasDwarfFeat(actor,'Dwarven Doughtiness')?2:1;
}
/** Unburdened Iron reduces ONE nonarmor speed penalty by at most 5 ft.
 * For the currently modeled penalties select the largest; ties are harmless.
 * Armor Speed reduction is not currently modeled in the native builder. */
export function ancestrySpeedPenalties(actor:Combatant,penalties:readonly number[]):number{
 const valid=penalties.map(p=>Math.max(0,p));
 return valid.reduce((n,p)=>n+p,0)-(hasDwarfFeat(actor,'Unburdened Iron')?Math.min(5,Math.max(0,...valid)):0);
}

/** Level-one ancestry effect helpers restored after a reconciliation dropped
 * their definitions but retained the resolver imports. Native, slotted feats
 * and exact ancestry identity only; opaque imported bonuses are not inferred. */
type AncestryActor = Partial<Pick<Combatant,'id'|'side'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'feats'|'level'|'masterCombatantId'|'heldWeaponHands'|'sourceScopedEffects'>>;
export function ownsAncestryFeat(actor:AncestryActor,trait:string,name:string):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&
  !!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat([trait],actor.playerAncestry,actor.playerHeritage)&&
  !!actor.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.level<=(actor.level??0)&&normalizeRulesName(f.name)===normalizeRulesName(name));
}
type AncestryBonusGrant={name:string;category:'Skill'|'General';sourceFeat:string;extra?:string};
const ancestryTrainingRows:readonly {feat:string;skill:SkillKey}[]=[
 {feat:'Well-Met Traveler',skill:'diplomacy'},
 {feat:'Snare Setter',skill:'crafting'},
 {feat:"Stonemason's Eye",skill:'crafting'},
 {feat:'Childlike Plant',skill:'deception'},
 {feat:'Prairie Rider',skill:'nature'},
 {feat:'Bouncy Goblin',skill:'acrobatics'},
 {feat:'Extra Squishy',skill:'acrobatics'},
 {feat:'Eye for Treasure',skill:'crafting'},
 {feat:'Earned Glory',skill:'performance'},
 {feat:'Round Ears',skill:'deception'},
 {feat:'Sociable',skill:'diplomacy'},
 {feat:'Overlooked Mastermind',skill:'deception'},
 {feat:'Ru-shi',skill:'society'},
 {feat:'Svetocher',skill:'diplomacy'},
 {feat:'Angelkin',skill:'society'},
 {feat:'Battleblooded',skill:'intimidation'},
 {feat:'Beastbrood',skill:'society'},
 {feat:'Hellspawn',skill:'deception'},
 {feat:'Idyllkin',skill:'nature'},
 {feat:'Riftmarked',skill:'occultism'},
 {feat:'Arcane Dragonblood',skill:'arcana'},
 {feat:'Divine Dragonblood',skill:'religion'},
 {feat:'Occult Dragonblood',skill:'occultism'},
 {feat:'Primal Dragonblood',skill:'nature'},
 {feat:"Nosoi's Mask",skill:'intimidation'},
];
const ancestryFixedBonusGrants:readonly AncestryBonusGrant[]=[
 {name:'Hobnobber',category:'Skill',sourceFeat:'Well-Met Traveler'},
 {name:'Snare Crafting',category:'Skill',sourceFeat:'Snare Setter'},
 {name:'Shameless Request',category:'Skill',sourceFeat:'Harmlessly Cute'},
 {name:'Ride',category:'General',sourceFeat:'Rough Rider'},
 {name:"Crafter's Appraisal",category:'Skill',sourceFeat:'Eye for Treasure'},
 {name:'Quick Squeeze',category:'Skill',sourceFeat:'Slither'},
 {name:'Impressive Performance',category:'Skill',sourceFeat:'Earned Glory'},
 {name:'Hobnobber',category:'Skill',sourceFeat:'Sociable'},
 {name:'Charming Liar',category:'Skill',sourceFeat:'Callow May'},
 {name:'Lie to Me',category:'Skill',sourceFeat:'Veil May'},
 {name:'Eye for Numbers',category:'Skill',sourceFeat:'Ru-shi'},
 {name:'Intimidating Glare',category:'Skill',sourceFeat:'Battleblooded'},
 {name:'Courtly Graces',category:'Skill',sourceFeat:'Beastbrood'},
 {name:'Lie to Me',category:'Skill',sourceFeat:'Hellspawn'},
 {name:'Natural Medicine',category:'Skill',sourceFeat:'Idyllkin'},
 {name:'Oddity Identification',category:'Skill',sourceFeat:'Riftmarked'},
 {name:'Arcane Sense',category:'Skill',sourceFeat:'Arcane Dragonblood'},
 {name:'Oddity Identification',category:'Skill',sourceFeat:'Occult Dragonblood'},
 {name:'Combat Climber',category:'Skill',sourceFeat:'Summiting Dragonblood'},
 {name:'Intimidating Glare',category:'Skill',sourceFeat:"Nosoi's Mask"},
 {name:'Fast Recovery',category:'General',sourceFeat:'Shackleborn'},
 {name:'Diehard',category:'General',sourceFeat:'Grimspawn'},
 {name:'Multilingual',category:'Skill',sourceFeat:'Angelkin'},
 {name:'Steady Balance',category:'Skill',sourceFeat:'Vestigial Wings'},
 {name:'Cat Fall',category:'Skill',sourceFeat:'Vestigial Wings'},
];
export function ancestryFeatBonusGrants(feats:readonly ImportedFeat[],fallbackFeats:readonly AncestryBonusGrant[]=[]):AncestryBonusGrant[]{
 return [...ancestryFixedBonusGrants,...fallbackFeats].filter(g=>hasNativeAncestryFeat(feats,g.sourceFeat)).map(g=>({...g}));
}
export function stepDamageDie(die:number,step:number):number{
 const steps=[4,6,8,10,12],i=steps.indexOf(die);
 return i<0||!Number.isInteger(step)?die:steps[Math.min(steps.length-1,Math.max(0,i+step))];
}
export function titanSlingerApplies(actor:AncestryActor,target:Pick<Combatant,'size'>,weapon:Pick<WeaponAttack,'group'>):boolean{
 return ownsAncestryFeat(actor,'halfling','Titan Slinger')&&weapon.group==='sling'&&['Large','Huge','Gargantuan'].includes(target.size??'');
}
type GraspWeapon=Pick<WeaponAttack,'id'|'isRanged'|'handsRequired'|'damageDie'|'reachFt'|'traits'>;
export function graspingReachWeaponEligible(actor:AncestryActor,weapon:GraspWeapon):boolean{
 return ownsGraspingReach(actor)&&!weapon.isRanged&&weapon.handsRequired===2&&
  actor.heldWeaponHands?.[weapon.id]===2&&weapon.damageDie>=6&&weapon.reachFt<=5&&
  !weapon.traits.some(t=>normalizeRulesName(t)==='reach');
}
export const GRASPING_REACH_SOURCE='feats:weYZzyMmlCIC2TZt';
const graspingModePrefix='equipment:weapon-mode:';
export function ownsGraspingReach(actor:AncestryActor):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&
  !!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat(['leshy'],actor.playerAncestry,actor.playerHeritage)&&
  !!actor.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.level<=(actor.level??0)&&
  (f.sourceLink?f.sourceLink.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&
    f.sourceLink.documentId===GRASPING_REACH_SOURCE&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===GRASPING_REACH_SOURCE):
    f.publishedFeatSourceId?f.publishedFeatSourceId===GRASPING_REACH_SOURCE:f.id===GRASPING_REACH_SOURCE||'feats:'+f.id===GRASPING_REACH_SOURCE));
}
function checkedGraspingSelection(actor:AncestryActor):string|undefined{
 if(!actor.id)return;
 const row=exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,GRASPING_REACH_SOURCE);
 if(!row)return;
 if(row.targetId!==actor.id||row.duration.kind!=='until-removed'||!row.option.startsWith(graspingModePrefix)||
   !row.option.slice(graspingModePrefix.length))throw Error('Invalid weapon mode selection');
 return row.option.slice(graspingModePrefix.length);
}
export function graspingReachSelection(actor:AncestryActor):string|undefined{
 try{return checkedGraspingSelection(actor);}catch{return undefined;}
}
export function graspingReachActive(actor:AncestryActor,weapon:GraspWeapon):boolean{
 return graspingReachSelection(actor)===weapon.id&&graspingReachWeaponEligible(actor,weapon);
}
export function selectGraspingReachWeapon(actor:Combatant,weaponId?:string):Combatant{
 if(!ownsGraspingReach(actor))throw Error('Unowned weapon mode source');
 checkedGraspingSelection(actor);
 if(weaponId!==undefined&&!actor.weapons.some(w=>w.id===weaponId&&graspingReachWeaponEligible(actor,w)))throw Error('Invalid selected weapon');
 const sourceScopedEffects=replaceExclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,GRASPING_REACH_SOURCE,
  weaponId===undefined?undefined:{targetId:actor.id,option:graspingModePrefix+weaponId,duration:{kind:'until-removed'}});
 return {...actor,sourceScopedEffects,graspingReachWeaponId:undefined};
}
export function reconcileGraspingReach(actor:Combatant):Combatant{
 const selected=graspingReachSelection(actor),hasMode=actor.sourceScopedEffects?.some(e=>e.ownerId===actor.id&&e.sourceId===GRASPING_REACH_SOURCE);
 if(!hasMode&&!actor.graspingReachWeaponId)return actor;
 if(selected&&actor.weapons.some(w=>w.id===selected&&graspingReachWeaponEligible(actor,w)))return actor.graspingReachWeaponId?{...actor,graspingReachWeaponId:undefined}:actor;
 return {...actor,graspingReachWeaponId:undefined,sourceScopedEffects:removeScopedSource(actor.sourceScopedEffects??[],actor.id,GRASPING_REACH_SOURCE)};
}
export function verySneakyMaxDistance(actor:AncestryActor,speed:number):number{
 const base=Math.max(0,Math.floor(speed/10)*5);
 return ownsAncestryFeat(actor,'goblin','Very Sneaky')?Math.min(speed,base+5):base;
}
/** Only explicitly authored terrain causes qualify. A forest/mountain map
 * theme alone does not establish what made an individual square difficult.
 * Remaster Woodland Elf only changes Climb speed and Take Cover, so it does
 * not ignore difficult terrain. */
export function ignoresAncestryTerrain(actor:AncestryActor,tile:GridTile|undefined):boolean{
 if(tile?.terrain!=='difficult')return false;
 const cause=tile.ancestryTerrainCause;
 const wildwood=actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&
  ancestryIdentity(actor.playerAncestry??'')==='halfling'&&ancestryIdentity(actor.playerHeritage??'')==='wildwood halfling';
 return (wildwood&&cause==='foliage')||(ownsAncestryFeat(actor,'dwarf','Rock Runner')&&cause==='stone');
}
export function burnItAlchemicalFireBonus(actor:AncestryActor,weapon:Pick<WeaponAttack,'damageType'|'traits'>,itemLevel?:number):number{
 if(!ownsAncestryFeat(actor,'goblin','Burn It!')||weapon.damageType.toLowerCase()!=='fire'||!weapon.traits.some(t=>normalizeRulesName(t)==='alchemical'))return 0;
 // Item level, not character level. The minimum is safe if an old import has
 // no item-level provenance; higher item-level scaling needs that provenance.
 const level=typeof itemLevel==='number'&&Number.isSafeInteger(itemLevel)&&itemLevel>=0?itemLevel:0;
 return Math.max(1,Math.floor(level/4));
}
export function applyBurnItPersistentFire<T extends Pick<DamageComponent,'formula'|'type'>>(actor:AncestryActor,packets:readonly T[]):T[]{
 const eligible=ownsAncestryFeat(actor,'goblin','Burn It!');
 return packets.map(p=>eligible&&p.type.toLowerCase()==='fire'?{...p,formula:p.formula+'+1'}:{...p});
}
const hasTrait=(traits:readonly string[]|undefined,trait:string)=>traits?.some(t=>normalizeRulesName(t)===trait)===true;
export function ancestryFeatSaveDegree(actor:AncestryActor,degree:DegreeOfSuccess,traits?:readonly string[]):DegreeOfSuccess{
 if(ownsAncestryFeat(actor,'kobold',"Dragon's Presence")&&ancestryIdentity(actor.playerHeritage??'')==='dragonscaled kobold'&&hasTrait(traits,'fear')){
  if(degree==='success')return 'criticalSuccess';
  if(degree==='failure')return 'criticalFailure';
 }
 if(ownsAncestryFeat(actor,'elf','Unwavering Mien')&&hasTrait(traits,'sleep')){
  if(degree==='criticalFailure')return 'failure';
  if(degree==='failure')return 'success';
  if(degree==='success')return 'criticalSuccess';
 }
 if(degree==='success'&&((hasTrait(traits,'emotion')&&(ownsAncestryFeat(actor,'nephilim','Lawbringer')||ownsAncestryFeat(actor,'nephilim','Irrepressible (Nephilim)')||ownsAncestryFeat(actor,'dhampir','Adhyabhau')))))return 'criticalSuccess';
 return degree;
}
export function unwaveringMienDuration(actor:AncestryActor,rounds:number,traits?:readonly string[]):number{
 return rounds>=2&&ownsAncestryFeat(actor,'elf','Unwavering Mien')&&hasTrait(traits,'mental')?rounds-1:rounds;
}
export function feyFellowshipModifiers(actor:AncestryActor,originTraits?:readonly string[]):NumericModifier[]{
 return ownsAncestryFeat(actor,'gnome','Fey Fellowship')&&hasTrait(originTraits,'fey')?[{source:'Fey Fellowship',type:'circumstance',value:2}]:[];
}
/** Only actual checks against explicitly identified sources or effects.
 * A creature's traits and the traits of its current effect are distinct. */
export function ancestrySourceCheckModifiers(actor:AncestryActor,originTraits?:readonly string[]):NumericModifier[]{
 const candidates=feyFellowshipModifiers(actor,originTraits);
 if(ownsAncestryFeat(actor,'kobold','Draconic Sycophant')&&hasTrait(originTraits,'dragon'))
   candidates.push({source:'Draconic Sycophant',type:'circumstance',value:2});
 return candidates;
}
export function ancestryIllusionModifiers(actor:AncestryActor,statistic:'perception'|'will'|'fortitude'|'reflex',effectTraits?:readonly string[]):NumericModifier[]{
 return (statistic==='perception'||statistic==='will')&&ownsAncestryFeat(actor,'gnome','Illusion Sense')&&hasTrait(effectTraits,'illusion')
   ?[{source:'Illusion Sense',type:'circumstance',value:1}]:[];
}
export function dragonsPresenceDemoralizeModifier(actor:AncestryActor,target:Pick<Combatant,'level'>):NumericModifier|undefined{
 return ownsAncestryFeat(actor,'kobold',"Dragon's Presence")&&ancestryIdentity(actor.playerHeritage??'')==='dragonscaled kobold'&&target.level<=(actor.level??0)
  ?{source:"Dragon's Presence",type:'circumstance',value:1}:undefined;
}
export function harmlesslyCuteInitiativeModifier(actor:AncestryActor,skill:string):NumericModifier|undefined{
 return ownsAncestryFeat(actor,'leshy','Harmlessly Cute')&&normalizeRulesName(skill)==='deception'?{source:'Harmlessly Cute',type:'circumstance',value:1}:undefined;
}

/** Scoped versatile feat save candidates; caller provides actual save/effect traits. */
export function versatileFeatSaveModifiers(actor:AncestryActor,save:'fortitude'|'reflex'|'will',traits?:readonly string[]):NumericModifier[]{
 const rows=[{trait:'changeling',name:'Dream May',value:2,traits:['sleep','dream']},{trait:'dhampir',name:'Cel Rau',value:1,traits:['darkness','light','shadow']},{trait:'dhampir',name:'Adhyabhau',value:1,traits:['emotion'],save:'will'},{trait:'nephilim',name:'Emberkin',value:1,traits:['fire']},{trait:'nephilim',name:'Lawbringer',value:1,traits:['emotion']},{trait:'nephilim',name:'Plumekith',value:2,traits:['air']}];
 return rows.filter(r=>(!r.save||r.save===save)&&r.traits.some(t=>hasTrait(traits,t))&&ownsAncestryFeat(actor,r.trait,r.name)).map(r=>({source:r.name,type:'circumstance',value:r.value}));
}

/** Fixed lineage language grants, not elective Multilingual choices. */
export function versatileFeatLanguages(feats:readonly ImportedFeat[],heritage:string):string[]{
 if(ancestryIdentity(heritage)!=='nephilim')return [];
 return [...(hasNativeAncestryFeat(feats,'Angelkin')?['Empyrean']:[]),...(hasNativeAncestryFeat(feats,'Idyllkin')?['Fey']:[])];
}
