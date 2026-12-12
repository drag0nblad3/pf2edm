import type {AttributeKey,ImportedFeat,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import links from '../../../data/compendium/feats-source-links.json';
import {PSYCHIC_MINDS} from '../../../data/characterBuilder/classes';
import {lookupCompendiumFeat,lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {isDniCompendiumFeat,isDniCompendiumSpell} from '../../compendium/contentDni';
import {psychicAcquisitionSchedule,resolvePsiAcquisition} from './psychicAcquisition';

const ROOT='feats:OW3W2vMARiojda7e';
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
 return standardPsiChoices(mind,owner.level??1).some(s=>s.name===name&&spell.name===name&&s.publishedSpellSourceId===spell.publishedSpellSourceId);
}
