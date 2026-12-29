import { ASHES_BACKDROP_URIS, resolveAshesNpcPortraitUri } from './artMetadata';
import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { ASHES_ACTS2TO4_ENCOUNTER_MAP } from './encountersActs2to4';
import { ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP } from './encountersActs2to3Expanded';
import {
  S5_LEAD_BIDDER_PASS,
  S5_LEAD_UNDERTAKER,
  S5_LEAD_UNIVERSITY,
  S5_LEPIDSTADT_HUB,
  S6_FORGE_EVENING_DOWNTIME,
  S6_KILN_INSPECTION,
  S7_ESTATE_INFILTRATION,
  S7_EVELINA_PARLEY,
  S8_ACT2_DOWNTIME,
  S8_PRISONER_CHASE,
} from './nonCombatAct2';
import { S5_LEAD_SEAL_AUDIT, S7_VESPER_TRIBUNAL } from './crossActMysteries';

/**
 * Playable Act II chapters (Sessions 5-8, Levels 5-7) for
 * Ashes of the Whispering Tyrant: Counties of Lantern & Fog.
 */

export const ASHES_SESSION_5_LEPIDSTADT_AUCTION: SessionModule = {
  id: 'ashes-s05-lepidstadt-reliquary-auction',
  schemaVersion: 2,
  sessionNumber: 5,
  title: 'The Lepidstadt Reliquary Auction',
  subtitle: 'Act II, Chapter 1 · Palatine Politics & Soul-Broker Vault (Level 5)',
  golarionRegion: 'Lepidstadt · University & Palatine Annex',
  levelRange: { min: 5, max: 5 },
  advancementXp: 500,
  downtimeDays: 5,
  ventureCaptain: 'Lady Ilona Dracov',
  summary:
    'A taut 2-combat urban intrigue and midnight heist day: win over Lepidstadt’s Palatine Council via PF2e Influence, slip past shadow-spawn alley watchers and a haunted silver mirror, and stop a Venedaemon soul-broker in the auction vault.',
  continuityNotes:
    'Winning Lady Dracov’s Charter (`ashes_lepidstadt_charter`) opens Caliphas estate warrants and strengthens Palatine Council standing.',
  foreshadowingSeeds: [
    {
      id: 'ashes-seed-evelina-mark',
      title: 'Crimson Wax Signet of House Evelina',
      hintText:
        'The daemon’s bidding promissory note was underwritten by Countess Evelina’s private banking house in Caliphas.',
      originSession: 5,
      status: 'seeded',
      triggerFlag: 'ashes_s5_ledger_traced',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s5-seventh-lantern',
      question:
        'Unmasking Lady Dracov’s own courier-clerk Cassian Vesper as the Seventh Lantern proves the Whispering Way had eyes inside the Palatine Council all along. Do you spring your trap on him through Countess Evelina in Caliphas, or wait for ironclad courtroom proof?',
      requiresFlag: 'ashes_s5_vesper_die_found',
      priority: 14,
      dmNote: 'Connects S5 Secret Hub Lead straight into the S7 Evelina/Vesper Tribunal branch.',
    },
  ],
  startNodeId: 'ashes-s5-palatine-influence',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    'ashes-s5-palatine-influence': {
      id: 'ashes-s5-palatine-influence',
      type: 'influence',
      title: 'The Velvet Skeptics of Lepidstadt',
      location: 'Lepidstadt · Palatine Council Chamber',
      backdropUrl: ASHES_BACKDROP_URIS.lepidstadtHall,
      restAvailability: 'full',
      narration:
        'Tall rain-streaked windows frame Lepidstadt’s stone council chamber. Magistrate Lady Ilona Dracov taps Brother Corvus Vael’s ciphered ledger with one gloved finger, wary of provoking the Gravelands without formal legal cover. Persuade her to authorize an emergency warrant on tonight’s private reliquary auction.',
      totalRounds: 3,
      xpReward: 80,
      durationMinutes: 60,
      npcs: [
        {
          id: 'ashes-npc-lady-ilona-dracov',
          name: 'Lady Ilona Dracov',
          role: 'Ustalavic Palatine Council Magistrate',
          portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-lady-ilona-dracov') ?? undefined,
          appearance: 'Sharp-eyed noblewoman in charcoal velvet trimmed with silver mourning braid.',
          perceptionDC: 19,
          willDC: 20,
          discoverySkills: [
            { skill: 'society', dc: 18, reveals: 'Dracov quietly lost a cousin at Vigil and hates seeing Ustalavic merchants profit from stolen crusader relics.' },
            { skill: 'deception', dc: 19, reveals: 'She already drafted a sealed warrant inside her portfolio—she needs verifiable evidence to sign it safely.' },
          ],
          influenceSkills: [
            { skill: 'diplomacy', dc: 20, note: 'Present Corvus’s ledger cleanly and frame the raid as protecting Ustalavic sovereignty.' },
            { skill: 'society', dc: 19, note: 'Cite Palatine statute barring unlicensed traffic in consecrated Lastwall remains.' },
            { skill: 'religion', dc: 19, note: 'Invoke Pharasmin soul-sanctity laws recognized across Ustalav.' },
          ],
          biases: ['Dislikes theatrical threats or recklessness that could panic Lepidstadt’s burghers.'],
          weaknesses: ['Respects disciplined evidence and quiet moral resolve.'],
          resistances: ['Deception against her sharp magistrate scrutiny (+2 DC).'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Private Annex Pass Issued',
              rewardDescription: 'Dracov grants formal entry passes to the basement reliquary auction without alerting the broker.',
              setsFlag: 'ashes_s5_annex_pass',
            },
            {
              points: 4,
              rewardTitle: 'Lepidstadt Palatine Charter Sealed',
              rewardDescription: 'Dracov commits county supply riders to Lantern Watch and signs a Caliphas investigative warrant.',
              setsFlag: 'ashes_lepidstadt_charter',
            },
          ],
        },
        {
          id: 'ashes-npc-henrik-solm',
          name: 'Archivist-Clerk Henrik Solm',
          role: 'Lepidstadt Palatine Ledger-Keeper',
          portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-henrik-solm') ?? undefined,
          appearance: 'Ink-stained clerk peering over brass spectacles, nervously clutching a locked tax register.',
          perceptionDC: 18,
          willDC: 19,
          discoverySkills: [
            { skill: 'society', dc: 18, reveals: 'Henrik noticed three private customs waivers signed in crimson rose-wax for tonight’s midnight annex sale.' },
            { skill: 'occultism', dc: 19, reveals: 'He suspects the auction’s basement mirror was imported from an old Carrion Hill estate.' },
          ],
          influenceSkills: [
            { skill: 'society', dc: 18, note: 'Walk him cleanly through the customs discrepancies in Corvus’s ledger.' },
            { skill: 'diplomacy', dc: 19, note: 'Promise to keep his clerkship name off the street while auditing the annex.' },
            { skill: 'arcana', dc: 19, note: 'Explain the danger of leaving an unshielded soul-broker loose inside Lepidstadt.' },
          ],
          biases: ['Fears noble retaliation if he accuses Caliphas banking houses without magistrate backing.'],
          weaknesses: ['Takes fierce quiet pride in spotless archival records.'],
          resistances: ['Intimidation makes him clam up behind legal procedure (+2 DC).'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Annex Floorplan Sketched',
              rewardDescription: 'Henrik slips you the basement cellar layout showing the silver mirror alcove.',
              setsFlag: 'ashes_s5_annex_floorplan',
            },
            {
              points: 4,
              rewardTitle: 'Customs Seal Matched to Caliphas',
              rewardDescription: 'Henrik hands over certified customs duplicates linking the buyer directly to Countess Evelina.',
              setsFlag: 'ashes_s5_customs_proof',
            },
          ],
        },
      ],
      nextNodeId: 'ashes-s5-lepidstadt-hub',
    },
    [S5_LEPIDSTADT_HUB.id]: S5_LEPIDSTADT_HUB,
    [S5_LEAD_UNIVERSITY.id]: S5_LEAD_UNIVERSITY,
    [S5_LEAD_UNDERTAKER.id]: S5_LEAD_UNDERTAKER,
    [S5_LEAD_BIDDER_PASS.id]: S5_LEAD_BIDDER_PASS,
    [S5_LEAD_SEAL_AUDIT.id]: S5_LEAD_SEAL_AUDIT,
    'ashes-s5-alley-combat': {
      id: 'ashes-s5-alley-combat',
      type: 'combat',
      title: 'Lepidstadt Fog-Alley Sentries',
      location: 'Lepidstadt Auction Annex · Rear Alley',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s5AlleyWatchers),
      victoryFlag: 'ashes_s5_alley_cleared',
      victoryNarration:
        'The shadow-spawn unravel into cold gas-lamp mist, clearing the cellar stair leading toward the silver-framed auction annex.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s5-vault-approach',
    },
    'ashes-s5-vault-approach': {
      id: 'ashes-s5-vault-approach',
      type: 'exploration',
      title: 'The Silvered Mirror Alcove',
      location: 'Lepidstadt Auction Annex · Lower Corridor',
      backdropUrl: ASHES_BACKDROP_URIS.lepidstadtHall,
      narration:
        'Gas-lamps hiss above velvet auction banners lining the cellar hall. A tall silver-framed mirror flickers with cold spectral reflections ahead of the reliquary vault doors.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s5-spectral-mirror',
          label: 'Calm the Silvered Vault Mirror-Haunt (Spectral Reflection hazard)',
          description: 'Ground the haunt’s necrotic anchor before stepping past the display hall (Religion or Occultism DC 20).',
          skill: 'religion',
          dc: 20,
          setFlagOnSuccess: 'ashes_s5_mirror_calmed',
          outcomes: {
            criticalSuccess: 'Your Pharasmin prayer stills the silver glass cleanly, unveiling the daemon broker’s hidden ward-lines beyond the door.',
            success: 'You drape consecrated linen across the mirror frame, bypassing the haunt without injury.',
            failure: 'A pale reflection lashes out briefly before fading as you hurry toward the vault.',
            criticalFailure: 'Shattered glass chimes loudly across the corridor, alerting the Soul-Broker inside!',
          },
        },
        {
          id: 'hs-s5-bidding-ledger',
          label: 'Inspect the auction clerk’s velvet bidding desk',
          description: 'Trace who underwrote the high bids on the three Lastwall skull-caskets (Society or Thievery DC 19).',
          skill: 'society',
          dc: 19,
          setFlagOnSuccess: 'ashes_s5_ledger_traced',
          noticesSeedId: 'ashes-seed-evelina-mark',
          outcomes: {
            criticalSuccess: 'You lift a crimson wax seal proving Countess Evelina of Caliphas is laundering stolen Lastwall reliquaries for the cabal.',
            success: 'The promissory note bears the crest of Countess Evelina’s Caliphas estate.',
            failure: 'Coded merchant initials obscure the buyer until the auction broker is confronted.',
            criticalFailure: 'An ink-ward smudges the page, leaving only the smell of Caliphas rose-wax.',
          },
        },
      ],
      nextLabel: 'Breach the Auction Vault',
      nextNodeId: 'ashes-s5-auction-combat',
    },
    'ashes-s5-auction-combat': {
      id: 'ashes-s5-auction-combat',
      type: 'combat',
      title: 'Ambush in the Reliquary Auction Vault',
      location: 'Lepidstadt Auction Vault',
      encounter: compileEncounterSpec(ASHES_ACTS2TO4_ENCOUNTER_MAP.lepidstadtAuction),
      victoryFlag: 'ashes_s5_auction_won',
      victoryNarration:
        'The Soul-Broker Daemon dissolves in black incense as the last Barrow-Warden falls. All three sealed Lastwall skull-caskets remain intact—and inside the daemon’s silk coat lies a stamped Caliphas invitation bearing Countess Evelina’s signet.',
      noticesSeedOnVictoryId: 'ashes-seed-evelina-mark',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s5-debrief',
    },
    'ashes-s5-debrief': {
      id: 'ashes-s5-debrief',
      type: 'debrief',
      title: 'Reliquaries Reclaimed in Lepidstadt',
      location: 'Lepidstadt Palatine Annex',
      baseSummary:
        'Lady Ilona Dracov sees the daemon’s ash with her own eyes and seals official Palatine backing for Lantern Watch. Meanwhile, Tomas Vane sends urgent word of a haunted silver-glass foundry outside Caliphas that can upgrade Lantern Watch’s rampart lenses.',
      xpAward: 500,
      goldAwardPerPc: 90,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 6 — The Lantern-Maker’s Debt (Side Upgrade, Level 5).',
    },
  },
};

