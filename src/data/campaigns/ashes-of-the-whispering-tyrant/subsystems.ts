import type { AdventurePathSubsystem } from '../../../lib/campaigns/apFramework/types';
import type {
  AshesApState,
  AshesFactionId,
  BastionMoraleState,
  BastionUpgradeId,
  BastionVigilanceAction,
  CharacterRelicRecord,
  ConsecrationSiteId,
  ConsecrationSiteSpec,
  CrusaderRelicAction,
  CrusaderRelicAspectId,
  CrusaderRelicGiftSpec,
  KeepsakeFormId,
} from './types';

export const CONSECRATION_SITES: readonly ConsecrationSiteSpec[] = [
  {
    id: 'sallowfield-crypt',
    actNumber: 1,
    title: 'Sallowfield Parish Consecration Circle',
    region: 'Southern Ustalav · Sallowfield',
    worldFlag: 'ashes_consecration_site_1',
    gallowspireWardWeakened: 'Weakens the Outer Ash-Ring Necrotic Fog (removes concealed mist bonus on Adorak approaches).',
    refugeRestNote: 'Establishes a warded Pharasmin way-crypt east of Lantern Watch.',
  },
  {
    id: 'carrion-hill-ossuary',
    actNumber: 2,
    title: 'Carrion Hill Purified Ossuary',
    region: 'Central Ustalav · Carrion Hill',
    worldFlag: 'ashes_consecration_site_2',
    gallowspireWardWeakened: 'Disrupts the Whispering Way Flesh-Graft Reinforcements during Act VI rampart assaults.',
    refugeRestNote: 'Unlocks safe supply relay and Treat Wounds staging north of Caliphas.',
  },
  {
    id: 'malriks-bridge-chapel',
    actNumber: 3,
    title: 'Vigil Road Bridge-Chapel of Ozem',
    region: 'Eastern Gravelands · Broken Crusader Road',
    worldFlag: 'ashes_consecration_site_3',
    gallowspireWardWeakened: 'Shatters the Cinder-Oath Aura empowering undead defenders on Gallowspire stairs.',
    refugeRestNote: 'Creates the first fortified Gravelands Refuge Rest checkpoint past the Ash-Mark.',
  },
  {
    id: 'isle-sea-beacon',
    actNumber: 5,
    title: 'Iomedaean Sea-Beacon of Encarthan',
    region: 'Lake Encarthan · Isle of Terror',
    worldFlag: 'ashes_consecration_site_4',
    gallowspireWardWeakened: 'Strips the Soul-Distillery regeneration tether from the Sub-Sanctum Resonance Crucible.',
    refugeRestNote: 'Allows safe flotilla evacuation and overnight Daily Preparations on the Isle of Terror.',
  },
  {
    id: 'adorak-seal-stones',
    actNumber: 6,
    title: 'Adorak Seal-Stone Ring',
    region: 'Outer Gallowspire · Adorak',
    worldFlag: 'ashes_consecration_site_5',
    gallowspireWardWeakened: 'Caps the Pale Regent’s Second Fire surge meter and opens the Grand Relic Capstone resonance.',
    refugeRestNote: 'Holds the Grand Consecration Camp right outside Gallowspire’s threshold.',
  },
];

/**
 * 30 rules-grounded PF2e Reforged Crusader Relic Gifts (6 Aspects x 5 Tiers).
 * Every gift binds strictly to reusable PF2e primitives (FlatModifier, Resistance,
 * DamageDice, SaveActivity, SustainedAura, Counteract) with zero DNI free-form creation.
 */
