import {ownsGrantedMulticlassFeat} from '../../archetypeClassFeatSources';
import {dragonArcanaAccess,resolveDragonArcanaSpell} from './dragonArcana';
import {archetypeRankOneGrants} from './archetypeRankOneGrants';
import type {CharacterSheet,ImportedFeat,SpellcasterProfile,ProficiencyRank,SkillKey} from '../../../types/pf2e';
import featLinks from '../../../data/compendium/feats-source-links.json';
import {findDedication} from '../../../data/archetypes/dedications';
import {lookupCompendiumFeat,lookupCompendiumSpell,normalizeRulesName,type CompendiumFeat} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {isDniCompendiumFeat,isDniCompendiumSpell} from '../../compendium/contentDni';
import {projectArchetypeApparitionSpells} from './archetypeAnimist';
import {reviewedCastingDedication} from './archetypeDedicationAcquisition';
import {getArchetypeSlotsForRankAtLevel} from '../../pf2eClassProgression';

type Skills=Partial<Record<SkillKey,number>>;
export const skillForTradition:Partial<Record<SpellcasterProfile['tradition'],SkillKey>>={arcane:'arcana',divine:'religion',occult:'occultism',primal:'nature'};
const breadth:Readonly<Record<string,string>>={Bard:'Occult Breadth',Cleric:'Divine Breadth',Druid:'Primal Breadth',Oracle:'Mysterious Breadth',Sorcerer:'Bloodline Breadth',Witch:"Patron's Breadth",Wizard:'Arcane Breadth'};
const reviewed=new Set(['Animist','Bard','Cleric','Druid','Magus','Necromancer','Oracle','Psychic','Sorcerer','Witch','Wizard','Eldritch Archer','Rivethun Involutionist']);
function acquired(feats:readonly ImportedFeat[],name:string,level:number){
 const source=lookupCompendiumFeat(name);
 if(!source?.sourceId||isDniCompendiumFeat(source))return;
 const matches=feats.filter(f=>f.publishedFeatSourceId===source.sourceId&&f.name===source.n&&f.category==='Archetype'&&!!f.slot&&Number.isSafeInteger(f.level)&&f.level>=source.l&&f.level<=level);
 return matches.length===1?matches[0]:undefined;
}
/** Standard rank entitlement only; no chosen repertoire, spellbook entries,
 * patron/apparition spells, or additional restricted resource is invented. */
