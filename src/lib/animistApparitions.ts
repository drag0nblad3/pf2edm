import {dragonArcanaAccess,resolveDragonArcanaSpell} from './rules/spellcasting/dragonArcana';
import catalog from '../data/compendium/animist-apparitions.json';
import type {CharacterBuilderDraft} from './characterBuilderDraft';
import type {CharacterSheet,ImportedFeat,ProficiencyRank,SpellEntry,SpellcasterProfile} from '../types/pf2e';
import {characterSourceRevision} from './characterSourceFacts';
import {lookupCompendiumSpell,listCompendiumSpells,normalizeRulesName} from './pf2eRulesCompendium';
import {resolveSpellEntry} from './pf2eCompendium';
import {ensurePreparedSlots} from './rules/spellcasting/preparation';
import {reducedPreparedCapacity} from './reducedPreparedCasting';
import {ownsClassChoice} from './rules/imports/classChoiceAuthority';
import {ownsReviewedClassFeat} from './rules/imports/reviewedClassFeatOwnership';
import {isDniSpell} from './compendium/contentDni';

export const animistApparitions=catalog.revision===characterSourceRevision?catalog.records.filter(a=>a.rarity==='common'):[];
export const apparitionCount=(level:number)=>level>=15?4:level>=7?3:2;
export const defaultApparitions=(level:number)=>animistApparitions.slice(0,apparitionCount(level)).map(a=>a.id);
export function validApparitions(level:number,ids:readonly string[]|undefined){
 return !!ids&&ids.length===apparitionCount(level)&&new Set(ids).size===ids.length&&ids.every(id=>animistApparitions.some(a=>a.id===id));
}
export function apparitionCapacity(level:number):Record<number,number>{
 const slots:Record<number,number>={};
 for(let r=1;r<=Math.min(9,Math.ceil(level/2));r++)slots[r]=1;
 return slots;
}
/** Exact acquisition from a chosen source, not permission to learn arbitrary off-list spells. */
function grantedSpell(row:{name:string;sourceId:string;rank:number},level:number):SpellEntry|undefined{
 const hit=lookupCompendiumSpell(row.name);
 if(!hit||hit.sourceId!==row.sourceId||hit.r!==row.rank||hit.fo)return;
 const tradition=hit.tr.find(t=>['arcane','divine','occult','primal'].includes(t)) as SpellcasterProfile['tradition']|undefined;
 if(!tradition)return;
 const spell=resolveSpellEntry(hit.n,row.rank,tradition,level);
 if(spell.publishedSpellSourceId!==row.sourceId)return;
 return {...spell,tradition:'divine'};
}
// Published class-feat repertoire additions use the same exact spell grants
// as attuned apparitions, without modifying capacity or prepared spell access.
const repertoireGrants=[
 {feat:{source:'feats:8Y9DCalsSnXHDCeV',name:'Embodiment of the Balance',className:'animist',level:2},spells:[{name:'Heal',sourceId:'spells:rfZpqmj0AIIdkVIs',rank:1},{name:'Harm',sourceId:'spells:wdA52JJnsuQWeyqz',rank:1}]},
 {feat:{source:'feats:zKUtZxlQw5jWnX9z',name:'Walk the Wilds',className:'animist',level:4},spells:[{name:'Animal Form',sourceId:'spells:wp09USMB3GIW1qbp',rank:2}]},
] as const;
function apparitionFeatSpells(level:number,feats:readonly ImportedFeat[]):SpellEntry[]{
 return repertoireGrants.flatMap(g=>ownsReviewedClassFeat({side:'pc',className:'Animist',level,feats},g.feat,true)
  ?g.spells.flatMap(s=>{if(s.rank>Math.ceil(level/2)||isDniSpell(s.name,s.sourceId))return [];const spell=grantedSpell(s,level);return spell?[spell]:[]})
  :[]);
}
/** Add repertoire grants after the target-level feat transaction. Keep
 * existing spells, signature selections, slots and spent resources intact. */
