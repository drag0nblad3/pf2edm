import type {
  ChaseScene,
  ConversationScene,
  DowntimeScene,
  ExplorationScene,
  InfluenceScene,
  SessionNode,
} from '../../../types/pf2e';
import { ASHES_MAPS } from './mapsAndEncounters';

/**
 * Rich non-combat scenes for Act III (Sessions 9-12, Levels 8-10):
 * Ash-Mark muster conversation, Nirmathi river Influence & rapids Chase,
 * Ozem Archive triangulation puzzle, Broken Bridge recon, and Act III downtime.
 */

// --- Session 9: Pre-Crossing Muster Conversation ---
export const S9_CAIRN_MUSTER: ConversationScene = {
  id: 'ashes-s9-cairn-muster',
  type: 'conversation',
  title: 'Crossing Beyond the Pale Cairns',
  location: 'Ustalav–Gravelands Border · Scorched Milestone Line',
  backdropUrl: ASHES_MAPS.milestoneCrossroads.url,
  npcId: 'ashes-npc-ser-halden-kerr',
  restAvailability: 'full',
  introNarration:
    'Behind you, green Ustalavic pines bend in the autumn breeze; fifty paces ahead, the grass stops dead against a ribbon of pale grey ash. Twelve consecrated supply wagons wait behind Ser Halden Kerr’s lowered standard.',
  startTurnId: 'turn-s9-doctrine',
  returnNodeId: 'ashes-s9-abbey-approach',
  nextNodeId: 'ashes-s9-abbey-approach',
  turns: {
    'turn-s9-doctrine': {
      id: 'turn-s9-doctrine',
      speakerName: 'Ser Halden Kerr',
      speakerRole: 'Watch-Commander of the Forward Column',
      text: '"Once our boots cross those cairns, there are no Palatine inns and no friendly bell-towers—only what we carry and what we consecrate. Mirela wants to move steady and shield every refugee wagon; my outriders say we should strike hard ahead to clear the ruined way-abbey before dusk. Your squad leads the point—how do we cross?"',
      options: [
        {
          id: 'opt-s9-ask-mirela',
          label: '"Mirela, how far do Sallowfield and Carrion Hill’s Consecration Sites reach?"',
          stayOnTurn: true,
          outcomes: {
            success:
              'Mirela lifts a silvered compass whose needle glows faintly amber: "Both shrines steady our camp wards out to the border ridge—but once we claim a third site on the Vigil road, your Relics will reach true crusader resonance."',
          },
        },
        {
          id: 'opt-s9-shield-column',
          label: '"Hold tight formation around the consecrated salt wagons—nobody gets left behind in the ash."',
          tone: 'Protective',
          setsFlag: 'ashes_s9_doctrine_shield',
          concludesConversation: true,
          choice: {
            id: 'ashes_s9_march_doctrine',
            value: 'shield_column',
            scope: 'party',
            summary: 'The squad marched into the Gravelands in tight protective escort around the supply wagons.',
            traits: ['protective', 'steady'],
            dmHook: 'Supply crew morale holds strong through Act III.',
          },
          outcomes: {
            success: 'Halden nods grimly and lowers his visor: "Tight shields, slow wheels, unbroken line. Move out!"',
          },
        },
        {
          id: 'opt-s9-vanguard-spear',
          label: '"We ride fifty paces ahead to break every picket before the wagons even hear steel."',
          tone: 'Bold',
          setsFlag: 'ashes_s9_doctrine_spearhead',
          concludesConversation: true,
          choice: {
            id: 'ashes_s9_march_doctrine',
            value: 'spearhead',
            scope: 'party',
            summary: 'The squad spearheaded ahead of the supply column to shatter Gravelands pickets early.',
            traits: ['bold', 'vanguard'],
          },
          outcomes: {
            success: 'Halden salutes with his sword-hilt: "Clear the ash-road, Wardens—we roll on your lantern flare!"',
          },
        },
      ],
    },
  },
};