export const CRUSADER_RELIC_GIFTS: readonly CrusaderRelicGiftSpec[] = [
  // LIFE ASPECT
  {
    id: 'relic-life-m1-field-mend',
    aspect: 'life',
    tier: 'minor-1',
    minLevel: 2,
    requiredConsecrationSites: 0,
    name: 'Lastwall Field-Mend',
    actionCost: '1-action',
    frequency: 'once per hour',
    primitive: 'SaveActivity',
    summary: 'Channel a warm vitality surge into an adjacent living ally to knit frontier wounds.',
    mechanicalContract: '1-action Manipulate (Vitality, Healing); restores 1d8 + level HP to one willing living creature within 5 ft.',
  },
  {
    id: 'relic-life-m2-plague-ward',
    aspect: 'life',
    tier: 'minor-2',
    minLevel: 5,
    requiredConsecrationSites: 1,
    name: 'Ash-Line Plague Ward',
    actionCost: 'passive',
    frequency: 'always active while invested',
    primitive: 'FlatModifier',
    summary: 'Consecrated silver filigree steels your blood against ghoul fever and Gravelands blight.',
    mechanicalContract: '+1 status bonus to Fortitude saves against disease and void/drained effects.',
  },
  {
    id: 'relic-life-M1-vital-bastion',
    aspect: 'life',
    tier: 'major-1',
    minLevel: 9,
    requiredConsecrationSites: 2,
    name: 'Vitality Bastion Pulse',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'SustainedAura',
    summary: 'Project a 15-foot lantern aura of living warmth that steadies allies against void drain.',
    mechanicalContract: '15-ft aura for 1 minute granting allies resistance 5 to void damage and +1 status bonus to Medicine Treat Wounds checks.',
  },
  {
    id: 'relic-life-M2-purge-blight',
    aspect: 'life',
    tier: 'major-2',
    minLevel: 13,
    requiredConsecrationSites: 3,
    name: 'Purge Gravelands Blight',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'Counteract',
    summary: 'Burn away an active disease, curse, or persistent void damage from an ally.',
    mechanicalContract: 'Counteract check (rank = ceil(level/2), modifier = highest Religion/Medicine or spell DC - 10) targeting one disease or persistent void effect.',
  },
  {
    id: 'relic-life-g-crusader-revival',
    aspect: 'life',
    tier: 'grand',
    minLevel: 17,
    requiredConsecrationSites: 4,
    name: 'Vigil’s Unbroken Breath',
    actionCost: 'reaction',
    frequency: 'once per day',
    primitive: 'SaveActivity',
    summary: 'Intercept a lethal blow against an ally within 30 feet before Pharasma’s spiral claims them.',
    mechanicalContract: 'Trigger: ally within 30 ft would drop to 0 HP; ally remains at 1 HP, gains 40 temporary HP for 1 minute, and avoids increasing Dying.',
  },

  // SOUL ASPECT
  {
    id: 'relic-soul-m1-ghost-edge',
    aspect: 'soul',
    tier: 'minor-1',
    minLevel: 2,
    requiredConsecrationSites: 0,
    name: 'Spirit-Tethered Edge',
    actionCost: '1-action',
    frequency: 'once per 10 minutes',
    primitive: 'DamageDice',
    summary: 'Coat one held weapon or spell focus in faint Pharasmin silver-mist to strike incorporeal foes.',
    mechanicalContract: 'For 1 minute, strikes with the chosen weapon gain the Ghost Touch property and deal +1 spirit damage against undead.',
  },
  {
    id: 'relic-soul-m2-anchor-spirit',
    aspect: 'soul',
    tier: 'minor-2',
    minLevel: 5,
    requiredConsecrationSites: 1,
    name: 'Anchored Soul-Seal',
    actionCost: 'passive',
    frequency: 'always active while invested',
    primitive: 'FlatModifier',
    summary: 'The keepsake’s engraved Lastwall oath resists possession, fear, and soul-harvesting.',
    mechanicalContract: '+1 status bonus to Will saves against possession, death, and fear effects.',
  },
  {
    id: 'relic-soul-M1-spirit-rebuke',
    aspect: 'soul',
    tier: 'major-1',
    minLevel: 9,
    requiredConsecrationSites: 2,
    name: 'Ozem Spirit Rebuke',
    actionCost: '2-actions',
    frequency: 'once per hour',
    primitive: 'SaveActivity',
    summary: 'Unleash a resonant bell-chord of spirit energy that jolts corporeal and incorporeal foes alike.',
    mechanicalContract: '30-ft cone dealing 5d6 spirit damage (basic Will save against class/spell DC); undead that fail are Off-Guard until start of your next turn.',
  },
  {
    id: 'relic-soul-M2-ward-soul-tether',
    aspect: 'soul',
    tier: 'major-2',
    minLevel: 13,
    requiredConsecrationSites: 3,
    name: 'Soul-Warden’s Shroud',
    actionCost: 'passive',
    frequency: 'always active while invested',
    primitive: 'Resistance',
    summary: 'Your relic dampens soul-tearing strikes from daemons, wraiths, and liches.',
    mechanicalContract: 'Gain resistance 10 to void and spirit damage from unholy sources.',
  },
  {
    id: 'relic-soul-g-unshackle-vessel',
    aspect: 'soul',
    tier: 'grand',
    minLevel: 17,
    requiredConsecrationSites: 4,
    name: 'Unshackle the Bound',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'Counteract',
    summary: 'Shatter possession, domination, or soul-trap effects in a 30-foot emanation.',
    mechanicalContract: '30-ft emanation Counteract (rank 9) against possession, controlled, and death effects; hostile incorporeal undead take 8d6 spirit damage (basic Will).',
  },

  // LIGHT ASPECT
  {
    id: 'relic-light-m1-watchfire-beam',
    aspect: 'light',
    tier: 'minor-1',
    minLevel: 2,
    requiredConsecrationSites: 0,
    name: 'Watchfire Glare',
    actionCost: '1-action',
    frequency: 'once per 10 minutes',
    primitive: 'SaveActivity',
    summary: 'Flare your keepsake with clean lantern-gold light to cut Gravelands fog and dazzle undead.',
    mechanicalContract: 'Bright light 20 ft for 1 minute; one creature within 30 ft attempts Fortitude save (class/spell DC) or becomes Dazzled for 1 round (2 rounds if undead).',
  },
  {
    id: 'relic-light-m2-lantern-halo',
    aspect: 'light',
    tier: 'minor-2',
    minLevel: 5,
    requiredConsecrationSites: 1,
    name: 'Lantern Watch Halo',
    actionCost: 'passive',
    frequency: 'always active while invested',
    primitive: 'FlatModifier',
    summary: 'Steady amber luminescence exposes skulking shadows and bone-markers in dim light.',
    mechanicalContract: '+1 item/status bonus to Perception checks to Seek hidden creatures or hazards in dim light or darkness within 30 ft.',
  },
  {
    id: 'relic-light-M1-consecrated-flare',
    aspect: 'light',
    tier: 'major-1',
    minLevel: 9,
    requiredConsecrationSites: 2,
    name: 'Dawn-Lance Flare',
    actionCost: '2-actions',
    frequency: 'once per hour',
    primitive: 'SaveActivity',
    summary: 'Fire a piercing beam of consecrated light that sears undead and reveals invisible stalkers.',
    mechanicalContract: '60-ft line dealing 6d6 vitality/fire damage to undead (basic Reflex); creatures that fail cannot benefit from Concealed/Invisible for 1 round.',
  },
  {
    id: 'relic-light-M2-pierce-shroud',
    aspect: 'light',
    tier: 'major-2',
    minLevel: 13,
    requiredConsecrationSites: 3,
    name: 'Break the Tyrant’s Shroud',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'Counteract',
    summary: 'Dispel magical darkness, shadow zones, and necrotic fog across a wide battlefield.',
    mechanicalContract: '30-ft emanation Counteract (rank = ceil(level/2)) targeting darkness and shadow-concealment effects; leaves bright light for 10 minutes.',
  },
  {
    id: 'relic-light-g-sunburst-vigil',
    aspect: 'light',
    tier: 'grand',
    minLevel: 17,
    requiredConsecrationSites: 4,
    name: 'Beacon of Reclaimed Vigil',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'SustainedAura',
    summary: 'Blaze with consecrated starfire that sears Gallowspire’s defenders and rallies allies.',
    mechanicalContract: '30-ft aura for 1 minute: undead starting turns inside take 4d6 vitality damage (basic Fortitude) and lose light-blindness immunity; allies gain +1 status bonus to saves.',
  },

  // SHADOW ASPECT
  {
    id: 'relic-shadow-m1-ash-cloak',
    aspect: 'shadow',
    tier: 'minor-1',
    minLevel: 2,
    requiredConsecrationSites: 0,
    name: 'Ash-Mist Cloak',
    actionCost: '1-action',
    frequency: 'once per hour',
    primitive: 'FlatModifier',
    summary: 'Draw Ustalavic fog tightly around your silhouette to slip past patrols and scouts.',
    mechanicalContract: 'For 1 minute, gain +1 status bonus to Stealth checks and Concealed while in dim light or fog.',
  },
  {
    id: 'relic-shadow-m2-dusk-step',
    aspect: 'shadow',
    tier: 'minor-2',
    minLevel: 5,
    requiredConsecrationSites: 1,
    name: 'Duskwalker’s Step',
    actionCost: '1-action',
    frequency: 'once per 10 minutes',
    primitive: 'FlatModifier',
    summary: 'Glide smoothly over rubble, gravesoil, and mud without slowing.',
    mechanicalContract: 'Stride up to Speed ignoring nonmagical difficult terrain and gaining +2 circumstance bonus to AC against reactions triggered by this movement.',
  },
  {
    id: 'relic-shadow-M1-snuff-scent',
    aspect: 'shadow',
    tier: 'major-1',
    minLevel: 9,
    requiredConsecrationSites: 2,
    name: 'Veil Against Lifesense',
    actionCost: '1-action',
    frequency: 'once per hour',
    primitive: 'Resistance',
    summary: 'Mask your heartbeat and living warmth from undead lifesense and daemon hunters.',
    mechanicalContract: 'For 10 minutes, undetectable by imprecise lifesense/scent while Sneaking; gain resistance 5 to cold and void damage.',
  },
  {
    id: 'relic-shadow-M2-umbral-riposte',
    aspect: 'shadow',
    tier: 'major-2',
    minLevel: 13,
    requiredConsecrationSites: 3,
    name: 'Umbral Counter-Step',
    actionCost: 'reaction',
    frequency: 'once per 10 minutes',
    primitive: 'SaveActivity',
    summary: 'Dissolve into mist as an enemy misses you, repositioning cleanly into a flanking lane.',
    mechanicalContract: 'Trigger: enemy misses you with a Strike; Step up to 10 ft and target becomes Off-Guard to your next Strike before end of your next turn.',
  },
  {
    id: 'relic-shadow-g-phantom-vanguard',
    aspect: 'shadow',
    tier: 'grand',
    minLevel: 17,
    requiredConsecrationSites: 4,
    name: 'Shroud of the Silent Watch',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'SustainedAura',
    summary: 'Wrap your entire squad in protective twilight that blunts area barrages.',
    mechanicalContract: '20-ft aura for 1 minute: allies gain Concealed against ranged attacks beyond 15 ft and resistance 10 to void and cold damage.',
  },

  // DEATH ASPECT (Pharasmin Judgment)
  {
    id: 'relic-death-m1-spiral-mark',
    aspect: 'death',
    tier: 'minor-1',
    minLevel: 2,
    requiredConsecrationSites: 0,
    name: 'Spiral of Final Rest',
    actionCost: '1-action',
    frequency: 'once per 10 minutes',
    primitive: 'DamageDice',
    summary: 'Pronounce a Pharasmin funeral verdict against one undead foe.',
    mechanicalContract: 'Designate one undead within 60 ft; your next successful Strike or spell deals +1d6 extra vitality damage (scales to +2d6 at L9, +3d6 at L17).',
  },
  {
    id: 'relic-death-m2-grave-ward',
    aspect: 'death',
    tier: 'minor-2',
    minLevel: 5,
    requiredConsecrationSites: 1,
    name: 'Funerary Equilibrium',
    actionCost: 'passive',
    frequency: 'always active while invested',
    primitive: 'Resistance',
    summary: 'Pharasmin wards turn aside chilling touch and necrotic decay.',
    mechanicalContract: 'Gain resistance equal to half your level (minimum 2) to void damage.',
  },
  {
    id: 'relic-death-M1-sever-tether',
    aspect: 'death',
    tier: 'major-1',
    minLevel: 9,
    requiredConsecrationSites: 2,
    name: 'Sever Necrotic Tether',
    actionCost: '2-actions',
    frequency: 'once per hour',
    primitive: 'SaveActivity',
    summary: 'Disrupt undead regeneration, fast healing, or minion control links.',
    mechanicalContract: 'Target undead within 60 ft attempts Fortitude save (class/spell DC); on failure, loses fast healing/regeneration for 2 rounds and becomes Enfeebled 1.',
  },
  {
    id: 'relic-death-M2-doom-counter',
    aspect: 'death',
    tier: 'major-2',
    minLevel: 13,
    requiredConsecrationSites: 3,
    name: 'Judgment of the Boneyard',
    actionCost: 'reaction',
    frequency: 'once per hour',
    primitive: 'Counteract',
    summary: 'Challenge an enemy’s death-trait spell or necromantic command as it is cast.',
    mechanicalContract: 'Trigger: enemy within 60 ft casts a death or necromancy-undead effect; Counteract check (rank = ceil(level/2)).',
  },
  {
    id: 'relic-death-g-final-sentence',
    aspect: 'death',
    tier: 'grand',
    minLevel: 17,
    requiredConsecrationSites: 4,
    name: 'Pharasma’s Final Sentence',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'SaveActivity',
    summary: 'Call down an unmistakable bell-toll verdict against an undead boss or daemon general.',
    mechanicalContract: 'Target within 60 ft takes 12d6 vitality/spirit damage (basic Fortitude); on failure, also Doomed 1 and loses void healing for 1 minute.',
  },

  // METAL ASPECT (Silvered Crusader Steel)
  {
    id: 'relic-metal-m1-silver-sheen',
    aspect: 'metal',
    tier: 'minor-1',
    minLevel: 2,
    requiredConsecrationSites: 0,
    name: 'Crusader’s Silver Sheen',
    actionCost: '1-action',
    frequency: 'once per 10 minutes',
    primitive: 'DamageDice',
    summary: 'Coat one weapon in shimmering consecrated silver to pierce werewolf and vampire defenses.',
    mechanicalContract: 'For 1 minute, weapon counts as Silver and Cold Iron for weaknesses/resistances and gains +1 status bonus to damage vs undead/fiends/werecreatures.',
  },
  {
    id: 'relic-metal-m2-bulwark-rivet',
    aspect: 'metal',
    tier: 'minor-2',
    minLevel: 5,
    requiredConsecrationSites: 1,
    name: 'Lastwall Bulwark Plate',
    actionCost: 'reaction',
    frequency: 'once per 10 minutes',
    primitive: 'Resistance',
    summary: 'Harden your armor or shield for a split second against bone-shattering impacts.',
    mechanicalContract: 'Trigger: you take physical damage; gain resistance equal to your level to that triggering Strike (stacks with Shield Block hardness after block).',
  },
  {
    id: 'relic-metal-M1-sunder-curse',
    aspect: 'metal',
    tier: 'major-1',
    minLevel: 9,
    requiredConsecrationSites: 2,
    name: 'Iron-Oath Sunder',
    actionCost: '2-actions',
    frequency: 'once per hour',
    primitive: 'DamageDice',
    summary: 'Deliver a ringing steel strike that cracks skeletal armor and graveknight plate.',
    mechanicalContract: 'Make one Strike ignoring up to 10 physical resistance; on hit, target’s AC takes a -1 status penalty until end of your next turn.',
  },
  {
    id: 'relic-metal-M2-forged-aegis',
    aspect: 'metal',
    tier: 'major-2',
    minLevel: 13,
    requiredConsecrationSites: 3,
    name: 'Aegis of the Silver Wall',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'SustainedAura',
    summary: 'Ring your allies in hovering silver shield-sigils that blunt melee and breath attacks.',
    mechanicalContract: '15-ft aura for 1 minute granting allies +1 status bonus to AC and resistance 5 to slashing and piercing damage.',
  },
  {
    id: 'relic-metal-g-ozem-bastion',
    aspect: 'metal',
    tier: 'grand',
    minLevel: 17,
    requiredConsecrationSites: 4,
    name: 'Unbreakable Steel of Ozem',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'Resistance',
    summary: 'Invoke the full forged legacy of Vigil’s ramparts against mythic assault.',
    mechanicalContract: 'For 1 minute, gain resistance 15 to all physical damage and your Strikes bypass all non-deific material resistances while counting as Silver, Cold Iron, and Holy.',
  },
];

