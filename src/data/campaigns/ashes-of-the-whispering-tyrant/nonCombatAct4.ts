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
 * Rich non-combat scenes for Act IV (Sessions 13-16, Levels 11-13):
 * Vigil Outer Ward timed recon hub + 3 leads, Collapsing Bell-Stair Chase,
 * Cathedral Soul-Bell Melody Puzzle + Archivist rescue conversation,
 * Vorath Scrying-Gallery Infiltration (clean bypasses scrying combat!) + Lich parley,
 * Mid-Siege Parapet Rally, and Act IV Encarthan embarkation downtime.
 */

// --- Session 13: Timed Vigil Outer Ward Recon Hub (2 segments across 3 leads) ---
export const S13_VIGIL_RECON_HUB: HubScene = {
  id: 'ashes-s13-vigil-recon-hub',
  type: 'hub',
  title: 'Echoes Inside the Shattered Wall',
  location: 'Ruins of Vigil · Outer Gatehouse Precinct',
  backdropUrl: ASHES_BACKDROP_URIS.ruinsOfVigil,
  restAvailability: 'short_only',
  restReason: 'The Whispering Way’s parade-street patrol rotates in two hours—scout smart before forcing the barricade.',
  narration:
    'With the hijacked Ward-Hammer silenced, Vigil’s ash-dusted outer avenues open like a broken amphitheater. Before the undead parade-street phalanx completes its muster, you have **2 Time Segments** to follow **two of three reconnaissance leads** across the outer ward.',
  maxTimeSegments: 2,
  minTimeSegmentsRequired: 1,
  segmentMinutes: 45,
  leads: [
    {
      id: 'lead-s13-survivors',
      title: 'Shelter Stranded Relic-Scavengers in the Cistern',
      location: 'Vigil East Cistern · Collapsed Cellar',
      category: 'Conversation',
      description: 'Extract two brave Lastwall supply-runners hiding beneath the market cobbles for live enemy patrol counts.',
      targetNodeId: 'ashes-s13-lead-survivors',
      timeCostSegments: 1,
    },
    {
      id: 'lead-s13-banners',
      title: 'Recover Fallen Ozem Standards Along Monument Row',
      location: 'Monument Plaza · Outer Colonnade',
      category: 'Investigation',
      description: 'Salvage intact silvered parade insignia and uncover the graveknight patrol’s blind approach.',
      targetNodeId: 'ashes-s13-lead-banners',
      timeCostSegments: 1,
    },
    {
      id: 'lead-s13-belfry',
      title: 'Decode the Distant Cathedral Bell-Code',
      location: 'Vigil Watch-Arch · High Parapet',
      category: 'Investigation',
      description: 'Listen to the muffled bronze tolling from the north cathedral spire to map where living archivists are trapped.',
      targetNodeId: 'ashes-s13-lead-belfry',
      timeCostSegments: 1,
    },
    {
      id: 'lead-s13-third-bridge-remnant',
      title: 'Answer the Silver Trumpet Beneath Monument Row (Secret Lead)',
      location: 'Ruins of Vigil · Sunken Sun-Lance Muster Crypt',
      category: 'Conversation',
      description:
        'Carry Sir Malrik’s redeemed Third Bridge Standard down into the hidden muster crypt where the spectral Third Sun-Lance still waits for their commander’s relief.',
      targetNodeId: 'ashes-s13-lead-third-bridge',
      timeCostSegments: 1,
      hiddenUntilFlag: 'ashes_s12_malrik_banner_claimed',
      optional: true,
    },
  ],
  climaxNodeId: 'ashes-s13-barricade-combat',
  climaxLabel: 'Breach the Outer Barricade',
};

export const S13_LEAD_SURVIVORS: ConversationScene = {
  id: 'ashes-s13-lead-survivors',
  type: 'conversation',
  title: 'Voices Beneath the East Cistern',
  location: 'Vigil East Cistern · Collapsed Cellar',
  backdropUrl: ASHES_BACKDROP_URIS.ruinsOfVigil,
  introNarration:
    'Beneath a cracked iron manhole, two gaunt human scouts in faded Lastwall blue raise battered crossbows—then lower them in disbelief at the sight of your glowing Crusader Relics.',
  startTurnId: 'turn-s13-scouts',
  returnNodeId: 'ashes-s13-vigil-recon-hub',
  nextNodeId: 'ashes-s13-vigil-recon-hub',
  turns: {
    'turn-s13-scouts': {
      id: 'turn-s13-scouts',
      speakerName: 'Corporal Maren Dael',
      speakerRole: 'Lastwall Forward Scout',
      text: '"By Iomedae’s light—living banners inside the East Gate! We’ve been pinned down since a Leukodaemon roosted over the barricade and graveknights began drilling in Monument Plaza. Give us a clear escort back to Ser Halden and we’ll mark every blind alley down Parade Street!"',
      options: [
        {
          id: 'opt-s13-escort-scouts',
          label: 'Share rations and signal Halden’s gate-pickets to pull them safely inside (Medicine or Diplomacy DC 27).',
          skill: 'diplomacy',
          dc: 27,
          setsFlag: 'ashes_s13_scouts_rescued',
          concludesConversation: true,
          outcomes: {
            criticalSuccess:
              'Corporal Dael hands over a spotless chalk map of Monument Plaza’s flanking alleys and confirms Magister Vorath’s undercroft sits directly beneath the cathedral!',
            success: 'The scouts reach Halden’s line safely after sketching the enemy barricade watch.',
            failure: 'They slip out under cover of mist, leaving you only hasty directions toward Parade Street.',
          },
        },
      ],
    },
  },
};

