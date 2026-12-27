import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import {
  S8_CLIFF_SEACAVE_ENCOUNTER,
  S8_SEA_CISTERN_ENCOUNTER,
} from './sessionEightEncounters';
const escadarCliffSeacaveMap = FUTURE_SESSION_BATTLEMAPS.escadarCliffSeacaveMap;
const escadarFortressMap = FUTURE_SESSION_BATTLEMAPS.escadarFortressMap;

export const nodes: Record<string, SessionNode> = {
  // 5. PLAYER-DRIVEN ACCUSATION COUNCIL (Consequences Matter!)
  'node-s8-accusation-council': {
    id: 'node-s8-accusation-council',
    type: 'conversation',
    title: 'Before the Admiralty: Name the Kortos Director',
    location: 'Escadar · Citadel Strategy Alcove',
    backdropUrl: escadarFortressMap,
    npcId: 'npc-ambrus-valsin',
    introNarration:
      'Valsin draws you into a curtained side alcove while Escadar’s marine sergeant waits for your arrest warrant. Calisro rests one hand on her boarding pistol, watching the gallery door.',
    startTurnId: 'turn-s8-accuse-open',
    returnNodeId: 'node-s8-sea-cistern-fight',
    nextNodeId: 'node-s8-sea-cistern-fight',
    restAvailability: 'none',
    restReason: 'The suspects are waiting in the next room—name your culprit before the window closes!',
    turns: {
      'turn-s8-accuse-open': {
        id: 'turn-s8-accuse-open',
        speakerName: 'Venture-Captain Ambrus Valsin',
        speakerRole: 'Chamberlain of the Grand Lodge',
        text:
          '“The Admiralty sergeant will only authorize one arrest before night watch locks the harbor chains. Look closely at what you uncovered—whose hand has been guiding Diobel, Aroden’s Arch, and Escadar’s mirrors?”',
        options: [
          {
            id: 'opt-s8-accuse-kest',
            label: 'Accuse Commodore Harlan Kest—the mastermind using Dren as a patsy and smuggling Azlanti optics through the Sea-Cistern!',
            tone: 'Sharp Deduction',
            setsFlag: 's8_mole_named_kest',
            concludesConversation: true,
            choice: {
              id: 's8_mole_accusation',
              value: 'accused_kest_correctly',
              scope: 'party',
              summary: 'Cleanly unmasked Commodore Harlan Kest as the Split-Astrolabe’s Kortos Director before Escadar’s Admiralty.',
              traits: ['perceptive', 'decisive'],
              dmHook: 'Earns Escadar Watch gratitude and catches Kest’s Sea-Cistern extraction aberrations Off-Guard on Round 1.',
            },
            outcomes: {
              success:
                'The instant Valsin speaks Kest’s name, the Commodore’s polite mask shatters! He snaps a silver whistle—cracking the gallery lamps in violet static—and bolts straight through the floor hatch toward the Sea-Cistern! Because you nailed him early, his smuggler cell is caught scrambling mid-load!',
            },
          },
          {
            id: 'opt-s8-accuse-dren',
            label: 'Accuse Quartermaster-Clerk Orlo Dren—the pyrite-wax stains on his ledger look damning.',
            tone: 'Hasty Arrest',
            setsFlag: 's8_false_accusation',
            concludesConversation: true,
            choice: {
              id: 's8_mole_accusation',
              value: 'accused_dren_mistakenly',
              scope: 'party',
              summary: 'Mistakenly arrested Quartermaster Dren, allowing Commodore Kest a ten-minute head start to trigger a fortress lockdown.',
              traits: ['impulsive'],
              dmHook: 'Kest reaches the Sea-Cistern prepared, though Dren quickly confesses Kest’s route so the pursuit continues.',
            },
            outcomes: {
              success:
                'As marines seize the wailing clerk, Dren screams Kest’s name—and you spin around just in time to see Commodore Kest already vanishing down the Sea-Cistern stair with a cool smirk! You sprint in pursuit into a primed cistern ambush!',
            },
          },
          {
            id: 'opt-s8-accuse-holt',
            label: 'Accuse Signal-Captain Maren Holt—her missing forty minutes on watch cannot be coincidence.',
            tone: 'Hasty Arrest',
            setsFlag: 's8_false_accusation',
            concludesConversation: true,
            choice: {
              id: 's8_mole_accusation',
              value: 'accused_holt_mistakenly',
              scope: 'party',
              summary: 'Mistakenly challenged Captain Holt, giving Commodore Kest a head start toward the Sea-Cistern.',
              traits: ['suspicious'],
              dmHook: 'Holt clears her name immediately and vows to guard the harbor cordon, while Kest’s cistern monsters wait ready.',
            },
            outcomes: {
              success:
                'Captain Holt’s fierce roar of outrage stops dead when the hospice healer bursts in confirming her alibi—and everyone realizes Commodore Kest has already slipped the gallery! Calisro kicks open the Sea-Cistern grate as you charge after him!',
            },
          },
        ],
      },
    },
  },

  // 6. FIGHT 2: SUBTERRANEAN SEA-CISTERN (Moderate 80 XP · 3 Enemies)
  'node-s8-sea-cistern-fight': {
    id: 'node-s8-sea-cistern-fight',
    type: 'combat',
    title: 'Beneath the Citadel: The Sea-Cistern Extraction',
    location: 'Escadar · Flooded Fortress Sea-Cistern',
    encounter: S8_SEA_CISTERN_ENCOUNTER,
    victoryFlag: 's8_sea_cistern_won',
    victoryNarration:
      'The towering Aqudel sinks beneath churning black ripples as the last Bogwid tumbles off the arched stone bridge! Beyond the iron sluice grate, Commodore Kest’s launch vanishes into the harbor fog—heading straight for the sheer coastal cliffs of the Outer Semaphore Citadel, where Escadar’s ancient hilltop heliograph crown stands ready to fire at dawn!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Corin Vance is waiting just beyond the harbor chain—grab 20 minutes of Treat Wounds and Refocus before boarding his darkened sloop.',
    nextNodeId: 'node-s8-corin-cliff-run',
  },

  // 7. DARK-WATER CLIFF APPROACH WITH CORIN VANCE (Exploration + Hidden First Age Secret + Optional Puzzle!)
  'node-s8-corin-cliff-run': {
    id: 'node-s8-corin-cliff-run',
    type: 'exploration',
    title: 'Running Dark Beneath the Cliffs of Erran',
    location: 'Escadar · Outer Citadel Sea-Cave Approach',
    backdropUrl: escadarCliffSeacaveMap,
    narration:
      'True to his Session 7 oath, Hydrographer Corin Vance ghosts his black-sailed sloop through the Outer Citadel’s reef shoals with oars muffled in wool. Moonbeams pierce a collapsed sea-cave skylight ahead, illuminating a smuggling dock—and the glowing emerald shimmer of something huge coiled beneath the bioluminescent kelp!',
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Corin holds steerage just outside the surf line—one quick 10-minute breather before rowing into the grotto.',
    derivedFlags: [
      {
        requiresAll: ['starstone_lodge_mole_suspected', 's2_second_ink_dispatch'],
        setsFlag: 'starstone_mole_case_proven',
      },
      {
        requiresAll: ['starstone_lodge_mole_suspected', 's3_mole_cipher_ledger'],
        setsFlag: 'starstone_mole_case_proven',
      },
      {
        requiresAll: ['s2_second_ink_dispatch', 's3_mole_cipher_ledger'],
        setsFlag: 'starstone_mole_case_proven',
      },
      {
        requiresAll: ['s3_mole_cipher_ledger', 's8_mole_named_kest'],
        setsFlag: 'starstone_mole_case_proven',
      },
      {
        requiresAll: ['s2_second_ink_dispatch', 's8_mole_named_kest'],
        setsFlag: 'starstone_mole_case_proven',
      },
    ],
    nextNodeId: 'node-s8-cliff-seacave-fight',
    nextLabel: 'Row Into the Moonlit Sea-Cave Grotto',
    hotspots: [
      {
        id: 'hs-s8-corin-currents',
        label: 'Read the Reef Eddies & Dragon-Wake',
        description: 'Peer through the clear turquoise surf where heavy wing-beats stirred the glowing plankton minutes ago.',
        skill: 'nature',
        dc: 23,
        setFlagOnSuccess: 's8_dragon_breath_read',
        lootFound: {
          name: "Resilient",
          gpValue: 340,
          equipmentSourceId: 'equipment:eSjQgsl3pYkirOwk',
          description: "Careful inspection of the reef reveals a sealed armor runestone among a wrecked naval survey kit.",
        },
        outcomes: {
          criticalSuccess:
            'Corin gasps as you point out iridescent shed scales wedged in the coral—a Young Coral Dragon! You map its preferred swoop lane and spot a camouflaged Sargassum Heap lurking beside the landing dock. You recover Resilient.',
          success:
            'Shed coral-pink scales and crushed kelp prove a territorial Coral Dragon guards the grotto channel alongside a predatory kelp mass. You recover Resilient.',
          failure:
            'Churning moonlight hides what moved beneath the reef ledges.',
        },
      },
      {
        id: 'hs-s8-hidden-azlanti-casket',
        label: 'Inspect the Submerged First Age Pillar Niche (Hidden Secret)',
        description: 'Half-buried behind a curtain of bioluminescent kelp sits a carved stone niche that predates Escadar’s fortress by millennia.',
        skill: 'religion',
        dc: 24,
        setFlagOnSuccess: 's8_secret_azlanti_casket',
        noticesSeedId: 'seed-s8-osirian-counter-sigil',
        lootFound: {
          name: 'First Age Azlanti Starstone Bearing Casket',
          gpValue: 260,
          description: 'A waterproof orichalcum compass-box holding a tarnished silver plate mapping three ancient harmonic relays: Kortos, Mana Wastes, and the Sphinx River in Osirion!',
        },
        outcomes: {
          criticalSuccess:
            'Hidden Secret Uncovered! Recognizing the pre-Earthfall Arodenic star-blessing etched around the niche, you pop the concealed latch—recovering an intact First Age Bearing Casket charting relays all the way to Sothis in Osirion!',
          success:
            'Hidden Secret Uncovered! You pry free a salt-sealed Azlanti casket proving the Split-Astrolabe’s network stretches far past Alkenstar into ancient Osirion!',
          failure:
            'Barnacles and surge currents keep the mossy stone seam hidden from quick inspection.',
        },
      },
      {
        id: 'hs-s8-muffled-oars',
        exclusiveGroup: 's8-skiff-approach',
        label: 'Rig Muffled Oarlocks & Storm-Sling Lines',
        description: 'Prep Corin’s landing skiff with wrapped rowlocks and quick-release grapnels before entering the grotto.',
        skill: 'survival',
        dc: 22,
        setFlagOnSuccess: 's8_skiff_rigged_quiet',
        outcomes: {
          success:
            'Your slick rigging keeps the skiff whisper-quiet right up to the timber dock—Corin flashes a silent thumbs-up from the tiller!',
          failure:
            'A stubborn oarlock creaks loudly in the cavern echo, alerting the grotto’s guardians.',
        },
      },
      {
        id: 'hs-s8-skiff-magic',
        exclusiveGroup: 's8-skiff-approach',
        label: 'Veil Corin’s Skiff with Silence, Veil of Privacy, Solid Fog, or Invisibility',
        description: 'Hush the slap of oars against the cavern walls or shroud the landing launch from keen draconic senses as you enter the grotto.',
        utilitySpell: { names: ['Silence', 'Veil of Privacy', 'Solid Fog', 'Invisibility'], minRank: 2, maxTargets: 4, minutes: 1 },
        setFlagOnSuccess: 's8_skiff_rigged_quiet',
        outcomes: {
          success:
            'Shrouded by your magic, Corin’s sloop glides ghost-quiet straight up to the timber grotto dock without tipping off the guardians.',
        },
      },
      {
        id: 'hs-s8-grotto-scry-magic',
        label: 'Scout the Sea-Cave Guardians with Clairvoyance, Clairaudience, Locate, or Telepathy',
        description: 'Project a magical sensor past the collapsed skylight to pinpoint the coiled dragon and whatever lurks inside the glowing kelp.',
        utilitySpell: { names: ['Clairvoyance', 'Clairaudience', 'Locate', 'Telepathy'], minRank: 3, minutes: 1 },
        setFlagOnSuccess: 's8_dragon_breath_read',
        outcomes: {
          success:
            'Your divination maps the Young Coral Dragon’s swoop lane and exposes a camouflaged Sargassum Heap coiled beside the landing dock before you row in!',
        },
      },
      {
        id: 'hs-s8-reef-passage-magic',
        label: 'Guide the Launch Past the Cliff Watch with Safe Passage, Water Breathing, Unfettered Movement, or Air Walk',
        description: 'Chart a magically shielded channel through the jagged shoals so Corin’s launch slips clear of Kest’s upper cliff sentries.',
        utilitySpell: { names: ['Safe Passage', 'Water Breathing', 'Unfettered Movement', 'Air Walk'], minRank: 2, maxTargets: 4, minutes: 1 },
        setFlagOnSuccess: 's8_cliff_watch_fooled',
        outcomes: {
          success:
            'Your spell guides the darkened launch cleanly through the reef shoals beneath Kest’s cliffside watch without drawing a single challenge lantern.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s8-kelp-lantern-cipher',
      title: 'Optional Naval Signal Puzzle: Corin’s Hooded Reef-Code',
      subtitle: 'Match Kest’s Three-Color Cliff Shutter Sequence',
      prompt:
        'Commodore Kest’s coastal watch flashes a three-color brass lantern code from the upper cliff window to verify friendly smuggling launches. Kest’s captured cipher-slip reads: “First flash honors the Deep (Blue), the Middle flash is always Sun-Gold (Amber), and the Final flash warns the Reef (Green).” Dial the three hooded shutter lenses to slip Corin’s sloop past the outer sentries!',
      dials: [
        {
          id: 'dial-s8-1',
          label: 'First Shutter Flash',
          options: ['Blue (Deep)', 'Amber (Sun-Gold)', 'Green (Reef)'],
          correctOption: 'Blue (Deep)',
        },
        {
          id: 'dial-s8-2',
          label: 'Middle Shutter Flash',
          options: ['Blue (Deep)', 'Amber (Sun-Gold)', 'Green (Reef)'],
          correctOption: 'Amber (Sun-Gold)',
        },
        {
          id: 'dial-s8-3',
          label: 'Final Shutter Flash',
          options: ['Blue (Deep)', 'Amber (Sun-Gold)', 'Green (Reef)'],
          correctOption: 'Green (Reef)',
        },
      ],
      bypassSkill: 'society',
      bypassDc: 23,
      setsFlagOnSolve: 's8_cliff_watch_fooled',
      solveNarration:
        'Spot-on! Two distant shutter-clicks acknowledge your Blue–Amber–Green code from the cliff turret—the outer watch waves Corin’s dark-sailed sloop cleanly into the sea-cave!',
      failNarration:
        'The cliff lantern flickers suspiciously, though Corin slips under the basalt overhang before they raise an alarm.',
    },
  },

  // 8. FIGHT 3: MOONLIT SEA-CAVE GROTTO (Moderate 80 XP · 2 Enemies: Young Coral Dragon + Sargassum Heap)
  'node-s8-cliff-seacave-fight': {
    id: 'node-s8-cliff-seacave-fight',
    type: 'combat',
    title: 'Moonlit Sea-Cave: The Coral Dragon’s Toll',
    location: 'Escadar · Outer Citadel Sea-Cave Grotto',
    encounter: S8_CLIFF_SEACAVE_ENCOUNTER,
    victoryFlag: 's8_cliff_seacave_won',
    victoryNarration:
      'With a resonant hiss of steaming brine, Vaelorix the Young Coral Dragon breaks off into the moonlit surf—leaving behind the reef-rubies Kest paid her—as the last tangled kelp fronds collapse! Corin Vance eases his dark-sailed sloop right alongside the timber dock beneath the overhanging limestone arch. Above you, only the Outer Bastion Gatehouse and the Semaphore Crown remain.',
    allowPostCombatRecovery: true,
    restAvailability: 'full',
    recommendLongRest: true,
    restReason: 'Corin Vance’s concealed sea-cave grotto is dry, hidden from the Citadel battlements, and safe for an 8-hour Long Rest & Daily Preparations before Day 2’s Severe Gatehouse + Extreme Semaphore Finale!',
    nextNodeId: 'node-s8-seacave-camp',
  },
};
