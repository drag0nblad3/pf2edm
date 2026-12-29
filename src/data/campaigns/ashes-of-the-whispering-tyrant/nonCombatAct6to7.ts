import { ASHES_BACKDROP_URIS, resolveAshesNpcPortraitUri } from './artMetadata';
import type {
  ChaseScene,
  ConversationScene,
  DowntimeScene,
  ExplorationScene,
  InfluenceScene,
  InfiltrationScene,
  SessionNode,
} from '../../../types/pf2e';
import { S24_FIVEFOLD_MASTER_PUZZLE } from './crossActMysteries';

/**
 * Rich non-combat scenes for Acts VI-VII (Sessions 20-24, Levels 17-20):
 * Adorak Coalition Influence, Skulltaker Trophy Hall Infiltration (clean bypasses door combat!),
 * Rampart Assault Briefing & Eclipse-Engine Firing-Arc Chase,
 * Sub-Sanctum Shifting Bell-Vault Route Puzzle & Eve-of-Finale Downtime,
 * Crucible Threshold Exploration, and Campaign Epilogue Dawn Downtime.
 */

// --- Session 20: Grand Coalition Influence on the Adorak Ash-Plains ---
export const S20_COALITION_COUNCIL: InfluenceScene = {
  id: 'ashes-s20-coalition-council',
  type: 'influence',
  title: 'Coalition on the Ash-Plains of Adorak',
  location: 'Adorak Frontier · Allied Camp Perimeter',
  backdropUrl: ASHES_BACKDROP_URIS.adorakSeals,
  restAvailability: 'full',
  narration:
    'Beneath Gallowspire’s towering black silhouette, the air itself tastes of iron and old grave-dust. Ustalavic cavalry officers eye Shudderwood werewolf scouts warily across the trench fires while Palatine supply sergeants whisper of retreating before the ash-storms close in. Steady **Lady Ilona Dracov** and **Varek, Silver-Scarred Hunter** so the Grand Coalition locks ranks before you strike the fifth Consecration Site!',
  totalRounds: 3,
  xpReward: 120,
  durationMinutes: 45,
  npcs: [
    {
      id: 'ashes-npc-dracov-adorak',
      name: 'Lady Ilona Dracov',
      role: 'Ustalavic Expeditionary Commissioner',
      portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-dracov-adorak') ?? undefined,
      appearance: 'Silver-haired magistrate in steel-trimmed Ustalavic riding coat gripping a sealed Lastwall banner-case.',
      perceptionDC: 36,
      willDC: 36,
      discoverySkills: [
        { skill: 'society', dc: 35, reveals: 'Three county barons threatened to recall their lancers after the Seventh Lantern spy scandal unless Adorak’s seal-stones are purified by dusk.' },
        { skill: 'religion', dc: 35, reveals: 'Seeing all five Consecration Sites blaze in unison will silence every doubter in her camp.' },
      ],
      influenceSkills: [
        { skill: 'diplomacy', dc: 36, note: 'Frame the fifth seal-stone as the permanent shield keeping Ustalav safe for generations.' },
        { skill: 'society', dc: 35, note: 'Draft clean joint command orders honoring Ustalavic, Lastwall, and Nirmathi banners equally.' },
        { skill: 'religion', dc: 36, note: 'Demonstrate the four blazing Consecration resonance threads already converging on Adorak.' },
      ],
      biases: ['Feels crushing responsibility for every Ustalavic rider she brought into Tar-Baphon’s shadow.'],
      weaknesses: ['Inspired by unshakable calm and clear strategic purpose.'],
      resistances: ['Reckless bravado without tactical backing (+2 DC).'],
      thresholds: [
        {
          points: 2,
          rewardTitle: 'Palatine Lancers Lock the Perimeter',
          rewardDescription: 'Dracov deploys armored Ustalavic lancers along the ash-ridge to screen your flank.',
          setsFlag: 'ashes_s20_lancers_deployed',
        },
        {
          points: 4,
          rewardTitle: 'Grand Coalition Banner Raised',
          rewardDescription: 'Dracov pledges Ustalav’s full expeditionary reserve to hold Adorak’s Grand Consecration Camp while you assault Gallowspire!',
          setsFlag: 'ashes_s20_coalition_united',
        },
      ],
    },
    {
      id: 'ashes-npc-varek-adorak',
      name: 'Varek, Silver-Scarred Hunter',
      role: 'Shudderwood Pack Alpha & Frontier Scout',
      portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-varek-adorak') ?? undefined,
      appearance: 'Broad-shouldered scarred woodsman with yellow predator eyes, wearing an ash-grey wolfskin mantle.',
      perceptionDC: 36,
      willDC: 35,
      discoverySkills: [
        { skill: 'nature', dc: 35, reveals: 'Varek’s pack tracked the Dread-Fog Weaver Phasmadaemon nesting atop Adorak’s eastern monolith.' },
        { skill: 'survival', dc: 35, reveals: 'He despises standing still in open ash-plains where there are no trees to flank from.' },
      ],
      influenceSkills: [
        { skill: 'nature', dc: 35, note: 'Honor the Shudderwood packs’ role in healing the blighted land once Gallowspire’s conduit breaks.' },
        { skill: 'survival', dc: 36, note: 'Give his hunters free roving flank-authority along the sunken ash-draws.' },
        { skill: 'intimidation', dc: 36, note: 'Match his fierce alpha challenge eye-for-eye as equals of the hunt.' },
      ],
      biases: ['Bristles at armored city officers trying to bark orders at his pack.'],
      weaknesses: ['Respects proven hunters who honored their Shudderwood truce and kept their word.'],
      resistances: ['Stiff courtly bureaucracy (+2 DC).'],
      thresholds: [
        {
          points: 2,
          rewardTitle: 'Eastern Monolith Flank Marked',
          rewardDescription: 'Varek sketches a sunken cinder-gully bypassing Adorak’s worst open kill-zones.',
          setsFlag: 'ashes_s20_cinder_gully_mapped',
        },
        {
          points: 4,
          rewardTitle: 'Silver-Scarred Pack Howls the Signal',
          rewardDescription: 'Shudderwood scouts pin down Gallowspire’s outer patrol packs so your squad strikes Adorak’s seal-stones cleanly!',
          setsFlag: 'ashes_s20_pack_committed',
        },
      ],
    },
  ],
  nextNodeId: 'ashes-s20-ash-fields',
};