export function reconcileAnimistFeatRepertoire(pc:CharacterSheet):CharacterSheet{
 if(pc.className!=='Animist'||pc.source!=='builder'||!validApparitions(pc.level,pc.animistApparitions))return pc;
 const pool=pc.spellcasters.filter(s=>s.name==='Apparition (Divine)'&&s.castingSource==='class'&&s.castingType==='spontaneous');
 if(pool.length!==1)return pc;
 const additions=apparitionFeatSpells(pc.level,pc.feats).filter(s=>!pool[0].spells.some(old=>old.publishedSpellSourceId===s.publishedSpellSourceId||normalizeRulesName(old.name)===normalizeRulesName(s.name)));
 if(!additions.length)return pc;
 return {...pc,spellcasters:pc.spellcasters.map(s=>s!==pool[0]?s:{...s,spells:[...s.spells,...additions],signatureSpells:[...new Set([...(s.signatureSpells??[]),...additions.map(a=>a.name)])]})};
}
export function apparitionSpellPool(ids:readonly string[],level:number,wis:number,rank:ProficiencyRank,feats:readonly ImportedFeat[]=[]):SpellcasterProfile|undefined{
 if(!validApparitions(level,ids))return;
 const rows=ids.flatMap(id=>animistApparitions.find(a=>a.id===id)!.spells.filter(s=>s.rank<=Math.ceil(level/2)));
 const spells=rows.map(s=>grantedSpell(s,level));
 if(spells.some(s=>!s))return;
 const unique=[...new Map([...(spells as SpellEntry[]),...apparitionFeatSpells(level,feats)].map(s=>[s.publishedSpellSourceId,s])).values()];
 const slotsMax=apparitionCapacity(level);
 return {castingSource:'class',name:'Apparition (Divine)',tradition:'divine',castingType:'spontaneous',ability:'wis',
  proficiencyRank:rank,attackBonus:wis+level+rank,spellDC:10+wis+level+rank,slotsMax,
  slotsUsed:Object.fromEntries(Object.keys(slotsMax).map(r=>[r,0])),spells:unique,signatureSpells:unique.filter(s=>s.rank>0).map(s=>s.name)};
}
export function primaryVessel(ids:readonly string[],level:number):SpellEntry|undefined{
 const v=animistApparitions.find(a=>a.id===ids[0])?.vessel;
 if(!v)return;
 const spell=resolveSpellEntry(v.name,Math.ceil(level/2),'focus',level,true);
 return spell.publishedSpellSourceId===v.sourceId?spell:undefined;
}
export function animistFocusCapacity(feats:readonly ImportedFeat[],ids:readonly string[],level:number,focusSpellCount=1){
 const liturgist=ownsClassChoice({id:'animist-focus-capacity',className:'Animist',level,feats},{className:'Animist',level:1,parentId:'class-features:P3rO6yeGY7YbccRG',choiceId:'class-features:Zz7FPvmAaOpebHbu',action:{id:'feats:M8jbV0il124Ve5oV',cost:1}});
 // Circle of Spirits substitutes the larger of attuned apparitions and focus spells.
 return Math.max(1,Math.min(3,Math.max(focusSpellCount,liturgist?ids.length:ids.length-1)));
}
const fields=['selectedCantrips','selectedRank1Spells','selectedRank2Spells','selectedRank3Spells','selectedRank4Spells','selectedRank5Spells'] as const;
function divineChoices(names:readonly string[],rank:number,level:number,feats:readonly ImportedFeat[]=[]){
 const cap=rank===0?2:(reducedPreparedCapacity(level)[rank]??0);
 const eligible=new Map(listCompendiumSpells(s=>!!s.sourceId&&s.r===rank&&!s.fo&&(s.tr.includes('divine')||dragonArcanaAccess({level,feats},{castingType:'prepared',tradition:'divine',slotsMax:reducedPreparedCapacity(level)},s))&&!s.t.includes('ritual')&&(!s.ra||s.ra==='common')).map(s=>[normalizeRulesName(s.n),s]));
 const entries=names.flatMap(n=>{const h=eligible.get(normalizeRulesName(n));if(!h)return [];const e=resolveDragonArcanaSpell({level,feats},{castingType:'prepared',tradition:'divine',slotsMax:reducedPreparedCapacity(level)},h.n,rank)??resolveSpellEntry(h.n,rank,'divine',level);return e.publishedSpellSourceId===h.sourceId?[e]:[]});
 return [...new Map(entries.map(e=>[e.publishedSpellSourceId,e])).values()].slice(0,cap);
}
export function recommendedAnimist(level:number){
 const selections:Partial<Pick<CharacterBuilderDraft,typeof fields[number]>>={};
 for(const [rank,field] of fields.entries())selections[field]=divineChoices(listCompendiumSpells(s=>s.r===rank&&s.tr.includes('divine')).map(s=>s.n),rank,level).map(s=>s.name);
 return {...selections,animistApparitions:defaultApparitions(level)};
}
export function buildAnimistPrepared(draft:CharacterBuilderDraft,level:number,wis:number,rank:ProficiencyRank,feats:readonly ImportedFeat[]=[]):SpellcasterProfile{
 const slotsMax=reducedPreparedCapacity(level);
 const spells=fields.flatMap((f,r)=>divineChoices(draft[f]??[],r,level,feats));
 return ensurePreparedSlots({castingSource:'class',name:'Animist (Divine)',tradition:'divine',castingType:'prepared',preparationAccess:'tradition',ability:'wis',
  proficiencyRank:rank,attackBonus:wis+level+rank,spellDC:10+wis+level+rank,slotsMax,slotsUsed:Object.fromEntries(Object.keys(slotsMax).map(r=>[r,0])),
  spells,preparedCantrips:spells.filter(s=>s.isCantrip).map(s=>s.name)});
}
export function classLoreFloors(pc:Pick<CharacterSheet,'className'|'level'|'attributes'|'lores'|'animistApparitions'>):CharacterSheet['lores']{
 const rank:ProficiencyRank=pc.level>=15?8:pc.level>=7?6:pc.level>=3?4:2;
 const grants:{name:string;profRank:ProficiencyRank}[]=pc.className==='Commander'?[{name:'Warfare Lore',profRank:rank}]:pc.className==='Necromancer'?[{name:'Undead Lore',profRank:rank}]:[];
 if(pc.className==='Animist'&&validApparitions(pc.level,pc.animistApparitions))for(const id of pc.animistApparitions!)for(const name of animistApparitions.find(a=>a.id===id)!.lores)grants.push({name,profRank:2});
 const result=pc.lores.map(l=>({...l}));
 for(const grant of grants){
  const old=result.find(l=>normalizeRulesName(l.name)===normalizeRulesName(grant.name));
  if(old){if(old.profRank<grant.profRank){old.modifier+=grant.profRank-old.profRank;old.profRank=grant.profRank;}}
  else result.push({...grant,modifier:pc.attributes.int+pc.level+grant.profRank});
 }
 return result;
}

