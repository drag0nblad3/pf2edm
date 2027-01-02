import {validApparitions} from './animistApparitions';
import {nativeEidolonPreset} from './companionPresets';
import {dragonEidolonSkills,dragonEidolonTradition,type DragonBreathChoice} from './rules/integration/eidolonBreathChoice';
import {validTaggedConstructionChoices,taggedStartingSkills} from './taggedClassChoices';
import { rogueRacketName } from './rules/integration/sneakAttack';
import {
  AttributeKey,
  ProficiencyRank,
  SkillKey,
  SpellEntry,
} from '../types/pf2e';
import { witchPatron } from './rules/integration/witchPatrons';
import { ALL_SKILLS } from './pf2eRules';
import { swashbucklerStyleSkill } from './playerRules';
import { auditClassFeatSlots, druidOrder } from './classFeatSlots';
import { sorcererBloodline } from './rules/spellcasting/sorcererAcquisition';
import { COMMANDERS_COMPANION_SOURCE } from "./pf2eCompanions";
import {isDniFeat} from "./compendium/contentDni";
import { lookupCompendiumFeat, listCompendiumSpells } from './pf2eRulesCompendium';
import { canonicalFeatName } from './rulesFilter';
import { validAncestryBoosts } from './ancestryFeatSlots';
import { ORACLE_MYSTERIES, oracleMysteryName } from './oracleClass';
import { alchemistResearchField, commonFormulas, defaultFormulaBook, formulaBookBudget, formulaFamily } from './alchemistClass';
import type { ClassOption } from '../data/characterBuilder/types';
import { BUILDER_ANCESTRIES } from '../data/characterBuilder/ancestries';
import {selectedChampionDeity} from './rules/progression/championDeity';
import { BUILDER_BACKGROUNDS, backgroundBoosts, resolveBuilderBackground } from '../data/characterBuilder/backgrounds';
import { BUILDER_CLASSES } from '../data/characterBuilder/classes';
import { SPELL_POOL_BY_TRADITION } from '../data/characterBuilder/spellPools';

import type { CharacterBuilderDraft } from './characterBuilderDraft';
import type { BuilderIssue } from './characterBuilderSteps';
import {gunslingerWay} from './gunslingerWays';

/** Recommended oracle signature spells: the first known non-cantrip of each rank. */
export function defaultOracleSignatures(spells:readonly SpellEntry[],level:number):Record<number,string>{
 const out:Record<number,string>={};
 for(let rank=1;rank<=Math.ceil(level/2);rank++){const s=spells.find(x=>x.rank===rank&&!x.isCantrip);if(s)out[rank]=s.name;}
 return out;
}
/** The alchemist's formula book: the research field's two formulas plus chosen ones, within budget.
 * Alchemist Dedication: Alchemical Crafting's 4 common formulas plus 4 more (feats:CJMkxlxHiHZQYDCz). */
export function alchemistFormulaBook(draft:Pick<CharacterBuilderDraft,'className'|'subclassName'|'level'|'alchemistFormulas'>,dedication=false):string[]{
 const field=draft.className==='Alchemist'?alchemistResearchField(draft.subclassName):undefined;
 if(!field){
  if(!dedication)return [];
  const fallback=defaultFormulaBook('Bomber',1);
  return [...new Set((draft.alchemistFormulas??[...fallback.field,...fallback.chosen]).map(formulaFamily))].slice(0,8);
 }
 const defaults=defaultFormulaBook(field,draft.level);
 const chosen=(draft.alchemistFormulas??defaults.chosen).map(formulaFamily).filter(f=>!defaults.field.includes(f));
 return [...new Set([...defaults.field,...chosen])].slice(0,defaults.field.length+formulaBookBudget(draft.level).chosen);
}