// --- Session 21: Skulltaker Trophy Hall PF2e Timed Infiltration (Clean bypasses door-wardens!) ---
export const S21_TROPHY_INFILTRATION: InfiltrationScene = {
  id: 'ashes-s21-trophy-infiltration',
  type: 'infiltration',
  title: 'Silent Entry to the Ossuary Trophy Hall',
  location: 'Outer Gallowspire · Trophy Gallery Lock-Corridor',
  backdropUrl: ASHES_BACKDROP_URIS.carrionOssuary,
  restAvailability: 'short_only',
  narration:
    'With the vestibule’s Banshee’s Symphony hushed, three tiers of obsidian display niches lead toward the Skulltaker’s inner gallery—guarded by heavy door-wardens and necromantic chime-locks. Execute a **PF2e Timed Infiltration** (earn **6 Infiltration Points**, keep **Gallery Awareness below 10**).\n\nA **Clean Infiltration** glides silently past the Obsidian Reliquary Door-Wardens completely, dropping your squad directly into the Skulltaker’s Trophy Hall with unlocked reliquary latches and 900 gp in reclaimed Ozem silver plate! Blowing cover awakens the door-wardens for an open lock-room battle.',
  targetInfiltrationPoints: 6,
  maxAwareness: 10,
  cleanXpReward: 120,
  blownXpReward: 50,
  beatMinutes: 10,
  entryVectors: [
    {
      id: 'vec-s21-bone-gallery',
      label: 'Upper Reliquary Service Catwalk',
      description: 'Slip along the shadowed obsidian rafters high above the stolen helm-racks (0 starting Awareness).',
      startingAwareness: 0,
      setsFlag: 'ashes_s21_entry_catwalk',
    },
    {
      id: 'vec-s21-funeral-procession',
      label: 'Captured Whispering Way Censer-Robes',
      description: 'Walk calmly through the lock-corridor swinging extinguished braziers like cabal relic-porters (+1 Awareness).',
      startingAwareness: 1,
      setsFlag: 'ashes_s21_entry_robes',
    },
    {
      id: 'vec-s21-drain-chute',
      label: 'Charnel Ash-Chute Drop',
      description: 'Descend straight down the soot-blackened ventilation shaft beside the inner trophy vault (+2 Awareness).',
      startingAwareness: 2,
      setsFlag: 'ashes_s21_entry_chute',
    },
  ],
  awarenessThresholds: [
    {
      points: 3,
      title: 'Helm-Visors Turn in Unison',
      effectDescription: 'Hollow metallic clicks echo down the alcoves as bound trophy-wards scan the aisle.',
    },
    {
      points: 6,
      title: 'Door-Warden Chains Stir',
      effectDescription: 'Heavy iron greaves scrape inside the lock-room—one more slip blows the surgical strike!',
    },
    {
      points: 9,
      title: 'Gallery Alarm Imminent',
      effectDescription: 'Violet ward-lamps flare along the obsidian pillars! Any further noise forces open combat at the lock-room.',
    },
  ],
  obstacles: [
    {
      id: 'inf-s21-visor-gaze',
      stageLabel: 'Helm Alcoves',
      title: 'Scrying Eye-Slits of Fallen Helms',
      description: 'Necromantic watch-sparks flicker inside rows of captured Lastwall knight helms.',
      pointsRequired: 2,
      approaches: [
        { id: 'inf-s21-1a', label: 'Mask your silhouette behind Grand Relic light-bend (Stealth DC 37)', skill: 'stealth', dc: 37, flavor: 'Drift seamlessly through the dead shadows between niches.' },
        { id: 'inf-s21-1b', label: 'Whisper a quiet Ozem peace-blessing to close their watch-sparks (Religion DC 37)', skill: 'religion', dc: 37, flavor: 'Honor the fallen names so the stolen helms refuse to betray you.' },
        { id: 'inf-s21-1c', label: 'Sever the necromantic thread linking the display pedestals (Arcana DC 38)', skill: 'arcana', dc: 38, flavor: 'Loop the scrying lattice cleanly onto itself.' },
      ],
    },
    {
      id: 'inf-s21-obsidian-tumblers',
      stageLabel: 'Lock-Room Bypass',
      title: 'Skulltaker’s Bone-Counterweight Door',
      description: 'A towering obsidian lock-slab seals the service corridor skirting the main warden chamber.',
      pointsRequired: 2,
      approaches: [
        { id: 'inf-s21-2a', label: 'Pick the seven bone-tumblers in complete silence (Thievery DC 38)', skill: 'thievery', dc: 38, flavor: 'Ease each counterweight pawl without a single click.' },
        { id: 'inf-s21-2b', label: 'Balance the stone slab on silk wedges as it slides open (Crafting DC 37)', skill: 'crafting', dc: 37, flavor: 'Pad the track so ten tons of obsidian glide soundlessly.' },
        { id: 'inf-s21-2c', label: 'Vault through the narrow transom gap overhead (Acrobatics DC 38)', skill: 'acrobatics', dc: 38, flavor: 'Thread cleanly above the warded lintel.' },
      ],
    },
    {
      id: 'inf-s21-cage-latches',
      stageLabel: 'Inner Threshold',
      title: 'Warded Reliquary Cage Chains',
      description: 'Fine necrotic resonance wires link the seven stolen Ozem hero-reliquaries directly to the Skulltaker’s dais.',
      pointsRequired: 2,
      approaches: [
        { id: 'inf-s21-3a', label: 'Ground the soul-resonance wires with consecrated silver (Occultism DC 38)', skill: 'occultism', dc: 38, flavor: 'Quiet every cage latch before stepping into sight.' },
        { id: 'inf-s21-3b', label: 'Mimic the Pale Regent’s courier cadence in crisp Necril (Deception DC 38)', skill: 'deception', dc: 38, flavor: 'Pacify the threshold sentinel-glyphs long enough to enter.' },
        { id: 'inf-s21-3c', label: 'Trace the safe mortar seams skirting the rune-circle (Survival DC 37)', skill: 'survival', dc: 37, flavor: 'Step clean across the dead joints into the Trophy Hall.' },
      ],
    },
  ],
  cleanInfiltrationFlag: 'ashes_s21_infiltration_clean',
  cleanBonusFlags: ['ashes_s21_door_wardens_bypassed'],
  cleanLoot: {
    name: 'Reclaimed Ozem Heraldic Plate & Silver Seals (900 gp)',
    gpValue: 900,
    description: 'Secured silently while bypassing the Obsidian Reliquary Door-Wardens.',
  },
  blownCoverFlag: 'ashes_s21_cover_blown',
  cleanSummary:
    'Ghost-quiet perfection! You slip past the Obsidian Reliquary Door-Wardens without waking a single chain—entering the Skulltaker’s Trophy Hall cleanly with your resources untouched!',
  blownCoverSummary:
    'A bone-counterweight snaps loud as thunder across the hall! The Obsidian Reliquary Door-Wardens slam the lock-room gates shut and surge to meet you!',
  cleanNextNodeId: 'ashes-s21-skulltaker-combat',
  blownNextNodeId: 'ashes-s21-door-combat',
};

