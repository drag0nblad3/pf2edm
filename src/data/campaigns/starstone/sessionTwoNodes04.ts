import { nodes as continuation } from './sessionTwoNodes04Continuation';
import type { SessionNode } from '../../../types/pf2e';
import { FULLBODY_TOKEN_ASSETS, FUTURE_SESSION_BATTLEMAPS, NPC_GENERATED_PORTRAITS } from '../../tokenAssets';
import { PRECIPICE_FOUNTAIN_ENCOUNTER, LANTERN_ALLEY_AMBUSH_ENCOUNTER, TOWNHOUSE_UPPER_ENCOUNTER, SUNKEN_LANTERN_CLIMAX_ENCOUNTER } from './sessionTwoEncounters';

const precipiceTownhouseMap = FUTURE_SESSION_BATTLEMAPS.precipiceTownhouseMap;
const absalomFloodedCellarMap = FUTURE_SESSION_BATTLEMAPS.absalomFloodedCellarMap;

export const nodes: Record<string, SessionNode> = {
    'node-s2-townhouse-entry': {
      id: 'node-s2-townhouse-entry',
      type: 'exploration',
      title: 'Threshold of Haunted House Vaelen',
      location: 'Precipice Quarter · House Vaelen',
      backdropUrl: precipiceTownhouseMap,
      narration:
        'House Vaelen leans at a drunken angle against the rain-slick cobblestones, its carved stone entry arch half-choked with quake rubble and its eastern cellar sunk knee-deep beneath black rainwater. Through the cracked parlor floorboards, a cold emerald glow pulses steadily from below—and a muffled thump sounds from behind a fallen bookshelf near the foyer arch!',
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Haunted House Vaelen grows more restless by the minute — at most 20 minutes (2 short rests) before stepping into the upper hall.',
      minHotspotsRequired: 1,
      minHotspotsHint: 'Inspect at least 1 feature in House Vaelen’s foyer or speak with Milo Fenwick before pushing into the upper hall.',
      hotspots: [
        {"id":"hs-s2-milo-medicine","exclusiveGroup":"s2-milo-care","label":"Examine Milo for exposure and injuries","description":"Examine Milo for exposure and injuries","skill":"medicine","dc":15,"setFlagOnSuccess":"s2_milo_treated","outcomes":{"success":"You distinguish mundane injuries from spectral symptoms and stabilize Milo.","failure":"Milo needs further care at the Lodge."}},
        {
          id: 'hs-s2-milo-magic',
          exclusiveGroup: 's2-milo-care',
          label: 'Steady Milo’s Chill and Bruises with Heal or Soothe',
          description: 'Channel warm restorative magic to quiet Milo’s shaking hands and confirm the cold is spectral rather than mundane shock.',
          utilitySpell: { names: ['Heal', 'Soothe'], minRank: 1, minutes: 1 },
          setFlagOnSuccess: 's2_milo_treated',
          outcomes: {
            success:
              'Warm restorative magic chases the grave-chill from Milo’s shoulders, steadying his breathing so he can warn you clearly about the cellar below.',
          },
        },
        {"id":"hs-s2-resonance","exclusiveGroup":"s2-watch","label":"Break the echo holding the watch","description":"Break the echo holding the watch","skill":"occultism","dc":16,"setFlagOnSuccess":"s2_watch_laid_to_rest","outcomes":{"success":"You interrupt the spectral memory. The guards fade and the stair is safe.","failure":"The memory tightens around the lantern."}},
        {"id":"hs-s2-repose","exclusiveGroup":"s2-watch","label":"Perform the house guards’ burial rites","description":"Perform the house guards’ burial rites","skill":"religion","dc":15,"setFlagOnSuccess":"s2_watch_laid_to_rest","outcomes":{"success":"The spectral guards recognize the rites and lower their weapons. Their watch ends, leaving a clear stair.","failure":"The spirits cannot hear the incomplete litany."}},
        {
          id: 'hs-s2-watch-magic',
          exclusiveGroup: 's2-watch',
          label: 'Quiet the Spectral Watch with Heal, Soothe, or Object Reading',
          description: 'Wash the parlor threshold in gentle vitality or read the lingering echo bound to the fallen house guards so they stand down.',
          utilitySpell: { names: ['Heal', 'Soothe', 'Object Reading'], minRank: 1, minutes: 1 },
          setFlagOnSuccess: 's2_watch_laid_to_rest',
          outcomes: {
            success:
              'Your spell unknots the tormented memory gripping the parlor stairs—the spectral house guards bow once and fade, leaving a clear path to the cellar.',
          },
        },
        {
          id: 'hs-s2-foyer-arch',
          alternateLore: { names: ["Engineering","Architecture"], dc: 13 },
          label: 'Inspect the Cracked Chelish Entry Arch & Joists',
          description:
            'Splintered floorboards span dark gaps leading down into the flooded cellar; rusted nails and old bone fragments glint near the shadows.',
          skill: 'crafting',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 's2_joists_mapped',
          outcomes: {
            criticalSuccess:
              'You read the load-bearing beams at a glance—avoid the three gaping dark holes in the upper hall, and note that a slick wooden staircase on the east side descends directly toward that eerie emerald light.',
            success:
              'You spot the safest plank lines across the upper hall and notice pale skeletal fingers gripping a rusted scimitar just past the foyer doorway.',
            failure:
              'The wood groans underfoot, slick with rain blowing through the shattered roof above.',
            criticalFailure:
              'The floorboards look solid enough—you assume the dark gaps are merely spilled ink puddles.',
          },
        },
        {
          id: 'hs-s2-hidden-sheet',
          exclusiveGroup: 's2-desk-rubbing',
          label: 'Check the Splintered Study Desk Drawer',
          description:
            'A water-warped mahogany desk wedged beside the foyer wall still has its brass false bottom intact.',
          skill: 'thievery',
          dc: 15,
          setFlagOnSuccess: 's2_seed_harmonic_lens',
          noticesSeedId: 'seed-prec-harmonic-lens',
          outcomes: {
            criticalSuccess:
              'The hidden spring clicks! Inside lies the second sheet Milo hid—an Azlanti rubbing showing three concentric harmonic rings anchored around the Isle of Kortos, with the Puddles, Diobel, and the sunken Arch of Aroden circled in fresh red chalk!',
            success:
              'You recover Milo’s hidden charcoal rubbing from the desk’s false bottom—marking Diobel and the Arch of Aroden in red chalk.',
            failure:
              'The damp wood has swollen the drawer shut; forcing it noisily would alert whatever is waiting in the hall.',
          },
        },
        {
          id: 'hs-s2-desk-magic',
          exclusiveGroup: 's2-desk-rubbing',
          label: 'Sense the Desk’s False Bottom with Detect Magic, Read Aura, or Object Reading',
          description: 'Trace the faint First Age ink resonance through the rain-swollen mahogany to locate the concealed latch cleanly.',
          utilitySpell: { names: ['Detect Magic', 'Read Aura', 'Object Reading'], minRank: 0, minutes: 1 },
          setFlagOnSuccess: 's2_seed_harmonic_lens',
          noticesSeedId: 'seed-prec-harmonic-lens',
          outcomes: {
            success:
              'Your magical senses lock onto the faint First Age harmonic trace beneath the drawer’s false bottom, letting you slip out Milo’s hidden rubbing—marking Diobel and the Arch of Aroden in red chalk!',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: precipiceTownhouseMap,
        aspectRatio: '3 / 4',
        startXPct: 32,
        startYPct: 88,
        markers: [
          {"id":"mk-hs-s2-milo-medicine","label":"Examine Milo for exposure and injuries","kind":"skill_check","xPct":73,"yPct":70,"hotspotId":"hs-s2-milo-medicine"},
          {"id":"mk-hs-s2-resonance","label":"Break the echo holding the watch","kind":"skill_check","xPct":53,"yPct":70,"hotspotId":"hs-s2-resonance"},
          {"id":"mk-hs-s2-repose","label":"Perform the house guards’ burial rites","kind":"skill_check","xPct":63,"yPct":40,"hotspotId":"hs-s2-repose"},
          {
            id: 'mk-s2-th-foyer',
            label: 'Cracked Entry Arch',
            subtitle: 'Check Timber Joists',
            kind: 'skill_check',
            xPct: 32,
            yPct: 76,
            hotspotId: 'hs-s2-foyer-arch',
          },
          {
            id: 'mk-s2-th-desk',
            label: 'Splintered Study Desk',
            subtitle: 'Hidden Astrolabe Sheet',
            kind: 'skill_check',
            xPct: 18,
            yPct: 72,
            hotspotId: 'hs-s2-hidden-sheet',
          },
          {
            id: 'mk-s2-th-milo',
            label: 'Milo Fenwick (Bound Courier)',
            subtitle: 'Behind the Fallen Bookcase',
            kind: 'conversation',
            xPct: 40,
            yPct: 72,
            npcName: 'Milo Fenwick',
            npcRole: 'Missing Grand Archive Courier',
            inlineDialogue: {
              greeting:
                'As you slip the gag from young Milo Fenwick’s mouth behind the toppled bookcase, he gasps in relief: “Pathfinders! Thank Desna! The shadow broker took the main rubbing downstairs into the flooded cellar—they woke something awful with an emerald lantern! Please—I only brought the folio because they threatened my brother Tomas’s debt-bond. Are you turning me in to the Watch?”',
              options: [
                {
                  id: 'opt-s2-milo-forgive',
                  label: '“Untie your wrists and get to safety, Milo. We’ll burn your brother’s bond and handle Tessa.”',
                  topicTag: 'Merciful',
                  setsFlag: 's2_milo_forgiven',
                  choice: {
                    id: 's2_milo_judgment',
                    value: 'forgiven',
                    summary: 'Shielded Milo Fenwick after freeing him in House Vaelen and promised to clear his brother’s debt.',
                    scope: 'party',
                    traits: ['merciful', 'protective'],
                    note: '{pc} forgave Milo Fenwick and promised to help free his brother from the Puddles debt-broker.',
                    dmHook: 'Milo becomes a fiercely loyal informant in the Grand Archive and Foreign Quarter.',
                  },
                  outcomes: {
                    success:
                      'Tears sting Milo’s eyes as he clasps your wrist. “I swear I’ll spend a year copying scrolls for free to make this right! Watch out in the hall—a hungry cellar-shadow rose out of the stairwell when that green lantern lit up!”',
                  },
                },
                {
                  id: 'opt-s2-milo-tribunal',
                  label: '“You’re safe with us, Milo—but you will face Archivist Vane honestly when this is over.”',
                  topicTag: 'Just',
                  setsFlag: 's2_milo_tribunal',
                  choice: {
                    id: 's2_milo_judgment',
                    value: 'accountable',
                    summary: 'Protected Milo Fenwick from the broker while insisting he answer honestly to Archivist Tessa Vane.',
                    scope: 'party',
                    traits: ['just', 'honest'],
                    note: '{pc} insisted Milo Fenwick face Tessa Vane honestly for taking the Archive folio.',
                    dmHook: 'Tessa commends the squad’s fairness and puts Milo on probation instead of expelling him.',
                  },
                  outcomes: {
                    success:
                      'Milo swallows hard and nods once. “Fair. I earned that. Just—if you find Tomas’s bond downstairs, don’t let them keep it. And watch the floor holes in the next room—a freezing shadow-spirit is prowling the stairwell!”',
                  },
                },
                {
                  id: 'opt-s2-milo-earn',
                  label: '“You want a pardon? Stay at the doorway, keep watch, and tell us every trap inside.”',
                  topicTag: 'Pragmatic',
                  setsFlag: 's2_milo_spotter',
                  choice: {
                    id: 's2_milo_judgment',
                    value: 'earned_pardon',
                    summary: 'Put Milo Fenwick to work spotting hazards in House Vaelen to earn his Grand Archive pardon.',
                    scope: 'party',
                    traits: ['pragmatic', 'demanding'],
                    note: '{pc} made Milo Fenwick earn his pardon by spotting traps inside House Vaelen.',
                    dmHook: 'Milo proves surprisingly resourceful under pressure and grows tougher by Act II.',
                  },
                  outcomes: {
                    success:
                      'Milo wipes his sleeve across his face and straightens up. “Deal! A lone Drowned Cellar-Shadow is prowling the rotten stairwell just ahead, and the shadow broker lit an emerald lantern down in the southeast vault!”',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-s2-th-push',
            label: 'Upper Timber Hallway',
            subtitle: 'Advance into House Vaelen (Combat)',
            kind: 'exit',
            xPct: 32,
            yPct: 58,
            targetNodeId: 'node-s2-upper-house-combat',
          },
        ],
      },
      optionalPuzzle: {
        id: 'puz-s2-vaelen-safe',
        title: "Ghostly Harmonics: Vaelen’s Chime-Box",
        subtitle: 'Optional Non-Blocking Secret · Foyer Bookcase',
        prompt: "Behind the foyer bookcase, Vaelen’s music-box safe responds to a short melody. Tap the engraved chimes in the correct order, including repeated notes. The labels make sound optional. A skilled performer may recognize and reproduce the ward’s melodic pattern.",
        clueFlags: [
          { flag: 's2_joists_mapped', hint: "The arch beam’s marginal notation reads: Emerald, Half-Moon, Emerald." },
          { flag: 's2_seed_harmonic_lens', hint: "Milo’s harmonic rubbing supplies the last phrase: Starstone, Half-Moon." },
          { flag: 's2_milo_letter_read', hint: "Milo’s letter confirms the lantern begins and returns before the final two notes." },
        ],
        dials: [], // Legacy field retained for save/import compatibility.
        mechanic: {"kind":"melody","notes":[{"id":"moon","label":"Half-Moon · middle","hz":392},{"id":"star","label":"Starstone · high","hz":523.25},{"id":"emerald","label":"Emerald · low","hz":261.63},{"id":"bell","label":"Tide Bell · highest","hz":659.25}],"target":["emerald","moon","emerald","star","moon"]},
        bypassSkill: 'performance',
        bypassDc: 21,
        failureHint: "The Emerald chime begins the melody and sounds again in its middle.",
        setsFlagOnSolve: 's2_vaelen_safe_opened',
        solveNarration: "The five chimes ring in sympathy with Vaelen’s ward. The mahogany panel opens, revealing Ghost Oil and the silver locket.",
        lootReward: {
          name: 'Ghost Oil & Vaelen Heirloom Locket',
          gpValue: 14,
          description: 'Optional secret cache from House Vaelen’s foyer; Ghost Oil lets weapons strike incorporeal foes cleanly.',
        },
      },
      nextNodeId: 'node-s2-upper-house-combat',
      nextLabel: 'Step Into the Upper Hall',
    },

    ...continuation,
};
