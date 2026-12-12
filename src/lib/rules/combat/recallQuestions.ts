import type {RecallQuestionKey} from '../../../types/pf2e';
export interface RecallQuestionSpec {
  key: RecallQuestionKey;
  label: string;
  shortPrompt: string;
  description: string;
}

export const RECALL_QUESTIONS: RecallQuestionSpec[] = [
  {
    key: 'lowest_save',
    label: 'Lowest Save',
    shortPrompt: 'Which saving throw is its weakest?',
    description: 'Identifies the creature’s lowest save (Fortitude, Reflex, or Will).',
  },
  {
    key: 'weaknesses',
    label: 'Weaknesses',
    shortPrompt: 'What damage types exploit its weaknesses?',
    description: 'Reveals any damage weaknesses (or confirms it has none).',
  },
  {
    key: 'resistances_immunities',
    label: 'Resistances & Immunities',
    shortPrompt: 'What damage or effects does it resist or ignore?',
    description: 'Reveals damage resistances and immunities (or confirms none).',
  },
  {
    key: 'special_abilities',
    label: 'Special Abilities & Reactions',
    shortPrompt: 'What special attacks or reactions should we expect?',
    description: 'Uncovers Reactive Strike, AoE abilities, debuffs, or special actions.',
  },
  {
    key: 'highest_save',
    label: 'Highest Save',
    shortPrompt: 'Which saving throw is its strongest?',
    description: 'Identifies the save you should avoid targeting.',
  },
  {
    key: 'defenses_ac',
    label: 'Armor & AC',
    shortPrompt: 'How well-armored is it?',
    description: 'Narrows the creature’s Base AC range (or pinpoints it on a Crit).',
  },
  {
    key: 'attacks_tactics',
    label: 'Attacks & Tactics',
    shortPrompt: 'What weapons, range, and fighting style does it use?',
    description: 'Reveals primary weapons, reach/range, and tactical behavior.',
  },
  {
    key: 'speed_senses',
    label: 'Speed, Senses & Traits',
    shortPrompt: 'How fast is it, what are its senses, and what is it?',
    description: 'Reveals exact Speed, vision type, level tier, and creature traits.',
  },
];

export const PFS_RK_STAGE_ADJ = [0, 2, 5, 10] as const;

