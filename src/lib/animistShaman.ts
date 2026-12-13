import type {ImportedFeat} from '../types/pf2e';
import {ownsClassChoice} from './rules/imports/classChoiceAuthority';
import {isDniFeat} from './compendium/contentDni';
export const SHAMAN='class-features:haYJQRVJ8RaA74nt';
export const SPIRIT_FAMILIAR='feats:8VvRnIQI2x9bmlmQ';
const ENHANCED='feats:N7dTFxpjXGn4ddq8';
export function ownsShamanPractice(className:string|undefined,level:number,feats:readonly ImportedFeat[]){
 return className==='Animist'&&!isDniFeat('Spirit Familiar (Animist)',SPIRIT_FAMILIAR)&&ownsClassChoice({id:'shaman-grant',className,level,feats},{className:'Animist',level:1,parentId:'class-features:P3rO6yeGY7YbccRG',choiceId:SHAMAN,action:{id:SPIRIT_FAMILIAR,cost:'passive'}});
}
/** Mandatory nested grant, not an elective class feat slot. */
export function shamanEnhancedFamiliar(className:string,level:number,feats:readonly ImportedFeat[]):ImportedFeat[]{
 if(level<2||!ownsShamanPractice(className,level,feats)||isDniFeat('Enhanced Familiar',ENHANCED)||feats.some(f=>f.publishedFeatSourceId===ENHANCED||f.name.trim().toLowerCase()==='enhanced familiar'))return [];
 const parent=feats.find(f=>f.publishedFeatSourceId===SHAMAN)!;
 return [{id:parent.id+':grant:'+ENHANCED,name:'Enhanced Familiar',category:'Feature',level:2,actions:'passive',traits:['animist'],ruleStatus:'resolved',publishedFeatSourceId:ENHANCED,sourceBook:'Pathfinder Player Core',summary:'Shaman invocation of embodiment, level 2'}];
}
