import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import {
  BELLS_CLAPPER_CIPHER_PUZZLE,
  BELLS_TIDE_WEIR_PUZZLE,
} from './crossActMysteries';
import { BELLS_ACT1_ENCOUNTER_MAP, BELLS_MAPS } from './encountersAct1';

/**
 * Playable Session 0 + Act I (Sessions 1-4 · Levels 1-4) for Bells of the Seven-Fold Seal.
 */

export const BELLS_SESSION_0: SessionModule = {
  id: 'bells-s00-eclipse-over-kiri-harbor',
  schemaVersion: 2,
  sessionNumber: 0,
  title: 'Eclipse Over Mist-Cedar Harbor',
  subtitle: 'Session 0 · Harbor Festival, Kami Bond & First Sparks (Level 1)',
  golarionRegion: 'Minkai · Kiri-no-Minato Harbor Shrine',
  levelRange: { min: 1, max: 1 },
  advancementXp: 1000,
  downtimeDays: 2,
  ventureCaptain: 'Shrine-Keeper Hana Morimoto',
  continuityNotes: '',
  foreshadowingSeeds: [],
  authoredBy: 'builtin',
  createdAt: '2026-12-28',
  summary:
    'Gather beneath Mist-Cedar Harbor’s vermilion torii during the eclipse festival, shelter four homeless shrine-kami as Kami-Bound Relics or Soul Seeds, and calm a startled Paper-Lantern Spirit.',
  startNodeId: 'bells-s0-orientation',
  nodes: {
    'bells-s0-orientation': {
      id: 'bells-s0-orientation',
      type: 'conversation',
      title: 'Tea Beneath the Vermilion Torii',
      location: 'Kiri-no-Minato · Harbor Shrine Pavilion',
      backdropUrl: BELLS_MAPS.toriiCourtyard.url,
      npcId: 'bells-npc-shrine-keeper-hana',
      introNarration:
        'Lanterns sway in the cedar salt-breeze as twilight deepens into a copper eclipse. **Shrine-Keeper Hana Morimoto** pours four steaming cups of roasted barley tea beneath the great bronze harbor bell.',
      startTurnId: 'turn-bells-s0-welcome',
      returnNodeId: 'bells-s0-torii-explore',
      nextNodeId: 'bells-s0-torii-explore',
      turns: {
        'turn-bells-s0-welcome': {
          id: 'turn-bells-s0-welcome',
          speakerName: 'Shrine-Keeper Hana Morimoto',
          speakerRole: 'Keeper of the First Ward-Bell',
          text: '"Welcome to Mist-Cedar Harbor, pilgrims. Tonight’s eclipse honors the Seven Bells that keep peace between mortals and kami. Before the first chime rings, bow at the stone threshold—and remember our harbor taboo: *never strike a shrine bell in anger*."',
          options: [
            {
              id: 'opt-bells-s0-bow',
              label: 'Bow cleanly at the threshold stone and hang an eclipse prayer-ribbon.',
              tone: 'Respectful',
              setsFlag: 'bells_s0_ribbon_hung',
              concludesConversation: true,
              outcomes: {
                success:
                  'Hana smiles warmly as four tiny emerald-and-gold shrine sparks drift out from the cedar eaves toward your packs.',
              },
            },
          ],
        },
      },
    },
    'bells-s0-torii-explore': {
      id: 'bells-s0-torii-explore',
      type: 'exploration',
      title: 'The Crack in the Harbor Bell',
      location: 'Kiri-no-Minato · Torii Courtyard',
      backdropUrl: BELLS_MAPS.toriiCourtyard.url,
      narration:
        'A sharp metallic *PING* splits the festival dusk! A jagged black hairline races down Mist-Cedar’s bronze ward-bell—scattering four displaced shrine-kami straight into your cherished keepsakes while a frightened **Paper-Lantern Spirit** bursts into sparks over the reflection basin!',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-bells-s0-inspect-bell',
          label: 'Inspect the cracked bronze bell-rim for signs of tampering',
          description: 'Examine the fresh chisel shavings near the clapper (Nature or Religion DC 13).',
          skill: 'religion',
          dc: 13,
          setFlagOnSuccess: 'bells_s0_sabotage_spotted',
          outcomes: {
            criticalSuccess:
              'This was no omen—someone filed cold iron notches straight into the bell’s rim! Four homeless kami settle warmly into your keepsakes as you spot a trail of bronze shavings leading upriver.',
            success:
              'Fresh metal shavings prove the bell was sabotaged moments before the eclipse.',
            failure:
              'Smoke from the startled Paper-Lantern Spirit obscures the rim, though the bell’s fracture is unmistakable.',
          },
        },
      ],
      nextNodeId: 'bells-s0-combat',
      nextLabel: 'Calm the Startled Paper-Lantern Spirit',
    },
    'bells-s0-combat': {
      id: 'bells-s0-combat',
      type: 'combat',
      title: 'Sparks Beneath the Torii',
      location: 'Kiri-no-Minato · Torii Courtyard',
      encounter: compileEncounterSpec(BELLS_ACT1_ENCOUNTER_MAP.lanternSpirit),
      victoryFlag: 'bells_s0_spirit_calmed',
      nextNodeId: 'bells-s0-debrief',
    },
    'bells-s0-debrief': {
      id: 'bells-s0-debrief',
      type: 'debrief',
      title: 'Commission of the Traveling Shrine-Barge "Quiet Reed"',
      location: 'Kiri-no-Minato Harbor Pier',
      xpAward: 1000,
      goldAwardPerPc: 15,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      setsFlag: 'bells_s0_complete',
      baseSummary:
        'With the startled lantern spirit safely calmed and four displaced kami bonded as your personal **Kami-Bound Relics / Soul Seeds**, Shrine-Keeper Hana commissions Tengu pilot **Captain Renji Sato** and the shrine-barge *Quiet Reed*. Advance to **Level 2** and awaken your Primary Aspect!',
      chronicleSummary:
        'Witnessed the harbor bell crack during the eclipse, bonded four shrine kami, calmed the Paper-Lantern Spirit, and embarked aboard the Quiet Reed.',
      nextArcTeaser:
        'Next in Session 1 (Splinters of the Tide-Weir): follow stolen bronze shavings upriver to the Mist-Cedar sluice-gate.',
    },
  },
};