export const ASHES_SESSION_6_LANTERN_MAKERS_DEBT: SessionModule = {
  id: 'ashes-s06-lantern-makers-debt',
  schemaVersion: 2,
  sessionNumber: 6,
  title: 'The Lantern-Maker’s Debt',
  subtitle: 'Act II, Chapter 2 (Side) · Haunted Silver-Glass Foundry (Level 5)',
  golarionRegion: 'Caliphas Outskirts · Old Silver-Glass Foundry',
  levelRange: { min: 5, max: 5 },
  advancementXp: 500,
  downtimeDays: 4,
  ventureCaptain: 'Tomas "Cinder" Vane',
  summary:
    'Fight through a 3-combat haunted industrial clear at an abandoned Caliphas silver-glass foundry—breaking slag-yard cinder hounds, annealing-vault phantoms, and a furious Poltergeist—to win silvered lenses for Lantern Watch.',
  continuityNotes:
    'Completing the kiln objective unlocks Lantern Watch’s `silvered-lanterns` Bastion Upgrade, bolstering wall morale.',
  foreshadowingSeeds: [],
  startNodeId: 'ashes-s6-tomas-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    'ashes-s6-tomas-briefing': {
      id: 'ashes-s6-tomas-briefing',
      type: 'conversation',
      title: 'Lenses for the Ash-Line',
      location: 'Lantern Watch · Smithy Forge',
      backdropUrl: ASHES_BACKDROP_URIS.lanternWatch,
      npcId: 'ashes-npc-tomas-graves',
      restAvailability: 'full',
      introNarration:
        'Tomas "Cinder" Vane wipes soot across his leather apron and holds up a cracked amber bullseye lens.',
      startTurnId: 'turn-tomas',
      returnNodeId: 'ashes-s6-yard-combat',
      nextNodeId: 'ashes-s6-yard-combat',
      turns: {
        'turn-tomas': {
          id: 'turn-tomas',
          speakerName: 'Tomas "Cinder" Vane',
          speakerRole: 'Lantern Watch Quartermaster & Smith',
          text: '"Ordinary glass fogs up the moment Gravelands mist hits the curtain wall. Old Master Brek’s silver-glass foundry outside Caliphas still has a rack of true silvered blanks cooling in the undercroft—if you can settle the glass-geist tearing the place apart."',
          options: [
            {
              id: 'opt-s6-accept',
              label: '"Keep the wall mounts ready, Tomas—we’ll bring back those silver lenses intact."',
              concludesConversation: true,
              outcomes: {
                success: '"Watch the flying shards, and cool the annealing kiln before the geist cracks the rack!"',
              },
            },
          ],
        },
      },
    },
    'ashes-s6-yard-combat': {
      id: 'ashes-s6-yard-combat',
      type: 'combat',
      title: 'Ash-Caked Kiln Hounds',
      location: 'Silver-Glass Foundry · Slag Courtyard',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s6FoundryYard),
      victoryFlag: 'ashes_s6_yard_cleared',
      victoryNarration:
        'The cinder-hounds hiss out in the rain-soaked slag troughs, opening the iron-barred door into the lower annealing floor.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s6-kiln-inspection',
    },
    [S6_KILN_INSPECTION.id]: S6_KILN_INSPECTION,
    'ashes-s6-annealing-combat': {
      id: 'ashes-s6-annealing-combat',
      type: 'combat',
      title: 'Spectral Guards of the Annealing Floor',
      location: 'Silver-Glass Foundry · Annealing Vault',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s6AnnealingHall),
      victoryFlag: 'ashes_s6_annealing_cleared',
      victoryNarration:
        'The foreman wight drops its iron tongs as the phantom knights fade—above the stair, shattered silver glass whirls violently around Master Brek’s main kiln!',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s6-foundry-combat',
    },
    'ashes-s6-foundry-combat': {
      id: 'ashes-s6-foundry-combat',
      type: 'combat',
      title: 'Shards of the Silver-Glass Kiln',
      location: 'Caliphas Outskirts · Silver-Glass Foundry',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO4_ENCOUNTER_MAP.glassworksHaunt),
      victoryFlag: 'ashes_s6_foundry_cleared',
      victoryNarration:
        'The storm of orbiting silver shards settles gently onto the brick floor as the restless kiln-master’s spirit exhales into stillness. Six flawless silver-glass lenses gleam intact on the cooling rack.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s6-forge-evening',
    },
    [S6_FORGE_EVENING_DOWNTIME.id]: S6_FORGE_EVENING_DOWNTIME,
    'ashes-s6-debrief': {
      id: 'ashes-s6-debrief',
      type: 'debrief',
      title: 'Silvered Lanterns Mounted',
      location: 'Lantern Watch Ramparts',
      baseSummary:
        'Tomas mounts the newly tempered silver-glass lenses along Lantern Watch’s battlements, cutting twenty paces deeper through Gravelands fog and steadying garrison morale. Advance to Level 6 before entering Countess Evelina’s Caliphas estate.',
      xpAward: 450,
      goldAwardPerPc: 80,
      setsFlag: 'ashes_upgrade_silvered_lanterns',
      reputationAward: 1,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 7 — Sanguine Ledger of Countess Evelina (Level 6).',
    },
  },
};

