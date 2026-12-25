import {resolveSpellEntry} from '../../pf2eCompendium';
import type {CompanionProfile,ImportedFeat,SpellcasterProfile,SpellEntry} from '../../../types/pf2e';
import {listCompendiumSpells,lookupCompendiumSpell,type CompendiumSpell} from '../../pf2eRulesCompendium';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {isDniSpell} from '../../compendium/contentDni';

// Legacy Dragon Arcana's explicit list, using the pinned remaster spell
// identities where available (Sure Strike replaces True Strike).
const grants:Readonly<Record<string,number>>={
 'spells:TVKNbcgTee19PXZR':0,'spells:Gb7SeieEvd0pL2Eh':1,
 'spells:Fr58LDSrbndgld9n':2,'spells:o6YCGx4lycsYpww4':3,
 'spells:tgIhRUFtgDSELpJE':4,'spells:forsqeofEszBNtLq':5,
 'spells:5c692cCcTDXjSEzk':6,'spells:O6VQC1Bs4aSYDa6R':7,
 'spells:iL6TujgTCtRRa0Y0':8,'spells:fkDeKktdmbeplYRY':9,
};
export type DragonArcanaPool=Pick<SpellcasterProfile,'castingType'|'tradition'|'slotsMax'>;
export function dragonArcanaSlotCaster(pool:DragonArcanaPool){
 return (pool.castingType==='prepared'||pool.castingType==='spontaneous')&&
  ['arcane','divine','occult','primal'].includes(pool.tradition)&&
  Object.entries(pool.slotsMax).some(([rank,count])=>Number.isSafeInteger(Number(rank))&&Number(rank)>=1&&Number.isSafeInteger(count)&&count>0);
}
/** Whoever's choices are being offered. Companions carry a summoner's eidolon. */
export type SpellListOwner={level:number;feats?:readonly ImportedFeat[];className?:string;companions?:readonly Pick<CompanionProfile,'kind'|'subtype'>[]};
type ListedSpell=Pick<CompendiumSpell,'sourceId'|'n'|'r'|'t'|'fo'>&Partial<Pick<CompendiumSpell,'tr'>>;
/** Fey Gift Spells: arcane illusion and mental spells, still cast as primal ones. */
export function feyGiftSpell(spell:ListedSpell){
 return !!spell.sourceId&&!!spell.tr?.includes('arcane')&&spell.t.some(t=>t==='illusion'||t==='mental')&&!spell.fo&&!spell.t.includes('ritual')&&!isDniSpell(spell.n,spell.sourceId);
}
const feyGift=(pc:SpellListOwner,pool:DragonArcanaPool,spell:ListedSpell)=>pool.tradition==='primal'&&pool.castingType==='spontaneous'&&pc.className?.trim().toLowerCase()==='summoner'&&
 !!pc.companions?.some(c=>c.kind==='eidolon'&&c.subtype==='Fey Eidolon')&&feyGiftSpell(spell);
/** Spells outside the caster's tradition that a feature adds to its list. */
export function dragonArcanaAccess(pc:SpellListOwner,pool:DragonArcanaPool,spell:ListedSpell){
 return feyGift(pc,pool,spell)||!!ownedArchetypeGrant({...pc,side:'pc'},'dragonArcana')&&dragonArcanaSlotCaster(pool)&&
  !!spell.sourceId&&Object.prototype.hasOwnProperty.call(grants,spell.sourceId)&&grants[spell.sourceId]===spell.r&&
  !spell.fo&&!spell.t.includes('ritual')&&!isDniSpell(spell.n,spell.sourceId);
}

// Off-tradition options only; existing native spell-list access stays unchanged.
export function dragonArcanaChoices(pc:SpellListOwner,pool:DragonArcanaPool,rank:number,exact=false){
 return listCompendiumSpells(s=>dragonArcanaAccess(pc,pool,s)&&!s.tr.includes(pool.tradition)&&(!s.ra||s.ra==='common')&&
  (rank===0?s.r===0:s.r>0&&(exact?s.r===rank:s.r<=rank)));
}
export function dragonArcanaPreparation(pc:SpellListOwner,pool:SpellcasterProfile,name:string,rank:number){
 const spell=lookupCompendiumSpell(name);
 return pool.castingType==='prepared'&&pool.preparationAccess==='tradition'&&!!spell&&dragonArcanaAccess(pc,pool,spell)&&
  (!spell.ra||spell.ra==='common')&&(rank===0?spell.r===0:spell.r>0&&spell.r<=rank&&pool.slotsMax[rank]>0);
}

/** Only sanitize the newly reviewed Dragon Arcana list in native draft
 * choices; other class-specific access rules retain their existing authority.
 * In particular, the ordinary draft never auto-adds these spells. */
export function filterDragonArcanaDraftChoices(names:readonly string[],rank:number,owner:SpellListOwner,pool:DragonArcanaPool){
 return names.filter(name=>{
  const s=lookupCompendiumSpell(name);
  if(!s?.sourceId||s.tr.includes(pool.tradition)||!Object.prototype.hasOwnProperty.call(grants,s.sourceId))return true;
  return s.r<=rank&&(rank===0?s.r===0:s.r>0)&&(!s.ra||s.ra==='common')&&dragonArcanaAccess(owner,pool,s);
 });
}

/** Acquire an exact reviewed off-list spell in its published tradition first,
 * then project the independently authorized caster tradition. */
export function resolveDragonArcanaSpell(owner:SpellListOwner,pool:DragonArcanaPool,name:string,rank:number):SpellEntry|undefined{
 const hit=lookupCompendiumSpell(name);
 if(!hit||!dragonArcanaAccess(owner,pool,hit)||hit.tr.includes(pool.tradition)||hit.ra&&hit.ra!=='common'||!Number.isSafeInteger(rank)||rank<0||rank>10||(rank===0?hit.r!==0:hit.r===0||hit.r>rank))return;
 const original=hit.tr.find(t=>['arcane','divine','occult','primal'].includes(t)) as SpellEntry['tradition']|undefined;
 if(!original)return;
 const entry=resolveSpellEntry(hit.n,rank,original,owner.level);
 if(entry.publishedSpellSourceId!==hit.sourceId||entry.ruleStatus==='custom'||entry.isFocus||entry.isInnate)return;
 return {...entry,tradition:pool.tradition,id:entry.id.replace(original+'-',pool.tradition+'-')};
}
