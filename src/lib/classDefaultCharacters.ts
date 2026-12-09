import { createRecommendedDraft, buildCharacterSheetFromDraft, builderLockedSkills, builderFreeSkillBudget, computeDraftAttributes, BUILDER_CLASSES } from './pf2eBuilderData';
import { ancestryLanguagePlan } from './ancestryFeatSlots';
import { ALL_SKILLS } from './pf2eRules';
import type { CharacterBuilderDraft } from './characterBuilderDraft';
import type { CharacterSheet } from '../types/pf2e';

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
  return draft;
}

/** Class templates are not the authored iconic pregens, whose builds start at level 2. */
export function createLevelOneClassRoster(): CharacterSheet[] {
  const preferred = ['Fighter', 'Cleric', 'Wizard', 'Rogue'];
  const classes = [...preferred, ...BUILDER_CLASSES.map(c => c.name).filter(name => !preferred.includes(name))];
  return classes.map(className => {
    const draft = createClassDefaultDraft(className, 1);
    const sheet = buildCharacterSheetFromDraft({ ...draft, name: className + ' Recruit' });
    return { ...sheet, id: 'class-default-' + className.toLowerCase().replace(/[^a-z0-9]+/g, '-'), level: 1 };
  });
}
