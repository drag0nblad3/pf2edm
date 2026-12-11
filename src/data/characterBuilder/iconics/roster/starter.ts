import {applyClassSpellRules,ensurePreparedSlots} from '../../../../lib/rules/spellcasting/preparation';
import {selectArcaneBond} from '../../../../lib/rules/spellcasting/wizardArcaneBond';
import {bindReviewedFontChoice} from '../../../../lib/rules/integration/fontChoice';
import {bindClericDeitySpells} from '../../../../lib/rules/integration/clericDomains';
import restrictedSources from '../../../compendium/reviewed-restricted-spell-sources.json';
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
  if(result.id==='iconic-kyra'&&result.subclass==='Cloistered Cleric of Sarenrae'){
    const deity=restrictedSources.deityExamples.find(d=>d.name==='Sarenrae'&&d.font.includes('heal'));
    if(deity){
      const acquisition={ownerId:result.id,deityId:deity.id,choice:'heal' as const,revision:restrictedSources.revision};
      result={...result,spellcasters:result.spellcasters.map(sc=>{
        const bound=bindReviewedFontChoice(sc,result.level,result.id,acquisition,a=>a===acquisition);
        return bound?(bindClericDeitySpells(bound,result.level)??bound):sc;
      })};
    }
  }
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
