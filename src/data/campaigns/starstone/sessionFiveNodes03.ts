import type { SessionNode } from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { S5_WHARF_SHAKEDOWN_ENCOUNTER, S5_CUSTOMS_LOCKUP_ENCOUNTER, S5_COVE_AMBUSH_ENCOUNTER, S5_COVE_PICKET_ENCOUNTER, S5_GILDED_BARNACLE_ENCOUNTER } from './sessionFiveEncounters';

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
          description: 'Black-pearl trade chits and a waxed scroll of Haste hidden for emergencies.',
        },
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
          description: 'Quietly secure your grappling lines and claim the spare signal-gear left on the boarding ladder.',
          setFlagOnSuccess: 's5_picket_cleared',
          lootFound: { name: 'Signal-Officer’s Brass Spyglass', gpValue: 0, description: 'Etched brass spyglass bearing the officer’s signal marks.' },
          additionalLootFound: [{ name: 'Moderate Ghost Charge & Alchemical Oil Set', gpValue: 35, description: 'Recovered from the officer’s waterproof satchel.' }],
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

    // 9. CLIMAX RESOLUTION CONVERSATION & MORAL CHOICE
    'node-s5-prism-stabilize': {
      id: 'node-s5-prism-stabilize',
      type: 'conversation',
      title: 'Quarterdeck Parley: Varnish’s Ledger & Prism Custody',
      location: 'Aboard the Captured Brig "Gilded Barnacle"',
      backdropUrl: salvageBrigDeckMap,
      npcId: 'npc-calisro',
      introNarration:
        'Venture-Captain Calisro Benarry drapes a damp oilcloth over the humming tuning prism cage while her deckhands haul Captain Merek Varnish onto the quarterdeck.',
      startTurnId: 'turn-s5-parley-start',
      returnNodeId: 'node-s5-harbor-reckoning',
      nextNodeId: 'node-s5-harbor-reckoning',
      turns: {
        'turn-s5-parley-start': {
          id: 'turn-s5-parley-start',
          speakerName: 'Captain Merek Varnish (Bound)',
          speakerRole: 'Captured Aspis Salvage Captain',
          text:
            '“Go ahead, Pathfinders—clap me in Diobel’s bilges! You think taking one cracked crystal stops the circuit? My patrons already have a relay humming out beneath Aroden’s Arch, and the Escadar towers are logging every chord. You’re two tides behind!”',
          options: [
            {
              id: 'opt-s5-varnish-intim',
              label: 'Press him hard on who paid for the cracked prism and where the relay sits (Intimidation)',
              skill: 'intimidation',
              dc: 21,
              setsFlag: 's5_aroden_arch_coords',
              noticesSeedId: 'seed-s5-aroden-coordinates',
              nextTurnId: 'turn-s5-custody',
              outcomes: {
                criticalSuccess:
                  'Varnish flinches and spits out the exact fathom-line beneath the ruined Arch of Aroden—plus the warning that the relay vault floods on every spring tide!',
                success:
                  'He growls that the prism was pulled off a reef south of Otari and meant to calibrate the sunken tower beneath Aroden’s Arch.',
                failure:
                  'Varnish bites down on a smirk and refuses to say another word, though Calisro already has his logbook in hand.',
              },
            },
            {
              id: 'opt-s5-varnish-occ',
              label: 'Inspect the prism’s fractures to trace its sympathetic resonance directly (Occultism)',
              skill: 'occultism',
              dc: 20,
              setsFlag: 's5_aroden_arch_coords',
              noticesSeedId: 'seed-s5-aroden-coordinates',
              nextTurnId: 'turn-s5-custody',
              outcomes: {
                criticalSuccess:
                  'Every hairline fracture aligns like an Azlanti compass—pointing dead-true to the sunken Arch of Aroden and echoing a secondary cipher pulse toward Escadar!',
                success:
                  'The prism’s harmonic pitch locks squarely onto the coordinates of Aroden’s Arch.',
                failure:
                  'The resonant glow dims beneath the wet oilcloth, leaving the logbook as your primary guide.',
              },
            },
            {
              id: 'opt-s5-varnish-dec',
              label: 'Bluff that Lady Marissa Varn already turned over his Escadar buyer’s name (Deception)',
              skill: 'deception',
              dc: 20,
              setsFlag: 's5_escadar_cipher_found',
              noticesSeedId: 'seed-s5-escadar-relay',
              nextTurnId: 'turn-s5-custody',
              outcomes: {
                success:
                  '“That double-dealing pearl-baroness!” Varnish snarls—inadvertently confirming an Escadar naval officer is relaying the harmonics south to Alkenstar!',
                failure:
                  'Varnish scoffs—“Marissa doesn’t know who holds the Escadar semaphore keys!”—which still confirms Escadar’s involvement.',
              },
            },
          ],
        },
        'turn-s5-custody': {
          id: 'turn-s5-custody',
          speakerName: 'Venture-Captain Calisro Benarry',
          speakerRole: 'Horizon Hunters Faction Leader',
          text:
            '“Good work, squad! Now make the field call: who takes custody of this cracked Azlanti tuning prism while we mount the rescue off Otari Reef and plan the dive on Aroden’s Arch?”',
          options: [
            {
              id: 'opt-s5-custody-hh',
              label: 'Keep the prism aboard the Wave-Chaser with the Horizon Hunters as a compass to Aroden’s Arch.',
              tone: 'Bold',
              setsFlag: 's5_prism_with_calisro',
              concludesConversation: true,
              choice: {
                id: 's5_prism_custody',
                value: 'horizon_hunters',
                scope: 'party',
                summary: 'Kept the cracked Azlanti tuning prism aboard Calisro Benarry’s cutter to track the sunken beacon at Aroden’s Arch.',
                traits: ['bold', 'pragmatic'],
                dmHook: 'Grants a live harmonic tracking bonus during Session 7 (Aroden’s Arch), at the cost of attracting aquatic resonance predators.',
              },
              outcomes: {
                success:
                  'Calisro lashes the dampened cage beside her binnacle. “Smart move—we’ll ride its hum straight into Aroden’s Arch!”',
              },
            },
            {
              id: 'opt-s5-custody-ga',
              label: 'Ship the prism under iron seal to Archivist Tessa Vane & the Grand Archive in Absalom.',
              tone: 'Scholarly',
              setsFlag: 's5_prism_with_archive',
              concludesConversation: true,
              choice: {
                id: 's5_prism_custody',
                value: 'grand_archive',
                scope: 'party',
                summary: 'Dispatched the cracked Azlanti tuning prism under iron seal to Archivist Tessa Vane and the Grand Archive.',
                traits: ['cautious', 'scholarly'],
                dmHook: 'Archivist Tessa Vane will send decoded Azlanti counter-chimes before Session 7.',
              },
              outcomes: {
                success:
                  'Calisro nods in respect. “Tessa will have every rune catalogued before we dive Aroden’s Arch—and it won’t draw sea-monsters to our keel.”',
              },
            },
            {
              id: 'opt-s5-custody-vs',
              label: 'Lock the prism inside a lead-lined Vigilant Seal reliquary chest until the relay is neutralized.',
              tone: 'Protective',
              setsFlag: 's5_prism_sealed_vigilant',
              concludesConversation: true,
              choice: {
                id: 's5_prism_custody',
                value: 'vigilant_seal',
                scope: 'party',
                summary: 'Contained the cracked Azlanti tuning prism in a lead-lined Vigilant Seal reliquary to halt its harmonic bleed.',
                traits: ['vigilant', 'protective'],
                dmHook: 'Silences the prism’s coastal runoff, earning Diobel’s pearl-divers and Vigilant Seal lasting gratitude.',
              },
              outcomes: {
                success:
                  'The sonic hum drops to a whisper the instant the lead latches shut. “Diobel’s oyster beds will thank you by morning,” Calisro murmurs.',
              },
            },
          ],
        },
      },
    },

    // 10. POST-CLIMAX SALVAGE & PRIZE-SHIP RECKONING (Exploration — Varied Skills!)
    'node-s5-harbor-reckoning': {
      id: 'node-s5-harbor-reckoning',
      type: 'exploration',
      title: 'Bringing Home the Prize Ship',
      location: 'Diobel Harbor · Captured Deck of the Gilded Barnacle',
      backdropUrl: salvageBrigDeckMap,
      narration:
        'Dawn breaks gray and gold over Diobel as the captured brig rides back toward the main wharf under Pathfinder colors. Complete at least TWO deck tasks to bring the prize ship safely to berth and secure every clue for the voyages ahead.',
      minHotspotsRequired: 2,
      hotspots: [
        {
          id: 'hs-s5-reckon-sailors',
          label: 'Rally the Surrendered Deckhands to Trim Sails Into Port (Performance)',
          description: 'Strike up a brisk working shanty so the captured brig’s crew hauls lines cleanly without sabotage.',
          skill: 'performance',
          dc: 20,
          alternateLore: { names: ['Sailing', 'Piracy'], dc: 18 },
          setFlagOnSuccess: 's5_prize_crewed',
          outcomes: {
            success:
              'Even Varnish’s surliest deckhands fall into rhythm, bringing the Gilded Barnacle cleanly alongside Pier Two!',
            failure:
              'Calisro’s own sailors have to work double shifts on the sheets, though the brig makes port intact.',
          },
        },
        {
          id: 'hs-s5-reckon-med',
          label: 'Treat Brine-Burned Captives in the Brig’s Hold (Medicine)',
          description: 'Tend two kidnapped Diobel pearl-divers suffering sonic bruising from the unshielded tuning prism.',
          skill: 'medicine',
          dc: 19,
          setFlagOnSuccess: 's5_divers_healed',
          outcomes: {
            success:
              'Your steady hands clear the divers’ inner-ear ringing—and they insist on sharing the exact tide-table for Fogfen Reef!',
            failure:
              'Diobel’s temple healers take over once you dock.',
          },
        },
        {
          id: 'hs-s5-reckon-rigging',
          label: 'Climb the Mainmast to Cut Loose the Aspis Signal Pennant (Acrobatics)',
          description: 'Scale the wet shrouds before the harbor crowd to hoist the Open Road compass banner.',
          skill: 'acrobatics',
          dc: 20,
          setFlagOnSuccess: 's5_diobel_acclaim',
          outcomes: {
            success:
              'Cheers erupt across Diobel’s wharves as the Pathfinder compass snaps crisp in the morning breeze!',
            failure:
              'A slick yardarm forces you to lower the pennant from the deck halyard instead.',
          },
        },
        {
          id: 'hs-s5-reckon-ward',
          label: 'Dampen the Cracked Prism’s Ley-Line Resonance (Arcana)',
          description: 'Trace Azlanti counter-glyphs onto the iron containment cage so the prism’s residual static fades.',
          skill: 'arcana',
          dc: 20,
          alternateLore: { names: ['Azlanti', 'Engineering'], dc: 18 },
          setFlagOnSuccess: 's5_prism_quieted',
          lootFound: {
            name: "Wand of Legerdemain (1st-rank)",
            gpValue: 100,
            equipmentSourceId: 'equipment:z2QXO8vl0VsXaI1E',
            description: "A ribbon-wrapped magical wand safely recovered from the brig's confiscated arcane equipment.",
          },
          outcomes: {
            success:
              'The blue shimmer ebbs into harmless moonlight; the prism is safe for overland or sea transport. You recover Wand of Legerdemain (1st-rank).',
            failure:
              'The box still buzzes faintly, requiring extra cork packing from Calisro’s stores.',
          },
        },
        {
          id: 'hs-s5-reckon-craft',
          label: 'Jury-Rig the Brig’s Splintered Rudder & Prism Crate (Crafting)',
          description: 'Brace the steering tiller and lash copper grounding straps across the salvaged Azlanti crate.',
          skill: 'crafting',
          dc: 19,
          alternateLore: { names: ['Sailing', 'Engineering'], dc: 17 },
          setFlagOnSuccess: 's5_brig_repaired',
          outcomes: {
            success:
              'Your quick shipwright repairs hold firm through the harbor chop, impressing Calisro’s bosun.',
            failure:
              'The rudder groans all the way to Pier Two, though the hull stays dry.',
          },
        },
      ],
      nextNodeId: 'node-s5-downtime',
      nextLabel: 'Spend Leave Along Diobel’s Waterfront',
    },

    // 11. DOWNTIME VIGNETTES
};
