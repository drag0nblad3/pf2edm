import {generalRankSources,ownsGeneralRankFeat} from './generalProficiencyFeats';
import type {ImportedFeat,ProficiencyRank} from '../types/pf2e';
import {classFeatureAcquisitionLevel} from './characterSourceFacts';
import {sourceClassRankFloor,acquiredClassChoiceRanks} from './sourceClassProgression';
import {ownedArchetypeGrant} from './rules/imports/archetypeGrants';
import {forcedPublishedRankChoice,publishedRankFloor,publishedSubfeatureRank} from './rules/imports/ownedRankUpgrades';
import {findDedication} from '../data/archetypes/dedications';

export type ReviewedArmorCategory='unarmored'|'light'|'medium'|'heavy';
type Ranks=Record<ReviewedArmorCategory,ProficiencyRank>;

// Foundry Player Core source: feats:0XdK3BJBA66jBcbQ.
export function ownsWarpriestArmor(className:string,subclass:string|undefined,level:number,feats:readonly ImportedFeat[]):boolean{
 return className==='Cleric'&&subclass==='Warpriest'&&feats.some(f=>f.publishedFeatSourceId==='feats:0XdK3BJBA66jBcbQ'&&f.name==="Warpriest's Armor"&&f.category==='Class'&&!!f.slot&&f.level>=2&&f.level<=level);
}

/** Shared construction/advancement for the explicitly reviewed armor paths.
 * Divine Defense: class-features:0mJTp4LdEHBLInoe.
 * Ruffian: class-features:3KPZ7svIO6kmmEKH; Light Armor Expertise and
 * Mastery: class-features:pZYkb12t5DSwtts7 / SHpjmM4A3Sw4GgDz.
 * Armor Proficiency: feats:BStw1cANwx5baL6d, Player Core.
 * No guessed armor categories from arbitrary feature names.
 */
export function reviewedClassArmorRanks(className:string,subclass:string|undefined,level:number,feats:readonly ImportedFeat[]):Ranks|undefined{
 if(!Number.isSafeInteger(level)||level<1||level>20)return;
 let ranks:Ranks;
 if(className==='Cleric'){
  const expertise=classFeatureAcquisitionLevel(className,'Divine Defense');if(expertise===undefined)return;
  const rank:ProficiencyRank=level>=expertise?4:2,warpriest=subclass==='Warpriest';
  ranks={unarmored:rank,light:warpriest?rank:0,medium:warpriest?rank:0,heavy:0};
  if(ownsWarpriestArmor(className,subclass,level,feats))ranks.heavy=publishedRankFloor('feats:0XdK3BJBA66jBcbQ','system.proficiencies.defenses.heavy.rank',level,undefined,ranks)??0;
 }else if(className==='Rogue'){
  const expertise=classFeatureAcquisitionLevel(className,'Light Armor Expertise'),mastery=classFeatureAcquisitionLevel(className,'Light Armor Mastery');
  if(expertise===undefined||mastery===undefined)return;
  const rank:ProficiencyRank=level>=mastery?6:level>=expertise?4:2;
  const ruffian=(subclass??'').trim().toLowerCase().replace(/\s+racket$/,'')==='ruffian';
  ranks={unarmored:rank,light:rank,medium:ruffian?rank:0,heavy:0};
 }else {
  if(!feats.some(f=>ownsGeneralRankFeat(f,level,generalRankSources.armor)))return;
  const floor=sourceClassRankFloor(className,level,subclass);if(!floor)return;
  ranks={unarmored:floor.unarmored as ProficiencyRank,light:floor.light as ProficiencyRank,medium:floor.medium as ProficiencyRank,heavy:floor.heavy as ProficiencyRank};
  if(Object.values(ranks).some(r=>![0,2,4,6,8].includes(r)))return;
 }
 // Each independently selected feat trains the next previously untrained
 // category. Repeated records sharing one slot are ambiguous, not two grants.
 const armorFeats=feats.filter(f=>ownsGeneralRankFeat(f,level,generalRankSources.armor));
 const slots=new Set<string>(),trained=new Set<ReviewedArmorCategory>();
 for(const feat of [...armorFeats].sort((a,b)=>a.level-b.level)){
  if(slots.has(feat.slot!))continue;
  slots.add(feat.slot!);
  const at=classFeatureArmorRanks(className,subclass,feat.level,[]);
  if(!at)continue;
  // Replay earlier independently acquired copies into the pre-selection ranks.
  for(const category of trained)at[category]=Math.max(at[category],2) as ProficiencyRank;
  const next=forcedPublishedRankChoice(generalRankSources.armor,feat.level,at);
  if(next!=='light'&&next!=='medium'&&next!=='heavy'||at[next]!==0)continue;
  const floor=publishedRankFloor(generalRankSources.armor,'system.proficiencies.defenses.'+next+'.rank',level,next);
  if(floor===undefined)continue;
  trained.add(next);ranks[next]=Math.max(ranks[next],floor) as ProficiencyRank;
 }
 return ranks;
}