/** The fixed and chosen parts of a new alchemist's formula book, and what else it can hold. */
export function alchemistBookChoices(draft:Pick<CharacterBuilderDraft,'className'|'subclassName'|'level'|'alchemistFormulas'>){
 const field=draft.className==='Alchemist'?alchemistResearchField(draft.subclassName):undefined;
 const fixed=field?defaultFormulaBook(field,draft.level).field:[],budget=field?formulaBookBudget(draft.level).chosen:8;
 const chosen=alchemistFormulaBook(draft,!field).filter(f=>!fixed.includes(f));
 const options=commonFormulas('any',field?draft.level:1).filter((r,i,all)=>{const f=formulaFamily(r.n);
  return !fixed.includes(f)&&!chosen.includes(f)&&all.findIndex(o=>formulaFamily(o.n)===f)===i;});
 return {fixed,budget,chosen,options};
}
export function alchemistBookRoom(draft:Pick<CharacterBuilderDraft,'className'|'subclassName'|'level'|'alchemistFormulas'>,sheet:{formulaBook?:string[]}):number{
 if(!sheet.formulaBook?.length&&!draft.alchemistFormulas)return 0;
 const {budget,chosen}=alchemistBookChoices(draft);
 return Math.max(0,budget-chosen.length);
}

export const ROGUE_MASTERMIND_SKILLS=['arcana','nature','occultism','religion'] as const;
export function rogueKeyAbilities(subclass:string):AttributeKey[]{
 switch(rogueRacketName(subclass)){
  case 'ruffian':return ['dex','str'];
  case 'scoundrel':return ['dex','cha'];
  case 'mastermind':return ['dex','int'];
  default:return ['dex'];
 }
}
export function builderKeyAbility(draft:CharacterBuilderDraft):AttributeKey{
 return draft.className==='Rogue'&&!rogueKeyAbilities(draft.subclassName).includes(draft.keyAbility)?'dex':draft.keyAbility;
}
export function builderLockedSkillGrants(draft:CharacterBuilderDraft):SkillKey[]{
 const cls=BUILDER_CLASSES.find(c=>c.name===draft.className)??BUILDER_CLASSES[0];
 const bg = resolveBuilderBackground(draft);
 let racketSkills:SkillKey[]=[];
 if(cls.name==='Rogue')switch(rogueRacketName(draft.subclassName)){
  case 'thief':racketSkills=['thievery'];break;
  case 'ruffian':racketSkills=['intimidation'];break;
  case 'scoundrel':racketSkills=['deception','diplomacy'];break;
  case 'mastermind':racketSkills=['society',draft.rogueMastermindSkill&&ROGUE_MASTERMIND_SKILLS.includes(draft.rogueMastermindSkill)?draft.rogueMastermindSkill:'arcana'];break;
 }
 const order=druidOrder(cls.name,draft.subclassName);
 const method=investigatorMethodologySkill(cls.name,draft.subclassName,draft.investigatorMethodologySkill);
 const way=gunslingerWay(cls.name,draft.subclassName);
 const deity=selectedChampionDeity(cls.name,draft.subclassName,draft.championDeity);
 const preset=cls.name==='Summoner'?nativeEidolonPreset(draft.subclassName):undefined;
 const fixedSkills=cls.name==='Summoner'?(preset?.subtype==='Dragon Eidolon'?['intimidation',dragonEidolonSkills[dragonEidolonTradition(draft.dragonBreathChoice)]] as SkillKey[]:preset?.summonerSkills??[]):cls.autoSkills;
 return [...fixedSkills,...(deity?[deity.skill]:[]),...(draft.taggedClassChoices?.length?taggedStartingSkills(cls.name,draft.taggedClassChoices):way?[way.skill]:[]),...(method?[method]:[]),...(order?[order.skill]:[]),...racketSkills,...swashbucklerStyleSkill(cls.name,draft.subclassName),...(sorcererBloodline(cls.name,draft.subclassName)?.skills ?? []),...(cls.name==='Witch'?[witchPatron(draft.subclassName)?.skill].filter((k):k is SkillKey=>!!k):[]),...(cls.name==='Oracle'&&oracleMysteryName(draft.subclassName)?[ORACLE_MYSTERIES[oracleMysteryName(draft.subclassName)!].skill]:[]),...bg.trainedSkills];
}
export function builderLockedSkills(draft:CharacterBuilderDraft):Set<SkillKey>{
 return new Set(builderLockedSkillGrants(draft));
}
export function builderFreeSkillBudget(draft:CharacterBuilderDraft,int:number):number{
 const cls=BUILDER_CLASSES.find(c=>c.name===draft.className)??BUILDER_CLASSES[0];
 if(cls.name!=='Rogue'){
  const grants=builderLockedSkillGrants(draft);
  // A duplicate fixed training grant gives a replacement trained skill, regardless of class.
  return Math.max(1,cls.baseTrainedSkills+Math.max(0,int)+grants.length-new Set(grants).size);
 }
 const grants=builderLockedSkillGrants(draft);
 return Math.max(0,7+int+grants.length-new Set(grants).size);
}
export function rogueSkillRanksThrough(draft:CharacterBuilderDraft,throughLevel:number,lockedOverride?:ReadonlySet<SkillKey>,budgetOverride?:number):Record<SkillKey,ProficiencyRank>{
 const ranks=Object.fromEntries(ALL_SKILLS.map(s=>[s.key,0])) as Record<SkillKey,ProficiencyRank>;
 if(draft.className!=='Rogue')return ranks;
 const locked=lockedOverride??builderLockedSkills(draft);
 const free=[...new Set(draft.trainedSkills)].filter(s=>!locked.has(s)&&ALL_SKILLS.some(k=>k.key===s)).slice(0,budgetOverride??builderFreeSkillBudget(draft,computeDraftAttributes(draft).int));
 for(const key of [...locked,...free])ranks[key]=2;
 for(let level=2;level<=Math.min(20,draft.level,throughLevel);level++){
  const key=draft.rogueSkillIncreases?.[level-2];
  const cap=level>=15?8:level>=7?6:4;
  if(key&&ALL_SKILLS.some(s=>s.key===key)&&ranks[key]<cap)ranks[key]=(ranks[key]+2) as ProficiencyRank;
 }
 return ranks;
}
/** The allocated Ranger class feat grants a young animal companion; the
 * optional companion form is not an independent source of class benefits. */
