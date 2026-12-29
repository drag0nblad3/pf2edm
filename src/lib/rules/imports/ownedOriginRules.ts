import inventory from '../../../data/compendium/owned-rule-inventory.json';
import {acquiredClassFeatureEdges} from '../../compendium/classFeatureIdentity';
import {ancestryIdentity,ancestrySourceFacts,heritageSourceFacts} from '../../characterSourceFacts';
import {borrowedHeritage,type VersatileChoices} from '../../versatileHeritageChoices';
import type {ImportedFeat} from '../../../types/pf2e';
import {recordedDragonRageType} from '../../playerBarbarianRules';
import {ownedRecord,resolveOwnerDependentRules,grantFlagProducer,savedCopyChoices,type SavedCopyChoices} from './ownedChoiceGrants';
import type {FeatOwner,SourceRecord} from './runtimeModifiers';

/** Sources a character owns without a feat entry: the heritage, the features
 * its ancestry always has, and the class options chosen on the sheet. Their
 * rules join those of owned feats in the shared readers. */
export type OriginOwner=FeatOwner&{ancestry?:string;heritage?:string;playerAncestry?:string;playerHeritage?:string;
 subclass?:string;specials?:readonly string[];versatileChoices?:VersatileChoices};
const {ancestryFeatures,classChoices}=inventory.origins;
const featuresByAncestry=new Map(Object.entries(ancestryFeatures).map(([name,ids])=>[ancestryIdentity(name),ids]));
const words=(s:string)=>s.trim().toLowerCase().replace(/[’]/g,"'").replace(/\s+/g,' ');
/** Words the builder's labels or the records add to an option's own name. */
const plain=(name:string)=>words(name).replace(/^bloodline: /,'').replace(/ \([^)]*\)$/,'').replace(/ — .+$/,'')
 .replace(/ (racket|edge|cause|muse|implement|methodology|eidolon|mystery)$/,'');
