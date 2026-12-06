import type { SessionNode } from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.jpg';
import { BONDED_YARD_ENCOUNTER, FOUNDRY_RAID_ENCOUNTER, PIER_AMBUSH_ENCOUNTER, WAREHOUSE_BREACH_ENCOUNTER, VAULT_CLIMAX_ENCOUNTER } from './sessionThreeEncounters';

const alkenstarLedgerVaultMap = FUTURE_SESSION_BATTLEMAPS.alkenstarLedgerVaultMap;
const puddlesBondedYardMap = FUTURE_SESSION_BATTLEMAPS.puddlesBondedYardMap;

export const nodes: Record<string, SessionNode> = {
    'node-s3-warehouse-breach': {
      id: 'node-s3-warehouse-breach',
      type: 'combat',
      title: 'Breaching Transfer House Four',
      location: 'The Puddles · Transfer House Four Cargo Floor',
      encounter: WAREHOUSE_BREACH_ENCOUNTER,
      victoryFlag: 's3_warehouse_cleared',
      victoryNarration:
        'The Transfer Captain’s boarding saber clatters across the wet floorboards and the Ledger Arcanist yields with hands raised. Upstairs, thick black smoke curls from behind the curved mezzanine rail—and a heavy metallic clank echoes as Overseer Vexen activates his Vault Clockwork Warden!',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s3-vault-climax',
    },

    'node-s3-vault-climax': {
      id: 'node-s3-vault-climax',
      type: 'combat',
      title: 'Climax: The Alkenstar Ledger Vault',
      location: 'The Puddles · Factor’s Brazier Office & Iron Vault',
      encounter: VAULT_CLIMAX_ENCOUNTER,
      restAvailability: 'short_only',
      maxShortRests: 1,
      restReason: 'Black smoke is pouring from the mezzanine brazier — take at most one 10-minute breath before confronting Vexen!',
      victoryFlag: 's3_vault_climax_won',
      victoryNarration:
        'The Vault Clockwork Warden collapses in a shower of blue sparks and Split-Astrolabe Overseer Vexen drops to one knee beside the glowing brazier, his brass mask cracked down the cheek. Half-charred but still bound in oiled leather, the thick Alkenstar Ledger lies inches from the coals!',
      noticesSeedOnVictoryId: 'seed-s3-alkenstar-broker',
      allowPostCombatRecovery: false,
      nextNodeId: 'node-s3-ledger-parley',
    },

    'node-s3-ledger-parley': {
      id: 'node-s3-ledger-parley',
      type: 'conversation',
      title: 'Ash & Pyrite: The Alkenstar Ledger',
      location: 'The Puddles · Factor’s Office',
      backdropUrl: alkenstarLedgerVaultMap,
      npcId: 's3-overseer-vexen',
      introNarration:
        'You kick the bronze brazier clear and snatch the iron-clasped Alkenstar Ledger out of the embers. Overseer Vexen wipes soot from his cracked mask and stares up with cold amusement.',
      startTurnId: 'turn-s3-vexen-1',
      turns: {
        'turn-s3-vexen-1': {
          id: 'turn-s3-vexen-1',
          speakerName: 'Split-Astrolabe Overseer Vexen',
          speakerRole: 'Alkenstar Syndicate Broker',
          text:
            '“Go ahead—clutch your precious shipping ledger, Pathfinders. By sunrise the ‘Gilded Barnacle’ will already be past Diobel’s breakwater, and our brass stakes in the Cairnlands are already humming! You are chasing sparks while the furnace is already lit in Alkenstar.”',
          options: [
            {
              id: 'opt-s3-vexen-interrogate',
              label: 'Press Vexen on the Cairnlands brass stakes and Diobel salvage ship (Intimidation DC 19)',
              tone: 'Stern',
              skill: 'intimidation',
              dc: 19,
              setsFlag: 's3_cairnlands_stakes_spotted',
              noticesSeedId: 'seed-s3-cairnlands-stakes',
              outcomes: {
                criticalSuccess:
                  'Vexen flinches under your steel gaze and spills both coordinates: a corrupted pack of siege-hounds guarding brass stakes along the Northern Watch-Road, and the salvage brig "Gilded Barnacle" anchored off Diobel!',
                success:
                  'Vexen snarls that the Cairnlands stakes are already ringing Absalom’s northern road under siege-hound guard.',
                failure:
                  'Vexen merely laughs behind his cracked mask—though the charred ledger pages in your hands confirm his boast.',
              },
              nextTurnId: 'turn-s3-vexen-fate',
            },
            {
              id: 'opt-s3-vexen-cipher',
              label: 'Compare Vexen’s cracked astrolabe prism against Vaelen’s rubbings (Arcana DC 19)',
              tone: 'Scholarly',
              skill: 'arcana',
              dc: 19,
              setsFlag: 's3_diobel_ship_named',
              noticesSeedId: 'seed-s3-diobel-brig',
              outcomes: {
                criticalSuccess:
                  'The prism’s etched focal length matches a cracked tuning lens logged aboard the "Gilded Barnacle" bound for Diobel—and points to an entire harmonic ring around Absalom!',
                success:
                  'You confirm the prism was cut in Alkenstar to resonate with First Age Azlanti spires across the Isle of Kortos.',
                failure:
                  'The prism’s glow fades to dull quartz, leaving its deeper math for Kreighton Shaine to unpack.',
              },
              nextTurnId: 'turn-s3-vexen-fate',
            },
          ],
        },
        'turn-s3-vexen-fate': {
          id: 'turn-s3-vexen-fate',
          speakerName: 'Split-Astrolabe Overseer Vexen',
          speakerRole: 'Alkenstar Syndicate Broker',
          text:
            'Outside, the Harbor Watch’s signal horns sound along the Puddles seawall. You hold both the intact Alkenstar Ledger and the syndicate’s Absalom broker. Decide Vexen’s fate and secure the evidence.',
          options: [
            {
              id: 'opt-s3-capture-society',
              label: 'Bind Vexen in iron and haul him quietly to Venture-Captain Valsin beneath Skyreach',
              tone: 'Pathfinder Protocol',
              setsFlag: 's3_vexen_captured',
              choice: {
                id: 's3_vexen_disposition',
                value: 'lodge_custody',
                summary: 'Brought Split-Astrolabe Overseer Vexen and the intact Alkenstar Ledger directly to Grand Lodge custody.',
                scope: 'party',
                traits: ['disciplined', 'loyal'],
                dmHook: 'Valsin extracts Alkenstar Gunworks syndicate names before Act III.',
              },
              outcomes: {
                success:
                  'You snap manacles onto Vexen and secure the Alkenstar Ledger inside a waterproof oilskin satchel before Valsin’s carriage arrives.',
              },
              nextTurnId: 'turn-s3-ledger-close',
            },
            {
              id: 'opt-s3-capture-watch',
              label: 'Turn Vexen over to the Absalom Harbor Watch publicly while keeping the Alkenstar Ledger for the Lodge',
              tone: 'Civic',
              setsFlag: 's3_vexen_to_watch',
              choice: {
                id: 's3_vexen_disposition',
                value: 'harbor_watch',
                summary: 'Delivered Overseer Vexen to Absalom’s Harbor Watch in full view of the Puddles while safeguarding the ledger for the Grand Archive.',
                scope: 'party',
                traits: ['lawful', 'public'],
                dmHook: 'Earns lasting goodwill with Absalom’s Harbor Watch and Puddles dockfolk.',
              },
              outcomes: {
                success:
                  'The Harbor Watch sergeant salutes sharply as Vexen is marched down Wharf Four in irons—while the precious Alkenstar Ledger stays safely in Pathfinder hands.',
              },
              nextTurnId: 'turn-s3-ledger-close',
            },
            {
              id: 'opt-s3-ledger-copy',
              label: 'Copy the Alkenstar bank accounts for Tessa first so neither the Aspis nor bureaucrats can bury the trail',
              tone: 'Shrewd',
              setsFlag: 's3_ledger_intact',
              choice: {
                id: 's3_vexen_disposition',
                value: 'archive_copy_first',
                summary: 'Safeguarded an encrypted Archive copy of the Alkenstar Ledger before handing Vexen into custody.',
                scope: 'party',
                traits: ['shrewd', 'cautious'],
                dmHook: 'Grand Archive retains unredacted Alkenstar financial records for Act III.',
              },
              outcomes: {
                success:
                  'You transcribe the ledger’s key shipping columns and Alkenstar credit marks before binding Vexen for Valsin’s escort.',
              },
              nextTurnId: 'turn-s3-ledger-close',
            },
          ],
        },
        'turn-s3-ledger-close': {
          id: 'turn-s3-ledger-close',
          speakerName: 'Archivist Tessa Vane',
          speakerRole: 'Grand Archive Liaison',
          text:
            'Tessa hurries onto the rain-washed dock beside Valsin’s carriage, eyes wide as she flips through the scorched ledger pages. “You actually saved it! Look—Diobel, Alkenstar, and… wait. Six brass survey stakes were just shipped north up the Cairnlands Watch-Road! Come back to the Lodge—you’ve earned a warm hearth tonight.”',
          options: [
            {
              id: 'opt-s3-to-downtime',
              label: 'Return to the Grand Lodge with the Alkenstar Ledger',
              setsFlag: 's3_ledger_intact',
              concludesConversation: true,
              outcomes: {
                success:
                  'Dawn breaks silver over the Puddles as your carriage rolls back through the Foreign Quarter toward the Grand Lodge.',
              },
            },
          ],
        },
      },
      returnNodeId: 'node-s3-evidence-preservation',
      nextNodeId: 'node-s3-evidence-preservation',
    },

    'node-s3-evidence-preservation': {
      id: 'node-s3-evidence-preservation',
      type: 'exploration',
      title: 'Recover the Carbon Copies',
      location: 'The Puddles · Seized records room',
      backdropUrl: puddlesBondedYardMap,
      narration: 'Vexen is secured, but soaked carbon copies and damaged seals threaten the case against his buyers. Examine at least two independent evidence sources. A failed examination leaves the testimony incomplete rather than stopping the expedition.',
      minHotspotsRequired: 2,
      hotspots: [
        { id: 'hs-s3-copy-ink', exclusiveGroup: 's3-copy-ink', label: 'Recover water-damaged writing', description: 'Separate wet pages without losing the ink impression.', skill: 'crafting', dc: 18, setFlagOnSuccess: 's3_ledger_intact', outcomes: { success: 'The copies reinforce the intact parts of the ledger.', failure: 'The duplicate ink runs; Vexen’s original still survives.' } },
        { id: 'hs-s3-copy-mending', exclusiveGroup: 's3-copy-ink', label: 'Restore the torn carbon sheets with Mending', description: 'Spend ten minutes knitting the water-split ledger folios back into legible sheets.', utilitySpell: { names: ['Mending'], minRank: 1, minutes: 10 }, setFlagOnSuccess: 's3_ledger_intact', outcomes: { success: 'The torn bindings and split carbon leaves knit seamlessly back together, reinforcing Vexen’s seized ledger.' } },
        { id: 'hs-s3-copy-marks', label: 'Authenticate the freight stamps', description: 'Compare the dates and shipping offices.', skill: 'society', dc: 18, alternateLore: {names:['Accounting','Mercantile','Sailing'],dc:16}, setFlagOnSuccess: 's3_diobel_ship_named', outcomes: { success: 'The stamps identify the Gilded Barnacle independently of Vexen.', failure: 'The stamps are too blurred to read.' } },
        { id: 'hs-s3-copy-ward', label: 'Trace the occult countermark', description: 'The margins contain a cipher hidden in harmonic symbols.', skill: 'occultism', dc: 18, setFlagOnSuccess: 's3_alkenstar_broker_traced', outcomes: { success: 'The cipher identifies the Alkenstar intermediary.', failure: 'The mark remains ambiguous.' } },
        { id: 'hs-s3-copy-medicine', label: 'Record the rescued clerk’s injuries', description: 'Document the chemical exposure without making the witness relive it.', skill: 'medicine', dc: 17, setFlagOnSuccess: 's3_witness_care', outcomes: { success: 'A clean medical record corroborates the witnesses’ account.', failure: 'The injuries need examination at the Lodge.' } },
      ],
      nextNodeId: 'node-s3-witness-hearing',
      nextLabel: 'Present the evidence to the harbor watch',
    },
    'node-s3-witness-hearing': {
      id: 'node-s3-witness-hearing',
      type: 'influence',
      title: 'The Case Against Transfer House Four',
      location: 'The Puddles · Harbor watch office',
      backdropUrl: puddlesBondedYardMap,
      narration: 'The rescued freight clerks fear Consortium retaliation, and the harbor watch refuses to act on an uncorroborated ledger. Use three rounds to establish witness protection and corroborate the seized documents. The Archive receives the ledger regardless; success decides how much independent backing survives the raid.',
      totalRounds: 3,
      npcs: [
        { id:'inf-s3-watch-clerk', name:'Harbor Watch Clerk Sela Marr', role:'Evidence registrar', appearance:'A tired watch clerk with a waterproof docket and ink-stained hands.', portraitUrl:NPC_GENERATED_PORTRAITS.watchClerkSela, perceptionDC:18, willDC:18,
          discoverySkills:[{skill:'society',dc:17,reveals:'Sela needs corroboration rather than a confession.'},{skill:'occultism',dc:18,reveals:'She fears the seals have been magically altered.'}],
          influenceSkills:[{skill:'society',dc:18,note:'Lay out a chain of evidence.'},{skill:'crafting',dc:18,note:'Demonstrate seal authenticity.'},{skill:'occultism',dc:18,note:'Explain the hidden countermark.'}],
          biases:['Values records that can be independently verified.'],weaknesses:['Wants to prevent a second cover-up.'],resistances:['Distrusts threats and unsupported claims.'],
          thresholds:[{points:2,rewardTitle:'Verified freight records',rewardDescription:'The watch authenticates the Diobel manifest and hands over a certified copy.',setsFlag:'s3_diobel_ship_named'},{points:4,rewardTitle:'Archive-backed case',rewardDescription:'The watch independently confirms the Alkenstar broker’s trail.',setsFlag:'s3_alkenstar_broker_traced'}]},
        { id:'inf-s3-freed-clerk', name:'Marek Pell', role:'Rescued freight clerk', appearance:'A pale dock worker clutching a wrapped hand.', portraitUrl:NPC_GENERATED_PORTRAITS.freightClerkMarek, perceptionDC:17, willDC:18,
          discoverySkills:[{skill:'medicine',dc:17,reveals:'Marek worries that his injured hand will leave him without work.'},{skill:'diplomacy',dc:18,reveals:'His family is afraid of reprisals.'}],
          influenceSkills:[{skill:'medicine',dc:17,note:'Treat the injury and explain the follow-up care.'},{skill:'diplomacy',dc:18,note:'Arrange secure relocation through the Lodge.'},{skill:'performance',dc:19,note:'Rehearse a calm, clear testimony with Marek.'}],
          biases:['Trusts people who protect workers first.'],weaknesses:['Needs credible reassurance for his family.'],resistances:['Refuses intimidation.'],
          thresholds:[{points:2,rewardTitle:'Protected witness',rewardDescription:'Marek agrees to testify under Society protection.',setsFlag:'s3_witness_protected'},{points:4,rewardTitle:'Survey freight identified',rewardDescription:'Marek confirms the northbound survey-stake shipments.',setsFlag:'s3_cairnlands_stakes_spotted'}]},
      ],
      nextNodeId: 'node-s3-downtime',
    },
    'node-s3-downtime': {
      id: 'node-s3-downtime',
      type: 'downtime',
      title: 'Grand Lodge Evening: Decoding the Pyrite Trail',
      location: 'Absalom · Grand Lodge of the Pathfinder Society',
      backdropUrl: grandLodgeHero,
      narration:
        'With Transfer House Four shuttered and the Alkenstar Ledger drying beside Skyreach’s hearths, your squad has a quiet evening to share a cup of spiced cider and reflect with the allies who helped crack Absalom’s Aspis ring.',
      nextNodeId: 'node-s3-debrief',
      nextLabel: 'Conclude Session 3 Debrief',
      vignettes: [
        {
          id: 'vig-s3-valsin',
          title: 'Iron & Ink in the War Room',
          npcId: 'npc-ambrus-valsin',
          npcName: 'Venture-Captain Ambrus Valsin',
          npcRole: 'Chamberlain of the Grand Lodge',
          location: 'Skyreach War Room',
          setup:
            'Ambrus Valsin pours two fingers of Chelish brandy beside the scorched Alkenstar Ledger, eyeing the bronze Aspis seals stacked in his evidence tray.',
          prompt:
            '“Three operations in Absalom, and you’ve dismantled an Aspis transfer house without losing a single agent. This conspiracy reaches all the way to Diobel and Alkenstar. Tell me plainly—are you ready to step out beyond Absalom’s walls?”',
          responses: [
            {
              id: 'dt-s3-valsin-ready',
              label: '“Point us at the road or the harbor, Captain—we finish what we start.”',
              tone: 'Resolute',
              reply:
                'Valsin raises his glass in quiet salute. “Good. Clear out Dalen’s Cairnlands survey problem first, then I’m signing your travel writs for Diobel.”',
              choice: {
                id: 's3_dt_valsin',
                value: 'ready_for_world',
                scope: 'character',
                summary: '{pc} pledged to follow the Starstone conspiracy beyond Absalom wherever it leads.',
                traits: ['resolute', 'bold'],
              },
            },
            {
              id: 'dt-s3-valsin-cautious',
              label: '“We’ll go—once every local stake in the Cairnlands is pulled up by the root.”',
              tone: 'Measured',
              reply:
                '“Spoken like a veteran,” Valsin nods. “Scout Dalen Korr already sent word from the Northern Watch-Road—he’ll need steady hands.”',
              choice: {
                id: 's3_dt_valsin',
                value: 'secure_home_first',
                scope: 'character',
                summary: '{pc} insisted on uprooting the Cairnlands brass stakes before departing Absalom.',
                traits: ['measured', 'protective'],
              },
            },
          ],
        },
        {
          id: 'vig-s3-dalen',
          title: 'Boots Muddy from the North Road',
          npcId: 'npc-dalen',
          npcName: 'Scout Dalen Korr',
          npcRole: 'Horizon Hunters Pathfinder',
          location: 'Grand Lodge Stables',
          setup:
            'Dalen Korr wipes road-grit off a notched shortbow, a grim expression crossing his face as he reads your copy of the Cairnlands freight bill.',
          prompt:
            '“Six brass survey stakes hauled past the Bonekeep turnoff… that explains why clockwork hounds tore up a pilgrim wagon at dusk yesterday. You’re coming up the Northern Watch-Road with me next, right?”',
          responses: [
            {
              id: 'dt-s3-dalen-in',
              label: '“Pack extra rations, Dalen—we ride north after three days’ preparations.”',
              tone: 'Loyal',
              reply:
                'Dalen’s tense shoulders drop into a grateful grin. “Knew I could count on you. Those hounds won’t know what hit ’em.”',
              choice: {
                id: 's3_dt_dalen',
                value: 'ride_north',
                scope: 'character',
                summary: '{pc} immediately promised Scout Dalen Korr to investigate the Northern Watch-Road.',
                traits: ['loyal'],
              },
            },
            {
              id: 'dt-s3-dalen-gear',
              label: '“Give us time at the Rune Forge to etch Vexen’s Striking rune first—then we hunt.”',
              tone: 'Practical',
              reply:
                'Dalen whistles low. “A fresh Striking rune against iron hounds? Now you’re talking my language!”',
              choice: {
                id: 's3_dt_dalen',
                value: 'forge_then_hunt',
                scope: 'character',
                summary: '{pc} planned to visit the Grand Lodge Rune Forge before heading into the Cairnlands.',
                traits: ['practical'],
              },
            },
          ],
        },
        {
          id: 'vig-s3-tessa',
          title: 'Pyrite Dust & First Age Stars',
          npcId: 'npc-tessa-vane',
          npcName: 'Archivist Tessa Vane',
          npcRole: 'Grand Archive Scholar',
          location: 'Scrolls Wing Reading Alcove',
          setup:
            'Tessa carefully presses charred pages of the Alkenstar Ledger between linen blotters, a silver magnifying glass gleaming in her hand.',
          prompt:
            '“Every single crate paid for in Alkenstar pyrite went either to a Cairnlands survey team or onto the ‘Gilded Barnacle’ in Diobel. Who has the coin—and the patience—to coordinate both?”',
          responses: [
            {
              id: 'dt-s3-tessa-cabal',
              label: '“Someone bigger than the Aspis Consortium. The split astrolabe is their real crest.”',
              tone: 'Perceptive',
              reply:
                'Tessa nods slowly, underlining the cracked astrolabe emblem in red ink. “Agreed. The Aspis are only hired shovels—we’re looking at a hidden cabal.”',
              choice: {
                id: 's3_dt_tessa',
                value: 'identified_cabal',
                scope: 'character',
                summary: '{pc} concluded the Aspis Consortium is merely hired muscle for a deeper split-astrolabe cabal.',
                traits: ['perceptive'],
              },
            },
            {
              id: 'dt-s3-tessa-protect',
              label: '“Keep those pages locked deep in Skyreach—and watch your own back, Tessa.”',
              tone: 'Protective',
              reply:
                'Tessa smiles warmly. “Master Sorrina already warded my study door. You just come back from the Cairnlands in one piece.”',
              choice: {
                id: 's3_dt_tessa',
                value: 'protect_tessa',
                scope: 'character',
                summary: '{pc} urged Archivist Tessa Vane to stay guarded as the cabal grows desperate.',
                traits: ['protective'],
              },
            },
          ],
        },
        {
          id: 'vig-s3-calisro',
          title: 'Tide Charts for Diobel',
          npcId: 'npc-calisro',
          npcName: 'Venture-Captain Calisro Benarry',
          npcRole: 'Horizon Hunters Faction Leader',
          location: 'Grand Lodge Harbor Gate',
          setup:
            'Calisro Benarry studies the name "Gilded Barnacle" scribbled on your harbor dispatch, tapping a thumb against her brass compass.',
          prompt:
            '“I know that salvage brig—ugly black hull, slick oyster-baron papers out of Diobel! Finish your Cairnlands sweep with Dalen, and I’ll have fast passage waiting to run her down!”',
          responses: [
            {
              id: 'dt-s3-calisro-deal',
              label: '“Keep the sails rigged, Captain—Act II starts the day we get back from the Watch-Road.”',
              tone: 'Eager',
              reply:
                'Calisro grins wide. “Fair winds till then, Pathfinders!”',
              choice: {
                id: 's3_dt_calisro',
                value: 'diobel_bound',
                scope: 'character',
                summary: '{pc} arranged with Calisro Benarry to sail for Diobel right after the Cairnlands sweep.',
                traits: ['adventurous'],
              },
            },
          ],
        },
      ],
    },

    'node-s3-debrief': {
      id: 'node-s3-debrief',
      type: 'debrief',
      title: 'Chronicle Complete: The Alkenstar Ledger',
      location: 'Grand Lodge of Absalom · Skyreach War Room',
      baseSummary:
        'Transfer House Four lies shuttered, Split-Astrolabe Overseer Vexen’s Absalom ring is broken, and the charred Alkenstar Ledger rests securely in the Grand Archive. Its columns expose two urgent fronts: corrupted brass survey stakes newly planted along the Northern Cairnlands Watch-Road, and the coastal salvage brig "Gilded Barnacle" hauling an Azlanti tuning prism out of Diobel.',
      xpAward: 1000,
      goldAwardPerPc: 16,
      reputationAward: 4,
      factionAffected: 'Grand Archive',
      nextArcTeaser:
        'With 1,000 XP earned, advance your squad to Level 4 and visit the Grand Lodge Rune Forge to etch your new Striking Rune—then ride north with Scout Dalen Korr in Session 4: Wolves of the Cairnlands!',
    },
};
