import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S19_NAVE_CHOIR_ENCOUNTER,
  S19_RESONANT_GALLERY_ENCOUNTER,
  S19_CABAL_VANGUARD_ENCOUNTER,
} from './sessionNineteenEncounters';

/**
 * Act V · Session 19 Nodes (Part 1: Kreighton Briefing through Fight 3)
 */

const azlantChoirMap = FUTURE_SESSION_BATTLEMAPS.azlantChoirMap;
// TODO(act5-art): swap to glassChoirGalleryMap once generated
const glassChoirGalleryMap = FUTURE_SESSION_BATTLEMAPS.glassChoirGalleryMap;

export const nodes: Record<string, SessionNode> = {
  // 1. MASTER KREIGHTON SHAINE'S FIELD BRIEFING AT THE SUNKEN ATOLL
  'node-s19-atoll-dive-briefing': {
    id: 'node-s19-atoll-dive-briefing',
    type: 'conversation',
    title: 'Sunken Bells of the Atoll: Kreighton Shaine’s Field Briefing',
    location: 'Ruins of Azlant · Sunken Atoll Air-Lock Vestibule',
    backdropUrl: azlantChoirMap,
    npcId: 'npc-kreighton',
    introNarration:
      'Descending through fifty fathoms of shimmering reef-light inside Calisro’s warded diving bells, your squad steps onto dry sapphire mosaic inside a breathtaking air-domed cathedral of singing crystal! Master Kreighton Shaine—elven Master of Scrolls, sleeves already rolled up beside Archivist Tessa Vane—presses his palm to a vibrating glass pillar as distant bronze footsteps echo deeper within the sanctuary.',
    startTurnId: 'turn-s19-brief-open',
    returnNodeId: 'node-s19-nave-choir-fight',
    nextNodeId: 'node-s19-nave-choir-fight',
    restAvailability: 'full',
    restReason: 'The air-lock vestibule is sealed behind solid First Age wards—complete Level 15 Daily Preparations before entering the Crystalline Nave!',
    turns: {
      'turn-s19-brief-open': {
        id: 'turn-s19-brief-open',
        speakerName: 'Master Kreighton Shaine',
        speakerRole: 'Master of Scrolls · Pathfinder Society',
        text:
          '“Listen to that overtone, Pathfinders—every arch in this submerged cathedral is tuned like a giant harp! And we’re not alone: a Split-Astrolabe breach team slipped in ahead of us through a fractured side-apse, racing straight for the *Prime Harmonic Cipher*. Between us and the Cipher stand bound celestial choir-wardens, the Resonant Gallery of Six Elements, and that Cabal siphon squad. Before we step into the nave, what insight are we bringing to bear?”',
        isTopicHub: true,
        hubPrompt: 'Review cathedral harmonics and flanking routes with Master Kreighton Shaine and Archivist Tessa Vane:',
        options: [
          {
            id: 'opt-s19-brief-failsafe-chord',
            label: 'Rehearse Talmandor’s Failsafe harmony to calm the Gallery of Six Elements peacefully (Performance)',
            topicTag: 'Session 18 Payoff',
            requiresFlag: 's18_failsafe_codex_recovered',
            stayOnTurn: true,
            skill: 'performance',
            dc: 32,
            setsFlag: 's19_resonant_gallery_bypassed',
            outcomes: {
              criticalSuccess:
                'Pure, crystalline resonance echoes effortlessly down the cathedral aisle! Intoning the Architects’ Failsafe chord will let your squad walk straight past the Gallery of Six Elements’ crystal azatas in peace!',
              success:
                'You lock down the exact counter-harmonic pitch from Talmandor’s Codex—unlocking a clean bloodless bypass around Fight 2!',
              failure:
                'The wet acoustics distort the final cadence, though you’ll get another chance alongside Echo-Cantor Aurel-Vesh inside the Gallery.',
            },
          },
          {
            id: 'opt-s19-brief-session1-rubbing',
            label: 'Compare Kreighton Shaine’s Session 1 Azlanti rubric rubbings against the vestibule organ key (Arcana)',
            topicTag: 'Session 1 Payoff',
            requiresFlag: 'kreighton_bypass_rubbing',
            stayOnTurn: true,
            skill: 'arcana',
            dc: 30,
            setsFlag: 's19_organ_order_known',
            outcomes: {
              success:
                'Master Kreighton gasps with sheer delight! “All the way back from the Vault beneath Absalom—it matches note for note! The Four-Octave Glass Organ ascends: Sub-Bass → Crystal-Alto → Star-Tenor → Prime-Chord!”',
              failure:
                'The faded charcoal rubbing leaves the middle octave slightly blurred, though it still exposes the nave ward rhythm.',
            },
          },
          {
            id: 'opt-s19-brief-choir-loft-flank',
            label: 'Map the upper acoustic choir-loft catwalks leading above the lower apse (Stealth)',
            topicTag: 'Apse Flanking',
            stayOnTurn: true,
            skill: 'stealth',
            dc: 33,
            setsFlag: 's19_cabal_flanked',
            outcomes: {
              success:
                'Quiet as starlight! Mapping the glass choir-loft galleries gives your squad a high-ground ambush angle right behind the six-foe Split-Astrolabe Siphon-Team (+2 Initiative in Fight 3)!',
              failure:
                'Loose crystal chime-rods make the high gallery too noisy to approach unseen.',
            },
          },
          {
            id: 'opt-s19-brief-enter-nave',
            label: 'Unseal the crystal doors and step into the Crystalline Nave!',
            concludesConversation: true,
            outcomes: {
              success:
                'Kreighton Shaine adjusts his spectacles and smiles broadly. “Mind the stained-glass choir-bells—and let’s beat the Split-Astrolabe to the Prime Harmonic Cipher!”',
            },
          },
        ],
      },
    },
  },

  // 2. FIGHT 1: CRYSTALLINE NAVE & SUNKEN CHOIR-BELLS (Moderate 80 XP · 3 Celestials · 24×32 Standard)
  'node-s19-nave-choir-fight': {
    id: 'node-s19-nave-choir-fight',
    type: 'combat',
    title: 'Crystalline Nave & Sunken Choir-Bells',
    location: 'Citadel of the Glass Choir · Air-Domed Nave',
    encounter: S19_NAVE_CHOIR_ENCOUNTER,
    victoryFlag: 's19_nave_choir_won',
    victoryNarration:
      'In a burst of golden feathers and chiming quartz light, the bound Exscinder archon and twin Tabellia angels bow briefly in silent release before dissolving back to Heaven! As the nave settles, a shimmering azure holographic figure rises beside the next archway—**Echo-Cantor Aurel-Vesh**, preserved memory of the cathedral’s pre-Earthfall architect!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes beneath the silent choir-bells to Treat Wounds and Refocus before entering the Resonant Gallery.',
    nextNodeId: 'node-s19-resonant-gallery-explore',
  },

  // 3. EXPLORATION + FOUR-OCTAVE GLASS ORGAN PUZZLE (Echo-Cantor Aurel-Vesh + Bypassable Gallery!)
  'node-s19-resonant-gallery-explore': {
    id: 'node-s19-resonant-gallery-explore',
    type: 'exploration',
    title: 'Gallery of Resonant Pillars & The Glass Organ',
    location: 'Citadel of the Glass Choir · Outer Resonant Alcove',
    backdropUrl: glassChoirGalleryMap,
    narration:
      'Echo-Cantor Aurel-Vesh’s translucent crystalline figure gestures gracefully toward six towering prismatic columns humming around a flooded sapphire basin ahead—where elemental spirits and crystal azatas stand watch. Built into the alcove wall gleams the **Four-Octave Glass Organ**, its sealed reliquary glinting with a *Radiant Prism*!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten minutes to consult Echo-Cantor Aurel-Vesh and tune the Glass Organ before the Cabal breaches the inner sanctum!',
    nextNodeId: 'node-s19-resonant-gallery-fight',
    nextLabel: 'Step Into the Gallery of Resonant Pillars',
    hotspots: [
      {
        id: 'hs-s19-gallery-harmony-bypass',
        exclusiveGroup: 's19-gallery-route',
        label: 'Intone the Cathedral Peace-Chord Alongside Echo-Cantor Aurel-Vesh (Religion or Performance)',
        description:
          'Match Aurel-Vesh’s resonant hymn to prove your rightful custodianship and glide past the Gallery of Six Elements without bloodshed.',
        skill: 'religion',
        dc: 34,
        setFlagOnSuccess: 's19_resonant_gallery_bypassed',
        outcomes: {
          success:
            'The six elemental pillars chime in warm major harmony! The crystal azatas lower their staves and part cleanly—letting your squad bypass Fight 2 straight to the Cabal breach team in the Apse!',
          failure:
            'A sharp tremor from the Split-Astrolabe’s siphon array down the hall sours the chord—rousing the Gallery guardians!',
        },
      },
      {
        id: 'hs-s19-gallery-magic-bypass',
        exclusiveGroup: 's19-gallery-route',
        label: 'Attune or Silence the Elemental Pillars with Magic (Silence, Dispel Magic, Calm, or Invisibility)',
        description:
          'Quiet the six-element harmonic triggers cleanly with mid-to-high-rank spellcraft.',
        utilitySpell: { names: ['Silence', 'Dispel Magic', 'Calm', 'Invisibility'], minRank: 4, minutes: 1 },
        setFlagOnSuccess: 's19_resonant_gallery_bypassed',
        outcomes: {
          success:
            'A soft curtain of harmonic stillness washes across the sapphire basin—passing your squad straight around the Gallery guardians unscathed!',
        },
      },
      {
        id: 'hs-s19-aurel-vesh-organ-clue',
        label: 'Ask Echo-Cantor Aurel-Vesh to Demonstrate the Cathedral’s Four-Octave Progression (Society)',
        description:
          'Interpret the pre-Earthfall architect’s High Azlanti choral gesture notation.',
        skill: 'society',
        dc: 33,
        setFlagOnSuccess: 's19_organ_order_known',
        outcomes: {
          success:
            'Aurel-Vesh sweeps four shimmering hands upward from stone floor to cathedral crown: *Sub-Bass → Crystal-Alto → Star-Tenor → Prime-Chord*!',
          failure:
            'Centuries of abyssal pressure crackle through the memory projection, obscuring the middle registers.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s19-four-octave-glass-organ',
      title: 'The Four-Octave Glass Organ',
      subtitle: '4-Dial Acoustic Crystal Organ Puzzle',
      prompt:
        'Four fluted quartz pipes crown the cathedral’s inner organ console. Tune each stop in ascending acoustic register from foundation to crown to unseal the *Radiant Prism* reliquary and bless your squad for the Glass Choir Climax!',
      dials: [
        { id: 'pipe-1', label: 'Foundation Pipe', options: ['Sub-Bass', 'Crystal-Alto', 'Star-Tenor', 'Prime-Chord'], correctOption: 'Sub-Bass' },
        { id: 'pipe-2', label: 'Nave Arch Pipe', options: ['Sub-Bass', 'Crystal-Alto', 'Star-Tenor', 'Prime-Chord'], correctOption: 'Crystal-Alto' },
        { id: 'pipe-3', label: 'Dome Spire Pipe', options: ['Sub-Bass', 'Crystal-Alto', 'Star-Tenor', 'Prime-Chord'], correctOption: 'Star-Tenor' },
        { id: 'pipe-4', label: 'Sanctum Crown Pipe', options: ['Sub-Bass', 'Crystal-Alto', 'Star-Tenor', 'Prime-Chord'], correctOption: 'Prime-Chord' },
      ],
      clueFlags: [
        { flag: 's19_organ_order_known', hint: 'Kreighton’s Session 1 rubric & Aurel-Vesh confirm the ascending register: Sub-Bass → Crystal-Alto → Star-Tenor → Prime-Chord.' },
      ],
      bypassSkill: 'performance',
      bypassDc: 35,
      failureHint: 'Climb from lowest foundation note to highest cathedral chord: Sub-Bass, Crystal-Alto, Star-Tenor, Prime-Chord.',
      setsFlagOnSolve: 's19_glass_organ_tuned',
      lootReward: {
        name: 'Radiant Prism',
        gpValue: 8600,
        description: 'Blazing First Age crystal focus unsealed inside the Glass Organ reliquary—plus cathedral resonance starting your party Blessed (+1 attacks) in Fight 4!',
        equipmentSourceId: 'equipment:xswNe3hrxy0f01QQ',
      },
      solveNarration:
        'A breathtaking four-part harmonic chord swells through the crystal dome! The organ reliquary slides open to present a gleaming *Radiant Prism* while bathing your squad in crystalline resonance (+1 Blessed in the Glass Choir Climax)!',
      failNarration:
        'A dissonant ring shivers across the quartz pipes and dies—onward toward the Cabal breach team in the Apse!',
    },
  },

  // 4. FIGHT 2: CHOIR OF THE SIX ELEMENTS (Moderate 80 XP · 4 Foes · 30×40 Grand Flip-Mat · Bypassable!)
  'node-s19-resonant-gallery-fight': {
    id: 'node-s19-resonant-gallery-fight',
    type: 'combat',
    title: 'Choir of the Six Elements',
    location: 'Citadel of the Glass Choir · Gallery of Resonant Pillars',
    encounter: S19_RESONANT_GALLERY_ENCOUNTER,
    victoryFlag: 's19_resonant_gallery_won',
    victoryNarration:
      'As the six-element Totum Font disperses into shimmering vapor beside the bowed Aeolaeka azatas and fallen Spiral Centurion, Echo-Cantor Aurel-Vesh points urgently toward the sparks flaring from the lower apse: the Split-Astrolabe’s six-strong breach team is nearly through the sanctum doors!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten minutes beside the stilled sapphire basin to Treat Wounds before hitting the Split-Astrolabe siphon team!',
    nextNodeId: 'node-s19-cabal-vanguard-fight',
  },

  // 5. FIGHT 3: SPLIT-ASTROLABE SIPHON-TEAM AT THE APSE (Moderate 80 XP · 6 Foes · 30×40 Grand Flip-Mat!)
  'node-s19-cabal-vanguard-fight': {
    id: 'node-s19-cabal-vanguard-fight',
    type: 'combat',
    title: 'Split-Astrolabe Siphon-Team at the Apse',
    location: 'Citadel of the Glass Choir · Lower Apse',
    encounter: S19_CABAL_VANGUARD_ENCOUNTER,
    victoryFlag: 's19_cabal_vanguard_won',
    victoryNarration:
      'The Split-Astrolabe Breacher Commander drops his gleaming *Mirrorblade* beside the silenced acoustic Maestro, twin Spirit Binders, and shattered Spiral Centurions! Cutting their brass siphon-cables free of the grand cathedral arch, your squad throws open the doors to the soaring **Sanctum of the Prime Harmonic Cipher**!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes behind the apse crystal pipes to Treat Wounds, Refocus, and prepare for the Glass Choir Climax!',
    nextNodeId: 'node-s19-glass-choir-climax',
  },
};
