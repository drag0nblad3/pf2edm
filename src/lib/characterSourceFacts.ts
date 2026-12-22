import raw from '../data/compendium/character-source-facts.json';
import {memoizeText} from './textKeys';

// Older saves and partial check actors can lack identity labels. A missing
// label never resolves to a source; explicit valid source IDs still work.
const key=memoizeText(value=>typeof value==='string'?value.trim().toLowerCase().replace(/[-_]+/g,' ').replace(/\s+/g,' '):'');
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
 const normalized=normalize(label);
 if(!normalized)return undefined;
 const matches=rows.filter(r=>normalize(r.name)===normalized);
 return matches.length===1?matches[0]:undefined;
}
export function ancestrySourceFacts(label:string,sourceId?:string){
 return exactSource(raw.ancestries,label,sourceId,ancestryIdentity);
}
export function classSourceFacts(label:string,sourceId?:string){
 return exactSource(raw.classes,label,sourceId,key);
}
export const characterSourceRevision=raw.revision;

// Each ancestry's own heritages plus the versatile pool, in archive order.
const versatileHeritages=raw.heritages.filter(r=>r.ancestry===null);
const heritagesByOwner=new Map([...new Set(raw.heritages.flatMap(r=>r.ancestry===null?[]:[ancestryIdentity(r.ancestry)]))]
 .map(owner=>[owner,raw.heritages.filter(r=>r.ancestry===null||ancestryIdentity(r.ancestry)===owner)]));
