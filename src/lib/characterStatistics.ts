import {wardenBenefit} from './heritageChoices';
import {BUILDER_ANCESTRIES} from '../data/characterBuilder/ancestries';
import {archiveHeritageLandSpeed} from '../data/characterBuilder/ancestryArchive';
import type {CharacterSheet,ProficiencyRank,SaveKey,SkillKey,AttributeKey} from '../types/pf2e';
import {alchemistResearchField} from './alchemistClass';
import {heritageAncestryHp} from './ancestryHeritageRules';
import {ancestryIdentity} from './characterSourceFacts';
import {projectOwnedAncestryBaseSpeed} from './ancestryMovement';
import {preserveHitPointDeficit} from './characterSync';
import {cannyRankFloor,type CannyStatistic} from './generalProficiencyFeats';
import {chosenHeritageLandSpeed} from './heritageChoices';
import {calculatedArmorClass} from './inventoryArmor';
import {syncSharedEquipmentHp} from './inventoryVitality';
import {calculatedWeapon} from './inventoryWeapon';
import {getClassHpPerLevel} from './pf2eClassProgression';
import {ALL_SKILLS} from './pf2eRules';
import {explicitRuneTier} from './rules/imports/equipmentProvenance';
import {ownedMaximumHpBonus,ownedMaximumHpDelta} from './rules/imports/ownedVitalityRuntime';
import {nativeBuilderSpeedBonus} from './rules/integration/reviewedDerivedSpeed';
import {sourceClassRankFloor} from './sourceClassProgression';
import {focusPointMaximum} from './rules/spellcasting/focusPool';
import {esotericLore} from './rules/integration/thaumaturge';
import {classGrantsShieldBlock} from './rules/imports/actionGrants';

/**
 * The one place a character's totals are worked out from what is on the sheet:
 * level, attributes, proficiency ranks, feats, class, ancestry and worn gear.
 * Conditions, effects and circumstances are added on top of these at each roll.
 */
const SAVES:readonly (readonly [SaveKey,AttributeKey])[]=[['fortitude','con'],['reflex','dex'],['will','wis']];
const norm=(s:string)=>s.trim().toLowerCase();
/** Every total is stated by the parts of a sheet made here; an imported total may hold more than its sheet explains. */
const explained=(pc:CharacterSheet)=>pc.source==='builder'||pc.source==='iconic';
const calculable=(pc:CharacterSheet)=>Number.isSafeInteger(pc.level)&&pc.level>=1&&pc.level<=20&&!!pc.attributes&&!!pc.skills&&
 // Very old saves hold ability scores (18), not modifiers (+4).
 Object.values(pc.attributes).every(v=>Number.isSafeInteger(v)&&v>=-5&&v<=7);
const proficiency=(level:number,rank:number)=>rank?level+rank:0;

const ancestryOf=(pc:CharacterSheet)=>BUILDER_ANCESTRIES.find(a=>ancestryIdentity(a.name)===ancestryIdentity(pc.ancestry));
function landSpeed(pc:CharacterSheet):number|undefined{
 const ancestry=ancestryOf(pc),feats=pc.feats??[];
 if(!ancestry)return;
 const base=chosenHeritageLandSpeed(ancestry.name,pc.heritage,pc.versatileChoices?.heritage,archiveHeritageLandSpeed(ancestry.name,pc.heritage,ancestry.speedFt));
 return projectOwnedAncestryBaseSpeed(ancestry.name,feats,pc.level,base,pc.heritage)+nativeBuilderSpeedBonus(feats);
}

