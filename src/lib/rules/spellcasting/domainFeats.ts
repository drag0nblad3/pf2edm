import type {CharacterSheet,ImportedFeat} from '../../../types/pf2e';
import {lookupCompendiumFeat,type CompendiumFeat} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {heldDomains,splinteredDomain} from './splinterFaith';
import {isDniFeat,isDniSpell} from '../../compendium/contentDni';
import {DOMAIN_INITIAL_SPELLS,DOMAIN_ADVANCED_SPELLS} from '../progression/domainSpells';
import inventory from '../../../data/compendium/owned-rule-inventory.json';
import {publishedDeityValueChoices} from '../imports/ownedValueChoices';
import {ORACLE_MYSTERIES,oracleMysteryName} from '../../oracleClass';

/** Class feats that give one spell of a domain of the character's deity or mystery. An
 * advanced spell needs that domain's initial spell first. */
const domainFeats=[
 {source:'feats:hT4INKGtly4QY8KN',name:'Domain Initiate',className:'Cleric',level:1,domains:'domains',gives:'initial'},
 {source:'feats:vQ4DNfpktmaqdgdM',name:'Expanded Domain Initiate',className:'Cleric',level:4,domains:'alternateDomains',gives:'initial'},
 {source:'feats:yVC5pVZaWczYWGTa',name:'Syncretism',className:'Cleric',level:1,domains:'secondDeity',gives:'initial'},
 {source:'feats:uR44wELN9OlU68cL',name:'Advanced Domain',className:'Cleric',level:8,domains:'any',gives:'advanced'},
 {source:'feats:JHJBmiyILzWdFRJO',name:"Advanced Deity's Domain",className:'Champion',level:8,domains:'any',gives:'advanced'},
 {source:'feats:qmFWCHOuubEl7VpX',name:'Domain Acumen',className:'Oracle',level:2,domains:'mystery',gives:'initial'},
] as const;
export function domainFeat(feat:CompendiumFeat){
 return domainFeats.find(r=>r.source===feat.sourceId&&r.name===feat.n&&r.level===feat.l&&!isDniFeat(r.name,r.source));
}
/** Syncretism: a domain of a second deity whose sanctification the cleric can keep.
 * Every domain is offered once, with the first such deity that has it. */
function secondDeityDomains(pc:CharacterSheet,own:typeof inventory.deities[number]){
 const taken=new Set([...own.domains,...own.alternateDomains]),found=new Map<string,string>();
 for(const d of inventory.deities){
  if(d.id===own.id||pc.sanctification&&pc.sanctification!=='None'&&!d.sanctification.includes(pc.sanctification)&&!d.sanctification.includes('None'))continue;
  for(const domain of d.domains)if(!found.has(domain)&&!taken.has(domain))found.set(domain,d.name);
 }
 return found;
}
/** The label is what the player picks and what the feat records. */
export function domainFeatOptions(pc:CharacterSheet,feat:CompendiumFeat):{label:string;name:string;sourceId:string}[]{
 const row=domainFeat(feat);
 if(!row||pc.source!=='builder'||pc.className!==row.className||pc.level<row.level)return [];
 const knows=(sourceId:string)=>pc.focusSpells.some(s=>s.publishedSpellSourceId===sourceId);
 if(row.domains==='mystery'){
  const mystery=oracleMysteryName(pc.subclass,...pc.specials);
  if(!mystery)return [];
  return ORACLE_MYSTERIES[mystery].domains.flatMap(domain=>{
   const spell=DOMAIN_INITIAL_SPELLS[domain];
   if(!spell||isDniSpell(spell.name,spell.sourceId)||knows(spell.sourceId))return [];
   return [{label:domain[0].toUpperCase()+domain.slice(1)+': '+spell.name,...spell}];
  });
 }
 const deity=inventory.deities.find(d=>pc.specials.includes('Deity: '+d.name));
 if(!deity)return [];
 const held=heldDomains(pc,deity);
 const second=row.domains==='secondDeity'?pc.subclass==='Cloistered Cleric'?secondDeityDomains(pc,deity):new Map<string,string>():undefined;
 const domains:readonly string[]=second?[...second.keys()].sort():row.domains==='secondDeity'?[]:row.domains==='any'?[...held.domains,...held.alternateDomains]:row.domains==='domains'?(publishedDeityValueChoices(row.source,{flag:'domainInitiate'},deity.id,held.domains)??[]):held[row.domains];
 return domains.flatMap(domain=>{
  const initial=DOMAIN_INITIAL_SPELLS[domain],spell=row.gives==='advanced'?DOMAIN_ADVANCED_SPELLS[domain]:initial;
  if(!spell||isDniSpell(spell.name,spell.sourceId)||knows(spell.sourceId)||row.gives==='advanced'&&!knows(initial.sourceId))return [];
  return [{label:domain[0].toUpperCase()+domain.slice(1)+': '+spell.name+(second?' ('+second.get(domain)+')':''),...spell}];
 });
}
/** The spell joins the focus list and the pool grows by 1, to at most 3.
 * Focus Points already spent stay spent. */
export function acquireDomainFeat(pc:CharacterSheet,feat:CompendiumFeat,record:ImportedFeat):CharacterSheet|undefined{
 const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
 const chosen=record.slot&&record.publishedFeatSourceId===feat.sourceId?domainFeatOptions(before,feat).find(o=>o.label===record.extra):undefined;
 if(!chosen)return;
 const spell=resolveSpellEntry(chosen.name,Math.ceil(pc.level/2),'divine',pc.level,true);
 if(spell.publishedSpellSourceId!==chosen.sourceId||!spell.isFocus||spell.ruleStatus==='custom')return;
 const row=domainFeat(feat);
 const focusPointsMax=Math.min(3,pc.focusPointsMax+1),deity=row?.domains==='mystery'?undefined:inventory.deities.find(d=>pc.specials.includes('Deity: '+d.name)),domain=chosen.label.split(':')[0].toLowerCase();
 const lower=!!deity&&row?.domains!=='secondDeity'&&splinteredDomain(pc,deity.id,domain);
 return {...pc,focusSpells:[...pc.focusSpells,lower?{...spell,focusRankLower:1 as const}:spell],focusPointsMax,focusPointsCurrent:Math.min(pc.focusPointsCurrent,focusPointsMax)};
}
/** The domain feats a new cleric chose, once the deity is known. The choice is kept
 * with the character's other creation choices, under the feat's name. */
export const createdDomainFeats=(pc:CharacterSheet)=>pc.feats.flatMap(record=>{
 const feat=record.slot&&!(record.name==='Domain Initiate'&&pc.subclass==='Cloistered Cleric')?lookupCompendiumFeat(record.name):undefined;
 return feat&&domainFeat(feat)?[{feat,record}]:[];
});
export function withCreatedDomainFeats(pc:CharacterSheet,choices:Readonly<Record<string,{option?:string}>>|undefined):CharacterSheet{
 return createdDomainFeats(pc).reduce((sheet,{feat,record})=>{
  const extra=choices?.[record.name]?.option;
  if(!extra)return sheet;
  const chosen={...record,publishedFeatSourceId:feat.sourceId,extra},recorded={...sheet,feats:sheet.feats.map(f=>f.id===record.id?chosen:f)};
  return acquireDomainFeat(recorded,feat,chosen)??sheet;
 },pc);
}
