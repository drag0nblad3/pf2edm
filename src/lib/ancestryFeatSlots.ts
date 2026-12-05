import type { AttributeKey, VisionType } from '../types/pf2e';
import { lookupCompendiumFeat, normalizeRulesName } from './pf2eRulesCompendium';

const key = (value:string) => value.trim().toLowerCase().replace(/[-_]+/g,' ').replace(/\s+/g,' ');
const aliases:Record<string,string> = {
  gnoll:'kholo', grippli:'tripkee', 'half elf':'aiuvarin', 'half orc':'dromaar',
  'aiuvarin (half elf)':'aiuvarin', 'dromaar (half orc)':'dromaar',
};
export const ancestryIdentity = (value:string) => aliases[key(value)] ?? key(value);
const versatile = new Set(['aiuvarin','dromaar','ardande','beastkin','changeling','dhampir','dragonblood','duskwalker','fadrim','hungerseed','naari','nephilim','oread','reflection','suli','sylph','talos','undine','aasimar','tiefling','ganzi','aphorite','ifrit']);

/** Exact identity only: ordinary heritage names never confer another ancestry. */
export function matchesAncestryFeat(traits:readonly string[], ancestry:string, heritage:string):boolean {
  const a=ancestryIdentity(ancestry), h=ancestryIdentity(heritage);
  const access=new Set([a]);
  if(versatile.has(h))access.add(h);
  if(h==='aiuvarin'||a==='aiuvarin'){access.add('elf');access.add('aiuvarin');}
  if(h==='dromaar'||a==='dromaar'){access.add('orc');access.add('dromaar');}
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

/** Compact reviewed base facts from the pinned offline ancestry and heritage
 * archive (ancestries-001.jsonl, heritages-001.jsonl). These are factual
 * identity/sight defaults, not compiler approvals or a full ancestry import.
 * Only exact unconditional senses and the explicit ancestry-low-light
 * upgrade predicate are projected here. No free-form feature text inference. */
const baseFacts: Record<string, {vision:VisionType;languages:readonly string[]}> = {
  "anadi":{vision:"normal",languages:["Anadi","Mwangi"]},
  "android":{vision:"low-light",languages:["Common","Androffan"]},
  "athamaru":{vision:"low-light",languages:["Common","Thalassic"]},
  "automaton":{vision:"low-light",languages:["Common","Utopian"]},
  "awakened animal":{vision:"normal",languages:["Common"]},
  "azarketi":{vision:"low-light",languages:["Common","Alghollthu"]},
  "bugbear":{vision:"darkvision",languages:["Common","Goblin"]},
  "catfolk":{vision:"low-light",languages:["Common","Amurrun"]},
  "centaur":{vision:"darkvision",languages:["Common","Fey"]},
  "conrasu":{vision:"normal",languages:["Mwangi","Rasu"]},
  "dragonet":{vision:"darkvision",languages:["Common","Draconic"]},
  "dwarf":{vision:"darkvision",languages:["Common","Dwarven"]},
  "elf":{vision:"low-light",languages:["Common","Elven"]},
  "faun":{vision:"low-light",languages:["Common","Fey"]},
  "fetchling":{vision:"darkvision",languages:["Common","Shadowtongue"]},
  "fleshwarp":{vision:"low-light",languages:["Common"]},
  "ghoran":{vision:"low-light",languages:["Common","Fey"]},
  "gnome":{vision:"low-light",languages:["Common","Fey","Gnomish"]},
  "goblin":{vision:"darkvision",languages:["Common","Goblin"]},
  "goloma":{vision:"normal",languages:["Goloma","Mwangi"]},
  "gremlin":{vision:"darkvision",languages:["Common","Fey"]},
  "halfling":{vision:"normal",languages:["Common","Halfling"]},
  "hobgoblin":{vision:"darkvision",languages:["Common","Goblin"]},
  "human":{vision:"normal",languages:["Common"]},
  "jotunborn":{vision:"low-light",languages:["Common","Jotun"]},
  "kashrishi":{vision:"normal",languages:["Common"]},
  "kholo":{vision:"low-light",languages:["Common","Kholo"]},
  "kitsune":{vision:"low-light",languages:["Common"]},
  "kobold":{vision:"darkvision",languages:["Common","Sakvroth"]},
  "leshy":{vision:"low-light",languages:["Common","Fey"]},
  "lizardfolk":{vision:"normal",languages:["Common","Iruxi"]},
  "merfolk":{vision:"low-light",languages:["Common","Thalassic"]},
  "minotaur":{vision:"darkvision",languages:["Common","Jotun"]},
  "nagaji":{vision:"low-light",languages:["Common","Nagaji"]},
  "nymph":{vision:"low-light",languages:["Common","Fey"]},
  "orc":{vision:"darkvision",languages:["Common","Orcish"]},
  "poppet":{vision:"darkvision",languages:["Common"]},
  "ratfolk":{vision:"low-light",languages:["Common","Ysoki"]},
  "samsaran":{vision:"low-light",languages:["Common","Samsaran"]},
  "sarangay":{vision:"normal",languages:["Common"]},
  "shisk":{vision:"darkvision",languages:["Mwangi","Shisk"]},
  "shoony":{vision:"low-light",languages:["Common","Shoony"]},
  "skeleton":{vision:"normal",languages:["Common","Necril"]},
  "sprite":{vision:"low-light",languages:["Common","Fey"]},
  "strix":{vision:"low-light",languages:["Common","Strix"]},
  "surki":{vision:"darkvision",languages:["Common","Surki"]},
  "tanuki":{vision:"normal",languages:["Common","Tanuki"]},
  "tengu":{vision:"low-light",languages:["Common","Tengu"]},
  "tripkee":{vision:"low-light",languages:["Common","Tripkee"]},
  "vanara":{vision:"normal",languages:["Common","Vanara"]},
  "vishkanya":{vision:"low-light",languages:["Common","Vishkanyan"]},
  "wayang":{vision:"darkvision",languages:["Common","Shadowtongue","Wayang"]},
  "yaksha":{vision:"low-light",languages:["Common","Fey","Yaksha"]},
  "yaoguai":{vision:"normal",languages:["Common"]},
};
const heritageSight: readonly {name:string;ancestry:string|null;vision:VisionType|'upgrade'}[] = [
  {"name":"abyssal merfolk","ancestry":"merfolk","vision":"darkvision"},
  {"name":"aiuvarin","ancestry":null,"vision":"low-light"},
  {"name":"ancient scale azarketi","ancestry":"azarketi","vision":"darkvision"},
  {"name":"ardande","ancestry":null,"vision":"upgrade"},
  {"name":"benthic athamaru","ancestry":"athamaru","vision":"darkvision"},
  {"name":"cave kholo","ancestry":"kholo","vision":"darkvision"},
  {"name":"cavern elf","ancestry":"elf","vision":"darkvision"},
  {"name":"changeling","ancestry":null,"vision":"upgrade"},
  {"name":"deep rat","ancestry":"ratfolk","vision":"darkvision"},
  {"name":"deny the traitor's rebirth","ancestry":"yaksha","vision":"darkvision"},
  {"name":"dhampir","ancestry":null,"vision":"upgrade"},
  {"name":"dromaar","ancestry":null,"vision":"low-light"},
  {"name":"duskwalker","ancestry":null,"vision":"upgrade"},
  {"name":"fadrim","ancestry":null,"vision":"upgrade"},
  {"name":"farsight goloma","ancestry":"goloma","vision":"low-light"},
  {"name":"fungus leshy","ancestry":"leshy","vision":"darkvision"},
  {"name":"nephilim","ancestry":null,"vision":"upgrade"},
  {"name":"nightglider strix","ancestry":"strix","vision":"darkvision"},
  {"name":"oread","ancestry":null,"vision":"upgrade"},
  {"name":"suli","ancestry":null,"vision":"upgrade"},
  {"name":"sylph","ancestry":null,"vision":"upgrade"},
  {"name":"twilight halfling","ancestry":"halfling","vision":"low-light"},
  {"name":"umbral gnome","ancestry":"gnome","vision":"darkvision"},
];
export function ancestryStartingLanguages(ancestry:string):string[]{
  return [...(baseFacts[ancestryIdentity(ancestry)]?.languages??['Common'])];
}
export function resolveAncestryVision(ancestry:string,heritage:string,features:readonly string[]=[],fallback:VisionType='normal'):VisionType{
  const a=ancestryIdentity(ancestry), h=ancestryIdentity(heritage);
  const base=baseFacts[a]?.vision??fallback;
  if(base==='darkvision')return base;
  const row=heritageSight.find(r=>r.name===h&&(r.ancestry===null||r.ancestry===a));
  const names=new Set(features.map(key));
  if((h==='dromaar'||a==='dromaar')&&names.has('orc sight')&&(base==='low-light'||row?.vision==='low-light'))return 'darkvision';
  if(row?.vision==='darkvision'||(row?.vision==='upgrade'&&base==='low-light')||names.has('darkvision')||names.has('greater darkvision'))return 'darkvision';
  if(base==='low-light'||row?.vision==='low-light'||row?.vision==='upgrade'||names.has('low light vision'))return 'low-light';
  return base;
}
const attributes=new Set<AttributeKey>(['str','dex','con','int','wis','cha']);
/** An ancestry free boost may offset a flaw, but cannot double a fixed boost. */
export function validAncestryBoosts(picks:readonly AttributeKey[],fixed:readonly AttributeKey[],count:number):AttributeKey[]{
  return [...new Set(picks)].filter(k=>attributes.has(k)&&!fixed.includes(k)).slice(0,count);
}

/** Reviewed additional-language lists from the ten native builder ancestries
 * in ancestries-001.jsonl. Other languages require independent access. */
const ancestryExtraLanguages:Record<string,readonly string[]>={
 dwarf:['Gnomish','Goblin','Jotun','Orcish','Petran','Sakvroth'],
 elf:['Draconic','Empyrean','Fey','Gnomish','Goblin','Kholo','Orcish'],
 gnome:['Draconic','Dwarven','Elven','Goblin','Jotun','Orcish'],
 goblin:['Draconic','Dwarven','Gnomish','Halfling','Kholo','Orcish'],
 halfling:['Dwarven','Elven','Gnomish','Goblin'],
 leshy:['Draconic','Elven','Gnomish','Goblin','Halfling','Sakvroth'],
 orc:['Goblin','Jotun','Petran','Sakvroth'],
 catfolk:['Draconic','Elven','Fey','Gnomish','Goblin','Halfling','Iruxi','Jotun'],
 kobold:['Aklo','Diabolic','Draconic','Dwarven','Empyrean','Fey','Gnomish','Petran'],
 human:[],
};
// Conservative common-language pool; regional/campaign access is not invented.
const commonLanguages=['Common','Draconic','Dwarven','Elven','Fey','Gnomish','Goblin','Halfling','Jotun','Orcish','Sakvroth'];
export function ancestryLanguagePlan(ancestry:string,heritage:string,int:number,choices:readonly string[]=[]){
 const identity=ancestryIdentity(ancestry),base=ancestryStartingLanguages(ancestry);
 const extra=identity==='human'?1:0,nomadic=identity==='halfling'&&ancestryIdentity(heritage)==='nomadic halfling'?2:0;
 const maximum=Math.max(0,Math.floor(Number.isFinite(int)?int:0))+extra+nomadic;
 const optionPool=identity==='human'||nomadic?[...commonLanguages,...(ancestryExtraLanguages[identity]??[])]:ancestryExtraLanguages[identity]??[];
 const options=[...new Set(optionPool)].filter(n=>!base.some(b=>key(b)===key(n))).sort();
 const selected:string[]=[];
 for(const choice of choices){
  if(selected.length>=maximum)break;
  const option=options.find(o=>key(o)===key(choice));
  if(option&&!selected.includes(option))selected.push(option);
 }
 return {base,options,maximum,selected,languages:[...base,...selected],complete:selected.length===Math.min(maximum,options.length)};
}
