import { ASHES_BACKDROP_URIS } from './artMetadata';
import type {
  ChaseScene,
  ConversationScene,
  DowntimeScene,
  ExplorationScene,
  HubScene,
  InfiltrationScene,
  SessionNode,
} from '../../../types/pf2e';

/**
 * Rich non-combat scenes for Act II (Sessions 5-8, Levels 5-7):
 * Lepidstadt timed investigation hub + 3 leads, Foundry pressure-valve puzzle & forge downtime,
 * House Evelina PF2e Timed Infiltration (clean bypasses gatehouse combat!) + parley,
 * Carrion Hill prisoner-cart chase, and Act II victory downtime.
 */

// --- Session 5: Timed Lepidstadt Investigation Hub (2 segments across 3 leads) ---
export const S5_LEPIDSTADT_HUB: HubScene = {
  id: 'ashes-s5-lepidstadt-hub',
  type: 'hub',
  title: 'Evening Leads Before the Auction Bell',
  location: 'Lepidstadt · University Quarter & Gas-Lamp Lanes',
  backdropUrl: ASHES_BACKDROP_URIS.lepidstadtHall,
  restAvailability: 'short_only',
  restReason: 'Only two hours remain before midnight bidding opens inside the private reliquary annex.',
  narration:
    'With Lady Dracov’s council chamber behind you, rain glistens on Lepidstadt’s cobbles. Midnight bidding opens in **two hours (2 Time Segments)**—enough time to pursue **two of three local leads** before moving into the fog-drenched alley behind the auction annex.',
  maxTimeSegments: 2,
  minTimeSegmentsRequired: 1,
  segmentMinutes: 60,
  leads: [
    {
      id: 'lead-s5-university',
      title: 'Consult the Lepidstadt University Provenance Desk',
      location: 'Lepidstadt University · Antiquarian Wing',
      category: 'Investigation',
      description: 'Cross-check Corvus’s crate numbers against Lastwall refugee inventories to identify the hidden daemon broker.',
      targetNodeId: 'ashes-s5-lead-university',
      timeCostSegments: 1,
    },
    {
      id: 'lead-s5-undertaker',
      title: 'Question the Night-Cart Undertakers',
      location: 'Old Mill Lane · Coffin-Maker’s Yard',
      category: 'Conversation',
      description: 'Learn which shadowed alley doors the auction’s undead guards patrol—and what wards protect the cellar.',
      targetNodeId: 'ashes-s5-lead-undertaker',
      timeCostSegments: 1,
    },
    {
      id: 'lead-s5-bidder-pass',
      title: 'Tail a Masked Reliquary Bidder',
      location: 'Spiral Square · Velvet Tea-Parlor',
      category: 'Investigation',
      description: 'Lift an authentic velvet bidder’s token and trace the crimson Caliphas wax seal.',
      targetNodeId: 'ashes-s5-lead-bidder-pass',
      timeCostSegments: 1,
    },
    {
      id: 'lead-s5-seventh-lantern-audit',
      title: 'Audit Palatine Seal #19 · The Seventh Lantern (Secret Lead)',
      location: 'Palatine Hall · Sealed Diplomatic Pouch Vault',
      category: 'Investigation',
      description:
        'Follow the notched Seal #19 countermark & Corvus’s PYRE dispatch into Lady Dracov’s midnight courier vault to unmask the mole inside the Palatine Council.',
      targetNodeId: 'ashes-s5-lead-seal-audit',
      timeCostSegments: 1,
      hiddenUntilFlag: 'ashes_seventh_lantern_clue',
      optional: true,
    },
  ],
  climaxNodeId: 'ashes-s5-alley-combat',
  climaxLabel: 'Approach the Fog-Shrouded Auction Alley',
};

export const S5_LEAD_UNIVERSITY: ExplorationScene = {
  id: 'ashes-s5-lead-university',
  type: 'exploration',
  title: 'The University Provenance Registry',
  location: 'Lepidstadt University · Antiquarian Wing',
  backdropUrl: ASHES_BACKDROP_URIS.lepidstadtHall,
  narration:
    'Beneath flickering gas-jets, dusty Lastwall salvage ledgers stack high around the provenance lectern. A nervous graduate archivist gives you thirty quiet minutes among the manifests.',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s5-daemon-lore',
      label: 'Trace the sulfur-ink consignment stamps',
      description: 'Identify what fiendish intermediary uses Abaddon soul-seal ciphers in Ustalavic private auctions (Religion or Arcana DC 20).',
      skill: 'religion',
      dc: 20,
      setFlagOnSuccess: 'ashes_s5_venedaemon_identified',
      outcomes: {
        criticalSuccess:
          'You pinpoint the signature of a Venedaemon soul-broker—weak to good/holy force, fond of arcane mirrors, and obsessed with silver-trimmed contracts.',
        success: 'The consignor’s seals match a Venedaemon broker trading in stolen mortal soul-sparks.',
        failure: 'The cipher clearly points to an extraplanar broker, though its exact breed stays veiled.',
        criticalFailure: 'Smudged sulfur-ink obscures the ledger margin.',
      },
    },
    {
      id: 'hs-s5-malrik-dossier',
      label: 'Inspect a sealed Lastwall Armorer’s Affidavit on Sir Malrik',
      description:
        'Review salvaged Vigil field depositions describing how the Whispering Way forged a cursed binding into the fallen Third Sun-Lance knight (Society or Religion DC 19).',
      skill: 'society',
      dc: 19,
      setFlagOnSuccess: 'ashes_malrik_clue_2_rivet',
      noticesSeedId: 'ashes-seed-malrik-oath',
      outcomes: {
        criticalSuccess:
          'A chilling discovery! A dying Vigil armorer swore that Sir Malrik never betrayed Lastwall—Whispering Way necromancers hammered a **false violet soul-rivet** straight through his cracked breastplate to overwrite his oath and chain him to the Broken Bridge!',
        success:
          'The Lastwall affidavit confirms Sir Malrik’s undead rage is artificially forced by a Whispering Way **soul-rivet** bolted into his breastplate.',
        failure: 'Water damage smears the armorer’s handwriting beneath the Ozem regimental seal.',
      },
    },
  ],
  nextLabel: 'Return to Lepidstadt Hub',
  nextNodeId: 'ashes-s5-lepidstadt-hub',
  returnNodeId: 'ashes-s5-lepidstadt-hub',
};