export interface CalculatedStatistics {
 maxHp?:number;ac?:number;speedFt?:number;perception?:number;classDC?:number;classDCRank?:ProficiencyRank;focusPointsMax:number;
 saves:Partial<Record<SaveKey,number>>;
 ranks:Partial<Record<CannyStatistic,ProficiencyRank>>;
 skills:Partial<Record<SkillKey,{modifier:number;profRank:ProficiencyRank}>>;
}
/** What the sheet adds up to. A statistic whose parts are not all recorded is left out, never guessed. */
export function calculateStatistics(pc:CharacterSheet):CalculatedStatistics|undefined{
 if(!calculable(pc))return;
 const {level,attributes:mods}=pc,recorded=pc.sheetDetails?.proficiencies,feats=pc.feats??[];
 const own=explained(pc),classRanks=own?sourceClassRankFloor(pc.className,level,pc.subclass):undefined,resilient=explicitRuneTier(pc.armorResilient??0);
 // A premade hero may record no rank, but a total made here leaves only one possible.
 const implied=(total:number,parts:number)=>own&&[2,4,6,8].includes(total-parts-level)?total-parts-level as ProficiencyRank:undefined;
 const rank=(key:CannyStatistic,stated:ProficiencyRank|undefined)=>stated===undefined?undefined:Math.max(stated,key==='fortitude'&&wardenBenefit(pc.ancestry,pc.heritage,pc.versatileChoices?.heritage)==='fortitude'?4:0,cannyRankFloor(feats,level,key),classRanks?.[key]??0) as ProficiencyRank;
 const ranks:CalculatedStatistics['ranks']={},saves:CalculatedStatistics['saves']={};
 const perception=rank('perception',recorded?.perception??implied(pc.perception,mods.wis));
 const classDC=recorded?.classDC??implied(pc.classDC,10+mods[pc.keyAbility]);
 if(perception!==undefined)ranks.perception=perception;
 for(const [save,attribute] of SAVES){
  const trained=rank(save,recorded?.saves?.[save]??implied(pc.saves[save],mods[attribute]+(resilient??0)));
  if(trained===undefined)continue;
  ranks[save]=trained;
  if(resilient!==undefined)saves[save]=mods[attribute]+proficiency(level,trained)+resilient;
 }
 const skills=Object.fromEntries(ALL_SKILLS.flatMap(({key,ability})=>{
  const entry=pc.skills[key];
  return entry?[[key,{profRank:entry.profRank,modifier:mods[ability]+proficiency(level,entry.profRank)}]]:[];
 })) as CalculatedStatistics['skills'];
 // Chirurgeon: Crafting stands in for Medicine.
 if(pc.className==='Alchemist'&&alchemistResearchField(pc.subclass)==='Chirurgeon'&&skills.crafting&&skills.medicine&&skills.crafting.modifier>=skills.medicine.modifier)skills.medicine={...skills.crafting};
 const ancestry=ancestryOf(pc),speedFt=landSpeed(pc);
 const heritage=ancestry?.heritages.find(h=>norm(h.name)===norm(pc.heritage));
 return {
  ranks,saves,skills,focusPointsMax:focusPointMaximum(pc),...(classDC===undefined?{}:{classDCRank:classDC}),ac:calculatedArmorClass(pc),
  ...(perception===undefined?{}:{perception:mods.wis+proficiency(level,perception)}),
  ...(classDC===undefined?{}:{classDC:10+proficiency(level,classDC)+mods[pc.keyAbility]}),
  ...(ancestry?{
   maxHp:Math.max(10,heritageAncestryHp(ancestry.name,pc.heritage,ancestry.hp+(heritage?.hpBonus??0),pc)+(getClassHpPerLevel(pc.className)+mods.con)*level+
    ownedMaximumHpBonus(pc,true))+(pc.wornEquipmentHpBonus??0),
   speedFt,
  }:{}),
 };
}

/** Hit Points and Speed after gaining or giving up feats, before the change is saved: a preview or the next choice needs them at once. */
export function withFeatTotals(before:CharacterSheet,after:CharacterSheet):CharacterSheet{
 const speed=(pc:CharacterSheet)=>landSpeed(pc)??nativeBuilderSpeedBonus(pc.feats??[]);
 return withMaximumHp({...after,speedFt:after.speedFt+speed(after)-speed(before)},after.maxHp+ownedMaximumHpDelta(before,after,true));
}