// --- Session 10: Nirmathi River Influence + Plague-Misted Rapids Chase ---
export const S10_NIRMATHI_INFLUENCE: InfluenceScene = {
  id: 'ashes-s10-nirmathi-influence',
  type: 'influence',
  title: 'Wary Arrows Along the Fangwood Bank',
  location: 'Fangwood River Ford · Western Reed Camp',
  backdropUrl: ASHES_MAPS.shudderwoodClearing.url,
  restAvailability: 'full',
  narration:
    'Green-cloaked Nirmathi scouts emerge from the dripping river willows with nocked ash-arrows. They have bled for years holding the Fangwood shoreline against Gravelands plague-skiffs and distrust armored outsiders from Ustalav. Win over **Ranger-Captain Brynn Thornhollow** and **Ferryman Orlov** before launching the timber barge into the fog.',
  totalRounds: 3,
  xpReward: 80,
  durationMinutes: 45,
  npcs: [
    {
      id: 'ashes-npc-brynn-thornhollow',
      name: 'Ranger-Captain Brynn Thornhollow',
      role: 'Nirmathi Fangwood Border Warden',
      appearance: 'Weather-tanned elf ranger in leaf-stitched leather carrying a longbow strung with silvered sinew.',
      perceptionDC: 25,
      willDC: 25,
      discoverySkills: [
        { skill: 'nature', dc: 24, reveals: 'Brynn lost two scouts last week to shapeshifting totenmaskes mimicking Lastwall couriers.' },
        { skill: 'survival', dc: 24, reveals: 'Her camp is nearly out of clean antiplague poultices to treat river-blight.' },
      ],
      influenceSkills: [
        { skill: 'survival', dc: 25, note: 'Share exact Gravelands patrol routes and offer joint flank watches.' },
        { skill: 'medicine', dc: 24, note: 'Share Pharasmin antiplague tinctures for her fevered river scouts.' },
        { skill: 'diplomacy', dc: 25, note: 'Show your awakened Crusader Relics openly to prove you are no totenmaske impostors.' },
      ],
      biases: ['Suspicious of Ustalavic nobles who promise help and vanish behind stone walls.'],
      weaknesses: ['Deeply respects practical woodcraft, shared risk, and honesty.'],
      resistances: ['Deception or hollow flattery raises her hackles (+2 DC).'],
      thresholds: [
        {
          points: 2,
          rewardTitle: 'Totenmaske Counter-Sign Shared',
          rewardDescription: 'Brynn warns you about disguised bone-mask impostors lurking down at the fog-shrouded reed dock.',
          setsFlag: 'ashes_s10_impostors_warned',
        },
        {
          points: 4,
          rewardTitle: 'Fangwood Ranger Volley Support',
          rewardDescription: 'Brynn commits her archers to cover the barge launch and hands over Nirmathi antiplague sachets.',
          setsFlag: 'ashes_s10_rangers_committed',
        },
      ],
    },
    {
      id: 'ashes-npc-ferryman-orlov',
      name: 'Ferryman Orlov',
      role: 'Fangwood Cable-Barge Master',
      appearance: 'Broad-chested human riverman wearing oilskin gauntlets and a tarnished bronze river-charm.',
      perceptionDC: 24,
      willDC: 24,
      discoverySkills: [
        { skill: 'society', dc: 23, reveals: 'Orlov knows every submerged snag and sandbar between the west landing and the plague-choked east bank.' },
        { skill: 'crafting', dc: 24, reveals: 'His iron ferry cable winch is frayed—one sharp strain mid-river could snap it.' },
      ],
      influenceSkills: [
        { skill: 'crafting', dc: 24, note: 'Reinforce his iron cable winch with spare forged links before casting off.' },
        { skill: 'athletics', dc: 24, note: 'Prove your squad can haul heavy sweeps if the cable parts in the rapids.' },
        { skill: 'intimidation', dc: 25, note: 'Steel his nerve against the Leukodaemon waiting on the far bank.' },
      ],
      biases: ['Terrified of losing his last intact river-barge to necrotic boarding skiffs.'],
      weaknesses: ['Responds quickly to hands-on mechanical help and calm crew leadership.'],
      resistances: ['Arcane jargon without practical river sense (+2 DC).'],
      thresholds: [
        {
          points: 2,
          rewardTitle: 'Reinforced Sweep-Oars Ready',
          rewardDescription: 'Orlov stows heavy ash-wood sweeps along the gunwale for running the mid-river rapids.',
          setsFlag: 'ashes_s10_barge_reinforced',
        },
        {
          points: 4,
          rewardTitle: 'Hidden Shoal Channel Charted',
          rewardDescription: 'Orlov marks the deep clean water channel past the bone-snags directly to the east landing.',
          setsFlag: 'ashes_s10_channel_charted',
        },
      ],
    },
  ],
  nextNodeId: 'ashes-s10-dockside-combat',
};

