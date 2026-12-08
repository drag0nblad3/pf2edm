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
          label: 'Climb the Mainmast to Cut Loose the Aspis Signal Pennant (Athletics)',
          description: 'Scale the wet shrouds before the harbor crowd to hoist the Open Road compass banner.',
          skill: 'athletics',
          checkAction: 'climb',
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
