import type { AttributeKey, ImportedFeat, ProficiencyRank, SkillKey, WeaponAttack } from '../types/pf2e';
import { ancestryKey, matchesAncestryFeat, matchesAdoptedAncestryFeat } from './ancestryRules';
import { sourceHeritage, sourceAncestry, ancestrySourceEntries } from './ancestrySource';
import { listCompendiumFeats, lookupCompendiumFeat, normalizeRulesName, type CompendiumFeat } from './pf2eRulesCompendium';

export const ANCESTRY_FEAT_LEVELS=[1,5,9,13,17] as const;
export function ancestryFeatSlots(level:number,paragon=false):number[]{return [...ANCESTRY_FEAT_LEVELS,...(paragon?[3]:[])].filter(l=>l<=level).sort((a,b)=>a-b);}
export interface AdoptedAccess {name:string;acquiredLevel:number;approvedNames:readonly string[]}
export function commonAdoptionOptions(ancestry:string,heritage:string){return ancestrySourceEntries.filter(e=>e.type==='ancestry'&&e.system.traits.rarity==='common'&&!matchesAncestryFeat([e.name],ancestry,heritage)).map(e=>e.name).sort();}
export function adoptedAccess(ancestry:string,heritage:string,level:number,selected:string[],chosen?:string,approvedNames:readonly string[]=[],heritageGeneralFeat?:string,generalTrainingChoice?:string):AdoptedAccess|undefined{
 if(!chosen||!commonAdoptionOptions(ancestry,heritage).some(n=>ancestryKey(n)===ancestryKey(chosen)))return undefined;
 const fromHeritage=isVersatileHuman(ancestry,heritage)&&normalizeRulesName(heritageGeneralFeat??'')==='adopted ancestry';
 const firstAncestry=selected.find(n=>lookupCompendiumFeat(n)?.c==='ancestry');
 const fromTraining=normalizeRulesName(firstAncestry??'')==='general training'&&matchesAncestryFeat(['human'],ancestry,heritage)&&normalizeRulesName(generalTrainingChoice??'')==='adopted ancestry';
 const direct=level>=3&&selected.some(n=>normalizeRulesName(n)==='adopted ancestry');
 const cultural=level>=5&&assignAncestryFeats(selected,ancestry,heritage,level,lookupCompendiumFeat,{paragon:level>=3&&selected.some(n=>normalizeRulesName(n)==='ancestral paragon')}).assigned.find(a=>normalizeRulesName(a.feat.n)==='cultural adaptability');
 return fromHeritage||fromTraining||direct||cultural?{name:sourceAncestry(chosen)?.name??chosen,acquiredLevel:fromHeritage||fromTraining?1:direct?3:cultural?cultural.slotLevel:5,approvedNames}:undefined;
}

/** Only enforce prerequisites that resolve entirely to named ancestry feats.
 * Unknown prose, skill requirements and non-ancestry features remain GM-reviewed.
 * An OR clause is enforced only when every alternative resolves.
 */
export function missingEarlierAncestryPrerequisites(feat:CompendiumFeat,seen:ReadonlySet<string>,lookup:(name:string)=>CompendiumFeat|null=lookupCompendiumFeat):string[]{
 return (feat.pre??'').split(/;\s*/).flatMap(raw=>{
  const clause=raw.trim().replace(/@UUID\[[^\]]*\]\{([^}]+)\}/g,'$1').replace(/<[^>]*>/g,'').trim();
  if(!clause)return [];
  const exact=lookup(clause);
  const alternatives=exact?[exact]:clause.split(/\s+or\s+/i).map(n=>lookup(n.trim()));
  if(!alternatives.length||alternatives.some(f=>f?.c!=='ancestry'))return [];
  return alternatives.some(f=>f&&seen.has(normalizeRulesName(f.n)))?[]:[clause];
 });
}

/** Assign in selection order. A higher-level feat cannot consume an earlier slot.
 * The existing general feat browser uses names; only known ancestry feats are handled here.
 * Complex prerequisites and repeatable choices still require GM review.
 */