export function rangerAnimalCompanionGranted(draft:CharacterBuilderDraft):boolean{
 if(draft.className!=='Ranger')return false;
 const assigned=auditClassFeatSlots(draft).assigned;
 return draft.selectedFeats.some((name,i)=>assigned.has(i)&&/^animal companion(?: \(ranger\))?$/i.test(name.trim()));
}
/** Faithful Steed (champion class feat) grants a young animal companion as a mount. */
export function championFaithfulSteedGranted(draft:CharacterBuilderDraft):boolean{
 if(draft.className!=='Champion')return false;
 const assigned=auditClassFeatSlots(draft).assigned;
 return draft.selectedFeats.some((name,i)=>assigned.has(i)&&canonicalFeatName(name)==='faithful steed');
}
export function commanderAnimalCompanionGranted(draft:CharacterBuilderDraft):boolean{
 if(draft.className!=='Commander'||isDniFeat("Commander's Companion",COMMANDERS_COMPANION_SOURCE))return false;
 const assigned=auditClassFeatSlots(draft).assigned;
 return draft.selectedFeats.some((name,i)=>assigned.has(i)&&lookupCompendiumFeat(name)?.sourceId===COMMANDERS_COMPANION_SOURCE);
}
/** A class feat grants the animal companion. */
export function classAnimalCompanionGranted(draft:CharacterBuilderDraft):boolean{
 return rangerAnimalCompanionGranted(draft)||championFaithfulSteedGranted(draft)||commanderAnimalCompanionGranted(draft);
}
export function rangerFavoredTerrainGranted(draft:CharacterBuilderDraft):boolean{
 if(draft.className!=='Ranger'||draft.level<2)return false;
 const assigned=auditClassFeatSlots(draft).assigned;
 return draft.selectedFeats.some((name,i)=>assigned.has(i)&&canonicalFeatName(name)==='favored terrain');
}
export const INITIAL_WARDEN_SPELLS = ['Gravity Weapon', 'Heal Companion', 'Magic Hide', 'Distracting Decoy', 'Keen Smell', 'Slime Spit'] as const;
export const ADVANCED_WARDEN_SPELLS = ['Animal Feature','Enlarge Companion',"Hunter's Luck",'Soothing Mist'] as const;
export function rangerWardenChoiceCount(draft: CharacterBuilderDraft): number {
  if (draft.className !== 'Ranger') return 0;
  const assigned = auditClassFeatSlots(draft).assigned;
  return Math.min(3, draft.selectedFeats.filter((name,index) => canonicalFeatName(name)==='initiate warden' && assigned.has(index)).length);
}
export function selectedRangerWardenSpells(draft: CharacterBuilderDraft): string[] {
  return [...new Set(draft.rangerWardenSpells ?? [])].filter(name => INITIAL_WARDEN_SPELLS.some(spell=>spell===name)).slice(0,rangerWardenChoiceCount(draft));
}