export const BELLS_SESSION_1: SessionModule = {
  id: 'bells-s01-splinters-of-the-tide-weir',
  schemaVersion: 2,
  sessionNumber: 1,
  title: 'Splinters of the Tide-Weir',
  subtitle: 'Act I, Chapter 1 · River Sluice Sabotage & Shrine-Kami Appeasement (Level 2)',
  golarionRegion: 'Minkai Coast · Mist-Cedar River Tide-Weir',
  levelRange: { min: 2, max: 2 },
  advancementXp: 1000,
  downtimeDays: 3,
  ventureCaptain: 'Shrine-Keeper Hana Morimoto',
  continuityNotes: '',
  foreshadowingSeeds: [],
  authoredBy: 'builtin',
  createdAt: '2026-12-28',
  summary:
    'Sail the Quiet Reed upriver following bronze shavings, drive Bell-Chip Gremlins off the wooden tide-weir, decode the Silent Clapper Cipher, and appease the frightened river-weir kami.',
  startNodeId: 'bells-s1-weir-explore',
  nodes: {
    'bells-s1-weir-explore': {
      id: 'bells-s1-weir-explore',
      type: 'exploration',
      title: 'Bronze Shavings on the Sluice-Gate',
      location: 'Mist-Cedar River · Wooden Tide-Weir Bridge',
      backdropUrl: BELLS_MAPS.tideWeirBridge.url,
      narration:
        'Captain Renji moors the *Quiet Reed* beside the groaning timber sluice-gate. Sooty gremlin prints streak the wet planks—and tucked beneath an overturned shrine lantern lies a wax-sealed strip of bronze shavings stamped with a Blood-Scroll shift cipher!',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-bells-s1-appease-weir',
          label: 'Offer river-salt and bow to calm the agitated weir-current',
          description: 'Honor Minkai river etiquette before stepping onto the sluice bridge (Nature or Religion DC 16).',
          skill: 'nature',
          dc: 16,
          setFlagOnSuccess: 'bells_tide_weir_appeased',
          outcomes: {
            criticalSuccess:
              'The rushing sluice drops six inches in gratitude—revealing a dry bronze tally strip notched with three cipher marks!',
            success:
              'Cool river mist curls peacefully around your ankles as the Tide-Weir Kami recognizes your respect.',
            failure:
              'Spray splashes across your boots as gremlins cackle from the winch-house ahead.',
          },
        },
      ],
      optionalPuzzle: BELLS_CLAPPER_CIPHER_PUZZLE,
      nextNodeId: 'bells-s1-combat',
      nextLabel: 'Confront the Bell-Chip Gremlins on the Tide-Weir Bridge',
    },
    'bells-s1-combat': {
      id: 'bells-s1-combat',
      type: 'combat',
      title: 'Sabotage at the Tide-Weir',
      location: 'Mist-Cedar River · Tide-Weir Bridge',
      encounter: compileEncounterSpec(BELLS_ACT1_ENCOUNTER_MAP.tideWeirGremlins),
      victoryFlag: 'bells_s1_weir_cleared',
      nextNodeId: 'bells-s1-debrief',
    },
    'bells-s1-debrief': {
      id: 'bells-s1-debrief',
      type: 'debrief',
      title: 'Tide-Weir Saved & Shavings Reclaimed',
      location: 'Aboard the Shrine-Barge "Quiet Reed"',
      xpAward: 500,
      goldAwardPerPc: 25,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      setsFlag: 'bells_s1_complete',
      baseSummary:
        'You saved the coastal rice flats from flooding and recovered the first pouch of temple bronze—pointing straight toward the harbor canal locks.',
      chronicleSummary:
        'Cleared Bell-Chip Gremlins from the Mist-Cedar Tide-Weir and recovered sabotaged bronze bell-shavings.',
      nextArcTeaser:
        'Next in Session 2 (The Moss-Bowl Wager): settle a dispute between a proud river kappa and tengu lacquer thieves.',
    },
  },
};

