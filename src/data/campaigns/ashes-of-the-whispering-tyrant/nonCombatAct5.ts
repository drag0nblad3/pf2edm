import { ASHES_BACKDROP_URIS, resolveAshesNpcPortraitUri } from './artMetadata';
import type {
  DowntimeScene,
  ExplorationScene,
  InfluenceScene,
  SessionNode,
} from '../../../types/pf2e';

/**
 * Rich non-combat scenes for Act V (Sessions 17-19, Levels 14-16):
 * Allied Flotilla Influence, Fog-Deck Recon, Storm-Headland Exploration,
 * Iomedaean Sea-Beacon Fresnel Prism Puzzle, Sluice Sabotage, and Act V Downtime.
 */

// --- Session 17: Allied Flotilla War-Council Influence & Mid-Boarding Deck Recon ---
export const S17_FLOTILLA_COUNCIL: InfluenceScene = {
  id: 'ashes-s17-flotilla-council',
  type: 'influence',
  title: 'Captains of the Ashen Mere',
  location: 'Flagship Lantern’s Resolve · Chart Cabin',
  backdropUrl: ASHES_BACKDROP_URIS.encarthanLighthouse,
  restAvailability: 'full',
  narration:
    'An oil-lantern swings over a rain-speckled chart of Lake Encarthan while twelve allied ships wallow in rising necrotic fog. Caliphas privateer **Captain Maren Vess** wants to swing wide around the enemy blockade, while Nirmathi commander **Ranger-Captain Brynn Thornhollow** demands a tight fire-skiff wedge straight onto the Isle of Terror. Unite both captains before the black sails emerge from the mist!',
  totalRounds: 3,
  xpReward: 100,
  durationMinutes: 45,
  npcs: [
    {
      id: 'ashes-npc-captain-maren-vess',
      name: 'Captain Maren Vess',
      role: 'Caliphas Flotilla Commodore',
      portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-captain-maren-vess') ?? undefined,
      appearance: 'Salt-weathered human captain in oilskin greatcoat with a brass spyglass and silver boarding sabre.',
      perceptionDC: 32,
      willDC: 32,
      discoverySkills: [
        { skill: 'society', dc: 31, reveals: 'Vess lost her previous brig to a ghost-ship ram off Tamran and refuses to risk her crews on sloppy signals.' },
        { skill: 'nature', dc: 31, reveals: 'She reads the lake squall well—a southeast gust will clear half a mile of fog in twenty minutes.' },
      ],
      influenceSkills: [
        { skill: 'diplomacy', dc: 32, note: 'Promise your squad will hold the flagship boarding planks personally.' },
        { skill: 'nature', dc: 31, note: 'Chart the coming southeast squall to give her galleys the weather-gauge.' },
        { skill: 'crafting', dc: 32, note: 'Inspect her silver-lensed bow lanterns and iron grapple-chains.' },
      ],
      biases: ['Dislikes landlubbers issuing reckless deck orders.'],
      weaknesses: ['Respects crisp seamanship and leaders who stand first on the planks.'],
      resistances: ['Intimidation on her own quarterdeck (+2 DC).'],
      thresholds: [
        {
          points: 2,
          rewardTitle: 'Weather-Gauge Held',
          rewardDescription: 'Vess trims sails to hold the clean windward angle against the enemy black-sail flagship.',
          setsFlag: 'ashes_s17_weather_gauge',
        },
        {
          points: 4,
          rewardTitle: 'Caliphas Broadside Volley Ready',
          rewardDescription: 'Vess loads consecrated pitch-pots along her mid-deck catapults to cover your counter-boarding!',
          setsFlag: 'ashes_s17_caliphas_volley',
        },
      ],
    },
    {
      id: 'ashes-npc-brynn-flotilla',
      name: 'Ranger-Captain Brynn Thornhollow',
      role: 'Nirmathi Outrigger Escort Commander',
      portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-brynn-flotilla') ?? undefined,
      appearance: 'Rain-soaked elf archer bracing against the chart-table, green cloak pinned with a silver willow brooch.',
      perceptionDC: 32,
      willDC: 31,
      discoverySkills: [
        { skill: 'survival', dc: 31, reveals: 'Brynn spotted a hollow dragon-husk circling the enemy flagship’s mainmast through the mist.' },
        { skill: 'religion', dc: 31, reveals: 'She worries the dead lighthouse on the Isle headland will wreck any skiff that loses sight of the flagship.' },
      ],
      influenceSkills: [
        { skill: 'survival', dc: 31, note: 'Coordinate alternating green-and-amber signal flares for the fast skiffs.' },
        { skill: 'religion', dc: 32, note: 'Bless her archers’ silver arrows with Crusader Relic resonance.' },
        { skill: 'diplomacy', dc: 32, note: 'Pair her fast skiffs directly with Captain Vess’s leeward flank.' },
      ],
      biases: ['Impatient with slow heavy galleys while the Isle distillery burns bright.'],
      weaknesses: ['Loves decisive flank tactics and unified squad signaling.'],
      resistances: ['Deception (+2 DC).'],
      thresholds: [
        {
          points: 2,
          rewardTitle: 'Dragon-Husk Sightline Warned',
          rewardDescription: 'Brynn marks the hollow dragon-husk perched on the enemy flagship’s stern-castle.',
          setsFlag: 'ashes_s17_dragon_spotted',
        },
        {
          points: 4,
          rewardTitle: 'Nirmathi Skiff Screen Locked',
          rewardDescription: 'Fast Nirmathi skiffs sweep enemy line-cutters away from your rudder during the boarding run!',
          setsFlag: 'ashes_s17_skiff_screen',
        },
      ],
    },
  ],
  nextNodeId: 'ashes-s17-chart-decision',
};

