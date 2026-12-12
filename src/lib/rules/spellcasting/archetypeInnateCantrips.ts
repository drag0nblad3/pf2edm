import type {CharacterSheet,ImportedFeat,ProficiencyRank,SpellcasterProfile} from '../../../types/pf2e';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {isDniCompendiumSpell} from '../../compendium/contentDni';
import {advanceVerifiedCasterRank} from '../../characterSheetPresentation';

const pools={
 magicalEdification:{poolName:'Magical Edification (Innate)',spells:[['Guidance','spells:izcxFQFwf3woCnFs'],['Message','spells:vLzFcIaSXs7YTIqJ'],['Sigil','spells:AUctDF2fqPZN2w4W']]},
 magicalScholastics:{poolName:'Magical Scholastics (Innate)',spells:[['Detect Magic','spells:gpzpAAAJ1Lza2JVl'],['Guidance','spells:izcxFQFwf3woCnFs'],['Read Aura','spells:OhD2Z6rIGGD5ocZA']]},
} as const;
type Pool=keyof typeof pools;
export function archetypeInnateCaster(feats:readonly ImportedFeat[],level:number,cha:number,sharedRank:ProficiencyRank,key:Pool='magicalScholastics'):SpellcasterProfile|undefined{
 if(!ownedArchetypeGrant({feats,level,side:'pc'},key))return;
 const {poolName,spells}=pools[key];
 const entries=spells.flatMap(([name,id])=>{
   const source=lookupCompendiumSpell(name);
   if(!source||source.sourceId!==id||source.r!==0||source.fo||!source.tr.includes('occult')||isDniCompendiumSpell(source))return [];
   const spell=resolveSpellEntry(name,0,'occult',level,false,true);
   return spell.publishedSpellSourceId===id&&spell.isInnate&&spell.isCantrip?[spell]:[];
 });
 if(entries.length!==spells.length)return;
 const rank=Math.max(sharedRank,level>=12?4:2) as ProficiencyRank;
 return {name:poolName,tradition:'occult',castingSource:'innate',castingType:'innate',ability:'cha',proficiencyRank:rank,attackBonus:cha+level+rank,spellDC:10+cha+level+rank,slotsMax:{},slotsUsed:{},spells:entries};
}
/** Only new source-bound acquisition owns this pool. Do not replace a foreign
 * or ambiguous saved caster with a matching label, or infer an imported rank. */
export function acquireArchetypeInnate(pc:CharacterSheet,key:Pool):CharacterSheet|undefined{
 if(pc.spellcasters.some(sc=>sc.name===pools[key].poolName))return;
 const ranks=pc.spellcasters.map(sc=>advanceVerifiedCasterRank(sc,pc.level,pc.level,pc.attributes[sc.ability],pc.attributes[sc.ability],0));
 if(ranks.some(rank=>rank===undefined))return;
 const rank=Math.max(2,...ranks.map(r=>r??0)) as ProficiencyRank;
 const caster=archetypeInnateCaster(pc.feats,pc.level,pc.attributes.cha,rank,key);
 if(!caster)return;
 const shared=caster.proficiencyRank!;
 return {...pc,spellcasters:[...pc.spellcasters.map(sc=>({...sc,proficiencyRank:shared,attackBonus:pc.attributes[sc.ability]+pc.level+shared,spellDC:10+pc.attributes[sc.ability]+pc.level+shared})),caster]};
}

export {pools as archetypeInnateBindings};
