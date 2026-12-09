import {versatileHeritage,versatileHeritageAllowed} from '../data/characterBuilder/versatileHeritages';
import type { AttributeKey, VisionType } from '../types/pf2e';
import { lookupCompendiumFeat, normalizeRulesName } from './pf2eRulesCompendium';
import { ancestryIdentity, ancestrySourceFacts, heritageSourceFacts } from './characterSourceFacts';
export { ancestryIdentity } from './characterSourceFacts';

const key = (value:string) => value.trim().toLowerCase().replace(/[-_]+/g,' ').replace(/\s+/g,' ');
/** Resolve the heritage owner and unconditional ancestry access from published records.
 * General actor traits (e.g. amphibious) do not themselves grant another ancestry's feats. */
export function matchesAncestryFeat(traits:readonly string[], ancestry:string, heritage:string):boolean {
  const a=ancestryIdentity(ancestry);
  const source=heritageSourceFacts(ancestry,heritage);
  const access=new Set([a]);
  if(source){
    if(source.ancestry===null&&versatileHeritageAllowed(ancestry,heritage)){
      access.add(ancestryIdentity(source.name));
      for(const t of versatileHeritage(heritage)?.additionalFeatTraits??[])access.add(ancestryIdentity(t));
    }
    for(const alias of source.countsAs)access.add(ancestryIdentity(alias));
  }
  // Some older sheets encode a versatile heritage as the ancestry itself.
  const legacy=heritageSourceFacts('',ancestry);
  if(legacy?.ancestry===null)for(const alias of legacy.countsAs)access.add(ancestryIdentity(alias));
  return traits.some(t=>access.has(ancestryIdentity(t)));
}

/** "Adopted Ancestry (Elf)" or "Adopted Ancestry: Elf" -> "elf". */
export function adoptedAncestryChoice(name:string):string|undefined{
  const m=/^adopted ancestry\s*(?:\(([^)]+)\)|:\s*(.+))$/i.exec(name.trim());
  const choice=(m?.[1]??m?.[2])?.trim();
  return choice?ancestryIdentity(choice):undefined;
}

export interface AncestryFeatSlot { level:number; label:string; paragon?:boolean }
export interface AncestryFeatSelection {
  ancestryName:string; heritageName:string; level:number; selectedFeats:readonly string[];
}
export function ancestryFeatSlots(level:number, paragon=false):AncestryFeatSlot[]{
  if(!Number.isSafeInteger(level)||level<1||level>20)return [];
  const slots=[1,5,9,13,17].filter(l=>l<=level).map(l=>({level:l,label:'Ancestry Feat '+l}));
  return [...slots,...(paragon&&level>=3?[{level:3,label:'Ancestral Paragon',paragon:true}]:[])].sort((a,b)=>a.level-b.level);
}

/** A budget and acquisition-order audit. Unmodeled cultural grants and repeatable
 * choices remain manual. Paragon must be independently verified by the caller. */
