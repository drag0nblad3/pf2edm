import type {ImportedFeat,ProficiencyRank} from '../types/pf2e';
import {classFeatureAcquisitionLevel} from './characterSourceFacts';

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
  ranks={unarmored:rank,light:warpriest?rank:0,medium:warpriest?rank:0,heavy:ownsWarpriestArmor(className,subclass,level,feats)?rank:0};
 }else if(className==='Rogue'){
  const expertise=classFeatureAcquisitionLevel(className,'Light Armor Expertise'),mastery=classFeatureAcquisitionLevel(className,'Light Armor Mastery');
  if(expertise===undefined||mastery===undefined)return;
  const rank:ProficiencyRank=level>=mastery?6:level>=expertise?4:2;
  const ruffian=(subclass??'').trim().toLowerCase().replace(/\s+racket$/,'')==='ruffian';
  ranks={unarmored:rank,light:rank,medium:ruffian?rank:0,heavy:0};
 }else return;
 // Each independently selected feat trains the next previously untrained
 // category. Repeated records sharing one slot are ambiguous, not two grants.
 const armorFeats=feats.filter(f=>f.publishedFeatSourceId==='feats:BStw1cANwx5baL6d'&&f.name==='Armor Proficiency'&&f.category==='General'&&!!f.slot&&f.level>=1&&f.level<=level);
 const slots=new Set<string>();
 for(const feat of [...armorFeats].sort((a,b)=>a.level-b.level)){
  if(slots.has(feat.slot!))continue;
  slots.add(feat.slot!);
  const next=(['light','medium','heavy'] as const).find(cat=>ranks[cat]===0);
  if(next)ranks[next]=level>=13?4:2;
 }
 return ranks;
}
