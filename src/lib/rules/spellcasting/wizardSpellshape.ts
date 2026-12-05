import type { SpellEntry } from '../../../types/pf2e';
import { lookupCompendiumSpell, normalizeRulesName } from '../../pf2eRulesCompendium';

/** Widen Spell (Player Core, feats:FoWO4RnHRwfEIC7Q).
 * Source-backed instantaneous bursts, cones and lines only. A missing duration
 * from an unrecognized or custom spell does not establish eligibility. */
export function applyWidenSpell(spell:SpellEntry):SpellEntry {
  const source=lookupCompendiumSpell(spell.name);
  if(!source||source.rm!==1||normalizeRulesName(source.n)!==normalizeRulesName(spell.name)||
    source.du?.trim()||source.su||spell.manualOnly||spell.ruleStatus==='custom'||spell.lightEffect||spell.summonSubtype)return spell;
  if(spell.targetType==='aoeBurst'&&Number.isFinite(spell.areaRadiusFt)&&spell.areaRadiusFt!>=10)
    return {...spell,areaRadiusFt:spell.areaRadiusFt!+5};
  if(spell.targetType==='aoeCone'){
    const size=spell.areaRadiusFt??spell.rangeFt;
    return Number.isFinite(size)&&size>0?{...spell,areaRadiusFt:size+(size<=15?5:10)}:spell;
  }
  if(spell.targetType==='aoeLine'&&Number.isFinite(spell.rangeFt)&&spell.rangeFt>0)
    return {...spell,rangeFt:spell.rangeFt+(spell.rangeFt<=15?5:10)};
  return spell;
}