export const S17_DECK_RECON: ExplorationScene = {
  id: 'ashes-s17-deck-recon',
  type: 'exploration',
  title: 'Grappled Between Pitching Hulls',
  location: 'Flagship Lantern’s Resolve · Waist & Grappling Planks',
  backdropUrl: ASHES_BACKDROP_URIS.encarthanLighthouse,
  restAvailability: 'short_only',
  maxShortRests: 1,
  narration:
    'With the forecastle line-cutters thrown overboard, cold spray lashes the four iron-hooked gangplanks linking your flagship to the towering black-sail war-galley. Seize a tactical opening before surging across the enemy gunwale!',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s17-rigging-cut',
      label: 'Sever the enemy yardarm drop-chains before counter-boarding',
      description: 'Stop the enemy crew from dropping hooked ballast nets onto your boarding plank (Acrobatics or Thievery DC 32).',
      skill: 'acrobatics',
      dc: 32,
      setFlagOnSuccess: 'ashes_s17_rigging_cut',
      outcomes: {
        criticalSuccess: 'You slash the enemy winch-line clean across the beam, tumbling their own iron nets onto the undead gunwale!',
        success: 'You cut the drop-chain cleanly, opening all four boarding planks.',
        failure: 'Slick spray forces you back to the gunwale before the iron link parts.',
      },
    },
    {
      id: 'hs-s17-salvage-coffer',
      label: 'Snag a floating Lastwall naval dispatch chest tangled in the chains',
      description: 'Haul an intact brass-bound courier box out of the grappled prow (Athletics or Survival DC 32).',
      skill: 'athletics',
      dc: 32,
      setFlagOnSuccess: 'ashes_s17_chest_recovered',
      goldFoundGp: 420,
      outcomes: {
        criticalSuccess: 'You haul up a sealed Ozem naval pay-coffer holding 420 gp in stamped gold sovereigns and Isle of Terror cove soundings!',
        success: 'You recover 420 gp in salvaged naval sovereigns from the tangled grapple chains.',
        failure: 'A heavy swell tears the chest free into the dark trough.',
      },
    },
    {
      id: 'hs-s17-read-flagship',
      label: 'Study the Marshal’s quarterdeck wards through the squall',
      description: 'Identify the necrotic beacon mounted beside the enemy helm (Religion or Arcana DC 33).',
      skill: 'religion',
      dc: 33,
      setFlagOnSuccess: 'ashes_s17_marshal_wards_read',
      outcomes: {
        criticalSuccess: 'You spot the drowned anchor-fetish binding the Marshal’s aura—shattering his footing on the quarterdeck breaks the entire blockade!',
        success: 'You confirm the Marshal commands both the deck-guard and the perched hollow dragon from the stern.',
        failure: 'Driving black sleet hides the stern-castle glyphs.',
      },
    },
  ],
  nextLabel: 'Storm the Enemy Gunwale',
  nextNodeId: 'ashes-s17-gunwale-combat',
};