export const BELLS_SESSION_2: SessionModule = {
  id: 'bells-s02-moss-bowl-wager',
  schemaVersion: 2,
  sessionNumber: 2,
  title: 'The Moss-Bowl Wager',
  subtitle: 'Act I, Chapter 2 · Canal Kappa Etiquette & Threefold Basin Puzzle (Level 2)',
  golarionRegion: 'Minkai Coast · Moss-Bowl Harbor Canal Lock',
  levelRange: { min: 2, max: 2 },
  advancementXp: 1000,
  downtimeDays: 3,
  ventureCaptain: 'Shrine-Keeper Hana Morimoto',
  continuityNotes: '',
  foreshadowingSeeds: [],
  authoredBy: 'builtin',
  createdAt: '2026-12-28',
  summary:
    'Balance the sabotaged Threefold Offering Basins at the harbor canal lock, match wits with a proud river Kappa, and catch the Black-Feather Tengu stealing temple lacquer.',
  startNodeId: 'bells-s2-canal-explore',
  nodes: {
    'bells-s2-canal-explore': {
      id: 'bells-s2-canal-explore',
      type: 'exploration',
      title: 'The Three Offering Basins of Moss-Bowl Lock',
      location: 'Mist-Cedar Harbor · Stone Canal Lock',
      backdropUrl: BELLS_MAPS.canalWagerPier.url,
      narration:
        'Beside the mossy canal lock sits a proud turtle-shelled **Kappa** glaring at three stone offering bowls tipped crooked by retreating Tengu smugglers. Lady Tamamo’s foxfire paper-bird flutters down with a polite note: *"Balance the water without spilling on the cedar roots, and the river itself will vouch for you."*',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-bells-s2-kappa-bow',
          label: 'Offer the traditional deep water-bowl bow to the Moss-Bowl Kappa',
          description: 'Match the Kappa’s folkloric courtesy without spilling its crown-water (Diplomacy or Athletics DC 16).',
          skill: 'diplomacy',
          dc: 16,
          setFlagOnSuccess: 'bells_kappa_patron_won',
          outcomes: {
            criticalSuccess:
              'Delighted by your spotless etiquette, the Kappa bows back—sharing the exact balance secret for the three stone basins and promising to trip the fleeing Tengu!',
            success:
              'The Kappa nods solemnly, respecting your claim to recover the stolen temple lacquer.',
            failure:
              'The Kappa snorts suspiciously and splashes its heels across the wet timber dock.',
          },
        },
      ],
      optionalPuzzle: BELLS_TIDE_WEIR_PUZZLE,
      nextNodeId: 'bells-s2-combat',
      nextLabel: 'Corner the Tengu Bell-Thief at the Moored Sampans',
    },
    'bells-s2-combat': {
      id: 'bells-s2-combat',
      type: 'combat',
      title: 'The Moss-Bowl Canal Bout',
      location: 'Mist-Cedar Harbor · Canal Lock & Sampans',
      encounter: compileEncounterSpec(BELLS_ACT1_ENCOUNTER_MAP.canalWager),
      victoryFlag: 'bells_s2_canal_cleared',
      nextNodeId: 'bells-s2-debrief',
    },
    'bells-s2-debrief': {
      id: 'bells-s2-debrief',
      type: 'debrief',
      title: 'Canal Lacquer Restored · Advance to Level 3',
      location: 'Mist-Cedar Harbor Wharf',
      xpAward: 500,
      goldAwardPerPc: 35,
      reputationAward: 2,
      factionAffected: 'Verdant Wheel',
      setsFlag: 'bells_s2_complete',
      baseSummary:
        'With the stolen vermilion lacquer back in shrine hands and the harbor canals calm, the smuggler trail leads out into the fog-veiled Mist-Estuary. Advance to **Level 3**!',
      chronicleSummary:
        'Settled the Moss-Bowl canal dispute, balanced the shrine basins, and tracked the bell-thieves into the Mist-Estuary.',
      nextArcTeaser:
        'Next in Session 3 (Ink of the Blood-Scroll): intercept the Blood-Scroll Ink-Adept’s smuggling skiffs.',
    },
  },
};