export const ASHES_SESSION_7_EVELINA_TRIBUNAL: SessionModule = {
  id: 'ashes-s07-sanguine-ledger-evelina',
  schemaVersion: 2,
  sessionNumber: 7,
  title: 'Sanguine Ledger of Countess Evelina',
  subtitle: 'Act II, Chapter 3 · Caliphas Estate Tribunal (Level 6)',
  golarionRegion: 'Caliphas · Velvet Salon of House Evelina',
  levelRange: { min: 6, max: 6 },
  advancementXp: 1000,
  downtimeDays: 4,
  ventureCaptain: 'Lady Ilona Dracov',
  summary:
    'Storm Countess Evelina’s Caliphas estate across a 3-combat nocturnal infiltration—breaching the crimson coach-yard, velvet portrait gallery, and candlelit banquet tribunal before dawn.',
  continuityNotes:
    'Breaking Evelina’s court (`ashes_vampire_court_broken`)—either by sword or by flipping her into a shadow-pact to arrest Cassian Vesper (`ashes_s7_evelina_turned`)—exposes the Whispering Way flesh-grafting manufactory beneath Carrion Hill.',
  foreshadowingSeeds: [
    {
      id: 'ashes-seed-evelina-shadow-debt',
      title: 'Countess Evelina’s Nocturnal Debt',
      hintText:
        'Bound by dawn amnesty and her fury over Vesper’s betrayal, Countess Evelina pledged a silver harmonic counter-key designed to collapse Magister Vorath’s Phylactery Choir in Vigil.',
      originSession: 7,
      status: 'seeded',
      triggerFlag: 'ashes_s7_evelina_turned',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s7-vesper-arrest',
      question:
        'You spared a Caliphas vampire house in order to put the Palatine Council’s traitor Cassian Vesper in iron chains and gain a secret blade aimed at Magister Vorath. Was that cold bargain worth the cost to your watch-oath?',
      requiresFlag: 'ashes_s7_vesper_arrested',
      priority: 16,
      dmNote: 'Major Act II branching reflection feeding directly into S15 Vorath and S20 Dracov.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 'ashes-s7-evelina-parley',
      defaultTargetId: 'ashes-s7-evelina-combat',
      targetNodeId: 'ashes-s7-vesper-tribunal',
      requiresFlag: 'ashes_s7_evelina_turned',
      label: 'Seal Evelina’s Shadow-Pact & Arrest Clerk Cassian Vesper (120 XP)',
      xpReward: 120,
    },
  ],
  startNodeId: 'ashes-s7-estate-infiltration',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    [S7_ESTATE_INFILTRATION.id]: S7_ESTATE_INFILTRATION,
    'ashes-s7-gatehouse-combat': {
      id: 'ashes-s7-gatehouse-combat',
      type: 'combat',
      title: 'Crimson Coach-Yard Thralls',
      location: 'House Evelina · Iron Gatehouse',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s7EstateGatehouse),
      victoryFlag: 'ashes_s7_gatehouse_cleared',
      victoryNarration:
        'Evelina’s livery-clad thralls dissolve beside the iron carriage gates, clearing your path into the candlelit ancestral portrait gallery.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s7-salon-approach',
    },
    'ashes-s7-salon-approach': {
      id: 'ashes-s7-salon-approach',
      type: 'exploration',
      title: 'Whispers Beneath the Velvet Drapes',
      location: 'House Evelina · Portrait Gallery',
      backdropUrl: ASHES_BACKDROP_URIS.caliphasFoundry,
      restAvailability: 'short_only',
      narration:
        'Beeswax candles drip down gilt sconces along House Evelina’s marble gallery. Soft funeral humming vibrates from the ancestral portraits (Ghostly Choir) while servants lock the iron shutters against approaching dawn.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s7-ghostly-choir',
          label: 'Silence the Mourning Salon Dirge (Ghostly Choir hazard)',
          description: 'Disrupt the bound spirit chorus before it alarms Evelina’s court (Religion or Performance DC 21).',
          skill: 'religion',
          dc: 21,
          setFlagOnSuccess: 'ashes_s7_choir_silenced',
          outcomes: {
            criticalSuccess: 'Your counter-litany releases the bound ancestral spirits in peace, granting quiet entry into the banquet salon.',
            success: 'You snuff the inverted mourning candles and hush the dirge cleanly.',
            failure: 'A sorrowful chord reverberates down the marble hall, putting Evelina on guard.',
            criticalFailure: 'The choir shrieks in unison, rattling every goblet in the salon ahead!',
          },
        },
        {
          id: 'hs-s7-shutter-locks',
          label: 'Inspect the iron window-shutter counterweights',
          description: 'Check how quickly the heavy velvet drapes can be torn down for dawnlight (Thievery or Athletics DC 20).',
          skill: 'thievery',
          dc: 20,
          setFlagOnSuccess: 'ashes_s7_shutters_prepped',
          outcomes: {
            criticalSuccess: 'You loosen the brass pins on the western drapes—one sharp pull during battle will flood the salon with dawnlight!',
            success: 'You locate the iron release latches concealed behind the western drapes.',
            failure: 'Heavy velvet hides the latches until you are inside the salon.',
            criticalFailure: 'A curtain ring clinks against stone, drawing cold eyes from the upper dais.',
          },
        },
        {
          id: 'hs-s7-vesper-codicil',
          label: 'Check the velvet dispatch tray beneath Evelina’s portrait',
          description:
            'Inspect a freshly delivered Palatine courier pouch stamped with notched Seal #19 (Society or Perception DC 21).',
          skill: 'society',
          dc: 21,
          setFlagOnSuccess: 'ashes_s7_liquidation_order_found',
          noticesSeedId: 'ashes-seed-seventh-lantern',
          outcomes: {
            criticalSuccess:
              'Inside the false lining sits a secret Whispering Way codicil from Clerk **Cassian Vesper** ordering Evelina’s manor burned the night after Carrion Hill ships—explosive leverage for your parley!',
            success:
              'You recover an unsigned Seal #19 order marking House Evelina for liquidation once the Carrion Hill shipment clears.',
            failure: 'The velvet pouch holds only routine Caliphas customs tallies.',
          },
        },
      ],
      derivedFlags: [
        { requiresAll: ['ashes_s5_vesper_die_found'], setsFlag: 'ashes_seventh_lantern_proven' },
        { requiresAll: ['ashes_s5_evelina_betrayal_note'], setsFlag: 'ashes_seventh_lantern_proven' },
        {
          requiresAll: ['ashes_seventh_lantern_clue', 'ashes_s7_liquidation_order_found'],
          setsFlag: 'ashes_seventh_lantern_proven',
        },
      ],
      nextLabel: 'Force the Velvet Portrait Gallery',
      nextNodeId: 'ashes-s7-gallery-combat',
    },
    'ashes-s7-gallery-combat': {
      id: 'ashes-s7-gallery-combat',
      type: 'combat',
      title: 'Blood-Knights of the Velvet Gallery',
      location: 'House Evelina · Portrait Hall',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s7PortraitGallery),
      victoryFlag: 'ashes_s7_gallery_cleared',
      victoryNarration:
        'The crimson Graveknight’s blade shatters across the marble mosaic. Through the tall double doors ahead, Countess Evelina rises smoothly from her gilded dais.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s7-evelina-parley',
    },
    [S7_EVELINA_PARLEY.id]: S7_EVELINA_PARLEY,
    [S7_VESPER_TRIBUNAL.id]: S7_VESPER_TRIBUNAL,
    'ashes-s7-evelina-combat': {
      id: 'ashes-s7-evelina-combat',
      type: 'combat',
      title: 'Blood-Oath in the Candlelit Salon',
      location: 'House Evelina · Banquet Salon',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO4_ENCOUNTER_MAP.evelinaTribunal),
      victoryFlag: 'ashes_vampire_court_broken',
      victoryNarration:
        'Countess Evelina crumbles into silver-rimmed ash as pale Ustalavic morning light spills across the marble tiles. Bound inside her desk lies the Sanguine Shipping Ledger: three wagons of captive Lastwall smiths and stolen reliquaries were routed straight beneath Carrion Hill.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s7-debrief',
    },
    'ashes-s7-debrief': {
      id: 'ashes-s7-debrief',
      type: 'debrief',
      title: 'The Caliphas Conduit Severed',
      location: 'Caliphas & Lantern Watch',
      baseSummary:
        'Evelina’s laundering ring is broken and Palatine troops seal her vaults. Advance to Level 7 and prepare silver, vitality, and disease wards for the descent beneath Carrion Hill.',
      xpAward: 500,
      goldAwardPerPc: 140,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 8 — The Carrion Hill Ossuary (Act II Finale · Consecration Site 2, Level 7).',
    },
  },
};