export function assignAncestryFeats(names:string[],ancestry:string,heritage:string,level:number,lookup:(name:string)=>CompendiumFeat|null=lookupCompendiumFeat,options:{adopted?:AdoptedAccess;paragon?:boolean;culturalBonus?:string}={}){
 const slots=ancestryFeatSlots(level,options.paragon);
 const assigned:{name:string;slotLevel:number;feat:CompendiumFeat}[]=[];
 const rejected:string[]=[];
 const seen=new Set<string>();
 let lineage=false;
 let culturalGrant:{name:string;slotLevel:number;feat:CompendiumFeat}|undefined;
 for(const name of names){
  const feat=lookup(name);if(feat?.c!=='ancestry')continue;
  const key=normalizeRulesName(feat.n);
  const slotLevel=slots[assigned.length];
  const isLineage=feat.t.includes('lineage');
  // Some biological feats carry a first-level-only Special clause without lineage.
  const firstLevelOnly=isLineage||(feat.t.includes('orc')&&['tusks','tusks (orc)'].includes(key))||/you can (?:select|take) this feat only at (?:1st|first) level/i.test(feat.d);
  if(ancestryKey(heritage)==='jinxed halfling'&&key==='halfling luck'){rejected.push(name);continue;}
  const adopted=options.adopted;
  const access=matchesAncestryFeat(feat.t,ancestry,heritage)||!!(adopted&&slotLevel!==undefined&&slotLevel>=adopted.acquiredLevel&&matchesAdoptedAncestryFeat(feat.t,adopted.name)&&adopted.approvedNames.some(n=>normalizeRulesName(n)===key));
  if(slotLevel===undefined||feat.l>slotLevel||(firstLevelOnly&&slotLevel!==1)||(slotLevel===3&&(feat.l!==1||isLineage))||seen.has(key)||missingEarlierAncestryPrerequisites(feat,seen,lookup).length>0||!access||(isLineage&&(lineage||slotLevel!==1))){
   rejected.push(name);continue;
  }
  seen.add(key);lineage ||= isLineage;
  assigned.push({name,slotLevel,feat});
  if(key==='cultural adaptability'&&options.culturalBonus&&adopted){
   const bonus=lookup(options.culturalBonus);
   if(bonus&&culturalBonusEligible(bonus,adopted,seen,lookup)){
    culturalGrant={name:bonus.n,slotLevel,feat:bonus};seen.add(normalizeRulesName(bonus.n));
   }
  }
 }
 return {assigned,rejected,remaining:slots.length-assigned.length,slots,culturalGrant};
}

export function culturalBonusEligible(feat:CompendiumFeat,adopted:AdoptedAccess,seen:ReadonlySet<string>,lookup:(name:string)=>CompendiumFeat|null=lookupCompendiumFeat){
 const key=normalizeRulesName(feat.n);
 return feat.c==='ancestry'&&feat.l===1&&!feat.ra&&!seen.has(key)&&matchesAdoptedAncestryFeat(feat.t,adopted.name)&&!(/you can (?:select|take) this feat only at (?:1st|first) level/i.test(feat.d))&&!(feat.t.includes('orc')&&['tusks','tusks (orc)'].includes(key))&&adopted.approvedNames.some(n=>normalizeRulesName(n)===key)&&missingEarlierAncestryPrerequisites(feat,seen,lookup).length===0;
}
export function culturalBonusOptions(adopted:AdoptedAccess|undefined,selected:readonly string[]){
 if(!adopted)return [];
 const seen=new Set(selected.map(normalizeRulesName));
 return listCompendiumFeats(f=>culturalBonusEligible(f,{...adopted,approvedNames:[f.n]},seen)).sort((a,b)=>a.n.localeCompare(b.n));
}

export function heritageGrantedFeats(ancestry:string,heritage:string):string[]{
 const source=sourceHeritage(ancestry,heritage);
 const grants=(source?.system.rules??[]).flatMap(r=>{
  if(r.key!=='GrantItem'||r.predicate?.length||typeof r.uuid!=='string')return [];
  const m=/^Compendium\.pf2e\.feats-srd\.Item\.(.+)$/.exec(r.uuid);
  // Foundry IDs are not names; leave arbitrary references unautomated.
  return m&&lookupCompendiumFeat(m[1])?[m[1]]:[];
 });
 // Verified Player Core 2 heritage, not in the initial source snapshot.
 if(ancestryKey(ancestry)==='catfolk'&&ancestryKey(heritage)==='nine lives catfolk')grants.push('Diehard');
 return [...new Set(grants)];
}

export function heritageSkillRanks(ancestry:string,heritage:string,level:number,choice?:SkillKey):Partial<Record<SkillKey,ProficiencyRank>>{
 if(ancestryKey(ancestry)==='human'&&ancestryKey(heritage)==='skilled human'&&choice)return {[choice]:level>=5?4:2};
 if(ancestryKey(ancestry)==='orc'&&ancestryKey(heritage)==='battle ready orc')return {intimidation:2};
 if(ancestryKey(ancestry)==='orc'&&ancestryKey(heritage)==='winter orc')return {survival:2};
 return {};
}

