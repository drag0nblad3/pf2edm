import { buildCharacterSheetFromDraft, createRecommendedDraft, builderLockedSkills, builderFreeSkillBudget, computeDraftAttributes } from './pf2eBuilderData';
import { ancestryLanguagePlan } from './ancestryFeatSlots';
import { ALL_SKILLS } from './pf2eRules';
import { defaultGateImpulses } from './kineticGate';
import { createdThresholdOptions } from './campaigns/kineticistThresholdAdvancement';
import { defaultThreshold } from './kineticGate';
import type { CharacterBuilderDraft } from './characterBuilderDraft';

/** Shared starting template for quick creation. No level-two sheets are downscaled. */
export function createClassDefaultDraft(className: string, level = 1): CharacterBuilderDraft {
  const draft = createRecommendedDraft(className, level);
  const attributes = computeDraftAttributes(draft);
  const locked = builderLockedSkills(draft);
  const priority = ['athletics', 'medicine', 'acrobatics', 'stealth', 'diplomacy', 'society'];
  const available = [...ALL_SKILLS].sort((a,b) => {
    const rank = (key: string) => priority.includes(key) ? priority.indexOf(key) : priority.length;
    return rank(a.key) - rank(b.key);
  }).map(s => s.key).filter(key => !locked.has(key));
  draft.trainedSkills = [...locked, ...available.slice(0, builderFreeSkillBudget(draft, attributes.int))];
  const languages = ancestryLanguagePlan(draft.ancestryName, draft.heritageName, attributes.int);
  draft.additionalLanguages = languages.options.slice(0, languages.maximum);
  // These common, choice-free level-one feats fill the default Human ancestry
  // and Versatile Human heritage slots. The existing builder owns slot legality.
  if (draft.ancestryName === 'Human') {
    draft.selectedFeats = [...new Set([...draft.selectedFeats, 'Haughty Obstinacy',
      ...(draft.heritageName === 'Versatile Human' ? ['Toughness'] : [])])];
  }
  if (draft.className === 'Kineticist') {
    draft.selectedFeats = [...defaultGateImpulses(draft.subclassName), ...draft.selectedFeats];
    for (const at of [5, 9, 13, 17].filter(l => l <= level)) {
      const options = createdThresholdOptions(at, l => buildCharacterSheetFromDraft({ ...draft, level: l })).at(-1)!.options;
      draft.kineticistThresholds = { ...draft.kineticistThresholds, [at]: defaultThreshold(options) };
    }
  }
  return draft;
}