/** Abilities a fight reads from the sheet, and the feats that give them. */
const FEAT_ABILITIES={
 hasReactiveStrike:['reactive strike','attack of opportunity'],hasShieldBlock:['shield block'],hasNimbleDodge:['nimble dodge'],
 hasBattleMedicine:['battle medicine'],hasGangUp:['gang up'],hasCatFall:['cat fall'],
} as const;
type FeatAbility=keyof typeof FEAT_ABILITIES;
const ABILITIES=Object.keys(FEAT_ABILITIES) as FeatAbility[];
const owns=(pc:CharacterSheet,ability:FeatAbility)=>(pc.feats??[]).some(f=>f.level<=pc.level&&(FEAT_ABILITIES[ability] as readonly string[]).includes(norm(f.name)));
const byClass=(pc:CharacterSheet,ability:FeatAbility)=>ability==='hasReactiveStrike'?pc.className==='Fighter':ability==='hasShieldBlock'&&classGrantsShieldBlock(pc.className,pc.level);

/** Keep the reference when nothing differs, so an unchanged hero is not saved or drawn again. */
function patched(pc:CharacterSheet,patch:Partial<CharacterSheet>):CharacterSheet{
 const changed=(Object.keys(patch) as (keyof CharacterSheet)[]).filter(k=>JSON.stringify(patch[k])!==JSON.stringify(pc[k]));
 return changed.length?{...pc,...Object.fromEntries(changed.map(k=>[k,patch[k]]))}:pc;
}
function withMaximumHp(pc:CharacterSheet,maxHp:number):CharacterSheet{
 return maxHp===pc.maxHp?pc:syncSharedEquipmentHp({...pc,maxHp,currentHp:preserveHitPointDeficit(pc.currentHp,pc.maxHp,maxHp)});
}
/**
 * Bring every total in line with the sheet it belongs to.
 * `itemBonuses` also records that no worn item is hidden inside a total, which lets
 * worn bonuses to skills, Perception and saves count; a fight already under way
 * was saved without them, so its heroes wait until the expedition ends.
 */
export function withCalculatedStatistics(pc:CharacterSheet,itemBonuses=true):CharacterSheet{
 const abilities=Object.fromEntries(ABILITIES.filter(k=>owns(pc,k)).map(k=>[k,true]));
 const calculated=explained(pc)?calculateStatistics(pc):undefined;
 if(!calculated)return patched(pc,abilities);
 const {ranks,saves,skills,maxHp,classDCRank,...totals}=calculated;
 const recorded=pc.sheetDetails?.proficiencies,whole=SAVES.every(([save])=>saves[save]!==undefined);
 const next=patched(pc,{
  ...abilities,
  ...Object.fromEntries(Object.entries(totals).filter(([,v])=>v!==undefined)),
  // A raised maximum is filled by the next daily preparations or Refocus, not at once.
  focusPointsCurrent:Math.min(pc.focusPointsCurrent??0,totals.focusPointsMax),
  saves:{...pc.saves,...saves},skills:{...pc.skills,...skills},
  lores:pc.lores.map(l=>pc.className==='Thaumaturge'&&/^esoteric(?: lore)?$/i.test(l.name.trim())?{...l,...esotericLore(pc.level,pc.attributes.cha),name:l.name}
   :{...l,modifier:pc.attributes.int+proficiency(pc.level,l.profRank)}),
  spellcasters:pc.spellcasters.map(sc=>{
   if(sc.proficiencyRank===undefined)return sc;
   const attackBonus=pc.attributes[sc.ability]+proficiency(pc.level,sc.proficiencyRank);
   return {...sc,attackBonus,spellDC:10+attackBonus};
  }),
  sheetDetails:{...pc.sheetDetails,proficiencies:{...recorded,
   ...(ranks.perception===undefined?{}:{perception:ranks.perception}),...(classDCRank===undefined?{}:{classDC:classDCRank}),
   saves:{...recorded?.saves,...Object.fromEntries(SAVES.flatMap(([save])=>ranks[save]===undefined?[]:[[save,ranks[save]]]))}}},
  ...(itemBonuses&&totals.perception!==undefined?{passiveItemBase:'pathbuilder-skill-perception-v1' as const,...(whole?{passiveSaveBase:'pathbuilder-resilient-v1' as const}:{})}:{}),
 });
 return maxHp===undefined?next:withMaximumHp(next,maxHp);
}

