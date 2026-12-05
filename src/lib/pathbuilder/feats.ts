import {
  AttributeKey,
  CharacterDiffItem,
  CharacterSheet,
  ClericDoctrineChoice,
  CompanionProfile,
  ConsumableItem,
  CharacterImportReport,
  ImportedFeat,
  ProficiencyRank,
  SpellEntry,
  SpellcasterProfile,
  WeaponAttack,
  WeaponGroup,
} from '../../types/pf2e';
import {
  classifyImportedFeat,
  inferAncestryVision,
  inferWeaponGroup,
  resolveSpellEntry,
} from '../pf2eCompendium';
import { FREE_ARCHETYPE_SLOT_RE } from './support';
import { lookupCompendiumFeat } from '../pf2eRulesCompendium';
import { classFeatureAcquisitionLevel } from '../characterSourceFacts';

/** An explicit acquisition slot wins except that a published archetype feat
 * remains an archetype feat even when taken with a class feat slot. */
export function classifyFeatAcquisition(name:string,rawType:string,freeArchetype=false):ImportedFeat['category']{
  const type=rawType.trim().toLowerCase();
  const published=lookupCompendiumFeat(name);
  if(freeArchetype||type.includes('archetype')||published?.t.includes('archetype')||published?.t.includes('dedication'))return 'Archetype';
  if(type.includes('ancestry'))return 'Ancestry';
  if(type.includes('skill'))return 'Skill';
  if(type.includes('general'))return 'General';
  if(type.includes('class'))return 'Class';
  if(published?.c==='ancestry')return 'Ancestry';
  if(published?.c==='skill')return 'Skill';
  if(published?.c==='general')return 'General';
  return 'Class';
}

export function importFeats(context: { build: Record<string, unknown>; level: number; isSlicedDown: boolean; }) {
  const { build, level, isSlicedDown } = context;
  // Import Feats — when slicing down, keep only feats acquired at or before `level`!
  // Pathbuilder feat rows look like [name, choice, type, level, slotLabel, choiceType, parent].
  // The slot label ("Free Archetype 2", "Fighter Feat 4") tells us which feat slot was used.
  const importedFeats: ImportedFeat[] = [];
  const featNameStrings: string[] = [];
  const report: CharacterImportReport = {
    needsAdjudication: [],
    skipped: [],
    warnings: [],
    freeArchetypeFeats: [],
  };
  const addFeat = (
    fname: string,
    extra: string | undefined,
    rawTypeIn: string,
    fLevel: number,
    slot: string | undefined
  ) => {
    if (isSlicedDown && fLevel > level) return;
    const rawType = rawTypeIn.toLowerCase();
    const isFreeArchetype = Boolean(slot && FREE_ARCHETYPE_SLOT_RE.test(slot));
    const cat=classifyFeatAcquisition(fname,rawType,isFreeArchetype);
    featNameStrings.push(fname);
    const feat = classifyImportedFeat(fname, cat, fLevel, extra);
    if (slot) feat.slot = slot;
    if (isFreeArchetype) {
      feat.isFreeArchetype = true;
      report.freeArchetypeFeats.push(fname);
    }
    importedFeats.push(feat);
  };
  if (Array.isArray(build.feats)) {
    for (const f of build.feats) {
      if (Array.isArray(f) && typeof f[0] === 'string' && f[0].trim()) {
        addFeat(
          f[0].trim(),
          f[1] ? String(f[1]) : undefined,
          String(f[2] ?? ''),
          typeof f[3] === 'number' ? f[3] : 1,
          typeof f[4] === 'string' && f[4].trim() ? f[4].trim() : undefined
        );
      } else if (typeof f === 'string' && f.trim()) {
        addFeat(f.trim(), undefined, '', 1, undefined);
      } else if (f && typeof f === 'object' && !Array.isArray(f) && typeof (f as Record<string, unknown>).name === 'string') {
        const o = f as Record<string, unknown>;
        addFeat(
          String(o.name).trim(),
          o.choice ? String(o.choice) : undefined,
          String(o.type ?? ''),
          typeof o.level === 'number' ? o.level : 1,
          typeof o.slot === 'string' ? o.slot : undefined
        );
      } else {
        report.skipped.push(`Unreadable feat entry: ${JSON.stringify(f)?.slice(0, 60) ?? String(f)}`);
      }
    }
  }

  const rawSpecials: string[] = Array.isArray(build.specials) ? build.specials.map(String) : [];
  const className=String(build.class??'');
  const specials = isSlicedDown
    ? rawSpecials.filter(sp=>{
        const acquired=classFeatureAcquisitionLevel(className,sp);
        // Unknown or ambiguous special labels remain available for review.
        // Do not remove legitimate subclass/ancestry choices based on wording.
        if(acquired===undefined)return true;
        return acquired<=level;
      })
    : rawSpecials;

  if(isSlicedDown){
    const unresolved=specials.filter(sp=>classFeatureAcquisitionLevel(className,sp)===undefined);
    if(unresolved.length)report.warnings.push('Special-feature acquisition levels unresolved; retained for review: '+unresolved.join(', '));
  }

  for (const sp of specials) {
    if (!featNameStrings.some((fn) => fn.toLowerCase() === sp.toLowerCase())) {
      const classified = classifyImportedFeat(sp, 'Feature', classFeatureAcquisitionLevel(className,sp)??1);
      if (classified.combatActionKey) {
        importedFeats.push(classified);
      }
    }
  }

  const allFeatureLower = [...featNameStrings, ...specials].map((s) => s.toLowerCase());
  return { importedFeats, featNameStrings, report, specials, allFeatureLower };
}
