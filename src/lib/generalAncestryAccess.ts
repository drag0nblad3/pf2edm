import type {ImportedFeat} from '../types/pf2e';
import {isDniFeat} from './compendium/contentDni';
import links from '../data/compendium/feats-source-links.json';
import {ancestryIdentity} from './characterSourceFacts';

export const adoptedAncestrySource='feats:ihN8gkHSdPG9Trte';
export const ancestralParagonSource='feats:m7KjpkAAh9PptJsY';
/** Only reviewed learnable cultural techniques. No physical features,
 * physiology-dependent abilities, or arbitrary second-ancestry traits. */
export const adoptedCulturalFeats:Readonly<Record<string,readonly string[]>>={
 goblin:['feats:QZb0Utg0WFPf2Qg0','feats:sJ7WTLDwAbIA9Elc'],
 elf:['feats:uW0VSyy75YrsvtWz'],
};
export function adoptedChoice(name:string,extra?:string):string|undefined{
 const m=/^adopted ancestry\s*(?:\(([^)]+)\)|:\s*(.+))?$/i.exec(name.trim());
 if(!m)return;
 const named=m[1]??m[2],a=named?ancestryIdentity(named):undefined,b=extra?ancestryIdentity(extra):undefined;
 if(a&&b&&a!==b)return;
 const choice=a??b;
 return choice&&Object.hasOwn(adoptedCulturalFeats,choice)?choice:undefined;
}
export function ownedAncestryGeneralRoot(feats:readonly ImportedFeat[],level:number,source:string){
 return feats.find(f=>f.category==='General'&&!!f.slot&&Number.isSafeInteger(f.level)&&f.level>0&&f.level<=level&&!isDniFeat(f.name,source)&&
  (f.sourceLink?f.sourceLink.documentId===source&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===source):f.publishedFeatSourceId===source||f.id===source));
}
export function adoptedFeatAccess(feats:readonly ImportedFeat[],level:number,sourceId:string|undefined,traits:readonly string[]){
 if(!sourceId||isDniFeat(undefined,sourceId))return false;
 const root=ownedAncestryGeneralRoot(feats,level,adoptedAncestrySource);
 const chosen=root&&adoptedChoice(root.name,root.extra);
 return !!chosen&&traits.includes(chosen)&&adoptedCulturalFeats[chosen].includes(sourceId);
}