// --- Session 18: Headland Approach Exploration + Sea-Beacon Fresnel Prism Puzzle ---
export const S18_HEADLAND_APPROACH: ExplorationScene = {
  id: 'ashes-s18-headland-approach',
  type: 'exploration',
  title: 'Storm-Blasted Headland of the Dead Beacon',
  location: 'Isle of Terror · Basalt Sea-Cliffs',
  backdropUrl: ASHES_BACKDROP_URIS.encarthanLighthouse,
  restAvailability: 'full',
  narration:
    'Jagged black basalt teeth rise out of foaming grey waves beneath the tall, dark spire of the old Iomedaean sea-beacon. Wet wind howls through a jagged sea-cave mouth at the cliff base while cracked gold relief-work clings to the headland stones.',
  allowExplorationActivityPick: true,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s18-iomedae-runes',
      label: 'Read the salt-scoured Iomedaean lighthouse cornerstone',
      description: 'Learn the beacon’s original Fresnel mirror alignment rite (Religion or Society DC 33).',
      skill: 'religion',
      dc: 33,
      setFlagOnSuccess: 'ashes_s18_prism_clue_1',
      outcomes: {
        criticalSuccess:
          'The gilded Latinate inscription shines clear beneath the salt: "Mount the Silver Bullseye inner, turn the Sun-Gold Mirror center, and lock the casing to True North Star!"',
        success: 'The cornerstone names the inner lens as Silver Bullseye and the center reflector as Sun-Gold Mirror.',
        failure: 'Crusted barnacles obscure the bottom verse.',
      },
    },
    {
      id: 'hs-s18-surge-fissure',
      label: 'Chart the tidal surge timing inside the sea-cave entrance',
      description: 'Time the wave-trough to cross dry-shod without alerting the shadow giants inside (Nature or Survival DC 33).',
      skill: 'nature',
      dc: 33,
      setFlagOnSuccess: 'ashes_s18_tide_timed',
      outcomes: {
        criticalSuccess: 'You count a crisp ninety-second lull between swells—slipping onto the dry cave shelf with complete initiative!',
        success: 'You time the receding wave cleanly to enter the sea-cave landing.',
        failure: 'Cold surf splashes knee-deep across the shingle as you step inside.',
      },
    },
    {
      id: 'hs-s18-shipwreck-oil',
      label: 'Salvage sealed beacon-oil & gold from a wedged crusade cutter',
      description: 'Recover intact consecrated lamp-oil casks from a splintered Lastwall supply boat (Thievery or Athletics DC 33).',
      skill: 'thievery',
      dc: 33,
      setFlagOnSuccess: 'ashes_s18_oil_recovered',
      goldFoundGp: 500,
      outcomes: {
        criticalSuccess: 'You recover two brass flasks of consecrated beacon-oil and 500 gp in dry Lastwall gold ingots—plus a navigator’s slate confirming the outer housing locks to True North Star!',
        success: 'You haul out 500 gp in clean gold ingots and dry beacon-oil from the wrecked hull.',
        failure: 'Shattered oak ribs pin the stern locker beneath the tide.',
      },
    },
  ],
  nextLabel: 'Enter the Sea-Cave Undercroft',
  nextNodeId: 'ashes-s18-cave-combat',
};