export function auditAncestryFeatSlots(d:AncestryFeatSelection,paragon=false){
  const slots=ancestryFeatSlots(d.level,paragon);
  const assigned=new Map<number,AncestryFeatSlot>();
  const unmatched:string[]=[];
  const seen=new Set<string>();
  let lineage=false;
  let adopted:string|undefined;
  for(const [index,name] of d.selectedFeats.entries()){
    // Adopted Ancestry (Player Core general feat): ancestry feats of the chosen
    // ancestry are available from the next pick on. Physiology limits stay GM-judged.
    const adoption=adoptedAncestryChoice(name);
    if(adoption&&adoption!==ancestryIdentity(d.ancestryName)){adopted ??= adoption;continue;}
    const feat=lookupCompendiumFeat(name);
    if(feat?.c!=='ancestry')continue;
    const nameKey=normalizeRulesName(feat.n);
    const slot=slots[assigned.size];
    const isLineage=feat.t.includes('lineage');
    const firstOnly=isLineage||(feat.t.includes('orc')&&['tusks','tusks (orc)'].includes(nameKey))||/you can (?:select|take) this feat only at (?:1st|first) level/i.test(feat.d);
    if(!slot||feat.l>slot.level||!(matchesAncestryFeat(feat.t,d.ancestryName,d.heritageName)||adopted!==undefined&&!isLineage&&matchesAncestryFeat(feat.t,adopted,adopted))||seen.has(nameKey)||
       (firstOnly&&slot.level!==1)||(isLineage&&lineage)||(slot.paragon&&(feat.l!==1||isLineage))||
       (ancestryIdentity(d.heritageName)==='jinxed halfling'&&nameKey==='halfling luck')){
      unmatched.push(name);continue;
    }
    // Only reject fully modeled heritage alternatives and known ancestry feats.
    const missing=(feat.pre??'').split(/;\s*/).some(raw=>{
      const clause=raw.trim().replace(/@UUID\[[^\]]*\]\{([^}]+)\}/g,'$1').replace(/<[^>]*>/g,'').trim();
      if(!clause)return false;
      const heritageAlternatives=clause.split(/\s+or\s+/i);
      if(heritageAlternatives.every(option=>/^[\w\s'’-]+ heritage$/i.test(option.trim())))
        return !heritageAlternatives.some(option=>ancestryIdentity(option.trim().replace(/\s+heritage$/i,''))===ancestryIdentity(d.heritageName));
      const exact=lookupCompendiumFeat(clause);
      const alternatives=exact?[exact]:clause.split(/\s+or\s+/i).map(n=>lookupCompendiumFeat(n.trim()));
      return alternatives.length>0&&alternatives.every(f=>f?.c==='ancestry')&&!alternatives.some(f=>f&&seen.has(normalizeRulesName(f.n)));
    });
    if(missing){unmatched.push(name);continue;}
    assigned.set(index,slot);seen.add(nameKey);lineage ||= isLineage;
  }
  return {slots,assigned,unmatched,used:assigned.size};
}

/** Display labels only; language membership comes from archived IDs. */
const displayLanguage=(id:string)=>id.charAt(0).toUpperCase()+id.slice(1);
export function ancestryStartingLanguages(ancestry:string):string[]{
  const source=ancestrySourceFacts(ancestry);
  if(!source)return ['Common'];
  return [...source.languages].sort((a,b)=>Number(b==='common')-Number(a==='common')).map(displayLanguage);
}
export function resolveAncestryVision(ancestry:string,heritage:string,features:readonly string[]=[],fallback:VisionType='normal'):VisionType{
  const a=ancestryIdentity(ancestry);
  const source=ancestrySourceFacts(a);
  const base:VisionType=source?.vision==='darkvision'?'darkvision':source?.vision==='low-light-vision'?'low-light':source?.vision==='normal'?'normal':fallback;
  if(base==='darkvision')return base;
  const row=heritageSourceFacts(ancestry,heritage);
  const senses=row?.senses.filter(rule=>rule.predicate.length===0||
    (base==='low-light'&&rule.predicate.length===1&&rule.predicate[0]==='self:low-light-vision:from-ancestry'))??[];
  const names=new Set(features.map(key));
  if(senses.some(r=>r.selector==='darkvision')||names.has('darkvision')||names.has('greater darkvision'))return 'darkvision';
  const h=ancestryIdentity(heritage);
  // Hag's Sight (changeling) grants darkvision with no prerequisite.
  if(h==='changeling'&&names.has("hag's sight"))return 'darkvision';
  // Draconic Sight: low-light vision, or darkvision if the ancestry already grants low-light vision.
  if(h==='dragonblood'&&names.has('draconic sight'))return base==='low-light'?'darkvision':'low-light';
  const lowLight=base==='low-light'||senses.some(r=>r.selector==='low-light-vision')||names.has('low light vision');
  // Feats whose prerequisite is low-light vision and which grant darkvision:
  // Orc Sight (orc), Eyes of Night (dhampir), Gravesight (duskwalker), Nephilim Eyes (nephilim).
  if(lowLight&&(names.has('orc sight')||(h==='dhampir'&&names.has('eyes of night'))||(h==='duskwalker'&&names.has('gravesight'))||(h==='nephilim'&&names.has('nephilim eyes'))))return 'darkvision';
  if(lowLight)return 'low-light';
  return base;
}
const attributes=new Set<AttributeKey>(['str','dex','con','int','wis','cha']);
/** An ancestry free boost may offset a flaw, but cannot double a fixed boost. */
export function validAncestryBoosts(picks:readonly AttributeKey[],fixed:readonly AttributeKey[],count:number):AttributeKey[]{
  return [...new Set(picks)].filter(k=>attributes.has(k)&&!fixed.includes(k)).slice(0,count);
}

// Conservative common-language pool; regional/campaign access is not invented.
const commonLanguages=['Common','Draconic','Dwarven','Elven','Fey','Gnomish','Goblin','Halfling','Jotun','Orcish','Sakvroth'];
export function ancestryLanguagePlan(ancestry:string,heritage:string,int:number,choices:readonly string[]=[]){
 const source=ancestrySourceFacts(ancestry),heritageSource=heritageSourceFacts(ancestry,heritage),base=ancestryStartingLanguages(ancestry);
 const extra=source?.additionalLanguageCount??0,heritageExtra=heritageSource?.extraLanguageCount??0;
 const maximum=Math.max(0,Math.floor(Number.isFinite(int)?int:0))+extra+heritageExtra;
 const additional=(source?.additionalLanguages??[]).map(displayLanguage);
 const optionPool=[...(extra>0||heritageExtra>0?[...commonLanguages,...additional]:additional),...(versatileHeritage(heritage)?.extraLanguages??[])];
 const options=[...new Set(optionPool)].filter(n=>!base.some(b=>key(b)===key(n))).sort();
 const selected:string[]=[];
 for(const choice of choices){
  if(selected.length>=maximum)break;
  const option=options.find(o=>key(o)===key(choice));
  if(option&&!selected.includes(option))selected.push(option);
 }
 return {base,options,maximum,selected,languages:[...base,...selected],complete:selected.length===Math.min(maximum,options.length)};
}

/** A full Intelligence boost can add any common language; preserve the
 * ancestry/heritage's existing additional options and already-known languages.
 * Campaign-specific uncommon access must be supplied by the owning rules. */
export function advancementLanguageOptions(ancestry:string,heritage:string,known:readonly string[]):string[]{
 const plan=ancestryLanguagePlan(ancestry,heritage,0);
 const owned=new Set([...known,...plan.base].map(key));
 return [...new Map([...commonLanguages,...plan.options].filter(n=>!owned.has(key(n))).map(n=>[key(n),n])).values()].sort();
}
