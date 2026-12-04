import { lookupCompendiumFeat } from './pf2eRulesCompendium';
import { canonicalFeatName, featKind } from './rulesFilter';
import catalog from '../data/compendium/runtime-feat-rules.json';

export interface GeneralFeatSlot { level:number; label:string }
export interface GeneralFeatSelection {
  level:number; ancestryName:string; heritageName:string; selectedFeats:string[];
  reviewedGeneralChoices?: readonly {slotLabel:string;documentId:string}[];
}
// Exact source choices are intentionally scoped to the reviewed M3/M4 pilots.
// Other name-only general feats can occupy a normal slot but are not source approvals.
export const REVIEWED_GENERAL_FEATS = [
  {documentId:'feats:2kwXTUjYYhoAGySr',name:'Incredible Initiative',level:1,actionType:'passive'},
  {documentId:'feats:jM72TjJ965jocBV8',name:'Shield Block',level:1,actionType:'reaction'},
  {documentId:'feats:Ux73dmoF8KnavyUD',name:'Fleet',level:1,actionType:'passive'},
] as const;
export function generalFeatSlots(d:GeneralFeatSelection):GeneralFeatSlot[]{
  const slots:GeneralFeatSlot[]=[];
  if(d.ancestryName==='Human'&&d.heritageName==='Versatile Human'&&d.level>=1)slots.push({level:1,label:'Versatile Human'});
  for(const level of [3,7,11,15,19])if(level<=d.level)slots.push({level,label:'General Feat '+level});
  return slots;
}
export function exactGeneralFeat(documentId:string){
  const row=REVIEWED_GENERAL_FEATS.find(r=>r.documentId===documentId);
  if(!row)return undefined;
  const sources=catalog.records.filter(r=>r.id===documentId&&r.name===row.name&&r.publication.remaster&&r.publication.license==='ORC');
  const feat=lookupCompendiumFeat(row.name);
  if(sources.length!==1||sources[0].system.actionType.value!==row.actionType||!feat||feat.n!==row.name||feat.l!==row.level||feat.src!==sources[0].publication.title||!feat.rm||feat.ra||feat.pre||featKind(feat)!=='general')return undefined;
  return {...row,revision:catalog.revision,sourceBook:feat.src};
}
/** Reserve explicit slot choices first. Name-only choices retain their own
 * native slot budget, but never acquire a compiler identity by name. */
export function auditGeneralFeatSlots(d:GeneralFeatSelection,alreadyOwned:readonly string[]=[]){
  const slots=generalFeatSlots(d), used=new Set<string>(), seen=new Set(alreadyOwned.map(canonicalFeatName));
  const assigned=new Map<number,GeneralFeatSlot>();
  const exact:Array<{slot:GeneralFeatSlot;source:NonNullable<ReturnType<typeof exactGeneralFeat>>}>=[];
  const unmatched:string[]=[];
  for(const pick of d.reviewedGeneralChoices??[]){
    const source=exactGeneralFeat(pick.documentId),slot=slots.find(s=>s.label===pick.slotLabel);
    if(!source||!slot||used.has(slot.label)||source.level>slot.level||seen.has(canonicalFeatName(source.name))){
      unmatched.push(pick.documentId+' ('+pick.slotLabel+')');continue;
    }
    used.add(slot.label);seen.add(canonicalFeatName(source.name));exact.push({slot,source});
  }
  for(const [index,name] of d.selectedFeats.entries()){
    const feat=lookupCompendiumFeat(name);
    if(!feat||featKind(feat)!=='general')continue;
    const key=canonicalFeatName(feat.n);
    if(seen.has(key)){unmatched.push(name);continue;}
    const slot=slots.find(s=>!used.has(s.label)&&feat.l<=s.level);
    if(!slot){unmatched.push(name);continue;}
    used.add(slot.label);seen.add(key);assigned.set(index,slot);
  }
  return {slots,assigned,exact,unmatched,used:used.size};
}