export function reviewedArchetypeSlots(sc:SpellcasterProfile,feats:readonly ImportedFeat[],level:number,skills:Skills){
 const id=sc.archetypeDedicationSourceId;
 if(sc.castingSource!=='archetype'||!id||sc.castingType==='innate')return;
 const dedication=feats.find(f=>f.publishedFeatSourceId===id);
 const def=dedication&&findDedication(dedication.name),name=def&&(def.className??def.name.replace(/ Dedication$/, ''));
 if(!def||!name||!reviewed.has(name)||'feats:'+def.foundryId!==id||!def.spellcasting)return;
 if(!acquired(feats,def.name,level)||sc.castingType!==def.spellcasting.castingType)return;
 const spec=def.spellcasting,abilities=Array.isArray(spec.ability)?spec.ability:[spec.ability];
 if(!abilities.includes(sc.ability)||spec.tradition!=='option'&&spec.tradition!=='choice'&&spec.tradition!==sc.tradition)return;
 const skill=skillForTradition[sc.tradition];
 if(!skill)return;
 const track=name==='Rivethun Involutionist'?'Rivethun':name;
 const base=acquired(feats,'Basic '+track+' Spellcasting',level);
 const expert=base&&acquired(feats,'Expert '+track+' Spellcasting',level);
 const master=expert&&acquired(feats,'Master '+track+' Spellcasting',level);
 const distinct=(...rows:(ImportedFeat|undefined)[])=>new Set(rows.map(f=>f?.slot)).size===rows.length;
 const basic=!!base&&base.level>dedication!.level&&distinct(dedication,base);
 // Eldritch Archer's pinned expert/master feats require the preceding feat,
 // not mastery of a tradition skill. All reviewed multiclass chains retain it.
 const needsSkill=name!=='Eldritch Archer';
 const expertOwned=basic&&!!expert&&expert.level>base!.level&&distinct(dedication,base,expert)&&(!needsSkill||(skills[skill]??0)>=6);
 const masterOwned=expertOwned&&!!master&&master.level>expert!.level&&distinct(dedication,base,expert,master)&&(!needsSkill||(skills[skill]??0)>=8);
 const tiers={basic,expert:expertOwned,master:masterOwned};
 const slotsMax:Record<number,number>={};
 for(let r=1;r<=8;r++){const n=getArchetypeSlotsForRankAtLevel(level,r,tiers);if(n)slotsMax[r]=n;}
 const extra=breadth[name]&&acquired(feats,breadth[name],level);
 const highest=Math.max(0,...Object.keys(slotsMax).map(Number));
 if(basic&&extra&&extra.level>base!.level&&distinct(dedication,base,extra)&&extra.slot!==expert?.slot&&extra.slot!==master?.slot)for(let r=1;r<=highest-2;r++)if(slotsMax[r])slotsMax[r]++;
 return {slotsMax,rank:(masterOwned?6:expertOwned?4:2) as ProficiencyRank,owner:name,fullList:name==='Druid'||basic&&['Animist','Cleric'].includes(name),cantripsPrepared:(spec.cantripsPrepared??spec.cantripsKnown)+(name==='Wizard'&&ownsGrantedMulticlassFeat({level,feats},'feats:A7ofsoPva0UtjqrX','Cantrip Expansion','wizard',2)?2:0),signatureLimit:sc.castingType==='spontaneous'?(Number(basic&&level>=6)+Number(expertOwned)+Number(masterOwned)):0};
}
export function advanceArchetypeSlotCapacity(sc:SpellcasterProfile,before:ReturnType<typeof reviewedArchetypeSlots>,after:ReturnType<typeof reviewedArchetypeSlots>,highlights:string[]):SpellcasterProfile{
 if(!before||!after||sc.fontSlots||sc.curriculum||sc.batterySlotRank)return sc;
 // Aggregate or opaque imported capacities cannot be safely split.
 const keys=new Set([...Object.keys(sc.slotsMax),...Object.keys(before.slotsMax)]);
 if([...keys].some(k=>(sc.slotsMax[Number(k)]??0)!==(before.slotsMax[Number(k)]??0)))return sc;
 const slotsMax={...after.slotsMax},slotsUsed={...sc.slotsUsed};
 for(const [key,capacity] of Object.entries(slotsMax)){
  const r=Number(key),previous=sc.slotsMax[r]??0;
  if(capacity<previous)return sc;
  if(capacity>previous){slotsUsed[r]??=0;highlights.push(sc.name+': +'+(capacity-previous)+' rank '+r+' slot(s); choose eligible spells');}
 }
 return {...sc,slotsMax,slotsUsed,...(after.fullList?{preparationAccess:'tradition' as const}:{})};
}

/** Imported profiles may bind only an exact, unambiguous dedication label,
 * acquired source and matching observed ordinary capacity. Keep aggregate
 * and custom spell pools opaque rather than reallocating their resources. */
export function bindImportedArchetypePools(pools:readonly SpellcasterProfile[],feats:readonly ImportedFeat[],className:string,level:number,skills:Skills):SpellcasterProfile[]{
 const candidates=pools.map(sc=>{
  if(sc.castingType==='innate')return {...sc,castingSource:'innate' as const};
  const label=sc.name.trim().toLowerCase();
  const owned=feats.filter(f=>{
   const def=findDedication(f.name),name=def&&(def.className??def.name.replace(/ Dedication$/, ''));
   if(!name||name.toLowerCase()===className.trim().toLowerCase()||!f.publishedFeatSourceId)return false;
   const owner=name.toLowerCase(),trad=sc.tradition;
   return [owner,owner+' dedication',owner+' ('+trad+')',owner+' dedication ('+trad+')',owner+' spellcasting'].includes(label);
  });
  if(owned.length!==1)return sc;
  const candidate={...sc,castingSource:'archetype' as const,archetypeDedicationSourceId:owned[0].publishedFeatSourceId};
  const entitlement=reviewedArchetypeSlots(candidate,feats,level,skills);
  if(!entitlement||sc.fontSlots||sc.curriculum||sc.batterySlotRank)return sc;
  const ranks=new Set([...Object.keys(sc.slotsMax),...Object.keys(entitlement.slotsMax)]);
  return [...ranks].every(k=>(sc.slotsMax[Number(k)]??0)===(entitlement.slotsMax[Number(k)]??0))?{...candidate,...(entitlement.fullList?{preparationAccess:'tradition' as const}:{})}:sc;
 });
 return candidates.map((sc,i)=>sc.archetypeDedicationSourceId&&candidates.filter(p=>p.archetypeDedicationSourceId===sc.archetypeDedicationSourceId).length!==1?pools[i]:sc);
}