export const S10_FOG_CURRENT_CHASE: ChaseScene = {
  id: 'ashes-s10-fog-current-chase',
  type: 'chase',
  title: 'Running the Plague-Misted Rapids',
  location: 'Fangwood River · Mid-Channel Whitewater',
  backdropUrl: ASHES_MAPS.encarthanFlotilla.url,
  restAvailability: 'none',
  restReason: 'The severed ferry cable whips into the black water—steer the barge clear of the bone-snags before the east landing!',
  narration:
    'With the black-skiff boarders kicked adrift, the frayed iron ferry-cable snaps with a thunderous crack! Caught in a cold whitewater race choked with drifted plague-casks and jagged skeletal driftwood, your squad must haul sweeps and guide the heavy barge past a pursuing undead patrol skiff before crashing onto the east ford!',
  quarryName: 'Plague-Channel Patrol Skiff',
  maxRounds: 4,
  xpReward: 60,
  quarryLeadStart: 1,
  durationMinutes: 10,
  winFlag: 'ashes_s10_rapids_mastered',
  loseFlag: 'ashes_s10_barge_battered',
  winSummary:
    'You drive the barge cleanly through the hidden deep channel, beaching upright on firm shingle ahead of the pursuing skiff and catching the Leukodaemon’s blockade flat-footed!',
  loseSummary:
    'A bone-snag scrapes hard along the hull, slowing the barge as pale mist rolls off the east bank directly into the Leukodaemon’s waiting kill-zone!',
  nextNodeId: 'ashes-s10-ford-combat',
  obstacles: [
    {
      id: 'obs-s10-bone-snags',
      stageNumber: 1,
      title: 'Submerged Bone-Snags & Swirl-Eddies',
      description: 'Splintered river-pines tangled with bleached ribs jut straight out of the foaming rapids.',
      chasePointsRequired: 3,
      approaches: [
        {
          id: 'app-s10-1-nat',
          label: 'Read the dark water-V to steer the deep channel (Nature)',
          skill: 'nature',
          dc: 25,
          flavor: 'Call the helm hard left around the hidden shingle bar.',
        },
        {
          id: 'app-s10-1-ath',
          label: 'Dig the heavy ash sweeps deep to pivot the stern (Athletics)',
          skill: 'athletics',
          dc: 25,
          flavor: 'Heave the heavy barge clear of the snag-teeth by sheer muscle.',
        },
        {
          id: 'app-s10-1-surv',
          label: 'Follow Ferryman Orlov’s white-bark bank markers (Survival)',
          skill: 'survival',
          dc: 24,
          flavor: 'Keep your bow aligned with the blazed willow trunks through the mist.',
        },
      ],
    },
    {
      id: 'obs-s10-plague-casks',
      stageNumber: 2,
      title: 'Drifting Blight-Oil Casks',
      description: 'The enemy skiff rolls weeping green barrels into the current to foul your rudder and choke the deck.',
      chasePointsRequired: 3,
      approaches: [
        {
          id: 'app-s10-2-acro',
          label: 'Run the slick gunwale and pole the casks aside (Acrobatics)',
          skill: 'acrobatics',
          dc: 25,
          flavor: 'Keep iron balance on the pitching timber while shoving barrels clear.',
        },
        {
          id: 'app-s10-2-rel',
          label: 'Purify the drifting mist with a consecrated Relic pulse (Religion)',
          skill: 'religion',
          dc: 25,
          flavor: 'Burn away the necrotic fumes before they blind the helmsman.',
        },
        {
          id: 'app-s10-2-med',
          label: 'Distribute vinegar-soaked river cloths against the blight vapor (Medicine)',
          skill: 'medicine',
          dc: 24,
          flavor: 'Keep every rower breathing clean through the green haze.',
        },
      ],
    },
    {
      id: 'obs-s10-east-shingle',
      stageNumber: 3,
      title: 'Fog-Choked East Landing Bar',
      description: 'Shallow shingle teeth hiss beneath the hull as the Leukodaemon’s lanterns loom above the bank.',
      chasePointsRequired: 3,
      approaches: [
        {
          id: 'app-s10-3-craft',
          label: 'Lash a quick timber skid-rudder to ride the gravel bar (Crafting)',
          skill: 'crafting',
          dc: 26,
          flavor: 'Brace the steering oar so the barge glides high onto dry bank.',
        },
        {
          id: 'app-s10-3-ath',
          label: 'Hurl the grappling iron onto a dry willow root and haul home (Athletics)',
          skill: 'athletics',
          dc: 25,
          flavor: 'Anchor the bow cleanly right beside the landing stakes.',
        },
        {
          id: 'app-s10-3-stealth',
          label: 'Muffle the oar-locks and glide in silently through the reeds (Stealth)',
          skill: 'stealth',
          dc: 26,
          flavor: 'Slip ashore under the fog curtain before the enemy lookout rings the bell.',
        },
      ],
    },
  ],
};

