import { nodes as continuation } from './sessionFiveNodes03Continuation';
import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { S5_COVE_PICKET_ENCOUNTER, S5_GILDED_BARNACLE_ENCOUNTER } from './sessionFiveEncounters';

const diobelCoveMap = FUTURE_SESSION_BATTLEMAPS.diobelCoveMap;
const salvageBrigDeckMap = FUTURE_SESSION_BATTLEMAPS.salvageBrigDeckMap;

export const nodes: Record<string, SessionNode> = {
    'node-s5-cove-approach': {
      id: 'node-s5-cove-approach',
      type: 'exploration',
      title: 'Anchorage Signal Cliff: Slipping Past the Picket',
      location: 'Diobel Coast · Smuggler Cove Jetty & Signal Ledge',
      backdropUrl: diobelCoveMap,
      travelMinutes: 20,
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Midnight ebb is turning fast — at most 20 minutes (2 short rests) to treat wounds and refocus before moving on the brig.',
      narration:
        'One final Aspis picket guards the cove anchorage from the limestone cliff above—a sniper with a shutter-lantern and a chum-fed giant moray eel patrolling the channel. Choose your infiltration ploy carefully: fool the cliff picket with a forged semaphore signal or stealth approach to bypass the picket altogether and board the Gilded Barnacle undetected!',
      requiredAttemptGroups: ['s5-cove-infil'],
      minHotspotsRequired: 2,
      minHotspotsHint: 'Execute one anchorage infiltration ploy and inspect at least one cove clue before moving on the brig.',
      hotspots: [
        {
          id: 'hs-s5-infil-lantern',
          exclusiveGroup: 's5-cove-infil',
          label: 'Flash a Forged Aspis All-Clear Semaphore (Deception)',
          description: 'Use Calisro’s hooded brass lamp to signal the cliff sniper that the prism lighter has cleared the bar.',
          skill: 'deception',
          dc: 20,
          alternateLore: { names: ['Sailing', 'Underworld', 'Warfare'], dc: 18 },
          setFlagOnSuccess: 's5_cove_bypass_ready',
          outcomes: {
            criticalSuccess:
              'The cliff sniper flashes back two green acknowledgements and lowers his arquebus—leaving the anchorage wide open to slip straight to the brig!',
            success:
              'Your shutter-rhythm convinces the cliff watchman to stand down and reel in the channel chum-line.',
            failure:
              'A mistimed shutter flash draws a sharp challenge whistle from the cliff ledge!',
          },
        },
        {
          id: 'hs-s5-infil-swim',
          exclusiveGroup: 's5-cove-infil',
          label: 'Muffle the Oars & Drift Beneath the Kelp Shadow (Stealth)',
          description: 'Wrap the oarlocks in wet wool and slip beneath the overhanging limestone shelf unseen.',
          skill: 'stealth',
          dc: 21,
          setFlagOnSuccess: 's5_cove_bypass_ready',
          outcomes: {
            criticalSuccess:
              'Not a ripple betrays your skiff; you glide right past the cliff sniper and the dozing moray eel straight to the brig’s stern chains!',
            success:
              'Keeping tight to the cliff shadow carries you cleanly past the picket without raising a cry.',
            failure:
              'An oar scrapes against a barnacle shelf, drawing the sniper’s lantern beam straight onto the jetty!',
          },
        },
        {
          id: 'hs-s5-infil-swim-magic',
          exclusiveGroup: 's5-cove-infil',
          label: 'Ghost Past the Cove Picket with Invisibility, Silence, Water Breathing, Water Walk, or Feet to Fins',
          description: 'Cloak the skiff from sight and sound or move straight through the tide channel past the sniper’s ledge.',
          utilitySpell: { names: ['Invisibility', 'Silence', 'Water Breathing', 'Water Walk', 'Feet to Fins'], minRank: 2, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's5_cove_bypass_ready',
          outcomes: {
            success:
              'Protected by your spell, the squad glides past the cliff sniper and the dozing moray eel straight to the brig’s stern chains.',
          },
        },
        {
          id: 'hs-s5-infil-cliff',
          exclusiveGroup: 's5-cove-infil',
          label: 'Swing Along the Smuggler Pulley-Line Above the Surf (Acrobatics)',
          description: 'Ride the cargo zip-line rigged from the sea-stack straight past the moray’s channel onto the outer anchor buoy.',
          skill: 'acrobatics',
          dc: 21,
          setFlagOnSuccess: 's5_cove_bypass_ready',
          outcomes: {
            criticalSuccess:
              'You zip silently across the cove in the darkness between lantern sweeps, bypassing the entire picket!',
            success:
              'Acrobatic timing lands your squad beside the outer anchor line without alerting the cliff watch.',
            failure:
              'The iron pulley shrieks mid-span—alerting both the sniper and the hungry eel below!',
          },
        },
        {
          id: 'hs-s5-infil-cliff-magic',
          exclusiveGroup: 's5-cove-infil',
          label: 'Bypass the Sea-Stack Span with Safe Passage, Levitate, Gecko Grip, or Fly',
          description: 'Walk an unseen warded lane, cling effortlessly along the sea-stack overhang, or fly cleanly onto the outer anchor buoy.',
          utilitySpell: { names: ['Safe Passage', 'Levitate', 'Gecko Grip', 'Fly'], minRank: 2, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's5_cove_bypass_ready',
          outcomes: {
            success:
              'Your magic carries the entire squad cleanly across the cliff gap between lantern sweeps, bypassing the picket untouched.',
          },
        },
        {
          id: 'hs-s5-cove-prism-study',
          label: 'Attune to the Prism’s Sonic Pulse Across the Water (Occultism)',
          description: 'Time the twelve-second harmonic discharge pulsing from the Gilded Barnacle’s waist so you know when to step clear.',
          skill: 'occultism',
          dc: 20,
          alternateLore: { names: ['Azlanti', 'Music'], dc: 18 },
          setFlagOnSuccess: 's5_prism_attuned',
          noticesSeedId: 'seed-s5-aroden-coordinates',
          outcomes: {
            criticalSuccess:
              'You map the exact resonance rhythm AND realize the prism is answering a stronger submerged beacon far offshore toward Aroden’s Arch!',
            success:
              'Timing the sonic pulse gives your squad +2 Initiative when you vault onto the brig’s deck.',
            failure:
              'The echoing surf masks the pulse interval.',
          },
        },
        {
          id: 'hs-s5-cove-besmara-cache',
          label: 'Inspect the Smugglers’ Besmara Tide-Shrine (Religion)',
          description: 'Check the hollow behind the skull-and-anchor driftwood idol where smugglers leave storm offerings.',
          skill: 'religion',
          dc: 19,
          alternateLore: { names: ['Besmara', 'Piracy'], dc: 17 },
          lootFound: { name: 'Scroll of Gust of Wind (Rank 1)', gpValue: 4, description: 'Tucked in a waxed oilskin tube behind Besmara’s cove offering stone.' },
          additionalLootFound: [{ name: 'Moderate Antidote', gpValue: 35, description: 'An intact storm offering.' }],
          outcomes: {
            success:
              'Respecting the sea-queen’s marker yields a dry oilskin cache containing a Scroll of Gust of Wind and a Moderate Antidote.',
            failure:
              'Only rusted copper coins and dried starfish sit inside the niche.',
          },
        },
      ],
      optionalPuzzle: {
        id: 'puz-s5-tide-bell',
        title: "Semaphore Cipher: Smuggler Tide-Bell Lockbox",
        subtitle: 'Optional Non-Blocking Puzzle · Sea-Stack Cove Alcove',
        prompt: "The courier box carries an encoded four-letter password. A scratched alphabet strip explains that every plaintext letter moved forward by the same number of positions (wrapping Z to A). Move each ciphertext letter backward by the key, then enter the resulting word.",
        clueFlags: [
          { flag: 's5_semaphore_code', hint: "The Barnacle & Bell signal-mate explains the shutter key: two green and one amber, counted as three flashes." },
          { flag: 's5_prism_attuned', hint: "The prism’s twelve-second pulse confirms the signal counts flashes, not elapsed seconds." },
          { flag: 's5_baron_writ', hint: "The pearl-house shrine keeper confirms the decrypted password names a place where sailors shelter." },
        ],
        dials: [], // Legacy field retained for save/import compatibility.
        mechanic: {"kind":"cipher","ciphertext":"SRUW","shift":3},
        bypassSkill: 'thievery',
        bypassDc: 25,
        failureHint: "The key is a small backward shift; the colored shutter flashes determine its size.",
        setsFlagOnSolve: 's5_tide_bell_vault_opened',
        lootReward: {
          name: 'Diobel Pearl-Merchant Cipher Lockbox (40 gp)',
          gpValue: 40,
          description: 'Black-pearl trade chits hidden for emergencies.',
        },
        additionalLootReward: [{ name: 'Scroll of Haste (Rank 3)', gpValue: 30, description: 'Waxed against the sea air and hidden beside the trade chits.' }],
        solveNarration: "The decoded semaphore password releases the watertight catch, revealing pearl trade chits and a waxed scroll of Haste.",
        failNarration: 'The secret remains closed. The mission can continue.',
      },
      nextNodeId: 'node-s5-cove-picket',
      nextLabel: 'Advance Through the Anchorage Channel Toward the Brig',
    },

    // 7A. PHASE II COMBAT (DEFAULT): SIGNAL CLIFF PICKET (Moderate · 80 XP)
    'node-s5-cove-picket': {
      id: 'node-s5-cove-picket',
      type: 'combat',
      title: 'Signal Cliff Picket & Anchorage Channel',
      location: 'Diobel Coast · Smuggler Signal Ledge',
      encounter: S5_COVE_PICKET_ENCOUNTER,
      victoryFlag: 's5_picket_cleared',
      victoryNarration:
        'The sniper’s shutter-lantern rolls dark and the giant moray vanishes into the deep trench. Calisro brings the boarding skiffs alongside the Gilded Barnacle’s towering black hull—grapples ready!',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s5-brig-boarding',
    },

    // 7B. PHASE II ALTERNATE BYPASS: SLIPPED PAST PICKET (Awards 80 XP via alternateRoutes!)
    'node-s5-cove-slipped-past': {
      id: 'node-s5-cove-slipped-past',
      type: 'exploration',
      title: 'Ghosting the Anchorage: Unseen Beneath the Stern Chains',
      location: 'Diobel Anchorage · Hull of the Gilded Barnacle',
      backdropUrl: salvageBrigDeckMap,
      narration:
        'Leaving the Aspis cliff sniper staring out at an empty cove, your skiff glides straight beneath the Gilded Barnacle’s bowsprit chains! You hook a smuggler’s gear-net hanging from the stern rail and prepare to vault onto the deck with complete tactical surprise.',
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s5-bypass-net',
          label: 'Lift the Hanging Officer’s Gear-Satchel & Set Grappling Hooks',
          description: 'Quietly secure grappling lines from your Adventurer’s Kit or the skiff’s boarding rig, then claim the spare signal-gear left on the boarding ladder.',
          setFlagOnSuccess: 's5_picket_cleared',
          lootFound: { name: 'Signal-Officer’s Brass Spyglass', gpValue: 0, description: 'Etched brass spyglass bearing the officer’s signal marks.' },
          additionalLootFound: [{ name: 'Moderate Ghost Charge (×2)', gpValue: 35, description: 'Recovered from the officer’s waterproof satchel.' }],
          goldFoundGp: 30,
          outcomes: {
            success:
              'Grappling hooks bite softly into the rail—your squad starts the boarding climax Blessed by Gozreh’s wind!',
          },
        },
      ],
      nextNodeId: 'node-s5-brig-boarding',
      nextLabel: 'Vault Aboard the Gilded Barnacle!',
    },

    // 8. PHASE III CLIMAX COMBAT: BOARDING THE GILDED BARNACLE (Severe · 120 XP)
    'node-s5-brig-boarding': {
      id: 'node-s5-brig-boarding',
      type: 'combat',
      title: 'Boarding the Gilded Barnacle: The Cracked Tuning Prism',
      location: 'Diobel Anchorage · Deck of the Salvage Brig',
      encounter: S5_GILDED_BARNACLE_ENCOUNTER,
      restAvailability: 'short_only',
      maxShortRests: 1,
      restReason: 'Calisro’s skiffs are already pulling alongside the brig — one 10-minute breath before grappling hooks fly!',
      victoryFlag: 's5_brig_captured',
      victoryNarration:
        'Captain Merek Varnish drops his twin cutlasses beside the shattered helm as Tide Arcanist Veyra yields beneath Calisro’s boarding party! Amidships, the cracked Azlanti tuning prism pulses a brilliant sea-blue chord—still humming toward a distant sunken point beneath the Inner Sea.',
      noticesSeedOnVictoryId: 'seed-s5-aroden-coordinates',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s5-prism-stabilize',
    },

    ...continuation,
};
