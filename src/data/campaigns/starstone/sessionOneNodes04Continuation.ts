import type { SessionNode } from '../../../types/pf2e';
import teahouseArt from '../../../assets/images/teahouse_diplomacy_1796053625909.jpg';
import chaseAlleyArt from '../../../assets/images/absalom_alley_chase_1796053626831.jpg';
import mapAmberMortarApothecary from '../../../assets/images/map_amber_mortar_apothecary_1796066069399.jpg';
import cairnlandsCausewayMap from '../../../assets/images/cairnlands_causeway_battlemap_1796123077187.jpg';
import { VAULT_CLIMAX_ENCOUNTER, PUDDLES_DOCKS_ENCOUNTER, CAIRNLANDS_CAUSEWAY_ENCOUNTER, AZLANTI_SANCTUM_ENCOUNTER } from './sessionOneEncounters';

export const nodes: Record<string, SessionNode> = {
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
