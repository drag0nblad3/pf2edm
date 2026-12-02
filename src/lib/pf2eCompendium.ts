import { magicShieldHardness, runicWeaponTier } from './spellEffects';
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
  const norm = name.trim().toLowerCase();
  const id = `feat-${norm.replace(/[^a-z0-9]/g, '_')}-${level}`;
  const cache = loadResolvedRulesCache();
  const cached = cache.feats[norm];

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
    'nimble dodge': { actions: 'reaction', summary: 'Gain +2 circumstance bonus to AC against a triggering attack.', combatActionKey: 'nimble_dodge' },
    'retributive strike': { actions: 'reaction', summary: 'Champion’s Reaction: Reduce damage to an ally within 15 ft and Strike the attacker.', combatActionKey: 'champions_reaction' },
    'glimpse of redemption': { actions: 'reaction', summary: 'Champion’s Reaction: Reduce damage to an ally within 15 ft and Enfeeble 2 the foe.', combatActionKey: 'champions_reaction' },
    'sudden charge': { actions: 2, summary: 'Stride twice (up to double Speed) and make a melee Strike.', combatActionKey: 'sudden_charge' },
    'vicious swing': { actions: 2, summary: 'Make a melee Strike adding +1 weapon damage die (+2 at level 10). Counts as 2 attacks for MAP.', combatActionKey: 'vicious_swing' },
    'power attack': { actions: 2, summary: 'Make a melee Strike adding +1 weapon damage die. Counts as 2 attacks for MAP.', combatActionKey: 'vicious_swing' },
    'double slice': { actions: 2, summary: 'Make two melee Strikes at your current MAP (combine damage vs resistances).', combatActionKey: 'double_slice' },
    'slam down': { actions: 2, summary: 'Make a melee Strike; if it hits, automatically attempt an Athletics Trip.', combatActionKey: 'slam_down' },
    'knockdown': { actions: 2, summary: 'Make a melee Strike; if it hits, automatically attempt an Athletics Trip.', combatActionKey: 'slam_down' },
    'intimidating strike': { actions: 2, summary: 'Make a melee Strike that inflicts Frightened 1 on hit (Frightened 2 on crit).', combatActionKey: 'intimidating_strike' },
    'rage': { actions: 'free', summary: 'Remastered Free Action: Gain temp HP and bonus melee damage with no AC penalty.', combatActionKey: 'rage' },
    'hunt prey': { actions: 1, summary: 'Designate a visible foe as your Hunted Prey to activate your Ranger Edge.', combatActionKey: 'hunt_prey' },
    'hunted shot': { actions: 1, summary: 'Make two Strikes against your Hunted Prey with a reload 0 ranged weapon.', combatActionKey: 'hunted_shot' },
    'twin takedown': { actions: 1, summary: 'Make two melee Strikes against your Hunted Prey.', combatActionKey: 'hunted_shot' },
    'flurry of blows': { actions: 1, summary: 'Make two unarmed Strikes for 1 action (MAP applies normally).', combatActionKey: 'flurry_of_blows' },
    'confident finisher': { actions: 1, summary: 'Spend Panache for +2d6 precision damage (deals half precision damage even on Failure!).', combatActionKey: 'confident_finisher' },
    'spellstrike': { actions: 2, summary: 'Channel a spell attack directly through a melee weapon Strike.', combatActionKey: 'spellstrike' },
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
    'quick draw': { actions: 1, summary: 'Interact to draw a weapon and immediately Strike with it.' },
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
      sourceBook: compendiumHit?.src,
      combatActionKey: match.combatActionKey,
      ruleStatus: 'automated',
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
    summary: `Imported ${category} option (Lvl ${level})${extra ? ` · ${extra}` : ''}. Click "Auto-Fill Rules" to bind automated execution.`,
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
  const hit = lookupCompendiumSpell(rawName);
  const cantrip = rank === 0 || Boolean(hit?.t.includes('cantrip'));
  const spell = resolveSpellEntryInternal(rawName, cantrip ? 0 : rank, tradition, casterLevel, isFocus, isInnate);
  const basic = { criticalSuccess: 0, success: 0.5, failure: 1, criticalFailure: 2 };
  return { ...spell, ...(cantrip ? { rank: 0, isCantrip: true } : {}), ...(hit ? { traits: hit.t, sourceBook: hit.src, ...(hit.b && !spell.saveDamage ? { saveDamage: basic } : {}) } : {}), ...(spell.actions === 'variable' && hit && !spell.actionChoices?.length ? { actionChoices: /^1 (?:to|or) 3$/.test(hit.a) ? [1, 2, 3] : /^1 (?:to|or) 2$/.test(hit.a) ? [1, 2] : /^2 (?:to|or) 3$/.test(hit.a) ? [2, 3] : /^2 to 2 rounds$/.test(hit.a) ? [2, 3] : [] } : {}) };
}

