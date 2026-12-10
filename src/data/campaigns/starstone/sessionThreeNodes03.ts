import { nodes as continuation } from './sessionThreeNodes03Continuation';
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
        { id: 'hs-s3-copy-ward', label: 'Trace the occult countermark', description: 'The margins contain a cipher hidden in harmonic symbols.', checkAction: 'decipher-writing', timeMinutes: 1, skill: 'occultism', dc: 18, setFlagOnSuccess: 's3_alkenstar_broker_traced', outcomes: { success: 'The cipher identifies the Alkenstar intermediary.', failure: 'The mark remains ambiguous.' } },
        { id: 'hs-s3-copy-medicine', label: 'Record the rescued clerk’s injuries', description: 'Document the chemical exposure without making the witness relive it.', skill: 'medicine', dc: 17, setFlagOnSuccess: 's3_witness_care', outcomes: { success: 'A clean medical record corroborates the witnesses’ account.', failure: 'The injuries need examination at the Lodge.' } },
      ],
      nextNodeId: 'node-s3-witness-hearing',
      nextLabel: 'Present the evidence to the harbor watch',
    },
    'node-s3-witness-hearing': {
      id: 'node-s3-witness-hearing',
      xpReward:80,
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
    ...continuation,
};