export function isAncientElf(ancestry:string,heritage:string){return ancestryKey(ancestry)==='elf'&&ancestryKey(heritage)==='ancient elf';}
export function ancientElfOptions(className:string){
 return listCompendiumFeats(f=>f.l===2&&f.t.includes('dedication')&&f.t.includes('multiclass')&&!f.n.toLowerCase().startsWith(className.toLowerCase()+' ')&&/ dedication$/i.test(f.n)).sort((a,b)=>a.n.localeCompare(b.n));
}
export function ancientElfDedication(ancestry:string,heritage:string,cls:string,choice?:string){
 if(!isAncientElf(ancestry,heritage)||!choice)return undefined;
 return ancientElfOptions(cls).find(f=>normalizeRulesName(f.n)===normalizeRulesName(choice));
}
export function isVersatileHuman(ancestry:string,heritage:string){
 return ancestryKey(ancestry)==='human'&&ancestryKey(heritage)==='versatile human';
}
export function isSkilledHuman(ancestry:string,heritage:string){
 return ancestryKey(ancestry)==='human'&&ancestryKey(heritage)==='skilled human';
}
export function validHeritageGeneralFeat(name?:string){
 if(!name)return null;
 const f=lookupCompendiumFeat(name);
 return f&&f.l===1&&f.t.includes('general')&&!f.t.includes('archetype')?f:null;
}

interface NaturalStrike {name:string;die:number;damageType:string;traits:string[]}
export function heritageNaturalStrikes(ancestry:string,heritage:string):NaturalStrike[]{
 const strikes:NaturalStrike[]=[];
 for(const r of sourceHeritage(ancestry,heritage)?.system.rules??[]){
  if(r.key!=='Strike'||r.category!=='unarmed'||r.group!=='brawling'||r.predicate?.length||r.range)continue;
  const base=(r.damage as {base?:{damageType?:unknown;dice?:unknown;die?:unknown}}|undefined)?.base;
  if(!base||base.dice!==1||typeof base.damageType!=='string'||typeof base.die!=='string'||!/^d[468]$/.test(base.die))continue;
  const slug=typeof r.baseType==='string'?r.baseType:typeof r.label==='string'?r.label.split('.').at(-1):undefined;
  if(!slug||!['jaws','claw','spine'].includes(slug.toLowerCase()))continue;
  const name=slug.charAt(0).toUpperCase()+slug.slice(1).toLowerCase();
  const traits=[...new Set(['unarmed',...(Array.isArray(r.traits)?r.traits.filter((t):t is string=>typeof t==='string'):[])])];
  strikes.push({name,die:Number(base.die.slice(1)),damageType:base.damageType,traits});
 }
 if(ancestryKey(ancestry)==='kobold'&&ancestryKey(heritage)==='strongjaw kobold'&&!strikes.length)
  strikes.push({name:'Jaws',die:6,damageType:'piercing',traits:['unarmed','finesse']});
 return strikes;
}

/** Natural attacks do not inherit the runes on a held weapon. Handwraps are separate equipment. */
export function buildHeritageWeapons(ancestry:string,heritage:string,level:number,attributes:Record<AttributeKey,number>,prof:ProficiencyRank,specialization:number,thief=false):WeaponAttack[]{
 return heritageNaturalStrikes(ancestry,heritage).map((s,i)=>{
  const finesse=s.traits.includes('finesse');
  return {id:'heritage-strike-'+i,name:s.name,group:'brawling',category:'unarmed',profRank:prof,attackBonus:(prof>0?level+prof:0)+(finesse?Math.max(attributes.str,attributes.dex):attributes.str),
   damageDice:1,damageDie:s.die,damageBonus:(thief&&finesse?attributes.dex:attributes.str)+specialization,
   damageType:s.damageType,propertyRunes:[],isRanged:false,reachFt:5,reload:0,loaded:true,traits:s.traits};
 });
}

type DyingFeat=Pick<ImportedFeat,'name'>;
const has=(feats:readonly DyingFeat[]|undefined,name:string)=>feats?.some(f=>normalizeRulesName(f.name)===name)??false;
export function deathThreshold(doomed:number,feats?:readonly DyingFeat[],heritage?:string){
 const diehard=has(feats,'diehard')||['hold scarred orc','nine lives catfolk'].includes(ancestryKey(heritage??''));
 return Math.max(1,(diehard?5:4)-doomed);
}
export function recoveryCheckDC(dying:number,feats?:readonly DyingFeat[],heritage?:string){
 const reduction=(has(feats,'toughness')?1:0)+(has(feats,'defy death')&&has(feats,'orc ferocity')?1:0);
 return 10-reduction+(ancestryKey(heritage??'')==='nine lives catfolk'?0:dying);
}