const armorCategories=['light','medium','heavy'] as const;
/** Class features only: a general feat's own rank increase is not a
 * class armor upgrade. Reviewed subclass paths override generic floors. */
function classFeatureArmorRanks(className:string,subclass:string|undefined,level:number,feats:readonly ImportedFeat[]):Ranks|undefined{
 const reviewed=reviewedClassArmorRanks(className,subclass,level,[]);
 if(reviewed)return reviewed;
 const floor=sourceClassRankFloor(className,level,subclass);
 if(!floor)return;
 const choice=acquiredClassChoiceRanks(className,level,feats);
 const ranks={} as Ranks;
 for(const category of ['unarmored',...armorCategories] as const){
  const rank=Math.max(floor[category]??-1,choice[category]??0);
  if(![0,2,4,6,8].includes(rank)||floor[category]===undefined)return;
  ranks[category]=rank as ProficiencyRank;
 }
 return ranks;
}
/** Fixed armor types are determined at acquisition, never from the current
 * armor or from the ranks after this dedication has already been applied.
 * Mixed prior armor training is admitted only where its existing native
 * projection is reproducible. */
export function sentinelArmorRanks(className:string,subclass:string|undefined,level:number,feats:readonly ImportedFeat[]):Partial<Ranks>|undefined{
 const grant=ownedArchetypeGrant({side:'pc',level,feats},'sentinel')??ownedArchetypeGrant({side:'pc',level,feats},'guardian')??ownedArchetypeGrant({side:'pc',level,feats},'champion');
 if(!grant?.feat.slot)return;
 const acquired=grant.feat.level;
 const prior=feats.filter(f=>f!==grant.feat&&f.level<=acquired);
 if(prior.some(f=>f.category==='Archetype'&&!!findDedication(f.name)?.armor))return;
 const armorFeats=prior.filter(f=>f.publishedFeatSourceId==='feats:BStw1cANwx5baL6d'||f.name==='Armor Proficiency');
 if(armorFeats.some(f=>f.level===acquired||f.publishedFeatSourceId!=='feats:BStw1cANwx5baL6d'||!f.slot))return;
 const atAcquisition=reviewedClassArmorRanks(className,subclass,acquired,prior)??(!armorFeats.length?classFeatureArmorRanks(className,subclass,acquired,prior):undefined);
 const current=classFeatureArmorRanks(className,subclass,level,feats);
 if(!atAcquisition||!current)return;
 const selection=forcedPublishedRankChoice(grant.sourceId,acquired,atAcquisition);
 if(!selection)return;
 const result:Partial<Ranks>={};
 for(const category of armorCategories){
  if(atAcquisition[category]!==0)continue;
  const rank=publishedRankFloor(grant.sourceId,'system.proficiencies.defenses.'+category+'.rank',level,selection,current);
  if(rank===undefined)return;
  if(rank>0)result[category]=rank;
 }
 return result;
}

/** Mountain Skin follows class armor features only. Unlike Sentinel,
 * it never inherits an unarmored defense increase. */
export function archetypeArmorRanks(className:string,subclass:string|undefined,level:number,feats:readonly ImportedFeat[]):Partial<Ranks>|undefined{
 const fromArchetypes=dedicatedArmorRanks(className,subclass,level,feats),own=(id:string)=>className==='Barbarian'&&feats.some(f=>f.publishedFeatSourceId===id&&f.level<=level);
 const skin=own('feats:ZPclfDmiHzEqblry'),heavy=own('feats:FGtiEx0yYHu16mN1');
 if(!skin&&!heavy)return fromArchetypes;
 // Animal Skin: expert in unarmored defense. Invulnerable Rager: heavy armor keeps up with medium.
 const armor=classFeatureArmorRanks(className,subclass,level,feats);
 return {...fromArchetypes,...(skin?{unarmored:Math.max(4,armor?.unarmored??0) as ProficiencyRank}:{}),...(heavy?{heavy:Math.max(2,armor?.medium??0,fromArchetypes?.heavy??0) as ProficiencyRank}:{})};
}
function dedicatedArmorRanks(className:string,subclass:string|undefined,level:number,feats:readonly ImportedFeat[]):Partial<Ranks>|undefined{
 const sentinel=sentinelArmorRanks(className,subclass,level,feats);
 const grant=ownedArchetypeGrant({side:'pc',level,feats},'mountainSkin');
 if(!grant)return sentinel;
 const medium=publishedSubfeatureRank(grant.sourceId,'system.proficiencies.defenses.medium.rank');
 const heavy=publishedSubfeatureRank(grant.sourceId,'system.proficiencies.defenses.heavy.rank');
 if(medium===undefined||heavy===undefined)return sentinel;
 const armor=classFeatureArmorRanks(className,subclass,level,feats);
 const rank=armor?Math.max(armor.light,armor.medium,armor.heavy):0;
 return {...sentinel,medium:Math.max(medium,rank,sentinel?.medium??0) as ProficiencyRank,
  heavy:Math.max(heavy,rank,sentinel?.heavy??0) as ProficiencyRank};
}