export const S5_LEAD_UNDERTAKER: ConversationScene = {
  id: 'ashes-s5-lead-undertaker',
  type: 'conversation',
  title: 'Whisper of the Night-Cart Men',
  location: 'Old Mill Lane · Coffin-Maker’s Yard',
  backdropUrl: ASHES_BACKDROP_URIS.lepidstadtHall,
  introNarration:
    'In the drizzling dark behind Old Mill Lane, two gravediggers unload empty pine boxes while glancing nervously toward the velvet-draped annex two streets over.',
  startTurnId: 'turn-s5-undertaker',
  returnNodeId: 'ashes-s5-lepidstadt-hub',
  nextNodeId: 'ashes-s5-lepidstadt-hub',
  turns: {
    'turn-s5-undertaker': {
      id: 'turn-s5-undertaker',
      speakerName: 'Foreman Kaspar Grin',
      speakerRole: 'Lepidstadt Night-Cart Master',
      text: '"Keep your voice down, strangers! My lads saw pale shadow-things slipping out of the annex alley last night—and a silver hall-mirror downstairs that fogs up even when nobody is breathing in front of it. Why are you poking into rich folks’ midnight sales?"',
      options: [
        {
          id: 'opt-s5-undertaker-dip',
          label: '"Those crates hold stolen Lastwall saints—help us stop a haunt before it hits your street (Diplomacy DC 19)."',
          skill: 'diplomacy',
          dc: 19,
          setsFlag: 'ashes_s5_alley_intel',
          concludesConversation: true,
          outcomes: {
            criticalSuccess:
              'Kaspar spits over his shoulder for luck and sketches the cellar stair: "Two shadow-spawn roost above the coal-hatch, and drape white linen over that silver mirror before you step past it!"',
            success: 'Kaspar warns you about the shadow-spawn perched in the rear alley and the cursed silver mirror inside.',
            failure: 'Kaspar pulls his wool cap low: "Just stay off Old Mill Lane if shooting starts."',
          },
        },
        {
          id: 'opt-s5-undertaker-pay',
          label: 'Offer practical Lastwall watch-thanks and ask about the delivery wagons (Society DC 19).',
          skill: 'society',
          dc: 19,
          setsFlag: 'ashes_s5_evelina_wagons',
          concludesConversation: true,
          outcomes: {
            success:
              'Kaspar nods toward the south road: "Black lacquered coaches with rose-red lanterns—same livery as Countess Evelina’s Caliphas factors."',
            failure: 'Kaspar shakes his head; the coaches came in after curfew with shuttered lanterns.',
          },
        },
      ],
    },
  },
};

export const S5_LEAD_BIDDER_PASS: ExplorationScene = {
  id: 'ashes-s5-lead-bidder-pass',
  type: 'exploration',
  title: 'Shadowing the Crimson-Sealed Bidder',
  location: 'Spiral Square · Velvet Tea-Parlor',
  backdropUrl: ASHES_BACKDROP_URIS.lepidstadtHall,
  narration:
    'A gloved Caliphas agent sits alone beside a fogged tea-parlor window, adjusting a silver-filigree bidder’s mask before walking toward the private annex.',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s5-lift-token',
      label: 'Lift a duplicate velvet bidder’s chit & crimson wax note',
      description: 'Slip past the tea-table or read the agent’s open carriage voucher (Stealth or Thievery DC 20).',
      skill: 'stealth',
      dc: 20,
      setFlagOnSuccess: 'ashes_s5_bidder_chit',
      goldFoundGp: 25,
      outcomes: {
        criticalSuccess:
          'You lift a spare silver bidder’s chit and copy Countess Evelina’s Caliphas banking cipher cleanly—plus pocket a 25 gp auction pledge coin left behind!',
        success: 'You secure the Caliphas agent’s spare bidder chit and 25 gp in unclaimed pledge silver.',
        failure: 'The agent pockets the chit cleanly, though you note the crimson rose-wax seal on their cuff.',
        criticalFailure: 'A rattling saucer draws a cold glance as the agent hurries out into the rain.',
      },
    },
  ],
  nextLabel: 'Return to Lepidstadt Hub',
  nextNodeId: 'ashes-s5-lepidstadt-hub',
  returnNodeId: 'ashes-s5-lepidstadt-hub',
};