export const S18_BEACON_PRISM_PUZZLE: ExplorationScene = {
  id: 'ashes-s18-beacon-prism',
  type: 'exploration',
  title: 'Gallery of the Extinguished Prisms',
  location: 'Isle of Terror · Lighthouse Fresnel Chamber',
  backdropUrl: ASHES_BACKDROP_URIS.encarthanLighthouse,
  restAvailability: 'short_only',
  maxShortRests: 1,
  narration:
    'Just beneath the rattling trapdoor of the lantern room sits the lighthouse’s brass Fresnel control drum—three concentric alignment rings clogged with blackened soot. Restoring Iomedae’s true lens geometry floods the upper lantern room with clean focal warmth and springs open the keepers’ storm-vault.',
  allowExplorationActivityPick: true,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s18-keepers-log',
      label: 'Inspect the lighthouse keeper’s brass alignment wheel',
      description: 'Confirm the final directional compass lock on the outer prism ring (Crafting or Arcana DC 34).',
      skill: 'crafting',
      dc: 34,
      setFlagOnSuccess: 'ashes_s18_prism_clue_2',
      outcomes: {
        criticalSuccess: 'Clean wear-grooves confirm the outer directional bearing locks dead on True North Star—completing Silver Bullseye / Sun-Gold Mirror / True North Star!',
        success: 'The brass pointer locks cleanly onto True North Star for the outer ring.',
        failure: 'Salt corrosion jams the compass bezel until you oil it free.',
      },
    },
  ],
  optionalPuzzle: {
    id: 'puz-s18-fresnel-prisms',
    title: 'Align the Iomedaean Sea-Beacon Fresnel Prisms',
    subtitle: 'Three-Ring Optical Calibration Lock',
    prompt:
      'Rotate all three brass prism rings—Inner Lens, Center Reflector, and Outer Compass Bearing—to restore the Iomedaean Sea-Beacon’s consecrated optical focus before breaching the possessed lantern room above.',
    clueFlags: [
      { flag: 'ashes_s18_prism_clue_1', hint: 'Cornerstone Inscription: Inner Lens = Silver Bullseye, Center Reflector = Sun-Gold Mirror.' },
      { flag: 'ashes_s18_prism_clue_2', hint: 'Keeper’s Wheel: Outer Compass Bearing locks onto True North Star.' },
      { flag: 'ashes_s18_oil_recovered', hint: 'Navigator’s Slate: The outer bearing always faces True North Star.' },
    ],
    dials: [
      {
        id: 'dial-s18-inner',
        label: 'Inner Optical Lens',
        options: ['Obsidian Shard', 'Silver Bullseye', 'Smoked Quartz'],
        correctOption: 'Silver Bullseye',
      },
      {
        id: 'dial-s18-center',
        label: 'Center Parabolic Reflector',
        options: ['Sun-Gold Mirror', 'Tarnished Lead', 'Bone Lattice'],
        correctOption: 'Sun-Gold Mirror',
      },
      {
        id: 'dial-s18-outer',
        label: 'Outer Compass Bearing',
        options: ['West Shoal', 'Gallowspire Point', 'True North Star'],
        correctOption: 'True North Star',
      },
    ],
    bypassSkill: 'crafting',
    bypassDc: 35,
    failureHint: 'Recall Iomedae’s bright maritime triad: Silver Bullseye at the core, Sun-Gold Mirror to focus, aimed at the True North Star.',
    setsFlagOnSolve: 'ashes_s18_prisms_aligned',
    lootReward: {
      name: 'Keeper’s Consecrated Beacon-Vault & Gold Plate (650 gp)',
      gpValue: 650,
      description: 'Emergency maritime gold sovereigns and an engraved Iomedaean sun-medallion recovered from the unlocked prism base.',
    },
    solveNarration:
      'All three brass rings lock home with a resonant chime! A crisp shaft of clean golden light pierces straight up through the lantern-room trapdoor as the keepers’ vault pops open—revealing the etched silver beacon-crown bearing the **Fifth Tone of the Fivefold Seal-Chord: STAR — the Crown of the Binding**!',
    failNarration:
      'The tarnished gears grind to a halt without releasing the side vault, though the trapdoor into the possessed lantern room stands unlocked above.',
  },
  nextLabel: 'Breach the Possessed Lantern Room',
  nextNodeId: 'ashes-s18-beacon-combat',
};