/** Daily choice among already attuned apparitions. Changing the attunement
 * set itself also requires source-owned Lore removal, so is not admitted here.
 * The vessel changes, not the ordinary focus pool or other acquired spells. */
export function selectPrimaryApparition(pc:CharacterSheet,primaryId:string){
 if(pc.className!=='Animist'||pc.source!=='builder'||!validApparitions(pc.level,pc.animistApparitions)||!pc.animistApparitions!.includes(primaryId))return;
 return replacePrimaryVessel(pc.animistApparitions!,pc.focusSpells,pc.level,primaryId);
}
/** Pure shared vessel replacement, preserving every unrelated focus spell. */
export function replacePrimaryVessel(ids:readonly string[],focusSpells:readonly SpellEntry[],level:number,primaryId:string){
 if(!validApparitions(level,ids)||!ids.includes(primaryId))return;
 const old=primaryVessel(ids,level);
 const ordered=[primaryId,...ids.filter(id=>id!==primaryId)];
 const next=primaryVessel(ordered,level);
 if(!old||!next||focusSpells.filter(s=>s.publishedSpellSourceId===old.publishedSpellSourceId).length!==1)return;
 if(primaryId===ids[0])return {animistApparitions:[...ids],focusSpells:[...focusSpells]};
 const others=focusSpells.filter(s=>s.publishedSpellSourceId!==old.publishedSpellSourceId);
 if(others.some(s=>s.publishedSpellSourceId===next.publishedSpellSourceId))return;
 return {animistApparitions:ordered,focusSpells:focusSpells.map(s=>s.publishedSpellSourceId===old.publishedSpellSourceId?next:s)};
}

/** Validate primary attunements against owned character choices before any
 * daily-preparation mutation. Undefined means the whole patch is invalid. */
export function collectPrimaryApparitionChanges(party:readonly CharacterSheet[],patches:Readonly<Record<string,{animistPrimaryId?:string}>>){
 const primaries=new Map<string,NonNullable<ReturnType<typeof selectPrimaryApparition>>>();
 for(const [id,patch] of Object.entries(patches)){
  if(patch.animistPrimaryId===undefined)continue;
  const pc=party.find(p=>p.id===id);
  if(!pc)return;
  const primary=selectPrimaryApparition(pc,patch.animistPrimaryId);
  if(!primary)return;
  primaries.set(id,primary);
 }
 return primaries;
}
