import type { SessionNode } from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { S6_FOGFEN_AMBUSH_ENCOUNTER, S6_SEA_DEVIL_CLAIM_ENCOUNTER, S6_APEX_PREDATOR_ENCOUNTER } from './sessionSixEncounters';

const fogfenMarshMap = FUTURE_SESSION_BATTLEMAPS.fogfenMarshMap;
const otariReefMap = FUTURE_SESSION_BATTLEMAPS.otariReefMap;

export const nodes: Record<string, SessionNode> = {
    // 1. BRIEFING: THE OTARI DISTRESS BUOY
    'node-s6-distress-buoy': {
      id: 'node-s6-distress-buoy',
      type: 'conversation',
      title: 'The Otari Distress Buoy',
      location: 'Otari Coast · Aboard the Wave-Chaser off Fogfen Point',
      backdropUrl: fogfenMarshMap,
      npcId: 'npc-calisro',
      introNarration:
        'Salt-spray lashes the deck of the Wave-Chaser as Venture-Captain Calisro Benarry drops anchor outside the treacherous Fogfen shoals. Through the gray coastal fog looms a tangle of sinking boardwalks leading toward the booming limestone sea caves of Otari Reef.',
      startTurnId: 'turn-s6-brief-open',
      returnNodeId: 'node-s6-fogfen-crossing',
      nextNodeId: 'node-s6-fogfen-crossing',
      restAvailability: 'full',
      restReason: 'Safe berth aboard the Wave-Chaser before launching overland into Fogfen.',
      turns: {
        'turn-s6-brief-open': {
          id: 'turn-s6-brief-open',
          speakerName: 'Venture-Captain Calisro Benarry',
          speakerRole: 'Horizon Hunters Faction Leader',
          text:
            '“No Consortium thugs on this shore, Pathfinders—just jagged reefs, hungry marshes, and a rising spring tide! Hydrographer Corin Vance’s survey sloop Tide-Needle broke her rudder inside Otari’s tide-locked sea cave two nights ago. He’s holding out on a high ledge with his injured lookout and the only accurate soundings of Aroden’s Arch. My cutter can’t cross the outer shoals, so you’ll go in overland through the Fogfen boardwalks and extract them before high slack!”',
          isTopicHub: true,
          hubPrompt: 'Ask Calisro about the Fogfen hazards, Corin Vance, or the tide window before disembarking:',
          options: [
            {
              id: 'opt-s6-brief-corin',
              label: '“What kind of man is Hydrographer Corin Vance?”',
              topicTag: 'Corin Vance',
              stayOnTurn: true,
              outcomes: {
                success:
                  '“Brilliant cartographer, stubborn as a barnacle! He’d sooner drown clutching his brass sextant and hydrographic folio than abandon his wreck without proof you can get his crew and charts out dry. Steady their nerves when you reach the cave.”',
              },
            },
            {
              id: 'opt-s6-brief-marsh',
              label: '“What hazards wait inside the Fogfen salt-marsh?”',
              topicTag: 'Fogfen Ecology',
              stayOnTurn: true,
              skill: 'nature',
              dc: 20,
              outcomes: {
                success:
                  'You recall local coastal warnings—flickering blue drift-lights over Fogfen are fear-feeding will-o’-wisps hunting alongside predatory kelp mounds, and Gozren fishermen nail cedar drift-totems onto firm pilings.',
                failure:
                  '“Sinking mudflats, false lights in the mist, and old fishing boardwalks half-eaten by shipworms. Keep your balance and trust real tide-marks over pretty lanterns!”',
              },
            },
            {
              id: 'opt-s6-brief-go',
              label: '“Lower the skiff—we’ll cross Fogfen before the tide seals the sea cave.”',
              concludesConversation: true,
              outcomes: {
                success:
                  'Calisro tosses you a waterproof flare-tube. “Pop red when you’re clear of the cave mouth and I’ll bring the longboat right into the lee. Fair winds!”',
              },
            },
          ],
        },
      },
    },

    // 2. FOGFEN SALT-MARSH CROSSING (Exploration with Exclusive Route Choice, Utility Spells & Bypass Unlock!)
    'node-s6-fogfen-crossing': {
      id: 'node-s6-fogfen-crossing',
      type: 'exploration',
      title: 'Sinking Boardwalks of the Fogfen Salt-Marsh',
      location: 'Otari Coast · Fogfen Salt-Marsh',
      backdropUrl: fogfenMarshMap,
      travelMinutes: 180,
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 3,
      restReason: 'The spring tide rises by evening — up to 30 minutes of 10-minute rests across Fogfen, no overnight camp.',
      narration:
        'Three hours of mist-choked trudging bring you to the heart of Fogfen, where half-sunken cedar boardwalks wind between steaming tidal channels. Eerie blue lights flicker among the cypress roots ahead. Commit to ONE route across the marsh—a clean crossing bypasses the lurking bog-predators altogether!—and read the coastal signs as you pass.',
      requiredAttemptGroups: ['s6-marsh-route'],
      minHotspotsRequired: 2,
      minHotspotsHint: 'Choose a route across Fogfen Marsh and inspect at least one marsh clue before advancing.',
      hotspots: [
        {
          id: 'hs-s6-marsh-acro',
          exclusiveGroup: 's6-marsh-route',
          label: 'Vault Across the High Pilings Above the Bog (Acrobatics)',
          description: 'Bound from piling-cap to broken beam without touching the clinging mudflats or disturbing the submerged kelp.',
          skill: 'acrobatics',
          dc: 22,
          setFlagOnSuccess: 's6_marsh_bypass',
          outcomes: {
            criticalSuccess:
              'You skip cleanly across the rotting pilings like marsh-herons, spotting a dry high-ground causeway that skirts the entire drift-light hollow!',
            success:
              'Sure-footed leaps carry the whole squad past the kelp-choked slough without waking what hunts beneath.',
            failure:
              'A waterlogged plank cracks beneath your boots—sending ripples straight toward a glowing blue orb drifting out of the reeds!',
          },
        },
        {
          id: 'hs-s6-marsh-acro-magic',
          exclusiveGroup: 's6-marsh-route',
          label: 'Cross Above the Bog with Water Walk, Safe Passage, Air Walk, or Fly',
          description: 'Skim dry-shod over the tidal slough or carve a warded path past the submerged kelp predators.',
          utilitySpell: { names: ['Water Walk', 'Safe Passage', 'Air Walk', 'Fly'], minRank: 2, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's6_marsh_bypass',
          outcomes: {
            success:
              'Your spell lifts the party cleanly across the flooded slough without disturbing the kelp-mounds or waking the drift-light hollow.',
          },
        },
        {
          id: 'hs-s6-marsh-stealth',
          exclusiveGroup: 's6-marsh-route',
          label: 'Pole a Flat-Bottomed Skiff Silently Through the Reed-Mist (Stealth)',
          description: 'Douse your lanterns and glide noiselessly through the fog-curtained side channel.',
          skill: 'stealth',
          dc: 22,
          alternateLore: { names: ['Swamp', 'Fishing', 'Sailing'], dc: 20 },
          setFlagOnSuccess: 's6_marsh_bypass',
          outcomes: {
            criticalSuccess:
              'Not even the marsh frogs stop singing as you slip unseen past a pulsing blue wisp and a heaving kelp-mound!',
            success:
              'Keeping low beneath the mist lets you bypass the drift-light ambush untouched.',
            failure:
              'Your pole snags in thick, sticky kelp tendrils that suddenly pull back!',
          },
        },
        {
          id: 'hs-s6-marsh-stealth-magic',
          exclusiveGroup: 's6-marsh-route',
          label: 'Slip Past the Marsh Predators with Vanishing Tracks, Invisibility, Silence, or Veil of Privacy',
          description: 'Mask your scent, ripples, and magical aura while guiding the skiff around the haunted slough.',
          utilitySpell: { names: ['Vanishing Tracks', 'Invisibility', 'Silence', 'Veil of Privacy'], minRank: 1, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's6_marsh_bypass',
          outcomes: {
            success:
              'Not even the marsh frogs pause as your magically veiled skiff glides past the pulsing blue wisp onto firm coastal limestone.',
          },
        },
        {
          id: 'hs-s6-marsh-guide-magic',
          exclusiveGroup: 's6-marsh-route',
          label: 'Chart a Dry Sandbar Route with Speak with Plants or Wanderer’s Guide',
          description: 'Ask the salt-cypress roots which sandbars hold firm or summon a spectral trail around the bog predators.',
          utilitySpell: { names: ['Speak with Plants', "Wanderer's Guide"], minRank: 3, minutes: 10 },
          setFlagOnSuccess: 's6_marsh_bypass',
          outcomes: {
            success:
              'Guided directly by the marsh’s own living memory and winding path-magic, you skirt the drift-light hollow dry-shod.',
          },
        },
        {
          id: 'hs-s6-marsh-gozreh',
          exclusiveGroup: 's6-marsh-route',
          label: 'Follow the Gozren Fisherman Drift-Totems (Religion)',
          description: 'Read the storm-carved driftwood charms lashed to cypress knees that mark safe tidal sandbars.',
          skill: 'religion',
          dc: 21,
          alternateLore: { names: ['Gozreh', 'Ocean', 'Swamp'], dc: 19 },
          setFlagOnSuccess: 's6_marsh_bypass',
          outcomes: {
            criticalSuccess:
              'Every totem warns cleanly around the cursed slough, leading you dry-shod straight to the limestone coast—and Gozreh’s salt-breeze steadies your hearts!',
            success:
              'The old fishermen’s sacred wind-marks guide you cleanly around the predatory bog hollow.',
            failure:
              'Tide-rot has spun one of the totems sideways, steering you straight into the flickering blue marsh-hollow!',
          },
        },
        {
          id: 'hs-s6-marsh-heron',
          exclusiveGroup: 's6-marsh-route',
          label: 'Coax the Marsh Heron Toward Its Dry Perch (Animal Empathy)',
          description: 'A wary but unthreatened heron stands at the edge of the channel. A ranger can make a simple request for it to return to its familiar dry perch, then follow the direction of its flight.',
          skill: 'diplomacy',
          dc: 21,
          animalEmpathy: {action:'simple-request',minutes:1},
          setFlagOnSuccess: 's6_marsh_bypass',
          outcomes: {
            criticalSuccess: 'The heron settles on a firm sandbar; following its familiar route reveals a safe way around the entire hollow.',
            success: 'The heron returns to a dry cypress perch, showing the direction of a firm bank that skirts the bog.',
            failure: 'The bird remains wary and flies out of sight. The mist closes around the boardwalk.',
            criticalFailure: 'The startled bird takes flight over the bog, revealing no safe route.',
          },
        },
        {
          id: 'hs-s6-marsh-wisp',
          label: 'Decode the Flickering Blue Drift-Lights (Occultism)',
          description: 'Study the erratic bobbing cadence and faint static chill hanging over the reed beds.',
          skill: 'occultism',
          dc: 21,
          setFlagOnSuccess: 's6_wisp_pattern_read',
          outcomes: {
            criticalSuccess:
              'Definitely a fear-feeding will-o’-wisp—virtually immune to magic save force missiles and light! You drill the squad on keeping cool heads (+2 Initiative if ambushed).',
            success:
              'You recognize the eerie lure as a will-o’-wisp hunting beside a submerged plant predator, bracing your nerves ahead of time.',
            failure:
              'The cold blue glow looks deceptively like a stranded sailor’s signal lamp.',
          },
        },
        {
          id: 'hs-s6-marsh-salve',
          label: 'Harvest Coastal Salt-Reed & Honor the Driftwood Shrine (Nature)',
          description: 'Gather stinging-reef poultice reeds growing near the Gozren boundary stone.',
          skill: 'nature',
          dc: 20,
          alternateLore: { names: ['Herbalism', 'Swamp'], dc: 18 },
          setFlagOnSuccess: 's6_gozren_blessing',
          outcomes: {
            success:
              'Fresh salt-reed poultices soothe brine-stings—and leaving a clean shell at the shrine earns Gozreh’s sea-wind, lulling one lurking mandragora back into the reeds if trouble strikes!',
            failure:
              'Brackish rot has ruined this patch of reeds.',
          },
        },
        {
          id: 'hs-s6-marsh-tracks',
          label: 'Track the Tide-Needle’s Dragged Skiff Marks Through the Reeds (Survival)',
          description: 'Follow bruised sedge and dry sandbar footprints left by Corin’s lookout on the way to the sea caves.',
          skill: 'survival',
          dc: 20,
          alternateLore: { names: ['Swamp', 'Sailing'], dc: 18 },
          setFlagOnSuccess: 's6_marsh_bypass',
          outcomes: {
            criticalSuccess:
              'You trace the dry sandbar trail straight past the drift-light hollow without sinking an inch!',
            success:
              'Your keen marsh-tracking finds firm footing that skirts the bog predators cleanly.',
            failure:
              'Rising salt-foam washes out the tracks near the boardwalk fork.',
          },
        },
      ],
      nextNodeId: 'node-s6-marsh-ambush',
      nextLabel: 'Push Through the Mist Toward the Sea-Cave Cliffs',
    },

    // 3A. FOGFEN AMBUSH (Default Combat · Moderate 80 XP)
    'node-s6-marsh-ambush': {
      id: 'node-s6-marsh-ambush',
      type: 'combat',
      title: 'Fogfen Drift-Lights & Salt-Marsh Mandragoras',
      location: 'Otari Coast · Fogfen Salt-Marsh Boardwalk',
      encounter: S6_FOGFEN_AMBUSH_ENCOUNTER,
      victoryFlag: 's6_marsh_crossed',
      victoryNarration:
        'The will-o’-wisp gutters out like a pinched candle and the twin salt-marsh mandragoras collapse limp into the sedge. Ahead, the booming echo of waves crashing into Otari Reef’s sea-cave arches shakes the damp limestone under your boots.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s6-reef-cave-entry',
    },

    // 3B. FOGFEN BYPASS (Alternate Route · Awards 80 XP!)
    'node-s6-marsh-slipped-past': {
      id: 'node-s6-marsh-slipped-past',
      type: 'exploration',
      title: 'Dry Shod Past the Drift-Lights',
      location: 'Otari Coast · High Sandbar Overlooking Fogfen',
      backdropUrl: fogfenMarshMap,
      narration:
        'Your sharp marshcraft carries the squad cleanly around the predatory bog hollow! From the high limestone rim, you look down on a flickering will-o’-wisp circling an empty tangle of kelp—and spot an old Pathfinder surveyor’s cache tucked inside a dry cypress hollow.',
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s6-marsh-cache',
          label: 'Recover the Abandoned Surveyor’s Oilskin Cache',
          description: 'Pull the waxed pack free from the dry cypress roots before descending to the sea-cave mouth.',
          setFlagOnSuccess: 's6_marsh_crossed',
          lootFound: { name: 'Lesser Elixir of Life', gpValue: 30, description: 'Restores 3d6+6 HP; recovered from the dry cache.' },
          additionalLootFound: [{ name: 'Lesser Elixir of Life', gpValue: 30, description: 'Second preserved restorative.' }, { name: 'Mire-Caked Silver Compass', gpValue: 0, description: 'Engraved Pathfinder survey compass.' }],
          goldFoundGp: 45,
          outcomes: {
            success:
              'You claim both Lesser Elixirs of Life, 45 gp, and the salvage compass without spending a single spell slot or hit point in the bog!',
          },
        },
      ],
      nextNodeId: 'node-s6-reef-cave-entry',
      nextLabel: 'Descend Into Otari Reef’s Tide-Locked Sea Cave',
    },

    // 4. SEA-CAVE EXPLORATION & ACOUSTIC NAVIGATION (Underused Skills + Utility Spells!)
    'node-s6-reef-cave-entry': {
      id: 'node-s6-reef-cave-entry',
      type: 'exploration',
      title: 'The Tide-Locked Sea Cave & Wrecked Survey Sloop',
      location: 'Otari Reef · Bioluminescent Cavern Vault',
      backdropUrl: otariReefMap,
      travelMinutes: 90,
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'High tide is flooding the outer arch — at most 20 minutes (2 short rests) inside the sea cave.',
      narration:
        'A jagged fissure drops into an echoing sea cavern glowing softly with blue-green coral. Wedged against a limestone spire lies the broken hull of the Pathfinder survey sloop "Tide-Needle," while high-tide foam already laps at the outer arch. Complete at least TWO cave operations before climbing to Corin Vance’s dry ledge!',
      requiredAttemptGroups: ['s6-wreck-salvage'],
      minHotspotsRequired: 2,
      minHotspotsHint: 'Reach the listing wreck and complete at least one acoustic or survey inspection before parleying with Corin Vance.',
      hotspots: [
        {
          id: 'hs-s6-cave-echo',
          exclusiveGroup: 's6-cave-echo',
          label: 'Map the Submerged Surge Channels by Acoustic Echo (Performance)',
          description: 'Strike a crisp pitch-rhythm against the cavern’s resonant basalt ribs to listen for hollow channels and approaching swimmers.',
          skill: 'performance',
          dc: 22,
          alternateLore: { names: ['Music', 'Ocean', 'Cartography'], dc: 20 },
          setFlagOnSuccess: 's6_cave_echo_mapped',
          outcomes: {
            criticalSuccess:
              'The returning echoes paint the entire cavern floor in your mind—exposing a hidden side-tunnel where finned sea-devils are staging a salvage raid (they start Off-Guard on Round 1)!',
            success:
              'Your rhythmic resonance catches the faint splash of amphibious raiders lurking just beyond the north arch.',
            failure:
              'Booming surf drowns out the finer echoes.',
          },
        },
        {
          id: 'hs-s6-cave-echo-magic',
          exclusiveGroup: 's6-cave-echo',
          label: 'Scout the Surge Cavern with Darkvision, Revealing Light, See the Unseen, or Clairaudience',
          description: 'Pierce the gloom beyond the north arch or project a listening sensor into the flooded side-tunnel to spot lurking raiders.',
          utilitySpell: { names: ['Darkvision', 'Revealing Light', 'See the Unseen', 'Clairaudience'], minRank: 2, minutes: 10 },
          setFlagOnSuccess: 's6_cave_echo_mapped',
          outcomes: {
            success:
              'Your spell exposes amphibious raiders staging just beyond the north arch—giving your squad the drop on their salvage raid!',
          },
        },
        {
          id: 'hs-s6-wreck-rig',
          exclusiveGroup: 's6-wreck-salvage',
          label: 'Swing Across the Surge Pool to Rig the Broken Boom (Acrobatics)',
          description: 'Tightrope a wet spar across the razor-coral channel to secure a rescue pulley-line from the wreck to the high ledge.',
          skill: 'acrobatics',
          dc: 22,
          setFlagOnSuccess: 's6_wreck_rigged',
          outcomes: {
            criticalSuccess:
              'You lash a taut block-and-tackle bridge across the surge AND rig a counterweight snare above the channel—ready to trip any huge reef predator!',
            success:
              'Your rigged line gives Corin’s crew a safe overhead crossing and tangles the north channel approach.',
            failure:
              'Spray lashes the spar; you get a basic guide-rope across, though it sits too loose for a trap.',
          },
        },
        {
          id: 'hs-s6-wreck-rig-magic',
          exclusiveGroup: 's6-wreck-salvage',
          label: 'Bridge the Surge Pool with Shape Wood, Water Walk, Safe Passage, or Fly',
          description: 'Reshape the broken oak spar into a solid footbridge or carry the rescue line straight across the razor-coral surge.',
          utilitySpell: { names: ['Shape Wood', 'Water Walk', 'Safe Passage', 'Fly'], minRank: 2, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's6_wreck_rigged',
          outcomes: {
            success:
              'Your magic spans the foaming channel cleanly—securing a sturdy crossing for Corin’s crew and tangling the north channel approach.',
          },
        },
        {
          id: 'hs-s6-wreck-dive',
          exclusiveGroup: 's6-wreck-salvage',
          label: 'Dive the Flooded Keel to Cut Free a Coral-Encrusted Clockwork Shard (Occultism)',
          description: 'Hold your breath beneath the splintered hull to inspect what actually tore open the Tide-Needle’s rudder.',
          skill: 'occultism',
          dc: 21,
          alternateLore: { names: ['Azlanti', 'Engineering', 'Sailing'], dc: 19 },
          setFlagOnSuccess: 's6_coral_gear_found',
          noticesSeedId: 'seed-s6-clockwork-coral',
          outcomes: {
            criticalSuccess:
              'Wedged deep in the rudder-post sits a bronze Azlanti clockwork gear overgrown with living coral—matching the sunken beacon guardians beneath Aroden’s Arch!',
            success:
              'You pry loose a humming bronze gear encrusted with coral, confirming active constructs guard Aroden’s Arch.',
            failure:
              'The surging undertow forces you back to the surface with only scrapes.',
          },
        },
        {
          id: 'hs-s6-wreck-dive-magic',
          exclusiveGroup: 's6-wreck-salvage',
          label: 'Salvage the Flooded Keel with Water Breathing, Feet to Fins, or Unfettered Movement',
          description: 'Work unhurried beneath the splintered hull against the surging undertow to cut free whatever tore open the rudder.',
          utilitySpell: { names: ['Water Breathing', 'Feet to Fins', 'Unfettered Movement'], minRank: 2, minutes: 10 },
          setFlagOnSuccess: 's6_coral_gear_found',
          noticesSeedId: 'seed-s6-clockwork-coral',
          outcomes: {
            success:
              'Defying the undertow with ease, you cut loose a humming bronze Azlanti clockwork gear overgrown with living coral—confirming active constructs guard Aroden’s Arch.',
          },
        },
        {
          id: 'hs-s6-wreck-haul',
          exclusiveGroup: 's6-wreck-salvage',
          label: 'Heave the Snapped Mainmast Into a Rescue Bridge (Athletics)',
          description: 'Brace against the slippery reef rock and lever the heavy oak spar into place across the surge pool.',
          skill: 'athletics',
          dc: 21,
          setFlagOnSuccess: 's6_wreck_rigged',
          outcomes: {
            criticalSuccess:
              'You wedge the spar solid across the channel AND rig its trailing rigging as a counterweight trip-snare!',
            success:
              'Raw muscle bridges the foaming channel cleanly so Corin’s crew can cross safely.',
            failure:
              'The wet timber slides short of the lip, leaving only a makeshift footing.',
          },
        },
        {
          id: 'hs-s6-cave-triage',
          label: 'Stabilize Corin’s Hypothermic Lookout on the Lower Step (Medicine)',
          description: 'Warm and splint the shivering young sailor clinging to a wet barrel below Corin’s ledge.',
          skill: 'medicine',
          dc: 20,
          setFlagOnSuccess: 's6_crew_rallied',
          outcomes: {
            success:
              'Your brisk field-triage stops the lookout’s shivering and wins immediate gratitude from the entire stranded survey crew!',
            failure:
              'You wrap the sailor in a dry cloak, though they remain too rattled to climb unassisted.',
          },
        },
        {
          id: 'hs-s6-wreck-patch',
          label: 'Seal the Cracked Hydrographic Chart-Tube & Patch Spare Oars (Crafting)',
          description: 'Melt tar-pitch onto the split waterproof cylinder seams before high tide reaches the lower shelves.',
          skill: 'crafting',
          dc: 20,
          alternateLore: { names: ['Sailing', 'Engineering'], dc: 18 },
          setFlagOnSuccess: 's6_longboat_patched',
          lootFound: {
            name: "Armor Potency (+1)",
            gpValue: 160,
            equipmentSourceId: 'equipment:Ro3g2JpJXrKXVyEr',
            description: "A transferable armor potency runestone Corin awards for preserving his expedition's chart-tube and equipment.",
          },
          outcomes: {
            success:
              'Your quick resin patch seals the backup soundings dry and earns Corin’s lasting respect. You recover Armor Potency (+1).',
            failure:
              'Damp sea-spray cools the pitch early, forcing you to wrap the charts in oilcloth instead.',
          },
        },
      ],
      optionalPuzzle: {
        id: 'puz-s6-echo-vault',
        title: "Racing the Rising Tide: The Echo-Vault",
        subtitle: 'Optional Non-Blocking Puzzle · Tide-Locked Sea Cave',
        prompt: "The coral coffer lies beyond the dry ledge. Plan a round trip from the ledge to the cache and back within eight tide units. Each passage has a travel cost and a latest safe arrival. It can be traversed in either direction only if you arrive by that limit. Retrieving the cache costs no additional time. Choose a route, undo freely, and test it once back at the ledge. A naturalist may predict the surge and work out a safe crossing from the local tidal behavior.",
        clueFlags: [
          { flag: 's6_wisp_pattern_read', hint: "The marsh reading warns against the exposed drift-light passage; it closes after tide unit 4." },
          { flag: 's6_coral_gear_found', hint: "The recovered keel gear reveals a short maintenance tunnel between the wreck and the cache." },
          { flag: 's6_cave_echo_mapped', hint: "Echo-mapping confirms the North Surge Arch remains open long enough for a return through the wreck." },
        ],
        dials: [], // Legacy field retained for save/import compatibility.
        mechanic: {"kind":"route","start":"ledge","cache":"cache","budget":8,"places":[{"id":"ledge","label":"Dry ledge"},{"id":"arch","label":"North Surge Arch"},{"id":"wreck","label":"Wrecked keel"},{"id":"lights","label":"Drift-light passage"},{"id":"cache","label":"Coral cache"}],"passages":[{"from":"ledge","to":"arch","cost":2,"closesAt":8},{"from":"arch","to":"wreck","cost":1,"closesAt":8},{"from":"wreck","to":"cache","cost":1,"closesAt":8},{"from":"ledge","to":"lights","cost":1,"closesAt":4},{"from":"lights","to":"cache","cost":3,"closesAt":4},{"from":"arch","to":"cache","cost":4,"closesAt":8}]},
        bypassSkill: 'nature',
        bypassDc: 27,
        failureHint: "The drift-light shortcut closes too early for the return journey. Look for an open route through the wreck.",
        setsFlagOnSolve: 's6_echo_vault_opened',
        lootReward: {
          name: 'Azlanti Coral Sounding-Lens & Pearl Cache (40 gp)',
          gpValue: 40,
          description: 'An iridescent lens carved by First Age navigators alongside a pouch of saltwater pearls.',
        },
        solveNarration: "You retrieve the sounding-lens and pearls and return to the dry ledge before the surge seals the passage.",
        failNarration: 'The secret remains closed. The mission can continue.',
      },
      nextNodeId: 'node-s6-cartographer-parley',
      nextLabel: 'Climb to the Dry Limestone Ledge & Meet Corin Vance',
    },

    // 5. CRISP 2-ROUND RESCUE INFLUENCE WITH HYDROGRAPHER CORIN VANCE
};