// --- Session 6: Foundry Exploration + Kiln Pressure Puzzle & Forge Downtime ---
export const S6_KILN_INSPECTION: ExplorationScene = {
  id: 'ashes-s6-kiln-inspection',
  type: 'exploration',
  title: 'Master Brek’s Annealing Manifold',
  location: 'Silver-Glass Foundry · Mid-Floor Kiln Gallery',
  backdropUrl: ASHES_BACKDROP_URIS.caliphasFoundry,
  restAvailability: 'short_only',
  maxShortRests: 1,
  narration:
    'Warm drafts still drift from Master Brek’s banked silver-glass furnaces. Cracked annealing trays line the brick floor while four brass steam-pressure valves hiss unevenly beside a locked rack of flawless reserve lenses.',
  allowExplorationActivityPick: true,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s6-brek-ledger',
      label: 'Read Master Brek’s silver-tempering notebook',
      description: 'Learn what kept the kiln-master’s spirit bound and how the four pressure flues balance (Crafting or Occultism DC 19).',
      skill: 'crafting',
      dc: 19,
      setFlagOnSuccess: 'ashes_s6_kiln_notes_read',
      outcomes: {
        criticalSuccess:
          'Brek’s last entry reveals Whispering Way agents sabotaged his main flue to starve Lantern Watch of fog-piercing lenses—balancing all four valves to 2 bars unlocks his reserve silver rack!',
        success:
          'Brek died trying to keep his silver-glass lenses out of cultist hands; equalizing the four pressure columns to 2 bars opens his reserve cabinet.',
        failure: 'Soot smudges the technical numbers, though the four bronze gauges clearly share an equalized mark at 2.',
        criticalFailure: 'Dry ash coughs up from the scorched ledger pages.',
      },
    },
    {
      id: 'hs-s6-soothe-geist',
      label: 'Speak a Pharasmin craftsman’s prayer over Brek’s shattered bench',
      description: 'Acknowledge Master Brek’s unfinished craft to ease the foundry’s angry haunt (Religion or Diplomacy DC 20).',
      skill: 'religion',
      dc: 20,
      setFlagOnSuccess: 'ashes_s6_brek_honored',
      outcomes: {
        criticalSuccess:
          'The trembling glass racks grow still for a breathless moment—a faint whisper thanks you for carrying his silver light back to the wall.',
        success: 'The rattling tongs settle gently across the brick hearth.',
        failure: 'Cold drafts still swirl around the upper kiln stair.',
        criticalFailure: 'A pane of scrap glass cracks sharply overhead.',
      },
    },
    {
      id: 'hs-s6-salvage-silver',
      label: 'Collect cooled silver-glass ingots from the slag trough',
      description: 'Recover intact silvered stock Tomas can melt down for Lantern Watch arrowheads and mirrors (Thievery or Athletics DC 19).',
      skill: 'thievery',
      dc: 19,
      setFlagOnSuccess: 'ashes_s6_ingots_salvaged',
      goldFoundGp: 35,
      outcomes: {
        criticalSuccess: 'You pry loose 35 gp worth of pure silvered-glass stock without cracking a single edge.',
        success: 'You gather 35 gp in usable silvered foundry blanks.',
        failure: 'Heat-fused slag holds the ingots tight.',
      },
    },
  ],
  optionalPuzzle: {
    id: 'puz-s6-kiln-pressure',
    title: 'Master Brek’s Annealing Flue Manifold',
    subtitle: 'Four-Chamber Pressure Equalization Puzzle',
    prompt:
      'Four brass annealing chambers (Main Hearth, Silver Vat, North Flue, Cooling Rack) must all equalize at exactly 2 pressure bars in 4 moves or fewer to release Master Brek’s reserve silver-lens locker without cracking the glass.',
    mechanic: {
      kind: 'pressure',
      chambers: ['Main Hearth', 'Silver Vat', 'North Flue', 'Cooling Rack'],
      initial: [5, 0, 3, 0],
      target: [2, 2, 2, 2],
      maxMoves: 4,
    },
    clueFlags: [
      {
        flag: 'ashes_s6_kiln_notes_read',
        hint: 'Brek’s Margin Diagram: Vent 2 bars from Main Hearth into Silver Vat, 1 bar from Main Hearth into Cooling Rack, and 1 bar from North Flue into Cooling Rack!',
      },
    ],
    dials: [],
    bypassSkill: 'crafting',
    bypassDc: 21,
    failureHint: 'Move 3 units out of Main Hearth (2 to Silver Vat, 1 to Cooling Rack) and 1 unit from North Flue into Cooling Rack.',
    setsFlagOnSolve: 'ashes_s6_reserve_lenses_saved',
    lootReward: {
      name: 'Master Brek’s Reserve Bullseye Lenses & Silver Blank (55 gp)',
      gpValue: 55,
      description: 'Flawless spare lenses prized by Tomas Vane and Ustalavic lantern-smiths.',
    },
    solveNarration:
      'All four mercury gauges settle dead-level at 2 bars! The iron locker springs wide to reveal Master Brek’s reserve silver lenses intact.',
    failNarration:
      'Steam hisses safely up the chimney while the reserve locker stays clamped shut. The stair to the main kiln still awaits.',
  },
  nextLabel: 'Enter the Annealing Vault',
  nextNodeId: 'ashes-s6-annealing-combat',
};