// --- Session 19: Mid-Assault Sluice Sabotage & Act V Finale Downtime ---
export const S19_SLUICE_SABOTAGE: ExplorationScene = {
  id: 'ashes-s19-sluice-sabotage',
  type: 'exploration',
  title: 'Valves of the Obsidian Soul-Sluice',
  location: 'Isle of Terror · Causeway Conduit Junction',
  backdropUrl: ASHES_BACKDROP_URIS.encarthanLighthouse,
  restAvailability: 'short_only',
  maxShortRests: 1,
  narration:
    'Green soul-vapor hisses through three towering obsidian sluice-pipes running right beneath the refinery rim. Breaking the auxiliary feeder valves before charging the Bone-Catapult Ridge starves the central Warsworn of fresh necrotic charge.',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s19-crack-sluice',
      label: 'Wrench open the auxiliary steam-bleed manifold',
      description: 'Dump raw soul-pressure harmlessly into the sky before the rim commanders can channel it (Crafting or Athletics DC 35).',
      skill: 'athletics',
      dc: 35,
      setFlagOnSuccess: 'ashes_s19_sluice_vented',
      outcomes: {
        criticalSuccess: 'You shear the iron pressure wheel clean off—a pillar of pale green mist vents harmlessly into the storm clouds, visibly dimming the refinery core!',
        success: 'You crack the auxiliary valve wide, dropping pressure across the eastern pipes.',
        failure: 'Blistering necrotic steam forces you to release the iron wheel.',
      },
    },
    {
      id: 'hs-s19-free-standards',
      label: 'Cut down pinned Lastwall crusade banners lining the sluice',
      description: 'Release bound warrior-echoes trapped in the refinery’s trophy racks (Religion or Occultism DC 35).',
      skill: 'religion',
      dc: 35,
      setFlagOnSuccess: 'ashes_s19_echoes_freed',
      outcomes: {
        criticalSuccess: 'Dozens of golden sparks spiral skyward toward Lake Encarthan’s glowing beacon, answering your Crusader Relics with warm resolve!',
        success: 'You sever the bone-pins holding the banners and lay the trapped echoes to rest.',
        failure: 'Necrotic frost clings stubbornly to the iron banner-nails.',
      },
    },
    {
      id: 'hs-s19-spot-catapults',
      label: 'Map the blind arcs of the Bone-Catapult Ridge ahead',
      description: 'Identify safe basalt cover trenches leading up to the distillery outer rim (Survival or Stealth DC 35).',
      skill: 'survival',
      dc: 35,
      setFlagOnSuccess: 'ashes_s19_ridge_flank_mapped',
      outcomes: {
        criticalSuccess: 'You chart a dry lava-tube crease climbing straight onto the catapult commanders’ blind left flank!',
        success: 'You identify firm basalt cover ledges shielding your advance up the rim.',
        failure: 'Drifting green smoke blurs the upper ridge silhouettes.',
      },
    },
  ],
  nextLabel: 'Assault Bone-Catapult Ridge',
  nextNodeId: 'ashes-s19-ridge-combat',
};

