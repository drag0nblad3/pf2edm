import type { AttributeKey, SkillKey, WeaponGroup } from '../../types/pf2e';

/**
 * Archetype dedication grants, transcribed from the Foundry PF2e system source
 * (data/pf2e-source/feats-*.jsonl, Remaster text where Foundry has it). Each
 * entry carries the Foundry feat id so tests can check it against the archive.
 *
 * Only the dedication feat itself is modeled here. Follow-up archetype feats
 * (Basic Spellcasting, Opportunist, etc.) remain ordinary compendium feats.
 */

export type SpellTradition = 'arcane' | 'divine' | 'occult' | 'primal';

/** One skill benefit of a dedication. "Trained" grants fall back to a free skill when already trained. */
export type DedicationSkillGrant =
  /** Trained in this skill; if already trained, trained in a skill of your choice. */
  | { kind: 'train'; skill: SkillKey }
  /** Trained in one of these; if already trained in all of them, a skill of your choice. */
  | { kind: 'trainOneOf'; options: SkillKey[] }
  /** Trained in the skill(s) tied to the dedication's option (order, bloodline, patron...);
   * with `orSkill`, trained in that skill or the option's skill instead (Swashbuckler). */
  | { kind: 'trainOption'; orSkill?: SkillKey }
  /** Trained in a skill you name (deity's skill, eidolon skill...), or any skill if it was already trained. */
  | { kind: 'trainChoice'; label: string }
  /** Trained in any skill of your choice. */
  | { kind: 'trainAny'; label?: string }
  /** Expert in this skill, optionally master and legendary at the given levels. */
  | { kind: 'expert'; skill: SkillKey; masterAt?: number; legendaryAt?: number }
  /** Trained in this skill, or expert if you were already trained. */
  | { kind: 'trainOrExpert'; skill: SkillKey }
  /** Choose one of these: trained, or expert if already trained. */
  | { kind: 'trainOrExpertAny' }
  | { kind: 'trainOrExpertOneOf'; options: SkillKey[]; preferUntrained?: boolean };

export interface DedicationOption {
  name: string;
  /** Skills an option grants through a `trainOption` skill benefit. Empty means you name it. */
  skills?: SkillKey[];
  tradition?: SpellTradition;
}

export interface DedicationSpellcasting {
  /** Fixed tradition, or taken from the chosen option / a free choice. */
  tradition: SpellTradition | 'option' | 'choice';
  castingType: 'prepared' | 'spontaneous';
  /** One attribute, or the choices you can qualify with. */
  ability: AttributeKey | AttributeKey[];
  /** Cantrips you know (repertoire, spellbook, familiar or dirge). */
  cantripsKnown: number;
  traditionAbilities?: Partial<Record<SpellTradition,AttributeKey>>;
  /** Prepared casters: cantrips prepared each day. */
  cantripsPrepared?: number;
  /** Skip if you already cast spells from spell slots (Eldritch Archer). */
  onlyWithoutSlots?: boolean;
}

export type DedicationGroup = 'class' | 'martial' | 'skill' | 'magic' | 'companion';

export interface DedicationDefinition {
  name: string;
  /** Foundry PF2e feat id (feats:<id> in data/pf2e-source). */
  foundryId: string;
  source: string;
  level: number;
  group: DedicationGroup;
  /** Multiclass dedications: the class they come from. */
  className?: string;
  summary: string;
  skills?: DedicationSkillGrant[];
  lores?: string[];
  upgradeKnownLore?: boolean;
  /** 'light': trained in light armor. 'sentinel': light and medium, or heavy if already trained in both. */
  armor?: 'light' | 'sentinel';
  martialWeapons?: boolean;
  unarmedTrained?: boolean;
  /** Weapon familiarity: martial counts as simple, advanced counts as martial. */
  familiarity?: { groups?: WeaponGroup[]; twoHandedMelee?: boolean };
  /** Fist damage die becomes d6. */
  fistD6?: boolean;
  /** No –2 penalty for lethal attacks with nonlethal unarmed attacks. */
  lethalUnarmed?: boolean;
  /** Feats, actions and class features granted by name. */
  grants?: string[];
  /** Grants one skill feat of your choice (Rogue Dedication). */
  bonusSkillFeat?: boolean;
  /** Grant something else instead when you already have a named ability. */
  grantsIfOwned?: { owned: string; grant: string; instead?: boolean }[];
  focusSpells?: { names: string[]; tradition: SpellTradition; ability: AttributeKey };
  /** Trained in this class's class DC; attributes you may choose from. */
  classDC?: AttributeKey[];
  option?: { label: string; choices: DedicationOption[] };
  spellcasting?: DedicationSpellcasting;
  companion?: 'animal_companion' | 'mount' | 'familiar';
  languages?: string[];
  /** Rules not applied automatically; shown on the sheet as reminders. */
  manual?: string[];
}

const opt = (names: string[]): DedicationOption[] => names.map((name) => ({ name }));

const DRUID_ORDERS: DedicationOption[] = [
  { name: 'Animal Order', skills: ['athletics'] },
  { name: 'Leaf Order', skills: ['diplomacy'] },
  { name: 'Storm Order', skills: ['acrobatics'] },
  { name: 'Untamed Order', skills: ['intimidation'] },
  { name: 'Cultivation Order', skills: ['crafting'] },
  { name: 'Spore Order', skills: ['intimidation'] },
];