export const S6_FORGE_EVENING_DOWNTIME: DowntimeScene = {
  id: 'ashes-s6-forge-evening',
  type: 'downtime',
  title: 'Silver Light Along the Curtain Wall',
  location: 'Lantern Watch · Newly Lit Ramparts',
  backdropUrl: ASHES_BACKDROP_URIS.lanternWatch,
  narration:
    'That night, Tomas Vane locks the last tempered silver-glass lens into Lantern Watch’s southern tower. When the oil wick catches, a crisp cone of pale silver light slashes thirty paces deeper into the Gravelands mist, drawing cheers from every sentry on the wall.',
  nextNodeId: 'ashes-s6-debrief',
  nextLabel: 'Log the Bastion Upgrade & Advance to Level 6',
  vignettes: [
    {
      id: 'vig-s6-tomas',
      title: 'Dwarven Stout Under the New Beacon',
      npcId: 'ashes-npc-tomas-graves',
      npcName: 'Tomas "Cinder" Vane',
      npcRole: 'Lantern Watch Quartermaster & Smith',
      location: 'South Beacon Tower',
      setup:
        'Tomas raises two tin mugs of dark stout beneath the humming silvered beam, his soot-streaked face beaming with rare pride.',
      prompt:
        '"Look at that beam cut the fog—old Master Brek would have wept to see his craft shining on the ash-line again. Now tell me true: when you walk into Countess Evelina’s velvet Caliphas manor next, do you think Ustalav’s highborn are ready for folk like us?"',
      responses: [
        {
          id: 'dt-s6-tomas-toast',
          label: '"They do not have to like us—they just have to answer for selling stolen souls."',
          tone: 'Blunt',
          reply:
            'Tomas clinks his mug hard against yours. "Damn right! Carry one of Brek’s hand-lanterns into her salon—let the vampires see honest silver coming!"',
          choice: {
            id: 'ashes_s6_caliphas_mood',
            value: 'defiant',
            scope: 'character',
            summary: '{pc} toasted Tomas beneath the silvered beacon, vowing to hold Caliphas’s conspirators accountable.',
            traits: ['blunt', 'resolute'],
            note: '{pc} carries zero patience for noble profiteers hiding behind velvet.',
          },
        },
        {
          id: 'dt-s6-tomas-careful',
          label: '"We will go in quiet first—velvet courts have sharp knives behind every curtain."',
          tone: 'Measured',
          reply:
            'Tomas nods approvingly. "Wise head on your shoulders. Sneak past her gate-thralls if you can, and save your thunder for the Countess herself."',
          choice: {
            id: 'ashes_s6_caliphas_mood',
            value: 'cautious',
            scope: 'character',
            summary: '{pc} resolved to infiltrate House Evelina quietly rather than walk into a gilded trap.',
            traits: ['measured', 'tactical'],
            note: '{pc} prefers clean infiltration against Caliphas’s vampire court.',
          },
        },
      ],
    },
  ],
};

// --- Session 7: House Evelina PF2e Timed Infiltration (Clean bypasses gatehouse combat!) + Parley ---
export const S7_ESTATE_INFILTRATION: InfiltrationScene = {
  id: 'ashes-s7-estate-infiltration',
  type: 'infiltration',
  title: 'Midnight Masque of House Evelina',
  location: 'Caliphas · Grounds of Countess Evelina’s Estate',
  backdropUrl: ASHES_BACKDROP_URIS.caliphasFoundry,
  restAvailability: 'full',
  narration:
    'Crimson coach-lanterns glow along the wrought-iron perimeter of House Evelina’s Caliphas town-estate. Rather than charging straight into her livery-clad coach-yard thralls, execute a **PF2e Timed Infiltration**: choose an Entry Vector, accumulate **6 Infiltration Points**, and keep **Estate Awareness below 10**.\n\nA **Clean Infiltration** slips silently past the Crimson Coach-Yard Thralls directly into the Portrait Gallery with Lady Evelina’s parlor-key and 45 gp in confiscated blood-tithe! Blowing cover wakes the coach-yard garrison and forces you to fight through the iron gatehouse.',
  targetInfiltrationPoints: 6,
  maxAwareness: 10,
  cleanXpReward: 80,
  blownXpReward: 30,
  beatMinutes: 10,
  entryVectors: [
    {
      id: 'vec-s7-coal-chute',
      label: 'Servants’ Wine & Coal Cellar',
      description: 'Slip down the narrow delivery grating behind the kitchen alley in absolute quiet (0 starting Awareness).',
      startingAwareness: 0,
      setsFlag: 'ashes_s7_entry_cellar',
    },
    {
      id: 'vec-s7-masque-invite',
      label: 'Forged Palatine Masquerade Invitation',
      description: 'Walk through the side garden gate wearing Lepidstadt auction masks and Lady Dracov’s ribbon (+1 Awareness).',
      startingAwareness: 1,
      setsFlag: 'ashes_s7_entry_masque',
    },
    {
      id: 'vec-s7-gargoyle-roof',
      label: 'Rain-Slick Gargoyle Roofline',
      description: 'Scale the slate conservatory eaves to drop straight onto the portrait gallery balcony (+2 Awareness).',
      startingAwareness: 2,
      setsFlag: 'ashes_s7_entry_roof',
    },
  ],
  awarenessThresholds: [
    {
      points: 3,
      title: 'Hushed Footsteps in the Courtyard',
      effectDescription: 'Two crimson-coated coachmen sweep lantern beams across the boxwood hedges.',
    },
    {
      points: 6,
      title: 'Iron Gate Bolts Drawn',
      effectDescription: 'The estate steward sends a pale spawn to check the cellar latches—one major slip will raise the alarm!',
    },
    {
      points: 9,
      title: 'Coach-Yard Garrison Alerted',
      effectDescription: 'Silver whistles rise toward lips along the carriage arch! Any further noise forces open battle at the gatehouse.',
    },
  ],
  obstacles: [
    {
      id: 'inf-s7-iron-perimeter',
      stageLabel: 'Outer Wall',
      title: 'Wrought-Iron Spikes & Silver-Bell Ivy',
      description: 'Razor ivy laced with tiny chime-threads drapes the high perimeter wall around the estate garden.',
      pointsRequired: 2,
      approaches: [
        {
          id: 'inf-s7-1a',
          label: 'Unhook the silver chime-threads without a tremor (Thievery DC 20)',
          skill: 'thievery',
          dc: 20,
          flavor: 'Pinch each bell-clapper with waxed cloth as you pass through.',
        },
        {
          id: 'inf-s7-1b',
          label: 'Scale the wet ivy-free limestone buttress (Athletics DC 20)',
          skill: 'athletics',
          dc: 20,
          flavor: 'Climb straight up the carved corner stonework above the chimes.',
        },
        {
          id: 'inf-s7-1c',
          label: 'Read the nocturnal garden fog to cross unseen (Nature DC 20)',
          skill: 'nature',
          dc: 20,
          flavor: 'Time your dash with the damp lake breeze rattling the cypress boughs.',
        },
      ],
    },
    {
      id: 'inf-s7-coachmen',
      stageLabel: 'Courtyard',
      title: 'Crimson-Livery Coachmen & Bloodhounds',
      description: 'Two enthralled grooms walk pale hunting hounds beside the shuttered Caliphas coaches.',
      pointsRequired: 2,
      approaches: [
        {
          id: 'inf-s7-2a',
          label: 'Glide through the carriage wheel-shadows upwind (Stealth DC 21)',
          skill: 'stealth',
          dc: 21,
          flavor: 'Mask your scent behind spilled lamp-oil and wet cobbles.',
        },
        {
          id: 'inf-s7-2b',
          label: 'Present Lepidstadt banking credentials with icy noble poise (Deception DC 21)',
          skill: 'deception',
          dc: 21,
          flavor: 'Wave the grooms back to their horses like an impatient Caliphas creditor.',
        },
        {
          id: 'inf-s7-2c',
          label: 'Soothe the restless hounds with quiet primal cadence (Nature DC 20)',
          skill: 'nature',
          dc: 20,
          flavor: 'Settle the dogs back onto their straw without a single bark.',
        },
      ],
    },
    {
      id: 'inf-s7-steward-pantry',
      stageLabel: 'Inner Wing',
      title: 'The Steward’s Blood-Ledger Pantry',
      description: 'A tight-lipped major-domo checks velvet dinner invitations at the service stair leading up to the portrait gallery.',
      pointsRequired: 2,
      approaches: [
        {
          id: 'inf-s7-3a',
          label: 'Cite Caliphas Palatine etiquette to brush past unquestioned (Society DC 21)',
          skill: 'society',
          dc: 21,
          flavor: 'Name-drop Lady Dracov’s magistrate seal in a crisp whisper.',
        },
        {
          id: 'inf-s7-3b',
          label: 'Sense and sidestep the blood-ink threshold glyph (Occultism DC 21)',
          skill: 'occultism',
          dc: 21,
          flavor: 'Step cleanly over the crimson sigil painted beneath the runner rug.',
        },
        {
          id: 'inf-s7-3c',
          label: 'Vault silently up the dumbwaiter shaft into the gallery alcove (Acrobatics DC 21)',
          skill: 'acrobatics',
          dc: 21,
          flavor: 'Hoist up the oiled rope-pulley behind the pantry screen.',
        },
      ],
    },
  ],
  cleanInfiltrationFlag: 'ashes_s7_infiltration_clean',
  cleanBonusFlags: ['ashes_s7_gatehouse_bypassed'],
  cleanLoot: {
    name: 'Steward’s Silver Parlor-Key & Confiscated Coin (45 gp)',
    gpValue: 45,
    description: 'Lifted silently during the Midnight Masque infiltration without waking the coach-yard thralls.',
  },
  blownCoverFlag: 'ashes_s7_cover_blown',
  cleanSummary:
    'Flawless midnight tradecraft! You glide past House Evelina’s crimson coach-yard without alerting a single thrall—bypassing the outer gatehouse clash entirely and emerging directly inside the candlelit Portrait Gallery!',
  blownCoverSummary:
    'A silver alarm whistle pierces the misty garden! House Evelina’s crimson coach-yard thralls surge out of the carriage arch, forcing you to cut through the gatehouse first!',
  cleanNextNodeId: 'ashes-s7-salon-approach',
  blownNextNodeId: 'ashes-s7-gatehouse-combat',
};