export const S13_LEAD_BANNERS: ExplorationScene = {
  id: 'ashes-s13-lead-banners',
  type: 'exploration',
  title: 'Colonnade of Fallen Standards',
  location: 'Monument Plaza · Outer Colonnade',
  backdropUrl: ASHES_BACKDROP_URIS.ruinsOfVigil,
  narration:
    'Shattered marble plinths cradle torn gold-and-blue standards half-buried in pale ash. Heavy armored footprints circle the square just beyond the broken pillars.',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s13-recover-banners',
      label: 'Raise the fallen Ozem regimental pennants and salvage silver finials',
      description: 'Honor the fallen watch and recover untouched silver spear-caps (Religion or Society DC 28).',
      skill: 'religion',
      dc: 28,
      setFlagOnSuccess: 'ashes_s13_banners_honored',
      goldFoundGp: 180,
      outcomes: {
        criticalSuccess: 'Warm golden light ripples along the colonnade as you recover 180 gp in consecrated silver banner-finials and spot the graveknights’ slow turning arc.',
        success: 'You recover 180 gp in consecrated silver banner fittings and chart the plaza cover.',
        failure: 'Drifting ash covers the lower pedestals before you can pry loose the finials.',
      },
    },
  ],
  nextLabel: 'Return to Vigil Recon Hub',
  nextNodeId: 'ashes-s13-vigil-recon-hub',
  returnNodeId: 'ashes-s13-vigil-recon-hub',
};

export const S13_LEAD_BELFRY: ExplorationScene = {
  id: 'ashes-s13-lead-belfry',
  type: 'exploration',
  title: 'Listening from the Watch-Arch',
  location: 'Vigil Watch-Arch · High Parapet',
  backdropUrl: ASHES_BACKDROP_URIS.ruinsOfVigil,
  narration:
    'High above the fog-shrouded roofs, a solitary muffled chime carries across the ruins—three slow tolls, a pause, then two bright notes.',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s13-decode-bell',
      label: 'Decode the Pharasmin cathedral distress cadence',
      description: 'Read the old Vigil bell-cipher ringing from the cathedral tower (Religion or Performance DC 28).',
      skill: 'performance',
      dc: 28,
      setFlagOnSuccess: 'ashes_s13_belfry_cadence_known',
      outcomes: {
        criticalSuccess:
          'You recognize the exact Vigil Soul-Bell sanctuary cipher: living archivists are barricaded in the belfry crown, and the harmonic counter-chime is Silver → Dawn → Vigil → Ash → Dawn!',
        success: 'The tolls confirm living Pharasmin archivists hold the cathedral bell-tower crown against famine-daemons.',
        failure: 'Gusting ash-wind scatters the softer overtones before you can log every note.',
      },
    },
  ],
  nextLabel: 'Return to Vigil Recon Hub',
  nextNodeId: 'ashes-s13-vigil-recon-hub',
  returnNodeId: 'ashes-s13-vigil-recon-hub',
};

