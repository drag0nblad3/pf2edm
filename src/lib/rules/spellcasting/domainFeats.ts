import type {CharacterSheet,ImportedFeat} from '../../../types/pf2e';
import type {CompendiumFeat} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {isDniFeat,isDniSpell} from '../../compendium/contentDni';
import {DOMAIN_INITIAL_SPELLS,DOMAIN_ADVANCED_SPELLS} from '../progression/domainSpells';
import inventory from '../../../data/compendium/owned-rule-inventory.json';

/** Class feats that give one spell of a domain of the character's deity. An
 * advanced spell needs that domain's initial spell first. */
const domainFeats=[
 {source:'feats:hT4INKGtly4QY8KN',name:'Domain Initiate',className:'Cleric',level:1,domains:'domains',gives:'initial'},
 {source:'feats:vQ4DNfpktmaqdgdM',name:'Expanded Domain Initiate',className:'Cleric',level:4,domains:'alternateDomains',gives:'initial'},
 {source:'feats:uR44wELN9OlU68cL',name:'Advanced Domain',className:'Cleric',level:8,domains:'any',gives:'advanced'},
 {source:'feats:JHJBmiyILzWdFRJO',name:"Advanced Deity's Domain",className:'Champion',level:8,domains:'any',gives:'advanced'},
] as const;
export function domainFeat(feat:CompendiumFeat){
 return domainFeats.find(r=>r.source===feat.sourceId&&r.name===feat.n&&r.level===feat.l&&!isDniFeat(r.name,r.source));
}
/** The label is what the player picks and what the feat records. */
export function domainFeatOptions(pc:CharacterSheet,feat:CompendiumFeat):{label:string;name:string;sourceId:string}[]{
 const row=domainFeat(feat);
 if(!row||pc.source!=='builder'||pc.className!==row.className||pc.level<row.level)return [];
 const deity=inventory.deities.find(d=>pc.specials.includes('Deity: '+d.name));
 if(!deity)return [];
 const knows=(sourceId:string)=>pc.focusSpells.some(s=>s.publishedSpellSourceId===sourceId);
 const domains:readonly string[]=row.domains==='any'?[...deity.domains,...deity.alternateDomains]:deity[row.domains];
 return domains.flatMap(domain=>{
  const initial=DOMAIN_INITIAL_SPELLS[domain],spell=row.gives==='advanced'?DOMAIN_ADVANCED_SPELLS[domain]:initial;
  if(!spell||isDniSpell(spell.name,spell.sourceId)||knows(spell.sourceId)||row.gives==='advanced'&&!knows(initial.sourceId))return [];
  return [{label:domain[0].toUpperCase()+domain.slice(1)+': '+spell.name,...spell}];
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
 const focusPointsMax=Math.min(3,pc.focusPointsMax+1);
 return {...pc,focusSpells:[...pc.focusSpells,spell],focusPointsMax,focusPointsCurrent:Math.min(pc.focusPointsCurrent,focusPointsMax)};
}
