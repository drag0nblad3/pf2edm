import staticRanks from '../data/compendium/class-static-ranks.json';
import type {CharacterSheet,ImportedFeat,ProficiencyRank} from '../types/pf2e';
import {isDniFeat} from './compendium/contentDni';
import {publishedRankFloor,publishedTrainingWithUpgrade,publishedSubfeatureRank} from './rules/imports/ownedRankUpgrades';
import links from '../data/compendium/feats-source-links.json';

export const generalRankSources={canny:'feats:i4yRvVwvXbGZDsD1',armor:'feats:BStw1cANwx5baL6d',weapon:'feats:x9wxQ61HNkAVbDHr'} as const;
export const cannyStatistics=['fortitude','reflex','will','perception'] as const;
export type CannyStatistic=typeof cannyStatistics[number];
export function cannyAcumenChoice(name:string,extra?:string):CannyStatistic|undefined{
 const norm=(v:string)=>v.trim().toLowerCase().replace(/\s+saves?$/,'');
 const m=/^canny acumen\s*(?:\(([^)]+)\)|:\s*(.+))?$/i.exec(name.trim());
 if(!m)return;
 const named=norm(m[1]??m[2]??''),chosen=norm(extra??'');
 if(named&&chosen&&named!==chosen)return;
 return cannyStatistics.find(k=>k===(named||chosen));
}
/** The advanced weapon a Weapon Proficiency trains, for someone who already had every martial weapon. */
export function weaponProficiencyChoice(name:string,extra?:string):string|undefined{
 const m=/^weapon proficiency\s*(?:\((.+)\))?$/i.exec(name.trim());
 return m?m[1]?.trim()||extra?.trim()||undefined:undefined;
}
export function ownsGeneralRankFeat(f:ImportedFeat,level:number,source:string){
 return f.category==='General'&&!!f.slot&&f.level>=1&&f.level<=level&&!isDniFeat(f.name,source)&&
 (f.sourceLink?f.sourceLink.revision===links.revision&&f.sourceLink.documentId===source&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===source):f.publishedFeatSourceId===source||f.id===source);
}
/** First martial training is an acquired subfeature; subsequent rank upgrades
 * follow the pinned rule. A feat that names an advanced weapon trains only that. */
export function generalMartialRankFloor(feats:readonly ImportedFeat[],level:number):ProficiencyRank{
 if(!feats.some(f=>ownsGeneralRankFeat(f,level,generalRankSources.weapon)&&!weaponProficiencyChoice(f.name,f.extra)))return 0;
 return publishedTrainingWithUpgrade(generalRankSources.weapon,'system.proficiencies.attacks.martial.rank',level)??0;
}
/** The advanced weapons these feats train, at the same ranks as the martial training. */
export const chosenAdvancedWeapons=(feats:readonly ImportedFeat[],level:number)=>feats.flatMap(f=>ownsGeneralRankFeat(f,level,generalRankSources.weapon)?weaponProficiencyChoice(f.name,f.extra)??[]:[]);
export const advancedWeaponRank=(level:number):ProficiencyRank=>publishedTrainingWithUpgrade(generalRankSources.weapon,'system.proficiencies.attacks.martial.rank',level)??0;
/** Perfection's Path raises one chosen expert save to master. */
const perfectionsPath='feats:1ZbLYY5m2YALrrgA';
function ownsPerfectionsPath(f:ImportedFeat,level:number){
 return f.category==='Archetype'&&!!f.slot&&f.level>=12&&f.level<=level&&!isDniFeat(f.name,perfectionsPath)&&(f.sourceLink?.documentId??f.publishedFeatSourceId)===perfectionsPath;
}
type ArchetypeRank=typeof staticRanks.archetypeRanks[number];
const acquiredRanks=new Map(staticRanks.archetypeRanks.map(row=>[row.id,row]));
function ownsArchetypeSource(f:ImportedFeat,source:Pick<ArchetypeRank,'id'|'name'|'level'>,level:number){
 return f.category==='Archetype'&&!!f.slot&&Number.isInteger(f.level)&&f.level>=source.level&&f.level<=level&&
   f.name===source.name&&f.publishedFeatSourceId===source.id&&!isDniFeat(source.name,source.id)&&
   (!f.sourceLink||f.sourceLink.revision===links.revision&&f.sourceLink.documentId===source.id);
}
function ownedDedication(feats:readonly ImportedFeat[],row:ArchetypeRank,level:number){
 return row.parents.find(parent=>feats.some(f=>ownsArchetypeSource(f,parent,level)));
}
const statisticPath=(key:CannyStatistic)=>key==='perception'?'system.perception.rank':'system.saves.'+key+'.rank';
/** Check fixed prerequisites before spending a slot. Saved sheets reapply
 * the floor without reconstructing their earlier expert rank. */