// --- Session 14: Collapsing Bell-Stair Chase, Soul-Bell Melody Puzzle & Archivist Rescue ---
export const S14_BELFRY_CLIMB_CHASE: ChaseScene = {
  id: 'ashes-s14-belfry-climb',
  type: 'chase',
  title: 'Race Up the Collapsing Bell-Stair',
  location: 'Vigil Cathedral · Cracking Spiral Spire',
  backdropUrl: ASHES_BACKDROP_URIS.ruinsOfVigil,
  restAvailability: 'none',
  restReason: 'Famine-daemons overhead are hammering the upper belfry trapdoor—climb before the stone spiral gives way!',
  narration:
    'With the tower base cleared, a deafening screech shakes the sandstone spire! Meladaemons perched at the crown are ripping loose heavy bell-beams and hurling cracked masonry straight down the spiral staircase to cut off the trapped Pharasmin archivists. Race upward through falling stone and whipping bell-ropes!',
  quarryName: 'Collapsing Belfry Keystone',
  maxRounds: 4,
  xpReward: 80,
  quarryLeadStart: 1,
  durationMinutes: 10,
  winFlag: 'ashes_s14_belfry_reached_fast',
  loseFlag: 'ashes_s14_stair_crumbled',
  winSummary:
    'You burst onto the mid-tower ringing gallery ahead of the falling keystone, securing intact bell-ropes and catching the unrisen stair-guards mid-turn!',
  loseSummary:
    'A tumbling limestone lintel forces a grueling rope-haul up the outer shaft, announcing your arrival to the unrisen warders guarding the ringing loft!',
  nextNodeId: 'ashes-s14-mid-combat',
  obstacles: [
    {
      id: 'obs-s14-falling-masonry',
      stageNumber: 1,
      title: 'Cascading Sandstone Steps',
      description: 'Whole wedges of the ancient spiral stair shear away into the dark central bell-well.',
      chasePointsRequired: 3,
      approaches: [
        {
          id: 'app-s14-1-acro',
          label: 'Bound across the cracking steps before they drop (Acrobatics)',
          skill: 'acrobatics',
          dc: 29,
          flavor: 'Stay feather-light along the inner masonry wall.',
        },
        {
          id: 'app-s14-1-ath',
          label: 'Haul straight up the thick hemp bell-ropes (Athletics)',
          skill: 'athletics',
          dc: 29,
          flavor: 'Bypass the ruined stairwell altogether on raw grip strength.',
        },
        {
          id: 'app-s14-1-craft',
          label: 'Read the load-bearing spiral arches to pick intact treads (Crafting)',
          skill: 'crafting',
          dc: 29,
          flavor: 'Spot which vaulted steps still tie into the outer buttress.',
        },
      ],
    },
    {
      id: 'obs-s14-famine-draft',
      stageNumber: 2,
      title: 'Choking Blight-Dust Updraft',
      description: 'The Meladaemons beat necrotic ash-clouds down the bell-shaft, stinging eyes and lungs.',
      chasePointsRequired: 3,
      approaches: [
        {
          id: 'app-s14-2-rel',
          label: 'Raise your Crusader Relics to split the blight-draft (Religion)',
          skill: 'religion',
          dc: 29,
          flavor: 'Amber radiance clears a crisp chimney of clean air upward.',
        },
        {
          id: 'app-s14-2-med',
          label: 'Guide paced breathing and clear eyes against the blight dust (Medicine)',
          skill: 'medicine',
          dc: 28,
          flavor: 'Keep every climber sharp through the stinging cloud.',
        },
        {
          id: 'app-s14-2-nat',
          label: 'Time the clean crosswind gusts through the arrow-slits (Nature)',
          skill: 'nature',
          dc: 29,
          flavor: 'Sprint each flight on the fresh windward draft.',
        },
      ],
    },
    {
      id: 'obs-s14-barbed-hatch',
      stageNumber: 3,
      title: 'Jammed Bronze Ringing-Loft Hatch',
      description: 'A warped iron counterweight beam pins the trapdoor opening onto the mid-belfry gallery.',
      chasePointsRequired: 3,
      approaches: [
        {
          id: 'app-s14-3-thief',
          label: 'Slip the counterweight pin cleanly from beneath (Thievery)',
          skill: 'thievery',
          dc: 30,
          flavor: 'Release the bronze pawl so the hatch swings smoothly open.',
        },
        {
          id: 'app-s14-3-ath',
          label: 'Drive your shoulder through the jammed timber beam (Athletics)',
          skill: 'athletics',
          dc: 30,
          flavor: 'Shatter the warped wedge in one clean surge.',
        },
        {
          id: 'app-s14-3-arc',
          label: 'Unbind the necrotic corrosion gripping the bronze hinges (Arcana)',
          skill: 'arcana',
          dc: 29,
          flavor: 'Snap the blight-frost welding the hatch shut.',
        },
      ],
    },
  ],
};

export const S14_SOUL_BELL_PUZZLE: ExplorationScene = {
  id: 'ashes-s14-soul-bell-puzzle',
  type: 'exploration',
  title: 'Ringing Loft of the Bronze Soul-Bell',
  location: 'Vigil Cathedral · Mid-Tower Chime Rack',
  backdropUrl: ASHES_BACKDROP_URIS.ruinsOfVigil,
  restAvailability: 'short_only',
  maxShortRests: 1,
  narration:
    'Four hanging bronze hand-chimes—inscribed *Silver*, *Vigil*, *Dawn*, and *Ash*—frame the cathedral’s consecrated reliquary chest just beneath the final ladder to the belfry crown. Sounding Vigil’s true five-note Pharasmin Soul-Bell cadence both opens the emergency reliquary cabinet and rattles the starving daemons clinging above.',
  allowExplorationActivityPick: true,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s14-cantor-psalter',
      label: 'Read the open Pharasmin bell-psalter on the loft lectern',
      description: 'Trace the cathedral’s traditional five-note ward cadence (Religion or Performance DC 29).',
      skill: 'religion',
      dc: 29,
      setFlagOnSuccess: 'ashes_s14_melody_clue_1',
      outcomes: {
        criticalSuccess:
          'The gilded liturgy names the opening trio cleanly: Silver → Dawn → Vigil—rising bright before the solemn return!',
        success: 'The psalter confirms the opening three chimes are Silver, Dawn, then Vigil.',
        failure: 'Ash dust hides the upper stave lines.',
      },
    },
    {
      id: 'hs-s14-chime-wear',
      label: 'Inspect the polished striker marks on the bronze chimes',
      description: 'See which final two chimes the trapped archivists struck repeatedly to call for help (Crafting or Society DC 29).',
      skill: 'crafting',
      dc: 29,
      setFlagOnSuccess: 'ashes_s14_melody_clue_2',
      outcomes: {
        criticalSuccess:
          'Fresh mallet scuffs gleam brightest on Ash fourth, then resolve back onto Dawn fifth: completing Silver → Dawn → Vigil → Ash → Dawn!',
        success: 'The striker wear shows the sequence dips to Ash fourth and finishes on Dawn.',
        failure: 'Tarnished bronze hides the fainter strike marks.',
      },
    },
  ],
  optionalPuzzle: {
    id: 'puz-s14-soul-bell-melody',
    title: 'Cadence of Vigil’s Bronze Soul-Bell',
    subtitle: 'Five-Note Cathedral Chime Melody Puzzle',
    prompt:
      'Strike the four consecrated cathedral chimes (*Silver*, *Vigil*, *Dawn*, *Ash*) in the exact five-note Pharasmin Soul-Bell cadence to unlock the cathedral reliquary cabinet and send a golden shockwave up into the belfry crown.',
    mechanic: {
      kind: 'melody',
      notes: [
        { id: 'ash', label: 'Ash · low', hz: 261.63 },
        { id: 'silver', label: 'Silver · mid-low', hz: 329.63 },
        { id: 'vigil', label: 'Vigil · mid-high', hz: 392.0 },
        { id: 'dawn', label: 'Dawn · high', hz: 523.25 },
      ],
      target: ['silver', 'dawn', 'vigil', 'ash', 'dawn'],
    },
    clueFlags: [
      { flag: 'ashes_s13_belfry_cadence_known', hint: 'Watch-Arch Bell Cipher: Silver → Dawn → Vigil → Ash → Dawn.' },
      { flag: 'ashes_s14_melody_clue_1', hint: 'Bell-Psalter: The first three notes are Silver → Dawn → Vigil.' },
      { flag: 'ashes_s14_melody_clue_2', hint: 'Striker Wear: The final two notes dip to Ash, then resolve high on Dawn.' },
    ],
    dials: [],
    bypassSkill: 'performance',
    bypassDc: 30,
    failureHint: 'Start mid-low on Silver, climb high to Dawn, step down through Vigil and low Ash, then resolve triumphantly back on Dawn.',
    setsFlagOnSolve: 'ashes_s14_soul_bell_rung',
    lootReward: {
      name: 'Cathedral Cantor’s Silver Censer & Relic Tithe (240 gp)',
      gpValue: 240,
      description: 'An intact consecrated censer and 240 gp in Pharasmin gold seals recovered from the chime-locked alcove.',
    },
    solveNarration:
      'Five pure bronze notes ring out over ruined Vigil! The concealed cabinet springs open, revealing an illuminated cathedral tuning-tablet bearing the **Fourth Tone of the Fivefold Seal-Chord: DAWN — the Lantern Against the Tide**—while furious shrieks erupt above as the starving Meladaemons recoil from the sound!',
    failNarration:
      'The discordant chime fades quickly without opening the alcove, though the timber ladder to the belfry crown stands clear.',
  },
  nextLabel: 'Climb Into the Belfry Crown',
  nextNodeId: 'ashes-s14-belfry-combat',
};