export function rangerAdvancedWardenChoiceCount(draft:CharacterBuilderDraft):number{
 if(draft.className!=='Ranger'||rangerWardenChoiceCount(draft)===0)return 0;
 const assigned=auditClassFeatSlots(draft).assigned;
 return Math.min(ADVANCED_WARDEN_SPELLS.length,draft.selectedFeats.filter((name,i)=>canonicalFeatName(name)==='advanced warden'&&assigned.has(i)).length);
}
export function selectedRangerAdvancedWardenSpells(draft:CharacterBuilderDraft):string[]{
 return [...new Set(draft.rangerAdvancedWardenSpells??[])].filter(name=>ADVANCED_WARDEN_SPELLS.some(s=>s===name)).slice(0,rangerAdvancedWardenChoiceCount(draft));
}
export function resolveClassTradition(
  cls: ClassOption,
  subclassName: string,
  dragonChoice?:DragonBreathChoice
): 'arcane' | 'divine' | 'occult' | 'primal' | undefined {
  const bloodline = sorcererBloodline(cls.name, subclassName);
  if (bloodline) return bloodline.tradition;
  const sub = subclassName.toLowerCase();
  if(cls.name==='Witch'){const patron=witchPatron(subclassName);if(patron)return patron.tradition;}
  if(cls.name==='Summoner'){
    const preset=nativeEidolonPreset(subclassName);
    return preset?.subtype==='Dragon Eidolon'?dragonEidolonTradition(dragonChoice):preset?.tradition;
  }
  if (sub.includes('divine')) return 'divine';
  if (sub.includes('primal')) return 'primal';
  if (sub.includes('occult')) return 'occult';
  if (sub.includes('arcane')) return 'arcane';
  return cls.tradition;
}

/** Native suggested familiar library. The patron's free spell is granted separately. */
export function recommendedWitchBook(subclass:string,level:number) {
 const patron=witchPatron(subclass);
 if(!patron)return undefined;
 const pool=SPELL_POOL_BY_TRADITION[patron.tradition];
 const pick=(rank:number,preferred:string[],count:number)=>{
  const eligible=listCompendiumSpells(s=>s.r===rank&&!s.fo&&s.tr.includes(patron.tradition)&&(!s.ra||s.ra==='common')&&
   !s.t.includes('hex')&&(rank!==1||s.n.toLowerCase()!==patron.spell.toLowerCase()));
  const names=new Map(eligible.map(s=>[s.n.toLowerCase(),s.n]));
  return [...new Set([...preferred.map(n=>names.get(n.toLowerCase())).filter((n):n is string=>!!n),...names.values()])].slice(0,count);
 };
 return {selectedCantrips:pick(0,pool.cantrips,10),selectedRank1Spells:pick(1,pool.rank1,5+(level>=2?2:0)),
  selectedRank2Spells:level>=3?pick(2,pool.rank2,2):[]};
}

