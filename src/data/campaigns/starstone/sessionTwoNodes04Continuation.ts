import type { SessionNode } from '../../../types/pf2e';
import { FULLBODY_TOKEN_ASSETS, FUTURE_SESSION_BATTLEMAPS, NPC_GENERATED_PORTRAITS } from '../../tokenAssets';
import { PRECIPICE_FOUNTAIN_ENCOUNTER, LANTERN_ALLEY_AMBUSH_ENCOUNTER, TOWNHOUSE_UPPER_ENCOUNTER, SUNKEN_LANTERN_CLIMAX_ENCOUNTER } from './sessionTwoEncounters';

const precipiceTownhouseMap = FUTURE_SESSION_BATTLEMAPS.precipiceTownhouseMap;
const absalomFloodedCellarMap = FUTURE_SESSION_BATTLEMAPS.absalomFloodedCellarMap;

export const nodes: Record<string, SessionNode> = {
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