export const S14_ARCHIVIST_CONVERSATION: ConversationScene = {
  id: 'ashes-s14-archivist-rescue',
  type: 'conversation',
  title: 'Keepers of the Unbroken Bell',
  location: 'Vigil Cathedral · Cleared Belfry Crown',
  backdropUrl: ASHES_BACKDROP_URIS.ruinsOfVigil,
  introNarration:
    'The iron floor-hatch bangs open and four soot-streaked Pharasmin archivists climb blinking into the grey daylight, led by silver-haired Archivist-Cantor Olena clutching an oiled parchment tube.',
  startTurnId: 'turn-s14-olena',
  returnNodeId: 'ashes-s14-debrief',
  nextNodeId: 'ashes-s14-debrief',
  turns: {
    'turn-s14-olena': {
      id: 'turn-s14-olena',
      speakerName: 'Archivist-Cantor Olena',
      speakerRole: 'Surviving Keeper of Vigil Cathedral',
      text: '"Three winters we hid beneath the bell-stones praying someone still remembered Vigil’s name! Take this—it is the keystone layout of Magister Vorath’s undercroft directly beneath the plaza, including his scrying-lens blind spots. Tell me: should my novices retreat behind Ser Halden’s bridgehead now, or stay beside Warden Mirela to keep ringing the Soul-Bell over the ruins?"',
      options: [
        {
          id: 'opt-s14-reef-charts',
          label: '"Before we move on Vorath—did Vigil’s archives preserve any pre-fall Lake Encarthan charts past the Isle of Terror?"',
          tone: 'Strategic',
          stayOnTurn: true,
          setsFlag: 'ashes_s14_reef_charts_recovered',
          outcomes: {
            success:
              'Olena’s eyes brighten as she unclips a waterproof brass scroll-tube from her belt: "Lastwall’s **Sunken Lantern Reef Soundings**! Every submerged crusade wreck between Vigil and the Isle of Terror is logged to the fathom—if your flotilla ever needs to slip blind past an undead blockade, those charts will save your hulls!"',
          },
        },
        {
          id: 'opt-s14-evacuate',
          label: '"Get your novices safely behind the Bridge-Chapel walls—living archivists matter more than stones."',
          tone: 'Protective',
          setsFlag: 'ashes_s14_archivists_evacuated',
          concludesConversation: true,
          choice: {
            id: 'ashes_s14_archivist_fate',
            value: 'evacuated',
            scope: 'party',
            summary: 'The squad evacuated Vigil’s surviving Pharasmin archivists safely to the Bridge-Chapel camp.',
            traits: ['protective', 'compassionate'],
          },
          outcomes: {
            success: 'Olena presses her forehead gently to the bronze bell and bows: "May Pharasma walk with you into Vorath’s vault."',
          },
        },
        {
          id: 'opt-s14-ring-bell',
          label: '"Hold the bell-tower beside Mirela’s guard—let every dead thing in Vigil hear the living are back."',
          tone: 'Defiant',
          setsFlag: 'ashes_s14_bell_garrisoned',
          concludesConversation: true,
          choice: {
            id: 'ashes_s14_archivist_fate',
            value: 'ring_defiance',
            scope: 'party',
            summary: 'The squad garrisoned Vigil’s cathedral belfry so the bronze Soul-Bell could ring defiance across the ruins.',
            traits: ['defiant', 'inspiring'],
          },
          outcomes: {
            success: 'Olena grips the hemp bell-rope with fierce tears in her eyes: "Then we ring until Magister Vorath’s bones crack!"',
          },
        },
      ],
    },
  },
};

