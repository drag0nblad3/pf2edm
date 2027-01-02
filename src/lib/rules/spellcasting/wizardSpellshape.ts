import type { SpellEntry,ImportedFeat } from '../../../types/pf2e';
import { lookupCompendiumSpell,lookupCompendiumFeat, normalizeRulesName } from '../../pf2eRulesCompendium';

/** Use exact published source when it is recorded, and reject custom
 * or conflicting source identities instead of shape-changing arbitrary prose. */
function reviewedSpell(spell:SpellEntry){
 const source=lookupCompendiumSpell(spell.name);
 if(!source||source.rm!==1||normalizeRulesName(source.n)!==normalizeRulesName(spell.name)||
    spell.publishedSpellSourceId!==undefined&&spell.publishedSpellSourceId!==source.sourceId||
    spell.sourceBook!==undefined&&spell.sourceBook!==source.src||
    spell.manualOnly||spell.ruleStatus==='custom')return;
 return source;
}
export type SpellshapeFeatName='Grasping Spirits Spell'|'Spiritual Expansion Spell'|'Reach Spell'|'Widen Spell'|'Conceal Spell'|'Nonlethal Spell'|'Energy Ablation'|'Melodious Spell'|'Elemental Defense'|'Vampiric Spell'|'Divine Infusion'|'Cast Down'|'Heroic Recovery'|'Defensive Recovery'|'Martyr'|'Snowdrift Spell'|'In Tune'|'Knowledge of Shapes'|'Restorative Strike'|'Tender Ministrations'|'Harmonize'|'Fortissimo Composition'|'Lingering Composition'|'Extend Boost'|'Split Shot'|'Elaborate Flourish'|'Safeguard Spell'|'Current Spell'|'Knockback Spell'|'Blessed Spell';
export function ownsSpellshape(owner:{level:number;feats?:readonly ImportedFeat[]},name:SpellshapeFeatName){
 const source=lookupCompendiumFeat(name);
 if(!source?.sourceId||!source.t.includes('spellshape')&&name!=='Restorative Strike')return false;
 return owner.feats?.some(f=>f.level>=source.l&&f.level<=owner.level&&normalizeRulesName(f.name)===normalizeRulesName(name)&&
  (f.category==='Class'||f.category==='Feature'||f.category==='Archetype')&&
  (f.publishedFeatSourceId===source.sourceId||!f.publishedFeatSourceId&&!f.sourceLink&&f.sourceBook===source.src))===true;
}
/** A spell cast by touch, by someone whose touch reaches farther (Long Tongue). */
export function longerTouch(spell:SpellEntry,cost:number,bonus:number):SpellEntry{
 if(!bonus)return spell;
 const source=reviewedSpell(spell),range=source?.rng?.trim().toLowerCase();
 return range==='touch'||range==='varies'&&cost===1&&['heal','harm','heal animal'].includes(normalizeRulesName(spell.name))?{...spell,rangeFt:5+bonus}:spell;
}
/** Same range calculation for targeting preview and actual cast. A cone/line
 * length is not a range, nor is a self-centered emanation. Touch becomes
 * 30 feet; a ranged spell gains 30 feet. Reviewed Heal/Harm modes differ. */
export function spellshapeRange(spell:SpellEntry,cost:number,reach=false,touchBonus=0):number{
 if(touchBonus&&!reach)spell=longerTouch(spell,cost,touchBonus);
 const lower=normalizeRulesName(spell.name);
 const variable=['heal','harm','heal animal'].includes(lower);
 const base=variable?cost===1?5+touchBonus:30:spell.rangeFt>0?spell.rangeFt:30;
 if(!reach||['self','emanation','aoeCone','aoeLine'].includes(spell.targetType)||spell.isInnate&&spell.tradition==='ritual')return base;
 const source=reviewedSpell(spell);
 if(!source)return base;
 if(variable&&source.rng==='varies')return cost===1?30:cost===2?base+30:base;
 const range=source.rng?.trim().toLowerCase();
 if(range==='touch')return 30;
 if(range&&/^\d+\s*(?:feet|foot|ft\.?)(?:\s*)$/.test(range))return base+30;
 return base;
}

/** Widen Spell (Player Core, feats:FoWO4RnHRwfEIC7Q).
 * Source-backed instantaneous bursts, cones and lines only. A missing duration
 * from an unrecognized or custom spell does not establish eligibility. */
export function applyWidenSpell(spell:SpellEntry):SpellEntry {
  const source=reviewedSpell(spell);
  if(!source||source.du?.trim()||source.su||spell.lightEffect||spell.summonSubtype)return spell;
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

export type SpellshapeMode='reach'|'widen'|'conceal'|'nonlethal'|'energy-ablation'|'melodious'|'elemental-defense'|'vampiric-spell'|'divine-infusion'|'cast-down'|'heroic-recovery'|'defensive-recovery'|'martyr'|'snowdrift'|'in-tune'|'restorative-strike'|'tender-ministrations'|'grasping-spirits'|'split-shot'|'elaborate-flourish'|'safeguard'|'current'|'knockback'|'blessed'|'reach:known'|'widen:known';
export function applyConcealSpell(spell:SpellEntry):SpellEntry {
  const source=reviewedSpell(spell);
  if(!source)return spell;
  return {...spell,traits:[...new Set([...(spell.traits??source.t),'subtle'])]};
}
/** Subtle conceals the casting, not visible or otherwise observable effects. */
export function spellCastingObservable(spell:SpellEntry):boolean {
  return !(spell.traits??[]).some(t=>normalizeRulesName(t)==='subtle');
}
/** A reviewed personal predictive effect has no external manifestation. Unknown
 * effects retain conservative revelation rather than granting blanket stealth. */
export function spellEffectPrivate(spell:SpellEntry):boolean {
  return !!reviewedSpell(spell)&&normalizeRulesName(spell.name)==='sure strike'&&spell.targetType==='self'&&!spell.isSpellAttack;
}
