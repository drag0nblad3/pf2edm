import type {CompendiumSpell} from '../pf2eRulesCompendium';
import type {SpellEntry} from '../../types/pf2e';

const norm=(name:string)=>name.trim().toLowerCase().replace(/[’‘`]/g,"'").replace(/[–—]/g,'-').replace(/\s+/g,' ');

/** Acquisition provenance only. The compact source ID has already been
 * cross-checked against the pinned archive. A display alias, custom result,
 * wrong publication, wrong casting kind or illegal rank does not acquire it.
 * Never overwrite an explicit reviewed source link or change mechanics/status. */
export function linkSpellAcquisition(spell:SpellEntry,hit:CompendiumSpell|null|undefined):SpellEntry{
 if(spell.publishedSpellSourceId||spell.ruleStatus==='custom'||!hit?.sourceId||
    !/^spells:[A-Za-z0-9]+$/.test(hit.sourceId)||norm(spell.name)!==norm(hit.n)||
    spell.sourceBook!==hit.src||!Number.isSafeInteger(spell.rank)||spell.rank<0||spell.rank>10)return spell;
 const cantrip=hit.r===0||hit.t.includes('cantrip');
 // Hex cantrips have the Witch/hex traits and no ordinary tradition; the compact archive omits fo for these focus cantrips.
 const focus=!!hit.fo||hit.t.includes('focus')||cantrip&&hit.tr.length===0&&hit.t.includes('hex')&&hit.t.includes('witch');
 if(cantrip!==!!spell.isCantrip||focus!==!!spell.isFocus)return spell;
 if(cantrip?spell.rank!==0:spell.rank<Math.max(1,hit.r))return spell;
 if(!focus&&!spell.isInnate&&['arcane','divine','occult','primal'].includes(spell.tradition)&&!hit.tr.includes(spell.tradition))return spell;
 if(spell.tradition==='ritual'||spell.tradition==='focus'&&!focus||spell.tradition==='innate'&&!spell.isInnate)return spell;
 return {...spell,publishedSpellSourceId:hit.sourceId};
}