/** Resolve heritage only within its owning ancestry or the versatile pool. */
export function heritageSourceFacts(ancestry:string,heritage:string,sourceId?:string){
 const owner=ancestryIdentity(ancestry);
 const candidates=heritagesByOwner.get(owner)??versatileHeritages;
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

export type AdvancementFeatSlot = 'class' | 'skill' | 'general' | 'ancestry';
export type AdvancementRestriction = 'skillful-lessons' | 'stylish-tricks';
export interface ClassAdvancementEntitlements {
 featSlots: { kind: AdvancementFeatSlot; restriction?: AdvancementRestriction }[];
 skillIncreases: { restriction?: AdvancementRestriction }[];
}

/** Elective entitlement only; a restricted slot must not be spent as a general
 * slot. Pinned class schedules already include extra skill feat levels, but
 * Stylish Tricks adds skill increases through its class-feature description. */
export function classAdvancementEntitlements(className:string,level:number):ClassAdvancementEntitlements|undefined {
 const source=classSourceFacts(className);
 if(!source||!Number.isSafeInteger(level)||level<1||level>20)return undefined;
 const schedule=source.advancement;
 const acquired=(name:string)=>source.grants.some(g=>g.name===name&&g.level<=level);
 const stylish=acquired('Stylish Tricks')&&[3,7,15].includes(level);
 const lessons=acquired('Skillful Lessons')&&level>=3&&level%2===1;
 const featSlots:ClassAdvancementEntitlements['featSlots']=[];
 if(schedule.classFeatLevels.includes(level))featSlots.push({kind:'class'});
 if(schedule.skillFeatLevels.includes(level))featSlots.push({kind:'skill',...(stylish?{restriction:'stylish-tricks' as const}:lessons?{restriction:'skillful-lessons' as const}:{})});
 if(schedule.generalFeatLevels.includes(level))featSlots.push({kind:'general'});
 if(schedule.ancestryFeatLevels.includes(level))featSlots.push({kind:'ancestry'});
 const skillIncreases:ClassAdvancementEntitlements['skillIncreases']=schedule.skillIncreaseLevels.includes(level)?[{}]:[];
 if(stylish)skillIncreases.push({restriction:'stylish-tricks'});
 return {featSlots,skillIncreases};
}

/** Mandatory parent-feature requirements for exactly one class level. Keep
 * class-level edge identity (not the feature's printed minimum level).
 * Choices and nested grants are obligations, not proof of resolved acquisition
 * or of engine automation. No effect is activated here. */
export function classLevelFeatureRequirements(className:string,level:number){
 const source=classSourceFacts(className);
 if(!source||!Number.isSafeInteger(level)||level<1||level>20)return undefined;
 return source.grants.filter(g=>g.level===level).map(g=>({
   classId:source.id,edge:g.key,name:g.name,level:g.level,uuid:g.uuid,
   sourceId:g.acquisition?.sourceId??null,
   choices:g.acquisition?.choices??[],
   grants:g.acquisition?.grants??[],
   identityResolved:g.acquisition!==null,
 }));
}

/** Literal archived subclass flag references, scoped to the owning class and
 * the exact mandatory progression edge. No arbitrary actor flag evaluation. */
export function classSubclassGrantTargets(className:string,subclass:string,level:number,parentId:string){
 const namespace=key(className)==='cleric'?'flags.system.cleric.':key(className)==='alchemist'?'flags.system.alchemist.':undefined;
 if(!namespace)return undefined;
 const parent=classLevelFeatureRequirements(className,level)?.find(g=>g.sourceId===parentId);
 if(!parent||parent.choices.length||!parent.grants.length||
    parent.grants.some(g=>!g.uuid?.startsWith('{actor|'+namespace)))return undefined;
 // Match only rows in the owning class's literal flag namespace; similarly
 // named features outside that namespace cannot supply a class grant.
 const rows=raw.subclassGrantFlags.filter(r=>r.uuid.startsWith('{actor|'+namespace)&&key(r.ownerName)===key(subclass));
 if(new Set(rows.map(r=>r.ownerId)).size!==1)return undefined;
 const targets=parent.grants.map(g=>{
  const matches=rows.filter(r=>r.uuid===g.uuid&&r.childLevel===level&&r.actionType==='passive'&&!r.hasChoices&&!r.hasGrants);
  return matches.length===1?matches[0]:undefined;
 });
 return targets.every(t=>t!==undefined)?targets:undefined;
}

/** Absolute rank floors from every archived direct class feature, not a
 * class-name schedule of guessed +2 increments. Subclass edges are applied
 * only when their exact owning subclass and target resolve. No claim is
 * made about independent archetype, item or elective rank grants. */
export function classProficiencyFloor(className:string,level:number,subclass?:string){
 const source=classSourceFacts(className);
 if(!source||!Number.isSafeInteger(level)||level<1||level>20)return undefined;
 const ranks:Record<string,number>={fortitude:source.savingThrows.fortitude*2,reflex:source.savingThrows.reflex*2,will:source.savingThrows.will*2,
   perception:source.perception*2,spellcasting:source.spellcasting*2,
   simple:source.attacks.simple*2,martial:source.attacks.martial*2,advanced:source.attacks.advanced*2,unarmed:source.attacks.unarmed*2,
   unarmored:source.defenses.unarmored*2,light:source.defenses.light*2,medium:source.defenses.medium*2,heavy:source.defenses.heavy*2};
 const apply=(entries:readonly {selector:string;rank:number}[])=>{for(const r of entries)ranks[r.selector]=Math.max(ranks[r.selector]??0,r.rank);};
 for(const grant of source.grants.filter(g=>g.level<=level)){
   if(!grant.acquisition)continue;
   apply(grant.acquisition.proficiencies);
   if(subclass&&grant.acquisition.grants.length)
     for(const target of classSubclassGrantTargets(className,subclass,grant.level,grant.acquisition.sourceId)??[])if(target)apply(target.proficiencies);
 }
 return ranks;
}
export function classProficiencyDeltas(className:string,fromLevel:number,toLevel:number,subclass?:string){
 const before=classProficiencyFloor(className,fromLevel,subclass),after=classProficiencyFloor(className,toLevel,subclass);
 if(!before||!after||toLevel!==fromLevel+1)return undefined;
 return Object.fromEntries([...new Set([...Object.keys(before),...Object.keys(after)])].map(k=>[k,Math.max(0,(after[k]??0)-(before[k]??0))]));
}
export function allClassSourceNames():string[]{return raw.classes.map(c=>c.name).sort();}

/** Exact literal action children of the mandatory parent at its class-owned
 * level. All grants must resolve; conditional grants are never flattened. */
export function classLiteralActionGrantTargets(className:string,level:number,parentId:string){
 const parent=classLevelFeatureRequirements(className,level)?.find(g=>g.sourceId===parentId);
 if(!parent||parent.choices.length||!parent.grants.length)return undefined;
 const targets=parent.grants.map(g=>{
   const matches=raw.literalActionGrants.filter(r=>r.parentId===parentId&&r.ruleIndex===g.index&&r.uuid===g.uuid);
   return matches.length===1?matches[0]:undefined;
 });
 return targets.every(t=>t!==undefined)?targets:undefined;
}
