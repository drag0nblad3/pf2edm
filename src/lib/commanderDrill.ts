import type {CharacterSheet,DailyResources} from '../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from './characterSourceFacts';
import {nativeCommanderFolio,preparedTacticLimit} from './dailyResources';

const tacticsSource='class-features:2IysodKQuf62jmd7';
export const commanderSquadmateLimit=(pc:Pick<CharacterSheet,'attributes'>)=>Math.max(0,2+pc.attributes.int);
function ownsDrill(pc:CharacterSheet){
 if(pc.source!=='builder'||pc.className!=='Commander'||pc.level<1||characterSourceRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7')return false;
 const edge=classLevelFeatureRequirements('Commander',1)?.find(e=>e.sourceId===tacticsSource);
 return !!edge&&pc.feats.some(f=>f.id==='class-edge:'+edge.classId+':'+edge.edge&&f.publishedFeatSourceId===tacticsSource&&f.level===1);
}
export function commanderDrillAvailable(pc:CharacterSheet){return ownsDrill(pc)&&(nativeCommanderFolio(pc)?.length??0)>=preparedTacticLimit(pc.level);}
export function commanderSquadmates(pc:CharacterSheet,party:readonly CharacterSheet[],daily:DailyResources|undefined){
 if(!ownsDrill(pc))return [];
 const allowed=new Set(party.filter(c=>c.id!==pc.id).map(c=>c.id));
 return [...new Set((daily?.commanderSquadmateIds??daily?.squadmateIds??[]).filter(id=>allowed.has(id)))].slice(0,commanderSquadmateLimit(pc));
}
/** A drill is a full replacement; validate against the actual owned folio and
 * the current party, not display names or a caller-provided maximum. */
export function validCommanderDrill(pc:CharacterSheet,party:readonly CharacterSheet[],tactics:readonly string[],ids:readonly string[]){
 const folio=nativeCommanderFolio(pc);
 return ownsDrill(pc)&&!!folio&&new Set(party.map(c=>c.id)).size===party.length&&party.some(c=>c.id===pc.id)&&
 tactics.length===preparedTacticLimit(pc.level)&&new Set(tactics).size===tactics.length&&tactics.every(t=>folio.includes(t))&&
 ids.length<=commanderSquadmateLimit(pc)&&new Set(ids).size===ids.length&&ids.every(id=>id!==pc.id&&party.some(c=>c.id===id));
}

/** Every eligible native Commander must submit a legal complete daily drill. */
export function validCommanderDailyPrep(party:readonly CharacterSheet[],patches:Readonly<Record<string,{daily?:DailyResources}>>){
 return party.filter(commanderDrillAvailable).every(pc=>{
  const d=patches[pc.id]?.daily;
  return !!d&&validCommanderDrill(pc,party,d.preparedTactics??[],d.commanderSquadmateIds??[]);
 });
}
