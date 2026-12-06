import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S11_SILENT_SUN_CLIMAX_ENCOUNTER } from './sessionElevenEncounters';

const silentSunMesaMap = FUTURE_SESSION_BATTLEMAPS.silentSunMesaMap;
const manaWastesCanyonMap = FUTURE_SESSION_BATTLEMAPS.manaWastesCanyonMap;

export const nodes: Record<string, SessionNode> = {
  // 6. HIGH CAMP TRIANGULATION PUZZLE + FULL LONG REST BEFORE SILENT SUN CLIMAX!
  'node-s11-mesa-triangulation': {
    id: 'node-s11-mesa-triangulation',
    type: 'exploration',
    title: 'High Camp Triangulation: Pinpointing the Silent Sun Obelisk',
    location: 'Mana Wastes · Windward Ridge Overlook',
    backdropUrl: silentSunMesaMap,
    narration:
      'Twilight paints the red mesas violet as Stella Fane rolls Master Bruga’s sand-wagon behind a sheltered sandstone overhang. Take a full 8-hour Long Rest and Daily Preparations here before dawn—then plot your canyon survey bearings on the triangulation grid to find the hidden windward approach straight up to the unshielded Azlanti resonator obelisk!',
    allowExplorationActivityPick: true,
    restAvailability: 'full',
    recommendLongRest: true,
    restReason: 'The windward overhang is shielded from primal-rift drift—take a full 8-hour Long Rest & Daily Preparations before ascending Silent Sun Mesa!',
    nextNodeId: 'node-s11-silent-sun-climax',
    nextLabel: 'Ascend Silent Sun Mesa with Bruga’s Harmonic Dampener!',
    hotspots: [
      {
        id: 'hs-s11-camp-ward',
        exclusiveGroup: 's11-mesa-ward',
        label: 'Test Bruga’s Dampener Grounding Cables Before Dawn (Crafting)',
        description:
          'Check every copper clamp on the portable dampener pack so it links cleanly onto the obelisk dais under live astral fire.',
        skill: 'crafting',
        dc: 27,
        setFlagOnSuccess: 's11_dampener_prechecked',
        outcomes: {
          success:
            'Every clamp snaps tight with zero spark-leak—Master Bruga’s prototype is dialed in to the millimeter!',
          failure:
            'Fine alkali grit gums up one latch, though Stella helps wipe it clean before sunrise.',
        },
      },
      {
        id: 'hs-s11-camp-ward-magic',
        exclusiveGroup: 's11-mesa-ward',
        label: 'Fortify the Mesa Ascent with High-Rank Magic (Wall of Stone, Peaceful Bubble, or Telepathic Bond)',
        description:
          'Link your squad’s thoughts silently across the roaring sonic winds or reinforce the mesa’s rim-path with magic.',
        utilitySpell: { names: ['Wall of Stone', 'Peaceful Bubble', 'Telepathic Bond'], minRank: 4, minutes: 1 },
        setFlagOnSuccess: 's11_dampener_prechecked',
        outcomes: {
          success:
            'Your magic locks in seamless squad coordination even as the Silent Sun obelisk begins to wail at first light!',
        },
      },
      {
        id: 'hs-s11-secret-osirion-lens',
        label: 'Inspect the Scorched Relay Log Dropped Below the Mesa Rim (Hidden Secret)',
        description:
          'Pinned beneath a wind-blasted cairn lies a waxed Osirian papyrus-and-brass frequency sleeve.',
        skill: 'society',
        dc: 28,
        setFlagOnSuccess: 's11_secret_osirion_manifest',
        noticesSeedId: 'seed-s11-quantium-auction',
        lootFound: {
          name: 'Hidden Secret · Sphinx-River Harmonic Table & 320 gp in Osirian Gold Scarabs',
          gpValue: 320,
          description: 'Proves the cabal’s Silent Sun test-pulse was aimed directly at an ancient listening spire in Sothis—and signed by an emerald-sealed envoy attending Alkenstar’s Brass Auction (Session 12)!',
        },
        outcomes: {
          criticalSuccess:
            'Hidden Secret Uncovered! The waxed table links Alkenstar, the Silent Sun obelisk, and Sothis in Osirion—with auction lot numbers for three stolen Scrolls-School folios in Session 12!',
          success:
            'Hidden Secret Uncovered! You recover an Osirian frequency chart and 320 gp in gold scarabs tied straight to Quantium’s Envoy in Alkenstar!',
          failure:
            'Sun-bleached wax resists scraping until morning light hits the parchment.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s11-mesa-triangulation',
      title: 'Badlands Bearing Triangulation: Locate the Resonator Focal Point',
      subtitle: '3-Bearing Survey Grid Puzzle',
      prompt:
        'Plot the intersection of your canyon survey bearings on the 5×5 badlands map to pinpoint the exact mesa focal point and uncover the sheltered windward chimney leading straight onto the obelisk’s flank!',
      mechanic: {
        kind: 'triangulation',
        size: 5,
        bearings: [
          { name: 'Sinkhole Rim', x: 0, y: 1, dx: 1, dy: 0, flag: 's11_bearing_sinkhole', direction: 'E' },
          { name: 'Rift-Spire Outcrop', x: 2, y: 4, dx: 0, dy: -1, flag: 's11_bearing_spire', direction: 'N' },
          { name: 'Shuln Burrow Ridge', x: 4, y: 3, dx: -1, dy: -1, flag: 's11_bearing_burrow', direction: 'NW' },
        ],
      },
      clueFlags: [
        { flag: 's11_bearing_sinkhole', hint: 'Sinkhole Rim (0,1) points straight East along row 1.' },
        { flag: 's11_bearing_spire', hint: 'Rift-Spire Outcrop (2,4) points straight North up column 2.' },
        { flag: 's11_bearing_burrow', hint: 'Shuln Burrow Ridge (4,3) points diagonally Northwest through (3,2) and (2,1).' },
      ],
      dials: [],
      bypassSkill: 'survival',
      bypassDc: 28,
      failureHint: 'Follow Sinkhole Rim East along row 1 until it meets Rift-Spire Outcrop’s column 2!',
      setsFlagOnSolve: 's11_rift_triangulated',
      lootReward: {
        name: 'Triangulated Windward Flank & Alkenstar Field-Glass (260 gp)',
        gpValue: 260,
        description: 'Grants a concealed windward ascent onto Silent Sun Mesa (+2 Initiative in the climax!) plus a precision brass field-glass.',
      },
      solveNarration:
        'All three lines snap dead-center onto grid (2,1)! Stella grins and traces a sheltered windward chimney climbing straight up the mesa’s blind flank (+2 Initiative in the Silent Sun Climax!).',
      failNarration:
        'Shifting desert mirages blur the triangulation lines—you’ll have to scale the main southern trail at sunrise.',
    },
  },

  // 7. FIGHT 4: SILENT SUN MESA CLIMAX (Severe 120 XP · 2 Foes: Shining Child + Huge Melody on the Wind)
  'node-s11-silent-sun-climax': {
    id: 'node-s11-silent-sun-climax',
    type: 'combat',
    title: 'Heart of the Silent Sun: The Unshielded Resonator',
    location: 'Mana Wastes · Primal-Rift Resonator Mesa',
    encounter: S11_SILENT_SUN_CLIMAX_ENCOUNTER,
    victoryFlag: 's11_silent_sun_won',
    victoryNarration:
      'The blinding radiance of the Shining Child collapses into harmless gold motes as the howling Melody on the Wind fades into stillness across the crimson desert! Cracked down its obsidian core by Bruga’s Harmonic Dampener, the Azlanti resonator obelisk falls silent—its final etched brass band flashing unmistakable multi-continent coordinates linking Alkenstar straight to Osirion’s Sphinx River, and bearing the emerald auction seal of Quantium’s Envoy!',
    noticesSeedOnVictoryId: 'seed-s11-quantium-auction',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s11-canyon-resolution',
  },

  // 8. RESOLUTION: MULTI-CONTINENT NETWORK REVEALED
  'node-s11-canyon-resolution': {
    id: 'node-s11-canyon-resolution',
    type: 'conversation',
    title: 'Silence Over the Mesa: The Multi-Continent Network',
    location: 'Mana Wastes · Silent Sun Mesa Overlook',
    backdropUrl: silentSunMesaMap,
    npcId: 'npc-stella-fane',
    introNarration:
      'Hot desert wind sweeps quietly across the cracked obsidian obelisk as Venture-Captain Stella Fane kneels beside the cooled bronze calibration plates. Far on the eastern horizon, Alkenstar’s smoke plumes rise beneath a brilliant amber sky—and a silver Grand Lodge courier-hawk circles down with an urgent dispatch from Master Kreighton Shaine.',
    startTurnId: 'turn-s11-res-open',
    returnNodeId: 'node-s11-downtime',
    nextNodeId: 'node-s11-downtime',
    turns: {
      'turn-s11-res-open': {
        id: 'turn-s11-res-open',
        speakerName: 'Venture-Captain Stella Fane',
        speakerRole: 'Pathfinder Society Alkenstar Liaison',
        text:
          '“We just proved the nightmare scenario, Pathfinders: Siege Tower Seven, Aroden’s Arch, Escadar, Alkenstar, and now this canyon obelisk—they’re calibrating a single continental Starstone network aimed straight at Osirion next! And look at Kreighton Shaine’s falcon dispatch: the Nexian envoy from Quantium is hosting a black-market Brass Auction right on Alkenstar’s Embassy Row in five days—selling three stolen Scrolls-School folios that hold the Osirian spire’s true coordinates! How do we handle this silenced obelisk before we ride back?”',
        options: [
          {
            id: 'opt-s11-res-archive-rubbing',
            label: '“Take complete brass rubbings of the multi-continent matrix for Master Kreighton Shaine before sealing it!”',
            tone: 'Grand Archive',
            setsFlag: 's11_osirion_rubbings_taken',
            noticesSeedId: 'seed-s11-quantium-auction',
            concludesConversation: true,
            choice: {
              id: 's11_obelisk_fate',
              value: 'archive_rubbings',
              scope: 'party',
              summary: 'Captured full harmonic rubbings of the Silent Sun obelisk for Master Kreighton Shaine ahead of the Brass Auction.',
              traits: ['scholarly', 'thorough'],
              dmHook: 'Grants scholarly leverage during Session 12’s Gala Influence with Envoy Vaelor and Lady Selvara!',
            },
            outcomes: {
              success:
                'Stella helps press charcoal vellum over every Azlanti rune. “Kreighton Shaine’s going to dance on the ceiling when he sees these—and we’ll know immediately if Quantium’s Envoy tries to bluff us at the auction!”',
            },
          },
          {
            id: 'opt-s11-res-shatter-dais',
            label: '“Overload Bruga’s dampener one last time to permanently fuse the obelisk’s crystal heart into dead glass!”',
            tone: 'Vigilant Seal',
            setsFlag: 's11_obelisk_permanently_fused',
            noticesSeedId: 'seed-s11-quantium-auction',
            concludesConversation: true,
            choice: {
              id: 's11_obelisk_fate',
              value: 'fuse_obelisk_dead',
              scope: 'party',
              summary: 'Permanently fused the Silent Sun resonator obelisk into inert slag so the cabal can never re-ignite the Mana Wastes node.',
              traits: ['decisive', 'protective'],
              dmHook: 'Rattles Envoy Vaelor’s composure in Session 12 when he learns the canyon node is gone forever!',
            },
            outcomes: {
              success:
                'One roaring surge from Bruga’s dampener melts the obsidian core into quiet black glass. “Clean, final, and impossible to rebuild—now let’s go crash Quantium’s little gala!”',
            },
          },
        ],
      },
    },
  },

  // 9. DOWNTIME: FIVE DAYS RETURNING TO ALKENSTAR FOR THE BRASS AUCTION
  'node-s11-downtime': {
    id: 'node-s11-downtime',
    type: 'downtime',
    title: 'Dust to Velvet: Five Days Back in Alkenstar',
    location: 'Alkenstar · Skyside Lodge & Tailors’ Row',
    backdropUrl: manaWastesCanyonMap,
    narration:
      'Five brisk days back inside Alkenstar’s walls let your squad scrub canyon dust from your armor, tune Bruga’s salvaged field gear, and prepare formal attire for Master Kreighton Shaine’s imminent arrival ahead of the Brass Auction.',
    nextNodeId: 'node-s11-debrief',
    nextLabel: 'Conclude Session 11 & Prepare for Act III’s Finale',
    vignettes: [
      {
        id: 'vig-s11-stella',
        title: 'From Badlands Grit to Embassy Silk',
        npcId: 'npc-stella-fane',
        npcName: 'Venture-Captain Stella Fane',
        npcRole: 'Pathfinder Society Alkenstar Liaison',
        location: 'Skyside Tailor’s Loft',
        setup:
          'Venture-Captain Stella Fane grimaces humorously while adjusting a brass-buttoned dress coat over her concealed revolver holster.',
        prompt:
          '“Give me a sand-wagon and a six-shooter over Embassy Row champagne any day—but Kreighton Shaine’s right: we need those three Scrolls-School folios AND the Osirian spire coordinates out of Quantium’s hands. How are you approaching this high-society gala?”',
        responses: [
          {
            id: 'dt-s11-stella-charm',
            label: '“Smile, raise a glass, and out-talk Quantium’s Envoy in front of the entire Sky-Bazaar!”',
            tone: 'Diplomatic',
            reply:
              'Stella laughs aloud. “Now that I’ll pay gold to watch—just keep an eye on the vault door while they’re distracted!”',
            choice: {
              id: 's11_dt_gala_style',
              value: 'velvet_diplomacy',
              scope: 'character',
              summary: '{pc} looked forward to outmaneuvering Quantium’s Envoy with poise and wit at Alkenstar’s Brass Auction.',
              traits: ['diplomatic', 'poised'],
            },
          },
          {
            id: 'dt-s11-stella-heist',
            label: '“Let the auctioneer talk while we slip straight into the embassy vault and liberate our stolen folios!”',
            tone: 'Subtle',
            reply:
              'Stella winks with a crooked grin. “Classic Pathfinder tradecraft—I’ll keep the Shieldmarshal inspector busy by the punch bowl.”',
            choice: {
              id: 's11_dt_gala_style',
              value: 'vault_heist',
              scope: 'character',
              summary: '{pc} planned to turn the Brass Auction into a clean velvet-gloved vault extraction.',
              traits: ['cunning', 'bold'],
            },
          },
        ],
      },
    ],
  },

  // 10. DEBRIEF (HALF LEVEL — 500 XP, REMAINS LEVEL 10 INTO SESSION 12 FINALE!)
  'node-s11-debrief': {
    id: 'node-s11-debrief',
    type: 'debrief',
    title: 'Session 11 Complete: Canyon of the Silent Sun',
    location: 'The Mana Wastes · Dead-Magic Badlands',
    baseSummary:
      'Venturing deep into the dead-magic canyons beyond Alkenstar, your squad surveyed the badlands anomaly sectors, faced towering desert giants, planar Leng listeners, and a colossal burrowing Shuln, triangulated the hidden windward ascent onto Silent Sun Mesa, and silenced the unshielded Azlanti obelisk against a Shining Child and a Huge sonic Melody on the Wind—exposing the Split-Astrolabe’s multi-continent Starstone network!',
    xpAward: 500,
    goldAwardPerPc: 220,
    reputationAward: 2,
    factionAffected: 'Vigilant Seal',
    nextArcTeaser:
      '500 XP earned (halfway to Level 11)! Master Kreighton Shaine has arrived in Alkenstar for Act III’s velvet-gloved finale—Session 12: The Brass Auction of Quantium’s Envoy!',
  },
};