const VALID_ASPECTS = new Set<CrusaderRelicAspectId>(['life', 'soul', 'light', 'shadow', 'death', 'metal']);
const VALID_FORMS = new Set<KeepsakeFormId>([
  'sword-pommel',
  'lantern-charm',
  'phylactery-locket',
  'shield-boss',
  'pharasmin-censer',
]);
const VALID_MORALES = new Set<BastionMoraleState>(['Strained', 'Steadfast', 'Defiant']);
const VALID_SITES = new Set<ConsecrationSiteId>(CONSECRATION_SITES.map((s) => s.id));
const VALID_UPGRADES = new Set<BastionUpgradeId>([
  'silvered-lanterns',
  'consecrated-forge',
  'pharasmin-infirmary',
  'scout-stables',
]);
const VALID_FACTIONS: readonly AshesFactionId[] = [
  'knights-of-lastwall',
  'ustalav-palatine-council',
  'church-of-pharasma',
  'shudderwood-packs',
];

export function createInitialAshesState(): AshesApState {
  return {
    schemaVersion: 1,
    ashLinePressure: 2,
    breachActive: false,
    breachDefensesSurvived: 0,
    bastionMorale: 'Strained',
    consecratedSites: [],
    bastionUpgrades: [],
    characterRelics: {},
    factionStandings: {
      'knights-of-lastwall': 2,
      'ustalav-palatine-council': 0,
      'church-of-pharasma': 1,
      'shudderwood-packs': 0,
    },
    chronicleLog: ['Lantern Watch muster opened at Shrouded Border pressure (2/6).'],
  };
}

