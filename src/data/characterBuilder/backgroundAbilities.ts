import { FEYS_FORTUNE } from '../../lib/rules/integration/skillFeatIds';
import type { ImportedFeat, VisionType } from '../../types/pf2e';

/** Published ids of what a background grants besides feats. */
export const WARDING_SIGN = 'actions:7pdG8l9POMK76Lf2';
export const FERAL_CHILD = 'backgrounds:Q2brdDtEoI3cmpuD';
export const BLESSED = 'backgrounds:9pK15dQJVypSCjzO';
export const BACKGROUND_GRANT = 'Background grant';

const ABILITIES: Readonly<Record<string, Pick<ImportedFeat, 'name' | 'actions' | 'summary' | 'trigger' | 'frequency'> & { id: string }>> = {
  Blessed: { id: BLESSED, name: 'Blessed', actions: 'passive', summary: 'You cast Guidance as a divine innate spell at will.' },
  Cursed: { id: WARDING_SIGN, name: 'Warding Sign', actions: 'reaction', frequency: 'once per minute', trigger: 'You attempt a saving throw against a magical effect, but you haven’t rolled yet', summary: 'You gain a +2 circumstance bonus to the save, or +3 if the effect is a curse.' },
  'Feral Child': { id: FERAL_CHILD, name: 'Feral Child', actions: 'passive', summary: 'You have low-light vision, or darkvision if your ancestry already sees in low light, and imprecise scent out to 30 feet.' },
  Feybound: { id: FEYS_FORTUNE, name: 'Fey\'s Fortune', actions: 'free', frequency: 'once per day', trigger: 'You attempt a skill check and haven’t yet rolled', summary: 'Roll your next skill check twice and use the better result.' },
};
/** What this background grants, as a feature on the sheet. */
export function backgroundAbility(background: string): ImportedFeat | undefined {
  const found = ABILITIES[background];
  if (!found) return undefined;
  const { id, ...rest } = found;
  return { id, publishedFeatSourceId: id, category: 'Feature', level: 1, slot: BACKGROUND_GRANT, sourceBook: 'Pathfinder Player Core 2', ruleStatus: 'automated',
    ...(rest.actions === 'passive' ? {} : { combatActionKey: 'custom_active' as const }), rulesText: rest.summary, ...rest };
}
/** A Feral Child sees in low light, or in the dark with an ancestry that already sees in low light. */
export const backgroundVision = (feats: readonly ImportedFeat[], ancestry: VisionType): VisionType =>
  !feats.some((f) => f.publishedFeatSourceId === FERAL_CHILD) ? ancestry : ancestry === 'normal' ? 'low-light' : 'darkvision';
