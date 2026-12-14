import {ADVENTURERS_KIT_NAME,consolidateStartingGear} from '../../../campaigns/adventurersKit';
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
import {buildNativeIconicPreset,type NativePresetResult} from './nativePreset';
import {PRESET_CREATION_CHOICES} from './nativePresetChoices';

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
  const bond=PRESET_CREATION_CHOICES[result.id.replace(/^iconic-/,'')]?.choices.bondedItemName;
  if(bond)result={...result,daily:selectArcaneBond(result,result.daily??{},bond)};
  return result;
}

/** The initial roster has stable campaign identities. The legacy records
 * remain only as a migration reference and for older campaigns. */
function authoredRoster(){
  const originals=[createValeros(),createKyra(),createEzren(),createMerisiel(),...createExtendedIconics(),createHarsk(),createTalia()];
  return originals;
}
function openingRoster(){
 return authoredRoster().map(pc=>{
  const reference=bindOpeningCasting(bindInitialIconicArmor(linkAuthoredEquipment(linkAuthoredClassFeatures(levelOneIconic(pc)))));
  const migration=buildNativeIconicPreset(reference);
  return {reference,migration};
 });
}
/** Explicit report of normal builder admission and remaining blockers. */
export function auditStarterRosterMigration():NativePresetResult[]{
 return openingRoster().map(row=>row.migration);
}
// Level-two legacy factory remains available for existing consumers. New
// level-one characters use native construction wherever parity is established.
export function createStarterRoster(level: 1 | 2 = 2): CharacterSheet[] {
 if(level===2)return authoredRoster().map(pc=>{
  const equipment=consolidateStartingGear(pc.equipment);
  if(!equipment.includes(ADVENTURERS_KIT_NAME))equipment.push(ADVENTURERS_KIT_NAME);
  if(!equipment.includes('Backpack'))equipment.push('Backpack');
  return linkAuthoredEquipment(linkAuthoredClassFeatures({...pc,equipment}));
 });
 return openingRoster().map(({reference,migration})=>migration.candidate&&!migration.issues.length?migration.candidate:reference);
}
