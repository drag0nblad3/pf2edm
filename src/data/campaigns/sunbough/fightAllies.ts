import type { CharacterSheet, ProficiencyRank, SkillKey } from '../../../types/pf2e';
import { lookupCreature } from '../../../lib/bestiary';
import { resolveSpellEntry } from '../../../lib/pf2eCompendium';

const SKILLS: readonly SkillKey[] = [
  'acrobatics', 'arcana', 'athletics', 'crafting', 'deception', 'diplomacy', 'intimidation', 'medicine',
  'nature', 'occultism', 'performance', 'religion', 'society', 'stealth', 'survival', 'thievery',
];

interface AllySpec {
  id: string;
  name: string;
  /** Published creature whose numbers this ally uses. */
  creatureId: string;
  ancestry: string;
  role: string;
  attributes: CharacterSheet['attributes'];
  weapon: string;
  cantrips: readonly string[];
  /** Spells prepared by rank, one slot each. */
  prepared: Readonly<Record<number, readonly string[]>>;
  spellAttack: number;
  spellDC: number;
  color: string;
}

/** Published allies also prepare spells outside their tradition, such as the teacher's Heal. */
const knownSpell = (name: string, rank: number, level: number) => {
  const arcane = resolveSpellEntry(name, rank, 'arcane', level);
  return arcane.publishedSpellSourceId ? arcane : resolveSpellEntry(name, rank, 'divine', level);
};

/** A character the game runs for one fight, with a published creature's numbers. */
function fightAlly(spec: AllySpec): CharacterSheet {
  const creature = lookupCreature(spec.creatureId);
  const strike = creature?.strikes[0];
  if (!creature || !strike) throw new Error(`Missing ally statistics: ${spec.creatureId}`);
  const level = creature.level;
  const ranks = Object.entries(spec.prepared).map(([rank, names]) => ({ rank: Number(rank), names }));
  return {
    id: spec.id, source: 'iconic', lastUpdatedAt: '', name: spec.name, ancestry: spec.ancestry, heritage: '', background: '',
    className: spec.role, level, xp: 0, faction: 'Grand Archive', vision: 'normal', keyAbility: 'int', attributes: { ...spec.attributes },
    maxHp: creature.hp, currentHp: creature.hp, tempHp: 0, ac: creature.ac, speedFt: creature.speed, perception: creature.perception,
    classDC: spec.spellDC, saves: { ...creature.saves },
    skills: Object.fromEntries(SKILLS.map((skill) => {
      const published = creature.skills[skill];
      return [skill, { modifier: published ?? 0, profRank: (published === undefined ? 0 : 2) as ProficiencyRank }];
    })) as CharacterSheet['skills'],
    lores: [],
    weapons: [{
      id: `${spec.id}-weapon`, name: spec.weapon, group: spec.weapon === 'Staff' ? 'club' : 'knife', attackBonus: strike.attackBonus,
      damageDice: strike.damageDice, damageDie: strike.damageDie, damageBonus: strike.damageBonus, damageType: strike.damageType,
      propertyRunes: [], isRanged: false, reachFt: 5, reload: 0, loaded: true, traits: strike.traits.includes('finesse') ? ['Finesse'] : [],
    }],
    spellcasters: [{
      name: 'Arcane Prepared Spells', tradition: 'arcane', castingType: 'prepared', ability: 'int', attackBonus: spec.spellAttack, spellDC: spec.spellDC,
      slotsMax: Object.fromEntries(ranks.map(({ rank, names }) => [rank, names.length])),
      slotsUsed: Object.fromEntries(ranks.map(({ rank }) => [rank, 0])),
      spells: [
        ...spec.cantrips.map((name) => knownSpell(name, 0, level)),
        ...ranks.flatMap(({ rank, names }) => [...new Set(names)].map((name) => knownSpell(name, rank, level))),
      ],
    }],
    focusPointsMax: 0, focusPointsCurrent: 0, focusSpells: [], rituals: [], feats: [], specials: [], languages: ['Common'], equipment: [],
    consumables: [],
    heroPoints: 0, hasReactiveStrike: false, hasShieldBlock: false, hasNimbleDodge: false, hasChampionsReaction: false, hasBattleMedicine: false,
    hasGangUp: false, hasCatFall: false, hasBravery: false, sneakAttackDice: 0, explorationActivity: 'Defend', portraitColor: spec.color,
    physicalDescription: '', backgroundSummary: '', personalHooks: '', sessionsPlayed: [],
  };
}

const TEACHER = 'strength-of-thousands-bestiary:LA5VHAp0urzMEdsH';
const STUDENT = 'strength-of-thousands-bestiary:zy69GWkQ4xS5y5O3';
const student = (id: string, name: string, ancestry: string, color: string): CharacterSheet => fightAlly({
  id: `ally-${id}`, name, creatureId: STUDENT, ancestry, role: 'Student', attributes: { str: 1, dex: 3, con: 1, int: 4, wis: 2, cha: 1 },
  weapon: 'Dagger', cantrips: ['Shield', 'Detect Magic'], prepared: { 1: ['Dizzying Colors', 'Force Barrage'] }, spellAttack: 9, spellDC: 17, color,
});

/** The teacher and three classmates who hold Welcome Walk with the party. */
export const welcomeWalkAllies = (): CharacterSheet[] => [
  fightAlly({
    id: 'ally-tunde-osei', name: 'Lore-Keeper Tunde Osei', creatureId: TEACHER, ancestry: 'Human', role: 'Teacher',
    attributes: { str: 1, dex: 2, con: 1, int: 5, wis: 3, cha: 3 }, weapon: 'Staff', cantrips: ['Daze', 'Detect Magic'],
    prepared: { 1: ['Heal', 'Enfeeble'], 2: ['Revealing Light'] }, spellAttack: 13, spellDC: 21, color: '#C98A3B',
  }),
  student('amara-kofi', 'Amara Kofi', 'Human', '#4B86B4'),
  student('torin-skyflame', 'Torin Skyflame', 'Dwarf', '#B4553B'),
  student('kess-bonewhisper', 'Kess Bonewhisper', 'Human', '#7A5BA8'),
];