// --- Session 15: Vorath Scrying-Gallery Infiltration (Clean bypasses scrying combat!) + Lich Parley ---
export const S15_SCRYING_INFILTRATION: InfiltrationScene = {
  id: 'ashes-s15-scrying-infiltration',
  type: 'infiltration',
  title: 'Blind Spots of the Lich’s Scrying Gallery',
  location: 'Vorath’s Undercroft · Outer Scrying Cloister',
  backdropUrl: ASHES_BACKDROP_URIS.ruinsOfVigil,
  restAvailability: 'short_only',
  narration:
    'Beyond the sputtering soul-furnace, rotating emerald scrying-lenses sweep a vaulted obsidian hall patrolled by bone-masked inquisitors. Execute a **PF2e Timed Infiltration** (earn **6 Infiltration Points**, keep **Vault Awareness below 10**).\n\nA **Clean Infiltration** slips completely past the Scrying-Lens Inquisitors straight to Magister Vorath’s phylactery curtain with his containment counter-notes and 260 gp in lich-gold! Blowing cover snaps the emerald lenses onto your squad and triggers the Scrying-Lens Inquisitors battle.',
  targetInfiltrationPoints: 6,
  maxAwareness: 10,
  cleanXpReward: 100,
  blownXpReward: 40,
  beatMinutes: 10,
  entryVectors: [
    {
      id: 'vec-s15-ash-duct',
      label: 'Cooled Furnace Ash-Duct',
      description: 'Crawl through the soot-choked conduit flue beneath the obsidian flagstones (0 starting Awareness).',
      startingAwareness: 0,
      setsFlag: 'ashes_s15_entry_duct',
    },
    {
      id: 'vec-s15-cathedral-key',
      label: 'Archivist Olena’s Maintenance Door',
      description: 'Use the cathedral cantors’ old limestone service arch to skirt the sweeping emerald beams (+1 Awareness).',
      startingAwareness: 1,
      setsFlag: 'ashes_s15_entry_service',
    },
    {
      id: 'vec-s15-lens-rafters',
      label: 'High Obsidian Lens-Walkway',
      description: 'Cross the narrow iron catwalks right above the rotating crystal basins (+2 Awareness).',
      startingAwareness: 2,
      setsFlag: 'ashes_s15_entry_rafters',
    },
  ],
  awarenessThresholds: [
    {
      points: 3,
      title: 'Lenses Shift Rotation',
      effectDescription: 'Two emerald scrying mirrors swivel twice as fast down the central aisle.',
    },
    {
      points: 6,
      title: 'Inquisitor Bone-Chimes Stir',
      effectDescription: 'A robed vault inquisitor pauses beside the central basin—one more slip will lock the hall!',
    },
    {
      points: 9,
      title: 'Scrying Lockdown Imminent',
      effectDescription: 'Green alarm runes flare along the obsidian walls! Any further noise brings the Scrying-Lens Inquisitors charging!',
    },
  ],
  obstacles: [
    {
      id: 'inf-s15-emerald-sweeps',
      stageLabel: 'Outer Lenses',
      title: 'Sweeping Emerald Scrying Cones',
      description: 'Floating crystal prisms bathe the obsidian pillars in cold green arcane sight.',
      pointsRequired: 2,
      approaches: [
        { id: 'inf-s15-1a', label: 'Time the crystal rotation and ghost pillar-to-pillar (Stealth DC 29)', skill: 'stealth', dc: 29, flavor: 'Slip cleanly inside the dark wedge behind each mirror.' },
        { id: 'inf-s15-1b', label: 'Refract a pocket-mirror to feed the lens an empty corridor (Arcana DC 29)', skill: 'arcana', dc: 29, flavor: 'Bend the scrying beam cleanly around your front rank.' },
        { id: 'inf-s15-1c', label: 'Tumble silently beneath the sweeping light-cone (Acrobatics DC 29)', skill: 'acrobatics', dc: 29, flavor: 'Roll flush behind the carved plinth before the beam returns.' },
      ],
    },
    {
      id: 'inf-s15-whisper-wards',
      stageLabel: 'Inner Cloister',
      title: 'Necril Whisper-Listening Tiles',
      description: 'Hollow bone tiles set into the walkway echo even a soft boot-scuff directly to Vorath’s lectern.',
      pointsRequired: 2,
      approaches: [
        { id: 'inf-s15-2a', label: 'Mute the resonant bone-grooves with wax and cloth (Thievery DC 30)', skill: 'thievery', dc: 30, flavor: 'Dampen each pressure tile without cracking the masonry.' },
        { id: 'inf-s15-2b', label: 'Counter-hum a hollow Necril dead-tone to cancel the echo (Occultism DC 30)', skill: 'occultism', dc: 30, flavor: 'Match the vault’s standing wave so your footsteps vanish.' },
        { id: 'inf-s15-2c', label: 'Bridge the acoustic tiles by gripping the wall-molding (Athletics DC 29)', skill: 'athletics', dc: 29, flavor: 'Traverse the carved obsidian cornice cleanly above the floor.' },
      ],
    },
    {
      id: 'inf-s15-rune-curtain',
      stageLabel: 'Sanctum Arch',
      title: 'Magister Vorath’s Phylactery Curtain-Lock',
      description: 'A curtain of shimmering necrotic filaments screens Vorath’s private inner sanctuary.',
      pointsRequired: 2,
      approaches: [
        { id: 'inf-s15-3a', label: 'Part the necrotic filaments with consecrated Relic light (Religion DC 30)', skill: 'religion', dc: 30, flavor: 'Slip straight through the parted weave without tripping a spark.' },
        { id: 'inf-s15-3b', label: 'Mimic a Cabal relay-courier’s passphrase at the threshold (Deception DC 30)', skill: 'deception', dc: 30, flavor: 'Speak the exact Vigil cipher so the ward lets you pass unchallenged.' },
        { id: 'inf-s15-3c', label: 'Bypass the iron conduit clasp cleanly (Crafting DC 30)', skill: 'crafting', dc: 30, flavor: 'Shunt the ward current into a copper floor-ring.' },
      ],
    },
  ],
  cleanInfiltrationFlag: 'ashes_s15_infiltration_clean',
  cleanBonusFlags: ['ashes_s15_scrying_bypassed'],
  cleanLoot: {
    name: 'Vorath’s Phylactery Prism Notes & Gold Seals (260 gp)',
    gpValue: 260,
    description: 'Stolen right under Magister Vorath’s nose while bypassing the Scrying-Lens Inquisitors.',
  },
  blownCoverFlag: 'ashes_s15_cover_blown',
  cleanSummary:
    'Masterful infiltration! You glide through every scrying blind spot without triggering a single alarm—bypassing the Scrying-Lens Inquisitors completely and stepping right up to Magister Vorath’s inner sanctum curtain!',
  blownCoverSummary:
    'An emerald lens snaps dead onto your cloak with a piercing chime! The Scrying-Lens Inquisitors surge around the glowing basin to block your path!',
  cleanNextNodeId: 'ashes-s15-vorath-parley',
  blownNextNodeId: 'ashes-s15-scrying-combat',
};

