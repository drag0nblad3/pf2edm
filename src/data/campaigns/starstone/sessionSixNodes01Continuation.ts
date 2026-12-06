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