const SORCERER_BLOODLINES: DedicationOption[] = [
  { name: 'Aberrant', skills: ['intimidation', 'occultism'], tradition: 'occult' },
  { name: 'Angelic', skills: ['diplomacy', 'religion'], tradition: 'divine' },
  { name: 'Demonic', skills: ['intimidation', 'religion'], tradition: 'divine' },
  { name: 'Diabolic', skills: ['deception', 'religion'], tradition: 'divine' },
  { name: 'Draconic', skills: ['intimidation'] },
  { name: 'Elemental', skills: ['intimidation', 'nature'], tradition: 'primal' },
  { name: 'Fey', skills: ['deception', 'nature'], tradition: 'primal' },
  { name: 'Hag', skills: ['deception', 'occultism'], tradition: 'occult' },
  { name: 'Imperial', skills: ['arcana', 'society'], tradition: 'arcane' },
  { name: 'Undead', skills: ['intimidation', 'religion'], tradition: 'divine' },
  { name: 'Aesir', skills: ['intimidation', 'religion'], tradition: 'divine' },
];

const WITCH_PATRONS: DedicationOption[] = [
  { name: 'Faith\'s Flamekeeper', skills: ['religion'], tradition: 'divine' },
  { name: 'The Inscribed One', skills: ['arcana'], tradition: 'arcane' },
  { name: 'The Resentment', skills: ['occultism'], tradition: 'occult' },
  { name: 'Silence in Snow', skills: ['nature'], tradition: 'primal' },
  { name: 'Spinner of Threads', skills: ['occultism'], tradition: 'occult' },
  { name: 'Starless Shadow', skills: ['occultism'], tradition: 'occult' },
  { name: 'Wilding Steward', skills: ['nature'], tradition: 'primal' },
  { name: 'Paradox of Opposites', skills: ['religion'], tradition: 'divine' },
  { name: 'Whisper of Wings', skills: ['nature'], tradition: 'primal' },
  { name: 'Devourer of Decay', skills: ['nature'], tradition: 'primal' },
  { name: 'Ripple in the Deep', skills: ['nature'], tradition: 'primal' },
  { name: 'Baba Yaga', skills: ['occultism'], tradition: 'occult' },
  { name: 'Choir Politic', skills: ['society'], tradition: 'divine' },
  { name: 'The Unseen Broker', skills: ['occultism'], tradition: 'occult' },
  { name: 'Mosquito Witch', skills: ['nature'], tradition: 'primal' },
  { name: 'Cobyslarni', skills: ['occultism'], tradition: 'occult' },
];

const ORACLE_MYSTERIES: DedicationOption[] = [
  { name: 'Ancestors', skills: ['society'] },
  { name: 'Battle', skills: ['athletics'] },
  { name: 'Bones', skills: ['medicine'] },
  { name: 'Cosmos', skills: ['nature'] },
  { name: 'Flames', skills: ['acrobatics'] },
  { name: 'Life', skills: ['medicine'] },
  { name: 'Lore', skills: ['occultism'] },
  { name: 'Tempest', skills: ['nature'] },
  { name: 'Ashes', skills: ['occultism'] },
  { name: 'Blight', skills: ['nature'] },
  { name: 'Time', skills: ['occultism'] },
];

const GUNSLINGER_WAYS: DedicationOption[] = [
  { name: 'Way of the Drifter', skills: ['acrobatics'] },
  { name: 'Way of the Pistolero', skills: [] },
  { name: 'Way of the Sniper', skills: ['stealth'] },
  { name: 'Way of the Vanguard', skills: ['athletics'] },
  { name: 'Way of the Triggerbrand', skills: ['thievery'] },
];

/** Swashbuckler Dedication: trained in Acrobatics *or* the style's skill. */
const SWASHBUCKLER_STYLES: DedicationOption[] = [
  { name: 'Battledancer', skills: ['performance'] },
  { name: 'Braggart', skills: ['intimidation'] },
  { name: 'Fencer', skills: ['deception'] },
  { name: 'Gymnast', skills: ['athletics'] },
  { name: 'Rascal', skills: ['thievery'] },
  { name: 'Wit', skills: ['diplomacy'] },
];

const PC1 = 'Pathfinder Player Core';
const PC2 = 'Pathfinder Player Core 2';

export const DRAGON_RESISTANCES: Readonly<Record<string,string>> = {
  Black:'acid', Copper:'acid', Blue:'electricity', Bronze:'electricity', Cloud:'electricity',
  Brass:'fire', Gold:'fire', Red:'fire', Green:'poison', Silver:'cold', White:'cold',
};