export function isValidAshesState(raw: unknown): raw is AshesApState {
  if (!raw || typeof raw !== 'object') return false;
  const s = raw as Partial<AshesApState>;
  if (s.schemaVersion !== 1) return false;
  if (typeof s.ashLinePressure !== 'number' || !Number.isInteger(s.ashLinePressure) || s.ashLinePressure < 0 || s.ashLinePressure > 6) {
    return false;
  }
  if (typeof s.breachActive !== 'boolean') return false;
  if (typeof s.breachDefensesSurvived !== 'number' || s.breachDefensesSurvived < 0) return false;
  if (!s.bastionMorale || !VALID_MORALES.has(s.bastionMorale)) return false;
  if (!Array.isArray(s.consecratedSites) || !s.consecratedSites.every((id) => VALID_SITES.has(id as ConsecrationSiteId))) {
    return false;
  }
  if (!Array.isArray(s.bastionUpgrades) || !s.bastionUpgrades.every((id) => VALID_UPGRADES.has(id as BastionUpgradeId))) {
    return false;
  }
  if (!s.characterRelics || typeof s.characterRelics !== 'object') return false;
  for (const rec of Object.values(s.characterRelics)) {
    if (!rec || typeof rec !== 'object') return false;
    if (typeof rec.characterId !== 'string' || !rec.characterId.trim()) return false;
    if (!VALID_FORMS.has(rec.keepsakeForm)) return false;
    if (rec.primaryAspect !== null && !VALID_ASPECTS.has(rec.primaryAspect)) return false;
    if (rec.secondaryAspect !== null && !VALID_ASPECTS.has(rec.secondaryAspect)) return false;
    if (!Array.isArray(rec.awakenedGiftIds)) return false;
    if (typeof rec.capstoneFlareUsedToday !== 'boolean') return false;
  }
  if (!s.factionStandings || typeof s.factionStandings !== 'object') return false;
  for (const factionId of VALID_FACTIONS) {
    if (typeof s.factionStandings[factionId] !== 'number') return false;
  }
  if (!Array.isArray(s.chronicleLog)) return false;
  return true;
}