// --- Session 22: Pre-Assault Briefing & Eclipse-Engine Firing-Arc Chase ---
export const S22_ASSAULT_BRIEFING: ConversationScene = {
  id: 'ashes-s22-assault-briefing',
  type: 'conversation',
  title: 'Trumpets Before the Obsidian Spire',
  location: 'Grand Consecration Camp · Final Assault Staging Line',
  backdropUrl: ASHES_BACKDROP_URIS.adorakSeals,
  npcId: 'ashes-npc-ser-halden-kerr',
  restAvailability: 'full',
  recommendLongRest: true,
  introNarration:
    'Above the ash-plains of Adorak, Gallowspire’s terraced obsidian ramparts bristle with green fire as the Eclipse-Engine spins slowly toward the coalition lines. Every banner you have won—Lantern Watch, Sallowfield, Ustalav, Nirmathas, and Shudderwood—stands arrayed behind Ser Halden Kerr and Warden-Confessor Mirela.',
  startTurnId: 'turn-s22-plan',
  returnNodeId: 'ashes-s22-causeway-combat',
  nextNodeId: 'ashes-s22-causeway-combat',
  turns: {
    'turn-s22-plan': {
      id: 'turn-s22-plan',
      speakerName: 'Ser Halden Kerr',
      speakerRole: 'Watch-Commander of the Grand Coalition',
      text: '"Our scouts confirmed it: once your strike team climbs onto Gallowspire’s lower bridge, there is no turning back for a full night’s rest until the Eclipse-Engine is shattered and the Sub-Sanctum doors are yours. How shall we commit the allied host below?"',
      options: [
        {
          id: 'opt-s22-feint',
          label: '"Launch a thunderous cavalry feint at the west gate—draw their reserves off our obsidian causeway!"',
          tone: 'Tactical',
          setsFlag: 'ashes_s22_west_feint',
          concludesConversation: true,
          choice: {
            id: 'ashes_s22_assault_plan',
            value: 'west_feint',
            scope: 'party',
            summary: 'The squad launched a coalition feint at Gallowspire’s west gate to thin the rampart defenders.',
            traits: ['tactical', 'decisive'],
          },
          outcomes: {
            success: 'Halden lowers his visor and signals the trumpeters: "Lady Dracov’s lancers and Varek’s pack hit the west gate on my mark—take the causeway!"',
          },
        },
        {
          id: 'opt-s22-beacon-push',
          label: '"Hold tight around the five Consecration Stones and pour every ward into our Grand Relics as we charge!"',
          tone: 'Heroic',
          setsFlag: 'ashes_s22_relic_surge',
          concludesConversation: true,
          choice: {
            id: 'ashes_s22_assault_plan',
            value: 'relic_vanguard',
            scope: 'party',
            summary: 'The squad anchored the coalition around Adorak’s Consecration Stones to channel maximum Relic radiance up Gallowspire’s ramparts.',
            traits: ['heroic', 'protective'],
          },
          outcomes: {
            success: 'Warden Mirela lifts her silver spiral high—a blinding golden resonance surges into your Relics as you sprint onto the obsidian span!',
          },
        },
        {
          id: 'opt-s22-third-bridge-banner',
          label: 'Unfurl Sir Malrik’s redeemed Third Bridge Standard at the head of the column so every ghost on Gallowspire knows Vigil never surrendered!',
          tone: 'Legendary',
          requiresFlag: 'ashes_s12_malrik_banner_claimed',
          setsFlag: 'ashes_s22_third_bridge_raised',
          concludesConversation: true,
          choice: {
            id: 'ashes_s22_assault_plan',
            value: 'third_bridge_standard',
            scope: 'party',
            summary: 'The squad raised Sir Malrik’s redeemed Third Bridge Standard before Gallowspire, uniting Lastwall’s living and fallen honors for the rampart charge.',
            traits: ['legendary', 'honorable'],
            dmHook: 'Pays off the Session 12 Sir Malrik redemption arc at the gates of Gallowspire.',
          },
          outcomes: {
            success: 'Sun-gold cloth snaps clean in the ash-wind! Ser Halden’s eyes shine as every Lastwall veteran drops to one knee, then rises with a deafening roar up the obsidian causeway!',
          },
        },
      ],
    },
  },
};