export const BELLS_SESSION_3: SessionModule = {
  id: 'bells-s03-ink-of-the-blood-scroll',
  schemaVersion: 2,
  sessionNumber: 3,
  title: 'Ink of the Blood-Scroll',
  subtitle: 'Act I, Chapter 3 · Fog-Estuary Smuggler Raid (Level 3)',
  golarionRegion: 'Minkai Coast · Mist-Estuary Reed Sandbar',
  levelRange: { min: 3, max: 3 },
  advancementXp: 1000,
  downtimeDays: 3,
  ventureCaptain: 'Shrine-Keeper Hana Morimoto',
  continuityNotes: '',
  foreshadowingSeeds: [],
  authoredBy: 'builtin',
  createdAt: '2026-12-28',
  summary:
    'Poling silently through fog-thick reeds, intercept a Blood-Scroll Ink-Adept smuggling bronze bell-shards past a territorial Mist-Estuary Lesser Wyrm.',
  startNodeId: 'bells-s3-combat',
  nodes: {
    'bells-s3-combat': {
      id: 'bells-s3-combat',
      type: 'combat',
      title: 'Barges in the Mist-Estuary',
      location: 'Mist-Estuary · Reed Sandbar',
      encounter: compileEncounterSpec(BELLS_ACT1_ENCOUNTER_MAP.estuarySmugglers),
      victoryFlag: 'bells_blood_scroll_exposed',
      nextNodeId: 'bells-s3-debrief',
    },
    'bells-s3-debrief': {
      id: 'bells-s3-debrief',
      type: 'debrief',
      title: 'Blood-Scroll Manifest Seized · Advance to Level 4',
      location: 'Mist-Estuary Channel',
      xpAward: 1000,
      goldAwardPerPc: 55,
      reputationAward: 3,
      factionAffected: 'Vigilant Seal',
      setsFlag: 'bells_s3_complete',
      baseSummary:
        'The captured vermilion ledger reveals a midnight strike planned against the sea-cliff bronze foundry where Shrine-Keeper Hana is preparing to recast the First Ward-Bell! Advance to **Level 4**!',
      chronicleSummary:
        'Broke the Mist-Estuary smuggling ring and exposed the Blood-Scroll plot against the sea-cliff foundry.',
      nextArcTeaser:
        'Next in Session 4 (Hound of the Cracked Bell): defend the molten crucible and restore the First Ward-Bell.',
    },
  },
};

