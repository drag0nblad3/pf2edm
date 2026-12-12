import type { DedicationDefinition } from './dedications';

const PC2 = 'Pathfinder Player Core 2';

export const GENERAL_DEDICATIONS: DedicationDefinition[] = [
  // ---------------------------------------------------------------- Martial
  {
    name: 'Archer Dedication', foundryId: '4QFElZoWjg1X0vsg', source: PC2, level: 2, group: 'martial',
    summary: 'Martial bows and crossbows count as simple (advanced as martial); critical specialization with them at expert.',
    familiarity: { groups: ['bow', 'crossbow'] },
  },
  {
    name: 'Bastion Dedication', foundryId: 's6wXcQYmHbew14gC', source: PC2, level: 2, group: 'martial',
    summary: 'Gain the Reactive Shield fighter feat.', grants: ['Reactive Shield'],
  },
  {
    name: 'Dual-Weapon Warrior Dedication', foundryId: 'YhnCjiHNlS3nCeoC', source: PC2, level: 2, group: 'martial',
    summary: 'Gain the Double Slice fighter feat.', grants: ['Double Slice'],
  },
  {
    name: 'Duelist Dedication', foundryId: 'r72qcTupGzyRDiGe', source: PC2, level: 2, group: 'martial',
    summary: 'Gain the Quick Draw feat.', grants: ['Quick Draw'],
  },
  {
    name: 'Eldritch Archer Dedication', foundryId: 'oyLkqhDGwGGj40ME', source: PC2, level: 6, group: 'martial',
    summary: 'Eldritch Shot; if you don\'t cast from spell slots, a repertoire with 1 spell-attack cantrip of any tradition (Charisma).',
    grants: ['Eldritch Shot'],
    spellcasting: { tradition: 'choice', castingType: 'spontaneous', ability: 'cha', cantripsKnown: 1, onlyWithoutSlots: true },
  },
  {
    name: 'Marshal Dedication', foundryId: 'MYzRfNExDYp25rro', source: PC2, level: 2, group: 'martial',
    summary: 'Diplomacy or Intimidation (expert if already trained); a 15-foot marshal\'s aura giving +1 status to saves against fear.',
    skills: [{ kind: 'trainOrExpertOneOf', options: ['diplomacy', 'intimidation'] }],
    manual: ['Marshal\'s aura: you and allies within 15 feet get +1 status bonus to saves against fear.'],
  },
  {
    name: 'Martial Artist Dedication', foundryId: 'zn7arorE3VJLNYsb', source: PC2, level: 2, group: 'martial',
    summary: 'Fist damage die becomes d6 and no penalty for lethal unarmed attacks.', fistD6: true, lethalUnarmed: true,
  },
  {
    name: 'Mauler Dedication', foundryId: 'AimSmPyiMhJZVZRq', source: PC2, level: 2, group: 'martial',
    summary: 'Two-handed melee weapons: martial count as simple (advanced as martial); critical specialization with them at expert.',
    familiarity: { twoHandedMelee: true },
  },
  {
    name: 'Sentinel Dedication', foundryId: '8foxmfC6FFT3oYpV', source: PC2, level: 2, group: 'martial',
    summary: 'Trained in light and medium armor, or heavy armor if already trained in both; scales with your class armor proficiency.',
    armor: 'sentinel',
  },
  {
    name: 'Wrestler Dedication', foundryId: '5npovgLMUlvtot2J', source: PC2, level: 2, group: 'martial',
    summary: 'Expert in Athletics and Titan Wrestler; no penalty for lethal unarmed attacks; +2 Fortitude DC against Grapple and Swallow Whole.',
    skills: [{ kind: 'expert', skill: 'athletics' }], grants: ['Titan Wrestler'],
    manual: ['+2 circumstance bonus to Fortitude DC against Grapple and Swallow Whole.'],
  },
  {
    name: 'Viking Dedication', foundryId: 'JuEUNrvsxOYdXeYL', source: PC2, level: 2, group: 'martial',
    summary: 'Additional Lore for Sailing Lore and Warfare Lore; ignore shallow-water difficult terrain; Swim successes become critical.',
    lores: ['Sailing Lore', 'Warfare Lore'], grants: ['Additional Lore'],
    manual: ['Ignore difficult terrain from shallow water; a success to Swim is a critical success.'],
  },
  {
    name: 'Pirate Dedication', foundryId: 'l1eCHNahsBb7rUkT', source: PC2, level: 2, group: 'martial',
    summary: 'Additional Lore (Sailing Lore) and Boarding Assault; ignore unstable-ground difficult terrain.',
    lores: ['Sailing Lore'], grants: ['Additional Lore', 'Boarding Assault'],
  },
  {
    name: 'Gladiator Dedication', foundryId: 'Dm0YMEvSY0qg0jA0', source: PC2, level: 2, group: 'martial',
    summary: 'Additional Lore (Gladiatorial Lore); with spectators, temporary HP equal to your level and Performance for initiative.',
    lores: ['Gladiatorial Lore'], grants: ['Additional Lore'],
    manual: ['With spectators: temp HP equal to your level for 1 minute at the start of combat; may roll Performance for initiative.'],
  },
  {
    name: 'Weapon Improviser Dedication', foundryId: 'MndcBMz6I7e6SRqx', source: PC2, level: 2, group: 'martial',
    summary: 'No –2 penalty with improvised weapons; they deal at least d6 (d4 if agile).',
    manual: ['Improvised weapons: no –2 attack penalty, minimum damage die d6 (d4 agile).'],
  },
  {
    name: 'Assassin Dedication', foundryId: 'iBmqKjsq4iTtoqvl', source: PC2, level: 2, group: 'martial',
    summary: 'Gain the Mark for Death activity.', grants: ['Mark for Death'],
  },
  {
    name: 'Bounty Hunter Dedication', foundryId: 'tKaesXO5nlZ2sspx', source: PC2, level: 2, group: 'martial',
    summary: 'Hunt Prey (Monster Hunter instead if you have it), designating prey while Gathering Information; +2 to Gather Information on your prey.',
    grantsIfOwned: [{ owned: 'Hunt Prey', grant: 'Monster Hunter' }], grants: ['Hunt Prey'],
  },

  // ---------------------------------------------------------------- Skill
  {
    name: 'Fan Dancer Dedication', foundryId: 'KXPPwGmoKsMa6Ytg', source: 'Pathfinder Lost Omens Tian Xia Character Guide', level: 2, group: 'skill',
    summary: 'Expert in Performance (master at 7th, legendary at 15th). Manually resolve a fan Feint with the air trait and a 10-foot Stride before or after.',
    skills: [{ kind: 'expert', skill: 'performance', masterAt: 7, legendaryAt: 15 }],
  },
  {
    name: 'Loremaster Dedication', foundryId: 'lyD6eXl4wc7Pq61q', source: "Pathfinder Advanced Player's Guide", level: 2, group: 'skill',
    summary: 'Trained in Loremaster Lore for Recall Knowledge on any topic.',
    lores: ['Loremaster Lore'],
    manual: ['Ignore Enigma Muse for Loremaster additional feats.'],
  },
  {
    name: 'Acrobat Dedication', foundryId: 'aFygWxgSv82WyCsl', source: PC2, level: 2, group: 'skill',
    summary: 'Expert in Acrobatics (master at 7th, legendary at 15th); critical Tumble Through ignores the enemy\'s difficult terrain.',
    skills: [{ kind: 'expert', skill: 'acrobatics', masterAt: 7, legendaryAt: 15 }],
  },
  {
    name: 'Archaeologist Dedication', foundryId: 'PRKe5rWYZMZgEpFU', source: PC2, level: 2, group: 'skill',
    summary: 'Expert in Society and Thievery; +1 circumstance to Recall Knowledge about ancient history and cultures.',
    skills: [{ kind: 'expert', skill: 'society' }, { kind: 'expert', skill: 'thievery' }],
  },
  {
    name: 'Celebrity Dedication', foundryId: 'MNArjo5Z5LUYITQm', source: PC2, level: 2, group: 'skill',
    summary: 'Gain the Upstage reaction; +1 to Earn Income at tasks above your level.', grants: ['Upstage'],
  },
  {
    name: 'Dandy Dedication', foundryId: '4M5zIlJ8EvjQDtg9', source: PC2, level: 2, group: 'skill',
    summary: 'Trained in Deception and Society (expert if already trained); gain Influence Rumor.',
    skills: [{ kind: 'trainOrExpert', skill: 'deception' }, { kind: 'trainOrExpert', skill: 'society' }], grants: ['Influence Rumor'],
  },
  {
    name: 'Herbalist Dedication', foundryId: '5CRt5Dy9eLv5LpRF', source: PC2, level: 2, group: 'skill',
    summary: 'Expert in Nature; advanced alchemy for 4 healing consumables a day (2 outside the wilderness), crafted with Nature.',
    skills: [{ kind: 'expert', skill: 'nature' }],
    manual: ['4 herbal healing consumables per daily preparations (2 if not prepared in the wilderness).'],
  },
  {
    name: 'Linguist Dedication', foundryId: 'u6SDVWbzHnBBPNMo', source: PC2, level: 2, group: 'skill',
    summary: 'Trained in Society (expert if already trained); gain Multilingual twice.',
    skills: [{ kind: 'trainOrExpert', skill: 'society' }], grants: ['Multilingual'],
    manual: ['Multilingual is gained twice: learn the extra languages.'],
  },
  {
    name: 'Medic Dedication', foundryId: 'MJg24e9fJd7OASvF', source: PC2, level: 2, group: 'skill',
    summary: 'Expert in Medicine; Battle Medicine and Treat Wounds heal 5/10/15 more at DC 20/30/40; one extra Battle Medicine on an immune target per day.',
    skills: [{ kind: 'expert', skill: 'medicine' }],
    manual: ['+5 / +10 / +15 HP healed at DC 20 / 30 / 40; once per day (hourly at master) ignore Battle Medicine immunity.'],
  },
  {
    name: 'Poisoner Dedication', foundryId: 'y7DDs03GtDnmhxFp', source: PC2, level: 2, group: 'skill',
    summary: 'Advanced alchemy for 4 alchemical poisons a day without a formula book.',
    manual: ['4 alchemical poisons per daily preparations.'],
  },
  {
    name: 'Scout Dedication', foundryId: 'qMa2fIP2nqrFzHrq', source: PC2, level: 2, group: 'skill',
    summary: 'Scout and Avoid Notice at the same time; your Scout initiative bonus is +2.',
    manual: ['Scout grants +2 initiative instead of +1 and stacks with Avoid Notice.'],
  },
  {
    name: 'Snarecrafter Dedication', foundryId: '4MUbwilvb9dI0X59', source: PC2, level: 2, group: 'skill',
    summary: 'Snare Crafting; 4 free quick-deploy snares a day (6 master, 8 legendary); snare DCs use your class DC if higher.',
    grants: ['Snare Crafting'], manual: ['4 / 6 / 8 prepared snares per day by Crafting rank.'],
  },
  {
    name: 'Scroll Trickster Dedication', foundryId: 'uxHWqFbYD0ZvkeF8', source: PC2, level: 2, group: 'skill',
    summary: 'Trick Magic Item; +2 to Trick scrolls and a critical failure on a scroll becomes a failure.', grants: ['Trick Magic Item'],
  },
  {
    name: 'Talisman Dabbler Dedication', foundryId: '1t5479E6bdvFs4E7', source: PC2, level: 2, group: 'skill',
    summary: 'Know all common talisman formulas; make 2 temporary talismans a day (item level up to half yours); affix up to 4 at once.',
    manual: ['2 temporary talismans per daily preparations, item level ≤ half your level.'],
  },

  // ---------------------------------------------------------------- Magic and companions
  {
    name: 'Blessed One Dedication', foundryId: 'eBdajOzs8kiJDic2', source: PC2, level: 2, group: 'magic',
    summary: 'Gain the Lay on Hands devotion spell and a focus pool (divine, Charisma); Refocus by meditating.',
    focusSpells: { names: ['Lay on Hands'], tradition: 'divine', ability: 'cha' },
  },
  {
    name: 'Familiar Master Dedication', foundryId: '4zaU3GlTGMNqLFS8', source: PC2, level: 2, group: 'companion',
    summary: 'Gain a familiar, or Enhanced Familiar if you already have one.', companion: 'familiar',
    grantsIfOwned: [{ owned: 'Familiar', grant: 'Enhanced Familiar', instead: true }],
  },
  {
    name: 'Beastmaster Dedication', foundryId: 'wdmUH6hdat7jpEWt', source: PC2, level: 2, group: 'companion',
    summary: 'Gain a young animal companion (even a second one); Refocus by tending your companions.', companion: 'animal_companion',
    manual: ['With more than one companion you gain Call Companion to switch your active companion.'],
  },
  {
    name: 'Cavalier Dedication', foundryId: '5Q69PI8jdQVkb1ZT', source: PC2, level: 2, group: 'companion',
    summary: 'Gain a young animal companion with the mount ability, at least one size larger than you.', companion: 'mount',
  },
];
