import {bindInitialIconicArmor} from '../../../../lib/inventoryArmor';
import {linkAuthoredClassFeatures} from '../../../../lib/compendium/classFeatureIdentity';
import {linkAuthoredEquipment} from '../../../../lib/compendium/authoredEquipmentIdentity';
import type { CharacterSheet } from '../../../../types/pf2e';
import { createValeros } from './valeros';
import { createKyra } from './kyra';
import { createEzren } from './ezren';
import { createMerisiel } from './merisiel';
import { createHarsk } from './harsk';
import { createTalia } from './talia';
import { createExtendedIconics } from './extended';
import { levelOneIconic } from './levelOne';

// Preserve the legacy factory contract for existing consumers; new campaigns explicitly request level 1.
export function createStarterRoster(level: 1 | 2 = 2): CharacterSheet[] {
  const [valeros, kyra, ezren, merisiel, harsk, talia] = [createValeros(), createKyra(), createEzren(), createMerisiel(), createHarsk(), createTalia()];
  return [valeros, kyra, ezren, merisiel, ...createExtendedIconics(), harsk, talia].map(pc=>{
    const acquired=linkAuthoredEquipment(linkAuthoredClassFeatures(level===1?levelOneIconic(pc):pc));
    return level===1?bindInitialIconicArmor(acquired):acquired;
  });
}
