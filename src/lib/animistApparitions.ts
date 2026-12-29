import {dragonArcanaAccess,resolveDragonArcanaSpell} from './rules/spellcasting/dragonArcana';
import catalog from '../data/compendium/animist-apparitions.json';
import type {CharacterBuilderDraft} from './characterBuilderDraft';
import type {CharacterSheet,ImportedFeat,ProficiencyRank,SpellEntry,SpellcasterProfile} from '../types/pf2e';
import {characterSourceRevision} from './characterSourceFacts';
import {lookupCompendiumSpell,listCompendiumSpells,normalizeRulesName} from './pf2eRulesCompendium';
import {resolveSpellEntry} from './pf2eCompendium';
import {ensurePreparedSlots} from './rules/spellcasting/preparation';
import {reducedPreparedCapacity} from './reducedPreparedCasting';
import {APPARITION_POOL,ownsPracticeFeat} from './animistPractices';
import {ownsReviewedClassFeat} from './rules/imports/reviewedClassFeatOwnership';
import {BUILDER_BACKGROUNDS} from '../data/characterBuilder/backgrounds';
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
 {feat:{source:'feats:LoK6iI2f8ziSxFaU',name:'Wind Seeker',className:'animist',level:8},spells:[{name:'Aerial Form',sourceId:'spells:NzXpEzcZAjuDTZjK',rank:4}]},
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
 const pool=pc.spellcasters.filter(s=>s.name===APPARITION_POOL&&s.castingSource==='class'&&s.castingType==='spontaneous');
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
 return {castingSource:'class',name:APPARITION_POOL,tradition:'divine',castingType:'spontaneous',ability:'wis',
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
 const circle=ownsPracticeFeat({className:'Animist',level,feats},'circleOfSpirits');
 // Circle of Spirits substitutes the larger of attuned apparitions and focus spells.
 return Math.max(1,Math.min(3,Math.max(focusSpellCount,circle?ids.length:ids.length-1)));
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
type LoreOwner=Pick<CharacterSheet,'className'|'level'|'attributes'|'lores'|'animistApparitions'>&Partial<Pick<CharacterSheet,'apparitionLores'|'background'>>;
const sameName=(a:string,b:string)=>normalizeRulesName(a)===normalizeRulesName(b);
const apparitionLoreNames=(ids:readonly string[]|undefined)=>[...new Set((ids??[]).flatMap(id=>animistApparitions.find(a=>a.id===id)?.lores??[]))];
/** Lores the character has only through attuned apparitions. A sheet from
 * before this was recorded keeps its background's Lore and any raised one. */
export function borrowedLores(pc:LoreOwner):string[]{
 const background=BUILDER_BACKGROUNDS.find(b=>sameName(b.name,pc.background??''))?.loreName;
 const names=pc.apparitionLores??apparitionLoreNames(pc.animistApparitions).filter(n=>!background||!sameName(n,background));
 return names.filter(n=>pc.lores.some(l=>l.profRank===2&&sameName(l.name,n)));
}
/** The Lores a class grants. An animist's come from today's apparitions and leave with them. */
export function classLores(pc:LoreOwner,borrowed:readonly string[]=borrowedLores(pc)):Pick<CharacterSheet,'lores'|'apparitionLores'>{
 const rank:ProficiencyRank=pc.level>=15?8:pc.level>=7?6:pc.level>=3?4:2;
 const grants:{name:string;profRank:ProficiencyRank}[]=pc.className==='Commander'?[{name:'Warfare Lore',profRank:rank}]:pc.className==='Necromancer'?[{name:'Undead Lore',profRank:rank}]:[];
 const attuned=pc.className==='Animist'&&validApparitions(pc.level,pc.animistApparitions)?apparitionLoreNames(pc.animistApparitions):undefined;
 const own=attuned?pc.lores.filter(l=>l.profRank>2||!borrowed.some(n=>sameName(n,l.name))):pc.lores;
 const result=own.map(l=>({...l}));
 for(const grant of [...grants,...(attuned??[]).map(name=>({name,profRank:2 as const}))]){
  const old=result.find(l=>sameName(l.name,grant.name));
  if(old){if(old.profRank<grant.profRank){old.modifier+=grant.profRank-old.profRank;old.profRank=grant.profRank;}}
  // An apparition that stays keeps the bonuses its Lore already has.
  else result.push({...(pc.lores.find(l=>l.profRank===grant.profRank&&sameName(l.name,grant.name))??{...grant,modifier:pc.attributes.int+pc.level+grant.profRank})});
 }
 return {lores:result,...(attuned?{apparitionLores:attuned.filter(n=>!own.some(l=>sameName(l.name,n)))}:{})};
}

/** Another primary among the apparitions already attuned to, as Refocus allows.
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

/** Relinquish Control is learned with one apparition, which must be attuned to every day. */
export const needsBoundApparition=(pc:CharacterSheet):boolean=>ownsPracticeFeat(pc,'relinquishControl');
export interface AttunementPatch {animistAttuned?:readonly string[];animistPrimaryId?:string;boundApparitionId?:string}
/** Why today's apparitions cannot be these. */
export function attunementIssue(pc:CharacterSheet,patch:AttunementPatch):string|undefined{
 const old=pc.animistApparitions,ids=patch.animistAttuned??old,bound=pc.boundApparitionId??patch.boundApparitionId;
 if(pc.className!=='Animist'||pc.source!=='builder'||!validApparitions(pc.level,old))return 'No attunement to change';
 if(!validApparitions(pc.level,ids))return `Choose ${apparitionCount(pc.level)} different apparitions`;
 if(!ids!.includes(patch.animistPrimaryId??ids![0]))return 'The primary apparition must be one you attune to';
 if(!needsBoundApparition(pc))return;
 if(pc.boundApparitionId&&patch.boundApparitionId&&patch.boundApparitionId!==pc.boundApparitionId)return 'Relinquish Control stays with the apparition it was learned with';
 if(!bound)return ids!.some(id=>!old!.includes(id))?'Choose the apparition Relinquish Control was learned with':undefined;
 return ids!.includes(bound)?undefined:`Relinquish Control needs ${animistApparitions.find(a=>a.id===bound)?.name??'its apparition'} every day`;
}
/** Daily preparations: the apparitions of the day bring their Lores, spells and
 * vessel spell, and those of yesterday take theirs away. Spell slots, Focus
 * Points and everything else the character has stay as they are. */
export function attuneApparitions(pc:CharacterSheet,patch:AttunementPatch):Partial<CharacterSheet>&{pool:SpellcasterProfile}|undefined{
 if(attunementIssue(pc,patch))return;
 const old=pc.animistApparitions!,set=patch.animistAttuned??old,primary=patch.animistPrimaryId??set[0],ids=[primary,...set.filter(id=>id!==primary)];
 const pools=pc.spellcasters.filter(s=>s.name===APPARITION_POOL&&s.castingSource==='class'&&s.castingType==='spontaneous');
 const before=primaryVessel(old,pc.level),after=primaryVessel(ids,pc.level),spells=pools.length===1?apparitionSpellPool(ids,pc.level,pc.attributes.wis,pools[0].proficiencyRank??2,pc.feats):undefined;
 if(!before||!after||!spells||pc.focusSpells.filter(s=>s.publishedSpellSourceId===before.publishedSpellSourceId).length!==1)return;
 const sameSet=set.every(id=>old.includes(id)),bound=needsBoundApparition(pc)?pc.boundApparitionId??patch.boundApparitionId:pc.boundApparitionId;
 const focusSpells=before.publishedSpellSourceId===after.publishedSpellSourceId?[...pc.focusSpells]:pc.focusSpells.map(s=>s.publishedSpellSourceId===before.publishedSpellSourceId?after:s);
 if(new Set(focusSpells.map(s=>s.publishedSpellSourceId??s.name)).size!==focusSpells.length)return;
 return {animistApparitions:ids,focusSpells,...(bound?{boundApparitionId:bound}:{}),
  ...(sameSet?{}:classLores({...pc,animistApparitions:ids},borrowedLores(pc))),
  pool:sameSet?pools[0]:{...pools[0],spells:spells.spells,signatureSpells:spells.signatureSpells}};
}
/** Validate every attunement before any daily-preparation mutation.
 * Undefined means the whole patch is invalid. */
export function collectAttunements(party:readonly CharacterSheet[],patches:Readonly<Record<string,AttunementPatch>>){
 const attuned=new Map<string,NonNullable<ReturnType<typeof attuneApparitions>>>();
 for(const [id,patch] of Object.entries(patches)){
  if(patch.animistPrimaryId===undefined&&patch.animistAttuned===undefined)continue;
  const pc=party.find(p=>p.id===id),old=pc?.animistApparitions;
  if(old&&(patch.animistPrimaryId??old[0])===old[0]&&(patch.animistAttuned??old).every((a,i)=>a===old[i])&&(patch.animistAttuned??old).length===old.length&&!patch.boundApparitionId)continue;
  const next=pc&&attuneApparitions(pc,patch);
  if(!next)return;
  attuned.set(id,next);
 }
 return attuned;
}