export const BELLS_SESSION_4: SessionModule = {
  id: 'bells-s04-hound-of-the-cracked-bell',
  schemaVersion: 2,
  sessionNumber: 4,
  title: 'Hound of the Cracked Bell',
  subtitle: 'Act I Finale · Sea-Cliff Bell Foundry Showdown (Level 4)',
  golarionRegion: 'Minkai Coast · Sea-Cliff Bronze Foundry Pavilion',
  levelRange: { min: 4, max: 4 },
  advancementXp: 1000,
  downtimeDays: 7,
  ventureCaptain: 'Shrine-Keeper Hana Morimoto',
  continuityNotes: '',
  foreshadowingSeeds: [],
  authoredBy: 'builtin',
  createdAt: '2026-12-28',
  summary:
    'Hold the sea-cliff foundry against Oni General Kurogane’s Barghest emissary while molten bronze pours into the First Ward-Bell mold, opening the inland road to Act II.',
  startNodeId: 'bells-s4-combat',
  nodes: {
    'bells-s4-combat': {
      id: 'bells-s4-combat',
      type: 'combat',
      title: 'Recasting the First Bell',
      location: 'Sea-Cliff Bronze Foundry Pavilion',
      encounter: compileEncounterSpec(BELLS_ACT1_ENCOUNTER_MAP.foundryShrineClimax),
      victoryFlag: 'bells_seal_1_restored',
      nextNodeId: 'bells-s4-debrief',
    },
    'bells-s4-debrief': {
      id: 'bells-s4-debrief',
      type: 'debrief',
      title: 'Act I Complete · The First Ward-Bell Rings Clear (Level 5!)',
      location: 'Mist-Cedar Harbor Torii & Quiet Reed',
      xpAward: 1000,
      goldAwardPerPc: 110,
      reputationAward: 4,
      factionAffected: 'Vigilant Seal',
      setsFlag: 'bells_oni_conspiracy_revealed',
      baseSummary:
        'One deep golden peal sweeps out across Mist-Cedar Harbor as the **First Ward-Bell** cools intact! From the fallen Barghest’s iron collar rises the crest of **Mountain Oni General Kurogane**, pointing inland up the Imperial Road toward Cedar-Peak Monastery. Advance to **Level 5**!',
      chronicleSummary:
        'Defeated the Hound of the Cracked Bell, recast the First Ward-Bell, opened Mist-Cedar’s Way-Shrine gate, and exposed Kurogane’s Bell-Breaker Coalition.',
      nextArcTeaser:
        'Ahead in Act II (Lanterns on the Imperial Road): sail the Quiet Reed inland toward the Silent Tea-House and Cedar-Peak Monastery.',
    },
  },
};

export const BELLS_ACT1_SESSIONS: readonly SessionModule[] = [
  BELLS_SESSION_0,
  BELLS_SESSION_1,
  BELLS_SESSION_2,
  BELLS_SESSION_3,
  BELLS_SESSION_4,
];
