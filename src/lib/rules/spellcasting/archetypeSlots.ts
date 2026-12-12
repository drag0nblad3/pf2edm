import type {ImportedFeat,SpellcasterProfile,ProficiencyRank,SkillKey} from '../../../types/pf2e';
import {findDedication} from '../../../data/archetypes/dedications';
import {lookupCompendiumFeat,lookupCompendiumSpell,normalizeRulesName} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {isDniCompendiumFeat,isDniCompendiumSpell} from '../../compendium/contentDni';
import {getArchetypeSlotsForRankAtLevel} from '../../pf2eClassProgression';

type Skills=Partial<Record<SkillKey,number>>;
const skillForTradition:Partial<Record<SpellcasterProfile['tradition'],SkillKey>>={arcane:'arcana',divine:'religion',occult:'occultism',primal:'nature'};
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
 return {slotsMax,rank:(masterOwned?6:expertOwned?4:2) as ProficiencyRank,owner:name,fullList:basic&&['Animist','Cleric','Druid'].includes(name),cantripsPrepared:spec.cantripsPrepared??spec.cantripsKnown,signatureLimit:sc.castingType==='spontaneous'?(Number(basic&&level>=6)+Number(expertOwned)+Number(masterOwned)):0};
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
 if(!entitlement||entitlement.fullList)return [];
 return Object.entries(entitlement.slotsMax).flatMap(([key,slots])=>{
  const rank=Number(key);
  if((sc.slotsMax[rank]??0)!==slots)return [];
  const limit=sc.castingType==='spontaneous'?slots:['Wizard','Magus','Witch','Necromancer'].includes(entitlement.owner)?2:0;
  const known=sc.spells.filter(s=>s.rank===rank&&!s.isFocus&&!s.isCantrip&&!s.isInnate).length;
  return limit>known?[{rank,remaining:limit-known}]:[];
 });
}
export function acquireArchetypeSpell(sc:SpellcasterProfile,feats:readonly ImportedFeat[],level:number,skills:Skills,rank:number,name:string):SpellcasterProfile{
 if(!archetypeSpellChoices(sc,feats,level,skills).some(c=>c.rank===rank))return sc;
 const spell=lookupCompendiumSpell(name);
 if(!spell?.sourceId||isDniCompendiumSpell(spell)||spell.r!==rank||spell.fo||!spell.tr.includes(sc.tradition)||spell.ra&&spell.ra!=='common'||sc.spells.some(s=>normalizeRulesName(s.name)===normalizeRulesName(spell.n)))return sc;
 return {...sc,spells:[...sc.spells,resolveSpellEntry(spell.n,rank,sc.tradition,level)]};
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
 if(!known&&!(fullList&&source?.sourceId&&!isDniCompendiumSpell(source)&&source.r===0&&!source.fo&&source.tr.includes(sc.tradition)&&(!source.ra||source.ra==='common')))return sc;
 return {...sc,preparedCantrips:[...prior,known?.name??source!.n]};
}