export const S22_ECLIPSE_CHASE: ChaseScene = {
  id: 'ashes-s22-eclipse-chase',
  type: 'chase',
  title: 'Sprint Beneath the Eclipse-Engine’s Arc',
  location: 'Gallowspire · Shattering Mid-Rampart Stair',
  backdropUrl: ASHES_BACKDROP_URIS.gallowspireCrucible,
  restAvailability: 'none',
  restReason: 'The rotating Eclipse-Engine directly overhead is sweeping emerald beams across the open stairs—reach the vaulted conduit gallery now!',
  narration:
    'The moment the curtain-wall crossfire drops, a blinding emerald lens pivots down from Gallowspire’s upper terrace! Scorching starfire slices straight across the open obsidian rampart steps, vaporizing parapet blocks and raining glowing shards. Sprint three hundred vertical feet beneath the sweeping firing arc to dive into the sheltered Soul-Conduit Alcove!',
  quarryName: 'Sweeping Eclipse-Engine Beam',
  maxRounds: 4,
  xpReward: 100,
  quarryLeadStart: 1,
  durationMinutes: 5,
  winFlag: 'ashes_s22_arc_outrun',
  loseFlag: 'ashes_s22_scorched_ascent',
  winSummary:
    'You dive cleanly beneath the obsidian vault arch ahead of the sweeping emerald glare, catching the Soul-Conduit Alcove keepers mid-incantation!',
  loseSummary:
    'Superheated stone shrapnel whips past your cloaks as you dive through the smoking archway into waiting ambush fire!',
  nextNodeId: 'ashes-s22-alcove-combat',
  obstacles: [
    {
      id: 'obs-s22-molten-steps',
      stageNumber: 1,
      title: 'Vitrified Obsidian Stairway',
      description: 'The first grazing pass of the Eclipse-Engine melts the stepped basalt into slick black glass.',
      chasePointsRequired: 3,
      approaches: [
        { id: 'app-s22-1-acro', label: 'Skate and vault across the molten glass ribs (Acrobatics)', skill: 'acrobatics', dc: 38, flavor: 'Keep razor footing across the smoking terrace steps.' },
        { id: 'app-s22-1-ath', label: 'Bound straight up the jagged outer crenellations (Athletics)', skill: 'athletics', dc: 38, flavor: 'Power upward along the unmelted shadow-side masonry.' },
        { id: 'app-s22-1-arc', label: 'Predict the sweeping lens cadence and dash in the dark gap (Arcana)', skill: 'arcana', dc: 38, flavor: 'Time every sprint to the exact refraction pulse overhead.' },
      ],
    },
    {
      id: 'obs-s22-falling-gargoyles',
      stageNumber: 2,
      title: 'Collapsing Rampart Battlement & Green Shockwave',
      description: 'Sheared obsidian spire-fins crash down the stair ahead of a rolling shockwave of necrotic fire.',
      chasePointsRequired: 3,
      approaches: [
        { id: 'app-s22-2-rel', label: 'Raise a linked Grand Relic dome to split the shockwave (Religion)', skill: 'religion', dc: 39, flavor: 'Golden light parts the emerald fire clean around your vanguard.' },
        { id: 'app-s22-2-surv', label: 'Dive through the hollow arrow-loop embrasures (Survival)', skill: 'survival', dc: 38, flavor: 'Thread the narrow rampart slits shielded from falling stone.' },
        { id: 'app-s22-2-craft', label: 'Spot the intact iron buttress tie-beams for shelter (Crafting)', skill: 'crafting', dc: 38, flavor: 'Duck beneath Gallowspire’s deep load-bearing ribs.' },
      ],
    },
    {
      id: 'obs-s22-alcove-grate',
      stageNumber: 3,
      title: 'Lowering Obsidian Conduit Blast-Door',
      description: 'Sensing your sprint, the keepers inside trigger the heavy stone drop-arch to trap you outside in the firing arc!',
      chasePointsRequired: 3,
      approaches: [
        { id: 'app-s22-3-thief', label: 'Hurl a consecrated piton into the dropping chain-sheave (Thievery)', skill: 'thievery', dc: 39, flavor: 'Freeze the massive slab four feet off the flagstones.' },
        { id: 'app-s22-3-ath', label: 'Catch the obsidian lintel on your shoulders while the squad slides under (Athletics)', skill: 'athletics', dc: 39, flavor: 'Hold back ten tons of falling stone by sheer legendary might.' },
        { id: 'app-s22-3-occ', label: 'Reverse the necrotic winch-rune mid-stride (Occultism)', skill: 'occultism', dc: 39, flavor: 'Snap the drop-glyph backward so the arch jerks open!' },
      ],
    },
  ],
};