const slug=(s:string)=>words(s).replace(/'/g,'').replace(/[^a-z0-9]+/g,'-');
const optionsOf=new Map<string,ReadonlyMap<string,readonly string[]>>();
function classOptions(className:string):ReadonlyMap<string,readonly string[]>{
 const key=slug(className),hit=optionsOf.get(key);
 if(hit)return hit;
 const out=new Map<string,string[]>();
 for(const id of new Set(Object.entries(classChoices).filter(([tag])=>tag.startsWith(key+'-')).flatMap(([,ids])=>ids))){
  const name=plain(ownedRecord(id)!.name);
  (out.get(name)??out.set(name,[]).get(name)!).push(id);
 }
 optionsOf.set(key,out);
 return out;
}
/** The published class options named by the sheet's subclass and specials. */
export function chosenClassFeatures(owner:OriginOwner):string[]{
 if(!owner.className)return [];
 const options=classOptions(owner.className),gates=/^dual gate \(([a-z]+), ([a-z]+)\)$/;
 const labels=[owner.playerSubclass??owner.subclass,...owner.playerSpecials??owner.specials??[]].filter((l):l is string=>typeof l==='string');
 return [...new Set(labels.flatMap(label=>{
  const dual=gates.exec(words(label));
  return dual?[dual[1]+' gate',dual[2]+' gate']:[plain(label)];
 }).flatMap(name=>{const ids=options.get(name)??[];return ids.length===1?ids:[];}))];
}
/** Chosen class features and the class features that they, or the class's own
 * progression, give by a published grant: a mystery's curse, a doctrine. */
function classOrigins(owner:OriginOwner):string[]{
 if(!owner.className||owner.level===undefined)return [];
 const mandatory=new Set(acquiredClassFeatureEdges(owner.className,owner.level).map(e=>e.id)),out=new Set(chosenClassFeatures(owner));
 for(let grew=true;grew;){
  grew=false;
  const sources=[...mandatory,...out].flatMap(id=>ownedRecord(id)??[]);
  const flags=new Map(sources.flatMap(s=>s.system.rules.flatMap(r=>{const p=r.ignored===true?undefined:grantFlagProducer(r);return p?[[p.scope,p.flags] as const]:[];})));
  for(const source of sources)for(const {targetId} of resolveOwnerDependentRules(owner,source,flags).edges)
   if(targetId.startsWith('class-features:')&&ownedRecord(targetId)&&!mandatory.has(targetId)&&!out.has(targetId)){out.add(targetId);grew=true;}
 }
 return [...out];
}
export function originIds(owner:OriginOwner):string[]{
 const ancestry=owner.playerAncestry??owner.ancestry,heritage=owner.playerHeritage??owner.heritage;
 const borrowed=ancestry&&heritage?borrowedHeritage(heritage,(owner.feats??[]) as readonly ImportedFeat[],owner.versatileChoices):undefined;
 const heritages=ancestry&&heritage?[heritageSourceFacts(ancestry,heritage)?.id,borrowed?heritageSourceFacts(borrowed.ancestry,borrowed.heritage)?.id:undefined]:[];
 return [...new Set([...heritages.flatMap(id=>id??[]),...(ancestry&&ancestrySourceFacts(ancestry)?featuresByAncestry.get(ancestryIdentity(ancestry))??[]:[]),...classOrigins(owner)])];
}
export const originRecords=(owner:OriginOwner):SourceRecord[]=>originIds(owner).flatMap(id=>ownedRecord(id)??[]);
/** A heritage or ancestry feature is never part of a sheet total, so its
 * unconditional bonuses and penalties count too. */
export const outsideSheetTotal=(id:string)=>id.startsWith('heritages:')||id.startsWith('ancestry-features:');

/** The answers saved for the choices that a heritage publishes, in its order,
 * and those that a barbarian's sheet records inside the instinct's name. */
export function originChoices(record:SourceRecord,owner:OriginOwner):SavedCopyChoices|undefined{
 const label=owner.playerSubclass??owner.subclass??'',dragon=recordedDragonRageType(label);
 const [,element,energy]=/elemental instinct\s*\(\s*([a-z]+)(?:\s*[,–-]\s*([a-z]+))?\s*\)/i.exec(label)??[];
 const recorded:Record<string,string>=record.id==='class-features:VDot7CDcXElxmkkz'&&dragon?{'dragon.damageType':dragon}:
  record.id==='class-features:0jSS6pgNXsC8k4o7'&&element?{elementalInstinctElement:element.toLowerCase(),...(energy?{elementalInstinctDamage:energy.toLowerCase()}:{})}:{};
 return savedCopyChoices(record,record.type==='heritage'?owner.versatileChoices?.heritage:undefined,recorded);
}

/** Printed text that a published rule gets wrong. The key
 * is the rule's place in its record; the fields replace the published ones. */
export const printedRules:Readonly<Record<string,Readonly<Record<string,unknown>>>>={
 'heritages:CpjsxaXYjlkCI5nc/rule:0':{predicate:['item:trait:poison']}, // Chrysanthemum Leshy, misspelled
 'heritages:rhBw1AlQXCxMow2V/rule:0':{selector:['fortitude']}, // Slate-Stalker Bugbear, misspelled
 'heritages:CzOHITB2ihLGqMuJ/rule:1':{predicate:['target:trait:goblin','action:coerce']}, // Runtboss Hobgoblin: Coerce a goblin, not either
 'heritages:G61eBHmsQaPM4Xge/rule:1':{adjustment:{criticalFailure:'one-degree-better'}}, // Heavenscribe Kobold: a critical failure is a failure
 'heritages:AWvUlEidhb4B7Elb/rule:0':{predicate:[{or:['item:trait:sleep','dream','nightmare']}]}, // Dreaming Faun: every dream or nightmare effect
 'heritages:YoDvQ5fvpbgcoG3V/rule:1':{type:'circumstance'}, // Deny the Traitor's Rebirth
 'heritages:NWsZ0cIeghyzk9bU/rule:0':{predicate:['action:seek','target:condition:undetected','target:audible',{lte:['target:distance',30]}]}, // Sharp-Eared Catfolk
 'heritages:h2VKMYAlUIFAAXVG/rule:0':{predicate:['action:seek','target:condition:undetected','target:audible',{lte:['target:distance',30]}]}, // Nyktera Sprite
 'heritages:tXC5Gwn9D5x0ouJh/rule:0':{predicate:['action:seek','target:condition:undetected',{lte:['target:distance',30]}]}, // Sensate Gnome
 'heritages:PwxbD5VSJ0Yroqvp/rule:0':{predicate:['action:seek','target:condition:undetected',{lte:['target:distance',60]}]}, // Liminal Fetchling
 'heritages:DNynADD4xhwTAiE5/rule:0':{range:30}, // Carcharodon Merfolk
 'feats:NFsQOa3ynthYLVj6/rule:0':{predicate:[{or:['item:trait:death','item:trait:disease','origin:mode:undead','origin:trait:sahkil']}]}, // Ward Against Corruption, misspelled
 'feats:NFsQOa3ynthYLVj6/rule:1':{predicate:[{or:['item:trait:disease','item:trait:death']},{or:['origin:mode:undead','origin:trait:sahkil']}]},
 'ancestry-features:mEDTJi7d1bTEiwUD/rule:0':{selector:'saving-throw'}, // Unusual Anatomy: every save, not only Fortitude
};
/** Conditions that the printed text of these sources states and the published
 * predicate leaves to the table. They join the predicate of every rule of the
 * source, or of the one rule the key names. */
export const originConditions:Readonly<Record<string,readonly unknown[]>>={
 'heritages:EEvA4uj8h3zDiAfP':['terrain:forest'], // Treedweller Goblin
 'heritages:udMXXjFirjARYr4p/rule:1':['lie:claiming-innocence'], // Ant Kholo
 'heritages:ZpnaQ27qdUgd2A9w':[{or:['action:sense-motive','check:disbelieve']}], // Gazing Faun
 'heritages:b3dubt1Hx0ak6GPZ':[{or:['action:hide','action:sneak']}], // Murd Bugbear
};
