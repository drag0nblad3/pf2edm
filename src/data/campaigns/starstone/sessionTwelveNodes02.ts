import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S12_ANTIQUITIES_VAULT_ENCOUNTER,
  S12_ENVOY_PAVILION_CLIMAX_ENCOUNTER,
} from './sessionTwelveEncounters';

const embassyVaultMap = FUTURE_SESSION_BATTLEMAPS.embassyVaultMap;
const alkenstarGalaMap = FUTURE_SESSION_BATTLEMAPS.alkenstarGalaMap;

export const nodes: Record<string, SessionNode> = {
  // 4B. MAJOR ALTERNATE ROUTE: OSZKAR VENN'S BACKROOM FOLIO SWAP (Bypasses Backstage & Vault Fights · 140 XP!)
  'node-s12-envoy-backroom-swap': {
    id: 'node-s12-envoy-backroom-swap',
    type: 'exploration',
    title: 'Alternate Heist: Oszkar Venn’s Backroom Folio Swap',
    location: 'Alkenstar · Quantium Embassy Private Dumbwaiter & Rear Vault Pantry',
    backdropUrl: embassyVaultMap,
    narration:
      'While Envoy Vaelor’s backstage assassins and his planar Imentesh guardian watch the main gilded gallery doors, Oszkar Venn’s brass dumbwaiter key lets your squad slip straight up the mahogany pantry shaft behind the Antiquities Vault! Through a hinged velvet inspection panel sit the three stolen Scrolls-School folios—just waiting to be swapped for weighted dummy volumes before you ambush Vaelor atop his rooftop sky-barge!',
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten quiet minutes inside the silk-lined pantry shaft while the auctioneer calls Lot Eleven downstairs.',
    minHotspotsRequired: 1,
    minHotspotsHint: 'Complete at least one velvet-gloved swap or ledger grab inside the rear vault pantry before climbing to the rooftop pavilion.',
    derivedFlags: [
      {
        requiresAll: ['s12_venn_blackmailed'],
        setsFlag: 's12_antiquities_vault_won',
      },
      {
        requiresAll: ['s12_venn_blackmailed'],
        setsFlag: 's12_backstage_ambush_won',
      },
    ],
    hotspots: [
      {
        id: 'hs-s12-folio-sleight-swap',
        label: 'Swap Weighted Dummy Volumes Into Vaelor’s Velvet Display Cradle (Thievery)',
        description: 'Lift the three stolen Scrolls-School folios cleanly through the rear inspection shutter without tripping the pressure-counterweight wired to the Imentesh guardian.',
        skill: 'thievery',
        dc: 26,
        alternateLore: { names: ['Pathfinder Society', 'Underworld'], dc: 24 },
        setFlagOnSuccess: 's12_dax_perimeter_held',
        lootFound: {
          name: 'Aeon Stone (Flickering) & Venn’s Confiscated Consignment Pouch',
          gpValue: 1200,
          description: 'Lifted straight off the vault’s rear ward-rail during the bloodless backroom swap.',
          equipmentSourceId: 'equipment:4VZeiIiJl13Bhyxo',
        },
        outcomes: {
          criticalSuccess:
            'Silky perfection! All three authentic Scrolls-School folios slide into Master Kreighton’s satchel while the pressure counterweight never twitches—AND your note to Inspector Dax stalls Vaelor’s sky-barge moorings above (+2 Initiative in the Rooftop Climax)!',
          success:
            'Clean switch! You reclaim the genuine Scrolls-School folios straight out from under the Imentesh’s nose and signal Inspector Dax to lock the rooftop moorings (+2 Initiative)!',
          failure:
            'The brass latch squeaks softly—forcing you to grab the folios and bolt up the servants’ stair before the vault monitor notices!',
        },
      },
      {
        id: 'hs-s12-venn-lira-receipt',
        label: 'Burn Oszkar Venn’s Remaining Absalom Debt-Bonds & Copy His Osirian Manifest (Society)',
        description: 'Torch the last extortion contracts Venn tried to smuggle out of Absalom while copying his Sphinx River shipping bill.',
        skill: 'society',
        dc: 25,
        alternateLore: { names: ['Mercantile', 'Absalom'], dc: 23 },
        setFlagOnSuccess: 's12_vaelor_unmasked',
        noticesSeedId: 'seed-s12-osirion-spire',
        outcomes: {
          success:
            'The last of Venn’s dirty Absalom ledgers curl into ash—leaving Dalen and Lira Korr’s neighborhood free forever—while Venn’s shipping bill exposes Vaelor’s exact rooftop escape timing!',
          failure:
            'You pocket the shipping bill quickly before climbing toward the moonlit rooftop pavilion.',
        },
      },
    ],
    nextNodeId: 'node-s12-envoy-pavilion-climax',
    nextLabel: 'Burst Out Onto the Rooftop Sky-Pavilion With the Real Folios!',
  },

  // 5. FIGHT 2: ANTIQUITIES VAULT (Moderate 80 XP · 2 Foes: Large Imentesh Monitor + Ghost Mage)
  'node-s12-antiquities-vault-fight': {
    id: 'node-s12-antiquities-vault-fight',
    type: 'combat',
    title: 'The Quantium Vault: Planar Monitor & Spectral Archivist',
    location: 'Alkenstar · Quantium Embassy Antiquities Vault',
    encounter: S12_ANTIQUITIES_VAULT_ENCOUNTER,
    victoryFlag: 's12_antiquities_vault_won',
    victoryNarration:
      'The serpentine Imentesh planar monitor slips back through its shattered emerald ward as the spectral Nexian Ghost Mage scatters into harmless mist! Inside the vault’s display cradle sits an empty velvet recess—Envoy Vaelor already grabbed the three stolen Scrolls-School folios and bolted up the spiral staircase toward his rooftop sky-barge!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes to bind wounds and Refocus while Inspector Dax’s commotion delays the sky-barge moorings above!',
    nextNodeId: 'node-s12-envoy-pavilion-climax',
  },

  // 6. FIGHT 3: EMBASSY ROOFTOP PAVILION CLIMAX (Severe 120 XP · 3 Foes · ACT III FINALE!)
  'node-s12-envoy-pavilion-climax': {
    id: 'node-s12-envoy-pavilion-climax',
    type: 'combat',
    title: 'Act III Finale: Envoy Vaelor’s Sky-Pavilion',
    location: 'Alkenstar · Embassy Row Rooftop Pavilion',
    encounter: S12_ENVOY_PAVILION_CLIMAX_ENCOUNTER,
    victoryFlag: 's12_envoy_climax_won',
    victoryNarration:
      'With a shattering flourish, Envoy Vaelor’s staff clatters across the marble parapet as the Young Mirage Dragon banks away into the night sky and his masked Mirror Seer surrenders amid broken ward-glass! Across the rooftop pavilion lie all three stolen Scrolls-School folios—intact down to their wax ribbons—alongside a gilded chart pinpointing the Split-Astrolabe’s next great target: the Sothis Resonance Spire along Osirion’s Sphinx River!',
    noticesSeedOnVictoryId: 'seed-s12-osirion-spire',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s12-act3-resolution',
  },

  // 7. ACT III CLOSING PROTOCOL & ACT IV OSIRION HANDOFF!
  'node-s12-act3-resolution': {
    id: 'node-s12-act3-resolution',
    type: 'conversation',
    title: 'Act III Closing Protocol: The Road to Sothis',
    location: 'Alkenstar · Embassy Row Rooftop Overlook',
    backdropUrl: embassyVaultMap,
    npcId: 'npc-kreighton',
    introNarration:
      'Lanterns glow across Alkenstar’s canyon skyline as Master Kreighton Shaine gently cradles the three recovered Scrolls-School folios, Venture-Captain Stella Fane escorts a thoroughly humbled Envoy Vaelor toward Shieldmarshal custody, and Master Artificer Bruga Flintgear claps dust off his gauntlets with a triumphant roar. Act III—Dust, Gears & Dead Magic—is won!',
    startTurnId: 'turn-s12-res-open',
    returnNodeId: 'node-s12-downtime',
    nextNodeId: 'node-s12-downtime',
    turns: {
      'turn-s12-res-open': {
        id: 'turn-s12-res-open',
        speakerName: 'Master Kreighton Shaine',
        speakerRole: 'Master of Scrolls · Pathfinder Society',
        text:
          '“Magnificent work, Pathfinders! You cleared the Grand Gunworks, saved Master Bruga’s dampener atop the Smogstack Express, silenced the Canyon of the Silent Sun, and outplayed Quantium’s own Envoy beneath Alkenstar’s chandeliers! And look at what these three recovered Scrolls-School folios reveal: an ancient Azlanti-Osirian listening spire waiting along the Sphinx River in Sothis! Before we book passage for Act IV, how shall we close our Alkenstar dossier?”',
        options: [
          {
            id: 'opt-s12-res-diplomatic-accord',
            label: '“Leverage Vaelor’s confession to forge a formal Alkenstar–Grand Archive pact—and send advance charts straight to Venture-Captain Norden Balentiir in Sothis!”',
            tone: 'Grand Archive Accord',
            setsFlag: 's12_osirion_advance_dispatch',
            noticesSeedId: 'seed-s12-osirion-spire',
            concludesConversation: true,
            choice: {
              id: 's12_act3_closing',
              value: 'archive_dispatch_sothis',
              scope: 'party',
              summary: 'Shared the recovered Scrolls-School folios and Vaelor’s confession with Alkenstar and dispatched Osirian spire charts ahead to Venture-Captain Norden Balentiir.',
              traits: ['diplomatic', 'scholarly'],
              dmHook: 'Arms Venture-Captain Norden Balentiir with early Osirian scholarship for Session 13 (The Sothis Resonance Spire)!',
            },
            outcomes: {
              success:
                'Kreighton Shaine beams with pride and seals the swift-bird scroll case. “Norden Balentiir will have Sothis’s finest scholars waiting on the Sphinx River docks when your ship arrives!”',
            },
          },
          {
            id: 'opt-s12-res-alkenstar-armory',
            label: '“Split Vaelor’s seized syndicate assets between Master Bruga’s forge and Alkenstar’s Shieldmarshals to fortify the Mana Wastes permanently!”',
            tone: 'Grand Duchy Alliance',
            setsFlag: 's12_alkenstar_pact_sealed',
            noticesSeedId: 'seed-s12-osirion-spire',
            concludesConversation: true,
            choice: {
              id: 's12_act3_closing',
              value: 'fortify_alkenstar',
              scope: 'party',
              summary: 'Turned Envoy Vaelor’s seized assets over to Master Bruga Flintgear and Alkenstar’s Shieldmarshals, winning lifelong Grand Duchy allies.',
              traits: ['protective', 'honorable'],
              dmHook: 'Secures dwarven anti-resonance engineering support and Alkenstar supply backing heading into Act IV!',
            },
            outcomes: {
              success:
                'Master Bruga pumps a fist into the night air while Stella Fane salutes crisply. “Alkenstar remembers its friends—when you reach Osirion, you’ll carry the finest dwarven steel in the Inner Sea!”',
            },
          },
        ],
      },
    },
  },

  // 8. DOWNTIME: SIX DAYS CELEBRATING IN ALKENSTAR BEFORE SAILING TO OSIRION
  'node-s12-downtime': {
    id: 'node-s12-downtime',
    type: 'downtime',
    title: 'Farewell to the City of Smog: Six Days Before Osirion',
    location: 'Alkenstar · Sky-Bazaar & Grand Lodge Staging Loft',
    backdropUrl: alkenstarGalaMap,
    narration:
      'Six celebratory days of rune-etching, gala gossip, and packing desert linen for the voyage up the Sphinx River close out Act III as your squad ascends to Level 11.',
    nextNodeId: 'node-s12-debrief',
    nextLabel: 'Conclude Act III & Advance to Level 11!',
    vignettes: [
      {
        id: 'vig-s12-kreighton',
        title: 'Ink & Sun-Gold',
        npcId: 'npc-kreighton',
        npcName: 'Master Kreighton Shaine',
        npcRole: 'Master of Scrolls · Pathfinder Society',
        location: 'Sky-Bazaar Bookbinder’s Balcony',
        setup:
          'Master Kreighton Shaine spreads the three rescued Scrolls-School folios beside an illuminated map of Sothis and the golden Sphinx River.',
        prompt:
          '“Level 11 Pathfinders! When you first took your Confirmation oath in Absalom, who could have imagined you’d outwit a Nexian Envoy, silence an Azlanti desert obelisk, and stare down dragons on your way to Osirion? What drives your character forward into Act IV?”',
        responses: [
          {
            id: 'dt-s12-kreighton-truth',
            label: '“Uncovering the truth of why the First Age Azlanti built these listening spires before the Starstone fell.”',
            tone: 'Curious',
            reply:
              'Kreighton’s eyes sparkle warmly. “Ah—the heart of a true chronicler! Osirion’s sands have waited ten thousand years for questions like yours.”',
            choice: {
              id: 's12_dt_act4_drive',
              value: 'seek_first_age_truth',
              scope: 'character',
              summary: '{pc} told Master Kreighton Shaine they were eager to uncover the true First Age purpose behind the Starstone listening spires in Act IV.',
              traits: ['scholarly', 'curious'],
            },
          },
          {
            id: 'dt-s12-kreighton-shield',
            label: '“Stopping the Split-Astrolabe before they turn another city or canyon into a weapon.”',
            tone: 'Steadfast',
            reply:
              'Kreighton closes the folio gently and nods. “Then every soul from Absalom to Sothis sleeps safer because your Wayfinder is on the road.”',
            choice: {
              id: 's12_dt_act4_drive',
              value: 'stop_the_cabal',
              scope: 'character',
              summary: '{pc} pledged to Master Kreighton Shaine to dismantle the Split-Astrolabe’s Osirian spire before it can endanger the Inner Sea.',
              traits: ['protective', 'resolute'],
            },
          },
        ],
      },
      {
        id: 'vig-s12-stella',
        title: 'One Last Toast Over the Canyon',
        npcId: 'npc-stella-fane',
        npcName: 'Venture-Captain Stella Fane',
        npcRole: 'Pathfinder Society Alkenstar Liaison',
        location: 'Skyside Foundry Overlook',
        setup:
          'Venture-Captain Stella Fane and Master Bruga Flintgear lift twin brass flasks overlooking the glowing towers of Alkenstar.',
        prompt:
          '“You came into our smog-choked city as Level 8 newcomers and you’re leaving as Level 11 legends of the Grand Duchy. Don’t forget us when you’re sailing down the Sphinx River!”',
        responses: [
          {
            id: 'dt-s12-stella-toast',
            label: '“Alkenstar’s grit made us stronger—we’ll carry Bruga’s craft and your lessons all the way to Sothis!”',
            tone: 'Warm',
            reply:
              'Stella laughs and clinks flasks with Bruga. “Fair winds and dry powder, Pathfinders—until our trails cross again!”',
            choice: {
              id: 's12_dt_stella_farewell',
              value: 'alkenstar_bonds',
              scope: 'character',
              summary: '{pc} raised a warm farewell toast to Venture-Captain Stella Fane and Master Bruga Flintgear at the close of Act III.',
              traits: ['warm', 'loyal'],
            },
          },
        ],
      },
    ],
  },

  // 9. DEBRIEF (500 XP → ADVANCES SQUAD TO LEVEL 11 · ACT III FINALE COMPLETE!)
  'node-s12-debrief': {
    id: 'node-s12-debrief',
    type: 'debrief',
    title: 'Session 12 Complete: The Brass Auction of Quantium’s Envoy',
    location: 'Alkenstar · Sky-Bazaar & Embassy Row',
    baseSummary:
      'Closing Act III in high style, your squad worked the gilded floor of Alkenstar’s Brass Auction alongside Master Kreighton Shaine, cracked Quantium’s emerald chime-lock, breached the Quantium Antiquities Vault past a Large Imentesh monitor and spectral Ghost Mage, and defeated Envoy Vaelor, a Young Mirage Dragon, and his Mirror Seer atop the Embassy Sky-Pavilion—reclaiming all three stolen Scrolls-School folios and locking in the coordinates of Osirion’s Sothis Resonance Spire!',
    xpAward: 500,
    goldAwardPerPc: 240,
    reputationAward: 2,
    factionAffected: 'Grand Archive',
    nextArcTeaser:
      'Act III Complete! With 500 XP earned, your squad advances to Level 11—ready to sail up the Sphinx River into Act IV · Sands of the First Age (Session 13: The Sothis Resonance Spire)!',
  },
};
