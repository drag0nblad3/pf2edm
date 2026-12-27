import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S11_RIFT_SPIRE_ENCOUNTER,
  S11_SHULN_TERRITORY_ENCOUNTER,
  S11_SINKHOLE_AMBUSH_ENCOUNTER,
} from './sessionElevenEncounters';

const manaWastesCanyonMap = FUTURE_SESSION_BATTLEMAPS.manaWastesCanyonMap;
const crystalBurrowMap = FUTURE_SESSION_BATTLEMAPS.crystalBurrowMap;

export const nodes: Record<string, SessionNode> = {
  // 1. BRIEFING: MANA WASTES BASE CAMP WITH STELLA FANE
  'node-s11-wastes-briefing': {
    id: 'node-s11-wastes-briefing',
    type: 'conversation',
    title: 'Edge of Dead Magic: Canyon Base Camp',
    location: 'The Mana Wastes · Rim of the Silent Sun',
    backdropUrl: manaWastesCanyonMap,
    npcId: 'npc-stella-fane',
    introNarration:
      'Red dust spirals across jagged sandstone canyons three days west of Alkenstar’s walls. Beside Master Bruga’s sand-wagon—its brass Harmonic Dampener humming softly beneath oiled canvas—Venture-Captain Stella Fane pins three brass survey markers onto a cracked badlands map.',
    startTurnId: 'turn-s11-brief-open',
    returnNodeId: 'node-s11-badlands-hub',
    nextNodeId: 'node-s11-badlands-hub',
    restAvailability: 'full',
    restReason: 'Base camp is well stocked with water casks and grounded tents—prepare spells and gear before scouting the canyon.',
    turns: {
      'turn-s11-brief-open': {
        id: 'turn-s11-brief-open',
        speakerName: 'Venture-Captain Stella Fane',
        speakerRole: 'Pathfinder Society Alkenstar Liaison',
        text:
          '“Listen closely—can you feel that low buzz in your teeth? The Split-Astrolabe isn’t just scavenging old Azlanti junk anymore. Somewhere inside this labyrinth of dead-magic gullies, they’ve raised an unshielded resonator obelisk and they’re running live multi-continent calibration tests! Survey at least two of the canyon’s three anomaly sectors to lock down the obelisk’s exact mesa bearing before we move Bruga’s dampener up the ridge.”',
        isTopicHub: true,
        hubPrompt: 'Consult Stella Fane about the badlands sectors before setting out:',
        options: [
          {
            id: 'opt-s11-brief-nature',
            label: 'Study how primal-magic pockets distort canyon wildlife and stone spirits (Nature)',
            topicTag: 'Badlands Lore',
            stayOnTurn: true,
            skill: 'nature',
            dc: 26,
            setsFlag: 's11_wastes_ecology_known',
            outcomes: {
              success:
                'Sharp instincts! Dead-magic zones drive burrowing beasts like Shulns toward skymetal veins, while primal fissures stir Desert Giants and Girtablilu sentries into territorial raids.',
              failure:
                'The canyon’s shifting heat mirages hide most tracks from up on the rim.',
            },
          },
          {
            id: 'opt-s11-brief-arcana',
            label: 'Cross-check the Gunworks coordinates against Session 8’s Escadar harmonic readings (Arcana)',
            topicTag: 'Continuity',
            stayOnTurn: true,
            skill: 'arcana',
            dc: 26,
            setsFlag: 's11_network_pattern_spotted',
            outcomes: {
              criticalSuccess:
                'Wait a second—this canyon isn’t the final terminus! Its broadcast beam curves north-northeast straight toward Sothis and the Sphinx River in Osirion!',
              success:
                'The resonance cadence matches both Siege Tower Seven and Aroden’s Arch—proving the cabal is linking nodes across multiple nations.',
              failure:
                'Background dead-magic static muddles the compass needle until you take closer field bearings.',
            },
          },
          {
            id: 'opt-s11-brief-horologist-bunker',
            label: 'Cross-plot the Clockwork Horologist’s Alkenstar siding ledger onto Stella’s canyon map',
            topicTag: 'Horologist Payoff',
            requiresAnyFlag: ['s9_horologist_ledger_cracked', 's10_dead_magic_siding_taken', 's8_horologist_misled'],
            stayOnTurn: true,
            setsFlag: 's11_bunker_located',
            outcomes: {
              success:
                'Stella whistles low as your brass calipers lock onto a blind red-rock arroyo two miles north of the sinkhole! “That’s the Horologist’s private dead-magic test-bunker—I’ve pinned Sector IV onto your survey board. Whatever Azlanti tuning hardware they left down there could tip the whole war!”',
            },
          },
          {
            id: 'opt-s11-brief-depart',
            label: 'Strap on dust goggles and move out into the Canyon of the Silent Sun.',
            concludesConversation: true,
            outcomes: {
              success:
                'Stella salutes with two fingers off her brim. “Take your time, pick your sectors, and bring back clean bearings—I’ll keep the dampener wagon hidden until you signal!”',
            },
          },
        ],
      },
    },
  },

  // 2. OPEN BADLANDS SURVEY HUB (3 Sectors · Pick 2–3 · Distinct from S10 Linear Train!)
  'node-s11-badlands-hub': {
    id: 'node-s11-badlands-hub',
    type: 'hub',
    title: 'Canyon of the Silent Sun: Badlands Survey',
    location: 'The Mana Wastes · Dead-Magic Badlands',
    backdropUrl: manaWastesCanyonMap,
    narration:
      'Three distinct anomaly sectors cut through the crimson badlands below camp—each holding a survey bearing needed to triangulate the Split-Astrolabe’s unshielded resonator obelisk. Choose which sectors to investigate before dusk falls and the final test-pulse begins!',
    maxTimeSegments: 3,
    minTimeSegmentsRequired: 2,
    segmentMinutes: 90,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'You can pause up to 20 minutes between canyon sectors to Treat Wounds and Refocus before heading out again.',
    climaxNodeId: 'node-s11-mesa-triangulation',
    climaxLabel: 'Return to High Camp & Triangulate the Resonator Mesa',
    leads: [
      {
        id: 'lead-s11-sinkhole',
        title: 'Sector I · The Red-Sandstone Sinkhole',
        location: 'Southern Alkali Sinkhole',
        category: 'Investigation',
        description:
          'Half-buried brass survey stakes ring a sun-bleached sinkhole stalked by towering desert guardians. Claim the Eastern triangulation bearing.',
        targetNodeId: 'node-s11-sinkhole-explore',
        timeCostSegments: 1,
      },
      {
        id: 'lead-s11-rift-spire',
        title: 'Sector II · The Shimmering Rift-Spire',
        location: 'Central Basalt Outcrop',
        category: 'Investigation',
        description:
          'Violet primal sparks arc around a cabal listening dish tended by planar surveyors—can be outsmarted or raided for the Northern bearing.',
        targetNodeId: 'node-s11-rift-spire-explore',
        timeCostSegments: 1,
      },
      {
        id: 'lead-s11-shuln-burrow',
        title: 'Sector III · Crystal-Vein Burrow Ridge',
        location: 'Eastern Skymetal Trench',
        category: 'Optional Combat',
        description:
          'Deep seismic hums betray an apex Mana Wastes burrower nesting atop a glowing ley-line trench. Claim the Northwest triangulation bearing.',
        targetNodeId: 'node-s11-shuln-burrow-explore',
        timeCostSegments: 1,
        optional: true,
      },
      {
        id: 'lead-s11-horologist-bunker',
        title: 'Secret Sector IV · The Horologist’s Granite Test-Bunker',
        location: 'Blind North Arroyo · Dead-Magic Vault',
        category: 'Investigation',
        description:
          'Unlocked by your Alkenstar Horologist trail: slip into the cabal artificer’s abandoned granite bunker to claim an Azlanti Harmonic Tuning Fork for the final acts and pull clean mesa telemetry.',
        targetNodeId: 'node-s11-horologist-bunker',
        timeCostSegments: 1,
        hiddenUntilFlag: 's11_bunker_located',
        optional: true,
      },
    ],
  },

  // 3A. SECTOR I EXPLORATION: RED-SANDSTONE SINKHOLE
  'node-s11-sinkhole-explore': {
    id: 'node-s11-sinkhole-explore',
    type: 'exploration',
    title: 'Sector I: Surveying the Red-Sandstone Sinkhole',
    location: 'Mana Wastes · Southern Alkali Sinkhole',
    backdropUrl: manaWastesCanyonMap,
    narration:
      'Heat shimmers off salt-crusted sandstone ledges as brass survey stakes hum weakly in the dead-magic wind. Below the rim, heavy footsteps crunch across vitrified gravel—Desert Giants and a scorpion-tailed Girtablilu sentry have staked out the basin!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    nextNodeId: 'node-s11-sinkhole-ambush-fight',
    nextLabel: 'Descend Into the Sinkhole Basin',
    hotspots: [
      {
        id: 'hs-s11-sinkhole-strata',
        exclusiveGroup: 's11-sinkhole-bearing',
        label: 'Read the Fault-Lines & Sight the Brass Survey Stakes (Survival)',
        description:
          'Align the sinkhole’s buried bronze stakes to record Bearing One and spot the canyon guardians’ patrol blinds.',
        skill: 'survival',
        dc: 27,
        setFlagOnSuccess: 's11_bearing_sinkhole',
        outcomes: {
          criticalSuccess:
            'Bearing One locked (Sinkhole Rim → East)! You also chart the loose shale rim so your squad seizes high-ground Initiative!',
          success:
            'Bearing One locked (Sinkhole Rim → East)! The bronze stakes point dead east across the dead-magic flats.',
          failure:
            'Alkali dust blinds your compass glass; you’ll have to claim the stake after clearing the basin.',
        },
      },
      {
        id: 'hs-s11-sinkhole-strata-magic',
        exclusiveGroup: 's11-sinkhole-bearing',
        label: 'Commune with the Sandstone Strata via Magic (Shape Stone or Speak with Stones)',
        description:
          'Ask the ancient bedrock directly where the humming brass stakes point and carve clean footing down the rim.',
        utilitySpell: { names: ['Shape Stone', 'Speak with Stones'], minRank: 3, minutes: 1 },
        setFlagOnSuccess: 's11_bearing_sinkhole',
        outcomes: {
          success:
            'The sandstone answers in deep resonant vibrations: Bearing One locked (Sinkhole Rim → East), and safe ledges open beneath your boots!',
        },
      },
      {
        id: 'hs-s11-sinkhole-alkali',
        exclusiveGroup: 's11-sinkhole-prep',
        label: 'Test the Bubbling Alkali Pool & Brace Against Desert Venoms (Medicine)',
        description:
          'Identify Girtablilu scorpion-venom traces along the rim and pass out neutralizing balm before descending.',
        skill: 'medicine',
        dc: 26,
        setFlagOnSuccess: 's11_sinkhole_strata_read',
        outcomes: {
          success:
            'You spot the Girtablilu sentry’s ambush burrow along the west shelf—giving your squad +2 Initiative in the sinkhole!',
          failure:
            'The dried crusts crumble before you can isolate the predator’s scent trail.',
        },
      },
      {
        id: 'hs-s11-sinkhole-alkali-magic',
        exclusiveGroup: 's11-sinkhole-prep',
        label: 'Purify the Alkali Rim & Ward the Squad with Magic (Cleanse Affliction, Resist Energy, or Control Water)',
        description:
          'Clear caustic dust-plumes and prime protective desert wards before dropping into the basin.',
        utilitySpell: { names: ['Cleanse Affliction', 'Resist Energy', 'Control Water'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's11_sinkhole_strata_read',
        outcomes: {
          success:
            'Cool mist settles the choking alkali haze, revealing the lurking Desert Giant and Girtablilu before they strike (+2 Initiative)!',
        },
      },
    ],
  },

  // 3B. SECTOR I COMBAT
  'node-s11-sinkhole-ambush-fight': {
    id: 'node-s11-sinkhole-ambush-fight',
    type: 'combat',
    title: 'Strata of Dust: The Red-Sandstone Sinkhole',
    location: 'Mana Wastes · Southern Alkali Sinkhole',
    encounter: S11_SINKHOLE_AMBUSH_ENCOUNTER,
    victoryFlag: 's11_bearing_sinkhole',
    victoryNarration:
      'Both towering Desert Giants and the venomous Girtablilu sentry retreat across the red sandstone cliffs! At the center of the sinkhole stands a pristine bronze triangulation stake pointing dead East—Bearing One secured!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    nextNodeId: 'node-s11-badlands-hub',
  },

  // 4A. SECTOR II EXPLORATION: SHIMMERING RIFT-SPIRE (Bypassable!)
  'node-s11-rift-spire-explore': {
    id: 'node-s11-rift-spire-explore',
    type: 'exploration',
    title: 'Sector II: The Shimmering Rift-Spire',
    location: 'Mana Wastes · Central Basalt Outcrop',
    backdropUrl: manaWastesCanyonMap,
    narration:
      'Crackling violet arcs dance down a basalt needle where silk-veiled Denizens of Leng and floating Xoarians tune a portable listening dish. You can jam their frequency before charging in—or ghost past their patrol ring altogether to copy Bearing Two without shedding blood!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    nextNodeId: 'node-s11-rift-spire-fight',
    nextLabel: 'Raid the Rift-Spire Listening Post',
    derivedFlags: [
      { requiresAll: ['s11_rift_spire_bypassed'], setsFlag: 's11_bearing_spire' },
    ],
    hotspots: [
      {
        id: 'hs-s11-spire-jam',
        exclusiveGroup: 's11-spire-jam',
        label: 'Feed False Wayfinder Harmonics Into the Relay Dish (Occultism)',
        description:
          'Bounce a discordant chime off the basalt spire to scramble the planar surveyors’ sensors.',
        skill: 'occultism',
        dc: 27,
        setFlagOnSuccess: 's11_spire_frequency_jammed',
        outcomes: {
          success:
            'Static erupts from the bronze relay dish! The Leng surveyors scramble over their dials—leaving them Off-Guard if you strike!',
          failure:
            'A stray primal spark deflects your Wayfinder tone harmlessly into the sky.',
        },
      },
      {
        id: 'hs-s11-spire-jam-magic',
        exclusiveGroup: 's11-spire-jam',
        label: 'Disrupt the Planar Relay with Magic (Dispel Magic, Clairvoyance, or Translocate)',
        description:
          'Snip the relay’s resonant tether remotely or peer straight through its crystal hood to read the bearing.',
        utilitySpell: { names: ['Dispel Magic', 'Clairvoyance', 'Translocate'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's11_spire_frequency_jammed',
        outcomes: {
          success:
            'Your spell scrambles the listening dish cleanly—rattling the Leng surveyors Off-Guard!',
        },
      },
      {
        id: 'hs-s11-spire-bypass',
        exclusiveGroup: 's11-spire-bypass',
        label: 'Ghost Up the Leeward Chimney & Copy the Relay Bearing Unseen (Stealth)',
        description:
          'Skip the aberration patrol entirely by creeping behind the spire’s shadow, transcribing Bearing Two (North), and slipping back down to the canyon floor.',
        skill: 'stealth',
        dc: 28,
        setFlagOnSuccess: 's11_rift_spire_bypassed',
        outcomes: {
          criticalSuccess:
            'Pure shadow-work! You transcribe Bearing Two (Rift-Spire Outcrop → North) right under the Xoarians’ floating lenses and vanish untouched!',
          success:
            'You copy Bearing Two (Rift-Spire Outcrop → North) from the bronze compass plate and slip back to the canyon trail without alerting the surveyors!',
          failure:
            'Loose scree clatters down the basalt face—the Denizens of Leng spin around with blades drawn!',
        },
      },
      {
        id: 'hs-s11-spire-bypass-magic',
        exclusiveGroup: 's11-spire-bypass',
        label: 'Bypass the Spire Patrol with Stealth/Flight Magic (Invisibility, Veil of Privacy, or Air Walk)',
        description:
          'Glide silently over the basalt spire’s shadow to copy Bearing Two without engaging the planar guards.',
        utilitySpell: { names: ['Invisibility', 'Veil of Privacy', 'Air Walk'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's11_rift_spire_bypassed',
        outcomes: {
          success:
            'Veiled from Xoarian eyes, you record Bearing Two (Rift-Spire Outcrop → North) cleanly and glide back toward camp!',
        },
      },
    ],
  },

  // 4B. SECTOR II COMBAT (Bypassable via alternateRoutes!)
  'node-s11-rift-spire-fight': {
    id: 'node-s11-rift-spire-fight',
    type: 'combat',
    title: 'Whispering Spires: Cabal Relay Listeners',
    location: 'Mana Wastes · Shimmering Rift-Spire Outcrop',
    encounter: S11_RIFT_SPIRE_ENCOUNTER,
    victoryFlag: 's11_bearing_spire',
    victoryNarration:
      'The last Xoarian cracks into silent dust as the Leng surveyors fall! Engraved across the captured bronze dish is Bearing Two—aimed due North straight toward the highest mesa in the silent canyon!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    nextNodeId: 'node-s11-badlands-hub',
  },

  // 5A. SECTOR III EXPLORATION: CRYSTAL-VEIN BURROW RIDGE
  'node-s11-shuln-burrow-explore': {
    id: 'node-s11-shuln-burrow-explore',
    type: 'exploration',
    title: 'Sector III: The Crystal-Vein Burrow Ridge',
    location: 'Mana Wastes · Eastern Skymetal Trench',
    backdropUrl: crystalBurrowMap,
    narration:
      'A jagged trench of exposed skymetal quartz cuts across the eastern ridge—its walls gouged smooth by giant four-tusked claws! Half-buried inside the shimmering rock sits the cabal’s third survey beacon, humming straight into the lair of a massive burrowing beast.',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    nextNodeId: 'node-s11-shuln-territory-fight',
    nextLabel: 'Step Into the Skymetal Trench & Face the Apex Burrower',
    hotspots: [
      {
        id: 'hs-s11-shuln-tremors',
        exclusiveGroup: 's11-shuln-prep',
        label: 'Time the Subterranean Tremor Intervals Before Entering (Nature)',
        description:
          'Press an ear to the quartz shelf to read the apex predator’s burrowing cadence before it breaches.',
        skill: 'nature',
        dc: 27,
        setFlagOnSuccess: 's11_shuln_tremors_tracked',
        outcomes: {
          success:
            'You feel the massive Shuln’s exact breach point ten seconds early—giving your entire squad +2 Initiative!',
          failure:
            'Echoing canyon acoustics mask which ridge the tremors rise from.',
        },
      },
      {
        id: 'hs-s11-shuln-tremors-magic',
        exclusiveGroup: 's11-shuln-prep',
        label: 'Pinpoint the Burrower Underground with Magic (Locate, Speak with Stones, or Shape Stone)',
        description:
          'Trace the metallic crust along the Shuln’s shell or reinforce the canyon floor beneath your squad’s boots.',
        utilitySpell: { names: ['Locate', 'Speak with Stones', 'Shape Stone'], minRank: 3, minutes: 1 },
        setFlagOnSuccess: 's11_shuln_tremors_tracked',
        outcomes: {
          success:
            'Your spell maps the Shuln’s tunnel cleanly ten paces ahead—granting your squad +2 Initiative when it erupts!',
        },
      },
    ],
  },

  // 5B. SECTOR III COMBAT (1 Huge Solo Boss!)
  'node-s11-shuln-territory-fight': {
    id: 'node-s11-shuln-territory-fight',
    type: 'combat',
    title: 'Beneath the Crystal Ridge: The Mana Wastes Shuln',
    location: 'Mana Wastes · Crystal-Vein Burrow',
    encounter: S11_SHULN_TERRITORY_ENCOUNTER,
    victoryFlag: 's11_bearing_burrow',
    victoryNarration:
      'With an earth-shaking groan, the colossal Shuln collapses across the glittering skymetal vein! Beneath its clawed nest gleams the third intact brass beacon—locking in Bearing Three (Shuln Burrow Ridge → Northwest)!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    nextNodeId: 'node-s11-badlands-hub',
  },

  // 5C. SECRET SECTOR IV: THE CLOCKWORK HOROLOGIST'S GRANITE TEST-BUNKER
  'node-s11-horologist-bunker': {
    id: 'node-s11-horologist-bunker',
    type: 'exploration',
    title: 'Secret Sector IV: The Horologist’s Dead-Magic Test-Bunker',
    location: 'Mana Wastes · Concealed North Arroyo Vault',
    backdropUrl: crystalBurrowMap,
    narration:
      'Concealed behind a riveted iron blast-hatch camouflaged in red shale sits the Clockwork Horologist’s abandoned field bunker—its brass workbenches still humming with residual Starstone frequencies! Inside a velvet-lined lead cabinet rests a pristine First Age Azlanti Tuning Fork calibrated to harmonize all five continental echoes, alongside a backup triangulation prism aimed straight at Silent Sun Mesa.',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    minHotspotsRequired: 1,
    minHotspotsHint: 'Inspect at least one workbench inside the Horologist’s bunker before heading back to high camp.',
    hotspots: [
      {
        id: 'hs-s11-claim-tuning-fork',
        label: 'Unlatch the Lead-Lined Case & Claim the Azlanti Harmonic Tuning Fork (Crafting)',
        description: 'Disarm the spring-loaded pyrite needle-trap inside the Horologist’s velvet showcase to claim a priceless First Age harmonic key.',
        skill: 'crafting',
        dc: 26,
        alternateLore: { names: ['Clockwork', 'Azlanti'], dc: 24 },
        setFlagOnSuccess: 's11_tuning_fork_claimed',
        lootFound: {
          name: 'First Age Azlanti Harmonic Tuning Fork',
          gpValue: 450,
          description: 'An impossibly pure orichalcum tuning fork that resonates with all five First Age Harmonic Echoes—it can stand in for one missing Echo when you sound the Starstone Chord in the campaign finale (Session 26)!',
        },
        outcomes: {
          criticalSuccess:
            'You snip the pyrite needle-spring clean and lift the orichalcum Tuning Fork free! A clear, haunting harmonic hums straight through your Wayfinder—tuning itself to the First Age Starstone Chord!',
          success:
            'The spring-trap clicks harmlessly aside, letting you claim the First Age Azlanti Harmonic Tuning Fork intact!',
          failure:
            'A tiny pyrite needle nicks your glove before you yank the latch open—jamming the outer dial while leaving the vault bench accessible.',
        },
      },
      {
        id: 'hs-s11-bunker-telemetry',
        label: 'Copy the Horologist’s Backup Mesa Sightline & Escapement Notes (Arcana)',
        description: 'Cross-reference the bunker’s copper sighting-bar against the Silent Sun obelisk’s eastern azimuth.',
        skill: 'arcana',
        dc: 25,
        alternateLore: { names: ['Engineering', 'Mana Wastes'], dc: 23 },
        setFlagOnSuccess: 's11_bearing_sinkhole',
        outcomes: {
          success:
            'Jackpot! The Horologist’s sighting-bar confirms the exact Eastern mesa triangulation line (Bearing One locked) AND notes that the Starstone Chord requires five harmonic echoes spanning Absalom, Aroden’s Arch, Osirion, Talmandor’s Wake, and Axis!',
          failure:
            'Static-blistered parchment obscures the fine angular markings, though the bunker confirms the mesa sits due northeast.',
        },
      },
    ],
    nextNodeId: 'node-s11-badlands-hub',
    nextLabel: 'Seal the Bunker Hatch & Return to Canyon Survey Camp',
  },
};