/** Unfilled, source-owned acquisition choices, not free daily repertoire
 * replacement. Spellbooks with broader lower-rank choices use the conservative
 * exact-rank path; learned extras are never deleted. */
export function archetypeSpellChoices(sc:SpellcasterProfile,feats:readonly ImportedFeat[],level:number,skills:Skills){
 const entitlement=reviewedArchetypeSlots(sc,feats,level,skills);
 if(!entitlement)return [];
 const root=feats.find(f=>f.publishedFeatSourceId===sc.archetypeDedicationSourceId);
 const source=root&&lookupCompendiumFeat(root.name),def=root&&findDedication(root.name);
 const knownCantrips=sc.spells.filter(s=>(s.rank===0||s.isCantrip)&&!s.isFocus&&!s.isInnate).length;
 const limit=sc.archetypeCantripAcquisition&&source&&(reviewedCastingDedication(source)||source.sourceId==='feats:uiX2xS6vTBRBjxdA')?def?.spellcasting?.cantripsKnown??0:0;
 const cantripChoices=limit>knownCantrips?[{rank:0,remaining:limit-knownCantrips}]:[];
 if(entitlement.fullList)return cantripChoices;
 return [...cantripChoices,...Object.entries(entitlement.slotsMax).flatMap(([key,slots])=>{
  const rank=Number(key);
  if((sc.slotsMax[rank]??0)!==slots)return [];
  const limit=sc.castingType==='spontaneous'?slots:['Wizard','Magus','Witch','Necromancer'].includes(entitlement.owner)?2:0;
  const known=sc.spells.filter(s=>s.rank===rank&&!s.isFocus&&!s.isCantrip&&!s.isInnate).length;
  return limit>known?[{rank,remaining:limit-known}]:[];
 })];
}
export function acquireArchetypeSpell(sc:SpellcasterProfile,feats:readonly ImportedFeat[],level:number,skills:Skills,rank:number,name:string):SpellcasterProfile{
 if(!archetypeSpellChoices(sc,feats,level,skills).some(c=>c.rank===rank))return sc;
 const spell=lookupCompendiumSpell(name);
 const granted=archetypeRankOneGrants({feats,level},sc).find(s=>s.name===spell?.n&&s.rank===rank);
 if(!spell?.sourceId||isDniCompendiumSpell(spell)||spell.r!==rank||spell.fo||(!granted&&((!spell.tr.includes(sc.tradition)&&!dragonArcanaAccess({feats,level},sc,spell))||spell.ra&&spell.ra!=='common'))||sc.spells.some(s=>normalizeRulesName(s.name)===normalizeRulesName(spell.n)))return sc;
 const entry=granted??resolveDragonArcanaSpell({feats,level},sc,spell.n,rank)??resolveSpellEntry(spell.n,rank,sc.tradition,level);
 if(entry.publishedSpellSourceId!==spell.sourceId||entry.ruleStatus==='custom'||rank===0&&!entry.isCantrip)return sc;
 const prepared=sc.preparedCantrips??[];
 const entitlement=reviewedArchetypeSlots(sc,feats,level,skills);
 return {...sc,spells:[...sc.spells,entry],...(rank===0&&sc.castingType==='prepared'&&entitlement&&prepared.length<entitlement.cantripsPrepared?{preparedCantrips:[...prepared,entry.name]}:{})};
}

