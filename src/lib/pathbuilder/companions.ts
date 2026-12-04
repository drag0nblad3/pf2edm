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
  createAnimalCompanion,
  createEidolon,
  acquireNativeEidolon,
  createFamiliar,
} from '../pf2eCompanions';

export function importCompanions(context: { build: Record<string, unknown>; className: string; classLower: string; level: number; maxHp: number; finalAc: number; report: CharacterImportReport; allFeatureLower: string[]; specials: string[]; }) {
  const { build, className, classLower, level, maxHp, finalAc, report, allFeatureLower, specials } = context;
  // Import Pathbuilder 2e Pets (Animal Companions, Eidolons, Familiars) + Class/Feat Auto-Detection
  const companions: CompanionProfile[] = [];
  let explicitEidolonPet=false;
  if (Array.isArray(build.pets)) {
    for (const rawPet of build.pets) {
      if (!rawPet || typeof rawPet !== 'object') continue;
      const p = rawPet as Record<string, unknown>;
      const pType = String(p.type ?? '').toLowerCase();
      const pName = p.name ? String(p.name) : undefined;
      const pAnimal = String(p.animal ?? p.specific ?? p.subtype ?? 'Wolf');
      if (pType.includes('eidolon')) {
        explicitEidolonPet=true;
        const eidolon=acquireNativeEidolon(className,pAnimal,level,maxHp,companions,pName);
        if(eidolon) companions.push(eidolon);
        else report.warnings.push('Eidolon not acquired: unsupported owner, duplicate eidolon or unsupported preset '+pAnimal+'. Review manually.');
      } else if (pType.includes('familiar')) {
        companions.push(createFamiliar(level, finalAc, pName ?? 'Familiar'));
      } else if (pType.includes('animal') || pType.includes('companion') || pType.includes('construct')) {
        companions.push(
          createAnimalCompanion(pAnimal, level, {
            name: pName,
            isMature:
              level >= 4 &&
              (Boolean(p.mature) || allFeatureLower.some((t) => t.includes('mature animal companion'))),
            isMount: pAnimal.toLowerCase().includes('horse') || pAnimal.toLowerCase().includes('drake'),
          })
        );
      }
    }
  }

  // Fallback auto-detection when Pathbuilder JSON omits build.pets
  if (classLower === 'summoner' && !explicitEidolonPet && !companions.some((c) => c.kind === 'eidolon')) {
    const eidSub = specials.find((s) => s.toLowerCase().includes('eidolon'));
    const eidolon=acquireNativeEidolon(className,eidSub ?? 'Dragon Eidolon',level,maxHp,companions);
    if(eidolon) companions.push(eidSub ? eidolon : {...eidolon,eidolonArmorBase:undefined});
    if(!eidSub) report.warnings.push('Eidolon subtype not supplied; legacy Dragon preset is a placeholder, not a confirmed selection.');
    else if(!eidolon) report.warnings.push('Unrecognized eidolon subtype '+eidSub+'; review manually.');
  }
  if (
    !companions.some((c) => c.kind === 'animal_companion') &&
    allFeatureLower.some(
      (t) =>
        t.includes('animal companion') ||
        t.includes('beastmaster dedication') ||
        t.includes('cavalier dedication')
    )
  ) {
    const isCavalier = allFeatureLower.some((t) => t.includes('cavalier'));
    companions.push(
      createAnimalCompanion(isCavalier ? 'Horse' : 'Wolf', level, {
        isMature: level >= 4 && allFeatureLower.some((t) => t.includes('mature')),
        isMount: isCavalier,
      })
    );
  }
  if (
    !companions.some((c) => c.kind === 'familiar') &&
    allFeatureLower.some((t) => t === 'familiar' || t.includes('enhanced familiar') || t.includes('witch'))
  ) {
    companions.push(createFamiliar(level, finalAc));
  }
  return { companions };
}