export const S7_EVELINA_PARLEY: ConversationScene = {
  id: 'ashes-s7-evelina-parley',
  type: 'conversation',
  title: 'Toast Before Dawn',
  location: 'House Evelina · Candlelit Banquet Salon',
  backdropUrl: ASHES_BACKDROP_URIS.caliphasFoundry,
  restAvailability: 'none',
  restReason: 'Dawn is minutes away and Countess Evelina already knows you are at the banquet doors.',
  introNarration:
    'Tall double doors part onto a long walnut banquet table set with untouched crystal goblets. At the far dais, Countess Evelina swirls crimson wine in a silver chalice, smiling as though you were late dinner guests.',
  startTurnId: 'turn-evelina-greeting',
  returnNodeId: 'ashes-s7-evelina-combat',
  nextNodeId: 'ashes-s7-evelina-combat',
  turns: {
    'turn-evelina-greeting': {
      id: 'turn-evelina-greeting',
      speakerName: 'Countess Evelina',
      speakerRole: 'Caliphas Vampire Factor of the Cabal',
      text: '"Lantern Watch’s mud-splattered heroes—all the way from Lepidstadt. Tell me, did Magistrate Dracov send you to play righteous inquisitors, or are you practical enough to realize Ustalav’s nobles would rather pay the Whispering Way in old bones than see their cities burn?"',
      options: [
        {
          id: 'opt-s7-ask-smiths',
          label: '"Where did you ship the captive Lastwall smiths from your Sanguine Ledger?"',
          stayOnTurn: true,
          outcomes: {
            success:
              'Evelina tilts her chalice with cool amusement: "Somewhere even the Palatine Council dares not dig—down beneath Carrion Hill, where raw bone becomes siege-iron. You are already too late to save them."',
          },
        },
        {
          id: 'opt-s7-expose-seventh-lantern',
          label: 'Lay down your cross-act proof of Clerk Cassian Vesper ("Lantern Seven") and the Whispering Way’s order to liquidate House Evelina!',
          tone: 'Masterstroke',
          requiresFlag: 'ashes_seventh_lantern_proven',
          nextTurnId: 'turn-evelina-seventh-lantern',
          outcomes: {
            success:
              'For the first time all night, Countess Evelina’s porcelain poise shatters. Her chalice freezes inches from her lips as she reads Vesper’s notched Seal #19 liquidation order.',
          },
        },
        {
          id: 'opt-s7-pull-drapes',
          label: 'Throw open the iron shutter latches you loosened and call dawn into her hall! (Requires loosened shutters or Athletics DC 21)',
          skill: 'athletics',
          dc: 21,
          setsFlag: 'ashes_s7_dawnlight_spilled',
          concludesConversation: true,
          choice: {
            id: 'ashes_s7_evelina_verdict',
            value: 'dawnlight_reckoning',
            scope: 'party',
            summary: 'The squad tore down House Evelina’s velvet drapes to flood her banquet hall with Caliphas dawn.',
            traits: ['bold', 'decisive'],
          },
          outcomes: {
            criticalSuccess:
              'Heavy velvet rips clean off the brass hooks—pale morning sunlight slashes across the marble dais, making Evelina hiss and drop her chalice!',
            success: 'A thin blade of dawnlight cuts across the western tiles as Evelina’s court bares fangs!',
            failure: 'Evelina flicks a cold hand and her bodyguards surge forward before the iron shutters yield.',
          },
        },
        {
          id: 'opt-s7-denounce',
          label: '"Lady Dracov’s charter ends your blood-laundering tonight, Countess. Draw steel!"',
          concludesConversation: true,
          choice: {
            id: 'ashes_s7_evelina_verdict',
            value: 'palatine_warrant',
            scope: 'party',
            summary: 'The squad executed Lady Dracov’s Palatine warrant straight across Countess Evelina’s banquet table.',
            traits: ['lawful', 'resolute'],
          },
          outcomes: {
            success: 'Evelina’s porcelain smile vanishes into razor fangs as candles gutter low across the salon!',
          },
        },
      ],
    },
    'turn-evelina-seventh-lantern': {
      id: 'turn-evelina-seventh-lantern',
      speakerName: 'Countess Evelina',
      speakerRole: 'Caliphas Vampire Factor · Cornered by the Cabal',
      text: '"…Cassian Vesper signed my house’s liquidation order under Magister Vorath’s own cipher? That trembling little Palatine clerk took my gold for three years and planned to burn my manor the moment Carrion Hill cleared?!" She sets the chalice down with icy precision. "Listen closely, Wardens. Slay me here and Vesper escapes to warn Vorath in Vigil. Grant House Evelina dawn amnesty instead, and I will hand you my sworn affidavit against Vesper right now, give you Carrion Hill’s catacomb map—and send you a silver harmonic counter-key to shatter Vorath’s Phylactery Choir when you reach Vigil."',
      options: [
        {
          id: 'opt-s7-seal-shadow-pact',
          label: 'Bind Evelina to a written Shadow-Pact: Vesper’s arrest warrant, the Carrion Hill ledger, and her silver counter-key against Vorath (Diplomacy DC 21).',
          tone: 'Strategic',
          skill: 'diplomacy',
          dc: 21,
          setsFlag: 'ashes_s7_evelina_turned',
          concludesConversation: true,
          choice: {
            id: 'ashes_s7_evelina_verdict',
            value: 'shadow_pact',
            scope: 'party',
            summary: 'The squad turned Countess Evelina into a shadow-informant against the Whispering Way to arrest Clerk Cassian Vesper and gain leverage over Magister Vorath.',
            traits: ['strategic', 'pragmatic'],
            dmHook: 'Branches Session 7 into the Vesper Tribunal and unlocks Evelina’s Phylactery Collapse ritual in Session 15.',
          },
          outcomes: {
            criticalSuccess:
              'Evelina slices her palm, presses her crimson signet onto the affidavit against Cassian Vesper, and bows low: "Take your Palatine mole before sunrise, Wardens. When you reach Vigil, look for my silver prism."',
            success:
              'Cold arithmetic wins out over pride: Evelina signs the counter-ledger exposing Cassian Vesper and waves her spawn back into the shadows!',
            failure:
              'Evelina’s eyes narrow in venomous distrust: "Amnesty from Lastwall zealots? Better to die fighting than trust a Palatine promise!"',
          },
        },
        {
          id: 'opt-s7-pressure-shadow-pact',
          label: 'Corner her with dawnlight at the shutters: "Sign Vesper’s arrest warrant and hand over Vorath’s weakness now, or burn at sunrise!" (Intimidation DC 21)',
          tone: 'Ruthless',
          skill: 'intimidation',
          dc: 21,
          setsFlag: 'ashes_s7_evelina_turned',
          concludesConversation: true,
          choice: {
            id: 'ashes_s7_evelina_verdict',
            value: 'coerced_pact',
            scope: 'party',
            summary: 'The squad forced Countess Evelina to sign Cassian Vesper’s arrest warrant and pledge a silver counter-key against Magister Vorath at swordpoint.',
            traits: ['ruthless', 'decisive'],
            dmHook: 'Branches Session 7 into the Vesper Tribunal and unlocks Evelina’s Phylactery Collapse ritual in Session 15.',
          },
          outcomes: {
            criticalSuccess:
              'Dawnlight edges the curtains as Evelina capitulates completely—signing Vesper’s warrant and swearing her nocturnal debt against Vorath!',
            success:
              'Recognizing she cannot fight both your relics and Vorath’s purge, Evelina surrenders Vesper’s full courier file and seals the shadow-pact.',
            failure:
              'Evelina hisses in fury, snapping her fangs: "No mortal dictates terms inside my own hall!"',
          },
        },
        {
          id: 'opt-s7-refuse-pact',
          label: '"We make no pacts with vampires who trafficked living smiths. Draw steel!"',
          tone: 'Principled',
          concludesConversation: true,
          choice: {
            id: 'ashes_s7_evelina_verdict',
            value: 'refused_pact',
            scope: 'party',
            summary: 'The squad rejected Countess Evelina’s shadow-pact outright and chose to bring her court down by steel.',
            traits: ['principled', 'unyielding'],
          },
          outcomes: {
            success: 'Evelina burns Vesper’s warning in a candle flame with a cruel laugh and leaps across the banquet table!',
          },
        },
      ],
    },
  },
};

