import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S10_BOILER_CAR_ENCOUNTER,
  S10_HIGHBRIDGE_CLIMAX_ENCOUNTER,
} from './sessionTenEncounters';

const smogstackDepotMap = FUTURE_SESSION_BATTLEMAPS.smogstackDepotMap;
const alkenstarRailMap = FUTURE_SESSION_BATTLEMAPS.alkenstarRailMap;

export const nodes: Record<string, SessionNode> = {
  // 6. FIGHT 3: RUNAWAY BOILER CAR (Moderate 80 XP · 2 Large/Huge Foes)
  'node-s10-boiler-car-fight': {
    id: 'node-s10-boiler-car-fight',
    type: 'combat',
    title: 'Runaway Firebox: The Awakened Boiler Car',
    location: 'Alkenstar · Mid-Bridge Water-Tower Siding',
    encounter: S10_BOILER_CAR_ENCOUNTER,
    victoryFlag: 's10_boiler_car_won',
    victoryNarration:
      'The Huge Animated Furnace collapses into hissing iron plates and the Ifrit scatters into cooling cinders! Master Bruga leaps down from the cab to throw the auxiliary steam-line open, sending the Smogstack Express thundering onto the grand final span—where towering metallic silhouettes drop from the suspension cables dead ahead!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Twenty minutes while Bruga restores boiler pressure before the Grand High-Bridge crossing—heal to full and Refocus!',
    nextNodeId: 'node-s10-highbridge-climax',
  },

  // 7. FIGHT 4: HIGH-BRIDGE CLIMAX (Severe 120 XP · 3 Foes)
  'node-s10-highbridge-climax': {
    id: 'node-s10-highbridge-climax',
    type: 'combat',
    title: 'High-Bridge Showdown: The Automaton Interceptor',
    location: 'Alkenstar · Grand Chasm High-Bridge',
    encounter: S10_HIGHBRIDGE_CLIMAX_ENCOUNTER,
    victoryFlag: 's10_highbridge_climax_won',
    victoryNarration:
      'With a resonant chime that echoes off both canyon rims, the Astrolabe Champion Automaton locks up and topples from the flatcar as the Clockwork Mage shatters in a cascade of azure sparks! Bruga’s Harmonic Dampener gleams intact beneath its steel housing as the Smogstack Express clears the final iron bridge and rolls triumphantly into the Wastes Terminus Yard!',
    noticesSeedOnVictoryId: 'seed-s10-canyon-dampener',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s10-terminus-resolution',
  },

  // 8. RESOLUTION & STRATEGIC UPGRADE CHOICE FOR SESSION 11
  'node-s10-terminus-resolution': {
    id: 'node-s10-terminus-resolution',
    type: 'conversation',
    title: 'Wastes Terminus: Delivering the Harmonic Dampener',
    location: 'Alkenstar · Outer Wastes Rail Terminus',
    backdropUrl: smogstackDepotMap,
    npcId: 'npc-dwarven-artificer',
    introNarration:
      'Dawn paints the red sandstone cliffs beyond Alkenstar’s western wall as Venture-Captain Stella Fane and a crew of grinning dwarven rail-wardens haul Master Bruga’s intact Harmonic Dampener onto an armored desert sand-wagon. Bruga wipes soot from his grin and taps the recovered Automaton core sitting on his workbench.',
    startTurnId: 'turn-s10-res-open',
    returnNodeId: 'node-s10-downtime',
    nextNodeId: 'node-s10-downtime',
    turns: {
      'turn-s10-res-open': {
        id: 'turn-s10-res-open',
        speakerName: 'Master Artificer Bruga Flintgear',
        speakerRole: 'Alkenstar Black-Powder & Optics Guildmaster',
        text:
          '“Not a scratch on the main coil—AND you handed me a genuine Azlanti-forged Champion Automaton core on top of it! Before you head out into the Canyon of the Silent Sun, tell me how you want this dampener tuned for the dead-magic wastes!”',
        options: [
          {
            id: 'opt-s10-res-rift-pulse',
            label: '“Tune the dampener for a wide-beam anti-resonance pulse to cripple the cabal’s canyon obelisk!”',
            tone: 'Offensive Tuning',
            setsFlag: 's10_dampener_pulse_tuned',
            noticesSeedId: 'seed-s10-canyon-dampener',
            concludesConversation: true,
            choice: {
              id: 's10_dampener_mode',
              value: 'anti_resonance_pulse',
              scope: 'party',
              summary: 'Tuned Master Bruga’s Harmonic Dampener for a heavy anti-resonance discharge against the Canyon of the Silent Sun obelisk.',
              traits: ['decisive', 'bold'],
              dmHook: 'Rattles the primal-rift climax guardians Off-Guard on Round 1 in Session 11!',
            },
            outcomes: {
              success:
                'Bruga grins fiercely and swaps in heavy copper discharge horns. “One crank of that wheel and their fancy desert resonator’s going to ring like a cracked bell!”',
            },
          },
          {
            id: 'opt-s10-res-ward-field',
            label: '“Tune the dampener as a protective dead-magic anchor so our squad’s spells and gear stay steady in the rift!”',
            tone: 'Protective Tuning',
            setsFlag: 's10_dampener_shield_tuned',
            noticesSeedId: 'seed-s10-canyon-dampener',
            concludesConversation: true,
            choice: {
              id: 's10_dampener_mode',
              value: 'protective_anchor',
              scope: 'party',
              summary: 'Configured Master Bruga’s Harmonic Dampener as a stabilizing field anchor for the party’s Mana Wastes expedition.',
              traits: ['prudent', 'protective'],
              dmHook: 'Starts the party Blessed (+1 attacks) during the Session 11 Silent Sun climax!',
            },
            outcomes: {
              success:
                'Bruga nods approvingly, winding silver grounding wire around the frame. “Smartest call in the Wastes—magic won’t fizzle out on your boots when the canyon starts singing.”',
            },
          },
        ],
      },
    },
  },

  // 9. DOWNTIME: SEVEN DAYS AT THE WASTES TERMINUS & ALKENSTAR FORGES
  'node-s10-downtime': {
    id: 'node-s10-downtime',
    type: 'downtime',
    title: 'Steam & Sandstone: Seven Days Before the Badlands',
    location: 'Alkenstar · Flintgear Forge & Wastes Outpost',
    backdropUrl: alkenstarRailMap,
    narration:
      'Seven crisp days of gear re-fitting, desert pack assembly, and celebration with Alkenstar’s rail-wardens prepare your squad for Level 10 and the harsh dead-magic badlands beyond the city wall.',
    nextNodeId: 'node-s10-debrief',
    nextLabel: 'Conclude Session 10 & Advance to Level 10',
    vignettes: [
      {
        id: 'vig-s10-bruga',
        title: 'Toasting the Smogstack Run',
        npcId: 'npc-dwarven-artificer',
        npcName: 'Master Artificer Bruga Flintgear',
        npcRole: 'Alkenstar Black-Powder & Optics Guildmaster',
        location: 'Flintgear Copper Workshop',
        setup:
          'Master Bruga pours mugs of frothy dwarven stout beside the polished Harmonic Dampener, still gleaming with fresh skymetal runes.',
        prompt:
          '“Half the guild swore that prototype would end up at the bottom of the gorge. You kept her rolling through fire, saboteurs, and a ten-foot brass warrior! Tell me—what’s the secret to keeping your cool when the track runs out?”',
        responses: [
          {
            id: 'dt-s10-bruga-trust',
            label: '“Trusting the people standing beside me on the flatcar—and never letting go of the mission.”',
            tone: 'Loyal',
            reply:
              'Bruga clinks his mug hard against yours. “Aye, that’s forge-tempered truth! My shop’s doors are open to your squad for life.”',
            choice: {
              id: 's10_dt_bruga',
              value: 'trusted_the_squad',
              scope: 'character',
              summary: '{pc} toasted the Smogstack Express run with Master Bruga Flintgear, crediting squad trust over luck.',
              traits: ['loyal', 'steadfast'],
            },
          },
          {
            id: 'dt-s10-bruga-craft',
            label: '“Knowing when to flip a switch, cut a coupling, or use the engine itself as a weapon!”',
            tone: 'Clever',
            reply:
              'Bruga roars with laughter. “You’ve got an engineer’s soul hiding under that Wayfinder! Wait till you see how this dampener handles the badlands!”',
            choice: {
              id: 's10_dt_bruga',
              value: 'improvised_engineering',
              scope: 'character',
              summary: '{pc} swapped rail-engineering stories with Master Bruga Flintgear over dwarven stout.',
              traits: ['inventive', 'cunning'],
            },
          },
        ],
      },
      {
        id: 'vig-s10-stella',
        title: 'Sand-Maps at Sundown',
        npcId: 'npc-stella-fane',
        npcName: 'Venture-Captain Stella Fane',
        npcRole: 'Pathfinder Society Alkenstar Liaison',
        location: 'West Wall Canyon Watchtower',
        setup:
          'Venture-Captain Stella Fane peers through brass binoculars toward a jagged ribbon of crimson mesas shimmering under heat-haze miles outside Alkenstar.',
        prompt:
          '“The Canyon of the Silent Sun is no city foundry—out there the Mana Wastes shift between dead magic and wild primal storms without warning. Ready to step off the rails and into the badlands?”',
        responses: [
          {
            id: 'dt-s10-stella-ready',
            label: '“With Bruga’s dampener packed and our Wayfinders tuned, let the cabal see what Level 10 Pathfinders look like.”',
            tone: 'Confident',
            reply:
              'Stella grins and hands you a brass canteen. “That’s the spirit. We ride at first light.”',
            choice: {
              id: 's10_dt_stella',
              value: 'ready_for_badlands',
              scope: 'character',
              summary: '{pc} looked out across the Mana Wastes with Stella Fane, eager to dismantle the cabal’s desert test-site.',
              traits: ['bold', 'confident'],
            },
          },
          {
            id: 'dt-s10-stella-cautious',
            label: '“We’ll scout every ridge and triangulate their resonator before committing to a fight.”',
            tone: 'Methodical',
            reply:
              'Stella nods sharply. “Smart call—out in the Wastes, good reconnaissance saves lives.”',
            choice: {
              id: 's10_dt_stella',
              value: 'methodical_scout',
              scope: 'character',
              summary: '{pc} planned careful desert reconnaissance with Venture-Captain Stella Fane ahead of Session 11.',
              traits: ['perceptive', 'cautious'],
            },
          },
        ],
      },
    ],
  },

  // 10. DEBRIEF (FULL LEVEL — 1,000 XP → ADVANCES SQUAD TO LEVEL 10!)
  'node-s10-debrief': {
    id: 'node-s10-debrief',
    type: 'debrief',
    title: 'Session 10 Complete: Midnight on the Smogstack Express',
    location: 'Alkenstar · High-Bridges & Foundry Rail',
    baseSummary:
      'In a breakneck midnight railcar escort across Alkenstar’s chasm high-bridges, your squad swept Spur Four, foiled Smog-Ward saboteurs and an awakened firebox tender, and brought down the Split-Astrolabe’s Champion Automaton and Clockwork Mage interceptor—delivering Master Artificer Bruga Flintgear’s Harmonic Dampener intact to the Wastes Terminus!',
    xpAward: 1000,
    goldAwardPerPc: 200,
    reputationAward: 2,
    factionAffected: 'Horizon Hunters',
    nextArcTeaser:
      'With 1,000 XP earned, your squad advances to Level 10! Bruga’s Harmonic Dampener is bolted onto the desert sand-wagon for Session 11: Canyon of the Silent Sun!',
  },
};
