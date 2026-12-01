import { CampaignActPlan, WorldFlagMetadata } from '../types/pf2e';
import { FULLBODY_TOKEN_ASSETS } from './tokenAssets';

/**
 * Multi-Act Pathfinder Society Campaign Roadmap for "Chronicles of the Starstone Echoes".
 * Chapter 1 is wired to the built-in Session 1 module; Chapters 2–8 automatically bind
 * when matching SessionModule JSON files are imported into the campaign.
 */
export const STARSTONE_ECHOES_ROADMAP: CampaignActPlan[] = [
  {
    actNumber: 1,
    title: 'Act I · Echoes of the Starstone',
    levelBand: 'Levels 1–2',
    region: 'Absalom & The Cairnlands',
    summary:
      'Four Pathfinder initiates complete their Confirmation across Absalom and uncover an Aspis Consortium operation tapping a First Age Starstone resonance relay beneath Siege Tower Seven.',
    chapters: [
      {
        chapterNumber: 1,
        sessionNumber: 1,
        title: 'The Siege-Tower Calibration',
        levelRange: { min: 1, max: 2 },
        region: 'Absalom · Grand Lodge & Cairnlands',
        ventureCaptain: 'Venture-Captain Ambrus Valsin',
        premise:
          'Pass Marcos Farabellus’s readiness drill, follow five Confirmation leads across Absalom, survive the Cairnlands Causeway ambush, and breach Siege Tower Seven.',
        continuityHooks: [
          'Determines how the Resonance Core is handled (Grand Archive, Vigilant Seal, or Horizon Hunters).',
          'Establishes standing with Venture-Captain Valsin, the Three Deans, and Archivist Tessa Vane.',
        ],
        linkedSessionId: 'session-01-siege-tower-calibration',
      },
      {
        chapterNumber: 2,
        sessionNumber: 2,
        title: 'The Alkenstar Ledger',
        levelRange: { min: 1, max: 2 },
        region: 'Absalom · The Puddles & Clockwork Quarter',
        ventureCaptain: 'Venture-Captain Ambrus Valsin',
        premise:
          'Follow the pyrite-wax seals and shipping manifests recovered from Factor Korvyn to a covert Aspis transfer house before the Consortium erases its paper trail.',
        continuityHooks: [
          'Uses leads from Factor Korvyn’s interrogation and any unvisited Puddles Dock or Precipice Courier threads.',
          'Prepares the party for their Level 2 promotion and Inner Sea departure.',
        ],
      },
    ],
  },
  {
    actNumber: 2,
    title: 'Act II · Fractures of the Inner Sea',
    levelBand: 'Levels 2–3',
    region: 'Isle of Kortos & The Inner Sea',
    summary:
      'Armed with the harmonic bearings from Tower Seven, the newly confirmed squad travels beyond Absalom’s walls to locate the second and third Starstone listening relays.',
    chapters: [
      {
        chapterNumber: 3,
        sessionNumber: 3,
        title: 'Shadows Over Diobel',
        levelRange: { min: 2, max: 3 },
        region: 'Diobel · Western Coast of Kortos',
        ventureCaptain: 'Venture-Captain Calisro Benarry',
        premise:
          'Navigate Diobel’s oyster-baron docks and smuggling coves to intercept a Consortium salvage vessel hauling an Azlanti tuning prism.',
        continuityHooks: [
          'Echoes Horizon Hunters or Grand Archive protocols chosen at the close of Session 1.',
          'Introduces maritime boarding hazards and Kortos Lodge contacts.',
        ],
      },
      {
        chapterNumber: 4,
        sessionNumber: 4,
        title: 'The Sunken Beacon of Aroden’s Arch',
        levelRange: { min: 2, max: 3 },
        region: 'Inner Sea · Ruins of the Arch of Aroden',
        ventureCaptain: 'Venture-Captain Calisro Benarry',
        premise:
          'Descend into a half-submerged First Age signal tower as rising tides and ancient clockwork guardians threaten to collapse the vault.',
        continuityHooks: [
          'Rewards Azlanti rubric rubbings from Kreighton Shaine and Tessa Vane’s archival ciphers.',
        ],
      },
    ],
  },
  {
    actNumber: 3,
    title: 'Act III · The Azlanti Vaults',
    levelBand: 'Levels 3–4',
    region: 'The Mana Wastes & Osirion',
    summary:
      'The trail of pyrite-sealed coin leads straight into Alkenstar’s clockwork foundries and the sun-scorched listening spires of Sothis.',
    chapters: [
      {
        chapterNumber: 5,
        sessionNumber: 5,
        title: 'Gears of the Gunworks',
        levelRange: { min: 3, max: 4 },
        region: 'Alkenstar · Grand Duchy of the Mana Wastes',
        ventureCaptain: 'Venture-Captain Stella Fane',
        premise:
          'Unmask the mysterious split-astrolabe financier funding the Aspis expeditions amid Alkenstar’s black-powder guilds and dead-magic canyons.',
        continuityHooks: [
          'Directly pays off the Alkenstar Pyrite Seal foreshadowing seed from Session 1.',
        ],
      },
      {
        chapterNumber: 6,
        sessionNumber: 6,
        title: 'The Sothis Resonance Spire',
        levelRange: { min: 3, max: 4 },
        region: 'Osirion · Sothis & The Sphinx River',
        ventureCaptain: 'Venture-Captain Norden Balentiir',
        premise:
          'Coordinate with Osirian scholars to stabilize an awakening Azlanti obelisk before a coordinated Consortium strike team drains its harmonic matrix.',
        continuityHooks: [
          'Tests faction alliances built across Grand Archive, Vigilant Seal, and Horizon Hunters.',
        ],
      },
    ],
  },
  {
    actNumber: 4,
    title: 'Act IV · The Starstone Convergence',
    levelBand: 'Levels 4–5',
    region: 'Absalom · The Vault of Keys & Under-City',
    summary:
      'All harmonic vectors converge back beneath Absalom as the awakened Azlanti relay network reverberates with the Starstone itself.',
    chapters: [
      {
        chapterNumber: 7,
        sessionNumber: 7,
        title: 'Siege of the Vault of Keys',
        levelRange: { min: 4, max: 5 },
        region: 'Absalom · Grand Lodge Deep Reliquary',
        ventureCaptain: 'Venture-Captain Ambrus Valsin',
        premise:
          'Defend Skyreach and the Vault of Keys when the split-astrolabe cabal attempts to hijack the Grand Lodge’s own First Age relays.',
        continuityHooks: [
          'Allied Deans, Tessa Vane, and Dalen Korr rally to your squad’s side based on past standing.',
        ],
      },
      {
        chapterNumber: 8,
        sessionNumber: 8,
        title: 'Crown of the First Age',
        levelRange: { min: 4, max: 5 },
        region: 'Absalom · Starstone Echo Chamber',
        ventureCaptain: 'The Decemvirate & Three Deans',
        premise:
          'Enter the ancient harmonic nexus beneath the Starstone chasm, confront the mastermind behind the Echoes, and determine the fate of the Azlanti network.',
        continuityHooks: [
          'Resolves every surviving foreshadowing seed and seals your squad’s saga in the Pathfinder Chronicles.',
        ],
      },
    ],
  },
];