export const DEDICATIONS: DedicationDefinition[] = [
  {
    name: 'Pathfinder Agent Dedication', foundryId: 'QnB5ArlO4wlRXQ2E', source: "Pathfinder Lost Omens World Guide", level: 2, group: 'skill',
    summary: "Train a skill or advance it to expert. Gain Pathfinder Society Lore, level proficiency on untrained checks and wayfinder access.",
    skills: [{ kind: 'trainOrExpertAny' }], lores: ['Pathfinder Society Lore'], upgradeKnownLore: true,
  },
  {
    name: 'Scrollmaster Dedication', foundryId: 'uhfZtjbfJ8pZIWrF', source: "Pathfinder Lost Omens Character Guide", level: 6, group: 'skill',
    summary: "Recall recent key facts and improve Thorough Reports.",
    manual: ['Remember prominent facts for 24 hours. Apply +2 circumstance to recall prior details and +4 for expert Thorough Reports.'],
  },
  {
    name: 'Spellmaster Dedication', foundryId: 'vuApM8xHOZs4o6oS', source: "Pathfinder Lost Omens Character Guide", level: 6, group: 'magic',
    summary: "+2 circumstance to trained Identify Magic checks. Wayfinder Resonance Tinkerer can be changed daily.",
    manual: ['Change the wayfinder cantrip at daily preparations.'],
  },
  {
    name: 'Swordmaster Dedication', foundryId: 'SHpVHkPxtQggD9Cf', source: "Pathfinder Lost Omens Character Guide", level: 6, group: 'martial',
    summary: "+2 circumstance to Reflex DC against Disarm and improved Deft Cooperation on critical Aid.",
    manual: ['Apply the improved Aid benefit when eligible.'],
  },
  {
    name: 'Venture-Gossip Dedication', foundryId: 'bdo2ubH7XAs7eG9m', source: "Paizo Blog: Foolish Housekeeping and Other Articles", level: 4, group: 'skill',
    summary: "Maintain a secret tabloid identity and gain Tell Me More.",
    grants: ['Tell Me More'], manual: ['Choose a social skill for your identity DC of 20 plus proficiency.'],
  },
  {
    name: 'Dragon Disciple Dedication', foundryId: 'oo34CloLefFRi72w', source: "Pathfinder Advanced Player's Guide", level: 2, group: 'magic',
    summary: "Gain resistance equal to half your level for your chosen dragon and trained arcane attacks and DCs.",
    option: { label: 'Dragon', choices: opt(Object.keys(DRAGON_RESISTANCES)) },
    manual: ['Track arcane proficiency and match a draconic bloodline if applicable. Apply +1 circumstance to saves against sleep and paralysis.'],
  },
  {
    name: 'Magaambyan Attendant Dedication', foundryId: 'ZhToff996PnTESwb', source: "Pathfinder Lost Omens Character Guide", level: 2, group: 'magic',
    summary: "Choose a branch, improve Arcana or Nature and learn one arcane or primal cantrip.",
    option: { label: 'Branch', choices: opt(['Cascade Bearers','Emerald Boughs','Rain-Scribes','Tempest-Sun Mages','Uzunjati']) },
    skills: [{ kind: 'trainOrExpertOneOf', options: ['arcana','nature'] }],
    spellcasting: { tradition: 'choice', traditionAbilities: { arcane:'int', primal:'wis' }, ability:'int', castingType:'spontaneous', cantripsKnown:1 },
  },
  {
    name: 'Halcyon Speaker Dedication', foundryId: '7fU6e3HIT4NvwLYa', source: "Pathfinder Lost Omens Character Guide", level: 6, group: 'magic',
    summary: "Two halcyon cantrips, two rank 1 halcyon spells and one rank 1 halcyon slot.",
    manual: ['Track halcyon selections and shared arcane and primal casting manually.'],
  },
  {
    name: 'Ostilli Host Dedication', foundryId: 'RxDq7SB7a97EMJbW', source: "Pathfinder Howl of the Wild", level: 2, group: 'magic',
    summary: "Bond with an ostilli, improve Ostilli Lore and gain two ambient magic actions.",
    lores: ['Ostilli Lore'], upgradeKnownLore: true, grants: ['Spit Ambient Magic','Repel Ambient Magic'],
  },
  {
    name: 'Rivethun Emissary Dedication', foundryId: 'H8w717IWBRyg8ugO', source: "Pathfinder Lost Omens Divine Mysteries", level: 2, group: 'magic',
    summary: "Expert in Diplomacy and Religion. Bond with Spirit and Entreat Spirit.",
    skills: [{ kind:'expert', skill:'diplomacy' }, { kind:'expert', skill:'religion' }],
    grants: ['Bond with Spirit'], focusSpells: { names:['Entreat Spirit'], tradition:'divine', ability:'wis' },
  },
  {
    name: 'Rivethun Invoker Dedication', foundryId: 'U3W2T3kOWPdMt3Rv', source: "Pathfinder Lost Omens Divine Mysteries", level: 2, group: 'martial',
    summary: "Expert in Athletics and Religion. Gain Diehard and Enter Spirit Trance.",
    skills: [{ kind:'expert', skill:'athletics' }, { kind:'expert', skill:'religion' }],
    grants: ['Diehard','Enter Spirit Trance'],
  },
  {
    name: 'Rivethun Involutionist Dedication', foundryId: 'uiX2xS6vTBRBjxdA', source: "Pathfinder Lost Omens Divine Mysteries", level: 2, group: 'magic',
    summary: "Expert in Nature and Religion. Gain two divine cantrips using Wisdom.",
    skills: [{ kind:'expert', skill:'nature' }, { kind:'expert', skill:'religion' }],
    spellcasting: { tradition:'divine', ability:'wis', castingType:'spontaneous', cantripsKnown:2 },
  },
  {
    name: 'Student of Perfection Dedication', foundryId: 'eHjqNXgylSuvA887', source: "Pathfinder Lost Omens World Guide", level: 2, group: 'martial',
    summary: "Improve Acrobatics or Athletics and Warfare Lore. Learn occult Inner Upheaval.",
    skills: [{ kind:'trainOrExpertOneOf', options:['acrobatics','athletics'] }], lores:['Warfare Lore'], upgradeKnownLore:true,
    grants:['Qi Spells'], focusSpells:{ names:['Inner Upheaval'], tradition:'occult', ability:'wis' },
  },
  {
    name: 'Jalmeri Heavenseeker Dedication', foundryId: 'Ze9vb0wlRmWWqnXC', source: "Pathfinder Lost Omens Impossible Lands", level: 4, group: 'martial',
    summary: "Train Acrobatics or Occultism, or improve one if both trained. Gain Qi Spells.",
    skills: [{ kind:'trainOrExpertOneOf', options:['acrobatics','occultism'], preferUntrained:true }],
    grants:['Qi Spells'], option:{ label:'Qi spell', choices:opt(['Inner Upheaval','Qi Rush']) },
    manual:['If you already have Qi Spells, you may instead choose a level 1 monk feat.'],
  },
  {
    name: 'Spirit Warrior Dedication', foundryId: 'lxfVXvlOK8id3MqA', source: "Pathfinder Lost Omens Tian Xia Character Guide", level: 2, group: 'martial',
    summary: "Your fist gains parry and deals 1d6. Lethal unarmed attacks take no penalty. Gain Overwhelming Combination.",
    fistD6:true, lethalUnarmed:true, grants:['Overwhelming Combination'],
  },
  {
    name: 'Stalwart Defender Dedication', foundryId: '6pDM5AjDpoXFwzXH', source: "Pathfinder Lost Omens Highhelm", level: 2, group: 'martial',
    summary: "Gain Tenacious Stance while armored.",
    grants:['Tenacious Stance'],
  },
  {
    name: 'Winged Warrior Dedication', foundryId: 'c3JnbVKag8I19OA1', source: "Pathfinder Howl of the Wild", level: 2, group: 'martial',
    summary: "Extend horizontal Leaps by 10 feet up to Speed. Permanent wing flight increases by 5 feet.",
    manual:['Confirm permanent wings and adjust permanent wing flight speed.'],
  },
  // ---------------------------------------------------------------- Class (multiclass) dedications
  {
    name: 'Alchemist Dedication', foundryId: 'CJMkxlxHiHZQYDCz', source: PC2, level: 2, group: 'class', className: 'Alchemist',
    summary: 'Trained in Crafting, alchemical bombs and alchemist class DC; Quick Alchemy with 4 versatile vials a day and 4 extra formulas.',
    skills: [{ kind: 'train', skill: 'crafting' }], classDC: ['int'], grants: ['Alchemical Crafting', 'Quick Alchemy'],
    manual: ['Trained in alchemical bombs.', '4 versatile vials per day; 4 extra common alchemical formulas.'],
  },
  {
    name: 'Animist Dedication', foundryId: '5hFFM5TmhKYSQwtG', source: 'Pathfinder War of Immortals', level: 2, group: 'class', className: 'Animist',
    summary: 'Bond with one apparition (trained in its skills while attuned) and prepare 2 divine cantrips a day (Wisdom).',
    spellcasting: { tradition: 'divine', castingType: 'prepared', ability: 'wis', cantripsKnown: 2 },
    option: { label: 'Apparition', choices: opt(['Crafter in the Vault', 'Custodian of Groves and Gardens', 'Echo of Lost Moments', 'Impostor in Hidden Places', 'Lurker in Devouring Dark', 'Monarch of the Fey Courts', 'Reveler in Lost Glee', 'Stalker in Darkened Boughs', 'Steward of Stone and Fire', 'Vanguard of Roaring Waters', 'Witness to Ancient Battles']) },
    manual: ['Apparition skills apply only while attuned (daily preparations); expert at 8th, master at 16th.'],
  },
  {
    name: 'Barbarian Dedication', foundryId: 'WVU0c8rgcpGSRqSi', source: PC2, level: 2, group: 'class', className: 'Barbarian',
    summary: 'Trained in Athletics and barbarian class DC; use Rage (–1 AC while raging); choose an instinct (anathema only).',
    skills: [{ kind: 'train', skill: 'athletics' }], classDC: ['str'], grants: ['Rage'],
    option: { label: 'Instinct', choices: opt(['Animal Instinct', 'Dragon Instinct', 'Elemental Instinct', 'Fury Instinct', 'Giant Instinct', 'Spirit Instinct', 'Superstition Instinct', 'Decay Instinct']) },
    manual: ['–1 penalty to AC while raging (dedication Rage).'],
  },
  {
    name: 'Bard Dedication', foundryId: 'dIH771mt4PcVTyAs', source: PC1, level: 2, group: 'class', className: 'Bard',
    summary: 'Occult spell repertoire with 2 cantrips (Charisma); trained in Occultism and Performance; choose a muse.',
    skills: [{ kind: 'train', skill: 'occultism' }, { kind: 'train', skill: 'performance' }],
    spellcasting: { tradition: 'occult', castingType: 'spontaneous', ability: 'cha', cantripsKnown: 2 },
    option: { label: 'Muse', choices: opt(['Enigma', 'Maestro', 'Polymath', 'Warrior', 'Zoophonia']) },
  },
  {
    name: 'Champion Dedication', foundryId: '0YjetnLVIUz9zQt5', source: PC2, level: 2, group: 'class', className: 'Champion',
    summary: 'Light and medium armor (heavy if already trained in both); Religion and your deity\'s skill; champion\'s aura, sanctification and a cause.',
    skills: [{ kind: 'train', skill: 'religion' }, { kind: 'trainChoice', label: 'Deity\'s skill' }],
    armor: 'sentinel', classDC: ['str', 'dex'], grants: ['Champion\'s Aura'],
    option: { label: 'Cause', choices: opt(['Grandeur', 'Justice', 'Liberation', 'Obedience', 'Redemption', 'Desecration', 'Iniquity']) },
    manual: ['Bound by your deity\'s anathema and your cause\'s edicts and anathema.'],
  },
  {
    name: 'Cleric Dedication', foundryId: 'smCDaPlpRDA47xjK', source: PC1, level: 2, group: 'class', className: 'Cleric',
    summary: 'Prepare 2 divine cantrips a day (Wisdom); choose a deity; trained in Religion and your deity\'s skill.',
    skills: [{ kind: 'train', skill: 'religion' }, { kind: 'trainChoice', label: 'Deity\'s skill' }],
    spellcasting: { tradition: 'divine', castingType: 'prepared', ability: 'wis', cantripsKnown: 2 },
    manual: ['Bound by your deity\'s anathema.'],
  },
  {
    name: 'Commander Dedication', foundryId: 'e9iVLfL7KIfUG3NV', source: 'Pathfinder Battlecry!', level: 2, group: 'class', className: 'Commander',
    summary: 'A folio with 2 mobility or offensive tactics (prepare 1) and a 30-foot banner aura; trained in Warfare Lore and commander class DC.',
    lores: ['Warfare Lore'], classDC: ['int'], grants: ['Tactics'],
    manual: ['Your banner does not grant the commander\'s Will bonus against fear.'],
  },
  {
    name: 'Druid Dedication', foundryId: 'vhw3n86TEs6laopA', source: PC1, level: 2, group: 'class', className: 'Druid',
    summary: 'Prepare 2 primal cantrips a day (Wisdom); learn Wildsong; join an order; trained in Nature and the order\'s skill.',
    skills: [{ kind: 'train', skill: 'nature' }, { kind: 'trainOption' }],
    spellcasting: { tradition: 'primal', castingType: 'prepared', ability: 'wis', cantripsKnown: 2 },
    option: { label: 'Druidic order', choices: DRUID_ORDERS }, languages: ['Wildsong'],
    manual: ['Bound by the druid\'s and your order\'s anathema.'],
  },
  {
    name: 'Exemplar Dedication', foundryId: 'qvWmW5JWpVBDyGqe', source: 'Pathfinder War of Immortals', level: 2, group: 'class', className: 'Exemplar',
    summary: 'Trained in martial weapons and exemplar class DC; one ikon with Shift Immanence.',
    martialWeapons: true, classDC: ['str', 'dex'], grants: ['Divine Spark and Ikons', 'Shift Immanence'],
  },
  {
    name: 'Fighter Dedication', foundryId: 'mvNa9KfQooHYEXoA', source: PC1, level: 2, group: 'class', className: 'Fighter',
    summary: 'Trained in martial weapons, Acrobatics or Athletics, and fighter class DC.',
    martialWeapons: true, skills: [{ kind: 'trainOneOf', options: ['acrobatics', 'athletics'] }], classDC: ['str', 'dex'],
  },
  {
    name: 'Guardian Dedication', foundryId: 'zNInvTqZrDdNJAS7', source: 'Pathfinder Battlecry!', level: 2, group: 'class', className: 'Guardian',
    summary: 'Light and medium armor (heavy if already trained in both); trained in Athletics and guardian class DC; use Taunt.',
    skills: [{ kind: 'train', skill: 'athletics' }], armor: 'sentinel', classDC: ['str'], grants: ['Taunt'],
  },
  {
    name: 'Gunslinger Dedication', foundryId: 'USt0jwK8XI5loG4E', source: 'Pathfinder Guns & Gears', level: 2, group: 'class', className: 'Gunslinger',
    summary: 'Martial crossbows and firearms count as simple for you; trained in gunslinger class DC and your way\'s skill.',
    familiarity: { groups: ['crossbow', 'firearm'] }, classDC: ['dex'], skills: [{ kind: 'trainOption' }],
    option: { label: 'Way', choices: GUNSLINGER_WAYS },
  },
  {
    name: 'Inventor Dedication', foundryId: 'JIpjpZ8VneQomkZw', source: 'Pathfinder Guns & Gears', level: 2, group: 'class', className: 'Inventor',
    summary: 'Trained in Crafting and inventor class DC; gain the Inventor skill feat and an innovation.',
    skills: [{ kind: 'train', skill: 'crafting' }], classDC: ['int'], grants: ['Inventor'],
    option: { label: 'Innovation', choices: opt(['Armor Innovation', 'Weapon Innovation', 'Construct Innovation']) },
  },
  {
    name: 'Investigator Dedication', foundryId: 'CZXhJS55rG5H6PpB', source: PC2, level: 2, group: 'class', className: 'Investigator',
    summary: 'On the Case (Pursue a Lead and Clue In); trained in Society, another skill and investigator class DC.',
    skills: [{ kind: 'train', skill: 'society' }, { kind: 'trainAny' }], classDC: ['int'], grants: ['Pursue a Lead', 'Clue In'],
  },
  {
    name: 'Kineticist Dedication', foundryId: 'CbfszeYw3cf99kdv', source: 'Pathfinder Rage of Elements', level: 2, group: 'class', className: 'Kineticist',
    summary: 'Kinetic aura, Channel Elements and Elemental Blast for one element; trained in Nature, impulse attacks and kineticist class DC.',
    skills: [{ kind: 'train', skill: 'nature' }], classDC: ['con'], grants: ['Kinetic Aura', 'Channel Elements', 'Elemental Blast'],
    option: { label: 'Element', choices: opt(['Air', 'Earth', 'Fire', 'Metal', 'Water', 'Wood']) },
    manual: ['Elemental Blast does not gain extra dice by level without Improved Elemental Blast.'],
  },
  {
    name: 'Magus Dedication', foundryId: 'TxKWgxor49xntDlU', source: 'Pathfinder Secrets of Magic', level: 2, group: 'class', className: 'Magus',
    summary: 'Spellbook with 4 arcane cantrips, prepare 2 a day (Intelligence); trained in Arcana.',
    skills: [{ kind: 'train', skill: 'arcana' }],
    spellcasting: { tradition: 'arcane', castingType: 'prepared', ability: 'int', cantripsKnown: 4, cantripsPrepared: 2 },
  },
  {
    name: 'Monk Dedication', foundryId: 'renUpSO6MJXPSXow', source: PC2, level: 2, group: 'class', className: 'Monk',
    summary: 'Trained in unarmed attacks with Powerful Fist (d6 fists, no lethal penalty); Acrobatics or Athletics; monk class DC.',
    unarmedTrained: true, fistD6: true, lethalUnarmed: true, grants: ['Powerful Fist'],
    skills: [{ kind: 'trainOneOf', options: ['acrobatics', 'athletics'] }], classDC: ['str', 'dex'],
  },
  {
    name: 'Necromancer Dedication', foundryId: 'Tt6WVxyR4YjmvZLO', source: 'Pathfinder Impossible Magic', level: 2, group: 'class', className: 'Necromancer',
    summary: 'A dirge with 4 occult cantrips, prepare 2 a day (Intelligence); trained in Occultism; create and command one thrall.',
    skills: [{ kind: 'train', skill: 'occultism' }],
    spellcasting: { tradition: 'occult', castingType: 'prepared', ability: 'int', cantripsKnown: 4, cantripsPrepared: 2 },
    manual: ['Once per turn, 1 action: create a thrall within 30 feet.'],
  },
  {
    name: 'Oracle Dedication', foundryId: 'OUNj8nXTHwGcEdlh', source: PC2, level: 2, group: 'class', className: 'Oracle',
    summary: 'Divine repertoire with 2 cantrips (Charisma); choose a mystery and gain its curse; trained in Religion and the mystery\'s skill.',
    skills: [{ kind: 'train', skill: 'religion' }, { kind: 'trainOption' }], grants: ['Oracular Curse'],
    spellcasting: { tradition: 'divine', castingType: 'spontaneous', ability: 'cha', cantripsKnown: 2 },
    option: { label: 'Mystery', choices: ORACLE_MYSTERIES },
  },
  {
    name: 'Psychic Dedication', foundryId: 'OW3W2vMARiojda7e', source: 'Pathfinder Dark Archive (Remastered)', level: 2, group: 'class', className: 'Psychic',
    summary: 'One psi cantrip from a conscious mind (Intelligence or Charisma); trained in Occultism.',
    skills: [{ kind: 'train', skill: 'occultism' }],
    spellcasting: { tradition: 'occult', castingType: 'spontaneous', ability: ['int', 'cha'], cantripsKnown: 1 },
    option: { label: 'Conscious mind', choices: opt(['The Distant Grasp', 'The Infinite Eye', 'The Oscillating Wave', 'The Silent Whisper', 'The Tangible Dream', 'The Unbound Step']) },
  },
  {
    name: 'Ranger Dedication', foundryId: 'R00qiDE5pBctgtyU', source: PC1, level: 2, group: 'class', className: 'Ranger',
    summary: 'Use Hunt Prey; trained in Survival and ranger class DC.',
    skills: [{ kind: 'train', skill: 'survival' }], classDC: ['str', 'dex'], grants: ['Hunt Prey'],
  },
  {
    name: 'Rogue Dedication', foundryId: 'bCWieNDC1CD35tin', source: PC1, level: 2, group: 'class', className: 'Rogue',
    summary: 'Surprise Attack and a skill feat; trained in light armor, Stealth or Thievery, one more skill, and rogue class DC.',
    armor: 'light', skills: [{ kind: 'trainOneOf', options: ['stealth', 'thievery'] }, { kind: 'trainAny' }],
    classDC: ['dex'], grants: ['Surprise Attack'], bonusSkillFeat: true,
  },
  {
    name: 'Runesmith Dedication', foundryId: 'q80NDr8pDhyCyyAl', source: 'Pathfinder Impossible Magic', level: 2, group: 'class', className: 'Runesmith',
    summary: 'Runic repertoire with two 1st-level runes; etch and sustain 1 rune (2 at 9th, 3 at 17th); trained in Crafting and runesmith class DC.',
    skills: [{ kind: 'train', skill: 'crafting' }], classDC: ['int'], grants: ['Solitary Invocation'],
  },
  {
    name: 'Sorcerer Dedication', foundryId: '5UQagWB13Z8xR5Z6', source: PC2, level: 2, group: 'class', className: 'Sorcerer',
    summary: 'Choose a bloodline: trained in its two skills and gain a repertoire with 2 cantrips of its tradition (Charisma).',
    skills: [{ kind: 'trainOption' }],
    spellcasting: { tradition: 'option', castingType: 'spontaneous', ability: 'cha', cantripsKnown: 2 },
    option: { label: 'Bloodline', choices: SORCERER_BLOODLINES },
  },
  {
    name: 'Summoner Dedication', foundryId: 'SwzPqEsLzZpNufvm', source: 'Pathfinder Impossible Magic', level: 2, group: 'class', className: 'Summoner',
    summary: 'Gain an eidolon (reduced attributes) and Manifest Eidolon, without tandem actions; trained in the eidolon\'s skills.',
    skills: [{ kind: 'trainChoice', label: 'Eidolon skill' }, { kind: 'trainChoice', label: 'Eidolon skill' }], grants: ['Manifest Eidolon'],
    manual: ['Eidolon starts at +3/+2 in Strength/Dexterity (+4 at 5th); build it in the companion panel.'],
  },
  {
    name: 'Swashbuckler Dedication', foundryId: 'eAlrvPVb8qt8Lruw', source: PC2, level: 2, group: 'class', className: 'Swashbuckler',
    summary: 'Panache and Stylish Combatant with your style\'s bravado actions; trained in Acrobatics or the style\'s skill and swashbuckler class DC.',
    skills: [{ kind: 'trainOption', orSkill: 'acrobatics' }], classDC: ['dex'], grants: ['Panache', 'Stylish Combatant'],
    option: { label: 'Style', choices: SWASHBUCKLER_STYLES },
  },
  {
    name: 'Thaumaturge Dedication', foundryId: 'gQAQRHxpFKEkNQFs', source: 'Pathfinder Dark Archive (Remastered)', level: 2, group: 'class', className: 'Thaumaturge',
    summary: 'An implement and esoterica for Glimpse Vulnerability; trained in Arcana, Nature, Occultism or Religion and thaumaturge class DC.',
    skills: [{ kind: 'trainOneOf', options: ['arcana', 'nature', 'occultism', 'religion'] }], classDC: ['cha'], grants: ['Glimpse Vulnerability'],
    option: { label: 'Implement', choices: opt(['Amulet', 'Bell', 'Chalice', 'Lantern', 'Mirror', 'Regalia', 'Tome', 'Wand', 'Weapon']) },
  },
  {
    name: 'Witch Dedication', foundryId: 'y0vdu6DGhKKElmE6', source: PC1, level: 2, group: 'class', className: 'Witch',
    summary: 'Choose a patron: a familiar holding 2 cantrips of its tradition, prepare 1 a day (Intelligence); trained in the patron\'s skill.',
    skills: [{ kind: 'trainOption' }], companion: 'familiar',
    spellcasting: { tradition: 'option', castingType: 'prepared', ability: 'int', cantripsKnown: 2, cantripsPrepared: 1 },
    option: { label: 'Patron', choices: WITCH_PATRONS },
  },
  {
    name: 'Wizard Dedication', foundryId: 'oQ6EZRFXbHWCx08C', source: PC1, level: 2, group: 'class', className: 'Wizard',
    summary: 'Spellbook with 4 arcane cantrips, prepare 2 a day (Intelligence); trained in Arcana; choose a school.',
    skills: [{ kind: 'train', skill: 'arcana' }],
    spellcasting: { tradition: 'arcane', castingType: 'prepared', ability: 'int', cantripsKnown: 4, cantripsPrepared: 2 },
    option: { label: 'Arcane school', choices: opt(['School of Ars Grammatica', 'School of Battle Magic', 'School of Civic Wizardry', 'School of Mentalism', 'School of Protean Form', 'School of the Boundary', 'School of Unified Magical Theory']) },
  },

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

const BY_NAME = new Map(DEDICATIONS.map((d) => [d.name.toLowerCase(), d]));

export function findDedication(name: string): DedicationDefinition | undefined {
  return BY_NAME.get(name.trim().toLowerCase().replace(/[’‘]/g, "'"));
}

/** Short rules summaries for granted abilities that aren't feats in the compendium. */
export const GRANTED_ABILITY_NOTES: Record<string, { actions: 1 | 2 | 3 | 'reaction' | 'free' | 'passive'; summary: string }> = {
  'Tell Me More': { actions: 2, summary: "Manual. Outside combat, roll twice and keep the better influence result against a creature sharing your language." },
  'Tenacious Stance': { actions: 1, summary: "Manual. Armor required. Gain half level temporary HP and +2 circumstance to Shove and Trip DCs. Apply full armor penalties. Lose remaining stance HP on exit and wait 1 minute to gain them again." },
  'Overwhelming Combination': { actions: 1, summary: "Manual. Strike once with a one-handed, agile or finesse melee weapon and once with your fist against the same foe. Apply MAP normally and combine hits for resistance and weakness." },
  'Bond with Spirit': { actions: 'passive', summary: "Manual. Spend 10 minutes bonding with nearby friendly willing creature or current terrain. Ends beyond 1 mile, on replacement or at daily preparations." },
  'Enter Spirit Trance': { actions: 1, summary: "Manual. For 1 minute gain level plus Con temporary HP, +1 status to Fortitude and Will, and +1 spirit damage on melee Strikes. Dismissal or unconsciousness ends it." },
  'Repel Ambient Magic': { actions: 1, summary: "Manual. Until next turn gain +1 circumstance to AC and saves against the next targeted magical attack, cantrip or spell. Increase to +2 at level 12." },
  'Spit Ambient Magic': { actions: 1, summary: "Manual. Once per round, 30 feet. Basic Reflex against higher class or spell DC, 1d6 piercing plus 1d6 at 6th and every four levels thereafter." },
  'Administer Ambient Magic': { actions: 1, summary: "Manual. Once per hour heal 2d4 per four levels and immediately check persistent bleed recovery at DC 10." },
  'Rage': { actions: 1, summary: 'Rage for 1 minute: temp HP equal to your level + Con, +2 melee damage; concentrate actions are restricted.' },
  'Powerful Fist': { actions: 'passive', summary: 'Fists deal 1d6 and you take no penalty for lethal attacks with them.' },
  'Hunt Prey': { actions: 1, summary: 'Designate a creature you can see or hear as your prey.' },
  'Pursue a Lead': { actions: 'passive', summary: 'Once per 10 minutes, spend 1 minute examining a detail to open an investigation; you gain an investigation bonus to checks that pursue it.' },
  'Clue In': { actions: 'reaction', summary: 'Once per 10 minutes, when another creature attempts a check that helps your investigation, it adds your investigation bonus.' },
  'Panache': { actions: 'passive', summary: 'Gain panache from bravado actions: +5 ft status bonus to Speed and +1 circumstance bonus to your style\'s skill checks.' },
  'Stylish Combatant': { actions: 'passive', summary: 'Your bravado actions earn panache in encounters.' },
  'Taunt': { actions: 1, summary: 'Choose an enemy within 30 feet as your taunted enemy, drawing its attacks toward you (see rules text for the penalties).' },
  'Glimpse Vulnerability': { actions: 1, summary: 'Once per round, holding your implement: a creature you see gains weakness 2 to your unarmed and weapon Strikes until you use it again.' },
  'Kinetic Aura': { actions: 'passive', summary: 'A kinetic aura you activate with Channel Elements.' },
  'Channel Elements': { actions: 1, summary: 'Activate your 10-foot kinetic aura (the dedication version includes no free Elemental Blast or stance impulse).' },
  'Elemental Blast': { actions: 1, summary: 'Kinetic impulse attack with your element (1 or 2 actions).' },
  'Quick Alchemy': { actions: 1, summary: 'Spend a versatile vial to create an alchemical consumable you know.' },
  'Mark for Death': { actions: 3, summary: 'Designate an observed creature as your mark: +2 circumstance to Perception and Deception against it; it takes –2 Perception against you.' },
  'Upstage': { actions: 'reaction', summary: 'When an enemy attempts a skill check and doesn\'t critically succeed, roll the same skill; on a success you gain a +1 status bonus to attacks, Perception, saves and skill checks.' },
  'Influence Rumor': { actions: 'passive', summary: 'Downtime activity to spread a rumor that shifts a community\'s attitude.' },
  'Eldritch Shot': { actions: 3, summary: 'Cast a 1- or 2-action spell-attack spell and deliver it with a bow or crossbow Strike, using one attack roll for both.' },
  'Boarding Assault': { actions: 2, summary: 'Stride twice (or swing on a rope up to twice your Speed), then Strike; +1 weapon damage die if you boarded or left a vehicle.' },
  'Tactics': { actions: 'passive', summary: 'Prepare one tactic from your folio for use with your banner\'s aura.' },
  'Divine Spark and Ikons': { actions: 'passive', summary: 'One ikon whose immanence you can empower and Spark Transcendence.' },
  'Shift Immanence': { actions: 1, summary: 'Move your divine spark back into your ikon.' },
  'Oracular Curse': { actions: 'passive', summary: 'Your mystery\'s oracular curse (cursebound).' },
  'Manifest Eidolon': { actions: 3, summary: 'Manifest your eidolon in an open space adjacent to you.' },
  'Solitary Invocation': { actions: 1, summary: 'Invoke one of your etched runes.' },
  'Champion\'s Aura': { actions: 'passive', summary: '15-foot aura of your sanctification, used by devotion abilities.' },
};