type CasterOwner=Pick<import('../../../types/pf2e').CharacterSheet,'feats'|'level'|'skills'>;
export function archetypeCasterEntitlement(pc:CasterOwner,sc:SpellcasterProfile){
 return reviewedArchetypeSlots(sc,pc.feats,pc.level,Object.fromEntries(Object.entries(pc.skills).map(([key,v])=>[key,v.profRank])));
}
export function toggleArchetypeSignature(pc:CasterOwner,sc:SpellcasterProfile,name:string):SpellcasterProfile{
 const entitled=archetypeCasterEntitlement(pc,sc);
 if(!entitled||sc.castingType!=='spontaneous')return sc;
 const spell=sc.spells.find(s=>normalizeRulesName(s.name)===normalizeRulesName(name)&&s.rank>0&&!s.isFocus&&!s.isInnate&&!s.isCantrip&&(entitled.slotsMax[s.rank]??0)>0);
 if(!spell)return sc;
 const prior=sc.signatureSpells??[];
 if(prior.some(n=>normalizeRulesName(n)===normalizeRulesName(name)))return {...sc,signatureSpells:prior.filter(n=>normalizeRulesName(n)!==normalizeRulesName(name))};
 if(prior.length>=entitled.signatureLimit)return sc;
 return {...sc,signatureSpells:[...prior,spell.name]};
}
export function toggleArchetypePreparedCantrip(pc:CasterOwner,sc:SpellcasterProfile,name:string):SpellcasterProfile{
 const entitled=archetypeCasterEntitlement(pc,sc);
 if(!entitled||sc.castingType!=='prepared')return sc;
 const prior=sc.preparedCantrips??[],key=normalizeRulesName(name);
 if(prior.some(n=>normalizeRulesName(n)===key))return {...sc,preparedCantrips:prior.filter(n=>normalizeRulesName(n)!==key)};
 if(prior.length>=entitled.cantripsPrepared)return sc;
 const known=sc.spells.find(s=>normalizeRulesName(s.name)===key&&(s.rank===0||s.isCantrip)&&!s.isFocus&&!s.isInnate);
 const source=lookupCompendiumSpell(name);
 // The dedication itself grants prepared cantrips for full-list classes.
 const fullList=['Cleric','Druid','Animist'].includes(entitled.owner);
 if(!known&&!(fullList&&source?.sourceId&&!isDniCompendiumSpell(source)&&source.r===0&&!source.fo&&(source.tr.includes(sc.tradition)||dragonArcanaAccess(pc,sc,source))&&(!source.ra||source.ra==='common')))return sc;
 return {...sc,preparedCantrips:[...prior,known?.name??source!.n]};
}

/** Reviewed level-four standard slot acquisitions. Magus and Eldritch Archer
 * start later; Summoner creates a new pool and needs separate acquisition.
 * Supplemental deity/apparition/mystery/bloodline access is not inferred here. */
const basicLevelFourSources:Readonly<Record<string,string>>={
 Animist:'feats:l64p70oQ6a3AtMq9',Bard:'feats:NSyzjkDdQU2A75mX',
 Cleric:'feats:gc24C5CyWgqn1Lbl',Druid:'feats:PNG7e39mEhq1MorG',
 Necromancer:'feats:EwXyc7vjIDpIDtc2',Oracle:'feats:7ycF0fgSw1ovUPit',
 Psychic:'feats:ePKe13FzKWaQqLo6',Rivethun:'feats:vqSLlUdEvkAPJIQM',
 Sorcerer:'feats:AvfswILmh3BwNbyR',Witch:'feats:nU5Pow4HMzoDHa8Z',
 Wizard:'feats:SHUfHzElHZPXJFiP',
};
export function isBasicLevelFourSpellcasting(feat:CompendiumFeat){
 return Object.entries(basicLevelFourSources).some(([name,id])=>feat.n==='Basic '+name+' Spellcasting'||feat.sourceId===id);
}
function exactSlotRow(row:ImportedFeat,id:string){
 return row.publishedFeatSourceId===id&&!!row.slot&&
  (!row.sourceLink||row.sourceLink.documentId===id&&row.sourceLink.revision===featLinks.revision);
}
/** Breadth, Expert and Master feats change an existing pool the moment they are
 * chosen. Without this the pool stays a step behind its feats and the next
 * level-up can no longer recognise it. An opaque pool is left as it was. */
