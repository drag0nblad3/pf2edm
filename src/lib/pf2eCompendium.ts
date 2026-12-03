import {
  ConditionName,
  ImportedFeat,
  SpellEntry,
  VisionType,
  WeaponGroup,
} from '../types/pf2e';
import {
  featFromCompendium,
  lookupCompendiumFeat,
  lookupCompendiumSpell,
  spellFromCompendium,
} from './pf2eRulesCompendium';

const RESOLVED_CACHE_KEY = 'wayfinder_resolved_rules_cache_v1';

interface CachedRules {
  spells: Record<string, Partial<SpellEntry>>;
  feats: Record<string, Partial<ImportedFeat>>;
}

export function loadResolvedRulesCache(): CachedRules {
  try {
    const raw = localStorage.getItem(RESOLVED_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CachedRules;
      return {
        spells: parsed.spells ?? {},
        feats: parsed.feats ?? {},
      };
    }
  } catch {
    // ignore
  }
  return { spells: {}, feats: {} };
}

export function saveResolvedSpellRule(name: string, patch: Partial<SpellEntry>) {
  const cache = loadResolvedRulesCache();
  cache.spells[name.trim().toLowerCase()] = patch;
  try {
    localStorage.setItem(RESOLVED_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

export function saveResolvedFeatRule(name: string, patch: Partial<ImportedFeat>) {
  const cache = loadResolvedRulesCache();
  cache.feats[name.trim().toLowerCase()] = patch;
  try {
    localStorage.setItem(RESOLVED_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

export function inferAncestryVision(ancestry: string, heritage: string, feats: string[]): VisionType {
  const all = `${ancestry} ${heritage} ${feats.join(' ')}`.toLowerCase();
  if (
    all.includes('darkvision') ||
    all.includes('dwarf') ||
    all.includes('orc') ||
    all.includes('goblin') ||
    all.includes('kobold') ||
    all.includes('fetchling') ||
    all.includes('hobgoblin') ||
    all.includes('skeleton') ||
    all.includes('cavern elf') ||
    all.includes('duskwalker') ||
    all.includes('nephilim')
  ) {
    return 'darkvision';
  }
  if (
    all.includes('low-light') ||
    all.includes('elf') ||
    all.includes('gnome') ||
    all.includes('catfolk') ||
    all.includes('kitsune') ||
    all.includes('tengu') ||
    all.includes('leshy') ||
    all.includes('changeling') ||
    all.includes('aiuvarin') ||
    all.includes('dromaar')
  ) {
    return 'low-light';
  }
  return 'normal';
}

export function inferWeaponGroup(name: string): WeaponGroup {
  const n = name.toLowerCase();
  if (n.includes('bow') && !n.includes('crossbow')) return 'bow';
  if (n.includes('crossbow')) return 'crossbow';
  if (n.includes('pistol') || n.includes('musket') || n.includes('arquebus') || n.includes('blunderbuss') || n.includes('jezail')) return 'firearm';
  if (n.includes('sling')) return 'sling';
  if (n.includes('dart') || n.includes('shuriken')) return 'dart';
  if (n.includes('shield') && (n.includes('bash') || n.includes('boss') || n.includes('spikes'))) return 'shield';
  if (n.includes('dagger') || n.includes('kukri') || n.includes('starknife') || n.includes('knife') || n.includes('kris')) return 'knife';
  if (n.includes('sword') || n.includes('rapier') || n.includes('scimitar') || n.includes('katana') || n.includes('falchion') || n.includes('wakizashi') || n.includes('aldori')) return 'sword';
  if (n.includes('axe') || n.includes('hatchet')) return 'axe';
  if (n.includes('hammer') || n.includes('maul')) return 'hammer';
  if (n.includes('flail') || n.includes('whip') || n.includes('morningstar')) return 'flail';
  if (n.includes('glaive') || n.includes('guisarme') || n.includes('halberd') || n.includes('fauchard') || n.includes('ranseur')) return 'polearm';
  if (n.includes('spear') || n.includes('trident') || n.includes('lance') || n.includes('javelin')) return 'spear';
  if (n.includes('pick')) return 'pick';
  if (n.includes('staff') || n.includes('mace') || n.includes('club')) return 'club';
  if (n.includes('fist') || n.includes('claw') || n.includes('jaws') || n.includes('unarmed') || n.includes('knuckle')) return 'brawling';
  return 'other';
}

/**
 * Weapon critical specialization effects (Player Core / Foundry PF2e remaster text).
 * Only creatures with a critical specialization feature get these (see Combatant.hasCritSpecialization).
 * Saves are against the attacker's class DC; "until the start of your next turn" effects expire on the attacker's clock.
 */
export interface CritSpecEffect {
  label: string;
  condition?: ConditionName;
  conditionValue?: number;
  /** Save the target can attempt against the attacker's class DC to avoid the condition. */
  saveType?: 'fortitude' | 'reflex';
  /** How long the condition lasts on the attacker's clock. */
  until?: 'startOfYourNextTurn' | 'endOfYourNextTurn';
  extraDamagePerDie?: number;
  bleedDice?: string;
  /** Forced movement away from the attacker, in feet. */
  pushFt?: number;
  /** Axe: damage equal to the weapon dice rolled, to another creature adjacent to the target. */
  splashToAdjacent?: boolean;
  /** Bow: only if the target is adjacent to a surface. */
  needsAdjacentSurface?: boolean;
}

export function getCritSpecDescription(group: WeaponGroup): CritSpecEffect {
  switch (group) {
    case 'sword':
      return { label: 'Sword: target is Off-Guard until the start of your next turn.', condition: 'Off-Guard', until: 'startOfYourNextTurn' };
    case 'hammer':
      return { label: 'Hammer: target falls Prone unless it succeeds at a Fortitude save.', condition: 'Prone', saveType: 'fortitude' };
    case 'flail':
      return { label: 'Flail: target falls Prone unless it succeeds at a Reflex save.', condition: 'Prone', saveType: 'reflex' };
    case 'knife':
      return { label: 'Knife: target takes 1d6 persistent bleed.', bleedDice: '1d6' };
    case 'dart':
      return { label: 'Dart: target takes 1d6 persistent bleed.', bleedDice: '1d6' };
    case 'spear':
      return { label: 'Spear: target is Clumsy 1 until the start of your next turn.', condition: 'Clumsy', conditionValue: 1, until: 'startOfYourNextTurn' };
    case 'pick':
      return { label: 'Pick: +2 damage per weapon damage die.', extraDamagePerDie: 2 };
    case 'bow':
    case 'crossbow':
      return { label: 'Bow: if next to a surface, the target is pinned (Immobilized until it pulls the missile free).', condition: 'Immobilized', needsAdjacentSurface: true };
    case 'brawling':
      return { label: 'Brawling: target is Slowed 1 until the end of your next turn unless it succeeds at a Fortitude save.', condition: 'Slowed', conditionValue: 1, saveType: 'fortitude', until: 'endOfYourNextTurn' };
    case 'club':
      return { label: 'Club: target is knocked up to 10 ft away.', pushFt: 10 };
    case 'polearm':
      return { label: 'Polearm: target is moved 5 ft.', pushFt: 5 };
    case 'shield':
      return { label: 'Shield: target is knocked back 5 ft.', pushFt: 5 };
    case 'axe':
      return { label: 'Axe: an adjacent creature takes damage equal to the weapon dice rolled.', splashToAdjacent: true };
    case 'firearm':
    case 'sling':
      return { label: `${group === 'sling' ? 'Sling' : 'Firearm'}: target is Stunned 1 unless it succeeds at a Fortitude save.`, condition: 'Stunned', conditionValue: 1, saveType: 'fortitude' };
    default:
      return { label: '' };
  }
}

/**
 * Classifies ALL official PF2e Remastered & splatbook feats into executable combat metadata
 * while guaranteeing every single imported feat is preserved.
 */
export function classifyImportedFeat(
  name: string,
  category: ImportedFeat['category'],
  level: number,
  extra?: string
): ImportedFeat {
  const norm = name.trim().toLowerCase().replace(/[’‘]/g,"'");
  const id = `feat-${norm.replace(/[^a-z0-9]/g, '_')}-${level}`;
  const cache = loadResolvedRulesCache();
  const cached = cache.feats[norm];

  if (cached?.ruleStatus==='custom') {
    return {
      id,
      name,
      category,
      level,
      extra,
      actions: cached.actions ?? 'passive',
      summary: cached.summary ?? `${category} Feat (Level ${level})`,
      combatActionKey: cached.combatActionKey,
      customRule: cached.customRule,
      ruleStatus: cached.ruleStatus ?? 'resolved',
    };
  }

  const knownMap: Record<
    string,
    {
      actions: ImportedFeat['actions'];
      summary: string;
      combatActionKey?: ImportedFeat['combatActionKey'];
    }
  > = {
    'reactive strike': { actions: 'reaction', summary: 'Strike an adjacent foe who uses a manipulate/move action or ranged attack.', combatActionKey: 'reactive_strike' },
    'attack of opportunity': { actions: 'reaction', summary: 'Strike an adjacent foe who uses a manipulate/move action or ranged attack.', combatActionKey: 'reactive_strike' },
    'shield block': { actions: 'reaction', summary: 'Reduce physical hit damage by your raised shield’s Hardness.', combatActionKey: 'shield_block' },
    'elegant buckler': {actions:'passive',summary:'Raise a buckler for +2 circumstance AC; a critical miss by a Strike grants temporary Panache.'},
    'flashy dodge': {actions:'reaction',summary:'When targeted by a visible attack while not Encumbered, gain +2 circumstance AC; a missed Strike grants temporary Panache.'},
    'nimble dodge': { actions: 'reaction', summary: 'Gain +2 circumstance bonus to AC against a triggering attack.', combatActionKey: 'nimble_dodge' },
    'retributive strike': { actions: 'reaction', summary: 'Champion’s Reaction: Reduce damage to an ally within 15 ft and Strike the attacker.', combatActionKey: 'champions_reaction' },
    'glimpse of redemption': { actions: 'reaction', summary: 'Champion’s Reaction: Reduce damage to an ally within 15 ft and Enfeeble 2 the foe.', combatActionKey: 'champions_reaction' },
    'sudden charge': { actions: 2, summary: 'Stride twice (up to double Speed) and make a melee Strike.', combatActionKey: 'sudden_charge' },
    'twin feint': {actions:2,summary:'Strike once with each of two melee weapons against the same foe; it is off-guard against the second Strike.',combatActionKey:'twin_feint'},
    'brutal beating': {actions:'passive',summary:'Damaging critical Strikes frighten the target 1.'},
    'unbalancing blow': {actions:'passive',summary:'Damaging critical Strikes make the target off-guard to you until the end of your next turn.'},
    'strong arm': {actions:'passive',summary:'+10 feet to thrown weapon range increments.'},
    'overextending feint': {actions:'passive',summary:'Optional successful Feint outcome: –2 circumstance to next attack against you, or all attacks against you on critical success.'},
    'defensive advance': {actions:2,summary:'Raise your Shield, Stride and optionally Strike; Flourish.',combatActionKey:'defensive_advance'},
    'shielded stride': {actions:'passive',summary:'Stride up to half Speed with raised shield without movement-triggered reactions.'},
    'aura of courage': {actions:'passive',summary:'Reduce your Frightened when gained; at turn end, reduce Frightened of allies in aura.'},
    'aura of despair': {actions:'passive',summary:'Enemies in aura take –1 circumstance to fear saves and cannot reduce Frightened below 1 by ending turns.'},
    'weight of guilt': {actions:'passive',summary:'Choose Stupefied 2 instead of Enfeebled 2 for Glimpse of Redemption.'},
    'nimble reprisal': {actions:'passive',summary:'Retributive Strike can use a ranged weapon; an optional Step to reach is separately adjudicated.'},
    'ranged reprisal': {actions:'passive',summary:'Legacy Retributive Strike ranged option.'},
    'brutish shove': {actions:1,summary:'Press: two-handed melee Strike; off-guard on failure or eligible hit, optional automatic Shove on eligible hit.',combatActionKey:'brutish_shove'},
    'double shot': {actions:2,summary:'Two reload-0 ranged Strikes against different targets at the original MAP, each at –2.',combatActionKey:'double_shot'},
    'dread striker': {actions:'passive',summary:'Frightened creatures are off-guard against your attacks.'},
    'stunning blows': {actions:'passive',summary:'Damaging same-target Flurry: Fortitude save against class DC or Stunned 1 (3 on critical failure), incapacitation.'},
    'monastic weaponry': {actions:'passive',summary:'Melee monk weapons can substitute for unarmed attacks in eligible monk abilities.'},
    'crushing grab': {actions:'passive',summary:'Successful Grapple can deal Strength modifier bludgeoning damage.'},
    'far shot': {actions:'passive',summary:'Double weapon range increments.'},
    'furious finish': {actions:1,summary:'Strike during Rage for bonus damage based on remaining rounds, then end Rage and become Fatigued.',combatActionKey:'furious_finish'},
    'raging thrower': {actions:'passive',summary:'Rage bonus damage applies to thrown attacks.'},
    'acute vision': {actions:'passive',summary:'Gain darkvision during Rage.'},
    'furious focus': {actions:'passive',summary:'Two-handed Vicious Swing counts as one attack for MAP.'},
    'disarming flair': {actions:'passive',summary:'Disarm gains bravado.'},
    'twist the knife': {actions:1,summary:'After a melee Strike that dealt sneak attack damage, apply persistent bleed equal to sneak attack dice.',combatActionKey:'twist_the_knife'},
    'second wind': {actions:'passive',summary:'Choose Rage temporary HP during cooldown, becoming Fatigued when Rage ends.'},
    'reactive shield': {actions:'reaction',summary:'After a melee Strike hits, Raise a Shield and recalculate the triggering attack against the new AC.',combatActionKey:'reactive_shield'},
    'lunge': {actions:1,summary:'Make a melee weapon Strike with 5 feet of additional reach.',combatActionKey:'lunge'},
    "hunter's aim": {actions:2,summary:'Ranged Strike against hunted prey, +2 circumstance attack; ignores concealment and lesser cover.',combatActionKey:'hunters_aim'},
    'assisting shot': {actions:1,summary:'Press: ranged Strike; on hit, the next other attacker gains +1 circumstance (+2 on critical hit).',combatActionKey:'assisting_shot'},
    'extravagant parry': {actions:1,summary:'Parry with one-handed weapons: +1 circumstance AC (+2 with a free hand or parry weapon); missed Strikes grant temporary Panache.',combatActionKey:'extravagant_parry'},
    'finishing follow-through': {actions:'passive',summary:'Regain Panache when a finisher reduces a target to 0 HP.'},
    'twin parry': {actions:1,summary:'Wield two melee weapons for +1 circumstance AC (+2 with parry trait) until next turn.',combatActionKey:'twin_parry'},
    'point blank stance': {actions:1,summary:'Ranged stance: removes volley penalty or grants +2 circumstance damage in first range increment.',combatActionKey:'combat_stance'},
    'wolf stance': {actions:1,summary:'Wolf jaw attacks; gain trip against flanked targets.',combatActionKey:'combat_stance'},
    'gorilla stance': {actions:1,summary:'Gorilla slam only; improved Climb checks.',combatActionKey:'combat_stance'},
    'stumbling stance': {actions:1,summary:'Stumbling swing only; Feint bonus and opening after a melee hit.',combatActionKey:'combat_stance'},
    'reflective ripple stance': {actions:1,summary:'Flowing wave attacks; improved Trip, Disarm and defenses.',combatActionKey:'combat_stance'},
    'widen spell': {actions:1,summary:'Spellshape: increase instantaneous burst, cone or line area.',combatActionKey:'widen_spell'},
    'nonlethal spell': {actions:1,summary:'Spellshape: make the next damaging spell nonlethal; resolve nonlethal knockout manually.',combatActionKey:'nonlethal_spell'},
    'dangerous sorcery': {actions:'passive',summary:'Legacy: slotted damaging spells without duration gain a status bonus equal to rank.'},
    'athletic strategist': {actions:'passive',summary:'Substitute a devised attack roll on the first eligible Athletics attack, with Intelligence when allowed.'},
    'unbalancing finisher': {actions:1,summary:'Finisher Strike; damage makes the target off-guard until the end of your next turn.',combatActionKey:'unbalancing_finisher'},
    'shared stratagem': {actions:'passive',summary:'On a successful devised Strike, designate an ally whose next attack against the target treats it as off-guard.'},
    'takedown expert': {actions:'passive',summary:'One-handed club weapons qualify for attack stratagem and strategic strike.'},
    'flying blade': {actions:'passive',summary:'Precise strike and eligible finishers work with agile/finesse thrown weapons in first range increment.'},
    'crane stance': {actions:1,summary:'Unarmored stance: crane wing attacks only; +1 circumstance AC. Jump benefits require manual adjudication.',combatActionKey:'combat_stance'},
    'tiger stance': {actions:1,summary:'Unarmored stance: tiger claw attacks, persistent bleed on critical damage, longer Steps.',combatActionKey:'combat_stance'},
    'dragon stance': {actions:1,summary:'Unarmored stance: dragon tail attacks. First difficult-terrain square benefit.',combatActionKey:'combat_stance'},
    'mountain stance': {actions:1,summary:'Unarmored grounded stance: falling stone attacks only; +4 item AC, Dex cap 0, reduced speed.',combatActionKey:'combat_stance'},
    'moment of clarity': {actions:1,summary:'Allow concentrate actions during Rage until the end of your turn.',combatActionKey:'moment_of_clarity'},
    'raging intimidation': {actions:'passive',summary:'Demoralize and Scare to Death gain rage trait; skill-feat grants require builder choices.'},
    'combat grab': {actions:1,summary:'Press: Strike with a free hand; on hit grab the target until the end of your next turn or Escape.',combatActionKey:'combat_grab'},
    'snagging strike': {actions:1,summary:'Strike with a free hand; on hit, off-guard until your next turn or the target leaves hand reach.',combatActionKey:'snagging_strike'},
    'dueling parry': {actions:1,summary:'+2 circumstance AC until your next turn while wielding one one-handed melee weapon with other hand free.',combatActionKey:'dueling_parry'},
    'distracting feint': {actions:'passive',summary:'Your successful Feint also imposes a –2 circumstance penalty to Perception checks and Reflex saves.'},
    'exacting strike': { actions: 1, summary: 'Press: make a Strike; an ordinary failure does not increase MAP.', combatActionKey: 'exacting_strike' },
    'vicious swing': { actions: 2, summary: 'Make a melee Strike adding +1 weapon damage die (+2 at level 10). Counts as 2 attacks for MAP.', combatActionKey: 'vicious_swing' },
    'power attack': { actions: 2, summary: 'Make a melee Strike adding +1 weapon damage die. Counts as 2 attacks for MAP.', combatActionKey: 'vicious_swing' },
    'double slice': { actions: 2, summary: 'Make two melee Strikes at your current MAP (combine damage vs resistances).', combatActionKey: 'double_slice' },
    'slam down': { actions: 2, summary: 'Make a melee Strike; after damage, attempt a legal Trip using the activity’s initial MAP.', combatActionKey: 'slam_down' },
    'knockdown': { actions: 2, summary: 'Make a melee Strike; if it hits, automatically attempt an Athletics Trip.', combatActionKey: 'slam_down' },
    'intimidating strike': { actions: 2, summary: 'Make a melee Strike; after damage, inflict Frightened 1 (2 on crit), unless immune.', combatActionKey: 'intimidating_strike' },
    'rage': { actions: 1, summary: 'Gain temp HP and bonus melee damage with no AC penalty. Quick-Tempered can activate Rage on initiative.', combatActionKey: 'rage' },
    'hunt prey': { actions: 1, summary: 'Designate a visible foe as your Hunted Prey to activate your Ranger Edge.', combatActionKey: 'hunt_prey' },
    'hunted shot': { actions: 1, summary: 'Make two Strikes against your Hunted Prey with a reload 0 ranged weapon.', combatActionKey: 'hunted_shot' },
    'twin takedown': { actions: 1, summary: 'Make two melee Strikes against your Hunted Prey.', combatActionKey: 'hunted_shot' },
    'flurry of blows': { actions: 1, summary: 'Make two unarmed Strikes for 1 action (MAP applies normally).', combatActionKey: 'flurry_of_blows' },
    'confident finisher': { actions: 1, summary: 'Spend Panache for +2d6 precision damage (deals half precision damage even on Failure!).', combatActionKey: 'confident_finisher' },
    'spellstrike': { actions: 2, summary: 'Channel a spell attack directly through a melee weapon Strike.', combatActionKey: 'spellstrike' },
    'hail of splinters': {actions:2,summary:'Overflow: 30-foot cone, basic Reflex against piercing and persistent bleed.',combatActionKey:'kinetic_impulse'},
    'tidal hands': {actions:2,summary:'Overflow: one 30-foot cone or two separate 15-foot cones; basic Reflex, critical failure push.',combatActionKey:'kinetic_impulse'},
    'tremor': {actions:2,summary:'Overflow: 10-foot burst within 30 feet, basic Fortitude, critical failure prone and temporary difficult ground.',combatActionKey:'kinetic_impulse'},
    'shard strike': {actions:2,summary:'Choose slashing cone or piercing line, basic Reflex with distinct critical failure effects.',combatActionKey:'kinetic_impulse'},
    "ocean's balm": {actions:1,summary:'Touch a living ally for healing, fire resistance and assisted persistent fire recovery; ten-minute immunity.',combatActionKey:'kinetic_impulse'},
    'overdrive': {actions:1,summary:'Crafting check against level DC; grant temporary Strike damage with cooldown and backlash.',combatActionKey:'overdrive'},
    'explode': {actions:2,summary:'Unstable innovation explosion, basic Reflex in 5-foot emanation.',combatActionKey:'explode'},
    'searing restoration': {actions:1,summary:'Unstable healing to self or adjacent living creature and assisted bleed recovery.',combatActionKey:'searing_restoration'},
    'variable core': {actions:'passive',summary:'Choose acid, cold or electricity as your innovation explosion damage type.'},
    'megaton strike': {actions:2,summary:'Strike with innovation for additional damage dice; optional unstable enhancement.',combatActionKey:'megaton_strike'},
    'unleash psyche': {actions:'free',summary:'At start of turn after casting a spell last turn, unleash for 2 rounds then recover.',combatActionKey:'unleash_psyche'},
    'mental buffer': {actions:'passive',summary:'Mental resistance equal to half level, or level while psyche is unleashed.'},
    'psi strikes': {actions:'free',summary:'After casting or unleashing, choose a held weapon or unarmed attack for 1d6 force or mental damage until turn end or psyche subsides.',combatActionKey:'psi_strikes'},
    'psi burst': {actions:1,summary:'Unleashed psyche: once per round, 30-foot basic Reflex damage (mindshift option).',combatActionKey:'psi_burst'},
    'violent unleash': {actions:1,summary:'Immediately after Unleash Psyche, 20-foot emanation damage with basic Reflex.',combatActionKey:'violent_unleash'},
    'alacritous action': {actions:'passive',summary:'Eidolon Speed increases by 10 feet.'},
    'bloodletting claws': {actions:'passive',summary:'Eidolon melee piercing or slashing unarmed critical hits cause persistent bleed.'},
    'defend summoner': {actions:1,summary:'Eidolon grants +2 circumstance AC to summoner while in reach until next turn.',combatActionKey:'defend_summoner'},
    'cackle': {actions:'free',summary:'Spend a Focus Point to Sustain one spell; supported summoned minions can be selected.',combatActionKey:'cackle'},
    'weapon infusion': {actions:'free',summary:'Choose a melee trait or ranged weapon profile and optionally change blast damage to physical.',combatActionKey:'weapon_infusion'},
    'versatile blasts': {actions:'passive',summary:'Adds one alternate damage type to each known element.'},
    'esoteric warden': {actions:'passive',summary:'Successful Exploit Vulnerability grants a source-specific ward for the next attack and save.'},
    'diverse lore': {actions:'passive',summary:'Successful Exploit Vulnerability may also yield Recall Knowledge information.'},
    'far lobber': {actions:'passive',summary:'Alchemical bomb range increment increases to 30 feet.'},
    'quick bomber': {actions:'passive',summary:'Draw and Strike with a bomb in one action; Quick Alchemy option requires a known recipe.'},
    'elemental blast': { actions: 1, summary: 'Kineticist impulse attack (1◆ or 2◆ adding CON modifier to damage).', combatActionKey: 'elemental_blast' },
    'exploit vulnerability': { actions: 1, summary: 'Esoteric Lore vs target DC: trigger target’s highest weakness or personal antithesis.', combatActionKey: 'exploit_vulnerability' },
    'devise a stratagem': { actions: 1, summary: 'Pre-roll d20 for your next Strike against the chosen target this turn.', combatActionKey: 'devise_stratagem' },
    'battle medicine': { actions: 1, summary: 'Medicine DC 15/20 to heal an adjacent ally 2d8 / 2d8+10 HP once per day.', combatActionKey: 'battle_medicine' },
    'lay on hands': { actions: 1, summary: 'Focus spell healing 6 HP per rank and granting +2 status AC for 1 round.', combatActionKey: 'lay_on_hands' },
    'reach spell': { actions: 1, summary: 'Spellshape: Increase the range of your next spell this turn by 30 ft.', combatActionKey: 'reach_spell' },
    'toughness': { actions: 'passive', summary: '+1 HP per level and Recovery Check DC reduced to 9 + Dying.' },
    'cat fall': { actions: 'passive', summary: 'Treat falls as 10–50 ft shorter depending on Acrobatics proficiency.' },
    'gang up': { actions: 'passive', summary: 'Target is Off-Guard to your melee attacks whenever any ally threatens it.' },
    'mobility': { actions: 'passive', summary: 'Striding half your Speed or less does not trigger reactions.' },
    'bravery': { actions: 'passive', summary: '+1 status bonus vs fear; reduce Frightened value by 1.' },
    'healing hands': { actions: 'passive', summary: 'Your Heal spells roll d10s instead of d8s.' },
    'intimidating glare': { actions: 'passive', summary: 'Demoralize does not require sharing a language.' },
    'quick draw': { actions: 1, summary: 'Interact to draw a weapon and immediately Strike with it.', combatActionKey:'quick_draw' },
    'surprise attack': { actions: 'passive', summary: 'Foes who haven’t acted yet on Round 1 are Off-Guard to you.' },
    'tumble behind': { actions: 'passive', summary: 'A successful Tumble Through makes that foe Off-Guard to your next attack.' },
    'animal companion': { actions: 1, summary: 'Command your Animal Companion (1◆) to grant it 2 actions, Support Benefits, or Mounted movement.' },
    'mature animal companion': { actions: 'passive', summary: 'Companion upgrades to Mature stats and gains 1 free Stride or Strike on your turn if not Commanded.' },
    'beastmaster dedication': { actions: 1, summary: 'Gain a loyal Animal Companion you can Command (1◆) for 2 actions.' },
    'cavalier dedication': { actions: 1, summary: 'Gain a Mount Animal Companion with Mounted Combat synergy.' },
    'act together': { actions: 'free', summary: 'Summoner Tandem (1/rd): Spend 1–3 actions on yourself or your Eidolon and grant +1 bonus action to the other.' },
    'familiar': { actions: 1, summary: 'Command your Tiny Familiar Minion (1◆) for 2 actions.' },
  };

  const compendiumHit = lookupCompendiumFeat(name);
  const match = knownMap[norm];
  if (match) {
    return {
      id,
      name,
      category,
      level,
      extra,
      actions: match.actions,
      summary: match.summary,
      rulesText: compendiumHit?.d,
      traits: compendiumHit?.t,
      prerequisites: compendiumHit?.pre,
      trigger:compendiumHit?.tr,
      frequency:compendiumHit?.fr,
      sourceBook: compendiumHit?.src,
      combatActionKey: match.combatActionKey,
      ruleStatus: ['extravagant parry','finishing follow-through','flashy dodge','elegant buckler','mobility','explode','searing restoration','variable core','megaton strike','unleash psyche','psi burst','violent unleash','cackle','tidal hands','tremor','esoteric warden','diverse lore','quick bomber','nonlethal spell','reflective ripple stance','takedown expert','dangerous sorcery','athletic strategist','shared stratagem','nimble reprisal','ranged reprisal','defensive advance','overextending feint','aura of despair','monastic weaponry','crane stance','raging intimidation','disarming flair','animal companion','mature animal companion','beastmaster dedication','cavalier dedication','familiar'].includes(norm)?'resolved':'automated',
    };
  }

  if (cached) {
    return {
      id,
      name,
      category,
      level,
      extra,
      actions: cached.actions ?? 'passive',
      summary: cached.summary ?? `${category} Feat (Level ${level})`,
      combatActionKey: cached.combatActionKey,
      customRule: cached.customRule,
      ruleStatus: cached.ruleStatus ?? 'resolved',
    };
  }


  if (compendiumHit) {
    return featFromCompendium(compendiumHit, { id, name, category, level, extra });
  }

  return {
    id,
    name,
    category,
    level,
    extra,
    actions: 'passive',
    summary: `Imported ${category} option (Lvl ${level})${extra ? ` · ${extra}` : ''}. Use external rule requests or manual adjudication.`,
    ruleStatus: 'custom',
  };
}

/**
 * Comprehensive PF2e Remastered + Splatbook Spell Resolver.
 * Checks local resolved cache first, then extensive built-in library (50+ spells including
 * Light, Darkness, Haste, Slow, Sure Strike, Fireball, Lightning Bolt, Breathe Fire,
 * Electric Arc, Heal, Harm, Soothe, Force Barrage, Bless, Bane, Fear, Grease, Runic Weapon,
 * Courageous Anthem, Hydraulic Push, Caustic Blast, Acid Grip, Sudden Bolt, etc.).
 */
export function resolveSpellEntry(
  rawName: string,
  rank: number,
  tradition: SpellEntry['tradition'],
  casterLevel: number,
  isFocus = false,
  isInnate = false
): SpellEntry {
  const norm = rawName.trim().toLowerCase();
  const cantripRank = Math.max(1, Math.ceil(casterLevel / 2));
  const effRank = rank === 0 || isFocus ? Math.max(rank, cantripRank) : rank;
  const id = `${tradition}-${rank}-${norm.replace(/[^a-z0-9]/g, '_')}`;

  const cache = loadResolvedRulesCache();
  const cached = cache.spells[norm];
  if (cached) {
    return {
      id,
      name: rawName,
      rank: isFocus&&rank!==0 ? effRank : rank,
      actions: cached.actions ?? 2,
      tradition: isFocus ? 'focus' : isInnate ? 'innate' : tradition,
      isFocus,
      isCantrip: rank === 0,
      isInnate,
      targetType: cached.targetType ?? 'singleEnemy',
      rangeFt: cached.rangeFt ?? 30,
      areaRadiusFt: cached.areaRadiusFt,
      saveType: cached.saveType,
      isSpellAttack: cached.isSpellAttack,
      damageFormula: cached.damageFormula,
      healFormula: cached.healFormula,
      damageType: cached.damageType,
      conditionApplied: cached.conditionApplied,
      lightEffect: cached.lightEffect,
      description: cached.description ?? `Resolved PF2e spell (${rawName}).`,
      ruleStatus: 'resolved',
    };
  }

  const compendiumHit = lookupCompendiumSpell(rawName);
  const base = {
    id,
    name: rawName,
    traits: compendiumHit?.t,
    sourceBook: compendiumHit?.src,
    rank: isFocus&&rank!==0 ? effRank : rank,
    tradition: isFocus ? ('focus' as const) : isInnate ? ('innate' as const) : tradition,
    isFocus,
    isCantrip: rank === 0,
    isInnate,
    ruleStatus: 'automated' as const,
  };

  // Light & Darkness dynamic per-square lighting spells!
  if (norm === 'light') {
    return {
      ...base,
      actions: 2,
      targetType: 'self',
      rangeFt: 120,
      lightEffect: { brightRadiusFt: 20, dimRadiusFt: 40 },
      description: 'Creates a glowing orb shedding bright light in 20 ft (dim out to 40 ft) on the tactical grid.',
    };
  }
  if (norm === 'darkness') {
    return {
      ...base,
      actions: 3,
      targetType: 'aoeBurst',
      rangeFt: 120,
      areaRadiusFt: 20,
      lightEffect: 'darkness',
      description: 'Creates a 20-ft burst of magical darkness suppressing mundane light on the battlemap.',
    };
  }

  // Remastered Cantrips
  if (norm === 'electric arc') {
    return { ...base, actions: 2, targetType: 'multiEnemy', rangeFt: 30, saveType: 'reflex', damageFormula: `${effRank + 1}d4`, damageType: 'electricity', description: `Arc lightning hits up to 2 foes within 30 ft (${effRank + 1}d4 electricity, basic Reflex).` };
  }
  if (norm === 'ignition' || norm === 'produce flame') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, isSpellAttack: true, damageFormula: `${effRank + 1}d4`, damageType: 'fire', persistentDamage: { formula: `${effRank}d4`, type: 'fire' }, description: `Spell attack dealing ${effRank + 1}d4 fire (melee d6; crit inflicts persistent fire).` };
  }
  if (norm === 'telekinetic projectile') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, isSpellAttack: true, damageFormula: `${effRank + 1}d6`, damageType: 'bludgeoning', description: `Hurls debris with a spell attack for ${effRank + 1}d6 bludgeoning/piercing/slashing.` };
  }
  if (norm === 'needle darts') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 60, isSpellAttack: true, damageFormula: `${effRank + 2}d4`, damageType: 'piercing', persistentDamage: { formula: String(effRank), type: 'bleed' }, description: `Fires metal needles for ${effRank + 2}d4 piercing (crit inflicts persistent bleed).` };
  }
  if (norm === 'frostbite' || norm === 'ray of frost') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 60, saveType: 'fortitude', damageFormula: `${effRank + 1}d4`, damageType: 'cold', description: `Basic Fortitude save dealing ${effRank + 1}d4 cold damage (weakness triggers on crit fail).` };
  }
  if (norm === 'caustic blast' || norm === 'acid splash') {
    return { ...base, actions: 2, targetType: 'aoeBurst', rangeFt: 30, areaRadiusFt: 5, saveType: 'reflex', damageFormula: `${Math.ceil(effRank/2)}d8`, damageType: 'acid', persistentDamage:{formula:String(Math.ceil(effRank/2)),type:'acid'}, description: compendiumHit?.d ?? 'Acid burst; persistent acid on critical failure.' };
  }
  if (norm === 'void warp' || norm === 'chill touch') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, saveType: 'fortitude', damageFormula: `${effRank + 1}d4`, damageType: 'void', conditionApplied:{name:'Enfeebled',value:1,durationRounds:1,expiresAt:'start',onCriticalFailureOnly:true}, description: compendiumHit?.d ?? 'Basic Fortitude save; Enfeebled 1 on critical failure.' };
  }
  if (norm === 'vitality lash' || norm === 'disrupt undead') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, saveType: 'fortitude', damageFormula: `${effRank + 1}d6`, damageType: 'vitality', description: `Basic Fortitude save dealing ${effRank + 1}d6 vitality damage to undead/void creatures.` };
  }
  if (norm === 'daze') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 60, saveType: 'will', damageFormula: `${Math.max(1, Math.ceil(effRank / 2))}d6`, damageType: 'mental', conditionApplied: { name: 'Stunned', value: 1, onCriticalFailureOnly: true }, description: `Basic Will save for mental damage; Stunned 1 on Critical Failure.` };
  }
  if (norm === 'shield') {
    return { ...base, actions: 1, targetType: 'self', rangeFt: 0, conditionApplied: { name: 'Magic Shield', value:5*Math.max(1,Math.ceil(effRank/2)), durationRounds: 1, expiresAt: 'start' }, description: compendiumHit?.d??'Raises a magical ward (+1 circumstance AC until your next turn); permits Shield Block.' };
  }
  if (norm === 'courageous anthem' || norm === 'inspire courage') {
    return { ...base, actions: 1, targetType: 'emanation', rangeFt: 60, conditionApplied: { name: 'Courageous', durationRounds: 1 }, description: 'Composition cantrip: allies within 60 ft gain +1 status bonus to attacks and damage.' };
  }
  if (norm === 'guidance') {
    return { ...base, actions: 1, targetType: 'singleAlly', rangeFt: 30, description: compendiumHit?.d ?? 'Grants +1 status bonus to one eligible roll, then temporary immunity.' };
  }

  // Ranked & Focus Spells
  if (norm === 'heal') {
    return { ...base, actions: 'variable', targetType: 'singleAlly', rangeFt: 30, healFormula: `${effRank}d8+${effRank * 8}`, description: `1◆ Touch (${effRank}d8), 2◆ 30ft (${effRank}d8+${effRank * 8}), or 3◆ 30ft Emanation (${effRank}d8 to all allies).` };
  }
  if (norm === 'soothe') {
    return { ...base, actions: 2, targetType: 'singleAlly', rangeFt: 30, healFormula: `${effRank}d10+${effRank * 4}`, description: `Restores ${effRank}d10+${effRank * 4} HP (+2 status vs mental effects).` };
  }
  if (norm === 'harm') {
    return { ...base, actions: 'variable', targetType: 'singleEnemy', rangeFt: 30, saveType: 'fortitude', damageFormula: `${effRank}d8`, damageType: 'void', description: compendiumHit?.d ?? 'Void energy damages living creatures and heals willing undead.' };
  }
  if (norm === 'force barrage' || norm === 'magic missile') {
    return { ...base, actions: 'variable', targetType: 'singleEnemy', rangeFt: 120, damageFormula: `${Math.max(1, Math.ceil(effRank / 2))}d4+${Math.max(1, Math.ceil(effRank / 2))}`, damageType: 'force', description: 'Auto-hit force shards: fires 1 shard per action spent (up to 3◆, 120 ft range).' };
  }
  if (norm === 'sure strike' || norm === 'true strike') {
    return { ...base, actions: 1, targetType: 'self', rangeFt: 0, conditionApplied: { name: 'Sure Strike', durationRounds: 1 }, description: 'Roll twice on your next attack roll this turn and take the higher result (Fortune).' };
  }
  if (norm === 'bless') {
    return { ...base, actions: 2, targetType: 'emanation', rangeFt: 15, conditionApplied: { name: 'Bless Aura', durationRounds: 10 }, description: '15-ft aura granting allies +1 status bonus to attack rolls.' };
  }
  if (norm === 'runic weapon' || norm === 'magic weapon') {
    return { ...base, actions: 2, targetType: 'singleAlly', rangeFt: 5, description: compendiumHit?.d ?? 'Temporarily improves a chosen weapon to +1 striking (or better when heightened).' };
  }
  if (norm === 'fear') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, saveType: 'will', conditionApplied: { name: 'Frightened', value: 2, onSuccess: true }, description: 'Will save: Success Frightened 1, Failure Frightened 2, Crit Fail Frightened 3.' };
  }
  if (norm === 'breathe fire' || norm === 'burning hands') {
    return { ...base, actions: 2, targetType: 'aoeCone', rangeFt: 15, areaRadiusFt: 15, saveType: 'reflex', damageFormula: `${effRank * 2}d6`, damageType: 'fire', description: `15-ft cone blast dealing ${effRank * 2}d6 fire damage (basic Reflex).` };
  }
  if (norm === 'chilling spray') {
    return { ...base, actions: 2, targetType: 'aoeCone', rangeFt: 15, areaRadiusFt: 15, saveType: 'reflex', damageFormula: `${effRank * 2}d4`, damageType: 'cold', description: `15-ft cone of freezing shards dealing ${effRank * 2}d4 cold damage (basic Reflex).` };
  }
  if (norm === 'cone of cold') {
    return { ...base, actions: 2, targetType: 'aoeCone', rangeFt: 60, areaRadiusFt: 60, saveType: 'reflex', damageFormula: `${effRank * 2 + 2}d6`, damageType: 'cold', description: `60-ft cone of bitter cold dealing ${effRank * 2 + 2}d6 cold damage (basic Reflex).` };
  }
  if (norm === 'noise blast' || norm === 'sound burst') {
    return { ...base, actions: 2, targetType: 'aoeBurst', rangeFt: 30, areaRadiusFt: 10, saveType: 'fortitude', damageFormula: `${effRank + 1}d10`, damageType: 'sonic', description: `10-ft burst dealing ${effRank + 1}d10 sonic damage (basic Fortitude).` };
  }
  if (norm === 'thunderstrike') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 120, saveType: 'reflex', damageFormula: `${effRank}d12`, damageComponents:[{formula:`${effRank}d12`,type:'electricity'},{formula:`${effRank}d4`,type:'sonic'}], damageType: 'electricity', description: `Calls down lightning for ${effRank}d12 electricity + ${effRank}d4 sonic (basic Reflex).` };
  }
  if (norm === 'bane') {
    return { ...base, actions: 2, targetType: 'emanation', rangeFt: 10, saveType: 'will', conditionApplied:{name:'Bane Aura',durationRounds:10,expiresAt:'start'},description: compendiumHit?.d ?? '10-ft emanation imposing a -1 status penalty to attacks on foes who fail Will save.' };
  }
  if (norm === 'fireball') {
    return { ...base, actions: 2, targetType: 'aoeBurst', rangeFt: 500, areaRadiusFt: 20, saveType: 'reflex', damageFormula: `${effRank * 2}d6`, damageType: 'fire', description: `20-ft burst within 500 ft dealing ${effRank * 2}d6 fire (basic Reflex).` };
  }
  if (norm === 'lightning bolt') {
    return { ...base, actions: 2, targetType: 'aoeLine', rangeFt: 120, areaRadiusFt: 5, saveType: 'reflex', damageFormula: `${effRank + 1}d12`, damageType: 'electricity', description: `120-ft line dealing ${effRank + 1}d12 electricity (basic Reflex).` };
  }
  if (norm === 'hydraulic push') {
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:60,isSpellAttack:true,damageFormula:`${effRank*2+1}d6`,damageType:'bludgeoning',description:compendiumHit?.d??'Spell attack and push.'};
  }
  if (norm === 'horizon thunder sphere' || norm === 'fire ray') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 60, isSpellAttack: true, damageFormula: `${Math.max(2, effRank * 2)}d6`, damageType: norm === 'fire ray' ? 'fire' : 'electricity', description: `Spell attack dealing ${Math.max(2, effRank * 2)}d6 damage.` };
  }
  if (norm === 'slow') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, saveType: 'fortitude', conditionApplied: { name: 'Slowed', value: 1, durationRounds: 10, onSuccess: true }, description: 'Fortitude save: Success Slowed 1 (1 rd), Failure Slowed 1 (1 min), Crit Fail Slowed 2.' };
  }
  if (norm === 'haste') {
    return { ...base, actions: 2, targetType: 'singleAlly', rangeFt: 30, conditionApplied: { name: 'Quickened', value: 1, durationRounds: 10 }, description: 'Ally becomes Quickened (+1 action each turn for Stride or Strike).' };
  }
  if (norm === 'grease' || norm === 'command') {
    return { ...base, actions: 2, targetType: 'utility', rangeFt: 30, manualOnly: true, ruleStatus: 'resolved', description: compendiumHit?.d ?? 'Requires manual adjudication of the chosen effect and saving throw.' };
  }
  if (norm === 'lay on hands') {
    return { ...base, actions: 1, targetType: 'singleAlly', rangeFt: 5, healFormula: `${effRank * 6}`, damageFormula:`${effRank}d6`, damageType:'vitality',saveType:'fortitude', description: compendiumHit?.d ?? `Focus spell restoring ${effRank * 6} HP (+2 status AC for 1 round).` };
  }
  if (norm === 'heal animal') {
    return { ...base, actions: 'variable', targetType: 'singleAlly', rangeFt: 30, healFormula: `${effRank}d8+${effRank * 8}`, description: compendiumHit?.d??'Heal an animal companion: touch for 1 action or 30 ft and extra healing for 2 actions.' };
  }
  if (norm === 'evil eye') {
    return { ...base, actions: 1, targetType: 'singleEnemy', rangeFt: 30, saveType: 'will', conditionApplied: { name: 'Sickened', value: 1, onSuccess: false }, description: 'Hex cantrip: Will save or Sickened 1 (Sickened 2 on Critical Failure).' };
  }
  if (norm === 'ancestral memories') {
    return { ...base, actions: 1, targetType: 'utility', rangeFt: 60,manualOnly:true,ruleStatus:'resolved',description:compendiumHit?.d??'Choose a bonus to the next spell attack or a penalty to a target’s next save against your spell.' };
  }
  if (norm === 'ki strike') {
    return { ...base, actions: 1, targetType: 'utility', rangeFt: 0,manualOnly:true,ruleStatus:'resolved',description:compendiumHit?.d??'Make a Strike or Flurry of Blows as part of this focus spell; adjudicate its chosen damage type.' };
  }
  if (norm === 'counter performance') {
    return { ...base, actions: 'reaction', targetType: 'utility', rangeFt: 60,manualOnly:true,ruleStatus:'resolved',description:compendiumHit?.d??'Reaction to an auditory or visual saving throw: substitute an eligible Performance result.' };
  }
  if (norm === 'force bolt') {
    return { ...base, actions: 1, targetType: 'singleEnemy', rangeFt: 30, damageFormula: `${Math.max(1, Math.ceil(effRank / 2))}d4+${Math.max(1, Math.ceil(effRank / 2))}`, damageType: 'force', description: 'Auto-hit focus shard dealing force damage.' };
  }
  if (norm === 'boost eidolon') {
    return { ...base, actions: 1, targetType: 'singleAlly', rangeFt: 100, conditionApplied: { name: 'Boosted', durationRounds: 1 }, description: 'Summoner Focus Cantrip: Eidolon’s Strikes gain +2 status bonus damage per weapon die for 1 round.' };
  }
  if (norm === 'reinforce eidolon') {
    return { ...base, actions: 1, targetType: 'singleAlly', rangeFt: 100, conditionApplied: { name: 'Reinforced', value:Math.max(1,Math.floor(effRank/2)), durationRounds: 1, expiresAt: 'start' }, description: compendiumHit?.d??'Eidolon gains +1 status bonus to AC and saves and resistance to all damage for 1 round.' };
  }
  if (norm === 'summon animal') {
    return { ...base, actions: 3, targetType: 'utility', rangeFt: 30, summonSubtype: 'animal', description: `3◆ Conjures a Rank ${effRank} Animal Minion onto the Flip-Mat (2 immediate actions; Sustain 1◆ each turn).` };
  }
  if (norm === 'summon elemental') {
    return { ...base, actions: 3, targetType: 'utility', rangeFt: 30, summonSubtype: 'elemental', description: `3◆ Conjures a Rank ${effRank} Elemental Minion onto the Flip-Mat (2 immediate actions; Sustain 1◆ each turn).` };
  }
  if (norm === 'summon construct') {
    return { ...base, actions: 3, targetType: 'utility', rangeFt: 30, summonSubtype: 'construct', description: `3◆ Conjures a Rank ${effRank} Construct Minion onto the Flip-Mat (2 immediate actions; Sustain 1◆ each turn).` };
  }
  if (norm === 'summon undead') {
    return { ...base, actions: 3, targetType: 'utility', rangeFt: 30, summonSubtype: 'undead', description: `3◆ Conjures a Rank ${effRank} Undead Minion onto the Flip-Mat (2 immediate actions; Sustain 1◆ each turn).` };
  }
  if (norm === 'summon fey') {
    return { ...base, actions: 3, targetType: 'utility', rangeFt: 30, summonSubtype: 'fey', description: `3◆ Conjures a Rank ${effRank} Fey Minion onto the Flip-Mat (2 immediate actions; Sustain 1◆ each turn).` };
  }

  // Bundled compendium (every spell, cantrip and focus spell)
  if (compendiumHit) {
    return spellFromCompendium(compendiumHit, base, effRank);
  }

  // Unknown spell (homebrew or from an unsupported source): keep it, but don't invent damage.
  // The GM adjudicates it or exports an external rule request.
  return {
    ...base,
    actions: 2,
    targetType: 'utility',
    rangeFt: 30,
    manualOnly: true,
    description: `Imported spell (${tradition}, rank ${effRank}) with no built-in rules. Use external rule requests or manual adjudication.`,
    ruleStatus: 'custom',
  };
}
