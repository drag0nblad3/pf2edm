import {findDedication} from '../data/archetypes/dedications';
import featLinks from '../data/compendium/feats-source-links.json';
import {isDniFeat} from './compendium/contentDni';
import {reviewedRecoveryDedication,ownsMedicDedication} from './rules/imports/archetypeRecovery';
import type {CharacterSheet,ImportedFeat,ProficiencyRank} from '../types/pf2e';

export function applyOwnedDedicationSkillFloors(pc:CharacterSheet):CharacterSheet{
 const skills={...pc.skills};let changed=false;
 for(const feat of pc.feats){
  if(feat.category!=='Archetype'||!feat.slot||!Number.isSafeInteger(feat.level)||feat.level>pc.level)continue;
  const def=findDedication(feat.name);
  if(!def||feat.level<def.level||def.className?.toLowerCase()===pc.className.toLowerCase())continue;
  const sourceId='feats:'+def.foundryId;
  const ownsSource=(row:ImportedFeat)=>row.name===def.name&&row.category==='Archetype'&&!!row.slot&&
   Number.isSafeInteger(row.level)&&row.level>=def.level&&row.level<=pc.level&&
   (row.sourceLink?row.sourceLink.documentId===sourceId&&row.sourceLink.revision===featLinks.revision&&(!row.publishedFeatSourceId||row.publishedFeatSourceId===sourceId):row.publishedFeatSourceId===sourceId);
  if(!ownsSource(feat)||isDniFeat(def.name,sourceId)||pc.feats.filter(ownsSource).length!==1)continue;
  if(reviewedRecoveryDedication({n:feat.name,sourceId})&&!ownsMedicDedication(pc))continue;
  for(const g of def.skills??[]){
   if(g.kind!=='expert')continue;
   const current=skills[g.skill];if(!current)continue;
   const rank=(g.legendaryAt&&pc.level>=g.legendaryAt?8:g.masterAt&&pc.level>=g.masterAt?6:4) as ProficiencyRank;
   if(current.profRank>=rank)continue;
   skills[g.skill]={...current,profRank:rank,modifier:current.modifier+rank-current.profRank+(current.profRank===0?pc.level:0)};changed=true;
  }
 }
 return changed?{...pc,skills}:pc;
}