export function computeDraftAttributes(draft: CharacterBuilderDraft): Record<AttributeKey, number> {
  const mods: Record<AttributeKey, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  const anc = BUILDER_ANCESTRIES.find((a) => a.name === draft.ancestryName) ?? BUILDER_ANCESTRIES[0];

  // Step 1: Ancestry
  if (draft.useAlternateAncestryBoosts) {
    for (const k of validAncestryBoosts(draft.ancestryFreeBoosts,[],2)) mods[k] += 1;
  } else {
    for (const k of anc.fixedBoosts) mods[k] += 1;
    if (anc.flaw) mods[anc.flaw] -= 1;
    for (const k of validAncestryBoosts(draft.ancestryFreeBoosts,anc.fixedBoosts,anc.freeBoosts)) mods[k] += 1;
  }

  // Step 2: Background (unique boosts)
  for (const k of backgroundBoosts(draft)) mods[k] += 1;

  // Step 3: Class Key Ability
  mods[builderKeyAbility(draft)] += 1;

  // Step 4: 4 Free Level 1 Boosts (unique)
  for (const k of Array.from(new Set(draft.freeBoostsLvl1)).slice(0, 4)) {
    mods[k] = Math.min(4, mods[k] + 1);
  }

  // Step 5: Boosts at 5, 10, 15 and 20 (4 distinct each). A boost to an attribute already at +4 or more
  // is a partial boost: two partial boosts make +1 (Player Core).
  const partial: Record<AttributeKey, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  const tiers: Array<[number, AttributeKey[] | undefined]> = [
    [5, draft.freeBoostsLvl5],
    [10, draft.freeBoostsLvl10 ?? draft.freeBoostsLvl5],
    [15, draft.freeBoostsLvl15 ?? draft.freeBoostsLvl5],
    [20, draft.freeBoostsLvl20 ?? draft.freeBoostsLvl5],
  ];
  for (const [tierLevel, picks] of tiers) {
    if (draft.level < tierLevel) continue;
    for (const k of Array.from(new Set(picks ?? [])).slice(0, 4)) {
      if (mods[k] < 4) mods[k] += 1;
      else if (++partial[k] % 2 === 0) mods[k] += 1;
    }
  }

  return mods;
}

export function investigatorMethodologySkill(className:string,subclassName:string,choice?:CharacterBuilderDraft['investigatorMethodologySkill']):SkillKey|undefined {
  if(className.toLowerCase()!=='investigator')return undefined;
  switch(subclassName.toLowerCase()){
    case 'empiricism': return choice&&(['arcana','crafting','occultism','society'] as string[]).includes(choice)?choice:'arcana';
    case 'palatine detective':return choice==='religion'?'religion':'occultism';
    case 'forensic medicine':return 'medicine';
    case 'interrogation':return 'diplomacy';
    case 'alchemical sciences':return 'crafting';
    default:return undefined;
  }
}

