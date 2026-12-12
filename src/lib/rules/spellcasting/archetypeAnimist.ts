import type {CharacterSheet,DailyResources,ImportedFeat,ProficiencyRank,SpellcasterProfile,SpellEntry} from '../../../types/pf2e';
import catalog from '../../../data/compendium/animist-apparitions.json';
import links from '../../../data/compendium/feats-source-links.json';
import {characterSourceRevision} from '../../characterSourceFacts';
import {lookupCompendiumFeat,normalizeRulesName} from '../../pf2eRulesCompendium';
import {isDniCompendiumFeat} from '../../compendium/contentDni';
import {resolveApparitionGrant} from './animistAttunement';

const ROOT='feats:5hFFM5TmhKYSQwtG';
const BASIC='feats:l64p70oQ6a3AtMq9';
type Owner={level:number;feats?:readonly ImportedFeat[];daily?:DailyResources};
export function archetypeApparitionOptions(){
 return catalog.revision===characterSourceRevision?catalog.records.filter(r=>r.rarity==='common'):[];
}
function acquired(owner:Owner,name:string,id:string,minimum:number){
 const feat=lookupCompendiumFeat(name);
 if(feat?.sourceId!==id||isDniCompendiumFeat(feat))return;
 const rows=(owner.feats??[]).filter(f=>f.publishedFeatSourceId===id);
 const row=rows[0];
 if(rows.length!==1||row.name!==name||row.category!=='Archetype'||!row.slot||row.level<minimum||row.level>owner.level||
  row.sourceLink&&(row.sourceLink.documentId!==id||row.sourceLink.revision!==links.revision))return;
 return row;
}
export function bondedApparition(owner:Owner){
 const root=acquired(owner,'Animist Dedication',ROOT,2);
 const label=root?.extra?.split(' · ').find(s=>s.startsWith('Apparition: '))?.slice(12);
 return label?archetypeApparitionOptions().find(r=>r.name===label):undefined;
}
export function apparitionAccessSpells(owner:Owner,sc:SpellcasterProfile):SpellEntry[]{
 if(sc.archetypeDedicationSourceId!==ROOT||sc.castingSource!=='archetype'||sc.castingType!=='prepared'||sc.tradition!=='divine'||sc.ability!=='wis')return [];
 const root=acquired(owner,'Animist Dedication',ROOT,2),record=bondedApparition(owner);
 if(!root||!record)return [];
 const basic=acquired(owner,'Basic Animist Spellcasting',BASIC,4);
 return record.spells.filter(s=>s.rank===0||basic&&root.slot!==basic.slot&&basic.level>root.level&&(sc.slotsMax[s.rank]??0)>0)
  .flatMap(s=>{const entry=resolveApparitionGrant(s,owner.level);return entry?[entry]:[];});
}
/** Source-derived grant entries supply access, not additional prepared slots. */
export function projectArchetypeApparitionSpells(owner:Owner,sc:SpellcasterProfile):SpellcasterProfile{
 const grants=apparitionAccessSpells(owner,sc);
 if(!grants.length)return sc;
 return {...sc,spells:[...sc.spells.filter(s=>!grants.some(g=>normalizeRulesName(g.name)===normalizeRulesName(s.name))),...grants]};
}
export function attuneArchetypeApparition(owner:Owner,daily:DailyResources,attune:boolean):DailyResources{
 const record=bondedApparition(owner);
 if(!record)return daily;
 const next={...daily};
 if(attune)next.archetypeApparitionAttunedId=record.id;else delete next.archetypeApparitionAttunedId;
 return next;
}
type Lore=CharacterSheet['lores'][number];
/** Project a floor only while the exact bonded apparition is attuned.
 * Never persist or use this temporary rank for character advancement. */
export function archetypeApparitionLores(owner:Owner,lores:readonly Lore[],intelligence:number|undefined):Lore[]{
 const record=bondedApparition(owner);
 const result=lores.map(l=>({...l}));
 if(!record||owner.daily?.archetypeApparitionAttunedId!==record.id||!Number.isSafeInteger(intelligence))return result;
 const floor:ProficiencyRank=owner.level>=16?6:owner.level>=8?4:2;
 for(const name of record.lores){
  const hits=result.filter(l=>normalizeRulesName(l.name).replace(/ lore$/,'')===normalizeRulesName(name).replace(/ lore$/,''));
  if(hits.length>1)continue;
  const old=hits[0];
  if(!old)result.push({name,profRank:floor,modifier:intelligence!+owner.level+floor});
  else if(old.profRank<floor){old.modifier+=floor-old.profRank+(old.profRank===0?owner.level:0);old.profRank=floor;}
 }
 return result;
}