// --- Session 8: Carrion Hill Prisoner-Cart Chase + Act II Victory Downtime ---
export const S8_PRISONER_CHASE: ChaseScene = {
  id: 'ashes-s8-prisoner-chase',
  type: 'chase',
  title: 'Race Through the Sinking Shafts',
  location: 'Carrion Hill Catacombs · Lower Forge Tunnel',
  backdropUrl: ASHES_BACKDROP_URIS.carrionOssuary,
  restAvailability: 'none',
  restReason: 'Iron cage-wheels screech down the bone-chute—overtake the prison cart before it reaches the grafting vats!',
  narration:
    'Beyond the bone-chute crossroads, iron-bound wheels thunder down a sloping limestone gallery! Two hooded Whispering Way drovers are hauling a barred ore-cart packed with four shackled Lastwall smiths toward the green-lit flesh-grafting forge. Sprint through the collapsing tunnels to stop the cart before the inner iron portcullis drops!',
  quarryName: 'Whispering Way Prisoner Cart',
  maxRounds: 4,
  xpReward: 60,
  quarryLeadStart: 1,
  durationMinutes: 10,
  winFlag: 'ashes_s8_smiths_intercepted',
  loseFlag: 'ashes_s8_cart_reached_forge',
  winSummary:
    'You wedge a spear cleanly into the cart’s iron spokes right before the forge arch—keeping all four captive Lastwall smiths safely behind your front rank as the foundry guards charge!',
  loseSummary:
    'The iron cage-cart bangs inside the outer forge doors just ahead of your heels, forcing you to storm the alerted grafting foundry under fire to free the smiths!',
  nextNodeId: 'ashes-s8-lab-combat',
  obstacles: [
    {
      id: 'obs-s8-collapsing-arch',
      stageNumber: 1,
      title: 'Subsiding Carrion Hill Brick Arch',
      description: 'Damp mortar and ancient sewer-stones rain across the track behind the rattling cart.',
      chasePointsRequired: 3,
      approaches: [
        {
          id: 'app-s8-1-acro',
          label: 'Weave through the falling rubble at full sprint (Acrobatics)',
          skill: 'acrobatics',
          dc: 22,
          flavor: 'Twist past crashing masonry without breaking stride.',
        },
        {
          id: 'app-s8-1-ath',
          label: 'Shoulder a timber lintel aside to hold a lane open (Athletics)',
          skill: 'athletics',
          dc: 22,
          flavor: 'Heave the cracked beam clear so the whole squad charges through.',
        },
        {
          id: 'app-s8-1-craft',
          label: 'Spot the load-bearing vault rib and hug the safe wall (Crafting)',
          skill: 'crafting',
          dc: 22,
          flavor: 'Read the ancient Ustalavic stonework to avoid the collapsing crown.',
        },
      ],
    },
    {
      id: 'obs-s8-alchemical-spill',
      stageNumber: 2,
      title: 'Shattered Embalming Vats & Slick Drainage',
      description: 'The rear drover kicks over two glass carboys of caustic green alchemical brine across the narrow catwalk.',
      chasePointsRequired: 3,
      approaches: [
        {
          id: 'app-s8-2-med',
          label: 'Call out neutralizing salt-cloths and breath discipline (Medicine)',
          skill: 'medicine',
          dc: 22,
          flavor: 'Keep lungs clear of the choking embalming fumes.',
        },
        {
          id: 'app-s8-2-surv',
          label: 'Bound along the dry drainage pipe-brackets (Survival)',
          skill: 'survival',
          dc: 22,
          flavor: 'Pick clean dry footholds above the stinging green pool.',
        },
        {
          id: 'app-s8-2-arc',
          label: 'Dampen the reactive alchemical vapor with a quick ward (Arcana)',
          skill: 'arcana',
          dc: 23,
          flavor: 'Disperse the volatile sheen long enough to sprint straight across.',
        },
      ],
    },
    {
      id: 'obs-s8-portcullis-drop',
      stageNumber: 3,
      title: 'Dropping Forge Portcullis Chain',
      description: 'Iron winch-teeth scream as the foundry gate begins lowering across the tunnel mouth!',
      chasePointsRequired: 3,
      approaches: [
        {
          id: 'app-s8-3-thief',
          label: 'Jam the wall winch ratchet with a piton (Thievery)',
          skill: 'thievery',
          dc: 23,
          flavor: 'Lock the spinning gear before the gate seals shut.',
        },
        {
          id: 'app-s8-3-ath',
          label: 'Catch the falling iron bars and heave them high (Athletics)',
          skill: 'athletics',
          dc: 23,
          flavor: 'Hold the gate aloft while your companions slide beneath.',
        },
        {
          id: 'app-s8-3-rel',
          label: 'Flare your Crusader Relic to blind the winch-drover (Religion)',
          skill: 'religion',
          dc: 22,
          flavor: 'Consecrated light makes the cultist drop the release lever in terror.',
        },
      ],
    },
  ],
};

