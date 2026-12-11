import {applyClassSpellRules,ensurePreparedSlots} from '../../../../lib/rules/spellcasting/preparation';
import {selectArcaneBond} from '../../../../lib/rules/spellcasting/wizardArcaneBond';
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

/** New authored characters use the same resource owners as ordinary
 * preparation and daily casting. Existing saves and the level-two factory
 * are intentionally untouched. */
function bindOpeningCasting(pc:CharacterSheet):CharacterSheet{
  const normalized=applyClassSpellRules(pc);
  let result={...normalized,spellcasters:normalized.spellcasters.map(ensurePreparedSlots)};
  // The generic ordinary font pool does not mint a restricted acquisition.
  // A reviewed deity choice requires the separate campaign journal.
  // The historical authored wizard carried a bonded cane; the level-one
  // profile carries a staff. Use that actual owned item as the default.
  if(result.id==='iconic-ezren'&&result.subclass==='School of Unified Magical Theory')
    result={...result,daily:selectArcaneBond(result,result.daily??{},'Staff')};
  return result;
}

// Preserve the legacy factory contract for existing consumers; new campaigns explicitly request level 1.
export function createStarterRoster(level: 1 | 2 = 2): CharacterSheet[] {
  const [valeros, kyra, ezren, merisiel, harsk, talia] = [createValeros(), createKyra(), createEzren(), createMerisiel(), createHarsk(), createTalia()];
  return [valeros, kyra, ezren, merisiel, ...createExtendedIconics(), harsk, talia].map(pc=>{
    const acquired=linkAuthoredEquipment(linkAuthoredClassFeatures(level===1?levelOneIconic(pc):pc));
    return level===1?bindOpeningCasting(bindInitialIconicArmor(acquired)):acquired;
  });
}
