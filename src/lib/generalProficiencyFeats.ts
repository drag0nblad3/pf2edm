import type {CharacterSheet,ImportedFeat,ProficiencyRank} from '../types/pf2e';
import {isDniFeat} from './compendium/contentDni';
import {publishedRankFloor,publishedSubfeatureRankFloor} from './rules/imports/ownedRankUpgrades';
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
export function ownsGeneralRankFeat(f:ImportedFeat,level:number,source:string){
 return f.category==='General'&&!!f.slot&&f.level>=1&&f.level<=level&&!isDniFeat(f.name,source)&&
 (f.sourceLink?f.sourceLink.revision===links.revision&&f.sourceLink.documentId===source&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===source):f.publishedFeatSourceId===source||f.id===source);
}
/** First martial training is an acquired subfeature; subsequent rank upgrades
 * follow the pinned rule. The elective advanced-weapon branch remains separate. */
export function generalMartialRankFloor(feats:readonly ImportedFeat[],level:number):ProficiencyRank{
 if(!feats.some(f=>ownsGeneralRankFeat(f,level,generalRankSources.weapon)))return 0;
 const path='system.proficiencies.attacks.martial.rank';
 const base=publishedSubfeatureRankFloor(generalRankSources.weapon,path),rank=publishedRankFloor(generalRankSources.weapon,path,level);
 return base===undefined||rank===undefined?0:Math.max(base,rank) as ProficiencyRank;
}
/** Perfection's Path raises one chosen expert save to master. */
const perfectionsPath='feats:1ZbLYY5m2YALrrgA';
function ownsPerfectionsPath(f:ImportedFeat,level:number){
 return f.category==='Archetype'&&!!f.slot&&f.level>=12&&f.level<=level&&!isDniFeat(f.name,perfectionsPath)&&(f.sourceLink?.documentId??f.publishedFeatSourceId)===perfectionsPath;
}
export function cannyRankFloor(feats:readonly ImportedFeat[],level:number,key:CannyStatistic):ProficiencyRank{
 const path=key==='perception'?'system.perception.rank':'system.saves.'+key+'.rank';
 const perfection=feats.some(f=>ownsPerfectionsPath(f,level)&&f.extra===key)?publishedRankFloor(perfectionsPath,path,level,key)??0:0;
 const canny=feats.some(f=>ownsGeneralRankFeat(f,level,generalRankSources.canny)&&cannyAcumenChoice(f.name,f.extra)===key)?publishedRankFloor(generalRankSources.canny,path,level,path)??0:0;
 return Math.max(perfection,canny) as ProficiencyRank;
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
