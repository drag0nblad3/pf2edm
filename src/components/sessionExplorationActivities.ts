import type {ExplorationActivity} from '../types/pf2e';
export const EXPLORATION_ACTIVITIES: ExplorationActivity[] = [
  'Scout',
  'Avoid Notice',
  'Deception Initiative (GM)',
  'Solo Dancer Initiative',
  'Gladiator Performance Initiative',
  'After You (go last)',
  'Defend',
  'Investigate',
  'Search',
  'Detect Magic',
  'Repeat a Spell',
  'Follow the Expert',
];

export const EXPLORATION_ACTIVITY_HINTS: Record<ExplorationActivity, string> = {
  Scout: '+1 circ Initiative to whole party',
  'Avoid Notice': 'Roll Stealth for Init; start Hidden if >= enemy Perc DC',
  'Solo Dancer Initiative': 'Roll Performance with Solo Dancer, otherwise Perception',
  'Gladiator Performance Initiative': 'Roll Performance only with Gladiator Dedication and confirmed spectators; otherwise Perception',
  'After You (go last)': 'Swashbuckler with After You: skip the initiative roll, act last and gain panache; otherwise Perception',
  'Deception Initiative (GM)': 'GM-approved deception at encounter start; roll Deception, without Avoid Notice benefits',
  Defend: 'Start combat Shield Raised (or Taking Cover)',
  Investigate: 'Free Round-0 Organized Play Recall Knowledge check',
  Search: 'Expose hidden ambushes, traps & enemy armament',
  'Detect Magic': 'Sense & reveal magical traits/auras at combat start',
  'Repeat a Spell': 'Sustain Shield, Anthem, Bless, or Light into R1',
  'Follow the Expert': 'Match squad Stealth/Scout lead with +1/+2 circ',
};