export const S8_ACT2_DOWNTIME: DowntimeScene = {
  id: 'ashes-s8-act2-downtime',
  type: 'downtime',
  title: 'The Consecrated Forge · Act II Complete',
  location: 'Lantern Watch Bastion · Courtyard & War-Table',
  backdropUrl: ASHES_BACKDROP_URIS.lanternWatch,
  narration:
    'Seven days of hard-won peace settle over Lantern Watch. The Lastwall smiths rescued from Carrion Hill hammer ringing steel beside Tomas Vane, Consecration Site 2 blazes clean across central Ustalav, and Palatine supply wagons roll through the open gatehouse. Tomorrow you cross the border cairns into the Gravelands proper. Share one last evening on Ustalavic soil.',
  nextNodeId: 'ashes-s8-debrief',
  nextLabel: 'Close Act II & Muster for the Gravelands (Level 8)',
  vignettes: [
    {
      id: 'vig-s8-dracov',
      title: 'Velvet Gloves & Border Warrants',
      npcId: 'ashes-npc-lady-ilona-dracov',
      npcName: 'Lady Ilona Dracov',
      npcRole: 'Ustalavic Palatine Council Magistrate',
      location: 'Lantern Watch Command Gallery',
      setup:
        'Lady Dracov stands near the south window in a fur-lined travel cloak, watching county supply riders unload fresh shields and Pharasmin salt.',
      prompt:
        '"I doubted you in Lepidstadt—and I do not apologize easily. Yet Evelina’s vaults are sealed, Carrion Hill’s manufactory is ash, and my council can no longer pretend the Gravelands will stay polite behind a map-line. When you ride past the Ash-Mark tomorrow, what promise do you ask of Ustalav behind your backs?"',
      responses: [
        {
          id: 'dt-s8-dracov-supply',
          label: '"Keep Lantern Watch fed and armed—hold the home front while we break Sir Malrik."',
          tone: 'Strategic',
          reply:
            'Dracov seals a parchment with crisp silver wax. "You have my personal bond. As long as your banners stand in the Gravelands, Ustalavic wagons will not stop rolling."',
          choice: {
            id: 'ashes_s8_ustalav_pact',
            value: 'logistics_bond',
            scope: 'character',
            summary: '{pc} secured Lady Dracov’s ironclad supply bond to sustain Lantern Watch during the Gravelands push.',
            traits: ['strategic'],
            note: '{pc} won Lady Dracov’s lasting logistical commitment.',
          },
        },
        {
          id: 'dt-s8-dracov-refugees',
          label: '"Give the rescued smiths and Lastwall refugees real homes—not charity tents."',
          tone: 'Compassionate',
          reply:
            'A rare warmth crosses Dracov’s sharp features. "My cousin died at Vigil. Every smith you pulled out of Carrion Hill will hold free charter deeds by month’s end."',
          choice: {
            id: 'ashes_s8_ustalav_pact',
            value: 'refugee_charter',
            scope: 'character',
            summary: '{pc} asked Lady Dracov to grant permanent charter homes to rescued Lastwall refugees.',
            traits: ['compassionate'],
            note: '{pc} secured real charter homes for rescued Lastwall survivors.',
          },
        },
      ],
    },
    {
      id: 'vig-s8-mirela',
      title: 'Tuning the Second Consecration Resonance',
      npcId: 'ashes-npc-warden-mirela',
      npcName: 'Warden-Confessor Mirela Vance',
      npcRole: 'Pharasmin Reliquary Archivist',
      location: 'Lantern Watch Chapel Reliquary',
      setup:
        'Two pale silver threads now gleam on Mirela’s frontier map—linking Sallowfield’s **First Tone (Silver)** and Carrion Hill’s newly awakened **Second Tone (Iron — the Anvil of Unbroken Bone)** like quiet stars.',
      prompt:
        '"Sir Malrik signed those Carrion Hill march orders himself—yet one of the rescued Vigil smiths whispered that Malrik’s armor carried a strange violet bolt driven right through his breastplate. Before we cross into dead soil, tell me—do you believe a fallen knight can still be reached, or only laid to rest?"',
      responses: [
        {
          id: 'dt-s8-mirela-mercy',
          label: '"If even a spark of his old oath survives beneath that armor, I want him to remember it before he falls."',
          tone: 'Merciful',
          reply:
            'Mirela bows her head softly. "Pharasma judges the soul, not the shell. Speak his true Vigil oath on the bridge, and perhaps he will hear it."',
          choice: {
            id: 'ashes_s8_malrik_view',
            value: 'remember_oath',
            scope: 'character',
            summary: '{pc} hoped to remind Sir Malrik of his true Vigil oath before laying him to rest.',
            traits: ['merciful', 'honorable'],
            note: '{pc} wants to honor the knight Sir Malrik once was.',
          },
        },
        {
          id: 'dt-s8-mirela-steel',
          label: '"He sent living smiths to flesh-vats. We owe him clean steel and a permanent grave."',
          tone: 'Unyielding',
          reply:
            'Mirela closes her ledger firmly. "No argument there. Mercy for the living comes before sentiment for a Graveknight."',
          choice: {
            id: 'ashes_s8_malrik_view',
            value: 'clean_steel',
            scope: 'character',
            summary: '{pc} vowed to give Sir Malrik clean steel and a permanent grave for the horrors beneath Carrion Hill.',
            traits: ['unyielding'],
            note: '{pc} refuses to excuse Sir Malrik’s crimes behind nostalgia.',
          },
        },
      ],
    },
  ],
};

export const ASHES_ACT2_NONCOMBAT_NODES: Record<string, SessionNode> = {
  [S5_LEPIDSTADT_HUB.id]: S5_LEPIDSTADT_HUB,
  [S5_LEAD_UNIVERSITY.id]: S5_LEAD_UNIVERSITY,
  [S5_LEAD_UNDERTAKER.id]: S5_LEAD_UNDERTAKER,
  [S5_LEAD_BIDDER_PASS.id]: S5_LEAD_BIDDER_PASS,
  [S6_KILN_INSPECTION.id]: S6_KILN_INSPECTION,
  [S6_FORGE_EVENING_DOWNTIME.id]: S6_FORGE_EVENING_DOWNTIME,
  [S7_ESTATE_INFILTRATION.id]: S7_ESTATE_INFILTRATION,
  [S7_EVELINA_PARLEY.id]: S7_EVELINA_PARLEY,
  [S8_PRISONER_CHASE.id]: S8_PRISONER_CHASE,
  [S8_ACT2_DOWNTIME.id]: S8_ACT2_DOWNTIME,
};