/**
 * Human-readable chronicle registry mapping internal worldFlags to player-facing
 * consequence entries, NPC attitude adjustments, and future campaign ripple notes.
 */
export const WORLD_FLAG_CATALOG: Record<string, WorldFlagMetadata> = {
  valsin_impressed: {
    flag: 'valsin_impressed',
    title: 'Venture-Captain Valsin’s Commendation',
    category: 'alliance',
    summary: 'Your squad’s candid introduction earned Ambrus Valsin’s personal endorsement in your Confirmation dossier.',
    rippleEffect: 'Valsin grants priority dispatch access and warmer introductions to Venture-Captains across the Inner Sea.',
    npcUpdates: [
      {
        npcId: 'npc-ambrus-valsin',
        newAttitude: 'Helpful',
        note: 'Impressed by the squad’s discipline and candor during Confirmation.',
      },
    ],
  },
  valsin_worry_spotted: {
    flag: 'valsin_worry_spotted',
    title: 'Spotted the Sealed Cairnlands Dispatch',
    category: 'intel',
    summary: 'You noticed Valsin’s private concern over an uncataloged Azlanti sub-vault beneath Siege Tower Seven.',
    rippleEffect: 'Gives you leverage when questioning Lodge leadership about the wider Starstone relay network.',
  },
  sparring_trial_won: {
    flag: 'sparring_trial_won',
    title: 'Passed Farabellus’s Readiness Trial',
    category: 'combat',
    summary: 'Defeated the Swords-School training constructs cleanly under Marcos Farabellus’s watch.',
    rippleEffect: 'Swords-School instructors recognize your squad’s tactical coordination.',
    npcUpdates: [
      {
        npcId: 'npc-marcos',
        newAttitude: 'Helpful',
        note: 'Praised the squad’s crisp flanking and battlefield poise in the sparring yard.',
      },
    ],
  },
  masters_tactics_boon: {
    flag: 'masters_tactics_boon',
    title: 'Boon of the Master of Swords',
    category: 'alliance',
    summary: 'Marcos Farabellus shared his personal field drills and flanking cadences with your squad.',
    rippleEffect: 'Unlocks martial training favors and future Swords-School requisitions in Absalom.',
    npcUpdates: [
      {
        npcId: 'npc-marcos',
        newAttitude: 'Helpful',
      },
    ],
  },
  kreighton_bypass_rubbing: {
    flag: 'kreighton_bypass_rubbing',
    title: 'Kreighton Shaine’s Azlanti Calibration Rubbing',
    category: 'intel',
    summary: 'Master Kreighton Shaine entrusted you with First Age astrolabe rubbings from the Scrolls archives.',
    rippleEffect: 'Provides bonus insight on Azlanti glyphs and ancient relays in future acts.',
    npcUpdates: [
      {
        npcId: 'npc-kreighton',
        newAttitude: 'Helpful',
        note: 'Delighted by your scholarly respect for First Age Azlanti records.',
      },
    ],
  },
  sorrina_ward_boon: {
    flag: 'sorrina_ward_boon',
    title: 'Sorrina Westyr’s Starstone Observation',
    category: 'alliance',
    summary: 'Earned the attention of the Master of Spells regarding resonant tremors around Absalom.',
    rippleEffect: 'Sorrina Westyr will assist your squad in decoding arcane anomalies in later chapters.',
    npcUpdates: [
      {
        npcId: 'npc-sorrina',
        newAttitude: 'Friendly',
        note: 'Monitors the Starstone harmonics alongside your squad’s field notes.',
      },
    ],
  },
  tessa_vault_key: {
    flag: 'tessa_vault_key',
    title: 'Archivist Tessa Vane’s Trust & Vault Key',
    category: 'alliance',
    summary: 'Gained Tessa Vane’s confidence at the Sunken Lantern Teahouse and secured her First Age blueprints.',
    rippleEffect: 'Tessa becomes an active research ally in the Grand Archive between expeditions.',
    npcUpdates: [
      {
        npcId: 'npc-tessa-vane',
        newAttitude: 'Friendly',
        note: 'Shared her private Siege Tower Seven schematics and backs your research.',
      },
    ],
  },
  dalen_route_intel: {
    flag: 'dalen_route_intel',
    title: 'Dalen Korr’s Cairnlands Trail Marks',
    category: 'alliance',
    summary: 'Scout Dalen Korr marked safe approaches and watch-posts across the northern Cairnlands.',
    rippleEffect: 'Dalen offers overland trail support and Horizon Hunters contacts on future deployments.',
    npcUpdates: [
      {
        npcId: 'npc-dalen',
        newAttitude: 'Friendly',
        note: 'Respects your squad’s wilderness preparation and readiness.',
      },
    ],
  },
  docks_ambush_cleared: {
    flag: 'docks_ambush_cleared',
    title: 'Cleared Aspis Smugglers at Pier Seven',
    category: 'combat',
    summary: 'Disrupted the Aspis Consortium’s midnight barge drop along the Puddles waterfront.',
    rippleEffect: 'Weakens Consortium supply lines in Absalom during Act I–II.',
  },
  courier_intercepted: {
    flag: 'courier_intercepted',
    title: 'Intercepted the Precipice Rooftop Courier',
    category: 'intel',
    summary: 'Ran down the Aspis runner across the Precipice Quarter and denied reinforcements to Tower Seven.',
    rippleEffect: 'Consortium handlers in Absalom are forced onto the defensive in Session 2.',
  },
  chase_caught_courier: {
    flag: 'chase_caught_courier',
    title: 'Captured Aspis Dispatch Satchel',
    category: 'intel',
    summary: 'Secured coded Consortium route notes during the Precipice Quarter chase.',
    rippleEffect: 'Reveals encrypted drop-points across Absalom’s harbor districts.',
  },
  causeway_counter_ambush: {
    flag: 'causeway_counter_ambush',
    title: 'Turned the Cairnlands Ambush',
    category: 'intel',
    summary: 'Uncovered the Aspis roadblock signal plan ahead of time and turned the tables on their ambushers.',
    rippleEffect: 'Earns tactical respect from Absalom’s Watch and Cairnlands scouts.',
  },
  causeway_ambush_cleared: {
    flag: 'causeway_ambush_cleared',
    title: 'Secured the Cairnlands Causeway',
    category: 'combat',
    summary: 'Broke the Aspis ambush squad guarding the north road toward Siege Tower Seven.',
    rippleEffect: 'Keeps the supply road to the Cairnlands open for Society recovery teams.',
  },
  secret_stair_discovered: {
    flag: 'secret_stair_discovered',
    title: 'Uncovered the Azlanti Service Stair',
    category: 'intel',
    summary: 'Found the hidden First Age staircase bypassing Tower Seven’s upper kill-zone.',
    rippleEffect: 'Proves your squad’s keen eye for concealed Azlanti architecture.',
  },
  vault_climax_won: {
    flag: 'vault_climax_won',
    title: 'Breached Siege Tower Seven’s Upper Vault',
    category: 'combat',
    summary: 'Overcame the clockwork sentry and Aspis vanguard holding the ruined siege tower.',
    rippleEffect: 'Secured the upper tower for Pathfinder Society cataloging.',
  },
  sanctum_climax_won: {
    flag: 'sanctum_climax_won',
    title: 'Victory in the Azlanti Resonance Sanctum',
    category: 'combat',
    summary: 'Defeated the Overcharged Resonance Construct and forced Factor Korvyn’s surrender.',
    rippleEffect: 'Your Confirmation triumph becomes the centerpiece of your Pathfinder Chronicle.',
  },
  korvyn_interrogated: {
    flag: 'korvyn_interrogated',
    title: 'Extracted the Split-Astrolabe Lead from Factor Korvyn',
    category: 'intel',
    summary: 'Korvyn confessed his anonymous patron pays in Alkenstar pyrite-wax coin stamped with a split brass astrolabe.',
    rippleEffect: 'Directly unlocks the investigation trail for Session 2 (The Alkenstar Ledger) and Act III.',
    npcUpdates: [
      {
        npcId: 'npc-factor-korvyn',
        addNpcIfMissing: {
          id: 'npc-factor-korvyn',
          name: 'Factor Korvyn',
          role: 'Captured Aspis Consortium Overseer',
          faction: 'Aspis Consortium',
          attitude: 'Hostile',
          summary:
            'Held in Absalom Watch custody after surrendering beneath Siege Tower Seven. Revealed an anonymous buyer using Alkenstar pyrite wax and a split brass astrolabe.',
          portraitUrl: FULLBODY_TOKEN_ASSETS.aspisAgent,
        },
      },
    ],
  },
  relay_secured_archive: {
    flag: 'relay_secured_archive',
    title: 'Grand Archive Protocol: Cataloged the Resonance Core',
    category: 'relic',
    summary: 'Delivered the intact Resonance Core and complete harmonic sketches to Master Kreighton Shaine.',
    rippleEffect: 'Grand Archive scholars can decode the remaining Starstone relay bearings faster in Act II.',
  },
  relay_sealed_vigilant: {
    flag: 'relay_sealed_vigilant',
    title: 'Vigilant Seal Protocol: Dampened the Starstone Conduit',
    category: 'relic',
    summary: 'Reversed the crystal shunts to seal the Tower Seven conduit safely from rival exploitation.',
    rippleEffect: 'Vigilant Seal leadership commends your caution and denies the enemy an Absalom relay anchor.',
  },
  relay_attuned_horizon: {
    flag: 'relay_attuned_horizon',
    title: 'Horizon Hunters Protocol: Attuned Squad Wayfinders',
    category: 'relic',
    summary: 'Attuned your four Wayfinders to the relay’s golden chime, imprinting a faint bearing toward the southern seas.',
    rippleEffect: 'Your Wayfinders quietly vibrate whenever you draw near dormant Azlanti relays across the Inner Sea.',
  },
};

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