// --- Session 23: Sub-Sanctum Shifting Bell-Passages Route Puzzle & Eve-of-Finale Downtime ---
export const S23_VAULT_APPROACH: ExplorationScene = {
  id: 'ashes-s23-vault-approach',
  type: 'exploration',
  title: 'Passages of the Shifting Bell-Vault',
  location: 'Gallowspire Sub-Sanctum · Descending Obsidian Ring',
  backdropUrl: ASHES_BACKDROP_URIS.gallowspireCrucible,
  restAvailability: 'full',
  recommendLongRest: true,
  restReason: 'Calm Level 20 staging landing beneath the silenced Scythe-Gate before awakening the Ash Vault guardians.',
  narration:
    'Far beneath the howling winds of Gallowspire, absolute grave-silence grips the descending Sub-Sanctum landing. Every hundred heartbeats, colossal stone blast-doors slide shut along the outer service passages—guarding an untouched Shining Crusade relic-cache left behind by the heroes who first sealed Tar-Baphon centuries ago.',
  allowExplorationActivityPick: true,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s23-crusade-graffiti',
      label: 'Read the Shining Crusade seal-warden’s carved route tally',
      description: 'Study the ancient time-marks explaining which obsidian gates close earliest (Society or Arcana DC 39).',
      skill: 'society',
      dc: 39,
      setFlagOnSuccess: 'ashes_s23_gate_schedule_known',
      outcomes: {
        criticalSuccess:
          'You decode the ancient warden’s exact clockwork schedule: Ash Stair shuts at 3 and the Cache gate shuts at 4—sprint out via Ash Stair first, then loop back through Bell Bridge and Chancel Arch before time 8!',
        success: 'The tally confirms Ash Stair closes earliest (time 3), so outbound travel must take Ash Stair first.',
        failure: 'Centuries of soot blur the oldest tally notches.',
      },
    },
    {
      id: 'hs-s23-dragon-echoes',
      label: 'Listen to the twin draconic heartbeats pulsing deeper in the Bell-Vault',
      description: 'Identify the resonance frequencies of Vaelorix and Kharaz-Nul ahead (Religion or Occultism DC 40).',
      skill: 'religion',
      dc: 40,
      setFlagOnSuccess: 'ashes_s23_dragons_identified',
      outcomes: {
        criticalSuccess:
          'You discern both ancient guardians cleanly: a funeral-bell Wyrm attuned to sound/void and a green-cinder Ravener—bracing your squad’s Level 20 wards before the threshold!',
        success: 'You confirm two ancient undead dragons guard the inner Bell-Vault together.',
        failure: 'Deep bass vibrations rattle your armor without yielding clear details.',
      },
    },
  ],
  optionalPuzzle: {
    id: 'puz-s23-vault-route',
    title: 'Plot the Timed Passage Through the Shifting Bell-Vaults',
    subtitle: 'Shining Crusade Timed Obsidian Route Puzzle',
    prompt:
      'An untouched Shining Crusade supply cache rests inside the Shifting Vault beyond the landing, and ancient blast-gates seal on a strict 8-beat cycle! Plot a round-trip path from the **Vault Landing** to the **Shining Cache** and back to the **Vault Landing** within **8 beats** without crossing any passage after its gate closes.',
    mechanic: {
      kind: 'route',
      start: 'landing',
      cache: 'shining_cache',
      budget: 8,
      places: [
        { id: 'landing', label: 'Vault Landing' },
        { id: 'ash_stair', label: 'Ash Stair' },
        { id: 'shining_cache', label: 'Shining Cache' },
        { id: 'bell_bridge', label: 'Bell Bridge' },
        { id: 'chancel_arch', label: 'Chancel Arch' },
      ],
      passages: [
        { from: 'landing', to: 'ash_stair', cost: 1, closesAt: 3 },
        { from: 'ash_stair', to: 'shining_cache', cost: 2, closesAt: 4 },
        { from: 'shining_cache', to: 'bell_bridge', cost: 2, closesAt: 6 },
        { from: 'bell_bridge', to: 'chancel_arch', cost: 1, closesAt: 7 },
        { from: 'chancel_arch', to: 'landing', cost: 2, closesAt: 8 },
        { from: 'chancel_arch', to: 'shining_cache', cost: 3, closesAt: 8 },
      ],
    },
    clueFlags: [
      {
        flag: 'ashes_s23_gate_schedule_known',
        hint: 'Crusade Tally: Take Ash Stair out first (closes at 3 → 4), claim the Shining Cache, then loop home via Bell Bridge → Chancel Arch → Vault Landing!',
      },
    ],
    dials: [],
    bypassSkill: 'survival',
    bypassDc: 41,
    failureHint: 'Check each gate’s closing beat: Ash Stair shuts at 3 and the inner cache latch shuts at 4, so take the northern leg outbound and return across Bell Bridge and Chancel Arch!',
    setsFlagOnSolve: 'ashes_s23_crusade_cache_claimed',
    lootReward: {
      name: 'Shining Crusade Vanguard Reliquary & Sovereign Reserve (2,000 gp)',
      gpValue: 2000,
      description: 'Ancient blessed sovereigns and consecrated incense recovered untouched from the Shining Crusade’s sealed cache.',
    },
    solveNarration:
      'You dash cleanly through the closing obsidian archways, lift the Shining Crusade reliquary untouched from its pedestal, and roll back onto the Vault Landing right as the last gate thunders shut!',
    failNarration:
      'An obsidian blast-gate seals off the side cache for the cycle. The main vaulted entrance into the Ash Vault still stands wide ahead.',
  },
  nextLabel: 'Step Into the Sub-Sanctum Threshold',
  nextNodeId: 'ashes-s23-threshold-combat',
};

