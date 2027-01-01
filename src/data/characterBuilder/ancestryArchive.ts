import passives from './heritagePassives.json';
import type {SkillKey} from '../../types/pf2e';
import archive from './ancestryArchive.json';
import type {AttributeKey,VisionType} from '../../types/pf2e';
export type AncestrySize='Tiny'|'Small'|'Medium'|'Large'|'Huge'|'Gargantuan';
export interface ArchiveAncestry {id:string;name:string;hp:number;speedFt:number;vision:VisionType;size:AncestrySize;reachFt:number;hands:number;fixedBoosts:AttributeKey[];freeBoosts:number;flaw?:AttributeKey;languages:string[];additionalLanguages:string[];additionalLanguageCount:number;traits:string[];rarity:string;source:string;features:string[];ruleKeys:string[]}
export interface ArchiveHeritage {id:string;name:string;ancestry:string|null;source:string;rarity:string;description:string;ruleKeys:string[]}
export const ARCHIVE_ANCESTRIES=archive.ancestries as ArchiveAncestry[];
export const ARCHIVE_HERITAGES=archive.heritages as ArchiveHeritage[];
const byName=new Map(ARCHIVE_ANCESTRIES.map(a=>[a.name.toLowerCase(),a]));
const aliases:Record<string,string>={gnoll:'kholo',grippli:'tripkee',ysoki:'ratfolk',popppet:'poppet'};
export function archiveAncestry(name:string|undefined){const key=(name??'').trim().toLowerCase();return byName.get(aliases[key]??key);}

export interface HeritagePassive {sourceId:string;ancestry:string|null;heritage:string;size?:AncestrySize;landSpeed?:number;landSpeedBonus?:number;hp?:{mode:'upgrade'|'override';value:number};resistances?:{type:string;value:number|'half'|'half-min1'}[];skills?:{skill:SkillKey;replacement:boolean}[];feats?:string[]}
export const HERITAGE_PASSIVES=passives as HeritagePassive[];
const heritageNameKey=(name:string)=>(name??'').trim().toLowerCase().replace(/[-_]+/g,' ').replace(/\s+/g,' ');
export function heritagePassive(ancestry:string,heritage:string):HeritagePassive|undefined{
 const a=archiveAncestry(ancestry)?.name??ancestry,h=heritageNameKey(heritage);
 return HERITAGE_PASSIVES.find(p=>(p.ancestry===null||heritageNameKey(p.ancestry)===heritageNameKey(a))&&heritageNameKey(p.heritage)===h);
}
export function archiveHeritageSize(ancestry:string,heritage:string):AncestrySize|undefined{return heritagePassive(ancestry,heritage)?.size;}
export function archiveHeritageLandSpeed(ancestry:string,heritage:string,base:number):number{const own=heritagePassive(ancestry,heritage);return (own?.landSpeed??base)+(own?.landSpeedBonus??0);}