export const S15_VORATH_PARLEY: ConversationScene = {
  id: 'ashes-s15-vorath-parley',
  type: 'conversation',
  title: 'The Seal-Shatterer’s Bargain',
  location: 'Vorath’s Undercroft · Phylactery Sanctuary',
  backdropUrl: ASHES_BACKDROP_URIS.ruinsOfVigil,
  restAvailability: 'none',
  restReason: 'Magister Vorath’s floating phylactery prism is already humming with green lightning.',
  introNarration:
    'Hovering six feet above an obsidian altar, Magister Vorath turns his crowned skull smoothly toward you. A faceted emerald soul-cage orbits his bony shoulder while cold runes trace the air.',
  startTurnId: 'turn-s15-vorath',
  returnNodeId: 'ashes-s15-vorath-combat',
  nextNodeId: 'ashes-s15-vorath-combat',
  turns: {
    'turn-s15-vorath': {
      id: 'turn-s15-vorath',
      speakerName: 'Magister Vorath',
      speakerRole: 'Whispering Way Lich & Relay Architect',
      text: '"Fascinating. The border wardens who broke Corvus, Evelina, and poor sentimental Malrik. You think destroying my little Vigil relay saves the Inner Sea? Look at my scrying table—the black-sail flotilla is already crossing Lake Encarthan. Step back now and I will let Vigil keep its quiet graves."',
      options: [
        {
          id: 'opt-s15-evelina-counterkey',
          label: 'Draw Countess Evelina’s silver tuning-prism from Act II and strike the floor-conduit to shatter Vorath’s Phylactery Choir! (Arcana DC 28)',
          tone: 'Masterstroke',
          requiresFlag: 'ashes_s7_evelina_turned',
          skill: 'arcana',
          dc: 28,
          setsFlag: 'ashes_s15_phylactery_precracked',
          concludesConversation: true,
          choice: {
            id: 'ashes_s15_vorath_confront',
            value: 'evelina_counterkey',
            scope: 'party',
            summary: 'The squad collected Countess Evelina’s Act II shadow-debt, driving her silver counter-key into Vorath’s floor-conduit to collapse his Phylactery Choir.',
            traits: ['strategic', 'masterstroke'],
            dmHook: 'Branches Session 15 through Evelina’s Phylactery Collapse and strips the Phylactery Choir out of Vorath’s boss encounter.',
          },
          outcomes: {
            criticalSuccess:
              'Vorath’s jaw drops in genuine shock as silver harmonic light rips across his obsidian floor: "Evelina?! That treacherous Caliphas leech sold my choir frequency?!"',
            success:
              'Evelina’s silver tuning-prism locks cleanly into the floor-ring, sending blinding counter-harmonics roaring straight into Vorath’s outer choir!',
            failure:
              'Vorath flicks a bony hand to deflect the first spark—yet the prism still rattles his concentration as battle erupts!',
          },
        },
        {
          id: 'opt-s15-interrogate-vesper',
          label: 'Spot a trembling clerk cowering behind Vorath’s obsidian lectern—Palatine Clerk Cassian Vesper! Corner him for his Isle of Terror reef soundings! (Intimidation DC 29)',
          tone: 'Relentless',
          hiddenIfAnyFlag: ['ashes_s7_vesper_arrested'],
          stayOnTurn: true,
          skill: 'intimidation',
          dc: 29,
          setsFlag: 'ashes_s15_vesper_charts_extracted',
          outcomes: {
            criticalSuccess:
              'Fugitive **Cassian Vesper**—the Seventh Lantern who escaped Caliphas—collapses in terror and hurls his black-leather **Isle of Terror Reef Soundings** across the tiles to beg for Palatine mercy!',
            success:
              'Recognizing you from Lepidstadt, turncoat clerk **Cassian Vesper** drops his stolen Lake Encarthan sounding-charts and bolts for the service stair!',
            failure:
              'The terrified turncoat clerk ducks behind an obsidian pillar clutching his courier satchel as Vorath sneers coldly.',
          },
        },
        {
          id: 'opt-s15-shatter-illusion',
          label: 'Cite the buried Ozem containment blueprints to expose the flaw in his Second Fire relay (Arcana or Religion DC 30).',
          skill: 'arcana',
          dc: 30,
          setsFlag: 'ashes_s15_vorath_rattled',
          concludesConversation: true,
          choice: {
            id: 'ashes_s15_vorath_confront',
            value: 'exposed_flaw',
            scope: 'party',
            summary: 'The squad exposed the resonance flaw in Magister Vorath’s Second Fire conduit before shattering his phylactery.',
            traits: ['sharp', 'scholarly'],
          },
          outcomes: {
            criticalSuccess: 'Vorath’s pale eye-flames flare in sudden fury—your command of Ozem’s true geometry cracks his cool detachment!',
            success: 'Vorath hisses coldly: "Clever insects. Then I shall harvest your awakened Relics myself!"',
            failure: 'Vorath laughs like grinding glass and lifts his necrotic staff.',
          },
        },
        {
          id: 'opt-s15-strike-phylactery',
          label: '"Then we sink your flotilla next—right after we smash that crystal cage!"',
          concludesConversation: true,
          choice: {
            id: 'ashes_s15_vorath_confront',
            value: 'defiant_charge',
            scope: 'party',
            summary: 'The squad rejected Magister Vorath’s bargain and charged straight for his crystalline phylactery.',
            traits: ['defiant', 'bold'],
          },
          outcomes: {
            success: 'Green lightning explodes across the obsidian vault as Magister Vorath rises to meet your charge!',
          },
        },
      ],
    },
  },
};