/** Validate creation choices at the commit boundary, not during an incomplete preview. */
export function validateBuilderIdentityAndBoosts(draft: CharacterBuilderDraft): BuilderIssue | undefined {
  if (!Number.isInteger(draft.level) || draft.level < 1 || draft.level > 20) return {step:'ancestry',message:'Choose a level from 1 to 20.'};
  const ancestry = BUILDER_ANCESTRIES.find(a => a.name === draft.ancestryName);
  if (!ancestry || !ancestry.heritages.some(h => h.name === draft.heritageName)) return {step:'ancestry',message:'Choose a valid ancestry and heritage.'};
  const background = resolveBuilderBackground(draft), boostCount = background.boosts ?? 2;
  if (!BUILDER_BACKGROUNDS.some(b => b.name === draft.backgroundName)) return {step:'ancestry',message:'Choose a valid background.'};
  if (!BUILDER_CLASSES.some(c => c.name === draft.className)) return {step:'class',message:'Choose a valid class.'};
  if(draft.className==='Animist'&&!validApparitions(draft.level,draft.animistApparitions))return {step:'class',message:'Choose distinct attuned apparitions, primary first.'};
  if(!validTaggedConstructionChoices(draft.className,draft.level,draft.taggedClassChoices??[])) return {step:'class',message:'Choose distinct eligible mandatory class features.'};
  const keys = ['str','dex','con','int','wis','cha'];
  const validBoostSet = (boosts: readonly AttributeKey[] | undefined) => boosts?.length === 4 && new Set(boosts).size === 4 && boosts.every(key => keys.includes(key));
  if (!background.boostOptions.includes(draft.backgroundFixedBoost) || backgroundBoosts(draft).filter(k => keys.includes(k)).length !== boostCount) return {step:'attributes',message:`Choose ${boostCount === 1 ? 'an eligible background boost' : `${boostCount === 2 ? 'two' : 'three'} distinct background boosts, including an eligible fixed boost`}.`};
  if (!validBoostSet(draft.freeBoostsLvl1)) return {step:'attributes',message:'Choose four distinct level 1 attribute boosts.'};
  for (const [level, boosts] of [[5,draft.freeBoostsLvl5],[10,draft.freeBoostsLvl10??draft.freeBoostsLvl5],[15,draft.freeBoostsLvl15??draft.freeBoostsLvl5],[20,draft.freeBoostsLvl20??draft.freeBoostsLvl5]] as const) {
    if (draft.level >= level && !validBoostSet(boosts)) return {step:'attributes',message:'Choose four distinct level '+level+' attribute boosts.'};
  }
  return undefined;
}

export function validateBuilderSkillChoices(draft: CharacterBuilderDraft, locked: ReadonlySet<SkillKey>, budget: number): string | undefined {
  const known = new Set(ALL_SKILLS.map(s => s.key));
  const chosen = draft.trainedSkills.filter(skill => !locked.has(skill));
  if (draft.trainedSkills.some(skill => !known.has(skill)) || new Set(draft.trainedSkills).size !== draft.trainedSkills.length) return 'Choose distinct valid skills.';
  const required = Math.min(Math.max(0,budget), [...known].filter(skill => !locked.has(skill)).length);
  const lores=draft.trainedLores??[];
  const loreNames=lores.map(n=>n.trim().toLowerCase());
  if(lores.some(n=>!/^.{1,70} Lore$/i.test(n.trim()))||new Set(loreNames).size!==lores.length||loreNames.includes(resolveBuilderBackground(draft).loreName.toLowerCase()))return 'Choose distinct additional Lore specialties.';
  if (chosen.length+lores.length !== required) return 'Choose '+required+' free trained skills ('+(chosen.length+lores.length)+' selected).';
  return undefined;
}

export const SPELL_PICK_ROWS = [
  { rank: 0, field: 'selectedCantrips', pool: 'cantrips', max: 5 },
  { rank: 1, field: 'selectedRank1Spells', pool: 'rank1', max: 4 },
  { rank: 2, field: 'selectedRank2Spells', pool: 'rank2', max: 3 },
  { rank: 3, field: 'selectedRank3Spells', pool: 'rank3', max: 3 },
  { rank: 4, field: 'selectedRank4Spells', pool: null, max: 3 },
  { rank: 5, field: 'selectedRank5Spells', pool: null, max: 3 },
  { rank: 6, field: 'selectedRank6Spells', pool: null, max: 3 },
  { rank: 7, field: 'selectedRank7Spells', pool: null, max: 3 },
  { rank: 8, field: 'selectedRank8Spells', pool: null, max: 3 },
  { rank: 9, field: 'selectedRank9Spells', pool: null, max: 3 },
  { rank: 10, field: 'selectedRank10Spells', pool: null, max: 3 },

] as const;

export const QUICK_GENERAL_FEATS = ['Battle Medicine', 'Toughness', 'Fleet', 'Cat Fall', 'Intimidating Glare', 'Beastmaster Dedication'];