// --- Session 11: Buried Ozem Tactical Map Triangulation Puzzle ---
export const S11_MAP_TRIANGULATION: ExplorationScene = {
  id: 'ashes-s11-map-triangulation',
  type: 'exploration',
  title: 'Table of the Five Fallen Watchtowers',
  location: 'Buried Ozem Vault · Tactical Survey Room',
  backdropUrl: ASHES_MAPS.sallowfieldCrypt.url,
  restAvailability: 'short_only',
  maxShortRests: 1,
  narration:
    'With the waking nightmare dispelled from the map-stacks, an immense slate survey table carved with eastern Lastwall stands clear before you. Three brass sighting-arms around the rim still hold Lastwall signal-bearings—triangulating where the Vampire Mastermind hid the duplicate Radiant Fire containment cipher-box.',
  allowExplorationActivityPick: true,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s11-west-tower-log',
      label: 'Read the West Watchtower (0,2) brass sighting-tube',
      description: 'Align the scorched western sighting-arm along its true compass bearing (Society or Survival DC 25).',
      skill: 'survival',
      dc: 25,
      setFlagOnSuccess: 'ashes_s11_bearing_west',
      outcomes: {
        criticalSuccess: 'The brass tube locks crisp East from West Watchtower (0,2) straight along row 2.',
        success: 'West Watchtower (0,2) clearly sights due East.',
        failure: 'Ash clogs the sighting-slit until you brush it clear.',
      },
    },
    {
      id: 'hs-s11-south-cairn-log',
      label: 'Decode the South Border Cairn (3,4) signal ledger',
      description: 'Verify the archived Lastwall flare-bearing from the southern cairn (Religion or Arcana DC 25).',
      skill: 'arcana',
      dc: 25,
      setFlagOnSuccess: 'ashes_s11_bearing_south',
      outcomes: {
        criticalSuccess: 'The South Cairn (3,4) ledger points straight North up column 3.',
        success: 'South Cairn (3,4) sights straight North.',
        failure: 'Charred ledger corners hide half the compass rose.',
      },
    },
    {
      id: 'hs-s11-east-spire-log',
      label: 'Inspect the East Vigil Spire (4,1) mirror-line',
      description: 'Trace the final diagonal line etched across the slate table (Occultism or Crafting DC 25).',
      skill: 'crafting',
      dc: 25,
      setFlagOnSuccess: 'ashes_s11_bearing_east',
      outcomes: {
        criticalSuccess: 'East Spire (4,1) points diagonally Southwest through (3,2) and (2,3)—intersecting both other lines dead-on!',
        success: 'East Spire (4,1) sights cleanly Southwest.',
        failure: 'Cracked slate blurs the angle near the eastern rim.',
      },
    },
    {
      id: 'hs-s11-malrik-oath-scroll',
      label: 'Pull the sealed Third Sun-Lance Evacuation Roll from the map-drawer',
      description:
        'Verify how many Vigil citizens actually survived the night Sir Malrik fell holding the Broken Bridge (Society or Religion DC 25).',
      skill: 'society',
      dc: 25,
      setFlagOnSuccess: 'ashes_malrik_clue_3_oath_scroll',
      noticesSeedId: 'ashes-seed-malrik-oath',
      outcomes: {
        criticalSuccess:
          'Signed by Vigil’s last quartermaster: **Four hundred living citizens cleared the eastern bridge-gate before dawn** solely because Sir Malrik’s Third Sun-Lance never yielded an inch! Combined with his banner or the false soul-rivet, this roll proves his sacrifice was never in vain!',
        success:
          'You recover the authenticated **Third Sun-Lance Survivor Roll**: four hundred citizens escaped Vigil alive because Malrik held the Broken Bridge.',
        failure: 'Ash-coated wax seals jam the narrow bronze map drawer.',
      },
    },
  ],
  optionalPuzzle: {
    id: 'puz-s11-ozem-triangulation',
    title: 'Triangulate the Hidden Blueprint Coffer',
    subtitle: 'Ozem Watchtower Slate-Table Triangulation',
    prompt:
      'Trace the three Lastwall watchtower bearings across the 5×5 tactical grid to pinpoint the single square where all three sighting-lines intersect and unlock the recessed Ozem command coffer.',
    mechanic: {
      kind: 'triangulation',
      size: 5,
      bearings: [
        { name: 'West Watchtower', x: 0, y: 2, dx: 1, dy: 0, flag: 'ashes_s11_bearing_west', direction: 'E' },
        { name: 'South Cairn', x: 3, y: 4, dx: 0, dy: -1, flag: 'ashes_s11_bearing_south', direction: 'N' },
        { name: 'East Spire', x: 4, y: 1, dx: -1, dy: 1, flag: 'ashes_s11_bearing_east', direction: 'SW' },
      ],
    },
    clueFlags: [
      { flag: 'ashes_s11_bearing_west', hint: 'West Watchtower (0,2) points straight East along row 2.' },
      { flag: 'ashes_s11_bearing_south', hint: 'South Cairn (3,4) points straight North up column 3.' },
      { flag: 'ashes_s11_bearing_east', hint: 'East Spire (4,1) points diagonally Southwest through (3,2).' },
    ],
    dials: [],
    bypassSkill: 'survival',
    bypassDc: 27,
    failureHint: 'Follow West Watchtower East along row 2 until it crosses South Cairn’s column 3!',
    setsFlagOnSolve: 'ashes_s11_coffer_triangulated',
    lootReward: {
      name: 'Ozem Command Cipher-Key & Reserve Paychest (160 gp)',
      gpValue: 160,
      description: 'Silver Lastwall command signets and 160 gp in stamped gold crowns hidden beneath the intersecting slate tile.',
    },
    solveNarration:
      'Pressing the slate tile at (3,2) trips a concealed bronze latch! A lead-lined Lastwall reserve paychest rises cleanly from the table center—and inscribed across its inner silver plate gleams the **Third Tone of the Fivefold Seal-Chord: ASH — the Oath Kept in Silence**!',
    failNarration:
      'The recessed slate coffer stays sealed, though the iron door into the cipher antechamber lies open ahead.',
  },
  nextLabel: 'Force the Cipher Antechamber',
  nextNodeId: 'ashes-s11-wardens-combat',
};

