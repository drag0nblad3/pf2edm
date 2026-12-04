import type { SessionNode } from '../../../types/pf2e';
import azlantiSanctumMap from '../../../assets/images/azlanti_sanctum_battlemap_1796123077619.jpg';
import { VAULT_CLIMAX_ENCOUNTER, PUDDLES_DOCKS_ENCOUNTER, CAIRNLANDS_CAUSEWAY_ENCOUNTER, AZLANTI_SANCTUM_ENCOUNTER } from './sessionOneEncounters';

export const nodes: Record<string, SessionNode> = {
    'node-inner-sanctum-explore': {
      id: 'node-inner-sanctum-explore',
      type: 'exploration',
      title: 'The Azlanti Calibration Gallery',
      location: 'Deep Vault Passage · Beneath Siege Tower Seven',
      backdropUrl: azlantiSanctumMap,
      narration:
        'A winding marble stair descends from the Sunken Antechamber into a narrow circular gallery lined with humming glass conduits and overturned Aspis worktables. Through the gilded archway ahead glows the central Resonance Sanctum where Factor Korvyn is overloading an Azlanti crystal construct. Before breaching the final chamber, inspect the calibration consoles, Korvyn’s field desk, and the ancient maintenance alcove (and use 10-Minute Recovery if anyone is still bruised).',
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Factor Korvyn’s resonance extraction is surging below — at most 20 minutes (2 short rests) before the conduit overloads.',
      minHotspotsRequired: 2,
      requiredAttemptGroups: ['s1-calibration-read', 's1-calibration-ground'],
      derivedFlags: [{ requiresAll: ['s1_calibration_read', 's1_calibration_grounded'], setsFlag: 'sanctum_pylons_stabilized' }],
      minHotspotsHint: 'Attempt both calibration stages (read the sequence and ground the circuit) before breaching the Sanctum.',
      hotspots: [
        {"id":"hs-s1-light","label":"Illuminate the engraved instruction plate","description":"Illuminate a dark recess to read its ordinary, non-magical markings.","utilitySpell":{"names":["Light"],"minRank":0,"minutes":0},"setFlagOnSuccess":"s1_calibration_plate_seen","outcomes":{"success":"The light reveals the engraved sequence labels and an old repair notation."}},
        { id: 'hs-s1-ground-thievery', label: 'Isolate the pressure release latch', description: 'Open the mechanical bleed valve without touching its live conduit.', skill: 'thievery', dc: 16, exclusiveGroup: 's1-calibration-ground', setFlagOnSuccess: 's1_calibration_grounded', outcomes: { success: 'You open the mechanical bleed valve. With the correct glyph sequence the shielding will fail.', failure: 'The valve seizes; the shielding remains active.' } },
        {"id":"hs-s1-ward-prayer","exclusiveGroup":"s1-calibration-read","label":"Read the ancient warding invocation","description":"Read the ancient warding invocation","skill":"religion","dc":16,"setFlagOnSuccess":"s1_calibration_read","outcomes":{"success":"You identify a protective invocation and record its relationship to the mechanism.","failure":"The invocation is too incomplete."}},
        {"id":"hs-s1-grounding","exclusiveGroup":"s1-calibration-ground","label":"Ground the surging conduits","description":"Ground the surging conduits","skill":"crafting","dc":15,"setFlagOnSuccess":"s1_calibration_grounded","outcomes":{"success":"You ground the live feed. A correctly read sequence will now strip the construct’s shielding.","failure":"The grounding clamp twists free."}},
        {
          id: 'hs-sanctum-pylons',
          exclusiveGroup: 's1-calibration-read',
          alternateLore: { names: ['Azlanti', 'Engineering'], dc: 13 },
          label: 'Read the Harmonic Pylon Sequence (Arcana / Lore)',
          description: 'Bleed off excess charge from the crystal power conduits feeding the Resonance Sanctum ahead.',
          skill: 'arcana',
          dc: 15,
          setFlagOnSuccess: 's1_calibration_read',
          outcomes: {
            criticalSuccess:
              'You decipher the First Age cadence. A grounded circuit can now disable the construct’s shield.',
            success:
              'The glyph order is clear; ground the circuit to disable the shielding.',
            failure:
              'Sparks snap back across your gauntlets as the brass shunt locks stubbornly in place.',
          },
        },
        {
          id: 'hs-korvyn-ledger',
          alternateLore: { names: ["Mercantile","Accounting","Underworld"], dc: 13 },
          label: 'Examine Korvyn’s Open Field Ledger',
          description: 'Skim the wax-stamped manifests and cipher notes left on the Aspis worktable.',
          skill: 'society',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 'seed_noticed_astrolabe',
          noticesSeedId: 'seed-split-astrolabe',
          outcomes: {
            criticalSuccess:
              'Stamped inside the leather cover is a clean impression of the Split Brass Astrolabe beside a ciphered shipping route bound for Alkenstar—naming a buyer only as “The Horologist.”',
            success:
              'A quick glance reveals Alkenstar shipping codes paired with a tiny embossed Split Brass Astrolabe mark.',
            failure:
              'Most entries are dry wage tallies and rations for a dozen hired sappers.',
            criticalFailure:
              'You interpret the cipher as a routine Chelish tax ledger from a century ago.',
          },
        },
        {
          id: 'hs-azlanti-cache',
          label: 'Pop the Emergency Field-Med & Talisman Niche',
          description: 'An Aspis supply chest sits half-latched beside the wall conduit.',
          skill: 'thievery',
          dc: 14,
          setFlagOnSuccess: 'sanctum_cache_claimed',
          lootFound: {
            name: 'Lesser Healing Potion',
            gpValue: 12,
            description: 'Salvaged from Korvyn’s reserve medical kit before the final clash (2d8+5 HP).',
          },
          outcomes: {
            criticalSuccess:
              'You flick the brass tumbler open cleanly without a sound and claim a crisp Lesser Healing Potion for the final showdown!',
            success:
              'You pry the latch cleanly and recover a Lesser Healing Potion from the velvet tray.',
            failure:
              'The spring-lock jams tight—no time to force it while Korvyn is powering up the core ahead.',
          },
        },
      ],
      optionalPuzzle: {
        id: 'puz-s1-star-dial',
        title: 'The Locked Azlanti Star-Dial Alcove',
        subtitle: 'Optional First Age Secret Reliquary',
        prompt:
          'Set into a side recess of the Calibration Gallery is a sealed First Age brass reliquary guarded by three concentric alignment dials. Ignoring it will not slow your pursuit of Factor Korvyn, but matching the three readings observed across Absalom and Tower Seven unlocks an untouched reserve cache.',
        clueFlags: [
          { flag: 'seed_noticed_astrolabe', hint: 'Wall of Names / Ledger Clue: The erased benefactor seal is a Split Brass Astrolabe.' },
          { flag: 'seed_noticed_pyrite', hint: 'Apothecary Clue: The Mana Wastes insulating dust is refined Alkenstar Pyrite.' },
          { flag: 'seed_noticed_hum', hint: 'Wayfinder Resonance Clue: Tower Seven’s bedrock hum links straight to a Starstone Ley-Conduit.' },
        ],
        dials: [
          {
            id: 'dial-mark',
            label: 'Outer Ring (Benefactor Mark)',
            options: ['Crowned Serpent', 'Split Brass Astrolabe', 'Gilded Compass'],
            correctOption: 'Split Brass Astrolabe',
          },
          {
            id: 'dial-reagent',
            label: 'Middle Ring (Insulating Reagent)',
            options: ['Alkenstar Pyrite', 'Chelish Brimstone', 'Osiriani Natron'],
            correctOption: 'Alkenstar Pyrite',
          },
          {
            id: 'dial-source',
            label: 'Inner Ring (Resonance Conduit)',
            options: ['Sunken Puddles Vault', 'Starstone Ley-Conduit', 'Harbor Lighthouse'],
            correctOption: 'Starstone Ley-Conduit',
          },
        ],
        bypassSkill: 'occultism',
        bypassDc: 21,
        failureHint: "The outer ring bears the Split Brass Astrolabe.",
        setsFlagOnSolve: 's1_star_dial_solved',
        lootReward: {
          name: 'Aeon Stone (Dull Gray, Etched Azlanti Relic)',
          gpValue: 18,
          description: 'An intact First Age resonant trinket prized by the Grand Archive.',
        },
        solveNarration:
          'The three brass rings click into harmonic alignment and the reliquary slides open with a chime, revealing a velvet-lined First Age Aeon Stone.',
        failNarration:
          'The brass tumblers groan and snap back to neutral—no trap fires, and you can either retry or move straight on to confront Korvyn.',
      },
      nextNodeId: 'node-sanctum-boss-combat',
      nextLabel: 'Breach the Resonance Sanctum — Confront Factor Korvyn!',
    },

    'node-sanctum-boss-combat': {
      id: 'node-sanctum-boss-combat',
      type: 'combat',
      title: 'Climax: The Azlanti Resonance Sanctum',
      location: 'Heart of Siege Tower Seven, The Cairnlands',
      encounter: AZLANTI_SANCTUM_ENCOUNTER,
      victoryFlag: 'sanctum_climax_won',
      victoryNarration:
        'As the Overcharged Resonance Construct dims into silence and Factor Korvyn drops his gilded rapier across the astrolabe rings, the blinding cyan arcs settle into a steady, cathedral-like golden glow. Your four Wayfinders ring softly in harmony with the ancient relay core.',
      noticesSeedOnVictoryId: 'seed-starstone-hum',
      allowPostCombatRecovery: false,
      nextNodeId: 'node-victory-parley',
    },

    'node-victory-parley': {
      id: 'node-victory-parley',
      type: 'conversation',
      title: 'The Resonance Core & Captured Factor',
      location: 'Azlanti Resonance Sanctum, Beneath Siege Tower Seven',
      backdropUrl: azlantiSanctumMap,
      introNarration:
        'Smoke curls from spent flasks as the dust settles across the glowing brass astrolabe dais. Factor Korvyn leans gingerly against an octagonal pillar with his hands raised, nursing a bruised shoulder, while the ancient Starstone Resonance Core hovers steadily in its cradle—awaiting your squad’s decision.',
      startTurnId: 'epilogue-1',
      returnNodeId: 'node-confirmation-eve',
      nextNodeId: 'node-confirmation-eve',
      turns: {
        'epilogue-1': {
          id: 'epilogue-1',
          speakerName: 'Factor Korvyn',
          speakerRole: 'Captured Aspis Overseer',
          isTopicHub: true,
          hubPrompt: 'Question Korvyn, decide what happens to him, then decide how your newly minted Pathfinders secure the Resonance Core.',
          text: '“Alright, alright—hands up! You win, Pathfinders. Keep your blades sheathed and I’ll walk quietly to Absalom’s Watch. Though between you and me… you have no idea what kind of hornet’s nest you just poked beneath this city.”',
          options: [
            {
              id: 'epi-question-buyer',
              topicTag: 'Interrogate Korvyn',
              stayOnTurn: true,
              label: '“Who paid for this core, and why did they want an Azlanti relay from the Cairnlands?”',
              tone: 'Pressing',
              skill: 'diplomacy',
              dc: 15,
              setsFlag: 'korvyn_interrogated',
              noticesSeedId: 'seed-alkenstar-pyrite',
              outcomes: {
                criticalSuccess:
                  'Korvyn sighs and taps his split-coin charm. “Never saw their face—only letters sealed in Alkenstar pyrite wax and stamped with a split brass astrolabe. They didn’t want the gold; they wanted the resonance coordinates pointing toward three other dormant vaults across the Inner Sea.”',
                success:
                  'Korvyn shrugs reluctantly. “An anonymous buyer paying in Alkenstar gold. They told us this relay was only the first tuning fork in a much larger network.”',
                failure:
                  'Korvyn gives a tight, bruised smile. “Do I look eager to get assassinated in an Absalom jail cell? Ask your Venture-Captain—maybe his archives know more than they tell initiates.”',
              },
            },
            {
              id: 'epi-fate-watch',
              topicTag: 'Korvyn’s Fate',
              stayOnTurn: true,
              label: 'Bind Korvyn’s wrists and march him to the Absalom Watch',
              tone: 'Lawful',
              choice: {
                id: 's1_korvyn_fate',
                value: 'watch',
                summary: 'Handed Factor Korvyn over to the Absalom Watch.',
                traits: ['lawful'],
                dmHook: 'Korvyn sits in a Watch cell. The Aspis may buy his release, or silence him, before the squad can question him again.',
              },
              outcomes: {
                success:
                  'Korvyn sighs theatrically as the cord bites. “The Watch. How wonderfully dull. Do give the night sergeant my regards; we’ve met.”',
              },
            },
            {
              id: 'epi-fate-society',
              topicTag: 'Korvyn’s Fate',
              stayOnTurn: true,
              label: 'Bring Korvyn to Valsin for quiet Society questioning instead',
              tone: 'Shrewd',
              choice: {
                id: 's1_korvyn_fate',
                value: 'society',
                summary: 'Brought Factor Korvyn back to the Grand Lodge for Society questioning instead of the Watch.',
                traits: ['shrewd'],
                dmHook: 'Korvyn is held under the Lodge. Whoever inside the Society tipped off the Aspis now knows he is there.',
              },
              outcomes: {
                success:
                  'Korvyn’s eyebrows rise. “Not the Watch? Now that is interesting. Your Venture-Captain must want answers he doesn’t want written down.”',
              },
            },
            {
              id: 'epi-fate-released',
              topicTag: 'Korvyn’s Fate',
              stayOnTurn: true,
              label: 'Let Korvyn walk, in exchange for his buyer’s courier route',
              tone: 'Pragmatic',
              setsFlag: 'korvyn_released',
              choice: {
                id: 's1_korvyn_fate',
                value: 'released',
                summary: 'Let Factor Korvyn go free in exchange for his buyer’s courier route.',
                traits: ['pragmatic'],
                dmHook: 'Korvyn owes the squad and resents it. He returns as a reluctant informant or a rival. Valsin will ask where the prisoner went.',
              },
              outcomes: {
                success:
                  'Korvyn scratches three words and a harbor berth number onto the back of a cargo tag and flicks it to you. “Pleasure doing business, Pathfinders.” He is gone up the stair before the dust settles.',
              },
            },
            {
              id: 'epi-archive-choice',
              topicTag: 'Grand Archive Protocol',
              label: 'Carefully catalog the astrolabe harmonics and carry the Wayfinder Core intact to the Grand Archive',
              tone: 'Scholarly',
              setsFlag: 'relay_secured_archive',
              requiresAnyFlag: ['choice:s1_korvyn_fate:watch', 'choice:s1_korvyn_fate:society', 'choice:s1_korvyn_fate:released'],
              choice: {
                id: 's1_relay_protocol',
                value: 'archive',
                summary: 'Carried the Resonance Core intact to the Grand Archive.',
                traits: ['scholarly'],
                dmHook: 'The core is in the Grand Archive vaults. Someone inside the Lodge may try to study or steal it.',
              },
              concludesConversation: true,
              outcomes: {
                success:
                  'You sketch every rune ring into your Confirmation journals before cradling the warm brass core safely in velvet—an exemplary report for Master Kreighton Shaine and the Grand Archive.',
              },
            },
            {
              id: 'epi-seal-choice',
              topicTag: 'Vigilant Seal Protocol',
              label: 'Dampen the Starstone conduit permanently so no rival faction can tap it again',
              tone: 'Cautious',
              setsFlag: 'relay_sealed_vigilant',
              requiresAnyFlag: ['choice:s1_korvyn_fate:watch', 'choice:s1_korvyn_fate:society', 'choice:s1_korvyn_fate:released'],
              choice: {
                id: 's1_relay_protocol',
                value: 'sealed',
                summary: 'Permanently dampened the Starstone conduit so no one can tap it again.',
                traits: ['cautious'],
                dmHook: 'The relay network has one dead node. The buyer must find another route, which buys time.',
              },
              concludesConversation: true,
              outcomes: {
                success:
                  'You reverse the four crystal shunts until the sanctum’s hum fades safely to silence, securing the core and locking the ancient conduit away from reckless hands.',
              },
            },
            {
              id: 'epi-horizon-choice',
              topicTag: 'Horizon Hunters Protocol',
              label: 'Attune your squad’s Wayfinders to the relay’s resonance before lifting the core',
              tone: 'Adventurous',
              setsFlag: 'relay_attuned_horizon',
              noticesSeedId: 'seed-starstone-hum',
              requiresAnyFlag: ['choice:s1_korvyn_fate:watch', 'choice:s1_korvyn_fate:society', 'choice:s1_korvyn_fate:released'],
              choice: {
                id: 's1_relay_protocol',
                value: 'attuned',
                summary: 'Attuned the squad’s Wayfinders to the relay’s resonance before lifting the core.',
                traits: ['adventurous'],
                dmHook: 'The squad’s Wayfinders now point toward the southern seas, and anything else tuned to the network can sense them.',
              },
              concludesConversation: true,
              outcomes: {
                success:
                  'For a breathtaking second, all four of your Wayfinders chime in clear golden unison—imprinting a faint directional bearing toward the distant southern seas before the core settles quietly in your pack.',
              },
            },
          ],
        },
      },
    },

};