export const ASHES_SESSION_8_CARRION_HILL: SessionModule = {
  id: 'ashes-s08-carrion-hill-ossuary',
  schemaVersion: 2,
  sessionNumber: 8,
  title: 'The Carrion Hill Ossuary',
  subtitle: 'Act II Finale · Flesh-Grafting Manufactory & Consecration Site 2 (Level 7)',
  golarionRegion: 'Central Ustalav · Carrion Hill Catacombs',
  levelRange: { min: 7, max: 7 },
  advancementXp: 1000,
  downtimeDays: 7,
  ventureCaptain: 'Warden-Confessor Mirela Vance',
  summary:
    'Descend beneath Carrion Hill for an intense 4-combat catacomb dungeon crawl—clearing sinking-shaft scavengers, bone-chute wraiths, the flesh-grafting guard room, and the Cabal Reliquary-Reaper’s manufactory—to free captive smiths and claim Consecration Site 2.',
  continuityNotes:
    'Claiming Consecration Site 2 (`ashes_consecration_site_2`) awakens Fivefold Seal-Chord Tone II (Iron), prepares the party for Level 8 entry into the Gravelands in Act III, and strengthens Gallowspire’s assault.',
  foreshadowingSeeds: [],
  reflectionQuestions: [
    {
      id: 'refl-s8-malrik-rivet',
      question:
        'Evidence from Ustalav’s archives and Carrion Hill’s forges points to a chilling possibility: Sir Malrik’s undead rage is enforced by a necromantic soul-rivet driven into his breastplate. Will you gather the rest of his truth to unbind him—or end him cleanly on the Broken Bridge?',
      requiresFlag: 'ashes_malrik_clue_2_rivet',
      priority: 15,
      dmNote: 'Foreshadows the Session 12 Sir Malrik Redemption Reckoning branch.',
    },
  ],
  startNodeId: 'ashes-s8-catacomb-seal',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    'ashes-s8-catacomb-seal': {
      id: 'ashes-s8-catacomb-seal',
      type: 'exploration',
      title: 'The Stitched Catacomb Threshold',
      location: 'Carrion Hill · Manufactory Doorway',
      backdropUrl: ASHES_BACKDROP_URIS.carrionOssuary,
      restAvailability: 'full',
      recommendLongRest: true,
      narration:
        'Iron chains rattle behind a soot-blackened stone doorway beneath Carrion Hill. Glowing crimson runes pulse across the lintel (Pharaoh’s Ward), guarding the echoing smith-prison inside.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s8-ossuary-ward',
          label: 'Dismantle the Carrion Hill Ossuary Seal (Pharaoh’s Ward hazard)',
          description: 'Unravel the cursed glyph sealing the grafting hall (Religion or Thievery DC 23).',
          skill: 'religion',
          dc: 23,
          setFlagOnSuccess: 'ashes_s8_ward_cleared',
          outcomes: {
            criticalSuccess: 'You neutralize the cursed lintel without a spark, letting you slip inside with full momentum.',
            success: 'The crimson glyph dims and cracks cleanly under consecrated salt.',
            failure: 'A cold wave of necrotic vertigo brushes the squad as the heavy doors swing inward.',
            criticalFailure: 'The ward flares violently, warning the Cabal Reliquary-Reaper of your breach!',
          },
        },
        {
          id: 'hs-s8-smith-tags',
          label: 'Read the stamped Lastwall prisoner-intake manifest',
          description: 'Locate which lower forge cells hold the captive Vigil smiths (Society or Survival DC 22).',
          skill: 'society',
          dc: 22,
          setFlagOnSuccess: 'ashes_s8_cell_manifest_found',
          outcomes: {
            criticalSuccess: 'You pinpoint the exact tunnel track used to haul prisoners toward the eastern grafting vat—giving you a clean edge if the drovers try to move them.',
            success: 'The intake tally confirms four living Lastwall smiths are penned beyond the bone-chute crossroads.',
            failure: 'Grime obscures the cell numbers beneath the iron clip.',
          },
        },
        {
          id: 'hs-s8-carrion-apothecary',
          label: 'Salvage clean antiplague supplies from an abandoned Pharasmin cache',
          description: 'Recover untouched medical kits tucked behind a fallen masonry pillar (Medicine DC 22).',
          skill: 'medicine',
          dc: 22,
          setFlagOnSuccess: 'ashes_s8_medical_cache_found',
          goldFoundGp: 45,
          outcomes: {
            criticalSuccess: 'You recover clean bandages, silvered antitoxin vials worth 45 gp, and steady the squad against Carrion Hill’s stench.',
            success: 'You salvage 45 gp in clean field alchemical remedies.',
            failure: 'Damp cave rot ruined the stoppers inside the niche.',
          },
        },
        {
          id: 'hs-s8-malrik-rivet-mold',
          label: 'Inspect the cracked violet soul-rivet casting mold beside the anvil',
          description:
            'Study an etched Whispering Way casting plate labeled "Specimen M-3 — Broken Bridge Binding" (Crafting or Occultism DC 22).',
          skill: 'crafting',
          dc: 22,
          setFlagOnSuccess: 'ashes_malrik_clue_2_rivet',
          noticesSeedId: 'ashes-seed-malrik-oath',
          outcomes: {
            criticalSuccess:
              'The casting notes are unmistakable: Whispering Way necromancers bolted a **false violet soul-rivet** into Sir Malrik’s dying breastplate to trap him as an involuntary Graveknight guardian on the Broken Bridge!',
            success:
              'You confirm the cabal forged an artificial **soul-rivet** to bind Sir Malrik’s mind against his true Lastwall oath.',
            failure: 'Scorched iron slag coats the inner runes of the casting mold.',
          },
        },
      ],
      nextLabel: 'Descend Into the Sinking Shafts',
      nextNodeId: 'ashes-s8-tunnels-combat',
    },
    'ashes-s8-tunnels-combat': {
      id: 'ashes-s8-tunnels-combat',
      type: 'combat',
      title: 'Stitched Tunnel Scavengers',
      location: 'Carrion Hill Catacombs · Upper Shaft',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s8SinkingTunnels),
      victoryFlag: 'ashes_s8_tunnels_cleared',
      victoryNarration:
        'The bloated skaveling tumbles into the black drainage pit, opening the steep descent toward the old burial chutes.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s8-chute-combat',
    },
    'ashes-s8-chute-combat': {
      id: 'ashes-s8-chute-combat',
      type: 'combat',
      title: 'Charnel Chute Wraith-Watch',
      location: 'Carrion Hill Catacombs · Bone-Chute Crossroads',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s8BoneChute),
      victoryFlag: 'ashes_s8_chute_cleared',
      victoryNarration:
        'Rattling chains go silent in the dark. Ahead through an iron grate glow the green brimstone vats of the Whispering Way’s flesh-graft foundry.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s8-prisoner-chase',
    },
    [S8_PRISONER_CHASE.id]: S8_PRISONER_CHASE,
    'ashes-s8-lab-combat': {
      id: 'ashes-s8-lab-combat',
      type: 'combat',
      title: 'Flesh-Graft Foundry Guards',
      location: 'Carrion Hill Manufactory · Outer Forge',
      restAvailability: 'none',
      restReason: 'The forge alarm bells are ringing—strike the manufactory chamber before the prisoners are killed!',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s8GraftingLab),
      victoryFlag: 'ashes_s8_lab_cleared',
      victoryNarration:
        'The grafting overseer falls beside the sputtering vats. Iron chains slam shut in the inner ossuary chamber—charge through before the Reliquary-Reaper seals the vault!',
      allowPostCombatRecovery: false,
      nextNodeId: 'ashes-s8-ossuary-combat',
    },
    'ashes-s8-ossuary-combat': {
      id: 'ashes-s8-ossuary-combat',
      type: 'combat',
      title: 'Manufactory Beneath Carrion Hill',
      location: 'Carrion Hill Ossuary Hall',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO4_ENCOUNTER_MAP.carrionHillOssuary),
      victoryFlag: 'ashes_carrion_hill_cleared',
      victoryNarration:
        'The stitched siege-graft topples in a shower of rusted links and the masked Reliquary-Reaper falls beside the hearth. As you strike the chains from the captured Lastwall smiths, the east dais blazes silver—establishing Consecration Site 2 and ringing with the **Second Tone of the Fivefold Seal-Chord: IRON — the Anvil of Unbroken Bone**. On the Reaper’s desk lies an ash-dusted march order signed by Sir Malrik the Cinder-Sworn, commanding all border cells back across the Ash-Mark into the Gravelands.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s8-act2-downtime',
    },
    [S8_ACT2_DOWNTIME.id]: S8_ACT2_DOWNTIME,
    'ashes-s8-debrief': {
      id: 'ashes-s8-debrief',
      type: 'debrief',
      title: 'Act II Complete · Ustalav Stands Behind the Watch',
      location: 'Lantern Watch Fortified Bastion',
      baseSummary:
        'The rescued Lastwall smiths build a consecrated forge at Lantern Watch, Ustalav’s southern counties breathe clear of the cabal’s cells, and Consecration Site 2 shines across central Ustalav. Advance to Level 8 and muster for Act III: crossing the border cairns into the Gravelands!',
      xpAward: 600,
      goldAwardPerPc: 180,
      setsFlag: 'ashes_consecration_site_2',
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Act III — The Broken Crusader Road (Session 9: Crossing the Ash-Mark, Level 8).',
    },
  },
};

export const ASHES_ACT2_SESSIONS: readonly SessionModule[] = [
  ASHES_SESSION_5_LEPIDSTADT_AUCTION,
  ASHES_SESSION_6_LANTERN_MAKERS_DEBT,
  ASHES_SESSION_7_EVELINA_TRIBUNAL,
  ASHES_SESSION_8_CARRION_HILL,
];
