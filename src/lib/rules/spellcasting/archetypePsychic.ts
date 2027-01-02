import type {AttributeKey,CharacterSheet,ImportedFeat,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import links from '../../../data/compendium/feats-source-links.json';
import {PSYCHIC_MINDS} from '../../../data/characterBuilder/classes';
import {lookupCompendiumFeat,lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {isDniCompendiumFeat,isDniCompendiumSpell} from '../../compendium/contentDni';
import {psychicAcquisitionSchedule,resolvePsiAcquisition} from './psychicAcquisition';

export const PSYCHIC_ROOT='feats:OW3W2vMARiojda7e';
const ROOT=PSYCHIC_ROOT;
export function standardPsiChoices(mind:string,level:number):SpellEntry[]{
 const schedule=psychicAcquisitionSchedule(mind);
 if(!schedule||!Object.hasOwn(PSYCHIC_MINDS,mind))return [];
 return PSYCHIC_MINDS[mind as keyof typeof PSYCHIC_MINDS].psi.filter(n=>n!==schedule.unique[1]).flatMap(name=>{
  const source=lookupCompendiumSpell(name);
  if(!source?.sourceId||isDniCompendiumSpell(source))return [];
  const spell=resolvePsiAcquisition(name,level);
  return spell?.publishedSpellSourceId===source.sourceId?[spell]:[];
 });
}
/** A cast psi or amped form keeps its cantrip's id before the '#'. */
const baseId=(spell:SpellEntry)=>spell.publishedSpellSourceId?.split('#')[0];
type Owner={level?:number;feats?:readonly ImportedFeat[]};
export function ownsArchetypePsiCantrip(owner:Owner,sc:SpellcasterProfile,spell:SpellEntry):boolean{
 const feat=lookupCompendiumFeat('Psychic Dedication');
 if(feat?.sourceId!==ROOT||isDniCompendiumFeat(feat)||sc.castingSource!=='archetype'||sc.archetypeDedicationSourceId!==ROOT||
  sc.tradition!=='occult'||sc.castingType!=='spontaneous'||!spell.isCantrip||spell.isFocus||spell.isInnate)return false;
 const rows=(owner.feats??[]).filter(f=>f.publishedFeatSourceId===ROOT);
 if(rows.length!==1)return false;
 const row=rows[0];
 if(row.name!==feat.n||row.category!=='Archetype'||!row.slot||row.level<2||row.level>(owner.level??0)||
  row.sourceLink&&(row.sourceLink.documentId!==ROOT||row.sourceLink.revision!==links.revision))return false;
 const part=(key:string)=>row.extra?.split(' · ').find(s=>s.startsWith(key+': '))?.slice(key.length+2);
 const mind=part('Conscious mind'),name=part('Psi cantrip'),ability=part('Ability') as AttributeKey|undefined;
 if(!mind||!name||ability!==sc.ability||!['int','cha'].includes(ability))return false;
 const second=developed(owner)?.extra;
 if(second&&second===spell.name&&developmentSpells(owner).some(s=>s.name===second&&s.publishedSpellSourceId===baseId(spell)))return true;
 return standardPsiChoices(mind,owner.level??1).some(s=>s.name===name&&spell.name===name&&s.publishedSpellSourceId===baseId(spell));
}

/** Psi Development (level 6): a second psi cantrip of the same conscious mind, amps for both, and a Focus Point to pay for them. */
export const PSI_DEVELOPMENT='feats:HkbP5zbN2meRiP7w';
const dedicationRow=(owner:Owner)=>{const rows=(owner.feats??[]).filter(f=>f.publishedFeatSourceId===ROOT&&f.category==='Archetype');return rows.length===1?rows[0]:undefined;};
const chosen=(row:ImportedFeat|undefined,key:string)=>row?.extra?.split(' · ').find(s=>s.startsWith(key+': '))?.slice(key.length+2);
const developed=(owner:Owner)=>(owner.level??1)>=6&&dedicationRow(owner)?owner.feats!.find(f=>f.publishedFeatSourceId===PSI_DEVELOPMENT&&f.category==='Archetype'&&f.level>=6&&f.level<=owner.level!):undefined;
/** The archetype's own amps, for the casting its dedication gave. */
export const archetypeAmps=(owner:Owner,sc:SpellcasterProfile)=>sc.castingSource==='archetype'&&sc.archetypeDedicationSourceId===ROOT&&!!developed(owner);
/** The other standard cantrip, or the mind's unique surface one. */
function developmentSpells(owner:Owner):SpellEntry[]{
 const row=dedicationRow(owner),mind=chosen(row,'Conscious mind'),first=chosen(row,'Psi cantrip'),unique=mind?psychicAcquisitionSchedule(mind)?.unique[1]:undefined;
 if(!mind||!first)return [];
 const source=unique?lookupCompendiumSpell(unique):undefined,surface=source?.sourceId&&!isDniCompendiumSpell(source)?resolvePsiAcquisition(unique!,owner.level??1):undefined;
 return [...standardPsiChoices(mind,owner.level??1),...(surface?[surface]:[])].filter(s=>s.name!==first);
}
const archetypeCaster=(pc:CharacterSheet)=>pc.spellcasters.find(sc=>sc.castingSource==='archetype'&&sc.archetypeDedicationSourceId===ROOT);
export function psiDevelopmentOptions(pc:CharacterSheet):string[]{
 const sc=archetypeCaster(pc);
 return pc.source!=='builder'||pc.level<6||!sc||pc.feats.some(f=>f.publishedFeatSourceId===PSI_DEVELOPMENT&&f.extra)?[]:developmentSpells(pc).filter(s=>!sc.spells.some(k=>k.name===s.name)).map(s=>s.name);
}
export function applyPsiDevelopment(pc:CharacterSheet,record:ImportedFeat):CharacterSheet|undefined{
 const before={...pc,feats:pc.feats.filter(f=>f.publishedFeatSourceId!==PSI_DEVELOPMENT)},sc=archetypeCaster(pc);
 const spell=record.extra&&psiDevelopmentOptions(before).includes(record.extra)?developmentSpells(before).find(s=>s.name===record.extra):undefined;
 if(!spell||!sc)return;
 const grows=!(pc.focusPointsMax>0);
 return {...pc,spellcasters:pc.spellcasters.map(c=>c===sc?{...c,spells:[...c.spells,spell]}:c),...(grows?{focusPointsMax:1,focusPointsCurrent:1}:{})};
}
/** A character created with the feat: the chosen cantrip, else the first. */
export const createdPsiOptions=(pc:CharacterSheet):string[]=>{
 const row=pc.feats.find(f=>f.publishedFeatSourceId===PSI_DEVELOPMENT);
 return row?psiDevelopmentOptions({...pc,feats:pc.feats.filter(f=>f!==row),spellcasters:pc.spellcasters.map(sc=>sc.archetypeDedicationSourceId===ROOT?{...sc,spells:sc.spells.filter(s=>s.name!==row.extra)}:sc)}):[];
};
export function withCreatedPsi(pc:CharacterSheet,choice?:string):CharacterSheet{
 const row=pc.feats.find(f=>f.publishedFeatSourceId===PSI_DEVELOPMENT);
 if(!row||row.extra)return pc;
 const options=createdPsiOptions(pc),extra=choice&&options.includes(choice)?choice:options[0];
 if(!extra)return pc;
 const record={...row,extra};
 return applyPsiDevelopment({...pc,feats:pc.feats.map(f=>f===row?record:f)},record)??pc;
}