// --- Session 16: Mid-Siege Parapet Rally & Act IV Embarkation Downtime ---
export const S16_SIEGE_RALLY: ExplorationScene = {
  id: 'ashes-s16-siege-rally',
  type: 'exploration',
  title: 'Five Minutes Between Siege Waves',
  location: 'Vigil Bridgehead · Burning East Curtain Wall',
  backdropUrl: ASHES_BACKDROP_URIS.ruinsOfVigil,
  restAvailability: 'short_only',
  maxShortRests: 1,
  restReason: 'Ten frantic minutes while the enemy sappers drag siege-ramps out of the fog—patch the line fast!',
  narration:
    'Smoke coils thick over the battered bridgehead as lantern-bearers relight the east wall braziers. Ahead through the grey mist, booming footsteps announce the approaching Skeletal Titan. Tend the line before the cinder-ramp sappers hit the span!',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s16-triage-militia',
      label: 'Triage wounded Lastwall & Ustalavic defenders behind the wall',
      description: 'Stabilize fallen militia archers so they can hold the flank wall (Medicine DC 31).',
      skill: 'medicine',
      dc: 31,
      setFlagOnSuccess: 'ashes_s16_militia_stabilized',
      outcomes: {
        criticalSuccess: 'Every fallen defender rises back to the firing slots with fierce gratitude—steady volley fire keeps the flank locked!',
        success: 'You stabilize the wounded pickets cleanly and keep the east rampart manned.',
        failure: 'Warden Mirela’s acolytes step in to carry the worst wounded back to the chapel.',
      },
    },
    {
      id: 'hs-s16-pitch-traps',
      label: 'Rig burning pitch-barrels along the shattered span approach',
      description: 'Prep quick incendiary choke points against the coming siege-ramps (Crafting or Survival DC 31).',
      skill: 'crafting',
      dc: 31,
      setFlagOnSuccess: 'ashes_s16_pitch_rigged',
      outcomes: {
        criticalSuccess: 'Tomas’s spare oil casks ignite cleanly across the left chute, funneling the cinder-ramp sappers straight into your steel!',
        success: 'You roll weighted pitch casks into position at the top of the approach.',
        failure: 'Damp ash smothers half the fuses before they can catch.',
      },
    },
    {
      id: 'hs-s16-rally-banners',
      label: 'Sound a defiant battle-call beneath the raised Lastwall standard',
      description: 'Steady exhausted border soldiers as the colossal Wall-Breaker looms through the mist (Diplomacy or Intimidation DC 31).',
      skill: 'diplomacy',
      dc: 31,
      setFlagOnSuccess: 'ashes_s16_line_rallied',
      outcomes: {
        criticalSuccess: 'A roar echoes from Vigil’s battered gatehouse all the way back to the Bridge-Chapel—nobody gives an inch of ground!',
        success: 'Spears lock steady along the wooden stakes as your voice cuts through the ash-fog.',
        failure: 'The soldiers hold grimly, eyes wide at the towering shadow ahead.',
      },
    },
  ],
  nextLabel: 'Meet the Cinder-Ramp Sappers',
  nextNodeId: 'ashes-s16-ramp-combat',
};

