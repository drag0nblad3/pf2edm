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

    'node-s2-upper-house-combat': {
      id: 'node-s2-upper-house-combat',
      type: 'combat',
      title: 'Risen Watch of House Vaelen',
      location: 'House Vaelen · Rotting Upper Hall',
      encounter: TOWNHOUSE_UPPER_ENCOUNTER,
      victoryFlag: 's2_upper_house_cleared',
      victoryNarration:
        'With a hollow sigh, the Drowned Cellar-Shadow unravels into pale mist across the rain-slick floorboards, leaving the sagging upper hall finally still. The eastern wooden stairwell stands clear—take a quiet ten minutes to Treat Wounds and Refocus before descending into the emerald-lit cellar below.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s2-cellar-climax',
    },

    'node-s2-cellar-climax': {
      id: 'node-s2-cellar-climax',
      type: 'combat',
      title: 'The Sunken Lantern Sanctum',
      location: 'House Vaelen · Flooded Astrolabe Cellar',
      encounter: SUNKEN_LANTERN_CLIMAX_ENCOUNTER,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'The emerald lantern surges below the stairwell — at most 20 minutes (2 short rests) to patch up before descending.',
      victoryFlag: 's2_cellar_climax_won',
      victoryNarration:
        'With a final shattering chime, the Split-Astrolabe shadow infiltrator collapses against the submerged steps, spilling a waterproof dispatch tube and a bundle of Puddles debt-bonds across a floating mahogany desk. Above the golden astrolabe circle, the emerald flame softens from jagged green fury into a pale, weary glow as the translucent figure of **Archivist Corvus Vaelen** lowers his spectral hands.',
      noticesSeedOnVictoryId: 'seed-prec-harmonic-lens',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s2-lantern-resolution',
    },

    'node-s2-lantern-resolution': {
      id: 'node-s2-lantern-resolution',
      type: 'conversation',
      title: 'The Dying Flame & The Debt-Bonds',
      location: 'House Vaelen · Flooded Cellar Sanctum',
      backdropUrl: absalomFloodedCellarMap,
      npcId: 'npc-vaelen-spirit',
      introNarration:
        'The storm outside softens to a gentle patter against the shattered roof. In the quiet flooded vault, two choices rest literally in your hands: the flickering **Emerald Lantern** tethering old Archivist Vaelen’s spirit above the First Age circle, and the waterproof leather case stuffed with **Puddles debt-bonds**—including Tomas Fenwick’s and **Lira Korr’s**—stamped with a half-moon lantern and Alkenstar pyrite wax.',
      startTurnId: 'turn-lantern-fate',
      returnNodeId: 'node-s2-downtime',
      nextNodeId: 'node-s2-downtime',
      turns: {
        'turn-lantern-fate': {
          id: 'turn-lantern-fate',
          speakerName: 'Spirit of Archivist Corvus Vaelen',
          speakerRole: 'Bound Chelish Scholar',
          text:
            'The pale figure hovers quietly over the submerged golden rings, voice like turning vellum. *“Thirty years beneath the mud… and still they steal the stars to weigh down the living. My lantern holds the last echo of the circle—free me to Pharasma’s River, seal its brass shutter forever, or carry its lens back to your Grand Archive. Choose wisely, Pathfinders.”*',
          options: [
            {
              id: 'opt-s2-lantern-true-name',
              label: 'Speak Archivist Corvus Vaelen’s full name with scholarly honor (Kreighton’s clue) and guide him to rest.',
              tone: 'Reverent',
              requiresFlag: 's2_vaelen_history_known',
              setsFlag: 's2_vaelen_blessing',
              noticesSeedId: 'seed-prec-harmonic-lens',
              choice: {
                id: 's2_lantern_fate',
                value: 'released',
                summary: 'Honored Archivist Corvus Vaelen by name using Kreighton Shaine’s lore, earning his parting Azlanti cipher before guiding him to Pharasma’s River.',
                scope: 'party',
                traits: ['compassionate', 'scholarly'],
                note: '{pc} honored Archivist Corvus Vaelen by name and received his parting Azlanti harmonic cipher.',
                dmHook: 'Vaelen’s blessing grants an unmistakable cipher advantage when decoding Azlanti rings in Session 3 and Act II.',
              },
              nextTurnId: 'turn-bonds-fate',
              outcomes: {
                success:
                  'Wonder softens the phantom’s gaunt face. *“Someone still remembers the scholar beneath the rubble…”* Corvus Vaelen traces three glowing First Age harmonic runes onto your Wayfinder glass—*“Remember the third tone at Diobel’s reef, Pathfinders.”*—before drifting peacefully into silver mist.',
              },
            },
            {
              id: 'opt-s2-lantern-release',
              label: 'Open the emerald shutter and speak a parting blessing to lay Vaelen’s spirit to peace.',
              tone: 'Compassionate',
              setsFlag: 's2_lantern_released',
              choice: {
                id: 's2_lantern_fate',
                value: 'released',
                summary: 'Quenched the Haunted Emerald Lantern and guided Archivist Vaelen’s spirit peacefully to Pharasma’s River.',
                scope: 'party',
                traits: ['compassionate', 'reverent'],
                note: '{pc} released Archivist Vaelen’s bound spirit peacefully instead of harnessing the emerald lantern.',
                dmHook: 'Vaelen whispers a final Azlanti star-name that aids decoding glyphs in Act II; Radiant Oath praises the mercy.',
              },
              nextTurnId: 'turn-bonds-fate',
              outcomes: {
                success:
                  'A warm sigh ripples across the black water. Archivist Vaelen bows low—*“Look to the Puddles transfer house… then west to Diobel’s reefs…”*—before dissolving into silver mist as the emerald glass cools to ordinary clear quartz.',
              },
            },
            {
              id: 'opt-s2-lantern-seal',
              label: 'Clamp the brass shutter with cold iron and seal the lantern under Vigilant Seal protocol.',
              tone: 'Cautious',
              setsFlag: 's2_lantern_sealed',
              choice: {
                id: 's2_lantern_fate',
                value: 'sealed',
                summary: 'Iron-sealed the Haunted Emerald Lantern under Vigilant Seal containment so no broker can abuse its resonance.',
                scope: 'party',
                traits: ['cautious', 'protective'],
                note: '{pc} sealed the Haunted Emerald Lantern under Vigilant Seal containment.',
                dmHook: 'Vigilant Seal gains respect for the squad and lends warding charms before the Puddles transfer house raid.',
              },
              nextTurnId: 'turn-bonds-fate',
              outcomes: {
                success:
                  'The cold green glow dims to a muted hum inside the iron casing. Vaelen’s silhouette fades reluctantly into stillness as the circle’s runes go dark beneath the water.',
              },
            },
            {
              id: 'opt-s2-lantern-archive',
              label: 'Stabilize the harmonic lens carefully to deliver to Tessa Vane and Master Sorrina Westyr.',
              tone: 'Scholarly',
              setsFlag: 's2_lantern_archived',
              choice: {
                id: 's2_lantern_fate',
                value: 'archived',
                summary: 'Preserved the emerald harmonic lens intact for Grand Archive study under Tessa Vane and Sorrina Westyr.',
                scope: 'party',
                traits: ['scholarly', 'ambitious'],
                note: '{pc} preserved the emerald harmonic lens for Grand Archive study.',
                dmHook: 'Grand Archive gains an early head start decoding the Kortos relay network, though Vaelen’s echo still lingers inside the glass.',
              },
              nextTurnId: 'turn-bonds-fate',
              outcomes: {
                success:
                  'You trace the shutoff cadence smoothly along the brass rim. Vaelen’s phantom settles quietly into slumber within the emerald glass, preserving its First Age lens intact for the Vault of Scrolls.',
              },
            },
          ],
        },
        'turn-bonds-fate': {
          id: 'turn-bonds-fate',
          speakerName: 'Waterproof Debt-Bond Case',
          speakerRole: 'Puddles Transfer House Ledger',
          text:
            'Now you lift the infiltrator’s leather case off the floating desk. Inside lie a dozen heavy vellum debt-contracts stamped with **Alkenstar pyrite wax**—including young Tomas Fenwick’s bond, **Lira Korr’s** bond, and an address in **The Puddles** marked *“Transfer House Four — Alkenstar Ledger.”* What do you do with the bonds?',
          options: [
            {
              id: 'opt-s2-bonds-burn',
              label: 'Touch every debt-bond to your lantern flame—burn the contracts to ash and keep only the Puddles address.',
              tone: 'Defiant',
              setsFlag: 's2_bonds_burned',
              noticesSeedId: 'seed-lantern-ledger',
              choice: {
                id: 's2_debt_bonds_fate',
                value: 'burned',
                summary: 'Burned the Puddles debt-bonds—freeing Tomas Fenwick, Lira Korr, and a dozen Absalom debtors on the spot.',
                scope: 'party',
                traits: ['defiant', 'generous'],
                note: '{pc} burned the Puddles debt-bonds so the broker could never collect on Lira Korr or Tomas Fenwick.',
                dmHook: 'Dalen Korr and the Puddles dockfolk owe the squad a lasting debt; Valsin grumbles about burned legal evidence.',
              },
              outcomes: {
                success:
                  'Amber flame curls through the pyrite-stamped vellum until nothing remains but drifting gray ash over the dark water. Twelve Absalom families wake free at dawn—and you tuck the torn Puddles Transfer House address neatly into your cloak.',
              },
            },
            {
              id: 'opt-s2-bonds-valsin',
              label: 'Seal the entire ledger intact for Venture-Captain Valsin to prosecute the Puddles transfer house.',
              tone: 'Lawful',
              setsFlag: 's2_bonds_to_valsin',
              noticesSeedId: 'seed-lantern-ledger',
              choice: {
                id: 's2_debt_bonds_fate',
                value: 'delivered_to_valsin',
                summary: 'Delivered the intact pyrite-sealed debt-ledger to Venture-Captain Valsin to authorize a lawful raid on the Puddles transfer house.',
                scope: 'party',
                traits: ['lawful', 'strategic'],
                note: '{pc} preserved the debt-bonds as legal evidence for Venture-Captain Valsin.',
                dmHook: 'Valsin secures Watch warrants for Session 3 in the Puddles; Dalen Korr waits anxiously for the courts to void Lira’s bond.',
              },
              outcomes: {
                success:
                  'You clasp the waterproof case shut. With these signed pyrite contracts in Ambrus Valsin’s hands, the Grand Lodge has ironclad grounds to raid the Puddles transfer house—and void every extortion bond by magistrate’s seal.',
              },
            },
            {
              id: 'opt-s2-bonds-dalen',
              label: 'Pull Lira Korr’s and Tomas Fenwick’s bonds out privately, and turn the rest of the ledger in to the Lodge.',
              tone: 'Clever',
              setsFlag: 's2_bonds_split',
              noticesSeedId: 'seed-lantern-ledger',
              choice: {
                id: 's2_debt_bonds_fate',
                value: 'pulled_friends_bonds',
                summary: 'Quietly slipped Lira Korr’s and Tomas Fenwick’s contracts out of the case before turning the rest of the ledger over to the Lodge.',
                scope: 'party',
                traits: ['clever', 'loyal'],
                note: '{pc} quietly rescued Lira Korr’s and Tomas Fenwick’s debt-bonds before submitting the rest of the ledger.',
                dmHook: 'Dalen and Milo are deeply grateful; keen-eyed archivists may notice two numbered pages missing from the ledger.',
              },
              outcomes: {
                success:
                  'Two damp vellum contracts disappear cleanly into your coat pocket before you buckle the case shut—enough evidence left for Valsin to strike the Puddles, and peace of mind for two people who needed a break tonight.',
              },
            },
          ],
        },
      },
    },

};
