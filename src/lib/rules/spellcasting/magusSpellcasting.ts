import type {SpellEntry,SpellcasterProfile,ImportedFeat} from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {lookupCompendiumSpell,normalizeRulesName} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {MAGUS_HYBRID_STUDIES} from '../../earlyClassFeatures';

/** Impossible Magic Magus Spells per Day, confirmed against the remaster
 * table at https://pf2e.fyi/class/magus (ranks 1–9, retained slots).
 * Distinct from Secrets of Magic bounded casting. */
export function remasteredMagusSlotCapacity(level:number):Record<number,number>{
 if(!Number.isSafeInteger(level)||level<1||level>20)return {};
 const top=Math.min(9,Math.ceil(level/2));
 return Object.fromEntries(Array.from({length:top},(_,i)=>[i+1,level>=2*(i+1)?2:1]));
}

/** Source class-features:6HCI2iHyBZAr7a4P and the exact hybrid study rows.
 * These are book grants, not bonus slots. The free next-action Arcane
 * Cascade permission requires separate action-lifecycle integration. */
const studyGrants:Readonly<Record<string,readonly [string,string,string,string]>>={
 'Inexorable Iron':['class-features:ZslXrvYRxHBXc1Ds','Enlarge','Earthbind','Planar Tether'],
 'Laughing Shadow':['class-features:3gVDqDPSz4fB5T9G','Blur','Ghostly Weapon','Translocate'],
 'Sparkling Targe':['class-features:maGzhKLmgubAdUlN','Resist Energy','Warding Aggression','Mountain Resilience'],
 'Starlit Span':['class-features:Pew7duAozEeAemif','Telekinetic Maneuver','Wall of Wind','Unfettered Movement'],
 'Twisting Tree':['class-features:6YJ8KFl7THkVy6Gm','Oaken Resilience','Slow','Flicker'],
 'Twofold Tine':['class-features:h6WJ9Se8ahvOG3XB','Blur','Gravity Well','Unfettered Movement'],
 'Volatile Spark':['class-features:aRDNtB0mh6MMRSKf','Entangling Flora','Earthbind','Seal Fate'],
};
export function magusStudiousBookGrants(subclass:string|undefined,level:number):SpellEntry[]|undefined{
 if(level<7)return [];
 const study=subclass&&studyGrants[subclass];
 if(!study||MAGUS_HYBRID_STUDIES[subclass!]?.sourceId!==study[0])return;
 const names=['Gecko Grip',study[1],...(level>=11?['Haste',study[2]]:[]),...(level>=13?['Fly',study[3]]:[])];
 const entries:SpellEntry[]=[];
 for(const name of names){
  const hit=lookupCompendiumSpell(name);
  if(!hit?.sourceId||normalizeRulesName(hit.n)!==normalizeRulesName(name)||hit.r<1||hit.r>Math.min(9,Math.ceil(level/2))||hit.fo||!hit.tr.includes('arcane'))return;
  const entry=resolveSpellEntry(hit.n,hit.r,'arcane',level);
  if(entry.publishedSpellSourceId!==hit.sourceId||entry.rank!==hit.r||entry.isInnate||entry.isFocus||entry.isCantrip)return;
  if(!entries.some(e=>e.publishedSpellSourceId===entry.publishedSpellSourceId))entries.push(entry);
 }
 return entries;
}


/** The explicitly selected spellbook entry is substituted for an ordinary
 * preparation without replenishing or changing the prepared slot. */
export const STANDBY_SPELL={source:'feats:Zn2uUL5i3MAZ0Zwc',name:'Standby Spell',className:'magus',level:8} as const;
type StandbyOwner={className?:string;level:number;feats?:readonly ImportedFeat[];spellcasters?:SpellcasterProfile[]};
function magusBook(sc:SpellcasterProfile){
 return sc.tradition==='arcane'&&sc.castingType==='prepared'&&(!sc.castingSource||sc.castingSource==='class')&&/^magus(?:$|\s*\()/i.test(sc.name);
}
/** The currently executable single-recipient damaging spellattack subset of
 * Spellstrike. Unknown and unsupported spells cannot create a cast option. */
export function standbyBookSpells(pc:StandbyOwner,sc:SpellcasterProfile):SpellEntry[]{
 if(pc.className?.toLowerCase()!=='magus'||pc.level<8||!magusBook(sc))return [];
 const top=Math.max(0,...Object.entries(sc.slotsMax).filter(([,n])=>n>0).map(([r])=>Number(r)));
 return sc.spells.flatMap(s=>{
  const hit=lookupCompendiumSpell(s.name);
  if(!hit?.sourceId||s.publishedSpellSourceId!==hit.sourceId||!hit.tr.includes('arcane')||hit.r<1||hit.r>top||s.isCantrip||s.isFocus||s.isInnate)return [];
  const spell=resolveSpellEntry(hit.n,hit.r,'arcane',pc.level);
  return spell.publishedSpellSourceId===hit.sourceId&&!spell.manualOnly&&spell.isSpellAttack===true&&spell.targetType==='singleEnemy'&&!!spell.damageFormula&&(spell.actions===1||spell.actions===2)?[spell]:[];
 });
}
export function standbySpellOptions(pc:StandbyOwner):string[]{
 const books=(pc.spellcasters??[]).filter(magusBook);
 return books.length===1?[...new Set(standbyBookSpells(pc,books[0]).map(s=>s.name))].sort():[];
}
function standbyFeatRow(pc:StandbyOwner):ImportedFeat|undefined{
 if(!ownsReviewedClassFeat({...pc,side:'pc'},STANDBY_SPELL))return;
 const rows=pc.feats?.filter(f=>f.category==='Class'&&f.publishedFeatSourceId===STANDBY_SPELL.source&&f.name===STANDBY_SPELL.name&&f.slot&&f.level>=8&&f.level<=pc.level)??[];
 return rows.length===1?rows[0]:undefined;
}
export function selectedStandbySpell(pc:StandbyOwner,sc:SpellcasterProfile):SpellEntry|undefined{
 const row=standbyFeatRow(pc);
 if(!row?.extra||!standbySpellOptions(pc).includes(row.extra))return;
 return standbyBookSpells(pc,sc).find(s=>s.name===row.extra);
}
export function standbyReselection(pc:StandbyOwner):{current:string;choices:string[]}|undefined{
 const row=standbyFeatRow(pc);if(!row)return;
 return {current:row.extra??'',choices:standbySpellOptions(pc).filter(n=>n!==row.extra)};
}
/** Reselect a book choice only after the caller settles the study activity.
 * It does not edit a prepared slot, recharge Spellstrike or restore slots. */
export function planStandbyReselection(pc:StandbyOwner,oldName:string,newName:string,completed:boolean):ImportedFeat[]|undefined{
 const row=standbyFeatRow(pc),options=standbyReselection(pc);
 if(!completed||!row||!options||options.current!==oldName||!options.choices.includes(newName))return;
 return pc.feats!.map(f=>f===row?{...f,extra:newName}:f);
}