export const S23_EVE_DOWNTIME: DowntimeScene = {
  id: 'ashes-s23-eve-downtime',
  type: 'downtime',
  title: 'One Last Watch Before the Second Fire',
  location: 'Gallowspire Sub-Sanctum · Inner Crucible Landing',
  backdropUrl: ASHES_BACKDROP_URIS.gallowspireCrucible,
  narration:
    'The twin draconic guardians lie silent behind you. Only one descent remains—down the final obsidian spiral to face the Pale Regent and snuff the chained emerald crystal forever. Through the clear silver resonance of all five reclaimed Consecration Sites, warm familiar voices reach your Level 20 Crusader Relics for one quiet farewell before the final battle.',
  nextNodeId: 'ashes-s23-debrief',
  nextLabel: 'Ready Your Capstone Flare & Enter Session 24',
  vignettes: [
    {
      id: 'vig-s23-halden',
      title: 'Halden’s Voice Through the Five-Site Resonance',
      npcId: 'ashes-npc-ser-halden-kerr',
      npcName: 'Ser Halden Kerr',
      npcRole: 'Watch-Commander of Lantern Watch',
      location: 'Resonance Sending · Adorak Grand Camp',
      setup:
        'Amber sparks dance quietly across your Crusader Relic as Ser Halden’s gravelly voice carries clear through miles of stone.',
      prompt:
        '"The ramparts are ours, the skies over Adorak are clear, and every bell from Sallowfield to Vigil is ringing for you right now. Whatever waits in that bottom vault—know that you already gave this broken border its soul back. What word do you want me to write at the top of Lantern Watch’s chronicle?"',
      responses: [
        {
          id: 'dt-s23-halden-lantern',
          label: '"Write that Lantern Watch held the dark—and the dawn belongs to the living."',
          tone: 'Timeless',
          reply:
            'Silence holds for one warm heartbeat before Halden speaks softly: "Consider it carved in stone. Come home for breakfast, Wardens."',
          choice: {
            id: 'ashes_s23_final_motto',
            value: 'dawn_for_living',
            scope: 'character',
            summary: '{pc} gave Lantern Watch its lasting motto: the dawn belongs to the living.',
            traits: ['steadfast', 'timeless'],
            note: '{pc} spoke Lantern Watch’s enduring motto before the final crucible.',
          },
        },
        {
          id: 'dt-s23-halden-friends',
          label: '"Keep the kettle on, Commander—we are coming back up those stairs to sign the page ourselves."',
          tone: 'Warm',
          reply:
            'Halden actually laughs out loud across the resonance link. "Tomas is already pouring the stout. Go snuff that green flame!"',
          choice: {
            id: 'ashes_s23_final_motto',
            value: 'coming_home',
            scope: 'character',
            summary: '{pc} promised Ser Halden they will walk back up Gallowspire’s stairs to sign the chronicle in person.',
            traits: ['warm', 'confident'],
            note: '{pc} vowed to return alive to Lantern Watch.',
          },
        },
      ],
    },
    {
      id: 'vig-s23-mirela',
      title: 'Warden Mirela’s Final Blessing',
      npcId: 'ashes-npc-warden-mirela',
      npcName: 'Warden-Confessor Mirela Vance',
      npcRole: 'Pharasmin Reliquary Archivist',
      location: 'Resonance Sending · Consecration Circle',
      setup:
        'A soft silver chime echoes in your palms as Warden-Confessor Mirela links all five reclaimed Consecration Sites into your Capstone Relic Flares.',
      prompt:
        '"Every keepsake you touched back in Session 0 has grown into a beacon bright enough to answer Gallowspire itself. The Pale Regent speaks as though death is the only truth left in the world. What will you answer him with?"',
      responses: [
        {
          id: 'dt-s23-mirela-memory',
          label: '"That every soul he tried to steal is remembered—and memory outlasts tyranny."',
          tone: 'Solemn',
          reply:
            'Mirela’s voice rings clear as a Pharasmin temple bell: "Then let five thousand remembered names strike with you in that ring!"',
          choice: {
            id: 'ashes_s23_regent_answer',
            value: 'memory_endures',
            scope: 'character',
            summary: '{pc} answered the Pale Regent’s nihilism with the enduring memory of every fallen hero.',
            traits: ['solemn', 'devoted'],
            note: '{pc} carries the remembered names of Lastwall into the final fight.',
          },
        },
        {
          id: 'dt-s23-mirela-life',
          label: '"That a single living spark is worth more than every dead empire Tar-Baphon ever raised."',
          tone: 'Radiant',
          reply:
            'Your Crusader Relic flares warm white-gold in answer. "May that spark burn clean through the Second Fire, my friends."',
          choice: {
            id: 'ashes_s23_regent_answer',
            value: 'living_spark',
            scope: 'character',
            summary: '{pc} vowed that a single living spark outweighs every undead empire.',
            traits: ['radiant', 'hopeful'],
            note: '{pc} champions living hope against the Whispering Tyrant’s shadow.',
          },
        },
      ],
    },
  ],
};