// --- Session 12: Broken Bridge Recon Exploration & Act III Finale Downtime ---
export const S12_BRIDGE_RECON: ExplorationScene = {
  id: 'ashes-s12-bridge-recon',
  type: 'exploration',
  title: 'Mist Over the Shattered Crusader Span',
  location: 'Broken Bridge to Vigil · Western Gorge Overlook',
  backdropUrl: ASHES_MAPS.brokenBridgeVigil.url,
  restAvailability: 'full',
  recommendLongRest: true,
  restReason: 'Final sheltered camp behind the gorge bluffs before assaulting Sir Malrik’s fortified bridge.',
  narration:
    'Below the basalt ridge stretches the colossal broken span that once carried Lastwall’s shining cavalry straight into Vigil. Violet sparks snap from the far center pier where Sir Malrik the Cinder-Sworn stands motionless beside his scorched banner. Survey the bridge approaches before launching the Act III assault.',
  allowExplorationActivityPick: true,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s12-malrik-heraldry',
      label: 'Study Sir Malrik’s scorched Ozem battle-standard',
      description: 'Recall the exact Lastwall regiment and oath Malrik swore before Vigil fell (Society or Religion DC 26).',
      skill: 'religion',
      dc: 26,
      setFlagOnSuccess: 'ashes_s12_malrik_oath_known',
      outcomes: {
        criticalSuccess:
          'You recognize the Third Sun-Lance of Ozem—whose dying oath was "Hold the span so the living pass." Invoking those exact words on the pier will cut straight through Malrik’s Graveknight pride!',
        success: 'You identify Malrik’s old Ozem standard and his unit’s famous bridge-holding oath.',
        failure: 'Violet soot obscures the silver crest from this distance.',
      },
    },
    {
      id: 'hs-s12-arch-cracks',
      label: 'Inspect the timber plank repairs across the central breach',
      description: 'Spot safe footing and cover points before charging across the gorge (Crafting or Survival DC 26).',
      skill: 'crafting',
      dc: 26,
      setFlagOnSuccess: 'ashes_s12_span_mapped',
      outcomes: {
        criticalSuccess: 'You mark every load-bearing masonry rib and iron tie-rod across the broken span—preventing any surprise collapse during battle.',
        success: 'You chart the sturdiest timber crossings along the southern parapet.',
        failure: 'Thick gorge fog hides the far timber braces.',
      },
    },
    {
      id: 'hs-s12-vanguard-cache',
      label: 'Recover a buried Ozem scout satchel beneath the western cairn',
      description: 'Retrieve untouched silver-etched arrows and coin left by fallen Lastwall scouts (Survival or Thievery DC 26).',
      skill: 'survival',
      dc: 26,
      setFlagOnSuccess: 'ashes_s12_scout_cache_found',
      goldFoundGp: 110,
      outcomes: {
        criticalSuccess: 'You unearth a waterproof oilskin pack holding 110 gp in clean Lastwall gold crowns and intact flint flares.',
        success: 'You recover 110 gp in salvaged Ozem field coin beneath the cairn.',
        failure: 'Shifted basalt rubble seals the lower niche.',
      },
    },
  ],
  derivedFlags: [
    {
      requiresAll: ['ashes_malrik_clue_1_banner', 'ashes_malrik_clue_2_rivet'],
      setsFlag: 'ashes_malrik_truth_pieced',
    },
    {
      requiresAll: ['ashes_malrik_clue_1_banner', 'ashes_malrik_clue_3_oath_scroll'],
      setsFlag: 'ashes_malrik_truth_pieced',
    },
    {
      requiresAll: ['ashes_malrik_clue_2_rivet', 'ashes_malrik_clue_3_oath_scroll'],
      setsFlag: 'ashes_malrik_truth_pieced',
    },
  ],
  nextLabel: 'Assault the Western Bridgehead',
  nextNodeId: 'ashes-s12-abutment-combat',
};

