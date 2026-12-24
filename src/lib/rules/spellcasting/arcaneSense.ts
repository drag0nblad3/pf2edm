import type {CharacterSheet,Combatant,ImportedFeat,ProficiencyRank,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {isDniCompendiumSpell} from '../../compendium/contentDni';
import {advanceVerifiedCasterRank} from '../../characterSheetPresentation';

export const ARCANE_SENSE_SOURCE='feats:blMeVamjGz4ODWxq';
const DETECT_MAGIC='spells:gpzpAAAJ1Lza2JVl';
const poolName='Arcane Sense (Innate)';
type Owner={level:number;side?:string;feats?:readonly ImportedFeat[];skills?:CharacterSheet['skills']|Combatant['skills'];skillRanks?:Combatant['skillRanks']};
/** The feat sets the rank independently of character level, even though
 * Detect Magic is ordinarily an auto-heightened cantrip. */
export function arcaneSenseSpell(owner:Owner):SpellEntry|undefined{
 const skill=owner.skills?.arcana,rank=owner.skillRanks?.arcana??(typeof skill==='object'?skill.profRank:undefined);
 if(!rank||![2,4,6,8].includes(rank)||!ownsLowLevelSource(owner,ARCANE_SENSE_SOURCE,1,'Skill'))return;
 const hit=lookupCompendiumSpell('Detect Magic');
 if(hit?.sourceId!==DETECT_MAGIC||hit.r!==0||!hit.tr.includes('arcane')||isDniCompendiumSpell(hit))return;
 const spell=resolveSpellEntry(hit.n,0,'arcane',owner.level,false,true);
 if(spell.publishedSpellSourceId!==DETECT_MAGIC)return;
 // A fixed-rank at-will spell, not an unrestricted auto-heightened cantrip.
 // The existing authored exploration utility route can settle it; there is
 // no tactical aura-localization executor yet.
 return {...spell,id:'arcane-sense-detect-magic',rank:rank===8?4:rank===6?3:1,isCantrip:false,isInnate:true,innateAtWill:true,manualOnly:true};
}
export function arcaneSensePool(sc:SpellcasterProfile):boolean{
 return sc.grantedByFeatSourceId===ARCANE_SENSE_SOURCE;
}
/** Fixed-rank at-will grants do not participate in class spellbook or
 * repertoire choice counts. Exclude only the source-owned, identified grant,
 * leaving unrelated or unresolved spell pools subject to existing checks. */
export function poolsWithoutArcaneSense(pc:CharacterSheet):SpellcasterProfile[]{
 const grants=pc.spellcasters.filter(arcaneSensePool);
 const spell=arcaneSenseSpell(pc);
 if(!spell||grants.length!==1)return pc.spellcasters;
 const pool=grants[0];
 if(pool.castingType!=='innate'||pool.castingSource!=='innate'||pool.spells.length!==1||
    pool.spells[0].publishedSpellSourceId!==spell.publishedSpellSourceId||
    !pool.spells[0].innateAtWill||Object.keys(pool.slotsMax).length||Object.keys(pool.slotsUsed).length)return pc.spellcasters;
 return pc.spellcasters.filter(sc=>sc!==pool);
}
/** Project the one owned pool without renumbering other innate daily keys. */
export function reconcileArcaneSense(pc:CharacterSheet):CharacterSheet{
 const spell=arcaneSenseSpell(pc),existing=pc.spellcasters.filter(arcaneSensePool);
 if(!spell||existing.length>1)return pc;
 const other=pc.spellcasters.filter(sc=>!arcaneSensePool(sc));
 // Do not replace a foreign pool with a matching label or duplicate an
 // imported, unbound innate Detect Magic entry.
 if(other.some(sc=>sc.name===poolName||sc.castingType==='innate'&&sc.spells.some(s=>s.publishedSpellSourceId===DETECT_MAGIC&&!s.isCantrip)))return pc;
 const verified=pc.spellcasters.map(sc=>advanceVerifiedCasterRank(sc,pc.level,pc.level,pc.attributes[sc.ability],pc.attributes[sc.ability],0));
 const rank=Math.max(pc.level>=12?4:2,...verified.map(r=>r??0)) as ProficiencyRank;
 const pool:SpellcasterProfile={name:poolName,grantedByFeatSourceId:ARCANE_SENSE_SOURCE,tradition:'arcane',castingType:'innate',castingSource:'innate',ability:'cha',
  proficiencyRank:rank,attackBonus:pc.attributes.cha+pc.level+rank,spellDC:10+pc.attributes.cha+pc.level+rank,slotsMax:{},slotsUsed:{},spells:[spell]};
 const updated=pc.spellcasters.map((sc,i)=>arcaneSensePool(sc)?pool:verified[i]===undefined?sc:{...sc,proficiencyRank:rank,attackBonus:pc.attributes[sc.ability]+pc.level+rank,spellDC:10+pc.attributes[sc.ability]+pc.level+rank});
 return {...pc,spellcasters:existing.length?updated:[...updated,pool]};
}
