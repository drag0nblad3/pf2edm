// Compatibility facade for original Starstone content. New campaign-aware consumers use campaigns/definitions.
export { STARSTONE_ECHOES_ROADMAP } from './campaigns/starstone/roadmap';
export { WORLD_FLAG_CATALOG } from './campaigns/starstone/worldFlags';
import { WORLD_FLAG_CATALOG } from './campaigns/starstone/worldFlags';
import type { WorldFlagMetadata } from '../types/pf2e';

export function describeWorldFlag(flag: string): WorldFlagMetadata {
  const known = WORLD_FLAG_CATALOG[flag];
  if (known) return known;

  const formatted = flag
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());

  return {
    flag,
    title: formatted,
    category: 'intel',
    summary: 'Recorded in your Pathfinder Chronicle during a campaign expedition.',
    rippleEffect: 'Carried forward automatically into future imported sessions and handoff packets.',
  };
}
