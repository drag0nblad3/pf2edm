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
