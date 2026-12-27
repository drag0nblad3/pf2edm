import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S14_SINGING_SCARAB_CLIMAX_ENCOUNTER } from './sessionFourteenEncounters';

const watiTombMap = FUTURE_SESSION_BATTLEMAPS.watiTombMap;
const watiCryptSanctumMap = FUTURE_SESSION_BATTLEMAPS.watiCryptSanctumMap;

export const nodes: Record<string, SessionNode> = {
  // 4. INNER DOOR EXPLORATION + 5-NOTE SINGING SCARAB MELODY PUZZLE
  'node-s14-scarab-melody-gate': {
    id: 'node-s14-scarab-melody-gate',
    type: 'exploration',
    title: 'The Singing Scarab Door: Hymn of the Pre-Earthfall Choir',
    location: 'Wati Necropolis · Inner Sanctum Threshold',
    backdropUrl: watiCryptSanctumMap,
    narration:
      'A massive sandstone door inlaid with four tuned gold-and-lapis resonance bells seals the inner sanctum of Sage-Pharaoh Akhet-Ra. Behind the stone hums the discordant buzz of a Split-Astrolabe soul-binding censer—sound the true five-note Pre-Earthfall Scarab Hymn to open the gate in calm harmony!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes outside the sealed sanctum door to Treat Wounds, Refocus, and prepare vitality spells!',
    nextNodeId: 'node-s14-singing-scarab-climax',
    nextLabel: 'Open the Singing Scarab Door & Confront the Bound Sanctum',
    hotspots: [
      {
        id: 'hs-s14-censer-scry',
        exclusiveGroup: 's14-sanctum-scout',
        label: 'Study the Split-Astrolabe’s Brass Wire Seeping Under the Door (Arcana)',
        description:
          'Analyze the discordant hum leaking through the threshold seam to pinpoint the cabal’s binding censer on the inner dais.',
        skill: 'arcana',
        dc: 29,
        setFlagOnSuccess: 's14_censer_weakness_spotted',
        outcomes: {
          success:
            'Aha! The binding censer is bolted right atop the central scarab mosaic—shattering it mid-battle will break the cabal’s grip on Sage-Pharaoh Akhet-Ra!',
          failure:
            'Heavy sandstone muffles the exact placement, though the discordant hum clearly centers on the dais.',
        },
      },
      {
        id: 'hs-s14-censer-scry-magic',
        exclusiveGroup: 's14-sanctum-scout',
        label: 'Peer Past the Sealed Sanctum Door with Magic (Clairvoyance, Prying Eye, or Read Aura)',
        description:
          'Scout the gilded scarab dais before stepping across the threshold.',
        utilitySpell: { names: ['Clairvoyance', 'Prying Eye', 'Read Aura'], minRank: 3, minutes: 1 },
        setFlagOnSuccess: 's14_censer_weakness_spotted',
        outcomes: {
          success:
            'Crystal vision! You spot the cabal’s pulsing brass soul-binding censer squarely at the center of the gilded scarab mosaic!',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s14-singing-scarab-melody',
      title: 'Hymn of the Singing Scarab',
      subtitle: '5-Note Pharaonic Acoustic Melody Puzzle',
      prompt:
        'Four gilded temple bells frame the sanctum arch. Strike the five-note Pre-Earthfall Hymn in exact sequence to harmonize the chamber before stepping inside.',
      mechanic: {
        kind: 'melody',
        notes: [
          { id: 'ankh', label: 'Ankh · low', hz: 261.63 },
          { id: 'scarab', label: 'Scarab · mid-low', hz: 329.63 },
          { id: 'river', label: 'River · mid-high', hz: 392.0 },
          { id: 'sun', label: 'Sun · high', hz: 523.25 },
        ],
        target: ['ankh', 'sun', 'scarab', 'river', 'sun'],
      },
      clueFlags: [
        { flag: 's14_canopic_cistern_cleared', hint: 'The Canopic Cistern’s First Verse tablet reads: “Begin on Ankh, climb to Sun.”' },
        { flag: 's14_scarab_gallery_cleared', hint: 'The Scarab Gallery’s Second Verse cartouche reads: “Sound Scarab, pass through River, and resolve upon Sun.”' },
        { flag: 's14_scarab_verse_two_known', hint: 'The gallery chimes confirm the closing cadence: Scarab → River → Sun.' },
      ],
      dials: [],
      bypassSkill: 'performance',
      bypassDc: 29,
      failureHint: 'Play the five-note pharaonic hymn cleanly: Ankh, Sun, Scarab, River, Sun.',
      setsFlagOnSolve: 's14_scarab_hymn_sung',
      lootReward: {
        name: 'Gilded Lapis Scarab Offerings (400 gp)',
        gpValue: 400,
        description: 'Ceremonial lapis-and-gold scarabs revealed inside the harmonizing arch—plus a warm pharaonic chord that starts your party Blessed (+1 attacks) in the Sanctum Climax!',
      },
      solveNarration:
        'A golden chord fills the entire crypt! The massive sandstone door glides open effortlessly, revealing 400 gp in lapis scarab offerings and wrapping your squad in calming pharaonic resolve (+1 Blessed in the Sanctum Climax)! Woven into the lapis arch’s final note gleams the third keynote of the First Age Starstone Chord: Harmonic Echo III — SUN (“When the Scarab sings across the Sphinx, the dawn holds the third note”).',
      failNarration:
        'A heavy stone bolt still grinds open beneath Tessa’s crowbar, though the sanctum’s discordant hum remains unbroken.',
    },
  },

  // 5. FIGHT 4: SINGING SCARAB SANCTUM CLIMAX (Severe 120 XP · 3 Foes · Pure Undead #3)
  'node-s14-singing-scarab-climax': {
    id: 'node-s14-singing-scarab-climax',
    type: 'combat',
    title: 'Sanctum of the Singing Scarab: The Sage Who Remembers Earthfall',
    location: 'Wati Necropolis · Inner Acoustic Dais',
    encounter: S14_SINGING_SCARAB_CLIMAX_ENCOUNTER,
    victoryFlag: 's14_scarab_climax_won',
    victoryNarration:
      'As the shadow-wreathed Vanyver dissolves and the Choir-Cantor’s wail fades, the Split-Astrolabe’s brass soul-binding censer cracks open in a shower of golden sparks! Sage-Pharaoh Akhet-Ra lowers his staff, the angry violet haze vanishing from his ancient eyes as clarity ten millennia deep returns to his voice!',
    noticesSeedOnVictoryId: 'seed-s14-pharaohs-mirror',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s14-akhet-ra-revelation',
  },

  // 6. REVELATION CONVERSATION: SAGE-PHARAOH AKHET-RA & FIRST AGE TRUTH
  'node-s14-akhet-ra-revelation': {
    id: 'node-s14-akhet-ra-revelation',
    type: 'conversation',
    title: 'Memory of Earthfall: Sage-Pharaoh Akhet-Ra’s Counsel',
    location: 'Wati Necropolis · Gilded Scarab Dais',
    backdropUrl: watiCryptSanctumMap,
    npcId: 'npc-tessa-vane',
    introNarration:
      'Gold light glows softly from the lapis scarab mosaic as Archivist Tessa Vane kneels beside the unbroken ancient tablets—listening in hushed awe as Sage-Pharaoh Akhet-Ra speaks with quiet majesty for the first time in thousands of years.',
    startTurnId: 'turn-s14-rev-open',
    returnNodeId: 'node-s14-downtime',
    nextNodeId: 'node-s14-downtime',
    turns: {
      'turn-s14-rev-open': {
        id: 'turn-s14-rev-open',
        speakerName: 'Sage-Pharaoh Akhet-Ra',
        speakerRole: 'First Age Osirian Acoustic Archivist',
        text:
          '“You broke the brass cage those reckless star-thieves clamped around my rest—and for that, young Pathfinders, I give you truth. Ten thousand years ago, my scribes and the scholars of pre-Earthfall Azlant built the listening spires together—not as weapons, but as a planetary warning choir meant to hear falling stars before the sky broke! Now those fools are racing to align the Pharaoh’s Mirror out in the Parched Dunes directly toward Absalom’s Starstone—which will wake the sunken ocean echo beneath Azlant itself! Take my Counter-Harmonic Scarab Tuning Relic, and tell me how you would honor my tomb.”',
        options: [
          {
            id: 'opt-s14-rev-peaceful-rest',
            label: '“Accept your Singing Scarab relic with gratitude—and seal your crypt in peace so no cabal ever disturbs your rest again!”',
            tone: 'Pharasmin Honor',
            setsFlag: 's14_singing_scarab_relic',
            noticesSeedId: 'seed-s14-pharaohs-mirror',
            concludesConversation: true,
            choice: {
              id: 's14_akhet_ra_pact',
              value: 'honored_rest',
              scope: 'party',
              summary: 'Claimed Sage-Pharaoh Akhet-Ra’s Counter-Harmonic Scarab Tuning Relic and sealed the Tomb of the Singing Scarab in solemn peace.',
              traits: ['honorable', 'reverent'],
              dmHook: 'Arms the party with the Singing Scarab Tuning Relic to disrupt the Pharaoh’s Mirror in Session 15 and the Pillars of the Sun in Session 16!',
            },
            outcomes: {
              success:
                'Akhet-Ra places the humming golden-lapis scarab into Tessa’s hands and inclines his crowned head. “May the sun shield your road across the Parched Dunes—and may my final silence endure.”',
            },
          },
          {
            id: 'opt-s14-rev-archive-oath',
            label: '“Swear to record your true First Age history in Absalom’s Grand Archive—so Golarion remembers why the spires were built!”',
            tone: 'Grand Archive Chronicle',
            setsFlag: 's14_singing_scarab_relic',
            noticesSeedId: 'seed-s14-pharaohs-mirror',
            concludesConversation: true,
            choice: {
              id: 's14_akhet_ra_pact',
              value: 'grand_archive_chronicle',
              scope: 'party',
              summary: 'Vowed to preserve Sage-Pharaoh Akhet-Ra’s eyewitness account of Earthfall in the Pathfinder Chronicles alongside the Singing Scarab relic.',
              traits: ['scholarly', 'curious'],
              dmHook: 'Unlocks deep First Age lore callbacks and arms the party with the Singing Scarab Tuning Relic for Sessions 15–16!',
            },
            outcomes: {
              success:
                'Tessa Vane wipes a tear of pure scholarly wonder as Akhet-Ra entrusts the Singing Scarab relic to your squad. “Then ten thousand years of vigil were not spent in vain. Go swiftly to the Parched Dunes!”',
            },
          },
        ],
      },
    },
  },

  // 7. DOWNTIME: FIVE DAYS IN WATI WITH ARCHIVIST TESSA VANE
  'node-s14-downtime': {
    id: 'node-s14-downtime',
    type: 'downtime',
    title: 'Five Days in Wati: Packing for the Parched Dunes',
    location: 'Osirion · Wati Grand Mausoleum & Oasis Market',
    backdropUrl: watiTombMap,
    narration:
      'Five cool desert evenings cataloguing Akhet-Ra’s Earthfall inscriptions alongside Archivist Tessa Vane and fitting sand-skiffs for Venture-Captain Norden Balentiir’s race into the Parched Dunes.',
    nextNodeId: 'node-s14-debrief',
    nextLabel: 'Conclude Session 14 & Head to the Parched Dunes',
    vignettes: [
      {
        id: 'vig-s14-tessa',
        title: 'Lanterns in the Half-Dead City',
        npcId: 'npc-tessa-vane',
        npcName: 'Archivist Tessa Vane',
        npcRole: 'Grand Archive Specialist · Pathfinder Society',
        location: 'Wati Courtyard Wall',
        setup:
          'Archivist Tessa Vane gently wraps the humming golden Singing Scarab in oiled silk beside her dog-eared Absalom notebook from Session 1.',
        prompt:
          '“Think about how far we’ve come since that tiny teahouse in Absalom’s Petal District! We just spoke face-to-face with a sage who actually watched Earthfall—and learned the spires were built to protect Golarion. How does that revelation hit your character?”',
        responses: [
          {
            id: 'dt-s14-tessa-wonder',
            label: '“Knowing the Azlanti and Osirians built a shield rather than a weapon makes saving this network feel twice as meaningful.”',
            tone: 'Inspired',
            reply:
              'Tessa smiles warmly and taps her notebook. “We’re not just cleaning up ruins—we’re honoring ten thousand years of guardians.”',
            choice: {
              id: 's14_dt_earthfall_feeling',
              value: 'inspired_by_shield',
              scope: 'character',
              summary: '{pc} felt newly inspired after learning the First Age listening spires were built to protect Golarion rather than conquer it.',
              traits: ['inspired', 'hopeful'],
            },
          },
          {
            id: 'dt-s14-tessa-urgent',
            label: '“If aligning the Pharaoh’s Mirror wakes something buried in sunken Azlant, we cannot let the cabal reach that observatory first!”',
            tone: 'Determined',
            reply:
              'Tessa nods crisply and straps on her desert canteen. “Norden Balentiir’s desert sleds leave at dawn—let’s beat them across the Parched Dunes!”',
            choice: {
              id: 's14_dt_earthfall_feeling',
              value: 'urgent_race',
              scope: 'character',
              summary: '{pc} urged swift action to beat the Split-Astrolabe vanguard to the Pharaoh’s Mirror across the Parched Dunes.',
              traits: ['resolute', 'urgent'],
            },
          },
        ],
      },
    ],
  },

  // 8. DEBRIEF (500 XP · LEVEL 12 MID-POINT)
  'node-s14-debrief': {
    id: 'node-s14-debrief',
    type: 'debrief',
    title: 'Session 14 Complete: Tomb of the Singing Scarab',
    location: 'Osirion · Necropolis of Wati',
    baseSummary:
      'Delving Wati’s acoustic necropolis alongside Archivist Tessa Vane, your squad conquered a Gargantuan Canopic Carnivorous Blob, silenced a six-foe chanting undead choir, navigated the royal Buried Court, sounded the five-note Hymn of the Singing Scarab, and shattered the Split-Astrolabe’s binding censer to free Sage-Pharaoh Akhet-Ra—uncovering the true pre-Earthfall purpose of the listening spires and claiming the Counter-Harmonic Scarab Tuning Relic!',
    xpAward: 500,
    goldAwardPerPc: 360,
    reputationAward: 2,
    factionAffected: 'Grand Archive',
    nextArcTeaser:
      'Armed with Akhet-Ra’s Counter-Harmonic Scarab relic, race Venture-Captain Norden Balentiir’s sand-skiffs into the Parched Dunes in Session 15: The Pharaoh’s Mirror!',
  },
};