export const S16_ACT4_DOWNTIME: DowntimeScene = {
  id: 'ashes-s16-act4-downtime',
  type: 'downtime',
  title: 'Lanterns on the Ashen Mere · Act IV Complete',
  location: 'Lake Encarthan · Allied Flotilla Staging Pier',
  backdropUrl: ASHES_BACKDROP_URIS.encarthanLighthouse,
  narration:
    'The shattered bones of the Vigil Wall-Breaker lie cold behind you. Down on the slate shingle of Lake Encarthan, twelve Ustalavic, Lastwall, and Nirmathi war-galleys rock gently at anchor, amber lanterns reflected like falling stars on black water. Tomorrow the flotilla sails straight for the Isle of Terror. Spend a quiet evening on the pier before embarkation.',
  nextNodeId: 'ashes-s16-debrief',
  nextLabel: 'Close Act IV & Embark for Lake Encarthan (Level 14)',
  vignettes: [
    {
      id: 'vig-s16-mirela',
      title: 'Major Relics Singing Across the Water',
      npcId: 'ashes-npc-warden-mirela',
      npcName: 'Warden-Confessor Mirela Vance',
      npcRole: 'Pharasmin Reliquary Archivist',
      location: 'Flagship Lantern’s Resolve · Stern Rail',
      setup:
        'Mirela gazes across the dark expanse of Lake Encarthan where faint emerald mist glows far on the horizon.',
      prompt:
        '"Three Consecration Sites blazing from Sallowfield to Vigil’s bridge, Magister Vorath unmade, and your Crusader Relics humming at Major power… Yet out on that dark water lies the Isle of Terror—where Tar-Baphon first fell and where his cabal now distills stolen souls. What keeps your lantern lit when the water looks this black?"',
      responses: [
        {
          id: 'dt-s16-mirela-allies',
          label: '"Look behind us—Ustalav, Nirmathas, Sallowfield, and Lastwall all came together. We are not marching alone anymore."',
          tone: 'Hopeful',
          reply:
            'Mirela smiles warmly as lantern-signals blink down the line of twelve allied ships. "No. And that is the one thing the Whispering Way never knew how to build."',
          choice: {
            id: 'ashes_s16_lake_resolve',
            value: 'coalition_hope',
            scope: 'character',
            summary: '{pc} drew strength from the living coalition of Ustalav, Nirmathas, and Lastwall sailing together.',
            traits: ['hopeful', 'inspiring'],
            note: '{pc} sees the united frontier coalition as their greatest weapon.',
          },
        },
        {
          id: 'dt-s16-mirela-duty',
          label: '"Duty. The Pale Regent wants us exhausted—so we sail straight into his storm and cut his engine off."',
          tone: 'Ironclad',
          reply:
            'Mirela bows her head in quiet respect. "Then let the bell-towers of Vigil ring us off the pier at dawn."',
          choice: {
            id: 'ashes_s16_lake_resolve',
            value: 'iron_duty',
            scope: 'character',
            summary: '{pc} met the dark waters of Lake Encarthan with ironclad resolve to shatter the Isle refinery.',
            traits: ['steadfast', 'ironclad'],
            note: '{pc} refuses to let exhaustion slow the march toward Gallowspire.',
          },
        },
      ],
    },
    {
      id: 'vig-s16-dracov',
      title: 'A Magistrate Far From Court',
      npcId: 'ashes-npc-lady-ilona-dracov',
      npcName: 'Lady Ilona Dracov',
      npcRole: 'Ustalavic Palatine Council Magistrate',
      location: 'Encarthan Staging Pier · Quartermaster Tent',
      setup:
        'Lady Dracov trades her Caliphas silk for a salt-stained wool cloak as she inspects crates of consecrated pitch and ship-lanterns.',
      prompt:
        '"Half my council told me I had lost my mind committing Caliphas war-galleys to cross Encarthan. Captain Maren Vess is a proud privateer—she respects courage, not speeches. Help me keep the fleet united tomorrow when the black sails come out of the fog."',
      responses: [
        {
          id: 'dt-s16-dracov-fleet',
          label: '"You brought the ships, Lady Dracov—we will lead the boarding planks and earn every sailor’s trust."',
          tone: 'Confident',
          reply:
            'Dracov allows herself a genuine, fierce smile. "From Lepidstadt to Lake Encarthan, you have never once disappointed me. Fair winds tomorrow."',
          choice: {
            id: 'ashes_s16_dracov_trust',
            value: 'lead_from_front',
            scope: 'character',
            summary: '{pc} promised Lady Dracov to lead the allied flotilla from the front boarding planks.',
            traits: ['bold', 'loyal'],
            note: '{pc} holds Lady Dracov’s full personal trust.',
          },
        },
      ],
    },
  ],
};

export const ASHES_ACT4_NONCOMBAT_NODES: Record<string, SessionNode> = {
  [S13_VIGIL_RECON_HUB.id]: S13_VIGIL_RECON_HUB,
  [S13_LEAD_SURVIVORS.id]: S13_LEAD_SURVIVORS,
  [S13_LEAD_BANNERS.id]: S13_LEAD_BANNERS,
  [S13_LEAD_BELFRY.id]: S13_LEAD_BELFRY,
  [S14_BELFRY_CLIMB_CHASE.id]: S14_BELFRY_CLIMB_CHASE,
  [S14_SOUL_BELL_PUZZLE.id]: S14_SOUL_BELL_PUZZLE,
  [S14_ARCHIVIST_CONVERSATION.id]: S14_ARCHIVIST_CONVERSATION,
  [S15_SCRYING_INFILTRATION.id]: S15_SCRYING_INFILTRATION,
  [S15_VORATH_PARLEY.id]: S15_VORATH_PARLEY,
  [S16_SIEGE_RALLY.id]: S16_SIEGE_RALLY,
  [S16_ACT4_DOWNTIME.id]: S16_ACT4_DOWNTIME,
};