function resolveSpellEntryInternal(
  rawName: string,
  rank: number,
  tradition: SpellEntry['tradition'],
  casterLevel: number,
  isFocus = false,
  isInnate = false
): SpellEntry {
  const norm = rawName.trim().toLowerCase();
  const cantripRank = Math.max(1, Math.ceil(casterLevel / 2));
  const effRank = rank === 0 ? cantripRank : rank;
  const id = `${tradition}-${rank}-${norm.replace(/[^a-z0-9]/g, '_')}`;

  const cache = loadResolvedRulesCache();
  const cached = lookupCompendiumSpell(rawName) ? undefined : cache.spells[norm];
  if (cached) {
    return {
      id,
      name: rawName,
      rank: isFocus ? effRank : rank,
      actions: cached.actions ?? 2,
      tradition: isFocus ? 'focus' : isInnate ? 'innate' : tradition,
      isFocus,
      isCantrip: rank === 0 && !isFocus,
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

  const base = {
    id,
    name: rawName,
    rank: isFocus ? effRank : rank,
    tradition: isFocus ? ('focus' as const) : isInnate ? ('innate' as const) : tradition,
    isFocus,
    isCantrip: rank === 0 && !isFocus,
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
      lightEffect: { brightRadiusFt: effRank >= 4 ? 60 : 20, dimRadiusFt: effRank >= 4 ? 120 : 40 },
      description: (lookupCompendiumSpell(rawName)?.d ?? 'Creates a glowing orb.') + '\nOrb movement, attachment and dismissal require manual adjudication.',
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
  const basicDamage = {criticalSuccess:0,success:.5,failure:1,criticalFailure:2};
  if (norm==='shockwave') {
    const area=15+5*(effRank-1);
    return {...base,actions:2,targetType:'aoeCone',rangeFt:area,areaRadiusFt:area,groundedTargetsOnly:true,saveType:'reflex',damageFormula:'1d6',damageType:'bludgeoning',
      saveDamage:{criticalSuccess:0,success:0,failure:0,criticalFailure:1},saveEffects:{success:[{name:'Off-Guard',durationRounds:1,expiresAt:'start'}],failure:[{name:'Prone'}],criticalFailure:[{name:'Prone'}]},description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm==='dizzying colors') {
    return {...base,actions:2,targetType:'aoeCone',rangeFt:15,areaRadiusFt:15,saveType:'will',
      saveEffects:{success:[{name:'Dazzled',durationRounds:1,expiresAt:'start'}],
        failure:[{name:'Stunned',value:1},{name:'Blinded',durationRounds:1,expiresAt:'start'},{name:'Dazzled',durationRounds:10,expiresAt:'start'}],
        criticalFailure:[{name:'Stunned Duration',durationRounds:1,expiresAt:'end'},{name:'Blinded',durationRounds:10,expiresAt:'start'}]},description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm==='deafness') {
    const immune:import('../types/pf2e').ConditionInstance={name:'Deafness Immunity',durationRounds:10,expiresAt:'start'};
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:30,saveType:'fortitude',saveEffects:{criticalSuccess:[immune],
      success:[immune,{name:'Deafened',durationRounds:1,expiresAt:'start'}],failure:[immune,{name:'Deafened',durationRounds:100,expiresAt:'start'}],
      criticalFailure:[immune,{name:'Deafened'}]},description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm==='blood runs cold') {
    const dice=1+Math.floor((effRank-2)/2);
    const pd=(multiplier:number):import('../types/pf2e').ConditionInstance=>({name:'Persistent Damage',damageFormula:`${dice}d6`,damageType:'cold',damageMultiplier:multiplier,spellEffectSource:'blood-runs-cold'});
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:60,saveType:'fortitude',saveEffects:{success:[pd(.5)],failure:[pd(1),{name:'Slowed',value:1,durationRounds:1,expiresAt:'start'}],
      criticalFailure:[pd(2)]},description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm==='leaden steps') {
    const weak=effRank+1;
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:30,saveType:'fortitude',
      saveEffects:{success:[{name:'Encumbered',durationRounds:2,expiresAt:'end',spellEffectSource:'leaden-steps'},{name:'Leaden Steps Weakness',value:weak,damageType:'electricity',durationRounds:2,expiresAt:'end',spellEffectSource:'leaden-steps'}]},
      description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm==='benediction' || norm==='malediction') {
    const hostile=norm==='malediction';
    return {...base,actions:2,targetType:'emanation',rangeFt:hostile?10:15,areaRadiusFt:hostile?10:15,
      ...(hostile?{saveType:'will' as const}:{}),conditionApplied:{name:hostile?'Malediction Aura':'Benediction Aura',durationRounds:10,expiresAt:'start'},
      description:(lookupCompendiumSpell(rawName)?.d ?? '')+'\nCounteracting the opposing spell requires manual adjudication.'};
  }
  if (norm==='gravitational pull' || norm==='kinetic ram') {
    const pull=norm==='gravitational pull';
    return {...base,actions:'variable',actionChoices:[1,2,3],targetType:'singleEnemy',rangeFt:pull?30:15,saveType:'fortitude',
      description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm === 'concordant choir' || norm === 'disorienting flash') {
    const choir=norm==='concordant choir';
    return {...base,actions:'variable',actionChoices:[1,2,3],targetType:choir?'singleEnemy':'aoeBurst',rangeFt:choir?30:60,
      ...(choir?{}:{areaRadiusFt:5,singleSquareArea:true}),saveType:'fortitude',damageType:'sonic',
      damageFormula:choir?`${effRank}d4`:`${effRank-1}d10`,saveDamage:basicDamage,description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm === 'stabilize') {
    return {...base,actions:2,targetType:'singleAlly',rangeFt:30,description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm === 'rousing splash') {
    return {...base,actions:2,targetType:'singleAlly',rangeFt:60,temporaryHpFormula:`${effRank}d4`,conditionApplied:{name:'Spell Temporary HP',durationRounds:10,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }

  if (norm === 'gale blast' || norm === 'pummeling rubble') {
    const gale = norm === 'gale blast';
    return {...base, actions:2, targetType:gale?'emanation':'aoeCone', rangeFt:gale?5:15, areaRadiusFt:gale?5:15,
      saveType:gale?'fortitude':'reflex', damageFormula:gale?`${effRank}d6`:`${2*effRank}d4`, damageType:'bludgeoning',
      saveDamage:basicDamage, savePushFt:{failure:5,criticalFailure:10}, description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm === 'timber') {
    return {...base, actions:2, targetType:'aoeLine', rangeFt:15, areaRadiusFt:15, saveType:'reflex', damageFormula:`${effRank+1}d4`, damageType:'bludgeoning', saveDamage:basicDamage,
      saveEffects:{criticalFailure:[{name:'Dazzled',durationRounds:1,expiresAt:'end'}]}, description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm === 'acidic burst' || norm === 'animal allies') {
    const acid = norm === 'acidic burst';
    return {...base, actions:2, targetType:'emanation', rangeFt:5, areaRadiusFt:5, saveType:'reflex',
      damageFormula:acid?`${2*effRank}d6`:`${3*effRank}d4`, damageType:acid?'acid':'piercing', saveDamage:basicDamage, description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm === 'bone spray') {
    const bleed = Math.max(1,effRank-1);
    const persistent=(amount:number):import('../types/pf2e').ConditionInstance[]=>amount>0?[{name:'Persistent Damage',damageFormula:String(amount),damageType:'bleed'}]:[];
    return {...base, actions:2, targetType:'aoeCone', rangeFt:15, areaRadiusFt:15, saveType:'reflex', damageFormula:`${effRank}d10`, damageType:'piercing', saveDamage:basicDamage,
      saveEffects:{success:persistent(Math.floor(bleed/2)),failure:persistent(bleed),criticalFailure:persistent(2*bleed)}, description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm === 'vomit swarm') {
    const effects:import('../types/pf2e').ConditionInstance[]=[{name:'Sickened',value:1}];
    return {...base, actions:2, targetType:'aoeCone', rangeFt:30, areaRadiusFt:30, saveType:'reflex', damageFormula:`${effRank}d8`, damageType:'piercing', saveDamage:basicDamage,
      saveEffects:{failure:effects,criticalFailure:effects}, description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm === 'phase bolt') {
    return {...base, actions:2, targetType:'singleEnemy', rangeFt:60, isSpellAttack:true, damageFormula:`${effRank+2}d4`, damageType:'piercing', attackCircumstanceACReduction:2, description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm === 'live wire') {
    const dice=Math.ceil(effRank/2);
    return {...base, actions:2, targetType:'singleEnemy', rangeFt:30, isSpellAttack:true, damageFormula:`${dice}d4+${dice}d4`, damageType:'electricity',
      damageComponents:[{formula:`${dice}d4`,type:'slashing'},{formula:`${dice}d4`,type:'electricity'}],
      attackDamageByType:{failure:{slashing:0,electricity:1}}, persistentDamage:{formula:`${dice}d4`,type:'electricity'}, description:lookupCompendiumSpell(rawName)?.d ?? ''};
  }
  if (norm === 'electric arc') {
    return { ...base, actions: 2, targetType: 'multiEnemy', maxTargets: 2, rangeFt: 30, saveType: 'reflex', damageFormula: `${effRank + 1}d4`, damageType: 'electricity', description: `Arc lightning hits up to 2 foes within 30 ft (${effRank + 1}d4 electricity, basic Reflex).` };
  }
  if (norm === 'ignition' || norm === 'produce flame') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, isSpellAttack: true, damageFormula: `${effRank + 1}d4`, damageType: 'fire', persistentDamage: { formula: `${effRank}d4`, type: 'fire' }, description: `Spell attack dealing ${effRank + 1}d4 fire (melee d6; crit inflicts persistent fire).` };
  }
  if (norm === 'gouging claw') {
    return { ...base, actions:2, targetType:'singleEnemy', rangeFt:5, isSpellAttack:true, meleeSpellAttack:true, damageFormula:`${effRank+1}d6`, damageType:'slashing', persistentDamage:{formula:String(effRank+1),type:'bleed'}, attackPersistentOnHit:true, description:lookupCompendiumSpell(rawName)?.d ?? 'Melee spell attack; slashing or piercing and persistent bleed.' };
  }
  if (norm === 'divine lance') {
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:60,isSpellAttack:true,damageFormula:`${effRank+1}d4`,damageType:'spirit',description:lookupCompendiumSpell(rawName)?.d ?? 'Ranged spirit spell attack.'};
  }
  if (norm === 'haunting hymn') {
    return {...base,actions:2,targetType:'aoeCone',rangeFt:15,areaRadiusFt:15,saveType:'fortitude',damageFormula:`${Math.ceil(effRank/2)}d8`,damageType:'sonic',saveEffects:{criticalFailure:[{name:'Deafened',durationRounds:10,expiresAt:'start'}]},description:lookupCompendiumSpell(rawName)?.d ?? 'Basic Fortitude; deafened on critical failure.'};
  }
  if (norm === 'puff of poison') {
    const dice=Math.ceil(effRank/2);
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:10,saveType:'fortitude',damageFormula:`${dice}d4`,damageType:'poison',saveDamage:{criticalSuccess:0,success:.5,failure:1,criticalFailure:2},saveEffects:{failure:[{name:'Persistent Damage',damageFormula:`${dice}d4`,damageType:'poison'}],criticalFailure:[{name:'Persistent Damage',damageFormula:`${2*dice}d4`,damageType:'poison'}]},description:lookupCompendiumSpell(rawName)?.d ?? 'Poison damage and persistent poison.'};
  }
  if (norm === 'telekinetic projectile') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, isSpellAttack: true, damageFormula: `${effRank + 1}d6`, damageType: 'bludgeoning', description: `Hurls debris with a spell attack for ${effRank + 1}d6 bludgeoning/piercing/slashing.` };
  }
  if (norm === 'needle darts') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 60, isSpellAttack: true, damageFormula: `${effRank + 2}d4`, damageType: 'piercing', persistentDamage: { formula: String(effRank), type: 'bleed' }, description: `Fires metal needles for ${effRank + 2}d4 piercing (crit inflicts persistent bleed).` };
  }
  if (norm === 'frostbite' || norm === 'ray of frost') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 60, saveType: 'fortitude', damageFormula: `${effRank + 1}d4`, damageType: 'cold', saveEffects:{criticalFailure:[{name:'Frostbite Weakness',value:effRank,damageType:'bludgeoning',durationRounds:1,expiresAt:'start'}]}, description: `Basic Fortitude save dealing ${effRank + 1}d4 cold damage (weakness triggers on crit fail).` };
  }
  if (norm === 'caustic blast' || norm === 'acid splash') {
    return { ...base, actions: 2, targetType: 'aoeBurst', rangeFt: 30, areaRadiusFt: 5, saveType: 'reflex', damageFormula: `${Math.ceil(effRank / 2)}d8`, damageType: 'acid', saveEffects: { criticalFailure: [{name:'Persistent Damage', damageFormula:String(Math.ceil(effRank/2)), damageType:'acid'}] }, description: `5-ft acid burst dealing ${Math.ceil(effRank / 2)}d8 acid damage (basic Reflex).` };
  }
  if (norm === 'void warp' || norm === 'chill touch') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, saveType: 'fortitude', damageFormula: `${effRank + 1}d4`, damageType: 'void', conditionApplied: { name: 'Enfeebled', value: 1, durationRounds: 1, expiresAt: 'start', criticalFailureOnly: true }, description: `Basic Fortitude save dealing ${effRank + 1}d4 void damage (Enfeebled 1 on crit fail).` };
  }
  if (norm === 'vitality lash' || norm === 'disrupt undead') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, saveType: 'fortitude', damageFormula: `${effRank + 1}d6`, damageType: 'vitality', conditionApplied: { name: 'Enfeebled', value: 1, durationRounds: 1, expiresAt: 'start', criticalFailureOnly: true }, description: `Basic Fortitude save dealing ${effRank + 1}d6 vitality damage to undead/void creatures.` };
  }
  if (norm === 'daze') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 60, saveType: 'will', damageFormula: `${Math.max(1, Math.ceil(effRank / 2))}d6`, damageType: 'mental', conditionApplied: { name: 'Stunned', value: 1, criticalFailureOnly: true }, description: `Basic Will save for mental damage; Stunned 1 on Critical Failure.` };
  }
  if (norm === 'shield') {
    return { ...base, actions: 1, targetType: 'self', rangeFt: 0, conditionApplied: { name: 'Magic Shield', value: magicShieldHardness(effRank), durationRounds: 1, expiresAt: 'start' }, description: `+1 circumstance AC until next turn; Shield Block Hardness ${magicShieldHardness(effRank)}.` };
  }
  if (norm === 'courageous anthem' || norm === 'inspire courage') {
    return { ...base, actions: 1, targetType: 'emanation', rangeFt: 60, conditionApplied: { name: 'Courageous', durationRounds: 1 }, description: 'Composition cantrip: allies within 60 ft gain +1 status bonus to attacks and damage.' };
  }
  
  // Ranked & Focus Spells
  if (norm === 'heal') {
    return { ...base, actions: 'variable', targetType: 'singleAlly', rangeFt: 30, healFormula: `${effRank}d8+${effRank * 8}`, description: `1◆ Touch (${effRank}d8), 2◆ 30ft (${effRank}d8+${effRank * 8}), or 3◆ 30ft Emanation (${effRank}d8 to all allies).` };
  }
  if (norm === 'soothe') {
    return { ...base, actions: 2, targetType: 'singleAlly', rangeFt: 30, healFormula: `${effRank}d10+${effRank * 4}`, conditionApplied:{name:'Soothed',value:2,durationRounds:10,expiresAt:'start'}, description: `Restores ${effRank}d10+${effRank * 4} HP (+2 status vs mental effects).` };
  }
  if (norm === 'harm') {
    return { ...base, actions: 'variable', actionChoices: [1, 2, 3], targetType: 'singleEnemy', rangeFt: 30, saveType: 'fortitude', damageFormula: `${effRank}d8`, damageType: 'void', description: `Deals ${effRank}d8 void damage (basic Fortitude save).` };
  }
  if (norm === 'force barrage' || norm === 'magic missile') {
    return { ...base, actions: 'variable', targetType: 'singleEnemy', rangeFt: 120, damageFormula: `${Math.max(1, Math.ceil(effRank / 2))}d4+${Math.max(1, Math.ceil(effRank / 2))}`, damageType: 'force', description: 'Auto-hit force shards: fires 1 shard per action spent (up to 3◆, 120 ft range).' };
  }
  if (norm === 'sure strike' || norm === 'true strike') {
    return { ...base, actions: 1, targetType: 'self', rangeFt: 0, conditionApplied: { name: 'Sure Strike', durationRounds: 1 }, description: 'Roll twice on your next attack roll this turn and take the higher result (Fortune).' };
  }
  if (norm === 'bless') {
    return { ...base, actions: 2, targetType: 'emanation', rangeFt: 15, conditionApplied: { name: 'Bless Aura', durationRounds: 10, expiresAt:'start' }, description: '15-ft moving aura granting allies +1 status to attacks; Sustain on subsequent turns to expand by 10 ft.' };
  }
  if (norm === 'fear') {
    return { ...base, actions: 2, targetType: effRank >= 3 ? 'multiEnemy' : 'singleEnemy', maxTargets: effRank >= 3 ? 5 : 1, rangeFt: 30, saveType: 'will', saveEffects: { success: [{ name: 'Frightened', value: 1 }], failure: [{ name: 'Frightened', value: 2 }], criticalFailure: [{ name: 'Frightened', value: 3 }, { name: 'Fleeing', durationRounds: 1 }] }, description: 'Will save: Success Frightened 1, Failure Frightened 2, Crit Fail Frightened 3.' };
  }
  if (norm === 'breathe fire' || norm === 'burning hands') {
    return { ...base, actions: 2, targetType: 'aoeCone', rangeFt: 15, areaRadiusFt: 15, saveType: 'reflex', damageFormula: `${effRank * 2}d6`, damageType: 'fire', description: `15-ft cone blast dealing ${effRank * 2}d6 fire damage (basic Reflex).` };
  }
  if (norm === 'grim tendrils') {
    return {...base,actions:2,targetType:'aoeLine',rangeFt:30,areaRadiusFt:30,saveType:'fortitude',livingTargetsOnly:true,damageFormula:`${effRank*2}d4`,damageType:'void',saveDamage:{criticalSuccess:0,success:.5,failure:1,criticalFailure:2},saveEffects:{failure:[{name:'Persistent Damage',damageFormula:String(effRank),damageType:'bleed'}],criticalFailure:[{name:'Persistent Damage',damageFormula:String(effRank*2),damageType:'bleed'}]},description:lookupCompendiumSpell(rawName)?.d ?? 'Void damage and persistent bleed to living creatures.'};
  }
  if (norm === 'snowball') {
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:30,isSpellAttack:true,damageFormula:`${effRank*2}d4`,damageType:'cold',attackEffects:{success:[{name:'Speed Status Penalty',value:5,durationRounds:1,expiresAt:'start'}],criticalSuccess:[{name:'Speed Status Penalty',value:10,durationRounds:1,expiresAt:'start'}]},description:lookupCompendiumSpell(rawName)?.d ?? 'Cold damage and speed penalty.'};
  }
  if (norm === 'tempest surge') {
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:30,saveType:'reflex',damageFormula:`${effRank}d12`,damageType:'electricity',saveEffects:{failure:[{name:'Clumsy',value:2,durationRounds:1,expiresAt:'start'}],criticalFailure:[{name:'Clumsy',value:2,durationRounds:1,expiresAt:'start'}]},description:lookupCompendiumSpell(rawName)?.d ?? 'Basic Reflex; Clumsy 2 on failure.'};
  }
  if (norm === 'chilling spray') {
    return { ...base, actions: 2, targetType: 'aoeCone', rangeFt: 15, areaRadiusFt: 15, saveType: 'reflex', damageFormula: `${effRank * 2}d4`, damageType: 'cold', saveDamage: { criticalSuccess: 0, success: 0.5, failure: 1, criticalFailure: 2 }, saveEffects:{failure:[{name:'Speed Status Penalty',value:5,durationRounds:2,expiresAt:'start'}],criticalFailure:[{name:'Speed Status Penalty',value:10,durationRounds:2,expiresAt:'start'}]}, description: `15-ft cone of freezing shards dealing ${effRank * 2}d4 cold damage (basic Reflex).` };
  }
  if (norm === 'cone of cold') {
    return { ...base, actions: 2, targetType: 'aoeCone', rangeFt: 60, areaRadiusFt: 60, saveType: 'reflex', damageFormula: `${effRank * 2 + 2}d6`, damageType: 'cold', description: `60-ft cone of bitter cold dealing ${effRank * 2 + 2}d6 cold damage (basic Reflex).` };
  }
  if (norm === 'noise blast' || norm === 'sound burst') {
    return { ...base, actions: 2, targetType: 'aoeBurst', rangeFt: 30, areaRadiusFt: 10, saveType: 'fortitude', damageFormula: `${Math.max(2, effRank)}d10`, damageType: 'sonic', saveDamage: { criticalSuccess: 0, success: 0.5, failure: 1, criticalFailure: 2 }, saveEffects: { failure: [{ name: 'Deafened', durationRounds: 1 }], criticalFailure: [{ name: 'Deafened', durationRounds: 10 }, { name: 'Stunned', value: 1 }] }, description: `10-ft burst dealing ${Math.max(2, effRank)}d10 sonic damage (basic Fortitude).` };
  }
  if (norm === 'thunderstrike') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 120, saveType: 'reflex', damageFormula: `${effRank}d12+${effRank}d4`, damageType: 'electricity', damageComponents: [{ formula: `${effRank}d12`, type: 'electricity' }, { formula: `${effRank}d4`, type: 'sonic' }], description: `Calls down lightning for ${effRank}d12 electricity + ${effRank}d4 sonic (basic Reflex).` };
  }
    if (norm === 'fireball') {
    return { ...base, actions: 2, targetType: 'aoeBurst', rangeFt: 500, areaRadiusFt: 20, saveType: 'reflex', damageFormula: `${effRank * 2}d6`, damageType: 'fire', description: `20-ft burst within 500 ft dealing ${effRank * 2}d6 fire (basic Reflex).` };
  }
  if (norm === 'lightning bolt') {
    return { ...base, actions: 2, targetType: 'aoeLine', rangeFt: 120, areaRadiusFt: 120, saveType: 'reflex', damageFormula: `${effRank + 1}d12`, damageType: 'electricity', description: `120-ft line dealing ${effRank + 1}d12 electricity (basic Reflex).` };
  }
  if (norm === 'hydraulic push') {
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:60,isSpellAttack:true,damageFormula:`${effRank*2+1}d6`,damageType:'bludgeoning',attackPushFt:{success:5,criticalSuccess:10},description:lookupCompendiumSpell(rawName)?.d ?? 'Push 5 ft on hit, 10 ft on critical hit.'};
  }
  if (norm === 'horizon thunder sphere') {
    return {...base,actions:'variable',actionChoices:[2,3],targetType:'singleEnemy',rangeFt:30,isSpellAttack:true,damageFormula:`${effRank*2+1}d6`,damageType:'electricity',attackEffects:{criticalSuccess:[{name:'Dazzled',durationRounds:1,expiresAt:'start'}]},description:(lookupCompendiumSpell(rawName)?.d ?? '')+'\\nTwo-round casting requires manual adjudication.'};
  }
  if (norm === 'fire ray') {
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:60,isSpellAttack:true,damageFormula:`${effRank*2}d6`,damageType:'fire',description:(lookupCompendiumSpell(rawName)?.d ?? '')+'\\nBurning ground requires manual adjudication.',ruleStatus:'custom'};
  }
  if (norm === 'slow') {
    return { ...base, actions: 2, targetType: effRank >= 6 ? 'multiEnemy' : 'singleEnemy', maxTargets: effRank >= 6 ? 10 : 1, rangeFt: 30, saveType: 'fortitude', saveEffects: { success: [{ name: 'Slowed', value: 1, durationRounds: 1 }], failure: [{ name: 'Slowed', value: 1, durationRounds: 10 }], criticalFailure: [{ name: 'Slowed', value: 2, durationRounds: 10 }] }, description: 'Fortitude save: Success Slowed 1 (1 rd), Failure Slowed 1 (1 min), Crit Fail Slowed 2.' };
  }
  if (norm === 'haste') {
    return { ...base, actions: 2, targetType: 'singleAlly', maxTargets:effRank>=7 ? 6 : 1, rangeFt: 30, conditionApplied: { name: 'Quickened', value: 1, durationRounds: 10, expiresAt:'start', restrictedActions:'strike-stride' }, description: 'Ally becomes Quickened (+1 action each turn for Stride or Strike).' };
  }
  if (norm==='sanctuary') {
    return {...base,actions:2,targetType:'singleAlly',rangeFt:5,conditionApplied:{name:'Sanctuary',durationRounds:10,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? 'Will save required to attack warded creature.'};
  }
  if (norm==='invisibility') {
    return {...base,actions:2,targetType:'singleAlly',rangeFt:5,conditionApplied:{name:'Invisible Spell',value:effRank>=4?2:1,durationRounds:effRank>=4?10:100,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? 'Invisible until a hostile action or expiration.'};
  }
  if (norm==='revealing light') {
    const effects=(durationRounds:number):import('../types/pf2e').ConditionInstance[]=>[{name:'Revealed by Light',durationRounds,expiresAt:'start'},{name:'Dazzled',durationRounds,expiresAt:'start'}];
    return {...base,actions:2,targetType:'aoeBurst',rangeFt:120,areaRadiusFt:10,saveType:'reflex',saveEffects:{success:effects(2),failure:effects(10),criticalFailure:effects(100)},description:lookupCompendiumSpell(rawName)?.d ?? 'Reveal invisible and concealed creatures.'};
  }
  if (norm==='faerie fire') {
    return {...base,actions:2,targetType:'aoeBurst',rangeFt:120,areaRadiusFt:10,conditionApplied:{name:'Revealed by Light',durationRounds:50,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? 'Reveal invisible and concealed creatures.'};
  }
  if (norm==='blur') {
    return {...base,actions:2,targetType:'singleAlly',rangeFt:5,conditionApplied:{name:'Blurred',durationRounds:10,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? 'Concealment that cannot be used to Hide.'};
  }
  if (norm==='mirror image') {
    return {...base,actions:2,targetType:'self',rangeFt:0,conditionApplied:{name:'Mirror Images',value:3,durationRounds:10,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? 'Three expendable illusory images.'};
  }
  if (norm==='endure' || norm==='false vitality' || norm==='false life') {
    const endure=norm==='endure';
    return {...base,actions:endure?1:2,targetType:endure?'singleAlly':'self',rangeFt:endure?5:0,temporaryHp:endure?5*effRank:10+3*Math.max(0,effRank-2),conditionApplied:{name:'Spell Temporary HP',durationRounds:endure?10:4800,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? 'Temporary Hit Points.'};
  }
  if (norm==='protective wards') {
    return {...base,actions:1,targetType:'emanation',rangeFt:5,areaRadiusFt:5,conditionApplied:{name:'Protective Wards Aura',durationRounds:10,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? 'Sustain to expand protective AC aura.'};
  }
  if (norm==='sudden bolt') {
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:60,saveType:'reflex',damageFormula:`${effRank+2}d12`,damageType:'electricity',description:lookupCompendiumSpell(rawName)?.d ?? 'Basic Reflex electricity damage.'};
  }
  if (norm==='enfeeble' || norm==='stupefy' || norm==='befuddle') {
    const effects = (value:number,durationRounds:number) => {
      const condition = {value,durationRounds,expiresAt:'start' as const};
      if (norm==='befuddle') return [{...condition,name:'Clumsy' as const},{...condition,name:'Stupefied' as const},...(value===3?[{name:'Confused' as const,durationRounds,expiresAt:'start' as const}]:[])];
      return [{...condition,name:norm==='enfeeble'?'Enfeebled' as const:'Stupefied' as const}];
    };
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:30,saveType:norm==='enfeeble'?'fortitude':'will',saveEffects:{success:effects(1,1),failure:effects(2,norm==='befuddle'?1:10),criticalFailure:effects(3,norm==='befuddle'?1:10)},description:lookupCompendiumSpell(rawName)?.d ?? 'Degree-dependent conditions.'};
  }
  if (norm==='phantom pain') {
    const effects=(value:number):import('../types/pf2e').ConditionInstance[]=>[{name:'Sickened',value,spellEffectSource:'phantom-pain',durationRounds:10,expiresAt:'start'},{name:'Persistent Damage',damageType:'mental',damageFormula:`${effRank}d4`,spellEffectSource:'phantom-pain',durationRounds:10,expiresAt:'start'}];
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:30,saveType:'will',damageFormula:`${2*effRank}d4`,damageType:'mental',saveDamage:{criticalSuccess:0,success:1,failure:1,criticalFailure:1},saveEffects:{failure:effects(1),criticalFailure:effects(2)},description:lookupCompendiumSpell(rawName)?.d ?? 'Mental pain and linked Sickened.'};
  }
  if (norm==='acid grip') {
    const dice=Math.max(1,Math.floor(effRank/2));
    const persistent:import('../types/pf2e').ConditionInstance={name:'Persistent Damage',damageType:'acid',damageFormula:`${dice}d6`,spellEffectSource:'acid-grip'};
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:120,saveType:'reflex',damageFormula:`${2*dice}d8`,damageType:'acid',saveDamage:{criticalSuccess:0,success:.5,failure:1,criticalFailure:2},saveMoveFt:{success:5,failure:10,criticalFailure:20},saveEffects:{failure:[persistent],criticalFailure:[persistent]},description:lookupCompendiumSpell(rawName)?.d ?? 'Acid damage, persistent acid, and chosen forced movement.'};
  }
  if (norm==='mud pit') {
    return {...base,actions:3,targetType:'aoeBurst',rangeFt:60,areaRadiusFt:15,terrainSpell:'mud',description:lookupCompendiumSpell(rawName)?.d ?? 'Create difficult terrain for one minute.'};
  }
  if (norm==='scatter scree') {
    return {...base,actions:2,targetType:'aoeBurst',rangeFt:30,areaRadiusFt:5,terrainSpell:'scree',saveType:'reflex',damageFormula:`${effRank+1}d4`,damageType:'bludgeoning',description:lookupCompendiumSpell(rawName)?.d ?? 'Two adjacent squares of scree.'};
  }
  if (norm==='tangle vine') {
    const duration=effRank>=4?10:effRank>=2?2:1;
    const speed={name:'Tangle Vine' as const,value:10,durationRounds:duration,expiresAt:'start' as const};
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:30,isSpellAttack:true,attackEffects:{success:[speed],criticalSuccess:[speed,{name:'Tangle Vine Immobilized',durationRounds:duration,expiresAt:'start'}]},description:lookupCompendiumSpell(rawName)?.d ?? 'Escape against spell DC.'};
  }
  if (norm==='briny bolt') {
    const blind={name:'Briny Eyes' as const,durationRounds:1,expiresAt:'start' as const};
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:60,isSpellAttack:true,damageFormula:`${effRank*2}d6`,damageType:'bludgeoning',attackEffects:{success:[blind],criticalSuccess:[blind,{name:'Dazzled',durationRounds:10,expiresAt:'start'}]},description:lookupCompendiumSpell(rawName)?.d ?? 'Blinded until eyes wiped or duration ends.'};
  }
  if (norm==='spout') {
    return {...base,actions:2,targetType:'aoeBurst',rangeFt:30,areaRadiusFt:5,singleSquareArea:true,saveType:'reflex',damageFormula:`${effRank+1}d4`,damageType:'bludgeoning',saveEffects:{criticalFailure:[{name:'Off-Guard',durationRounds:1,expiresAt:'end'}]},description:(lookupCompendiumSpell(rawName)?.d ?? '')+' Water-centered burst option requires manual adjudication.'};
  }
  if (norm==='runic body') {
    const tier=runicWeaponTier(effRank);
    return {...base,actions:2,targetType:'singleAlly',rangeFt:5,conditionApplied:{name:'Runic Body',value:tier,durationRounds:10,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? 'Temporarily improve all unarmed attacks.'};
  }
  if (norm==='resist energy') {
    return {...base,actions:2,targetType:'singleAlly',maxTargets:effRank>=7?5:effRank>=4?2:1,rangeFt:5,conditionApplied:{name:'Energy Resistance',value:effRank>=7?15:effRank>=4?10:5,durationRounds:100,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? 'Choose an energy type to resist.'};
  }
  if (norm==='protection') {
    return {...base,actions:2,targetType:'singleAlly',rangeFt:5,conditionApplied:{name:'Protected',value:1,durationRounds:10,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? 'Grant +1 status to AC and saves.'};
  }
  if (norm==='fleet step') {
    return {...base,actions:2,targetType:'self',rangeFt:0,conditionApplied:{name:'Speed Status Bonus',value:30,durationRounds:10,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? '+30 status bonus to Speed.'};
  }
  if (norm==='tailwind') {
    return {...base,actions:2,targetType:'self',rangeFt:0,conditionApplied:{name:'Speed Status Bonus',value:10,durationRounds:effRank>=2?4800:600,expiresAt:'start'},description:(lookupCompendiumSpell(rawName)?.d ?? '')+'\\nCombat duration tracked; overland duration requires campaign adjudication.'};
  }
  if (norm === 'runic weapon' || norm === 'magic weapon') {
    const tier = runicWeaponTier(effRank);
    return { ...base, actions: 2, targetType: 'singleAlly', rangeFt: 5, conditionApplied: { name: 'Runic Weapon', value: tier, durationRounds: 10, expiresAt: 'start' }, description: `A touched weapon gains at least +${tier} item bonus to attacks and ${tier + 1} weapon dice for 1 minute.` };
  }
  if (norm === 'guidance') {
    return { ...base, actions:1, targetType:'singleAlly', rangeFt:30, conditionApplied:{name:'Guidance',value:1,durationRounds:1,expiresAt:'start'},description:'Choose +1 status to one attack, Perception, save, or skill check before the start of your next turn. Target then immune for 1 hour.' };
  }
  if (norm === 'bane') {
    return { ...base,actions:2,targetType:'emanation',rangeFt:10,areaRadiusFt:10,saveType:'will',conditionApplied:{name:'Bane Aura',durationRounds:10,expiresAt:'start'},description:'10-ft moving aura; enemies that fail Will take -1 status to attacks while inside. Sustain to expand by 10 ft and retry unaffected enemies.' };
  }
  if (norm === 'command' || norm === 'grease') {
    const hit = lookupCompendiumSpell(rawName);
    return { ...base, actions: 2, targetType: 'utility', rangeFt: 30, description: hit?.d ?? 'Manual adjudication required.', ruleStatus: 'custom' };
  }
  if (norm === 'lay on hands') {
    return { ...base, actions: 1, targetType: 'singleAlly', rangeFt: 5, healFormula: `${effRank * 6}`, description: `Focus spell restoring ${effRank * 6} HP (+2 status AC for 1 round).` };
  }
  if (norm === 'heal animal') {
    return { ...base, actions: 'variable', actionChoices: [1, 2], targetType: 'singleAlly', rangeFt: 30, healFormula: `${effRank}d8+${effRank * 8}`, description: `Focus spell restoring ${effRank}d8+${effRank * 8} HP to an animal companion.` };
  }
  if (norm === 'evil eye') {
    return { ...base, actions: 1, targetType: 'singleEnemy', rangeFt: 30, saveType: 'will', saveEffects: { failure: [{ name: 'Sickened', value: 1 }], criticalFailure: [{ name: 'Sickened', value: 2 }] }, description: 'Hex cantrip: Will save or Sickened 1 (2 on critical failure); Sustain up to 1 minute to prevent reducing below 1 while target visible.' };
  }
  if (norm === 'ancestral memories') {
    return {...base,actions:1,targetType:'self',rangeFt:60,conditionApplied:{name:'Ancestral Attack',value:effRank>=8?3:effRank>=5?2:1,durationRounds:1,expiresAt:'end'},description:lookupCompendiumSpell(rawName)?.d ?? 'Choose next spell attack bonus or penalty to enemy save.'};
  }
  if (norm==='weapon surge') {
    return {...base,actions:1,targetType:'self',rangeFt:0,conditionApplied:{name:'Weapon Surge',value:effRank>=9?3:effRank>=5?2:1,durationRounds:1,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? 'Empower next Strike with a held weapon.'};
  }
  if (norm==='glimpse weakness') {
    return {...base,actions:1,targetType:'singleEnemy',rangeFt:60,conditionApplied:{name:'Glimpse Weakness',value:effRank+1,durationRounds:10,expiresAt:'start'},description:lookupCompendiumSpell(rawName)?.d ?? 'Next allied Strike gains precision damage.'};
  }
  if (norm === 'ki strike' || norm === 'qi strike') {
    return {...base,actions:1,targetType:'utility',rangeFt:0,description:lookupCompendiumSpell(rawName)?.d ?? 'Make the spell-granted Strike or Flurry with its specific bonus and damage.',ruleStatus:'custom'};
  }
  if (norm === 'counter performance') {
    return {...base,actions:'reaction',targetType:'utility',rangeFt:60,description:lookupCompendiumSpell(rawName)?.d ?? 'Reaction: compare Performance check with saves against auditory or visual effects.',ruleStatus:'custom'};
  }
  if (norm === 'force bolt') {
    return { ...base, actions: 1, targetType: 'singleEnemy', rangeFt: 30, damageFormula: `${Math.max(1, Math.ceil(effRank / 2))}d4+${Math.max(1, Math.ceil(effRank / 2))}`, damageType: 'force', description: 'Auto-hit focus shard dealing force damage.' };
  }
  if (norm === 'boost eidolon') {
    return { ...base, actions: 1, targetType: 'singleAlly', rangeFt: 100, conditionApplied: { name: 'Boosted', durationRounds: 1, expiresAt:'start' }, description: 'Summoner Focus Cantrip: Eidolon’s Strikes gain +2 status bonus damage per weapon die for 1 round.' };
  }
  if (norm === 'reinforce eidolon') {
    return { ...base, actions: 1, targetType: 'singleAlly', rangeFt: 100, conditionApplied: { name: 'Reinforced Eidolon', value:Math.max(1,Math.floor(effRank/2)), durationRounds: 1, expiresAt: 'start' }, description: 'Eidolon gains +1 status AC and saves and resistance to all damage; replaces Boost Eidolon.' };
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
  const compendiumHit = lookupCompendiumSpell(rawName);
  if (compendiumHit) {
    const imported=spellFromCompendium(compendiumHit,base,effRank);
    // The structured damage record alone cannot prove the secondary effects,
    // targeting, duration and action requirements are implemented. Low-rank
    // spells without an explicit reviewed handler remain available for manual casting.
    if (compendiumHit.r<=2) return {...imported,ruleStatus:'custom',description:imported.description+'\nManual adjudication: imported rules; full automation not yet reviewed.'};
    return imported;
  }

  // Unknown spell (homebrew or from an unsupported source): keep it, but don't invent damage.
  // The GM adjudicates it or uses "Auto-Fill Rules" in the Roster.
  return {
    ...base,
    actions: 2,
    targetType: 'utility',
    rangeFt: 30,
    description: `Imported spell (${tradition}, rank ${effRank}) with no built-in rules. Tap "Auto-Fill Rules" in Roster, or adjudicate at the table.`,
    ruleStatus: 'custom',
  };
}
