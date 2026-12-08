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

export function createStarterRoster(): CharacterSheet[] {
  const [valeros, kyra, ezren, merisiel, harsk, talia] = [createValeros(), createKyra(), createEzren(), createMerisiel(), createHarsk(), createTalia()];
  return [valeros, kyra, ezren, merisiel, ...createExtendedIconics(), harsk, talia].map(pc=>linkAuthoredEquipment(linkAuthoredClassFeatures(pc)));
}
