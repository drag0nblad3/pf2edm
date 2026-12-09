import type { CampaignActPlan } from '../../../types/pf2e';

export const STARSTONE_ECHOES_ROADMAP: CampaignActPlan[] = [
  {
    actNumber: 1,
    title: 'Act I · Confirmations & Smugglers',
    levelBand: 'Levels 1–4',
    region: 'Absalom & The Cairnlands',
    summary:
      'Four Pathfinder initiates complete their Confirmation in Absalom, take on local Lodge commissions, and unravel an Aspis Consortium smuggling operation tapping a First Age resonance relay beneath Siege Tower Seven.',
    chapters: [
      {
        chapterNumber: 0,
        sessionNumber: 0,
        title: 'Arrival in Absalom',
        chapterKind: 'main',
        levelRange: { min: 1, max: 1 },
        region: 'Absalom · Grand Lodge',
        ventureCaptain: 'Venture-Captain Ambrus Valsin',
        premise: 'Arrive, meet the Society, and learn the basics in a short training bout.',
        continuityHooks: ['Complete the level 2 milestone before the Confirmation.'],
        linkedSessionId: 'session-00-arrival-absalom',
      },
      {
        chapterNumber: 1,
        sessionNumber: 1,
        title: 'The Siege-Tower Calibration',
        chapterKind: 'main',
        levelRange: { min: 2, max: 2 },
        region: 'Absalom · Grand Lodge & Cairnlands',
        ventureCaptain: 'Venture-Captain Ambrus Valsin',
        premise:
          'Pass Marcos Farabellus’s readiness drill, follow five Confirmation leads across Absalom, survive the Cairnlands Causeway ambush, and breach Siege Tower Seven.',
        continuityHooks: [
          'Determines how the Resonance Core is handled (Grand Archive, Vigilant Seal, or Horizon Hunters).',
          'Establishes standing with Venture-Captain Valsin, the Three Deans, and Archivist Tessa Vane.',
        ],
        linkedSessionId: 'session-01-confirmation-absalom',
      },
      {
        chapterNumber: 2,
        sessionNumber: 2,
        title: 'The Sunken Lantern’s Debt',
        chapterKind: 'side',
        sideStoryTag: 'Lodge Commission',
        levelRange: { min: 2, max: 2 },
        region: 'Absalom · Precipice & Foreign Quarters',
        ventureCaptain: 'Archivist Tessa Vane',
        premise:
          'A quiet between-missions side story: trace a missing Grand Archive courier into a haunted Chelish townhouse in the Precipice Quarter whose flooded cellar holds stolen First Age astrolabe rubbings.',
        continuityHooks: [
          'Deepens ties with Tessa Vane and Absalom’s street informants before chasing the Aspis further.',
          'Rewards early archival notes that make decoding Azlanti glyphs easier in Acts II–III.',
        ],
        linkedSessionId: 'session-02-sunken-lanterns-debt',
      },
      {
        chapterNumber: 3,
        sessionNumber: 3,
        title: 'The Alkenstar Ledger',
        chapterKind: 'main',
        levelRange: { min: 3, max: 3 },
        region: 'Absalom · The Puddles & Clockwork Quarter',
        ventureCaptain: 'Venture-Captain Ambrus Valsin',
        premise:
          'Follow the pyrite-wax seals and shipping manifests recovered from Factor Korvyn to a covert Aspis transfer house in the Puddles before the Consortium erases its paper trail.',
        continuityHooks: [
          'Uses leads from Factor Korvyn’s interrogation and any unvisited Puddles Dock or Precipice Courier threads.',
          'Identifies a coastal salvage vessel operating out of Diobel.',
        ],
        linkedSessionId: 'session-03-alkenstar-ledger',
      },
      {
        chapterNumber: 4,
        sessionNumber: 4,
        title: 'Wolves of the Cairnlands',
        chapterKind: 'side',
        sideStoryTag: 'Field Commission',
        levelRange: { min: 4, max: 4 },
        region: 'The Cairnlands · Northern Watch-Road',
        ventureCaptain: 'Scout Dalen Korr',
        premise:
          'A Horizon Hunters wilderness commission: track corrupted siege-hound constructs and scavenger raiders stalking pilgrim caravans near the Bonekeep road—and stumble onto brass survey stakes ringing Absalom.',
        continuityHooks: [
          'Earns Dalen Korr’s lasting loyalty and reveals the outer boundary of an ancient harmonic ring.',
        ],
        linkedSessionId: 'session-04-wolves-of-the-cairnlands',
      },
    ],
  },
  {
    actNumber: 2,
    title: 'Act II · Ports of the Starstone Isle',
    levelBand: 'Levels 5–7',
    region: 'Isle of Kortos & The Inner Sea',
    summary:
      'Now seasoned junior Pathfinders, the squad leaves Absalom’s walls to track Aspis salvage crews across Diobel, the Otari reefs, the sunken Arch of Aroden, and Escadar’s harbor fortresses.',
    chapters: [
      {
        chapterNumber: 5,
        sessionNumber: 5,
        title: 'Shadows Over Diobel',
        chapterKind: 'main',
        levelRange: { min: 5, max: 5 },
        region: 'Diobel · Western Coast of Kortos',
        ventureCaptain: 'Venture-Captain Calisro Benarry',
        premise:
          'Navigate Diobel’s oyster-baron docks and smuggling coves to intercept an Aspis salvage brig hauling a cracked Azlanti tuning prism.',
        continuityHooks: [
          'Echoes Horizon Hunters or Grand Archive protocols chosen at the close of Session 1.',
          'Introduces maritime boarding hazards and Kortos Lodge contacts.',
        ],
        linkedSessionId: 'session-05-shadows-over-diobel',
      },
      {
        chapterNumber: 6,
        sessionNumber: 6,
        title: 'The Cartographer’s Reef',
        chapterKind: 'side',
        sideStoryTag: 'Coastal Salvage',
        levelRange: { min: 6, max: 6 },
        region: 'Isle of Kortos · Otari Coast & Fogfen',
        ventureCaptain: 'Venture-Captain Calisro Benarry',
        premise:
          'A maritime salvage side story: recover a wrecked Pathfinder survey sloop from a tide-locked sea cave claimed by sea devils and a territorial brine predator.',
        continuityHooks: [
          'Secures rare Inner Sea hydrographic charts and a loyal Pathfinder ship crew for later voyages.',
        ],
        linkedSessionId: 'session-06-cartographers-reef',
      },
      {
        chapterNumber: 7,
        sessionNumber: 7,
        title: 'The Sunken Beacon of Aroden’s Arch',
        chapterKind: 'main',
        levelRange: { min: 6, max: 6 },
        region: 'Inner Sea · Ruins of the Arch of Aroden',
        ventureCaptain: 'Venture-Captain Calisro Benarry',
        premise:
          'Descend into a half-submerged First Age signal tower as rising tides and ancient clockwork guardians threaten to collapse the relay vault.',
        continuityHooks: [
          'Rewards Azlanti rubric rubbings from Kreighton Shaine and Tessa Vane’s archival ciphers.',
        ],
        linkedSessionId: 'session-07-sunken-beacon',
      },
      {
        chapterNumber: 8,
        sessionNumber: 8,
        title: 'The Escadar Signal',
        chapterKind: 'main',
        levelRange: { min: 7, max: 7 },
        region: 'Escadar · Isle of Erran Harbor Fortresses',
        ventureCaptain: 'Venture-Captain Ambrus Valsin',
        premise:
          'Unmask a Consortium double-agent inside Escadar’s naval semaphore towers who is relaying triangulated Starstone harmonics to an anonymous buyer in the Mana Wastes.',
        continuityHooks: [
          'Closes the Isle of Kortos investigation and confirms the trail leads south to Alkenstar.',
        ],
        linkedSessionId: 'session-08-escadar-signal',
      },
    ],
  },
  {
    actNumber: 3,
    title: 'Act III · Dust, Gears & Dead Magic',
    levelBand: 'Levels 8–10',
    region: 'The Mana Wastes & Alkenstar',
    summary:
      'The pyrite-wax coin trail brings the squad into the smog-choked foundries and dead-magic canyons of Alkenstar, where a secretive split-astrolabe syndicate finances the Aspis digs.',
    chapters: [
      {
        chapterNumber: 9,
        sessionNumber: 9,
        title: 'Gears of the Gunworks',
        chapterKind: 'main',
        levelRange: { min: 8, max: 8 },
        region: 'Alkenstar · Grand Duchy of the Mana Wastes',
        ventureCaptain: 'Venture-Captain Stella Fane',
        premise:
          'Investigate Alkenstar’s black-powder guilds and clockwork foundries to expose the split-astrolabe broker laundering coin and precision lenses to the Consortium.',
        continuityHooks: [
          'Directly pays off the Alkenstar Pyrite Seal foreshadowing seed from Session 1.',
        ],
        linkedSessionId: 'session-09-gears-of-the-gunworks',
      },
      {
        chapterNumber: 10,
        sessionNumber: 10,
        title: 'Midnight on the Smogstack Express',
        chapterKind: 'side',
        sideStoryTag: 'Clockwork Heist',
        levelRange: { min: 9, max: 9 },
        region: 'Alkenstar · High-Bridges & Foundry Rail',
        ventureCaptain: 'Venture-Captain Stella Fane',
        premise:
          'A high-speed railcar escort side story: protect an eccentric dwarven artificer’s harmonic dampener prototype from Smog-Ward saboteurs across the chasm bridges of Alkenstar.',
        continuityHooks: [
          'Grants access to custom anti-resonance gear and dwarven foundry allies for the Wastes expedition.',
        ],
        linkedSessionId: 'session-10-smogstack-express',
      },
      {
        chapterNumber: 11,
        sessionNumber: 11,
        title: 'Canyon of the Silent Sun',
        chapterKind: 'main',
        levelRange: { min: 10, max: 10 },
        region: 'The Mana Wastes · Dead-Magic Badlands',
        ventureCaptain: 'Venture-Captain Stella Fane',
        premise:
          'Venture beyond Alkenstar’s walls into a primal-magic rift canyon where the split-astrolabe cabal is field-testing an unshielded Azlanti resonator amid mutated waste beasts.',
        continuityHooks: [
          'Reveals that the cabal is no longer merely scavenging—they are actively calibrating a multi-continent network.',
        ],
        linkedSessionId: 'session-11-canyon-of-the-silent-sun',
      },
      {
        chapterNumber: 12,
        sessionNumber: 12,
        title: 'The Brass Auction of Quantium’s Envoy',
        chapterKind: 'side',
        sideStoryTag: 'Social Intrigue',
        levelRange: { min: 10, max: 10 },
        region: 'Alkenstar · Sky-Bazaar & Embassy Row',
        ventureCaptain: 'Master Kreighton Shaine',
        premise:
          'A velvet-gloved social intrigue side story: attend a black-market antiquities gala to reclaim three stolen Scrolls-School folios and unmask a Nexian scholar quietly aiding the cabal.',
        continuityHooks: [
          'Rewards faction diplomacy and provides the true coordinates of the Osirian listening spire.',
        ],
        linkedSessionId: 'session-12-brass-auction',
      },
    ],
  },
  {
    actNumber: 4,
    title: 'Act IV · Sands of the First Age',
    levelBand: 'Levels 11–13',
    region: 'Osirion & The Sphinx River',
    summary:
      'Now veteran field agents, the party sails up the Sphinx River into Osirion’s sun-scorched ruins to keep the cabal from awakening an ancient Azlanti-Osirian harmonic obelisk.',
    chapters: [
      {
        chapterNumber: 13,
        sessionNumber: 13,
        title: 'The Sothis Resonance Spire',
        chapterKind: 'main',
        levelRange: { min: 11, max: 11 },
        region: 'Osirion · Sothis & The Sphinx River',
        ventureCaptain: 'Venture-Captain Norden Balentiir',
        premise:
          'Coordinate with Osirian scholars to stabilize an awakening Azlanti obelisk before a veteran Consortium strike team drains its harmonic matrix.',
        continuityHooks: [
          'Tests faction alliances built across Grand Archive, Vigilant Seal, and Horizon Hunters.',
        ],
        linkedSessionId: 'session-13-sothis-resonance-spire',
      },
      {
        chapterNumber: 14,
        sessionNumber: 14,
        title: 'Tomb of the Singing Scarab',
        chapterKind: 'side',
        sideStoryTag: 'Desert Delve',
        levelRange: { min: 12, max: 12 },
        region: 'Osirion · Necropolis of Wati',
        ventureCaptain: 'Archivist Tessa Vane',
        premise:
          'An atmospheric desert dungeon delve: explore a forgotten pharaonic acoustic tomb whose resonant chambers guard a counter-harmonic tuning relic and an ancient undead sage who remembers Earthfall.',
        continuityHooks: [
          'Uncovers First Age lore explaining why the Azlanti built listening spires before the Starstone fell.',
        ],
        linkedSessionId: 'session-14-tomb-of-the-singing-scarab',
      },
      {
        chapterNumber: 15,
        sessionNumber: 15,
        title: 'The Pharaoh’s Mirror',
        chapterKind: 'main',
        levelRange: { min: 12, max: 12 },
        region: 'Osirion · The Parched Dunes',
        ventureCaptain: 'Venture-Captain Norden Balentiir',
        premise:
          'Race the split-astrolabe vanguard across a buried desert sky-observatory before they align the southern lens mirror directly toward Absalom.',
        continuityHooks: [
          'Forces a direct clash with one of the cabal’s senior lieutenants.',
        ],
        linkedSessionId: 'session-15-the-pharaohs-mirror',
      },
      {
        chapterNumber: 16,
        sessionNumber: 16,
        title: 'Shattered Skies of the Pillars of the Sun',
        chapterKind: 'main',
        levelRange: { min: 13, max: 13 },
        region: 'Osirion · Pillars of the Sun',
        ventureCaptain: 'Venture-Captain Norden Balentiir',
        premise:
          'Confront the cabal’s chief harmonic architect atop a sun-scoured signal peak and discover that the relays are answering a dormant echo buried in the shattered ruins of Azlant itself.',
        continuityHooks: [
          'Earns formal commendation from the Grand Lodge and launches the ocean crossing to Azlant.',
        ],
        linkedSessionId: 'session-16-pillars-of-the-sun',
      },
    ],
  },
  {
    actNumber: 5,
    title: 'Act V · The Shattered Continent',
    levelBand: 'Levels 14–16',
    region: 'The Arcadian Ocean & Ruins of Azlant',
    summary:
      'Crossing the tempestuous Arcadian Ocean, the heroes delve the drowned cathedrals of pre-Earthfall Azlant to seize the Prime Harmonic Cipher before ancient abyssal powers hijack the network.',
    chapters: [
      {
        chapterNumber: 17,
        sessionNumber: 17,
        title: 'Voyage to the Drowned Spires',
        chapterKind: 'main',
        levelRange: { min: 14, max: 14 },
        region: 'Arcadian Ocean · Western Passage',
        ventureCaptain: 'Venture-Captain Calisro Benarry',
        premise:
          'Sail into the treacherous reefs of shattered Azlant aboard a warded Society expedition ship, surviving alghollthu skirmishers and ancient planar tempests.',
        continuityHooks: [
          'Calls back your Kortos nautical crew and sea charts if unlocked in Act II.',
        ],
        linkedSessionId: 'session-17-voyage-to-the-drowned-spires',
      },
      {
        chapterNumber: 18,
        sessionNumber: 18,
        title: 'The Clockwork Library of Talmandor’s Wake',
        chapterKind: 'side',
        sideStoryTag: 'Arcane Mystery',
        levelRange: { min: 15, max: 15 },
        region: 'Ruins of Azlant · Outer Archipelago',
        ventureCaptain: 'Master Sorrina Westyr',
        premise:
          'A time-warped exploration side story: rescue a stranded Grand Archive team trapped inside a looping First Age library where memories of pre-Earthfall Azlant walk as living echoes.',
        continuityHooks: [
          'Reveals the original architects’ failsafe against Starstone harmonic runaway.',
        ],
        linkedSessionId: 'session-18-clockwork-library-talmandors-wake',
      },
      {
        chapterNumber: 19,
        sessionNumber: 19,
        title: 'Citadel of the Glass Choir',
        chapterKind: 'main',
        levelRange: { min: 15, max: 15 },
        region: 'Ruins of Azlant · Sunken Atoll',
        ventureCaptain: 'Master Kreighton Shaine',
        premise:
          'Breach a submerged crystal resonance cathedral to claim the Prime Harmonic Cipher before the cabal awakens its dormant celestial-clockwork guardian choir.',
        continuityHooks: [
          'Places the master tuning cipher in the party’s hands—drawing the full wrath of the cabal’s patron.',
        ],
        linkedSessionId: 'session-19-citadel-of-the-glass-choir',
      },
      {
        chapterNumber: 20,
        sessionNumber: 20,
        title: 'The Alghollthu Bargain',
        chapterKind: 'main',
        levelRange: { min: 16, max: 16 },
        region: 'Ruins of Azlant · Abyssal Trench',
        ventureCaptain: 'The Three Deans',
        premise:
          'Unmask the ancient veiled master who quietly steered the split-astrolabe cabal from the ocean depths, fighting through a flooded abyssal sanctum as the final countdown toward Absalom begins.',
        continuityHooks: [
          'Sends urgent magical dispatches back to Absalom as the Starstone network awakens.',
        ],
        linkedSessionId: 'session-20-the-alghollthu-bargain',
      },
    ],
  },
  {
    actNumber: 6,
    title: 'Act VI · Storm Over Absalom',
    levelBand: 'Levels 17–19',
    region: 'Absalom · Skyreach, Vault of Keys & Axis Fold',
    summary:
      'Returning home as famed champions of the Pathfinder Society, the party defends the Grand Lodge, walks the Maze of the Open Road, and stems planar fractures tearing open above the Starstone.',
    chapters: [
      {
        chapterNumber: 21,
        sessionNumber: 21,
        title: 'Siege of the Vault of Keys',
        chapterKind: 'main',
        levelRange: { min: 17, max: 17 },
        region: 'Absalom · Grand Lodge Deep Reliquary',
        ventureCaptain: 'Venture-Captain Ambrus Valsin',
        premise:
          'Defend Skyreach and the Vault of Keys alongside the Three Deans and allied factions when the cabal launches an all-out assault on the Grand Lodge’s own First Age relays.',
        continuityHooks: [
          'Allied Deans, Tessa Vane, Dalen Korr, and Venture-Captains rally to your squad’s side based on past standing.',
        ],
        linkedSessionId: 'session-21-siege-of-the-vault-of-keys',
      },
      {
        chapterNumber: 22,
        sessionNumber: 22,
        title: 'Echoes of the Fallen Pathfinders',
        chapterKind: 'side',
        sideStoryTag: 'Legendary Interlude',
        levelRange: { min: 18, max: 18 },
        region: 'Absalom · Maze of the Open Road',
        ventureCaptain: 'Master Marcos Farabellus',
        premise:
          'A mythic character interlude: walk the shifting demiplane of the Maze of the Open Road to test your squad’s resolve against storied Pathfinder wardens and forge a legendary resonance key from your Chronicles.',
        continuityHooks: [
          'Celebrates your characters’ personal story hooks and grants a bespoke mythic boon for the finale.',
        ],
        linkedSessionId: 'session-22-echoes-of-the-fallen-pathfinders',
      },
      {
        chapterNumber: 23,
        sessionNumber: 23,
        title: 'The Axis Conjunction',
        chapterKind: 'main',
        levelRange: { min: 18, max: 18 },
        region: 'The Outer Sphere · Planar Fold of Axis',
        ventureCaptain: 'Master Sorrina Westyr',
        premise:
          'Step through a tearing planar fault into an axiomite-contested pocket of Axis where the Starstone’s harmonic echo threatens to rewrite Golarion’s ley-lines.',
        continuityHooks: [
          'Secures planar stabilization anchors needed to survive the Starstone chasm itself.',
        ],
        linkedSessionId: 'session-23-the-axis-conjunction',
      },
      {
        chapterNumber: 24,
        sessionNumber: 24,
        title: 'The Eve of Convergence',
        chapterKind: 'main',
        levelRange: { min: 19, max: 19 },
        region: 'Absalom · Ascendant Court & Starstone Ring',
        ventureCaptain: 'The Decemvirate',
        premise:
          'As mythic tremors shake every district of Absalom, hold the bridges of the Ascendant Court against extraplanar heralds and shatter the outer wards sealing the Starstone chasm.',
        continuityHooks: [
          'Earns your squad’s ascension to Level 20 and opens the descent into the Starstone Echo.',
        ],
        linkedSessionId: 'session-24-the-eve-of-convergence',
      },
    ],
  },
  {
    actNumber: 7,
    title: 'Act VII · Crown of the First Age',
    levelBand: 'Level 20 Capstone',
    region: 'Absalom · The Starstone Chasm & Harmonic Nexus',
    summary:
      'At the pinnacle of Level 20 power, the Decemvirate entrusts the fate of Absalom and the Inner Sea to your squad for a two-part mythic finale beneath the Starstone itself.',
    chapters: [
      {
        chapterNumber: 25,
        sessionNumber: 25,
        title: 'Descent into the Starstone Echo',
        chapterKind: 'main',
        levelRange: { min: 20, max: 20 },
        region: 'Absalom · Starstone Chasm & Sub-Cathedral',
        ventureCaptain: 'The Decemvirate & Three Deans',
        premise:
          'Lead the Decemvirate’s vanguard into the impossible architecture beneath the Starstone Cathedral, dismantling the cabal’s reality-warping anchors and defeating their ascended champions.',
        continuityHooks: [
          'Draws upon every faction alliance and world consequence earned across Acts I–VI.',
        ],
        linkedSessionId: 'session-25-descent-into-the-starstone-echo',
      },
      {
        chapterNumber: 26,
        sessionNumber: 26,
        title: 'Crown of the First Age',
        chapterKind: 'main',
        levelRange: { min: 20, max: 20 },
        region: 'Absalom · The First Age Harmonic Nexus',
        ventureCaptain: 'The Decemvirate',
        premise:
          'Enter the radiant heart of the Starstone Echo Chamber at full Level 20 power, confront the mastermind and the awakened First Age Echo, and determine the fate of the Azlanti network across Golarion forever.',
        continuityHooks: [
          'Resolves every surviving foreshadowing seed and seals your squad’s legend in the Pathfinder Chronicles.',
        ],
        linkedSessionId: 'session-26-crown-of-the-first-age',
      },
    ],
  },
];
