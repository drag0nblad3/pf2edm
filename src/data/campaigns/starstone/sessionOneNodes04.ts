import type { SessionNode } from '../../../types/pf2e';
import teahouseArt from '../../../assets/images/teahouse_diplomacy_1796053625909.jpg';
import chaseAlleyArt from '../../../assets/images/absalom_alley_chase_1796053626831.jpg';
import mapAmberMortarApothecary from '../../../assets/images/map_amber_mortar_apothecary_1796066069399.jpg';
import cairnlandsCausewayMap from '../../../assets/images/cairnlands_causeway_battlemap_1796123077187.jpg';
import { VAULT_CLIMAX_ENCOUNTER, PUDDLES_DOCKS_ENCOUNTER, CAIRNLANDS_CAUSEWAY_ENCOUNTER, AZLANTI_SANCTUM_ENCOUNTER } from './sessionOneEncounters';

export const nodes: Record<string, SessionNode> = {
    'node-apothecary': {
      id: 'node-apothecary',
      type: 'exploration',
      title: 'The Amber Mortar Apothecary',
      location: 'Ivy District, Absalom',
      backdropUrl: teahouseArt,
      narration:
        'In Absalom’s artistic Ivy District, the Amber Mortar Apothecary stands ransacked, smelling sharply of ozone, cinnamon, and spilled fire-reagents. Shattered glass crunches across the floorboards beside overturned shelves, while a half-pried shipping crate leaks faint golden dust in the back storeroom and a frightened gnome alchemist peers over the curved oak counter.',
      hotspots: [
        {
          id: 'hs-shattered-shelves',
          label: 'Inspect the Overturned Alchemy Shelves (Medicine)',
          description: 'Trace which volatile vials were stolen versus untouched healing tonics, and check whether any intact bombs survived the fall.',
          skill: 'medicine',
          dc: 14,
          setFlagOnSuccess: 'apothecary_shelves_studied',
          lootFound: {
            name: "Lesser Alchemist's Fire",
            gpValue: 3,
            description: 'Salvaged intact from the overturned shelves (1d8 fire + 1 persistent fire + 1 splash).',
          },
          outcomes: {
            criticalSuccess:
              'You recognize immediately that the thieves ignored common healing tonics and stole only anti-corrosion brass oils and arc-conductive flasks—precisely what someone needs to wake an ancient clockwork guardian! Beneath a splintered shelf you also salvage an intact flask of Lesser Alchemist’s Fire.',
            success:
              'The thieves specifically targeted conductive oils used on clockwork gears—and missed one intact flask of Lesser Alchemist’s Fire wedged beneath the shelving.',
            failure:
              'The mixture of spilled tinctures makes it difficult to identify what is missing without risking a caustic burn.',
          },
        },
        {
          id: 'hs-pyrite-dust',
          exclusiveGroup: 's1-pyrite-residue',
          label: 'Analyze the Amber Residue on the Crate',
          description: 'Test the fine metallic powder clinging to the wax seals in the back storeroom.',
          skill: 'crafting',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 'seed_noticed_pyrite',
          noticesSeedId: 'seed-alkenstar-pyrite',
          outcomes: {
            criticalSuccess:
              'That isn’t Absalom reagent—it is refined Alkenstar pyrite dust from the far-off Mana Wastes of Garund, used to insulate clockwork against wild magic. Whoever hired these thieves has deep southern ties.',
            success:
              'You recognize refined Alkenstar pyrite dust on the wax seal—rare Mana Wastes insulation for clockwork engines.',
            failure:
              'It looks like ordinary yellow sulfur used in street festival fireworks.',
            criticalFailure:
              'You are convinced this is common Chelish gold-leaf dust from a noble’s carriage.',
          },
        },
        {
          id: 'hs-s1-pyrite-aura',
          exclusiveGroup: 's1-pyrite-residue',
          label: 'Scan the Amber Wax Seal with Detect Magic or Read Aura',
          description: 'Sweep the cracked shipping crate for lingering arcane insulation without disturbing the volatile powder.',
          utilitySpell: { names: ['Detect Magic', 'Read Aura'], minRank: 0, minutes: 1 },
          setFlagOnSuccess: 'seed_noticed_pyrite',
          noticesSeedId: 'seed-alkenstar-pyrite',
          outcomes: {
            success:
              'Your cantrip catches a distinct dead-magic damping signature—refined Alkenstar pyrite dust from Garund’s Mana Wastes, used to insulate clockwork engines against wild magic.',
          },
        },
        {
          id: 'hs-hidden-cellar-cache',
          label: 'Inspect the Loose Cellar Brick',
          description: 'Check the stone wall niche in the back cellar alcove.',
          skill: 'thievery',
          dc: 14,
          isSecret: true,
          setFlagOnSuccess: 'apothecary_cache_claimed',
          lootFound: {
            name: 'Lesser Healing Potion',
            gpValue: 12,
            description: 'Tucked inside a velvet sleeve (restores 2d8+5 HP).',
          },
          outcomes: {
            criticalSuccess:
              'You pop the spring-latch cleanly without triggering the ink trap and recover an untouched Lesser Healing Potion!',
            success:
              'Behind the false mortar lies an intact Lesser Healing Potion.',
            failure:
              'The masonry feels solid; if there is a stash here, you missed its catch.',
            criticalFailure:
              'You find only a cracked vial of harmless dye that stains your fingertips violet.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: mapAmberMortarApothecary,
        aspectRatio: '16 / 9',
        startXPct: 22,
        startYPct: 76,
        ambientHint: '',
        markers: [
          {
            id: 'mk-miri-counter',
            label: 'Alchemist Miri (Behind Counter)',
            subtitle: 'Shop Counter',
            kind: 'conversation',
            xPct: 24,
            yPct: 32,
            npcId: 'npc-miri',
            npcName: 'Alchemist Miri',
            npcRole: 'Proprietor of the Amber Mortar',
            inlineDialogue: {
              greeting:
                'Copper curls pop up above the curved oak counter as Miri lowers a heavy iron pestle. “Oh, thank Desna—bronze Wayfinders! Two hooded thugs with snake pins kicked my latch ten minutes ago. They didn’t touch the coinbox; they dragged a crate into my back storeroom and ransacked the upper shelf!”',
              options: [
                {
                  id: 'miri-ask-thieves',
                  topicTag: 'The Break-In',
                  stayOnTurn: true,
                  label: '“What did the hooded intruders take, and where did they head?”',
                  outcomes: {
                    success:
                      'Miri adjusts her amber goggles nervously. “They grabbed three jars of conductive oil and left one of their own cracked crates leaking weird glowing yellow dust in the back room! As they bolted out the alley door, I heard the taller one mutter ‘North Gate before dusk—Tower Seven won’t wait.’”',
                  },
                },
                {
                  id: 'miri-ask-cellar',
                  topicTag: 'Cellar Alcove',
                  stayOnTurn: true,
                  label: '“Did they break into your stone cellar alcove in the back corner?”',
                  setsFlag: 'miri_cellar_tip',
                  outcomes: {
                    success:
                      'Miri shakes her head quickly. “No, they never spotted the loose stone brick on the north cellar wall! If one of you has nimble fingers to spring the ink-latch, you’re welcome to the emergency healing draught I hid inside—better in Pathfinder hands than theirs.”',
                  },
                },
                {
                  id: 'miri-comfort',
                  topicTag: 'Reassure Ally',
                  stayOnTurn: true,
                  label: 'Promise to file a Grand Lodge protection writ and help steady her nerves',
                  skill: 'diplomacy',
                  dc: 14,
                  setsFlag: 'miri_grateful',
                  outcomes: {
                    criticalSuccess:
                      'Miri exhales with deep relief and scribbles a quick formula note for you. “Wait—take this! If you run into any clockwork sentry lubricated with my oils, electricity or blunt blows will jam its flywheel twice as fast!”',
                    success:
                      'Miri smiles warmly and thanks the Pathfinder Society for answering her call so quickly.',
                    failure:
                      'Miri nods appreciatively, though she is still too rattled to recall more details.',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-shattered-shelves',
            label: 'Overturned Alchemy Shelves',
            subtitle: 'Spilled Vials',
            kind: 'skill_check',
            xPct: 55,
            yPct: 30,
            hotspotId: 'hs-shattered-shelves',
          },
          {
            id: 'mk-pyrite-crate',
            label: 'Half-Pried Shipping Crate',
            subtitle: 'Back Storeroom',
            kind: 'skill_check',
            xPct: 82,
            yPct: 69,
            hotspotId: 'hs-pyrite-dust',
          },
          {
            id: 'mk-cellar-alcove',
            label: 'Stone Cellar Wall Niche',
            subtitle: 'Hidden Wall Stash · Back Cellar',
            kind: 'skill_check',
            xPct: 86,
            yPct: 28,
            hiddenByDefault: true,
            hiddenUntilAnyFlag: ['miri_cellar_tip'],
            discoverRadiusPct: 15,
            discoveryNote: 'Along the northeast cellar wall, a slightly recessed stone brick hides a hairline spring-seam.',
            hotspotId: 'hs-hidden-cellar-cache',
          },
          {
            id: 'mk-apothecary-exit',
            label: 'Return to Ivy District Street',
            subtitle: 'Return to Initiation Day Leads',
            kind: 'exit',
            xPct: 13,
            yPct: 82,
            targetNodeId: 'node-lodge-absalom-hub',
            eventText:
              'Step back out into the lantern-lit cobbles of the Ivy District and rejoin your Initiation Day itinerary.',
          },
        ],
      },
      nextNodeId: 'node-lodge-absalom-hub',
      nextLabel: 'Return to Initiation Day Leads',
    },

    'node-docks-conv': {
      id: 'node-docks-conv',
      type: 'conversation',
      title: 'Dusk Stakeout at the Puddles Docks',
      location: 'The Puddles, Absalom',
      backdropUrl: chaseAlleyArt,
      introNarration:
        'Sunk half below the tide line by the great earthquake of 4698 AR, the Puddles is Absalom’s soggy labyrinth of leaning brick warehouses, tide-slick planks, and creaking mooring lines. Under three swaying pier lanterns, a scarred Aspis dock bruiser hefts a weighted sap while a crate-top lookout knocks an arrow and a growling mastiff strains against its chain. There is no time for polite conversation here—he spots your silhouettes instantly.',
      startTurnId: 'docks-1',
      returnNodeId: 'node-lodge-absalom-hub',
      nextNodeId: 'node-docks-combat',
      turns: {
        'docks-1': {
          id: 'docks-1',
          speakerName: 'Aspis Dock Bruiser',
          speakerRole: 'Consortium Smuggler (Direct Standoff)',
          text: '“Oi! Hands where I can see ’em! Pier Seven is chartered tonight, and the tide’s deep enough to swallow nosy tourists. Give the night-sign right now or take a swim in the harbor!”',
          options: [
            {
              id: 'docks-underworld',
              label: 'Flash a Puddles Smuggling Hand-Sign & Bluff Past',
              tone: 'Streetwise',
              skill: 'deception',
              dc: 15,
              requiresTraitOrBgKeyword: 'criminal',
              setsFlag: 'docks_intel_gained',
              nextTurnId: 'docks-2',
              outcomes: {
                criticalSuccess:
                  'The bruiser grunts and lowers his sap an inch. “Didn’t know the client sent extra muscle. Tell Tower Seven we’re twenty minutes behind with the Alkenstar pyrite crates—and watch the crane shadow.”',
                success:
                  'He buys your bluff just long enough for you to spot the crates’ Alkenstar shipping stamps and map the lookout perched atop the north cargo stack.',
                failure:
                  'He squints through the lantern glare and spots the brass glint of your Wayfinder. “Pathfinder pups! Sick ’em!”',
              },
            },
            {
              id: 'docks-ambush',
              label: 'Draw Weapons — Confront the Aspis Crew! (24×32 Night Combat)',
              tone: 'Aggressive',
              concludesConversation: true,
              outcomes: {
                success: 'Steel flashes under the flickering pier lanterns as your four initiates storm onto the wet timber docks!',
              },
            },
          ],
        },
        'docks-2': {
          id: 'docks-2',
          speakerName: 'Pier Decision',
          speakerRole: 'Immediate Tactical Choice',
          text: 'You have their delivery schedule and spotted Alkenstar pyrite stamps on the crates. The lookout is shifting uneasily above the cargo stack—strike now to seize their manifest and spoil their Cairnlands ambush!\n\nBetween the crates, a barefoot Puddles kid of maybe twelve is hauling rope for the crew, close enough to get hurt when the steel comes out.',
          options: [
            {
              id: 'docks-warn-kid',
              label: 'Catch the kid’s eye and jerk your head toward the alley: run. Then strike (24×32 Night Combat)',
              tone: 'Merciful',
              concludesConversation: true,
              setsFlag: 'docks_kid_spared',
              choice: {
                id: 's1_docks_runner',
                value: 'spared',
                summary: 'Warned a Puddles rope-runner to flee before the pier fight, giving up a moment of surprise.',
                traits: ['merciful'],
                note: '{pc} made sure a child got clear before the fighting started.',
                dmHook: 'The kid (Pim) remembers the squad’s faces. Use Pim as a Puddles informant in a later Absalom chapter.',
              },
              outcomes: {
                success:
                  'The kid freezes, then bolts barefoot into the fog. The lookout turns at the sound, too late to matter. You spring from the tar barrels to clear the pier!',
              },
            },
            {
              id: 'docks-fight-now',
              label: 'Strike Now — Seize the Pier Cargo (24×32 Night Combat)',
              tone: 'Tactical',
              concludesConversation: true,
              choice: {
                id: 's1_docks_runner',
                value: 'ignored',
                summary: 'Struck the pier crew at once without waiting for the rope-runner to clear out.',
                traits: ['decisive'],
                dmHook: 'The kid got clear on their own but tells the Puddles that Pathfinders do not look before they swing.',
              },
              outcomes: {
                success: 'You spring from the tar barrels to clear the pier before the skiff can cast off!',
              },
            },
          ],
        },
      },
    },

    'node-docks-combat': {
      id: 'node-docks-combat',
      type: 'combat',
      title: 'Skirmish at Puddles Pier Seven',
      location: 'The Puddles, Absalom',
      encounter: PUDDLES_DOCKS_ENCOUNTER,
      victoryFlag: 'docks_ambush_cleared',
      victoryNarration:
        '"Iron-Hook" Vorn drops his weighted boarding hook and raises his scarred hands under the swaying dock lanterns. The manifest tucked into his oilskin coat confirms he was shipping crates to Siege Tower Seven—giving your squad a sharper sense of what awaits in the Cairnlands.',
      noticesSeedOnVictoryId: 'seed-alkenstar-pyrite',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-lodge-absalom-hub',
    },

    'node-precipice-chase': {
      id: 'node-precipice-chase',
      type: 'chase',
      title: 'Pursuit Through the Precipice Quarter',
      location: 'Precipice Quarter Rooftops, Absalom',
      backdropUrl: chaseAlleyArt,
      narration:
        'Ruined decades ago by the same quake that flooded the Puddles, the Precipice Quarter is a haunted tangle of leaning tenements and spectral mist. An Aspis bronze-badge courier bolts across the eaves clutching a wax-sealed reinforcement order for Tower Seven! Catch them within 4 rounds before they reach the Cairnlands road.',
      quarryName: 'Aspis Dispatch Runner',
      maxRounds: 4,
      quarryLeadStart: 1,
      winFlag: 'courier_intercepted',
      loseFlag: 'courier_escaped',
      winSummary:
        'You corner the breathless courier atop a shattered aqueduct and seize the dispatch—the Aspis mercenary reinforcement will never reach Tower Seven!',
      loseSummary:
        'The runner vanishes into the misty ruins toward the Cairnlands. Expect extra Aspis muscle waiting inside Siege Tower Seven.',
      nextNodeId: 'node-lodge-absalom-hub',
      obstacles: [
        {
          id: 'ch-obs-1',
          stageNumber: 1,
          title: 'Collapsed Shingle Roof',
          description: 'Slick slate tiles slide down toward a two-story drop.',
          chasePointsRequired: 4,
          approaches: [
            { id: 'o1-a', label: 'Dash Across the Ridge Beam', skill: 'acrobatics', dc: 14, flavor: 'Sprint lightly across the splintering ridge.' },
            { id: 'o1-b', label: 'Vault the Chimney Gap', skill: 'athletics', dc: 14, flavor: 'Power-leap from brick chimney to dormer.' },
            { id: 'o1-c', label: 'Spot the Sound Joists', skill: 'crafting', dc: 13, flavor: 'Call out sturdy beams for the squad.' },
          ],
        },
        {
          id: 'ch-obs-2',
          stageNumber: 2,
          title: 'Wandering Spectral Mist',
          description: 'Pale remnants of Absalom’s quake swirl across a ruined bridge.',
          chasePointsRequired: 4,
          approaches: [
            { id: 'o2-a', label: 'Ward the Restless Echoes', skill: 'religion', dc: 15, flavor: 'Channel a brief prayer to part the chill.' },
            { id: 'o2-b', label: 'Read the Occult Current', skill: 'occultism', dc: 14, flavor: 'Step cleanly through the dead-zone seam.' },
            { id: 'o2-c', label: 'Duck Under the Broken Arch', skill: 'stealth', dc: 15, flavor: 'Slip silently past the drifting apparition.' },
          ],
        },
        {
          id: 'ch-obs-3',
          stageNumber: 3,
          title: 'Barricaded Watch Alley',
          description: 'The courier kicks over merchant crates to choke the exit lane.',
          chasePointsRequired: 4,
          approaches: [
            { id: 'o3-a', label: 'Hurl the Crates Aside', skill: 'athletics', dc: 15, flavor: 'Shoulder straight through the barricade.' },
            { id: 'o3-b', label: 'Pop the Side-Alley Padlock', skill: 'thievery', dc: 14, flavor: 'Cut through a shortcut courtyard.' },
            { id: 'o3-c', label: 'Raise a Herald’s Cry to Part the Crowd', skill: 'performance', dc: 15, flavor: 'Project your voice across the market lane and flash your Wayfinder so bystanders clear a lane.' },
          ],
        },
      ],
    },

    'node-cairnlands-road-ambush-conv': {
      id: 'node-cairnlands-road-ambush-conv',
      type: 'conversation',
      title: 'Act II · Ambush on the Cairnlands Causeway',
      location: 'Northern Siege Road, The Cairnlands',
      backdropUrl: cairnlandsCausewayMap,
      introNarration:
        'Twilight deepens to slate-violet as your squad leaves Absalom’s northern gatehouse behind and follows the cracked cobblestone causeway into the windswept Cairnlands. Half a mile short of Siege Tower Seven, where the road crosses a narrow gully between two shattered Chelish curtain walls, four iron braziers hiss awake—and steel glints behind overturned supply carts ahead!',
      startTurnId: 'causeway-1',
      returnNodeId: 'node-cairnlands-road-combat',
      nextNodeId: 'node-cairnlands-road-combat',
      turns: {
        'causeway-1': {
          id: 'causeway-1',
          speakerName: 'Aspis Ambush Captain',
          speakerRole: 'Consortium Roadblock',
          text: '“Hold it right there, Pathfinder pups! Factor Korvyn paid good gold to keep Tower Seven quiet until midnight. Drop those pretty bronze compasses on the cobblestones and walk back to Absalom—or leave your boots in the ditch!”',
          options: [
            { id: 'cw-bypass', label: 'Signal the squad into the old drainage ravine (Survival DC 15)', skill: 'survival', dc: 15, setsFlag: 's1_causeway_bypassed', concludesConversation: true, outcomes: { success: 'An old siege trench screens your squad from the roadblock. You slip past without engaging.', failure: 'The trench has collapsed. The captain spots you and orders the attack.' } },
            {
              id: 'cw-spot-flank',
              topicTag: 'Counter-Ambush',
              label: 'Spot the Fire-Sapper & Arbalest behind the carts and signal a snap counter-advance',
              tone: 'Tactical',
              skill: 'stealth',
              dc: 15,
              setsFlag: 'causeway_counter_ambush',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Before the captain finishes his boast, your scouts slip along the mossy rubble and call out every firing lane—catching the entire Aspis road crew Off-Guard on Round 1!',
                success:
                  'Your squad pivots swiftly into cover behind the bridge stone—catching the Aspis crew Off-Guard on Round 1!',
                failure:
                  'Loose gravel crunches underfoot as the arbalest snaps up his crossbow—“Loose bolts!”',
              },
            },
            {
              id: 'cw-intimidate',
              topicTag: 'Bold Challenge',
              label: 'Step forward, flare your Wayfinders bright, and dare them to stand against four Pathfinders',
              tone: 'Defiant',
              skill: 'intimidation',
              dc: 15,
              setsFlag: 'causeway_counter_ambush',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Blazing Wayfinder light cuts through the dusk mist—the hirelings flinch back in confusion, starting Round 1 Off-Guard!',
                success:
                  'Your crisp steel-and-spell discipline rattles the road crew, throwing their opening line Off-Guard!',
                failure:
                  'The captain barks a harsh laugh and raises his longsword. “Big talk for initiates! Take ’em!”',
              },
            },
            {
              id: 'cw-charge',
              topicTag: 'Direct Assault',
              label: 'Draw weapons and storm the bridge immediately!',
              tone: 'Heroic',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your squad fans out across the dusk causeway as the Aspis roadblock surges forward!',
              },
            },
          ],
        },
      },
    },

    'node-cairnlands-road-combat': {
      id: 'node-cairnlands-road-combat',
      type: 'combat',
      title: 'Ambush on the Cairnlands Causeway',
      location: 'Northern Siege Road, The Cairnlands',
      encounter: CAIRNLANDS_CAUSEWAY_ENCOUNTER,
      victoryFlag: 'causeway_ambush_cleared',
      victoryNarration:
        'The last Aspis mercenary throws down his blade beside the sputtering braziers. From the captain’s satchel you recover a wax-sealed road dispatch signed “Factor Korvyn”—confirming the Consortium has already pried open the Azlanti floor hatch beneath Siege Tower Seven just up the ridge. Catch your breath with 10-Minute Recovery before approaching the ruined keep.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-cairnlands-approach',
    },

};