export function describePressureBand(pressure: number): string {
  if (pressure <= 1) return 'Clear Watch';
  if (pressure <= 3) return 'Shrouded Border';
  if (pressure <= 5) return 'Besieged Perimeter';
  return 'Ash-Storm Breach';
}

function deriveMorale(sitesCount: number, upgradesCount: number, pressure: number): BastionMoraleState {
  if (pressure >= 5) return 'Strained';
  if (sitesCount >= 3 || (sitesCount >= 2 && upgradesCount >= 2 && pressure <= 2)) return 'Defiant';
  if (sitesCount >= 1 || upgradesCount >= 1 || pressure <= 2) return 'Steadfast';
  return 'Strained';
}

export const bastionVigilanceSubsystem: AdventurePathSubsystem<AshesApState, BastionVigilanceAction> = {
  id: 'bastion-vigilance-and-consecration',
  name: 'Bastion Vigilance & Consecration',
  description:
    'Tracks Ash-Line Pressure (0-6), Lantern Watch morale, bastion upgrades, regional faction trust, and the five Consecrated Reliquary Sites that weaken Gallowspire’s wards.',

  validateAction(state, action) {
    if (action.type === 'adjust-pressure') {
      if (!Number.isInteger(action.delta) || action.delta === 0) {
        return { ok: false, reason: 'Pressure delta must be a non-zero integer.' };
      }
      return { ok: true };
    }
    if (action.type === 'resolve-breach-defense') {
      if (!state.breachActive) {
        return { ok: false, reason: 'No active Ash-Storm Breach defense is pending.' };
      }
      return { ok: true };
    }
    if (action.type === 'consecrate-site') {
      if (!VALID_SITES.has(action.siteId)) {
        return { ok: false, reason: `Unknown consecration site "${action.siteId}".` };
      }
      if (state.consecratedSites.includes(action.siteId)) {
        return { ok: false, reason: `Consecration site "${action.siteId}" is already purified.` };
      }
      return { ok: true };
    }
    if (action.type === 'install-upgrade') {
      if (!VALID_UPGRADES.has(action.upgradeId)) {
        return { ok: false, reason: `Unknown bastion upgrade "${action.upgradeId}".` };
      }
      if (state.bastionUpgrades.includes(action.upgradeId)) {
        return { ok: false, reason: `Bastion upgrade "${action.upgradeId}" is already installed.` };
      }
      return { ok: true };
    }
    if (action.type === 'adjust-faction-standing') {
      if (!VALID_FACTIONS.includes(action.factionId)) {
        return { ok: false, reason: `Unknown Ashes faction "${action.factionId}".` };
      }
      return { ok: true };
    }
    return { ok: false, reason: 'Unsupported Bastion Vigilance action.' };
  },

  applyAction(state, action) {
    if (action.type === 'adjust-pressure') {
      const nextPressure = Math.max(0, Math.min(6, state.ashLinePressure + action.delta));
      const triggersBreach = nextPressure === 6;
      const nextMorale = deriveMorale(state.consecratedSites.length, state.bastionUpgrades.length, nextPressure);
      const logEntry = `Ash-Line Pressure ${action.delta > 0 ? '+' : ''}${action.delta} -> ${nextPressure}/6 (${describePressureBand(nextPressure)}): ${action.reason}`;
      return {
        ok: true,
        state: {
          ...state,
          ashLinePressure: nextPressure,
          breachActive: state.breachActive || triggersBreach,
          bastionMorale: nextMorale,
          chronicleLog: [...state.chronicleLog, logEntry],
        },
        logEntry,
        worldFlagsAdded: triggersBreach ? ['ashes_breach_active'] : [],
      };
    }

    if (action.type === 'resolve-breach-defense') {
      if (!state.breachActive) {
        return { ok: false, state, reason: 'No active Ash-Storm Breach to resolve.' };
      }
      // Surviving drops Pressure cleanly back to 3 so the campaign never soft-locks.
      const nextPressure = action.survived ? 3 : 4;
      const nextMorale = action.survived ? 'Steadfast' : 'Strained';
      const logEntry = action.survived
        ? 'Lantern Watch repelled the Ash-Storm Breach; Ash-Line Pressure drops to 3/6.'
        : 'Lantern Watch fell back to the inner chapel; Ash-Line Pressure eases to 4/6 while wards are rebuilt.';
      return {
        ok: true,
        state: {
          ...state,
          ashLinePressure: nextPressure,
          breachActive: false,
          breachDefensesSurvived: state.breachDefensesSurvived + (action.survived ? 1 : 0),
          bastionMorale: nextMorale,
          chronicleLog: [...state.chronicleLog, logEntry],
        },
        logEntry,
        worldFlagsAdded: action.survived ? ['ashes_breach_repelled'] : [],
      };
    }

    if (action.type === 'consecrate-site') {
      const site = CONSECRATION_SITES.find((s) => s.id === action.siteId);
      if (!site || state.consecratedSites.includes(action.siteId)) {
        return { ok: false, state, reason: `Cannot consecrate site "${action.siteId}".` };
      }
      const nextSites = [...state.consecratedSites, action.siteId];
      const nextPressure = Math.max(0, state.ashLinePressure - 1);
      const nextMorale = deriveMorale(nextSites.length, state.bastionUpgrades.length, nextPressure);
      const logEntry = `Consecrated ${site.title} (${nextSites.length}/5 sites). Ash-Line Pressure eases to ${nextPressure}/6.`;
      return {
        ok: true,
        state: {
          ...state,
          ashLinePressure: nextPressure,
          bastionMorale: nextMorale,
          consecratedSites: nextSites,
          chronicleLog: [...state.chronicleLog, logEntry],
        },
        logEntry,
        worldFlagsAdded: [site.worldFlag],
      };
    }

    if (action.type === 'install-upgrade') {
      if (!VALID_UPGRADES.has(action.upgradeId) || state.bastionUpgrades.includes(action.upgradeId)) {
        return { ok: false, state, reason: `Cannot install upgrade "${action.upgradeId}".` };
      }
      const nextUpgrades = [...state.bastionUpgrades, action.upgradeId];
      const nextMorale = deriveMorale(state.consecratedSites.length, nextUpgrades.length, state.ashLinePressure);
      const logEntry = `Installed Lantern Watch upgrade: ${action.upgradeId}.`;
      return {
        ok: true,
        state: {
          ...state,
          bastionUpgrades: nextUpgrades,
          bastionMorale: nextMorale,
          chronicleLog: [...state.chronicleLog, logEntry],
        },
        logEntry,
        worldFlagsAdded: [`ashes_upgrade_${action.upgradeId.replace(/-/g, '_')}`],
      };
    }

    if (action.type === 'adjust-faction-standing') {
      if (!VALID_FACTIONS.includes(action.factionId)) {
        return { ok: false, state, reason: `Unknown faction "${action.factionId}".` };
      }
      const current = state.factionStandings[action.factionId] ?? 0;
      const nextStanding = Math.max(-5, Math.min(10, current + action.delta));
      const logEntry = `${action.factionId} standing ${action.delta >= 0 ? '+' : ''}${action.delta} -> ${nextStanding}: ${action.reason}`;
      return {
        ok: true,
        state: {
          ...state,
          factionStandings: {
            ...state.factionStandings,
            [action.factionId]: nextStanding,
          },
          chronicleLog: [...state.chronicleLog, logEntry],
        },
        logEntry,
      };
    }

    return { ok: false, state, reason: 'Unsupported Bastion Vigilance action.' };
  },

  summarize(state) {
    return [
      { label: 'Ash-Line Pressure', value: `${state.ashLinePressure}/6 (${describePressureBand(state.ashLinePressure)})` },
      { label: 'Lantern Watch Morale', value: state.bastionMorale },
      { label: 'Consecrated Sites', value: `${state.consecratedSites.length}/5` },
      { label: 'Bastion Upgrades', value: `${state.bastionUpgrades.length}/4` },
    ];
  },
};

