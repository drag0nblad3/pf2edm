import type {ExplorationActivity} from '../types/pf2e';
export const EXPLORATION_ACTIVITIES: ExplorationActivity[] = [
  'Scout',
  'Avoid Notice',
  'Deception Initiative (GM)',
  'Solo Dancer Initiative',
  'Gladiator Performance Initiative',
  'Defend',
  'Investigate',
  'Search',
  'Detect Magic',
  'Repeat a Spell',
  'Follow the Expert',
];

export const EXPLORATION_ACTIVITY_HINTS: Record<ExplorationActivity, string> = {
  Scout: '+1 circ Initiative to whole party',
  'Avoid Notice': 'Roll Stealth for Init; compare against each foe’s Perception DC',
  'Solo Dancer Initiative': 'Roll Performance with Solo Dancer, otherwise Perception',
  'Gladiator Performance Initiative': 'Roll Performance only with Gladiator Dedication and confirmed spectators; otherwise Perception',
  'Deception Initiative (GM)': 'GM-approved deception at encounter start; roll Deception, without Avoid Notice benefits',
  Defend: 'Start combat with a usable shield raised',
  Investigate: 'Free Round-0 Organized Play Recall Knowledge check',
  Search: 'Secret Seek against nearby hidden foes for this hero',
  'Detect Magic': 'Requires at-will Detect Magic; sense nearby magic at combat start',
  'Repeat a Spell': 'Carry Shield or Light into combat',
  'Follow the Expert': 'Follow an eligible ally using Avoid Notice',
};