export function archetypeRankCandidate(pc:CharacterSheet,id:string|undefined,name:string):{key:CannyStatistic;dedication:string}|false|undefined{
 const row=id&&acquiredRanks.get(id);
 if(!row)return;
 const key=cannyStatistics.find(k=>k===row.selector);
 const old=key&&cannyRecordedRank(pc,key);
 const parent=ownedDedication(pc.feats,row,pc.level);
 return key&&row.name===name&&pc.level>=row.level&&old!==undefined&&old>=4&&
  parent&&publishedSubfeatureRank(row.id,statisticPath(key))===6&&!isDniFeat(name,row.id)?{key,dedication:parent.name}:false;
}
function fixedArchetypeFloor(feats:readonly ImportedFeat[],level:number,key:CannyStatistic):ProficiencyRank{
 for(const feat of feats){
  const row=feat.publishedFeatSourceId&&acquiredRanks.get(feat.publishedFeatSourceId);
  if(row&&row.selector===key&&ownsArchetypeSource(feat,row,level)&&ownedDedication(feats,row,feat.level))
   return publishedSubfeatureRank(row.id,statisticPath(key))??0;
 }
 return 0;
}
export function cannyRankFloor(feats:readonly ImportedFeat[],level:number,key:CannyStatistic):ProficiencyRank{
 const path=statisticPath(key);
 const perfection=feats.some(f=>ownsPerfectionsPath(f,level)&&f.extra===key)?publishedRankFloor(perfectionsPath,path,level,key)??0:0;
 const canny=feats.some(f=>ownsGeneralRankFeat(f,level,generalRankSources.canny)&&cannyAcumenChoice(f.name,f.extra)===key)?publishedRankFloor(generalRankSources.canny,path,level,path)??0:0;
 return Math.max(perfection,canny,fixedArchetypeFloor(feats,level,key)) as ProficiencyRank;
}
export function cannyRecordedRank(pc:CharacterSheet,key:CannyStatistic):ProficiencyRank|undefined{
 const p=pc.sheetDetails?.proficiencies;
 const rank=key==='perception'?p?.perception:p?.saves?.[key];
 return rank!==undefined&&[2,4,6,8].includes(rank)?rank:undefined;
}
export function applyCannyAcumen(pc:CharacterSheet,key:CannyStatistic):CharacterSheet|undefined{
 return applyRecordedRankFloor(pc,key,cannyRankFloor(pc.feats,pc.level,key));
}
export function applyRecordedRankFloor(pc:CharacterSheet,key:CannyStatistic,floor:ProficiencyRank):CharacterSheet|undefined{
 const old=cannyRecordedRank(pc,key);
 if(old===undefined)return;
 const rank=Math.max(old,floor) as ProficiencyRank,delta=rank-old;
 const p=pc.sheetDetails!.proficiencies!;
 return {...pc,perception:pc.perception+(key==='perception'?delta:0),saves:key==='perception'?pc.saves:{...pc.saves,[key]:pc.saves[key]+delta},
 sheetDetails:{...pc.sheetDetails,proficiencies:key==='perception'?{...p,perception:rank}:{...p,saves:{...p.saves,[key]:rank}}}};
}
export function cannyRankDelta(feats:readonly ImportedFeat[],from:number,to:number,key:CannyStatistic,oldClass:number|undefined,newClass:number|undefined,fallback:number){
 const floor=cannyRankFloor(feats,from,key);
 if(!floor||oldClass===undefined||newClass===undefined)return fallback;
 return Math.max(newClass,cannyRankFloor(feats,to,key))-Math.max(oldClass,floor);
}
