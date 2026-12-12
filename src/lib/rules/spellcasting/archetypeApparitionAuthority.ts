import type {CharacterSheet,DailyResources,ImportedFeat,ProficiencyRank} from '../../../types/pf2e';
import catalog from '../../../data/compendium/animist-apparitions.json';
import links from '../../../data/compendium/feats-source-links.json';
import {characterSourceRevision} from '../../characterSourceFacts';
import {isDniCompendiumFeat} from '../../compendium/contentDni';

export const ANIMIST_ARCHETYPE_ROOT='feats:5hFFM5TmhKYSQwtG';
export const ANIMIST_ARCHETYPE_BASIC='feats:l64p70oQ6a3AtMq9';
export type ApparitionOwner={level:number;feats?:readonly ImportedFeat[];daily?:DailyResources};
export function archetypeApparitionOptions(){
 return catalog.revision===characterSourceRevision?catalog.records.filter(r=>r.rarity==='common'):[];
}
export function acquiredApparitionFeat(owner:ApparitionOwner,name:string,id:string,minimum:number){
 if((links.matches as Record<string,string>)[name.toLowerCase()]!==id||isDniCompendiumFeat({n:name,sourceId:id}))return;
 const rows=(owner.feats??[]).filter(f=>f.publishedFeatSourceId===id);
 const row=rows[0];
 if(rows.length!==1||row.name!==name||row.category!=='Archetype'||!row.slot||row.level<minimum||row.level>owner.level||
  row.sourceLink&&(row.sourceLink.documentId!==id||row.sourceLink.revision!==links.revision))return;
 return row;
}
export function bondedApparition(owner:ApparitionOwner){
 const root=acquiredApparitionFeat(owner,'Animist Dedication',ANIMIST_ARCHETYPE_ROOT,2);
 const label=root?.extra?.split(' · ').find(s=>s.startsWith('Apparition: '))?.slice(12);
 return label?archetypeApparitionOptions().find(r=>r.name===label):undefined;
}
const loreKey=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
export function attuneArchetypeApparition(owner:ApparitionOwner,daily:DailyResources,attune:boolean):DailyResources{
 const record=bondedApparition(owner);
 if(!record)return daily;
 const next={...daily};
 if(attune)next.archetypeApparitionAttunedId=record.id;else delete next.archetypeApparitionAttunedId;
 return next;
}
type Lore=CharacterSheet['lores'][number];
/** Project a floor only while the exact bonded apparition is attuned.
 * Never persist or use this temporary rank for character advancement. */
type PartialLore=Omit<Lore,'profRank'>&{profRank?:ProficiencyRank};
export function archetypeApparitionLores(owner:ApparitionOwner,lores:readonly Lore[],intelligence:number|undefined):Lore[];
export function archetypeApparitionLores(owner:ApparitionOwner,lores:readonly PartialLore[],intelligence:number|undefined):PartialLore[];
export function archetypeApparitionLores(owner:ApparitionOwner,lores:readonly PartialLore[],intelligence:number|undefined):PartialLore[]{
 const record=bondedApparition(owner);
 const result=lores.map(l=>({...l}));
 if(!record||owner.daily?.archetypeApparitionAttunedId!==record.id||!Number.isSafeInteger(intelligence))return result;
 const floor:ProficiencyRank=owner.level>=16?6:owner.level>=8?4:2;
 for(const name of record.lores){
  const hits=result.filter(l=>loreKey(l.name).replace(/ lore$/,'')===loreKey(name).replace(/ lore$/,''));
  if(hits.length>1)continue;
  const old=hits[0];
  if(!old)result.push({name,profRank:floor,modifier:intelligence!+owner.level+floor});
  else if(old.profRank!==undefined&&old.profRank<floor){old.modifier+=floor-old.profRank+(old.profRank===0?owner.level:0);old.profRank=floor;}
 }
 return result;
}