export const crusaderRelicSubsystem: AdventurePathSubsystem<AshesApState, CrusaderRelicAction> = {
  id: 'reforged-crusader-relics',
  name: 'Reforged Crusader Relics',
  description:
    'Tracks each hero’s salvaged Lastwall keepsake, Aspect bindings, milestone-gated PF2e Relic Gifts (Minor -> Major -> Grand), and Level 20 Consecrated Flare.',

  validateAction(state, action) {
    if (action.type === 'inherit-keepsake') {
      if (!action.characterId.trim() || !action.keepsakeName.trim()) {
        return { ok: false, reason: 'Character ID and keepsake name are required.' };
      }
      if (!VALID_FORMS.has(action.keepsakeForm)) {
        return { ok: false, reason: `Invalid keepsake form "${action.keepsakeForm}".` };
      }
      if (state.characterRelics[action.characterId]) {
        return { ok: false, reason: `Character "${action.characterId}" already carries a bonded keepsake.` };
      }
      return { ok: true };
    }

    if (action.type === 'awaken-primary-aspect') {
      const rec = state.characterRelics[action.characterId];
      if (!rec) return { ok: false, reason: 'Character must inherit a dormant keepsake before awakening an Aspect.' };
      if (rec.primaryAspect) return { ok: false, reason: 'Primary Relic Aspect is already awakened.' };
      if (!action.milestoneConfirmed || action.characterLevel < 2) {
        return { ok: false, reason: 'Primary Aspect awakening requires Session 0 completion and character level 2+.' };
      }
      if (!VALID_ASPECTS.has(action.aspect)) return { ok: false, reason: `Invalid Relic Aspect "${action.aspect}".` };
      return { ok: true };
    }

    if (action.type === 'awaken-secondary-aspect') {
      const rec = state.characterRelics[action.characterId];
      if (!rec || !rec.primaryAspect) {
        return { ok: false, reason: 'Primary Relic Aspect must be awakened before choosing a Secondary Aspect.' };
      }
      if (rec.secondaryAspect) return { ok: false, reason: 'Secondary Relic Aspect is already awakened.' };
      if (action.aspect === rec.primaryAspect) {
        return { ok: false, reason: 'Secondary Aspect must differ from the Primary Aspect.' };
      }
      if (!action.milestoneConfirmed || action.characterLevel < 9 || state.consecratedSites.length < 2) {
        return {
          ok: false,
          reason: 'Secondary Aspect requires Level 9+, Crossing the Ash-Mark milestone, and at least 2 Consecrated Sites.',
        };
      }
      return { ok: true };
    }

    if (action.type === 'awaken-gift') {
      const rec = state.characterRelics[action.characterId];
      if (!rec || !rec.primaryAspect) return { ok: false, reason: 'Awaken a Primary Aspect before binding Relic Gifts.' };
      const gift = CRUSADER_RELIC_GIFTS.find((g) => g.id === action.giftId);
      if (!gift) return { ok: false, reason: `Unknown Relic Gift "${action.giftId}".` };
      if (rec.awakenedGiftIds.includes(gift.id)) return { ok: false, reason: `Gift "${gift.name}" is already awakened.` };
      const allowedAspects = [rec.primaryAspect, ...(rec.secondaryAspect ? [rec.secondaryAspect] : [])];
      if (!allowedAspects.includes(gift.aspect)) {
        return { ok: false, reason: `Gift "${gift.name}" belongs to Aspect "${gift.aspect}", which is not bonded to this Relic.` };
      }
      if (action.characterLevel < gift.minLevel) {
        return { ok: false, reason: `Gift "${gift.name}" requires character level ${gift.minLevel}+.` };
      }
      if (state.consecratedSites.length < gift.requiredConsecrationSites) {
        return {
          ok: false,
          reason: `Gift "${gift.name}" requires at least ${gift.requiredConsecrationSites} Consecrated Reliquary Site(s).`,
        };
      }
      return { ok: true };
    }

    if (action.type === 'activate-capstone-flare') {
      const rec = state.characterRelics[action.characterId];
      if (!rec) return { ok: false, reason: 'Character has no bonded Relic.' };
      if (action.characterLevel < 20) return { ok: false, reason: 'Consecrated Flare requires Level 20.' };
      if (state.consecratedSites.length < 1) {
        return { ok: false, reason: 'Consecrated Flare requires at least one Consecrated Reliquary Site.' };
      }
      if (rec.capstoneFlareUsedToday) return { ok: false, reason: 'Consecrated Flare has already been expended today.' };
      return { ok: true };
    }

    if (action.type === 'reset-daily-relics') return { ok: true };
    return { ok: false, reason: 'Unsupported Crusader Relic action.' };
  },

  applyAction(state, action, campaign) {
    const check = this.validateAction?.(state, action, campaign);
    if (check && !check.ok) {
      return { ok: false, state, reason: check.reason };
    }

    if (action.type === 'inherit-keepsake') {
      const record: CharacterRelicRecord = {
        characterId: action.characterId,
        keepsakeForm: action.keepsakeForm,
        keepsakeName: action.keepsakeName,
        primaryAspect: null,
        secondaryAspect: null,
        awakenedGiftIds: [],
        capstoneFlareUsedToday: false,
      };
      const logEntry = `${action.characterId} inherited dormant Lastwall keepsake "${action.keepsakeName}" (${action.keepsakeForm}).`;
      return {
        ok: true,
        state: {
          ...state,
          characterRelics: { ...state.characterRelics, [action.characterId]: record },
          chronicleLog: [...state.chronicleLog, logEntry],
        },
        logEntry,
        worldFlagsAdded: ['ashes_relic_keepsake_inherited'],
      };
    }

    if (action.type === 'awaken-primary-aspect') {
      const current = state.characterRelics[action.characterId]!;
      const starterGift = CRUSADER_RELIC_GIFTS.find((g) => g.aspect === action.aspect && g.tier === 'minor-1');
      const nextRecord: CharacterRelicRecord = {
        ...current,
        primaryAspect: action.aspect,
        awakenedGiftIds: starterGift ? [...current.awakenedGiftIds, starterGift.id] : current.awakenedGiftIds,
      };
      const logEntry = `${current.keepsakeName} awakened Primary Aspect "${action.aspect}"${starterGift ? ` (${starterGift.name})` : ''}.`;
      return {
        ok: true,
        state: {
          ...state,
          characterRelics: { ...state.characterRelics, [action.characterId]: nextRecord },
          chronicleLog: [...state.chronicleLog, logEntry],
        },
        logEntry,
        worldFlagsAdded: ['ashes_relic_primary_awakened'],
      };
    }

    if (action.type === 'awaken-secondary-aspect') {
      const current = state.characterRelics[action.characterId]!;
      const nextRecord: CharacterRelicRecord = {
        ...current,
        secondaryAspect: action.aspect,
      };
      const logEntry = `${current.keepsakeName} awakened Secondary Aspect "${action.aspect}" at the Ash-Mark.`;
      return {
        ok: true,
        state: {
          ...state,
          characterRelics: { ...state.characterRelics, [action.characterId]: nextRecord },
          chronicleLog: [...state.chronicleLog, logEntry],
        },
        logEntry,
        worldFlagsAdded: ['ashes_relic_tier_l9'],
      };
    }

    if (action.type === 'awaken-gift') {
      const current = state.characterRelics[action.characterId]!;
      const gift = CRUSADER_RELIC_GIFTS.find((g) => g.id === action.giftId)!;
      const nextRecord: CharacterRelicRecord = {
        ...current,
        awakenedGiftIds: [...current.awakenedGiftIds, gift.id],
      };
      const logEntry = `${current.keepsakeName} awakened ${gift.tier} Gift: ${gift.name}.`;
      return {
        ok: true,
        state: {
          ...state,
          characterRelics: { ...state.characterRelics, [action.characterId]: nextRecord },
          chronicleLog: [...state.chronicleLog, logEntry],
        },
        logEntry,
      };
    }

    if (action.type === 'activate-capstone-flare') {
      const current = state.characterRelics[action.characterId]!;
      const nextRecord: CharacterRelicRecord = {
        ...current,
        capstoneFlareUsedToday: true,
      };
      const logEntry = `${current.keepsakeName} unleashed Consecrated Flare (powered by ${state.consecratedSites.length}/5 Consecrated Sites).`;
      return {
        ok: true,
        state: {
          ...state,
          characterRelics: { ...state.characterRelics, [action.characterId]: nextRecord },
          chronicleLog: [...state.chronicleLog, logEntry],
        },
        logEntry,
        worldFlagsAdded: ['ashes_relic_capstone_l20'],
      };
    }

    if (action.type === 'reset-daily-relics') {
      const updated: Record<string, CharacterRelicRecord> = {};
      for (const [id, rec] of Object.entries(state.characterRelics)) {
        updated[id] = { ...rec, capstoneFlareUsedToday: false };
      }
      return {
        ok: true,
        state: { ...state, characterRelics: updated },
        logEntry: 'Daily Reforged Crusader Relic activations refreshed after Daily Preparations.',
      };
    }

    return { ok: false, state, reason: 'Unsupported Crusader Relic action.' };
  },

  summarize(state) {
    const relics = Object.values(state.characterRelics);
    const totalGifts = relics.reduce((sum, r) => sum + r.awakenedGiftIds.length, 0);
    return [
      { label: 'Bonded Relics', value: String(relics.length) },
      { label: 'Awakened Gifts', value: String(totalGifts) },
      { label: 'Consecration Tier', value: `${state.consecratedSites.length}/5 Sites` },
    ];
  },
};