export const S19_ACT5_DOWNTIME: DowntimeScene = {
  id: 'ashes-s19-act5-downtime',
  type: 'downtime',
  title: 'Beneath the Golden Sea-Beacon · Act V Complete',
  location: 'Isle of Terror · Consecrated Beachhead & Flagship',
  backdropUrl: ASHES_BACKDROP_URIS.encarthanLighthouse,
  narration:
    'The ocean soul-distillery lies shattered in smoking basalt ruins while the reclaimed Iomedaean sea-beacon sweeps steady gold across Lake Encarthan. Far north across the water, Gallowspire’s jagged obsidian pinnacle glows bright green—the final countdown has begun. Share one quiet watch on the shingle beach before embarking for Adorak and Act VI.',
  nextNodeId: 'ashes-s19-debrief',
  nextLabel: 'Close Act V & Sail for Adorak (Level 17)',
  vignettes: [
    {
      id: 'vig-s19-vess',
      title: 'Rum & Salt on the Flagship Quarterdeck',
      npcId: 'ashes-npc-captain-maren-vess',
      npcName: 'Captain Maren Vess',
      npcRole: 'Caliphas Flotilla Commodore',
      location: 'Flagship Lantern’s Resolve · Stern Rail',
      setup:
        'Captain Vess pours two pewter cups of dark spiced rum beneath the warm sweep of the sea-beacon, eyeing the green glare pulsing far north over Adorak.',
      prompt:
        '"We punched straight through a dead armada, lit an island beacon that had been dark for years, and blew Tar-Baphon’s lake refinery sky-high. My crews would sail off the edge of Golarion behind you now. When we drop anchor off Adorak tomorrow, what word do you want passed along the deck?"',
      responses: [
        {
          id: 'dt-s19-vess-hold',
          label: '"Hold the beaches and keep the supply sea-lanes open—we are going straight into Gallowspire’s throat."',
          tone: 'Commanding',
          reply:
            'Vess raises her cup in a crisp salute. "Every galley in this flotilla will hold the northern landing until your flare goes up over that black tower!"',
          choice: {
            id: 'ashes_s19_fleet_orders',
            value: 'hold_sea_lanes',
            scope: 'character',
            summary: '{pc} ordered Captain Vess’s flotilla to anchor the northern supply corridor while the squad strikes Gallowspire.',
            traits: ['commanding', 'strategic'],
            note: '{pc} commands absolute loyalty from the Lake Encarthan flotilla.',
          },
        },
        {
          id: 'dt-s19-vess-home',
          label: '"Tell every sailor they just saved a hundred lakeside towns—and we intend to bring them all home alive."',
          tone: 'Warm',
          reply:
            'Vess’s stern mouth quirks into a genuine grin. "Best captain’s toast I have heard in twenty years. To bringing everyone home!"',
          choice: {
            id: 'ashes_s19_fleet_orders',
            value: 'bring_them_home',
            scope: 'character',
            summary: '{pc} reminded the allied crews that every sailor helped save Lake Encarthan’s living shores.',
            traits: ['warm', 'inspiring'],
            note: '{pc} keeps morale high by honoring every ordinary sailor in the fleet.',
          },
        },
      ],
    },
    {
      id: 'vig-s19-halden',
      title: 'Looking North Toward Gallowspire',
      npcId: 'ashes-npc-ser-halden-kerr',
      npcName: 'Ser Halden Kerr',
      npcRole: 'Watch-Commander of the Coalition',
      location: 'Isle of Terror · Ash-Shingle Cove',
      setup:
        'Halden sharpens his dented Lastwall longsword beside a driftwood fire, the green glow of distant Gallowspire mirrored faintly in his steel.',
      prompt:
        '"Remember that first damp night at Lantern Watch when we barely had enough consecrated salt to line one portcullis? Now four Consecration Sites are blazing and one more at Adorak awakens your Grand Relics. Do you still feel like the same people who signed my muster roll?"',
      responses: [
        {
          id: 'dt-s19-halden-same',
          label: '"Older, scarred, and carrying better steel—but still holding the lantern for the same folk."',
          tone: 'Steadfast',
          reply:
            'Halden sheaths his blade with a quiet ring and nods once. "Then the Pale Regent has already lost. Get some sleep, Wardens—Adorak waits at dawn."',
          choice: {
            id: 'ashes_s19_growth',
            value: 'unchanged_heart',
            scope: 'character',
            summary: '{pc} told Ser Halden that for all their legendary power, they still hold the lantern for the same ordinary folk.',
            traits: ['humble', 'steadfast'],
            note: '{pc} never lost sight of Lantern Watch’s original oath.',
          },
        },
        {
          id: 'dt-s19-halden-legend',
          label: '"No—Lantern Watch made us into the blade that is finally going to break the Tyrant’s shadow."',
          tone: 'Heroic',
          reply:
            'Halden looks up at your glowing Crusader Relics with fierce pride. "Then let Gallowspire learn what happens when the frontier hits back."',
          choice: {
            id: 'ashes_s19_growth',
            value: 'forged_legend',
            scope: 'character',
            summary: '{pc} embraced their transformation from border volunteers into legends ready to break Gallowspire.',
            traits: ['heroic', 'fierce'],
            note: '{pc} steps into Act VI ready for mythic stakes.',
          },
        },
      ],
    },
  ],
};

export const ASHES_ACT5_NONCOMBAT_NODES: Record<string, SessionNode> = {
  [S17_FLOTILLA_COUNCIL.id]: S17_FLOTILLA_COUNCIL,
  [S17_DECK_RECON.id]: S17_DECK_RECON,
  [S18_HEADLAND_APPROACH.id]: S18_HEADLAND_APPROACH,
  [S18_BEACON_PRISM_PUZZLE.id]: S18_BEACON_PRISM_PUZZLE,
  [S19_SLUICE_SABOTAGE.id]: S19_SLUICE_SABOTAGE,
  [S19_ACT5_DOWNTIME.id]: S19_ACT5_DOWNTIME,
};