/** Move `now` by what the sheet change is worth, unless the change already updated it. */
const moved=(was:number,now:number,from:number|undefined,to:number|undefined)=>was===now&&from!==undefined&&to!==undefined?now+to-from:now;
/**
 * Apply a sheet change. Totals of heroes made here are worked out afresh. An imported
 * total can hold bonuses its export never explained, so it keeps them and moves by
 * exactly what the changed parts are worth. Weapons follow the same way.
 */
export function applySheetChange(before:CharacterSheet|undefined,after:CharacterSheet,itemBonuses=true):CharacterSheet{
 if(!before||before===after||before.id!==after.id)return withCalculatedStatistics(after,itemBonuses);
 let next=after;
 const lost=ABILITIES.filter(k=>after[k]&&before[k]&&owns(before,k)&&!owns(after,k)&&!byClass(after,k));
 if(lost.length)next={...next,...Object.fromEntries(lost.map(k=>[k,false]))};
 if(calculable(before)&&calculable(after)&&before.weapons!==undefined){
  const old=new Map(before.weapons.map(w=>[w.id,w]));
  next=patched(next,{weapons:next.weapons.map(w=>{
   const prior=old.get(w.id),from=prior&&calculatedWeapon(before,prior),to=from&&calculatedWeapon(after,w);
   return !prior||!to||prior.name!==w.name?w:{...w,attackBonus:moved(prior.attackBonus,w.attackBonus,from.attackBonus,to.attackBonus),damageBonus:moved(prior.damageBonus,w.damageBonus,from.damageBonus,to.damageBonus)};
  })});
 }
 if(explained(next))return withCalculatedStatistics(next,itemBonuses);
 const from=calculateStatistics(before),to=calculateStatistics(next);
 if(from&&to&&before.source===next.source){
  next=patched(next,{
   focusPointsMax:Math.max(0,Math.min(3,moved(before.focusPointsMax,next.focusPointsMax,from.focusPointsMax,to.focusPointsMax))),
   ac:moved(before.ac,next.ac,from.ac,to.ac),speedFt:moved(before.speedFt,next.speedFt,from.speedFt,to.speedFt),
   perception:moved(before.perception,next.perception,from.perception,to.perception),classDC:moved(before.classDC,next.classDC,from.classDC,to.classDC),
   saves:Object.fromEntries(SAVES.map(([save])=>[save,moved(before.saves[save],next.saves[save],from.saves[save],to.saves[save])])) as CharacterSheet['saves'],
   skills:Object.fromEntries(Object.entries(next.skills).map(([key,entry])=>[key,{...entry,modifier:moved(before.skills[key as SkillKey]?.modifier,entry.modifier,from.skills[key as SkillKey]?.modifier,to.skills[key as SkillKey]?.modifier)}])) as CharacterSheet['skills'],
  });
  next=withMaximumHp(next,moved(before.maxHp,next.maxHp,from.maxHp,to.maxHp));
 }
 return withCalculatedStatistics(next,itemBonuses);
}

interface Heroes {roster:CharacterSheet[];activeSessionId?:string|null;activePartyIds:string[]}
/** Every hero of a campaign after any change to it. */
export function calculateRoster<T extends Heroes>(state:T,before?:Pick<Heroes,'roster'>):T{
 if(before&&state.roster===before.roster)return state;
 const prior=new Map(before?.roster.map(pc=>[pc.id,pc]));
 const roster=state.roster.map(pc=>prior.get(pc.id)===pc?pc:applySheetChange(prior.get(pc.id),pc,!(state.activeSessionId&&state.activePartyIds.includes(pc.id))));
 return roster.every((pc,i)=>pc===state.roster[i])?state:{...state,roster};
}
export function calculateCampaigns<C extends Heroes&{id:string},S extends {campaigns:C[]}>(store:S,before:S):S{
 const prior=new Map(before.campaigns.map(c=>[c.id,c]));
 const campaigns=store.campaigns.map(c=>prior.get(c.id)===c?c:calculateRoster(c,prior.get(c.id)));
 return campaigns.every((c,i)=>c===store.campaigns[i])?store:{...store,campaigns};
}
