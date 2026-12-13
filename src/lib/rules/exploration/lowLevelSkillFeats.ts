import type {ImportedFeat,SkillKey,CharacterSheet,ExplorationHotspot} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {isDniFeat} from '../../compendium/contentDni';
import links from '../../../data/compendium/feats-source-links.json';
import {effectiveExplorationSkillRank} from '../integration/temporaryMutagenSkills';

type Owner={level:number;feats?:readonly ImportedFeat[];side?:string};
export const lowLevelSkillSources={
 slipperyPrey:'feats:5YlHrBCZJmb6Q4Lz',
 nimbleCrawl:'feats:5I97q0FfAeXcUQhs',
 skitter:'feats:wPHZhgKzNw4VcCFt',
 aurochs:'feats:nTHhkHfAItjrO9d9',
 ravening:'feats:d8AjCqU30z7IOpos',
 fresh:'feats:cmuvvPJvt2R16vGe',
 herbalist:'feats:5CRt5Dy9eLv5LpRF',
 keenFollower:'feats:fD9xjrnPfJ8aQxYA',
 knowBeat:'feats:9lyFxaoZjF1ZjVN9',
 zephyrGuard:'feats:UyyrFtPWOo0qvXOv',
 familiarOddities:'feats:5f8gQxVdioUcgsTD',
 curseMaelstrom:'feats:LJzk4Xxxs9IlbWz6',
} as const;
export function ownsLowLevelSource(owner:Owner,source:string,minimumLevel:number,category:ImportedFeat['category']):boolean{
 return owner.side!=='enemy'&&Number.isSafeInteger(owner.level)&&owner.level>=minimumLevel&&owner.level<=20&&!isDniFeat(undefined,source)&&!!owner.feats?.some(f=>
 f.category===category&&f.level>=minimumLevel&&f.level<=owner.level&&
 (f.sourceLink?f.sourceLink.documentId===source&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===source):(f.publishedFeatSourceId??f.id)===source));
}
type LoreOwner=Owner&{lores?:readonly {name:string;profRank?:number}[]};
const hasLore=(owner:LoreOwner,subject:string)=>!!owner.lores?.some(l=>l.name.trim().toLowerCase().replace(/\s+lore$/,'').replace(/^lore[: ]+/,'')===subject&&(l.profRank??0)>=2);
const circumstance=(source:string,value:number):NumericModifier=>({source,type:'circumstance',value});

/** Current vitality is supplied by the live campaign or combat check owner. */
export function lowHpSkillModifiers(owner:LoreOwner&{currentHp:number;maxHp:number},skill:string):NumericModifier[]{
 const {currentHp,maxHp}=owner;
 if(!['survival','stealth'].includes(skill)||!Number.isFinite(maxHp)||maxHp<=0||!Number.isFinite(currentHp)||currentHp<=0||currentHp*2>=maxHp||
 !ownsLowLevelSource(owner,lowLevelSkillSources.ravening,1,'Skill')||!hasLore(owner,'zevgavizeb'))return [];
 return [circumstance(lowLevelSkillSources.ravening,currentHp*4<maxHp?2:1)];
}
export function freshIngredientsBonus(owner:Owner,wilderness:boolean):number{
 return ownsLowLevelSource(owner,lowLevelSkillSources.fresh,2,'Skill')&&ownsLowLevelSource(owner,lowLevelSkillSources.herbalist,2,'Archetype')?(wilderness?4:2):0;
}
export function followerCircumstance(owner:Owner,rank:number):number{
 if(rank!==4&&rank!==6&&rank!==8)return 0;
 return rank/2+(rank<8&&ownsLowLevelSource(owner,lowLevelSkillSources.keenFollower,3,'General')?1:0);
}
/** Exact authored target/action context, not a global skill bonus. */
export function contextualLowLevelSkillModifiers(owner:CharacterSheet,hotspot:ExplorationHotspot,skill:SkillKey):NumericModifier[]{
 const result:NumericModifier[]=[];
 if(hotspot.checkAction==='gather-information'&&skill==='diplomacy'&&ownsLowLevelSource(owner,lowLevelSkillSources.knowBeat,3,'Skill')&&ownsLowLevelSource(owner,lowLevelSkillSources.zephyrGuard,2,'Archetype'))
 result.push(circumstance(lowLevelSkillSources.knowBeat,1));
 if(['identify-magic','identify-magic-item'].includes(hotspot.checkAction??'')&&['arcana','nature','occultism','religion','crafting'].includes(skill)&&
 hotspot.targetTraits?.some(t=>t.trim().toLowerCase()==='curse')&&
 ownsLowLevelSource(owner,lowLevelSkillSources.familiarOddities,2,'Skill')&&ownsLowLevelSource(owner,lowLevelSkillSources.curseMaelstrom,2,'Archetype')&&
 ((effectiveExplorationSkillRank(owner,'occultism')??0)>=2||hasLore(owner,'curse')))
 result.push(circumstance(lowLevelSkillSources.familiarOddities,2));
 return result;
}

/** Escape remains an attack: only its own MAP changes, not the attack counter. */
export function escapeMapPenalty(owner:Owner&{skillRanks?:Partial<Record<SkillKey,number>>},skill:'athletics'|'acrobatics',attacks:number,ordinary:number):number{
 const rank=owner.skillRanks?.[skill]??0;
 if(rank<2||!ownsLowLevelSource(owner,lowLevelSkillSources.slipperyPrey,2,'Skill'))return ordinary;
 if(rank>=8||attacks<=0)return 0;
 return -Math.min(2,attacks)*(rank>=6?3:4);
}
export function nimbleCrawlRank(owner:Owner&{skillRanks?:Partial<Record<SkillKey,number>>}):number{
 const rank=owner.skillRanks?.acrobatics??0;
 return rank>=4&&ownsLowLevelSource(owner,lowLevelSkillSources.nimbleCrawl,2,'Skill')?rank:0;
}