// --- Session 24: Crucible Threshold Exploration & Campaign Epilogue Dawn Downtime ---
export const S24_CRUCIBLE_THRESHOLD: ExplorationScene = {
  id: 'ashes-s24-crucible-threshold',
  type: 'exploration',
  title: 'Outer Ring of the Second Fire',
  location: 'Gallowspire Sub-Sanctum · Final Descent Threshold',
  backdropUrl: ASHES_BACKDROP_URIS.gallowspireCrucible,
  restAvailability: 'full',
  recommendLongRest: true,
  restReason: 'Final Level 20 Daily Preparations on the consecrated landing before stepping onto the Lower Spiral.',
  narration:
    'Blinding emerald radiance rises up the great obsidian stairwell from the Resonance Crucible below. Five faint silver ley-threads—carrying the strength of Sallowfield, Carrion Hill, Ozem’s Bridge, Encarthan’s Sea-Beacon, and Adorak—hum around your squad. Attune the threshold before beginning the final four-stage descent!',
  allowExplorationActivityPick: true,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s24-attune-five-sites',
      label: 'Link all five Consecration Site resonances into your Capstone Relics',
      description: 'Channel the full frontier lattice to counter the Pale Regent’s necrotic aura (Religion or Occultism DC 40).',
      skill: 'religion',
      dc: 40,
      setFlagOnSuccess: 'ashes_s24_five_sites_linked',
      outcomes: {
        criticalSuccess: 'Five concentric halos of amber and silver light lock cleanly around your squad—drowning out the green tremor rising from the pit!',
        success: 'The five Consecration threads hum in steady unison across your Relics.',
        failure: 'The green glare presses back fiercely, though your personal Relics stay bright.',
      },
    },
    {
      id: 'hs-s24-read-seal-crack',
      label: 'Study Tar-Baphon’s ancient cracked binding runes along the spiral wall',
      description: 'Verify that snuffing the Second Fire will reinforce Gallowspire’s deep seals without waking the Tyrant’s remnants (Arcana DC 40).',
      skill: 'arcana',
      dc: 40,
      setFlagOnSuccess: 'ashes_s24_seals_verified',
      outcomes: {
        criticalSuccess: 'You pinpoint the exact harmonic release point on the chained emerald crystal—striking it cleanly will drop the entire Resonance Crucible into harmless silver dust!',
        success: 'You verify the containment geometry: breaking the Regent’s crystal safely dumps all harvested vitality back into the frontier.',
        failure: 'Mythic runes shimmer too fiercely to decipher every line.',
      },
    },
    {
      id: 'hs-s24-steady-minds',
      label: 'Brace your squad’s hearts against the Grim Reaper’s funeral dread',
      description: 'Share one final breath of medicine, focus, and unbreakable camaraderie (Medicine or Diplomacy DC 39).',
      skill: 'diplomacy',
      dc: 39,
      setFlagOnSuccess: 'ashes_s24_hearts_steeled',
      outcomes: {
        criticalSuccess: 'Not a single hand trembles on steel or staff—your squad steps down into the spiral with serene, legendary poise.',
        success: 'Calm focus settles over every member of the watch.',
        failure: 'Cold air bites at your lungs, yet nobody steps back.',
      },
    },
  ],
  optionalPuzzle: S24_FIVEFOLD_MASTER_PUZZLE,
  nextLabel: 'Descend Into the Lower Spiral',
  nextNodeId: 'ashes-s24-spiral-combat',
};