export const S12_ACT3_DOWNTIME: DowntimeScene = {
  id: 'ashes-s12-act3-downtime',
  type: 'downtime',
  title: 'Golden Light on the Bridge to Vigil · Act III Complete',
  location: 'Bridge-Chapel of Ozem · Consecration Site 3',
  backdropUrl: ASHES_MAPS.brokenBridgeVigil.url,
  narration:
    'For the first time in years, clean golden warmth spills out of the old Ozem Bridge-Chapel, pushing the Gravelands mist back a full mile across the gorge. Beyond the clearing fog stand the broken silhouettes of Vigil’s cathedral towers. Before stepping into the fallen capital in Act IV, share a quiet evening beside the third consecrated beacon.',
  nextNodeId: 'ashes-s12-debrief',
  nextLabel: 'Close Act III & March on Ruined Vigil (Level 11)',
  vignettes: [
    {
      id: 'vig-s12-halden',
      title: 'Laying an Old Comrade’s Helmet to Rest',
      npcId: 'ashes-npc-ser-halden-kerr',
      npcName: 'Ser Halden Kerr',
      npcRole: 'Watch-Commander of Lantern Watch',
      location: 'Ozem Bridge-Chapel Steps',
      setup:
        'Halden sets Sir Malrik’s cleansed, ash-quiet steel helm gently beside the bridge altar, his scarred hands steady.',
      prompt:
        '"I stood shoulder to shoulder with Malrik during the last drill before Vigil fell. Seeing him unmade cleanly—not left to rot as Tar-Baphon’s hound—means more to me than any medal. Tomorrow we step into the ruins of the city I thought I would never see again. Are you ready for what waits inside those walls?"',
      responses: [
        {
          id: 'dt-s12-halden-honor',
          label: '"We walk into Vigil for the living and the dead alike—and we will ring its bells again."',
          tone: 'Inspiring',
          reply:
            'Halden straightens his shoulders, looking ten years younger in the amber chapel light. "Then let the Whispering Way hear us coming."',
          choice: {
            id: 'ashes_s12_vigil_oath',
            value: 'ring_the_bells',
            scope: 'character',
            summary: '{pc} swore beside Ser Halden to make Vigil’s bells ring for the living once more.',
            traits: ['inspiring', 'steadfast'],
            note: '{pc} lifted Ser Halden’s spirits on the threshold of ruined Vigil.',
          },
        },
        {
          id: 'dt-s12-halden-grim',
          label: '"Vorath and the Pale Regent think Vigil is their quarry. We will turn it into their grave."',
          tone: 'Grim',
          reply:
            'Halden lets out a short, steel-edged laugh. "Good. Keep that edge sharp—we are stepping straight into a Lich’s backyard."',
          choice: {
            id: 'ashes_s12_vigil_oath',
            value: 'break_the_cabal',
            scope: 'character',
            summary: '{pc} vowed to turn ruined Vigil from the cabal’s staging ground into their grave.',
            traits: ['fierce', 'grim'],
            note: '{pc} marches into Vigil focused on breaking Magister Vorath.',
          },
        },
      ],
    },
    {
      id: 'vig-s12-brynn',
      title: 'Arrows Across the Gorge',
      npcId: 'ashes-npc-brynn-thornhollow',
      npcName: 'Ranger-Captain Brynn Thornhollow',
      npcRole: 'Nirmathi Fangwood Border Warden',
      location: 'Eastern Bridge Parapet',
      setup:
        'Brynn strings fresh bow-cord while her Nirmathi runners hoist green signal lanterns along the canyon rim.',
      prompt:
        '"Never thought I would camp in sight of Vigil’s spires beside Ustalavic wagons and Lastwall knights—yet here we stand, and the fog actually retreated. Tell me straight: once you crack Magister Vorath’s vault inside the ruins, does this march stop at Vigil, or are we really going all the way to Gallowspire?"',
      responses: [
        {
          id: 'dt-s12-brynn-gallowspire',
          label: '"All the way to Gallowspire. Leaving the Second Fire half-lit just buys another decade of ash."',
          tone: 'Resolute',
          reply:
            'Brynn flashes a fierce ranger’s grin and taps her quiver. "Thought you’d say that. Count the Fangwood bows in until that emerald flame dies for good."',
          choice: {
            id: 'ashes_s12_nirmathas_pact',
            value: 'to_gallowspire',
            scope: 'character',
            summary: '{pc} pledged to Brynn Thornhollow that the coalition will not stop until Gallowspire’s Second Fire is quenched.',
            traits: ['resolute'],
            note: '{pc} won the Nirmathi rangers’ commitment all the way to Gallowspire.',
          },
        },
      ],
    },
  ],
};

export const ASHES_ACT3_NONCOMBAT_NODES: Record<string, SessionNode> = {
  [S9_CAIRN_MUSTER.id]: S9_CAIRN_MUSTER,
  [S10_NIRMATHI_INFLUENCE.id]: S10_NIRMATHI_INFLUENCE,
  [S10_FOG_CURRENT_CHASE.id]: S10_FOG_CURRENT_CHASE,
  [S11_MAP_TRIANGULATION.id]: S11_MAP_TRIANGULATION,
  [S12_BRIDGE_RECON.id]: S12_BRIDGE_RECON,
  [S12_ACT3_DOWNTIME.id]: S12_ACT3_DOWNTIME,
};
