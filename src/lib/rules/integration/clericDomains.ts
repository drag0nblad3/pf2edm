import type {CharacterSheet} from '../../../types/pf2e';
import type {CharacterBuilderDraft} from '../../pf2eBuilderData';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';

/** Primary domains of the three pinned, independently approved Font providers.
 * Source: deities-001.jsonl, revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7.
 * Alternate domains and repeated Domain Initiate selections are separate. */
const primary:Readonly<Record<string,readonly string[]>>={
 'deities:BNycwu3I21dTh4D9':['fire','healing','sun','truth'],
 'deities:QRkcFciCOmFoxF1B':['confidence','fire','trickery','tyranny'],
 'deities:9EKyWmjLUu42evxC':['destruction','knowledge','magic','protection'],
};
const initial:Readonly<Record<string,string>>={
 confidence:'Veil of Confidence',destruction:'Cry of Destruction',fire:'Fire Ray',
 healing:"Healer's Blessing",knowledge:'Scholarly Recollection',magic:"Magic's Vessel",
 protection:"Protector's Sacrifice",sun:'Dazzling Flash',trickery:'Sudden Shift',
 truth:'Word of Truth',tyranny:'Touch of Obedience',
};
export function clericDomainOptions(deityId:string):{domain:string;spell:string}[]{
 return (primary[deityId]??[]).map(domain=>({domain,spell:initial[domain]}));
}
export function hasNativeDomainInitiate(sheet:CharacterSheet):boolean{
 return sheet.source==='builder'&&sheet.className==='Cleric'&&sheet.feats.some(f=>
  f.name.trim().toLowerCase()==='domain initiate'&&f.level>=1&&f.level<=sheet.level&&
  (f.category==='Feature'&&f.slot==='Subclass grant'&&sheet.subclass==='Cloistered Cleric'||
   f.category==='Class'&&!!f.slot&&!f.isFreeArchetype));
}
/** Called after independent Font/deity approval. A missing selection does not
 * invent a domain; a stale or ineligible selection fails. */
export function bindNativeClericDomain(sheet:CharacterSheet,deityId:string,choice:CharacterBuilderDraft['clericDomain']):CharacterSheet|undefined{
 if(!choice)return sheet;
 if(choice.deityId!==deityId||!hasNativeDomainInitiate(sheet))return;
 const selected=clericDomainOptions(deityId).find(o=>o.domain===choice.domain);
 if(!selected||!lookupCompendiumSpell(selected.spell)||sheet.focusSpells.length||sheet.focusPointsMax)return;
 const spell=resolveSpellEntry(selected.spell,1,'divine',sheet.level,true);
 if(!spell.isFocus||spell.ruleStatus==='custom')return;
 return {...sheet,focusSpells:[spell],focusPointsMax:1,focusPointsCurrent:1,
  specials:[...sheet.specials,'Domain: '+selected.domain]};
}
