import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S14_CANOPIC_CISTERN_ENCOUNTER,
  S14_SCARAB_GALLERY_ENCOUNTER,
  S14_BURIED_COURT_ENCOUNTER,
} from './sessionFourteenEncounters';

const watiTombMap = FUTURE_SESSION_BATTLEMAPS.watiTombMap;
const watiCryptSanctumMap = FUTURE_SESSION_BATTLEMAPS.watiCryptSanctumMap;
const canopicCisternMap = FUTURE_SESSION_BATTLEMAPS.canopicCisternMap;

export const nodes: Record<string, SessionNode> = {
  // 1. BRIEFING: ARCHIVIST TESSA VANE AT THE NECROPOLIS OF WATI
  'node-s14-tessa-wati-briefing': {
    id: 'node-s14-tessa-wati-briefing',
    type: 'conversation',
    title: 'Voices Beneath the Sand: Archivist Tessa Vane in Wati',
    location: 'Osirion · Necropolis of Wati Outer Gate',
    backdropUrl: watiTombMap,
    npcId: 'npc-tessa-vane',
    introNarration:
      'Cool twilight sweeps across the carved sandstone mausoleums of Wati’s Half-Dead City as Archivist Tessa Vane—her Absalom scholar’s satchel dusted with desert ochre and twin turquoise lanterns swinging from her belt—waves you beneath an ancient scarab-carved archway humming with faint musical resonance.',
    startTurnId: 'turn-s14-brief-open',
    returnNodeId: 'node-s14-tomb-hub',
    nextNodeId: 'node-s14-tomb-hub',
    restAvailability: 'full',
    restReason: 'The Pharasmin ward-camp outside the Necropolis gate is calm—prepare Level 12 spells and vitality wards before descending.',
    turns: {
      'turn-s14-brief-open': {
        id: 'turn-s14-brief-open',
        speakerName: 'Archivist Tessa Vane',
        speakerRole: 'Grand Archive Specialist · Pathfinder Society',
        text:
          '“Look at you four—from freshly minted Absalom initiates to Level 12 veterans of the Inner Sea! I’m so glad you made it downriver from Sothis. Hidden beneath this sealed courtyard lies the Tomb of the Singing Scarab, an acoustic pharaonic crypt built by Sage-Pharaoh Akhet-Ra—an ancient scholar who actually lived through Earthfall! Split-Astrolabe agents slipped in two days ago to bind his spirit, and inside his sanctum rests a First Age counter-harmonic tuning relic we desperately need before they align the Pharaoh’s Mirror!”',
        isTopicHub: true,
        hubPrompt: 'Coordinate acoustic tomb preparations with Archivist Tessa Vane:',
        options: [
          {
            id: 'opt-s14-brief-s13-link',
            label: 'Sync Sothis Spire’s early-warning acoustics with Tessa’s scarab rubbings (Arcana)',
            topicTag: 'Session 13 Payoff',
            requiresAnyFlag: ['s13_spire_archive_linked', 's13_spire_climax_won'],
            stayOnTurn: true,
            skill: 'arcana',
            dc: 28,
            setsFlag: 's14_tessa_acoustic_chart',
            outcomes: {
              criticalSuccess:
                'Brilliant synergy! Tessa plots every echoing blind-spot in the eastern Scarab Gallery—its undead choir will start Off-Guard on Round 1!',
              success:
                'Matching Sothis’s frequency maps the gallery’s acoustic dead-zones cleanly (enemies start Off-Guard on Round 1 in the Scarab Gallery).',
              failure:
                'Subterranean sandstone dampens the upper frequency bands until you step inside.',
            },
          },
          {
            id: 'opt-s14-brief-absalom-seal',
            label: 'Recall your Absalom archive work with Tessa to prepare Pharaonic Funerary Seals (Religion)',
            topicTag: 'Act I Bond',
            requiresAnyFlag: ['tessa_scholar_bond', 'tessa_vault_key', 's2_cellar_climax_won'],
            stayOnTurn: true,
            skill: 'religion',
            dc: 27,
            setsFlag: 's14_tessa_funerary_seal',
            outcomes: {
              success:
                'Tessa beams and presses an ivory Pharasmin-Osirian greeting cartouche into your palm! It will ease negotiations with the Buried Court—and give +2 Initiative if battle breaks out there!',
              failure:
                'The oldest First Dynasty honorifics are tricky, though Tessa still lends you her wax seal.',
            },
          },
          {
            id: 'opt-s14-brief-descend',
            label: 'Light your lanterns and descend into the Tomb of the Singing Scarab.',
            concludesConversation: true,
            outcomes: {
              success:
                'Tessa lifts her turquoise lamp. “Explore at least two of the outer acoustic wings to recover the Hymn of the Golden Scarab before we unlock Akhet-Ra’s inner sanctum!”',
            },
          },
        ],
      },
    },
  },

  // 2. OPEN TOMB DELVE HUB (3 Acoustic Wings · Pick 2–3 before the Singing Scarab Sanctum)
  'node-s14-tomb-hub': {
    id: 'node-s14-tomb-hub',
    type: 'hub',
    title: 'Tomb of the Singing Scarab: The Acoustic Vestibule',
    location: 'Wati Necropolis · Outer Resonance Vestibule',
    backdropUrl: watiTombMap,
    narration:
      'Three echoing sandstone corridors radiate from the domed scarab vestibule, each carrying a different verse of Sage-Pharaoh Akhet-Ra’s pre-Earthfall hymn—and guarding relics that will steady your squad before confronting the bound Lich inside the inner sanctum. Explore at least two wings before approaching the Singing Scarab Door!',
    maxTimeSegments: 3,
    minTimeSegmentsRequired: 2,
    segmentMinutes: 45,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'The central vestibule is quiet beneath Tessa’s ward-lantern—take up to 20 minutes between tomb wings to Treat Wounds and Refocus.',
    climaxNodeId: 'node-s14-scarab-melody-gate',
    climaxLabel: 'Approach the Sealed Singing Scarab Door',
    leads: [
      {
        id: 'lead-s14-canopic-cistern',
        title: 'Western Wing · Hall of the Canopic Cistern',
        location: 'Sunken Embalming Vault',
        category: 'Optional Combat',
        description:
          'Translucent amber resin bubbles inside the ancient embalming basin where a Gargantuan Carnivorous Blob guards the first verse plaque.',
        targetNodeId: 'node-s14-canopic-cistern-explore',
        timeCostSegments: 1,
        optional: true,
      },
      {
        id: 'lead-s14-scarab-gallery',
        title: 'Eastern Wing · Gallery of the Chanting Scarabs',
        location: 'Eastern Resonance Hall',
        category: 'Investigation',
        description:
          'Six bound undead sentinels—a Ghost Mage, twin Mummy Pharaohs, and three Greater Herexens—march beneath gilded scarab chimes holding the second verse.',
        targetNodeId: 'node-s14-scarab-gallery-explore',
        timeCostSegments: 1,
      },
      {
        id: 'lead-s14-buried-court',
        title: 'Northern Wing · Antechamber of the Buried Court',
        location: 'Royal Pharaonic Court',
        category: 'Investigation',
        description:
          'Ancient Unrisen viziers stand solemn watch over the final verse—can be appeased peacefully with true funerary rites or challenged in combat.',
        targetNodeId: 'node-s14-buried-court-explore',
        timeCostSegments: 1,
      },
    ],
  },

  // 3A. WESTERN WING: CANOPIC CISTERN EXPLORATION + SOLO GARGANTUAN OOZE FIGHT
  'node-s14-canopic-cistern-explore': {
    id: 'node-s14-canopic-cistern-explore',
    type: 'exploration',
    title: 'Western Wing: Rim of the Canopic Cistern',
    location: 'Wati Necropolis · Alchemical Embalming Vault',
    backdropUrl: canopicCisternMap,
    narration:
      'Sharp scents of cedar oil, natron, and caustic acid waft from a broad sunken embalming basin. Something colossal—and silently hungry—sloshes behind the far canopic pillars!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    nextNodeId: 'node-s14-canopic-cistern-fight',
    nextLabel: 'Step Onto the Cistern Flagstones',
    hotspots: [
      {
        id: 'hs-s14-cistern-resin',
        exclusiveGroup: 's14-cistern-prep',
        label: 'Trace the Caustic Resin Sluice & Spot the Ooze’s Coiled Mass (Crafting)',
        description:
          'Analyze the dissolved gold filigree along the stone gutter to anticipate where the Carnivorous Blob will surge.',
        skill: 'crafting',
        dc: 28,
        setFlagOnSuccess: 's14_cistern_resin_read',
        outcomes: {
          success:
            'Spot on! You catch the pulsing outline coiled around the far bronze drain—giving your squad +2 Initiative and revealing the first two hymn notes: Ankh, then Sun!',
          failure:
            'Thick amber fog obscures the basin’s far edge until the flagstones quiver underfoot.',
        },
      },
      {
        id: 'hs-s14-cistern-magic',
        exclusiveGroup: 's14-cistern-prep',
        label: 'Probe the Embalming Fog with Divination Magic (See the Unseen, Clairvoyance, or Detect Magic)',
        description:
          'Cut straight through the stinging alchemical haze to locate the Gargantuan ooze and read the submerged wall stele.',
        utilitySpell: { names: ['See the Unseen', 'Clairvoyance', 'Detect Magic', 'Darkvision'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's14_cistern_resin_read',
        outcomes: {
          success:
            'The amber mass lights up cleanly across the basin (+2 Initiative)—and the wall stele clearly opens the hymn with Ankh → Sun!',
        },
      },
    ],
  },

  'node-s14-canopic-cistern-fight': {
    id: 'node-s14-canopic-cistern-fight',
    type: 'combat',
    title: 'The Canopic Cistern: Primordial Embalming Blob',
    location: 'Wati Necropolis · Alchemical Embalming Vault',
    encounter: S14_CANOPIC_CISTERN_ENCOUNTER,
    victoryFlag: 's14_canopic_cistern_cleared',
    victoryNarration:
      'With a final hissing sigh, the Gargantuan Carnivorous Blob collapses into inert golden natron—exposing the carved bronze First Verse tablet along the cistern wall (“Begin on Ankh, climb to Sun”)!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    nextNodeId: 'node-s14-tomb-hub',
  },

  // 3B. EASTERN WING: SCARAB GALLERY EXPLORATION + 6-FOE PURE UNDEAD FIGHT
  'node-s14-scarab-gallery-explore': {
    id: 'node-s14-scarab-gallery-explore',
    type: 'exploration',
    title: 'Eastern Wing: Threshold of the Chanting Scarabs',
    location: 'Wati Necropolis · Eastern Resonance Hall',
    backdropUrl: watiTombMap,
    narration:
      'Hollow chants reverberate from bronze scarab chimes hung along the eastern gallery. Six restless undead sentinels pace beneath the arches, stirred by the Split-Astrolabe’s recent intrusion!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    nextNodeId: 'node-s14-scarab-gallery-fight',
    nextLabel: 'Enter the Gallery of the Chanting Scarabs',
    hotspots: [
      {
        id: 'hs-s14-gallery-chimes',
        label: 'Transcribe the Second Verse From the Hanging Bronze Scarabs (Occultism)',
        description:
          'Listen closely to the echoing chime intervals drifting out of the gallery archway.',
        skill: 'occultism',
        dc: 28,
        setFlagOnSuccess: 's14_scarab_verse_two_known',
        outcomes: {
          success:
            'Crystal clear! The middle cadence dips through Scarab and flows to River before returning home to Sun!',
          failure:
            'Layered ghostly moans drown out the subtle overtones until the gallery is cleared.',
        },
      },
    ],
  },

  'node-s14-scarab-gallery-fight': {
    id: 'node-s14-scarab-gallery-fight',
    type: 'combat',
    title: 'Gallery of the Chanting Scarabs: The Awakened Choir',
    location: 'Wati Necropolis · Eastern Resonance Hall',
    encounter: S14_SCARAB_GALLERY_ENCOUNTER,
    victoryFlag: 's14_scarab_gallery_cleared',
    victoryNarration:
      'Silence settles softly across the sandstone hall as the last Mummy Pharaoh crumbles to gilded dust and the spectral Ghost Mage dissipates! Above the eastern altar gleams the clear Second Verse cartouche (“Sound Scarab, pass through River, and resolve upon Sun”)!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    nextNodeId: 'node-s14-tomb-hub',
  },

  // 3C. NORTHERN WING: ANTECHAMBER OF THE BURIED COURT (BYPASSABLE VIA FUNERARY RITES!)
  'node-s14-buried-court-explore': {
    id: 'node-s14-buried-court-explore',
    type: 'exploration',
    title: 'Northern Wing: Antechamber of the Buried Court',
    location: 'Wati Necropolis · Royal Pharaonic Court',
    backdropUrl: watiCryptSanctumMap,
    narration:
      'Turquoise flame illuminates a solemn sandstone hall where two ancient Unrisen viziers and a spectral court scribe stand rigid before an offering altar. They have not yet raised their blades—honor Osirion’s First Dynasty funerary rites cleanly and they may let you pass in peace!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    nextNodeId: 'node-s14-buried-court-fight',
    nextLabel: 'Step Across the Buried Court Threshold',
    hotspots: [
      {
        id: 'hs-s14-court-rites',
        exclusiveGroup: 's14-court-appease',
        label: 'Perform the Ancient First Dynasty Funerary Salutation (Religion)',
        description:
          'Offer traditional Osirian respects to Sage-Pharaoh Akhet-Ra’s court and declare you came to break the cabal’s profane binding.',
        skill: 'religion',
        dc: 29,
        setFlagOnSuccess: 's14_buried_court_appeased',
        lootFound: {
          name: 'Striking (Greater)',
          gpValue: 1065,
          description: 'Sun-steel Greater Striking runestone freely bestowed by the appeased royal viziers.',
          equipmentSourceId: 'equipment:KCQRFvUgbyclvOGi',
        },
        outcomes: {
          criticalSuccess:
            'Profound reverence! Both Unrisen viziers kneel as the Ghost Mage opens the offering chest—granting you a Greater Striking rune, peaceful passage past the Buried Court, and +2 Initiative in the Inner Sanctum!',
          success:
            'The ancient viziers lower their staves in stately salute, granting you peaceful passage past the Buried Court, a Greater Striking rune, and whispered sanctum directions (+2 Initiative in the Climax)!',
          failure:
            'A mispronounced Old Osiriani honorific draws sharp turquoise sparks from the viziers’ eyes—brace for combat!',
        },
      },
      {
        id: 'hs-s14-court-rites-magic',
        exclusiveGroup: 's14-court-appease',
        label: 'Speak Directly to the Ancient Court with Magic (Talking Corpse, Truespeech, Calm, or Cleanse Affliction)',
        description:
          'Address the First Dynasty spirits in flawless Old Osiriani or soothe the cabal’s discordant agitation cleanly.',
        utilitySpell: { names: ['Talking Corpse', 'Truespeech', 'Calm', 'Cleanse Affliction'], minRank: 3, minutes: 1 },
        setFlagOnSuccess: 's14_buried_court_appeased',
        lootFound: {
          name: 'Striking (Greater)',
          gpValue: 1065,
          description: 'Sun-steel Greater Striking runestone freely bestowed by the appeased royal viziers.',
          equipmentSourceId: 'equipment:KCQRFvUgbyclvOGi',
        },
        outcomes: {
          success:
            'Every archaic syllable rings true! The Buried Court bows in relief, presenting a Greater Striking rune and parting peacefully to guide you toward Akhet-Ra’s Sanctum (+2 Initiative in the Climax)!',
        },
      },
    ],
  },

  'node-s14-buried-court-fight': {
    id: 'node-s14-buried-court-fight',
    type: 'combat',
    title: 'Antechamber of the Buried Court: Royal Tomb Watch',
    location: 'Wati Necropolis · Northern Pharaonic Court',
    encounter: S14_BURIED_COURT_ENCOUNTER,
    victoryFlag: 's14_buried_court_cleared',
    victoryNarration:
      'The last Unrisen vizier falls silent beneath the flickering turquoise braziers, leaving the offering chest unguarded and the engraved royal seal intact for Archivist Tessa Vane!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    nextNodeId: 'node-s14-tomb-hub',
  },
};
