import raw from '../data/compendium/character-source-facts.json';

const key=(value:string)=>value.trim().toLowerCase().replace(/[-_]+/g,' ').replace(/\s+/g,' ');
const ancestryAliases:Readonly<Record<string,string>>={
 gnoll:'kholo',grippli:'tripkee',ysoki:'ratfolk',popppet:'poppet',
 'half elf':'aiuvarin','half orc':'dromaar',
 'aiuvarin (half elf)':'aiuvarin','dromaar (half orc)':'dromaar',
};
export function ancestryIdentity(value:string):string{
 const normalized=key(value);
 return Object.hasOwn(ancestryAliases,normalized)?ancestryAliases[normalized]:normalized;
}
type Identity={id:string;name:string};
function exactSource<T extends Identity>(rows:readonly T[],label:string,sourceId:string|undefined,normalize:(v:string)=>string):T|undefined{
 if(sourceId)return rows.find(r=>r.id===sourceId);
 const matches=rows.filter(r=>normalize(r.name)===normalize(label));
 return matches.length===1?matches[0]:undefined;
}
export function ancestrySourceFacts(label:string,sourceId?:string){
 return exactSource(raw.ancestries,label,sourceId,ancestryIdentity);
}
export function classSourceFacts(label:string,sourceId?:string){
 return exactSource(raw.classes,label,sourceId,key);
}
export const characterSourceRevision=raw.revision;

/** Resolve heritage only within its owning ancestry or the versatile pool. */
export function heritageSourceFacts(ancestry:string,heritage:string,sourceId?:string){
 const owner=ancestryIdentity(ancestry);
 const candidates=raw.heritages.filter(r=>r.ancestry===null||ancestryIdentity(r.ancestry)===owner);
 return exactSource(candidates,heritage,sourceId,ancestryIdentity);
}

/** Only an unambiguous grant edge from the selected class supplies a level. */
export function classFeatureAcquisitionLevel(className:string,featureName:string):number|undefined{
 const label=key(featureName).replace(/[’‘]/g,"'");
 const levels=classSourceFacts(className)?.grants.filter(g=>key(g.name).replace(/[’‘]/g,"'")===label).map(g=>g.level)??[];
 return levels.length&&new Set(levels).size===1?levels[0]:undefined;
}

export interface ClassCriticalRule {sourceId:string;predicate:readonly unknown[]}
/** Only direct, acquired class grants. Shared feature records can carry a
 * class-specific predicate, which must not be transferred to other classes. */
export function classCriticalRules(className:string,level:number):ClassCriticalRule[]{
 const source=classSourceFacts(className);
 if(!source||!Number.isSafeInteger(level)||level<1)return [];
 const classOption='class:'+key(source.name).replace(/ /g,'-');
 return source.grants.filter(g=>g.level<=level).flatMap(g=>g.critical as ClassCriticalRule[])
  .filter(r=>!r.predicate.some(p=>typeof p==='string'&&p.startsWith('class:')&&p!==classOption));
}
