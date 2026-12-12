import type {CharacterSheet,Combatant,SpellEntry} from '../../../types/pf2e';
import {cantripLimit} from '../spellcasting/preparation';
import {buildCastOptions} from '../spellcasting/castOptions';
import {approvedClericPreparation} from './clericDomains';
import {listCompendiumSpells} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../compendium/spellRules';
import {isPreparedCaster} from '../spellcasting/preparation';
import type {OwnedReactionProbe} from './partyDefenseGreenlight';

/** Passive feats change a capacity the engine already reads, not an action.
 * Each probe measures that capacity on the owner's real sheet with and
 * without the feat and then uses it through the native path. A feat with no
 * registered measurement is not probed (it stays with its other evidence). */
type PassiveProbe=(sheet:CharacterSheet,actor:Combatant,featIndex:number)=>string[];
const passiveProbes:Readonly<Record<string,{route:string;probe:PassiveProbe}>>={
 // Cantrip Expansion: two more prepared cantrips each day, all castable.
 'feats:A7ofsoPva0UtjqrX':{route:'passive:cantrip-capacity',probe:(sheet,actor,i)=>{
  const without=cantripLimit({...sheet,feats:sheet.feats.filter((_,j)=>j!==i)}),limit=cantripLimit(sheet);
  if(limit-without!==2)return ['probe:cantrip-capacity-not-raised'];
  // The main-class prepared caster; daily preparations browse its common tradition cantrips.
  const index=actor.spellcasters?.findIndex(sc=>isPreparedCaster(sc)&&sc.castingSource!=='archetype')??-1;
  if(index<0)return ['probe:cantrip-capacity-prepared-caster-unavailable'];
  const sc=actor.spellcasters![index];
  const names=[...new Set([...(sc.preparedCantrips??[]),...listCompendiumSpells(s=>s.r===0&&s.t.includes('cantrip')&&s.tr.includes(sc.tradition)&&(!s.ra||s.ra==='common')&&!s.t.includes('focus')).map(s=>s.n)])]
   .filter(n=>!sc.fontAcquisition||approvedClericPreparation(sc,n,0)).slice(0,limit);
  if(names.length!==limit)return ['probe:cantrip-capacity-pool-too-small'];
  const known=new Set(sc.spells.map(s=>s.name));
  const spells=[...sc.spells,...names.filter(n=>!known.has(n)).map(n=>resolveSpellEntry(n,0,sc.tradition,actor.level) as SpellEntry)];
  const prepared={...actor,spellcasters:actor.spellcasters!.map((x,j)=>j===index?{...x,spells,preparedCantrips:names}:x)};
  const castable=new Set(buildCastOptions(prepared).filter(o=>o.usable&&o.kind==='cantrip'&&o.casterIndex===index).map(o=>(o.spell as SpellEntry).name));
  return names.every(n=>castable.has(n))?[]:['probe:cantrip-capacity-not-castable'];
 }},
};
export function probePassiveFeats(sheet:CharacterSheet|undefined,actor:Combatant):OwnedReactionProbe[]{
 if(!sheet||actor.side!=='pc'||actor.sourceCharacterId!==sheet.id)return [];
 return sheet.feats.flatMap((f,i)=>{
  const sourceId=f.publishedFeatSourceId,row=sourceId?passiveProbes[sourceId]:undefined;
  if(!sourceId||!row||f.level>sheet.level)return [];
  let issues:string[];
  try{issues=row.probe(sheet,actor,i);}catch(e){issues=['probe:passive:'+(e instanceof Error?e.message:String(e))];}
  return [{sourceId,route:row.route,issues,verified:!issues.length}];
 });
}
