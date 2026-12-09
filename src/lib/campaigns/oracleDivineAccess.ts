import data from '../../data/compendium/oracle-divine-access.json';
import type {CharacterSheet} from '../../types/pf2e';
import {characterSourceRevision} from '../characterSourceFacts';
import {ORACLE_MYSTERIES,oracleMysteryName} from '../oracleClass';
import {listCompendiumSpells,normalizeRulesName} from '../pf2eRulesCompendium';

export interface OracleAccessChoice{deityId:string;spellSourceIds:string[]}
export interface OracleAccessRecord extends OracleAccessChoice{ownerId:string;revision:string}
type Grant={sourceId:string;name:string;rank:number};
type Option={deityId:string;name:string;spells:Grant[]};
/** Divine Access class-features:iwAzV1IlQ2pMHQoB. Primary domain
 * authority only; alternate domains, pantheons and unresolved UUIDs are
 * explicitly excluded until their separate access is reviewed. */
export function oracleAccessOptions(pc:CharacterSheet,selection=true):Option[]{
 const mystery=pc.className==='Oracle'&&oracleMysteryName(pc.subclass);
 if(!mystery||pc.source!=='builder')return [];
 const info=ORACLE_MYSTERIES[mystery],domains=new Set(info.domains);
 const names=new Set(Object.values(info.granted).map(n=>normalizeRulesName(n!)));
 if(selection)for(const s of pc.spellcasters.flatMap(s=>s.spells))names.add(normalizeRulesName(s.name));
 const spells=listCompendiumSpells(s=>!!s.sourceId&&s.r>0&&!s.fo&&!s.t.includes('ritual'));
 const byName=new Map(spells.map(s=>[normalizeRulesName(s.n),s])),byId=new Map(spells.map(s=>[s.sourceId!.split(':').slice(-1)[0],s]));
 return data.filter(d=>d.domains.some(domain=>domains.has(domain))).flatMap(d=>{
  const grants=d.spells.flatMap(s=>{
   const hit=byId.get(s.reference)??byName.get(normalizeRulesName(s.reference));
   return hit?.sourceId&&hit.r<=s.rank&&!names.has(normalizeRulesName(hit.n))?[{sourceId:hit.sourceId,name:hit.n,rank:s.rank}]:[];
  });
  return grants.length?[{deityId:d.id,name:d.name,spells:grants}]:[];
 });
}
export function validateOracleAccess(pc:CharacterSheet,choice:OracleAccessChoice|undefined,selection:boolean){
 if(!choice||!Array.isArray(choice.spellSourceIds)||choice.spellSourceIds.length>3||new Set(choice.spellSourceIds).size!==choice.spellSourceIds.length)return;
 const deity=oracleAccessOptions(pc,selection).find(d=>d.deityId===choice.deityId);
 if(!deity)return;
 const chosen=choice.spellSourceIds.map(id=>deity.spells.find(s=>s.sourceId===id));
 if(chosen.some(s=>!s)||new Set(chosen.map(s=>normalizeRulesName(s!.name))).size!==chosen.length)return;
 return {record:{deityId:choice.deityId,spellSourceIds:[...choice.spellSourceIds],ownerId:pc.id,revision:characterSourceRevision},grants:chosen as Grant[]};
}
export function suggestOracleAccess(pc:CharacterSheet):OracleAccessChoice|undefined{
 const options=oracleAccessOptions(pc).sort((a,b)=>Math.min(3,b.spells.length)-Math.min(3,a.spells.length)||a.name.localeCompare(b.name));
 const first=options[0];
 if(!first)return;
 return {deityId:first.deityId,spellSourceIds:[...new Set(first.spells.map(s=>s.sourceId))].slice(0,3)};
}
export function ownedOracleAccess(pc:CharacterSheet,record:OracleAccessRecord|undefined){
 if(!record||record.ownerId!==pc.id||record.revision!==characterSourceRevision)return;
 return validateOracleAccess(pc,record,false);
}
