import { lookupCompendiumFeat, normalizeRulesName } from './pf2eRulesCompendium';

const key = (value:string) => value.trim().toLowerCase().replace(/[-_]+/g,' ').replace(/\s+/g,' ');
const aliases:Record<string,string> = {
  gnoll:'kholo', grippli:'tripkee', 'half elf':'aiuvarin', 'half orc':'dromaar',
  'aiuvarin (half elf)':'aiuvarin', 'dromaar (half orc)':'dromaar',
};
const identity = (value:string) => aliases[key(value)] ?? key(value);
const versatile = new Set(['aiuvarin','dromaar','ardande','beastkin','changeling','dhampir','dragonblood','duskwalker','fadrim','hungerseed','naari','nephilim','oread','reflection','suli','sylph','talos','undine','aasimar','tiefling','ganzi','aphorite','ifrit']);

/** Exact identity only: ordinary heritage names never confer another ancestry. */
export function matchesAncestryFeat(traits:readonly string[], ancestry:string, heritage:string):boolean {
  const a=identity(ancestry), h=identity(heritage);
  const access=new Set([a]);
  if(versatile.has(h))access.add(h);
  if(h==='aiuvarin'||a==='aiuvarin'){access.add('elf');access.add('aiuvarin');}
  if(h==='dromaar'||a==='dromaar'){access.add('orc');access.add('dromaar');}
  return traits.some(t=>access.has(identity(t)));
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
  for(const [index,name] of d.selectedFeats.entries()){
    const feat=lookupCompendiumFeat(name);
    if(feat?.c!=='ancestry')continue;
    const nameKey=normalizeRulesName(feat.n);
    const slot=slots[assigned.size];
    const isLineage=feat.t.includes('lineage');
    const firstOnly=isLineage||(feat.t.includes('orc')&&['tusks','tusks (orc)'].includes(nameKey))||/you can (?:select|take) this feat only at (?:1st|first) level/i.test(feat.d);
    if(!slot||feat.l>slot.level||!matchesAncestryFeat(feat.t,d.ancestryName,d.heritageName)||seen.has(nameKey)||
       (firstOnly&&slot.level!==1)||(isLineage&&lineage)||(slot.paragon&&(feat.l!==1||isLineage))||
       (identity(d.heritageName)==='jinxed halfling'&&nameKey==='halfling luck')){
      unmatched.push(name);continue;
    }
    // Only reject prerequisite clauses entirely resolved to known ancestry feats.
    const missing=(feat.pre??'').split(/;\s*/).some(raw=>{
      const clause=raw.trim().replace(/@UUID\[[^\]]*\]\{([^}]+)\}/g,'$1').replace(/<[^>]*>/g,'').trim();
      if(!clause)return false;
      const exact=lookupCompendiumFeat(clause);
      const alternatives=exact?[exact]:clause.split(/\s+or\s+/i).map(n=>lookupCompendiumFeat(n.trim()));
      return alternatives.length>0&&alternatives.every(f=>f?.c==='ancestry')&&!alternatives.some(f=>f&&seen.has(normalizeRulesName(f.n)));
    });
    if(missing){unmatched.push(name);continue;}
    assigned.set(index,slot);seen.add(nameKey);lineage ||= isLineage;
  }
  return {slots,assigned,unmatched,used:assigned.size};
}
