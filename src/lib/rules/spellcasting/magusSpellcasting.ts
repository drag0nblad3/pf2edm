import type {SpellEntry} from '../../../types/pf2e';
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