function applyLaterSpellcastingTier(before:CharacterSheet,after:CharacterSheet,feat:CompendiumFeat):CharacterSheet{
 if(!Object.values(breadth).includes(feat.n)&&!/^(Expert|Master) .+ Spellcasting$/.test(feat.n))return after;
 let rank=0;
 const spellcasters=after.spellcasters.map(sc=>{
  const now=archetypeCasterEntitlement(before,sc),next=archetypeCasterEntitlement(after,sc);
  if(!now||!next||after.spellcasters.filter(p=>p.archetypeDedicationSourceId===sc.archetypeDedicationSourceId).length!==1)return sc;
  if(next.rank>now.rank)rank=Math.max(rank,next.rank);
  return advanceArchetypeSlotCapacity(sc,now,next,[]);
 });
 // Spell attack and DC proficiency is one statistic shared by every pool.
 return {...after,spellcasters:spellcasters.map(sc=>{
  const bump=sc.proficiencyRank===undefined?0:rank-sc.proficiencyRank;
  return bump>0?{...sc,proficiencyRank:rank as ProficiencyRank,attackBonus:sc.attackBonus+bump,spellDC:sc.spellDC+bump}:sc;
 })};
}
/** Immediate elective acquisition of a standard spell-slot tier, not an
 * automatic repertoire choice. Reject opaque or duplicated pools rather
 * than rebuild them or infer their provenance from the pool label. */
export function applyBasicLevelFourSpellcasting(before:CharacterSheet,after:CharacterSheet,feat:CompendiumFeat):CharacterSheet|undefined{
 if(!isBasicLevelFourSpellcasting(feat))return applyLaterSpellcastingTier(before,after,feat);
 const name=Object.keys(basicLevelFourSources).find(n=>feat.n==='Basic '+n+' Spellcasting');
 const dedicationName=name==='Rivethun'?'Rivethun Involutionist':name;
 if(!name||!dedicationName||feat.sourceId!==basicLevelFourSources[name]||feat.l!==4||isDniCompendiumFeat(feat)||
  before.source!=='builder'||after.source!=='builder'||before.level!==after.level||before.level<4||
  before.className.trim().toLowerCase()===dedicationName.toLowerCase())return;
 const def=findDedication(dedicationName+' Dedication');
 if(!def?.spellcasting)return;
 const rootId='feats:'+def.foundryId;
 const roots=before.feats.filter(f=>f.publishedFeatSourceId===rootId);
 if(roots.length!==1||!exactSlotRow(roots[0],rootId))return;
 const acquiredBefore=before.feats.filter(f=>f.publishedFeatSourceId===feat.sourceId);
 const acquiredAfter=after.feats.filter(f=>f.publishedFeatSourceId===feat.sourceId);
 if(acquiredBefore.length||acquiredAfter.length!==1||!exactSlotRow(acquiredAfter[0],feat.sourceId)||
  acquiredAfter[0].level!==after.level||after.feats.filter(f=>f.slot===acquiredAfter[0].slot).length!==1)return;
 const pools=after.spellcasters.filter(sc=>sc.archetypeDedicationSourceId===rootId);
 const prior=before.spellcasters.filter(sc=>sc.archetypeDedicationSourceId===rootId);
 if(pools.length!==1||prior.length!==1||prior[0]!==pools[0])return;
 const sc=pools[0];
 const oldEntitlement=archetypeCasterEntitlement(before,sc);
 const nextEntitlement=archetypeCasterEntitlement(after,sc);
 if(!oldEntitlement||!nextEntitlement||Object.keys(oldEntitlement.slotsMax).length||
  !nextEntitlement.slotsMax[1]||Object.values(sc.slotsUsed).some(n=>n!==0))return;
 const next=advanceArchetypeSlotCapacity(sc,oldEntitlement,nextEntitlement,[]);
 if(next===sc)return;
 return {...after,spellcasters:after.spellcasters.map(pool=>pool===sc?projectArchetypeApparitionSpells(after,next):pool)};
}

export {reviewed as reviewedArchetypeSlotTracks,breadth as archetypeBreadthBindings};