export const S24_EPILOGUE_DAWN: DowntimeScene = {
  id: 'ashes-s24-epilogue-dawn',
  type: 'downtime',
  title: 'Dawn Over Lantern Watch · Campaign Epilogue',
  location: 'Lantern Watch & the Reclaimed Frontier · One Month Later',
  backdropUrl: ASHES_BACKDROP_URIS.lanternWatch,
  narration:
    'A clear autumn morning breaks gold over Lantern Watch’s rebuilt curtain wall. For the first time in a generation, no grey mist rolls down from the western ridge—only clean pine wind and the distant bronze chimes of Sallowfield and Vigil answering each other across the border. Before closing the Level 1–20 Chronicle forever, share one final morning with the friends who walked every mile beside you.',
  nextNodeId: 'ashes-s24-debrief',
  nextLabel: 'Record the Completed Campaign Chronicle',
  vignettes: [
    {
      id: 'vig-s24-halden',
      title: 'The Open Gatehouse',
      npcId: 'ashes-npc-ser-halden-kerr',
      npcName: 'Ser Halden Kerr',
      npcRole: 'Marshal of the Reclaimed Border',
      location: 'Lantern Watch · Sunlit Courtyard',
      setup:
        'Halden stands beside the wide-open southern portcullis without his helm, watching farmer carts and Lastwall masons pass freely down the cobblestone road.',
      prompt:
        '"Twenty levels ago you walked through this arch carrying borrowed keepsakes and a handful of hope. Now the Second Fire is dust and the frontier is waking up. When history asks where the heroes of Lantern Watch went next, what shall I tell them?"',
      responses: [
        {
          id: 'dt-s24-epilogue-rebuild',
          label: '"Tell them we stayed to rebuild Vigil and turn the Gravelands back into living ground."',
          tone: 'Builder',
          reply:
            'Halden clasps your forearm with misty eyes. "Then there is no stone in Lastwall that will not stand proud beside your names."',
          choice: {
            id: 'ashes_s24_epilogue_path',
            value: 'rebuild_lastwall',
            scope: 'character',
            summary: '{pc} chose to remain along the reclaimed frontier to help rebuild Vigil and heal the Gravelands.',
            traits: ['steadfast', 'builder'],
            note: '{pc} became a founding warden of the reclaimed Lastwall frontier.',
          },
        },
        {
          id: 'dt-s24-epilogue-horizon',
          label: '"Tell them the road is still long—wherever dark clouds gather next, our lanterns are already lit."',
          tone: 'Wanderer',
          reply:
            'Halden laughs warmly and gestures toward the sunlit eastern hills. "Good hunting, old friend. Lantern Watch will always keep a hearth warm for you."',
          choice: {
            id: 'ashes_s24_epilogue_path',
            value: 'carry_the_lantern',
            scope: 'character',
            summary: '{pc} carried their awakened Crusader Relic onward across Golarion wherever darkness still threatens the innocent.',
            traits: ['heroic', 'wanderer'],
            note: '{pc} rode on across Golarion as a living beacon of Lantern Watch.',
          },
        },
      ],
    },
    {
      id: 'vig-s24-mirela-tomas',
      title: 'The Quiet Reliquary & Ringing Anvil',
      npcId: 'ashes-npc-warden-mirela',
      npcName: 'Warden-Confessor Mirela Vance & Tomas Vane',
      npcRole: 'Keepers of Lantern Watch',
      location: 'Chapel Reliquary & Silver Forge',
      setup:
        'Mirela inks the final page of the Watch Chronicle while Tomas sets a gleaming silvered lantern beside your dormant-no-more Crusader Relic.',
      prompt:
        '"Five Consecration Sites shining from Sallowfield to Adorak, Master Brek’s lenses burning clear, and not a single stolen soul left behind in Gallowspire. Before I seal this ledger in Pharasma’s archive—do you leave your Reforged Crusader Relic here as a monument, or keep it at your side?"',
      responses: [
        {
          id: 'dt-s24-relic-keep',
          label: '"Keep it at my side—it answered my oath on night one, and our story isn’t over yet."',
          tone: 'Bound',
          reply:
            'Mirela smiles softly as the relic pulses warm gold. "As it should be. May its light never dim."',
          choice: {
            id: 'ashes_s24_relic_legacy',
            value: 'carried_onward',
            scope: 'character',
            summary: '{pc} kept their Grand Reforged Crusader Relic at their side as a living companion.',
            traits: ['devoted'],
            note: '{pc} carried their Grand Crusader Relic into legend.',
          },
        },
        {
          id: 'dt-s24-relic-beacon',
          label: '"Mount it in Lantern Watch’s high lantern-tower so the next generation of volunteers sees what hope can forge."',
          tone: 'Generous',
          reply:
            'Tomas wipes soot from his eyes and grins fiercely. "I’ll forge a silver cradle worthy of kings for it—every watchman on the ridge will swear their oath beneath your light!"',
          choice: {
            id: 'ashes_s24_relic_legacy',
            value: 'beacon_monument',
            scope: 'character',
            summary: '{pc} mounted their Grand Crusader Relic atop Lantern Watch as an eternal beacon for future defenders.',
            traits: ['generous', 'inspiring'],
            note: '{pc} gifted their Grand Crusader Relic to illuminate Lantern Watch forever.',
          },
        },
      ],
    },
    {
      id: 'vig-s24-green-adorak',
      title: 'First Green Shoots on the Ash-Plains (Secret Fivefold Ending)',
      npcId: 'ashes-npc-lady-ilona-dracov',
      npcName: 'Lady Ilona Dracov & Warden-Confessor Mirela',
      npcRole: 'Witnesses of the Fivefold Inversion',
      location: 'Adorak Seal-Stone Ring · Breaking Dawn',
      requiresFlag: 'ashes_s24_gravelands_inversion_ending',
      setup:
        'Because your squad mastered all five tones of the **Fivefold Seal-Chord** (Silver, Iron, Ash, Dawn, Star) and inverted the Second Radiant Fire instead of merely shattering it, a gentle wave of golden vitality rolled miles outward from Gallowspire’s roots. Beside Adorak’s monoliths, delicate green clover and wild blue crocuses are pushing straight through ten years of grey ash!',
      prompt:
        'Lady Dracov kneels silently to touch a dew-wet blade of grass—tears slipping down her composed magistrate’s cheeks as Mirela whispers: "Tar-Baphon meant for the Gravelands to stay dead for a thousand years. You turned his own engine into a spring. What name shall the chronicles give this newly waking land?"',
      responses: [
        {
          id: 'dt-s24-green-new-vigil',
          label: '"Call it the Dawn-Reach—proof that no shadow outlives living hands."',
          tone: 'Radiant',
          reply:
            'Mirela inscribes the name in fresh gold ink across the Watch Chronicle as a warm wind scatters wildflower seeds toward Vigil’s distant towers.',
          choice: {
            id: 'ashes_s24_gravelands_name',
            value: 'dawn_reach',
            scope: 'party',
            summary: 'Having inverted the Second Radiant Fire with the Fivefold Seal-Chord, the squad named the healing Gravelands the Dawn-Reach.',
            traits: ['radiant', 'legendary'],
            note: 'Achieved the Secret Fivefold Inversion Ending, healing the dead soil of Adorak.',
          },
        },
        {
          id: 'dt-s24-green-lastwall-reborn',
          label: '"Call it Lastwall—simply, honestly, and home again."',
          tone: 'Solemn',
          reply:
            'Lady Dracov rises and salutes you with the crisp dignity of a sovereign state: "Then Ustalav bids Lastwall welcome home."',
          choice: {
            id: 'ashes_s24_gravelands_name',
            value: 'lastwall_reborn',
            scope: 'party',
            summary: 'Having inverted the Second Radiant Fire with the Fivefold Seal-Chord, the squad restored the living name of Lastwall to the healing borderlands.',
            traits: ['solemn', 'legendary'],
            note: 'Achieved the Secret Fivefold Inversion Ending, beginning the living rebirth of Lastwall.',
          },
        },
      ],
    },
  ],
};

export const ASHES_ACTS6TO7_NONCOMBAT_NODES: Record<string, SessionNode> = {
  [S20_COALITION_COUNCIL.id]: S20_COALITION_COUNCIL,
  [S21_TROPHY_INFILTRATION.id]: S21_TROPHY_INFILTRATION,
  [S22_ASSAULT_BRIEFING.id]: S22_ASSAULT_BRIEFING,
  [S22_ECLIPSE_CHASE.id]: S22_ECLIPSE_CHASE,
  [S23_VAULT_APPROACH.id]: S23_VAULT_APPROACH,
  [S23_EVE_DOWNTIME.id]: S23_EVE_DOWNTIME,
  [S24_CRUCIBLE_THRESHOLD.id]: S24_CRUCIBLE_THRESHOLD,
  [S24_EPILOGUE_DAWN.id]: S24_EPILOGUE_DAWN,
};
