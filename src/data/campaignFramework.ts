import { CampaignActPlan, WorldFlagMetadata } from '../types/pf2e';
import { FULLBODY_TOKEN_ASSETS, NPC_GENERATED_PORTRAITS } from './tokenAssets';

/**
 * Multi-Act Pathfinder Society Grand Campaign Roadmap for "Chronicles of the Starstone Echoes" (Levels 2–20).
 * 7 Acts · 26 Chapters (18 Main-Story Chapters + 8 Side Stories), building slowly from Absalom
 * Confirmation initiates at Level 2 to two Level 20 capstone sessions beneath the Starstone.
 * Chapters 1–4 are wired to built-in Session modules; Chapters 5–26 automatically bind
 * when matching SessionModule JSON files are imported or built from the roadmap.
 */
export const STARSTONE_ECHOES_ROADMAP: CampaignActPlan[] = [
  {
    actNumber: 1,
    title: 'Act I · Confirmations & Smugglers',
    levelBand: 'Levels 2–4',
    region: 'Absalom & The Cairnlands',
    summary:
      'Four Pathfinder initiates complete their Confirmation in Absalom, take on local Lodge commissions, and unravel an Aspis Consortium smuggling operation tapping a First Age resonance relay beneath Siege Tower Seven.',
    chapters: [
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
      },
    ],
  },
];

/**
 * Human-readable chronicle registry mapping internal worldFlags to player-facing
 * consequence entries, NPC attitude adjustments, and future campaign ripple notes.
 */
export const WORLD_FLAG_CATALOG: Record<string, WorldFlagMetadata> = {
  valsin_impressed: {
    flag: 'valsin_impressed',
    title: 'Venture-Captain Valsin’s Commendation',
    category: 'alliance',
    summary: 'Your squad’s candid introduction earned Ambrus Valsin’s personal endorsement in your Confirmation dossier.',
    rippleEffect: 'Valsin grants priority dispatch access and warmer introductions to Venture-Captains across the Inner Sea.',
    npcUpdates: [
      {
        npcId: 'npc-ambrus-valsin',
        newAttitude: 'Helpful',
        note: 'Impressed by the squad’s discipline and candor during Confirmation.',
      },
    ],
  },
  valsin_worry_spotted: {
    flag: 'valsin_worry_spotted',
    title: 'Spotted the Sealed Cairnlands Dispatch',
    category: 'intel',
    summary: 'You noticed Valsin’s private concern over an uncataloged Azlanti sub-vault beneath Siege Tower Seven.',
    rippleEffect: 'Gives you leverage when questioning Lodge leadership about the wider Starstone relay network.',
  },
  sparring_trial_won: {
    flag: 'sparring_trial_won',
    title: 'Passed Farabellus’s Readiness Trial',
    category: 'combat',
    summary: 'Defeated the Swords-School training constructs cleanly under Marcos Farabellus’s watch.',
    rippleEffect: 'Swords-School instructors recognize your squad’s tactical coordination.',
    npcUpdates: [
      {
        npcId: 'npc-marcos',
        newAttitude: 'Helpful',
        note: 'Praised the squad’s crisp flanking and battlefield poise in the sparring yard.',
      },
    ],
  },
  masters_tactics_boon: {
    flag: 'masters_tactics_boon',
    title: 'Boon of the Master of Swords',
    category: 'alliance',
    summary: 'Marcos Farabellus shared his personal field drills and flanking cadences with your squad.',
    rippleEffect: 'Unlocks martial training favors and future Swords-School requisitions in Absalom.',
    npcUpdates: [
      {
        npcId: 'npc-marcos',
        newAttitude: 'Helpful',
      },
    ],
  },
  kreighton_bypass_rubbing: {
    flag: 'kreighton_bypass_rubbing',
    title: 'Kreighton Shaine’s Azlanti Calibration Rubbing',
    category: 'intel',
    summary: 'Master Kreighton Shaine entrusted you with First Age astrolabe rubbings from the Scrolls archives.',
    rippleEffect: 'Provides bonus insight on Azlanti glyphs and ancient relays in future acts.',
    npcUpdates: [
      {
        npcId: 'npc-kreighton',
        newAttitude: 'Helpful',
        note: 'Delighted by your scholarly respect for First Age Azlanti records.',
      },
    ],
  },
  sorrina_ward_boon: {
    flag: 'sorrina_ward_boon',
    title: 'Sorrina Westyr’s Starstone Observation',
    category: 'alliance',
    summary: 'Earned the attention of the Master of Spells regarding resonant tremors around Absalom.',
    rippleEffect: 'Sorrina Westyr will assist your squad in decoding arcane anomalies in later chapters.',
    npcUpdates: [
      {
        npcId: 'npc-sorrina',
        newAttitude: 'Friendly',
        note: 'Monitors the Starstone harmonics alongside your squad’s field notes.',
      },
    ],
  },
  tessa_vault_key: {
    flag: 'tessa_vault_key',
    title: 'Archivist Tessa Vane’s Trust & Vault Key',
    category: 'alliance',
    summary: 'Gained Tessa Vane’s confidence at the Sunken Lantern Teahouse and secured her First Age blueprints.',
    rippleEffect: 'Tessa becomes an active research ally in the Grand Archive between expeditions.',
    npcUpdates: [
      {
        npcId: 'npc-tessa-vane',
        newAttitude: 'Friendly',
        note: 'Shared her private Siege Tower Seven schematics and backs your research.',
      },
    ],
  },
  dalen_route_intel: {
    flag: 'dalen_route_intel',
    title: 'Dalen Korr’s Cairnlands Trail Marks',
    category: 'alliance',
    summary: 'Scout Dalen Korr marked safe approaches and watch-posts across the northern Cairnlands.',
    rippleEffect: 'Dalen offers overland trail support and Horizon Hunters contacts on future deployments.',
    npcUpdates: [
      {
        npcId: 'npc-dalen',
        newAttitude: 'Friendly',
        note: 'Respects your squad’s wilderness preparation and readiness.',
      },
    ],
  },
  docks_ambush_cleared: {
    flag: 'docks_ambush_cleared',
    title: 'Cleared Aspis Smugglers at Pier Seven',
    category: 'combat',
    summary: 'Disrupted the Aspis Consortium’s midnight barge drop along the Puddles waterfront.',
    rippleEffect: 'Weakens Consortium supply lines in Absalom during Act I–II.',
  },
  courier_intercepted: {
    flag: 'courier_intercepted',
    title: 'Intercepted the Precipice Rooftop Courier',
    category: 'intel',
    summary: 'Ran down the Aspis runner across the Precipice Quarter and denied reinforcements to Tower Seven.',
    rippleEffect: 'Consortium handlers in Absalom are forced onto the defensive in Session 2.',
  },
  chase_caught_courier: {
    flag: 'chase_caught_courier',
    title: 'Captured Aspis Dispatch Satchel',
    category: 'intel',
    summary: 'Secured coded Consortium route notes during the Precipice Quarter chase.',
    rippleEffect: 'Reveals encrypted drop-points across Absalom’s harbor districts.',
  },
  causeway_counter_ambush: {
    flag: 'causeway_counter_ambush',
    title: 'Turned the Cairnlands Ambush',
    category: 'intel',
    summary: 'Uncovered the Aspis roadblock signal plan ahead of time and turned the tables on their ambushers.',
    rippleEffect: 'Earns tactical respect from Absalom’s Watch and Cairnlands scouts.',
  },
  causeway_ambush_cleared: {
    flag: 'causeway_ambush_cleared',
    title: 'Secured the Cairnlands Causeway',
    category: 'combat',
    summary: 'Broke the Aspis ambush squad guarding the north road toward Siege Tower Seven.',
    rippleEffect: 'Keeps the supply road to the Cairnlands open for Society recovery teams.',
  },
  secret_stair_discovered: {
    flag: 'secret_stair_discovered',
    title: 'Uncovered the Azlanti Service Stair',
    category: 'intel',
    summary: 'Found the hidden First Age staircase bypassing Tower Seven’s upper kill-zone.',
    rippleEffect: 'Proves your squad’s keen eye for concealed Azlanti architecture.',
  },
  vault_climax_won: {
    flag: 'vault_climax_won',
    title: 'Breached Siege Tower Seven’s Upper Vault',
    category: 'combat',
    summary: 'Overcame the clockwork sentry and Aspis vanguard holding the ruined siege tower.',
    rippleEffect: 'Secured the upper tower for Pathfinder Society cataloging.',
  },
  sanctum_climax_won: {
    flag: 'sanctum_climax_won',
    title: 'Victory in the Azlanti Resonance Sanctum',
    category: 'combat',
    summary: 'Defeated the Overcharged Resonance Construct and forced Factor Korvyn’s surrender.',
    rippleEffect: 'Your Confirmation triumph becomes the centerpiece of your Pathfinder Chronicle.',
  },
  korvyn_interrogated: {
    flag: 'korvyn_interrogated',
    title: 'Extracted the Split-Astrolabe Lead from Factor Korvyn',
    category: 'intel',
    summary: 'Korvyn confessed his anonymous patron pays in Alkenstar pyrite-wax coin stamped with a split brass astrolabe.',
    rippleEffect: 'Directly unlocks the investigation trail for Session 2 (The Alkenstar Ledger) and Act III.',
    npcUpdates: [
      {
        npcId: 'npc-factor-korvyn',
        addNpcIfMissing: {
          id: 'npc-factor-korvyn',
          name: 'Factor Korvyn',
          role: 'Captured Aspis Consortium Overseer',
          faction: 'Aspis Consortium',
          attitude: 'Hostile',
          summary:
            'Held in Absalom Watch custody after surrendering beneath Siege Tower Seven. Revealed an anonymous buyer using Alkenstar pyrite wax and a split brass astrolabe.',
          portraitUrl: FULLBODY_TOKEN_ASSETS.aspisAgent,
        },
      },
    ],
  },
  relay_secured_archive: {
    flag: 'relay_secured_archive',
    title: 'Grand Archive Protocol: Cataloged the Resonance Core',
    category: 'relic',
    summary: 'Delivered the intact Resonance Core and complete harmonic sketches to Master Kreighton Shaine.',
    rippleEffect: 'Grand Archive scholars can decode the remaining Starstone relay bearings faster in Act II.',
  },
  relay_sealed_vigilant: {
    flag: 'relay_sealed_vigilant',
    title: 'Vigilant Seal Protocol: Dampened the Starstone Conduit',
    category: 'relic',
    summary: 'Reversed the crystal shunts to seal the Tower Seven conduit safely from rival exploitation.',
    rippleEffect: 'Vigilant Seal leadership commends your caution and denies the enemy an Absalom relay anchor.',
  },
  relay_attuned_horizon: {
    flag: 'relay_attuned_horizon',
    title: 'Horizon Hunters Protocol: Attuned Squad Wayfinders',
    category: 'relic',
    summary: 'Attuned your four Wayfinders to the relay’s golden chime, imprinting a faint bearing toward the southern seas.',
    rippleEffect: 'Your Wayfinders quietly vibrate whenever you draw near dormant Azlanti relays across the Inner Sea.',
  },
  // ---- Session 1 role-play consequences ----
  dalen_confessed: {
    flag: 'dalen_confessed',
    title: 'Dalen Korr’s Confession',
    category: 'intel',
    summary: 'Dalen admitted he sold a copy of his Tower Seven survey to a stranger to pay his sister Lira’s debt-bond.',
    rippleEffect: 'Whoever bought the survey knew exactly where to dig. Lira’s bond is still held in the Puddles.',
  },
  docks_kid_spared: {
    flag: 'docks_kid_spared',
    title: 'A Puddles Runner Spared',
    category: 'alliance',
    summary: 'You warned a Puddles rope-runner to flee before the pier fight.',
    rippleEffect: 'The kid remembers your faces, and the Puddles hears that Pathfinders look before they swing.',
  },
  korvyn_released: {
    flag: 'korvyn_released',
    title: 'Factor Korvyn Walks Free',
    category: 'faction',
    summary: 'You traded Korvyn’s freedom for his buyer’s courier route.',
    rippleEffect: 'Korvyn is loose in the Inner Sea and owes you a debt he resents. Valsin will ask about the missing prisoner.',
  },
  korvyn_traded_truth: {
    flag: 'korvyn_traded_truth',
    title: 'A Truth for a Truth',
    category: 'intel',
    summary: 'Korvyn revealed that his buyer knew your squad’s names before the sparring trial.',
    rippleEffect: 'Someone inside the Grand Lodge has been passing names to the split-astrolabe buyer.',
  },
  // Choice flags (choice:<id>:<value>) are listed under Role-Play Choices, not here,
  // but they can still drive NPC attitude changes when the session is recorded.
  'choice:s1_dalen_secret:kept': {
    flag: 'choice:s1_dalen_secret:kept',
    title: 'Kept Dalen’s Secret',
    category: 'alliance',
    summary: 'You kept Dalen’s survey sale from Tessa.',
    rippleEffect: 'Dalen owes you. Tessa may learn the truth later.',
    npcUpdates: [{ npcId: 'npc-dalen', newAttitude: 'Friendly', note: 'Trusts the squad with a secret about his sister’s debt.' }],
  },
  'choice:s1_dalen_secret:urged_confession': {
    flag: 'choice:s1_dalen_secret:urged_confession',
    title: 'Urged Dalen to Confess',
    category: 'alliance',
    summary: 'You pushed Dalen to tell Tessa himself.',
    rippleEffect: 'Dalen plans to confess after the Confirmation.',
    npcUpdates: [{ npcId: 'npc-dalen', newAttitude: 'Friendly', note: 'Respects the squad for pushing him to come clean.' }],
  },
  'choice:s1_dalen_secret:told_tessa': {
    flag: 'choice:s1_dalen_secret:told_tessa',
    title: 'Told Tessa About Dalen',
    category: 'alliance',
    summary: 'You reported Dalen’s survey sale to Tessa.',
    rippleEffect: 'Dalen’s license is suspended. Tessa trusts your reports.',
    npcUpdates: [
      { npcId: 'npc-dalen', newAttitude: 'Unfriendly', note: 'Lost his Archive license after the squad reported his survey sale.' },
      { npcId: 'npc-tessa-vane', newAttitude: 'Friendly', note: 'Trusts the squad to report the truth, even when it costs a friend.' },
    ],
  },
  'choice:s1_korvyn_fate:society': {
    flag: 'choice:s1_korvyn_fate:society',
    title: 'Korvyn Held by the Society',
    category: 'faction',
    summary: 'You brought Korvyn to Valsin instead of the Watch.',
    rippleEffect: 'Korvyn is held beneath the Grand Lodge.',
    npcUpdates: [{ npcId: 'npc-ambrus-valsin', note: 'Holding Factor Korvyn beneath the Lodge for quiet questioning.' }],
  },
  // ---- Session 2: The Sunken Lantern's Debt ----
  s2_lantern_ward_known: {
    flag: 's2_lantern_ward_known',
    title: 'Master Westyr’s Harmonic Counter-Ward',
    category: 'intel',
    summary: 'Attuned your squad’s Wayfinders with Master Sorrina Westyr to resist necrotic-harmonic haunts.',
    rippleEffect: 'Sorrina keeps watch over your Wayfinders as harmonic disturbances widen across Kortos.',
    npcUpdates: [
      {
        npcId: 'npc-sorrina',
        newAttitude: 'Friendly',
        note: 'Impressed by the squad’s arcane discipline during the Precipice Quarter commission.',
        addNpcIfMissing: {
          id: 'npc-sorrina',
          name: 'Master Sorrina Westyr',
          role: 'Master of Spells (Grand Lodge)',
          faction: 'Grand Archive',
          attitude: 'Friendly',
          summary: 'Oread Master of Spells tracking First Age harmonic ripples from the Astral Gallery in Skyreach.',
          portraitUrl: NPC_GENERATED_PORTRAITS.sorrinaWestyr,
        },
      },
    ],
  },
  s2_calisro_ally: {
    flag: 's2_calisro_ally',
    title: 'Backed by Venture-Captain Calisro Benarry',
    category: 'alliance',
    summary: 'Earned the respect of Horizon Hunters leader Calisro Benarry at The Sunken Lantern.',
    rippleEffect: 'Calisro holds four berths ready for your squad when the trail sails west to Diobel in Act II.',
    npcUpdates: [
      {
        npcId: 'npc-calisro',
        newAttitude: 'Friendly',
        addNpcIfMissing: {
          id: 'npc-calisro',
          name: 'Venture-Captain Calisro Benarry',
          role: 'Horizon Hunters Faction Leader',
          faction: 'Horizon Hunters',
          attitude: 'Friendly',
          summary: 'Bold half-orc mariner tracking Aspis salvage traffic between Absalom’s Puddles and Diobel.',
          portraitUrl: NPC_GENERATED_PORTRAITS.calisroBenarry,
        },
      },
    ],
  },
  s2_lantern_key_gained: {
    flag: 's2_lantern_key_gained',
    title: 'Dalen Korr’s Old Watch Key',
    category: 'alliance',
    summary: 'Won Scout Dalen Korr’s full trust at The Sunken Lantern and received an iron survey key to House Vaelen.',
    rippleEffect: 'Opens House Vaelen’s side latch cleanly and solidifies Dalen’s loyalty across Absalom and the Cairnlands.',
    npcUpdates: [
      { npcId: 'npc-dalen', newAttitude: 'Friendly', note: 'Entrusted the squad with an old Watch key to House Vaelen.' },
    ],
  },
  s2_cutthroat_caught: {
    flag: 's2_cutthroat_caught',
    title: 'Intercepted the Precipice Alley Runner',
    category: 'intel',
    summary: 'Ran down a Split-Astrolabe cutthroat across the rain-slick Precipice rooftops before they could raise the alarm.',
    rippleEffect: 'Disrupted the debt-broker’s warning network and stripped their cellar reinforcements.',
  },
  s2_cellar_flank_found: {
    flag: 's2_cellar_flank_found',
    title: 'Mapped the Storm-Culvert Breach',
    category: 'intel',
    summary: 'Uncovered a quiet masonry breach running beneath House Vaelen’s southern cellar wall.',
    rippleEffect: 'Caught the Sunken Lantern Sanctum defenders flat-footed during the final clash.',
  },
  s2_joists_mapped: {
    flag: 's2_joists_mapped',
    title: 'Charted House Vaelen’s Rotting Joists',
    category: 'intel',
    summary: 'Read the load-bearing timbers across House Vaelen’s upper floor before triggering the undead watch.',
    rippleEffect: 'Kept the squad sure-footed and quick on the draw inside the collapsed Chelish townhouse.',
  },
  s2_milo_forgiven: {
    flag: 's2_milo_forgiven',
    title: 'Shielded Courier Milo Fenwick',
    category: 'alliance',
    summary: 'Freed Milo Fenwick in House Vaelen and promised to clear his brother Tomas’s extortion bond.',
    rippleEffect: 'Milo becomes a devoted Archive informant across Absalom’s Foreign Quarter and Puddles.',
  },
  s2_milo_tribunal: {
    flag: 's2_milo_tribunal',
    title: 'Held Milo Fenwick Accountable',
    category: 'faction',
    summary: 'Rescued Milo Fenwick while insisting he answer honestly to Archivist Tessa Vane for taking the folio.',
    rippleEffect: 'Tessa commends your fairness and keeps Milo on supervised probation in the Scrolls Wing.',
  },
  s2_milo_spotter: {
    flag: 's2_milo_spotter',
    title: 'Milo Earned His Pardon in the Field',
    category: 'alliance',
    summary: 'Put Milo Fenwick to work calling out undead sentries and hazards inside House Vaelen to earn his pardon.',
    rippleEffect: 'Milo grows steadier under pressure and proves a resourceful ally in future Absalom jobs.',
  },
  s2_fountain_cleared: {
    flag: 's2_fountain_cleared',
    title: 'Cleared the Broken Angel Fountain',
    category: 'combat',
    summary: 'Defeated the Split-Astrolabe shadow assassin and street lookouts guarding House Vaelen’s approach.',
    rippleEffect: 'Precipice Quarter watch-crews know Pathfinders do not back down after dark.',
  },
  s2_alley_gauntlet_cleared: {
    flag: 's2_alley_gauntlet_cleared',
    title: 'Broke the Debt-Broker’s Lantern-Alley Sweep',
    category: 'combat',
    summary: 'Fought through an Aspis street sweep team—enforcer, alley arcanist, and gutter rat—outside House Vaelen.',
    rippleEffect: 'Cuts the Puddles debt-broker’s street muscle thin before Session 3.',
  },
  s2_cellar_climax_won: {
    flag: 's2_cellar_climax_won',
    title: 'Reclaimed Vaelen’s Astrolabe Rubbings',
    category: 'relic',
    summary: 'Overcame the Lantern-Bound Archivist and Split-Astrolabe infiltrator inside House Vaelen’s flooded cellar.',
    rippleEffect: 'Grand Archive scholars now hold the triangulated Kortos map pointing to the Puddles, Diobel, and Aroden’s Arch.',
    npcUpdates: [
      { npcId: 'npc-tessa-vane', newAttitude: 'Friendly', note: 'Grateful for the safe recovery of Milo Fenwick and Vaelen’s astrolabe rubbings.' },
    ],
  },
  s2_vaelen_blessing: {
    flag: 's2_vaelen_blessing',
    title: 'Archivist Corvus Vaelen’s Parting Cipher',
    category: 'relic',
    summary: 'Honored Archivist Corvus Vaelen by name using Kreighton Shaine’s lore before guiding his spirit to rest.',
    rippleEffect: 'Vaelen etched three Azlanti harmonic tones onto your Wayfinder—easing future First Age glyph checks.',
  },
  s2_lantern_released: {
    flag: 's2_lantern_released',
    title: 'Laid Archivist Vaelen to Rest',
    category: 'alliance',
    summary: 'Quenched the Haunted Emerald Lantern and released Archivist Corvus Vaelen’s spirit peacefully.',
    rippleEffect: 'Vaelen’s parting star-name aids decoding Azlanti glyphs in Act II.',
  },
  s2_lantern_sealed: {
    flag: 's2_lantern_sealed',
    title: 'Iron-Sealed the Emerald Lantern',
    category: 'relic',
    summary: 'Locked the Haunted Emerald Lantern under Vigilant Seal containment protocol.',
    rippleEffect: 'Vigilant Seal wardens commend your discipline and supply counter-wards for Session 3.',
  },
  s2_lantern_archived: {
    flag: 's2_lantern_archived',
    title: 'Preserved the Emerald Harmonic Lens',
    category: 'relic',
    summary: 'Stabilized the emerald lantern’s First Age lens intact for Grand Archive research.',
    rippleEffect: 'Accelerates Grand Archive triangulation of the Starstone relay network.',
  },
  s2_bonds_burned: {
    flag: 's2_bonds_burned',
    title: 'Burned the Puddles Debt-Bonds',
    category: 'alliance',
    summary: 'Torched the pyrite-stamped extortion contracts—freeing Tomas Fenwick, Lira Korr, and a dozen Absalom debtors.',
    rippleEffect: 'Dalen Korr and Puddles dockfolk remember your mercy; Valsin must raid Transfer House Four without paper warrants.',
    npcUpdates: [
      { npcId: 'npc-dalen', newAttitude: 'Helpful', note: 'Fiercely grateful after the squad burned his sister Lira’s extortion bond in House Vaelen.' },
    ],
  },
  s2_bonds_to_valsin: {
    flag: 's2_bonds_to_valsin',
    title: 'Secured Pyrite Debt-Ledger for Valsin',
    category: 'faction',
    summary: 'Delivered the intact debt-bond ledger to Venture-Captain Valsin as legal proof of Aspis extortion.',
    rippleEffect: 'Grants Absalom Watch backing for Session 3 (The Alkenstar Ledger) in the Puddles.',
  },
  s2_bonds_split: {
    flag: 's2_bonds_split',
    title: 'Quietly Freed Lira & Tomas’s Bonds',
    category: 'alliance',
    summary: 'Slipped Lira Korr’s and Tomas Fenwick’s debt-bonds free before handing the rest of the ledger to the Lodge.',
    rippleEffect: 'Dalen and Milo owe you quietly while Valsin still holds enough evidence to strike the Puddles transfer house.',
    npcUpdates: [
      { npcId: 'npc-dalen', newAttitude: 'Helpful', note: 'Quietly relieved that the squad rescued his sister Lira’s debt-bond.' },
    ],
  },

  // ---- Session 3: The Alkenstar Ledger ----
  s3_watch_warrant: {
    flag: 's3_watch_warrant',
    title: 'Absalom Watch Raid Warrant',
    category: 'faction',
    summary: 'Secured official Absalom Watch backing for the raid on Aspis Transfer House Four.',
    rippleEffect: 'Watch marshals seal the outer Puddles canals so Overseer Vexen cannot smuggle crates out by barge.',
    npcUpdates: [
      { npcId: 'npc-ambrus-valsin', newAttitude: 'Helpful', note: 'Commended the squad’s clean coordination with Absalom’s legal authorities.' },
    ],
  },
  s3_foundry_blueprints: {
    flag: 's3_foundry_blueprints',
    title: 'Seized Pyrite Foundry Schematics',
    category: 'combat',
    summary: 'Raided the Clockwork Quarter workshop and captured Alkenstar mainspring and vault schematics.',
    rippleEffect: 'Reveals how the Split-Astrolabe cabal is refitting First Age clockwork constructs in Absalom.',
  },
  s3_floorplan_secured: {
    flag: 's3_floorplan_secured',
    title: 'Mapped Transfer House Four',
    category: 'intel',
    summary: 'Earned the trust of Puddles dockfolk to chart Transfer House Four’s smuggler pier and upper mezzanine.',
    rippleEffect: 'Puddles barge-pilots and dockmasters regard your squad as reliable protectors of the waterfront.',
  },
  s3_courier_caught: {
    flag: 's3_courier_caught',
    title: 'Intercepted the Pyrite Canal Runner',
    category: 'intel',
    summary: 'Ran down Overseer Vexen’s pyrite courier across the Puddles canals before the warning reached the pier.',
    rippleEffect: 'Denied reinforcements to Transfer House Four and captured cipher keys to the Alkenstar ledger.',
  },
  s3_vault_cipher_known: {
    flag: 's3_vault_cipher_known',
    title: 'Cracked the Alkenstar Pyrite Cipher',
    category: 'intel',
    summary: 'Decoded the double-entry pyrite bookkeeping linking Alkenstar gunworks bullion to Absalom drops.',
    rippleEffect: 'Accelerates Grand Archive audits and confirms an unnamed Alkenstar broker financing the cabal.',
    npcUpdates: [
      { npcId: 'npc-tessa-vane', newAttitude: 'Helpful', note: 'Impressed by the squad’s archival cipher work on the Alkenstar accounts.' },
    ],
  },
  s3_pier_cleared: {
    flag: 's3_pier_cleared',
    title: 'Cleared the Puddles Smuggler Pier',
    category: 'combat',
    summary: 'Defeated the Aspis pier captain and skiff gunners guarding Transfer House Four’s canal approach.',
    rippleEffect: 'Cuts off the Consortium’s midnight barge deliveries inside Absalom harbor.',
  },
  s3_warehouse_cleared: {
    flag: 's3_warehouse_cleared',
    title: 'Breached Transfer House Four',
    category: 'combat',
    summary: 'Broke through the Aspis transfer captain and ledger arcanist holding the main warehouse floor.',
    rippleEffect: 'Shatters the Consortium’s front operations in the Puddles district.',
  },
  s3_vault_climax_won: {
    flag: 's3_vault_climax_won',
    title: 'Toppled Split-Astrolabe Overseer Vexen',
    category: 'combat',
    summary: 'Defeated Overseer Vexen and the iron vault’s clockwork warden before the Alkenstar Ledger could be burned.',
    rippleEffect: 'Exposes the hidden Split-Astrolabe cabal operating behind the Aspis Consortium.',
  },
  s3_vexen_captured: {
    flag: 's3_vexen_captured',
    title: 'Delivered Overseer Vexen to Skyreach',
    category: 'faction',
    summary: 'Brought Split-Astrolabe Overseer Vexen back to the Grand Lodge in manacles for Decemvirate questioning.',
    rippleEffect: 'Pathfinder intelligence extracts leads on both the Cairnlands survey stakes and Alkenstar brokers.',
    npcUpdates: [
      { npcId: 'npc-ambrus-valsin', newAttitude: 'Helpful', note: 'Secured a high-value Split-Astrolabe prisoner for Grand Lodge interrogation.' },
    ],
  },
  s3_vexen_to_watch: {
    flag: 's3_vexen_to_watch',
    title: 'Handed Overseer Vexen to Absalom Watch',
    category: 'faction',
    summary: 'Turned Overseer Vexen over to Absalom Watch marshals to answer publicly for Puddles extortion and arson.',
    rippleEffect: 'Earns lasting civic goodwill in Absalom’s harbor districts and strengthens Watch cooperation.',
  },
  s3_ledger_intact: {
    flag: 's3_ledger_intact',
    title: 'Recovered the Alkenstar Ledger Intact',
    category: 'relic',
    summary: 'Saved the pyrite-wax Alkenstar Ledger from the vault brazier and delivered it to the Grand Archive.',
    rippleEffect: 'Names the coastal salvage brig "Gilded Barnacle" in Diobel and the Cairnlands brass survey shipments.',
    npcUpdates: [
      { npcId: 'npc-tessa-vane', newAttitude: 'Helpful', note: 'Entrusted with the preserved Alkenstar Ledger in the Scrolls Wing.' },
    ],
  },
  s3_cairnlands_stakes_spotted: {
    flag: 's3_cairnlands_stakes_spotted',
    title: 'Traced the Cairnlands Brass Stakes',
    category: 'intel',
    summary: 'Spotted six brass survey stake shipments bound for the Northern Cairnlands Watch-Road inside the ledger.',
    rippleEffect: 'Directly alerts Scout Dalen Korr ahead of Session 4: Wolves of the Cairnlands.',
  },
  s3_diobel_ship_named: {
    flag: 's3_diobel_ship_named',
    title: 'Identified the Salvage Brig "Gilded Barnacle"',
    category: 'intel',
    summary: 'Uncovered harbor manifests naming the Diobel salvage brig hauling an Azlanti tuning prism.',
    rippleEffect: 'Calisro Benarry tracks the vessel’s anchorage to launch Act II: Shadows Over Diobel.',
    npcUpdates: [
      {
        npcId: 'npc-calisro',
        newAttitude: 'Friendly',
        note: 'Tracking the Gilded Barnacle out of Diobel based on the squad’s Puddles ledger intel.',
        addNpcIfMissing: {
          id: 'npc-calisro',
          name: 'Venture-Captain Calisro Benarry',
          role: 'Horizon Hunters Faction Leader',
          faction: 'Horizon Hunters',
          attitude: 'Friendly',
          summary: 'Bold half-orc mariner tracking Aspis salvage traffic between Absalom’s Puddles and Diobel.',
          portraitUrl: NPC_GENERATED_PORTRAITS.calisroBenarry,
        },
      },
    ],
  },
  s3_alkenstar_broker_traced: {
    flag: 's3_alkenstar_broker_traced',
    title: 'Tracked Pyrite Bullion to Alkenstar',
    category: 'intel',
    summary: 'Linked Transfer House Four’s bullion bars to an anonymous split-astrolabe financier inside Alkenstar.',
    rippleEffect: 'Seeds the Mana Wastes financial trail that drives Act III of the campaign.',
  },

  // ---- Session 4: Wolves of the Cairnlands ----
  s4_hound_weakness_known: {
    flag: 's4_hound_weakness_known',
    title: 'Diagnosed Siege-Hound Relay Coils',
    category: 'intel',
    summary: 'Identified exposed Alkenstar copper relay coils inside the corrupted siege-hounds.',
    rippleEffect: 'Confirmed electricity strikes overload their mainsprings across the Cairnlands.',
  },
  s4_raider_camp_cleared: {
    flag: 's4_raider_camp_cleared',
    title: 'Cleared the Bonekeep Raider Outpost',
    category: 'combat',
    summary: 'Defeated the Cairnlands raider chief and Aspis sapper hoarding stolen pilgrim goods at the north tower.',
    rippleEffect: 'Strips the Watch-Fort garrison of local scavenger scouts and recovers Horizon Hunters medical gear.',
  },
  s4_ambush_timing_known: {
    flag: 's4_ambush_timing_known',
    title: 'Learned the Caravan Ambush Window',
    category: 'intel',
    summary: 'Won Caravan Master Halrik’s trust at Milepost Six to intercept the Bonekeep road ambush in time.',
    rippleEffect: 'Absalom merchant caravans remember the squad’s swift protection on the northern road.',
  },
  s4_caravan_guild_ally: {
    flag: 's4_caravan_guild_ally',
    title: 'Backed by the Kortos Caravan Factors',
    category: 'alliance',
    summary: 'Earned Caravan Master Halrik’s lasting gratitude and merchant-guild introductions across the Isle of Kortos.',
    rippleEffect: 'Opens friendly contacts and trade doors along the overland road to Diobel in Act II.',
  },
  s4_bastion_breach_mapped: {
    flag: 's4_bastion_breach_mapped',
    title: 'Tracker Ysra’s Watch-Fort Breach',
    category: 'intel',
    summary: 'Charted the crumbled northern breach in the Watch-Fort bastion with Cairnlands Tracker Ysra.',
    rippleEffect: 'Let the squad hit the Aspis demolitionist line before their deadfall charges could trigger.',
  },
  s4_relay_hound_caught: {
    flag: 's4_relay_hound_caught',
    title: 'Captured the Brass Relay-Hound',
    category: 'intel',
    summary: 'Ran down a clockwork pack-runner across Bonekeep Ridge and pried loose its azimuth cylinder.',
    rippleEffect: 'Cut off the Watch-Fort’s perimeter warning and revealed the outer Absalom harmonic geometry.',
  },
  s4_ring_mapped: {
    flag: 's4_ring_mapped',
    title: 'Mapped the Outer Cairnlands Harmonic Ring',
    category: 'relic',
    summary: 'Decoded the First Age brass stake azimuths revealing seven resonance stakes encircling Absalom.',
    rippleEffect: 'Gives the Grand Archive crucial triangulation data for every Starstone relay in Acts II–VII.',
  },
  s4_caravan_ambush_cleared: {
    flag: 's4_caravan_ambush_cleared',
    title: 'Saved the Bonekeep Pilgrim Caravan',
    category: 'combat',
    summary: 'Destroyed the corrupted siege-hounds and raider outrider attacking the overturned pilgrim wagon.',
    rippleEffect: 'Reopens the Northern Watch-Road to safe pilgrim and merchant travel.',
  },
  s4_watchfort_breach_cleared: {
    flag: 's4_watchfort_breach_cleared',
    title: 'Shattered the Watch-Fort Demolitionists',
    category: 'combat',
    summary: 'Overcame the Aspis field demolitionist, siege-hound, and spotter holding the ruined bastion.',
    rippleEffect: 'Cleared the path straight into the Watch-Fort’s glowing First Age survey plaza.',
  },
  s4_stake_climax_won: {
    flag: 's4_stake_climax_won',
    title: 'Felled the Overclocked Alpha Siege-Hound',
    category: 'combat',
    summary: 'Destroyed the Split-Astrolabe cabal’s overclocked Alpha Siege-Hound and captured their field surveyor.',
    rippleEffect: 'Ends the Cairnlands siege-hound terror and secures the Act I finale victory.',
  },
  s4_stake_preserved: {
    flag: 's4_stake_preserved',
    title: 'Extracted the Brass Survey Stake Intact',
    category: 'relic',
    summary: 'Carefully disarmed and hauled the First Age Brass Survey Stake intact to the Grand Archive.',
    rippleEffect: 'Archivist Tessa Vane and Master Sorrina can reverse-engineer the cabal’s harmonic tuning.',
    npcUpdates: [
      { npcId: 'npc-tessa-vane', newAttitude: 'Helpful', note: 'Thrilled to study the intact Cairnlands First Age survey stake.' },
    ],
  },
  s4_stake_shattered: {
    flag: 's4_stake_shattered',
    title: 'Shattered the Cairnlands Survey Stake',
    category: 'relic',
    summary: 'Smashed the Watch-Fort survey stake’s quartz heart on the spot so the cabal could never retune it.',
    rippleEffect: 'Permanently breaks the northern node of the Split-Astrolabe circuit around Absalom.',
  },
  s4_stake_sealed: {
    flag: 's4_stake_sealed',
    title: 'Lead-Sealed the Watch-Fort Survey Stake',
    category: 'faction',
    summary: 'Bound the humming brass stake under Vigilant Seal containment and Horizon Hunters perimeter watch.',
    rippleEffect: 'Silences the relay safely while preserving its historic First Age azimuth markers in situ.',
  },
  s4_dalen_loyal: {
    flag: 's4_dalen_loyal',
    title: 'Scout Dalen Korr’s Trail-Oath',
    category: 'alliance',
    summary: 'Won Scout Dalen Korr’s lasting loyalty across the Bonekeep Watch-Road.',
    rippleEffect: 'Dalen’s Horizon Hunters guard Absalom’s northern flank while your squad sails west to Diobel.',
    npcUpdates: [
      { npcId: 'npc-dalen', newAttitude: 'Helpful', note: 'Swore a Horizon Hunters trail-oath after clearing the Bonekeep Watch-Road together.' },
    ],
  },
  s4_diobel_manifest_confirmed: {
    flag: 's4_diobel_manifest_confirmed',
    title: 'Confirmed the Diobel Tuning Prism Trail',
    category: 'intel',
    summary: 'Captured Split-Astrolabe field orders confirming the "Gilded Barnacle" sails from Diobel with an Azlanti tuning prism.',
    rippleEffect: 'Launches Act II: Ports of the Starstone Isle with Venture-Captain Calisro Benarry.',
  },
  s4_act1_complete: {
    flag: 's4_act1_complete',
    title: 'Act I Complete: Veterans of Absalom & the Cairnlands',
    category: 'faction',
    summary: 'Completed all four chapters of Act I and earned Decemvirate authorization for coastal operations.',
    rippleEffect: 'Your squad sails west to Diobel at Level 5 as seasoned Pathfinder field agents.',
  },
  // Session 5 (Shadows Over Diobel)
  s5_baron_writ: {
    flag: 's5_baron_writ',
    title: 'Oyster-Baroness’s Pearl-Wax Customs Seal',
    category: 'alliance',
    summary: 'Outmaneuvered Oyster-Baroness Lady Marissa Varn in Diobel to claim her bonded customs warrant.',
    rippleEffect: 'Opens a bloodless walk-in route through Diobel’s customs lockup and earns lasting harbor pull.',
    npcUpdates: [
      { npcId: 'npc-oyster-baron', newAttitude: 'Friendly', note: 'Impressed by the squad’s nerve and sharp trade-craft at the Pearl-House Salon.' },
    ],
  },
  s5_baron_full_ally: {
    flag: 's5_baron_full_ally',
    title: 'Varn Pearl-House Coastal Charter',
    category: 'alliance',
    summary: 'Won Lady Marissa Varn’s full backing and private salvage charts for Diobel’s western coves.',
    rippleEffect: 'Grants safe Pathfinder anchorage and supply credit along the western Kortos coast.',
    npcUpdates: [
      { npcId: 'npc-oyster-baron', newAttitude: 'Helpful', note: 'Granted a private Kortos salvage warrant and permanent Society berth on her west wharf.' },
    ],
  },
  s5_semaphore_code: {
    flag: 's5_semaphore_code',
    title: 'Captured Aspis Cove Semaphore Cipher',
    category: 'intel',
    summary: 'Won the cove lantern shutter-code over Besmara’s knucklebone dice at the Barnacle & Bell.',
    rippleEffect: 'Lets the squad bluff or outflank the Aspis signal-cliff picket guarding the Gilded Barnacle.',
  },
  s5_crew_divided: {
    flag: 's5_crew_divided',
    title: 'Rattled the Gilded Barnacle’s Crew',
    category: 'intel',
    summary: 'Planted sea-curse shanties and dockside doubts among Captain Varnish’s off-duty deckhands.',
    rippleEffect: 'Leaves the salvage brig’s officers Off-Guard during the opening round of the boarding climax.',
  },
  s5_brig_captured: {
    flag: 's5_brig_captured',
    title: 'Captured the Salvage Brig "Gilded Barnacle"',
    category: 'combat',
    summary: 'Boarded the Aspis brig in Diobel’s smuggler cove, defeated Captain Varnish and Tide Arcanist Veyra, and seized the cracked Azlanti tuning prism.',
    rippleEffect: 'Denies the Split-Astrolabe cabal a key tuning prism and opens the trail to Aroden’s Arch and Escadar.',
  },
  s5_aroden_arch_coords: {
    flag: 's5_aroden_arch_coords',
    title: 'Triangulated the Sunken Beacon of Aroden’s Arch',
    category: 'relic',
    summary: 'Traced the cracked tuning prism’s sympathetic hum directly to a submerged First Age signal tower beneath Aroden’s Arch.',
    rippleEffect: 'Sets the exact offshore coordinates for Session 7’s underwater beacon delve.',
  },
  s5_escadar_cipher_found: {
    flag: 's5_escadar_cipher_found',
    title: 'Escadar Naval Semaphore Cipher-Slip',
    category: 'intel',
    summary: 'Recovered a salt-stained Escadar semaphore schedule stamped with the split-astrolabe seal.',
    rippleEffect: 'Proves a Consortium mole inside Escadar’s harbor fortresses is relaying harmonics south to Alkenstar (Session 8).',
  },
  // Session 6 (The Cartographer's Reef)
  s6_marsh_bypass: {
    flag: 's6_marsh_bypass',
    title: 'Crossed Fogfen Marsh Dry-Shod',
    category: 'intel',
    summary: 'Navigated the sinking cedar boardwalks and Gozren totems cleanly past the drift-light bog ambush.',
    rippleEffect: 'Conserved full party resources for Otari Reef’s tide-locked sea cave.',
  },
  s6_corin_trusted: {
    flag: 's6_corin_trusted',
    title: 'Earned Hydrographer Corin Vance’s Trust',
    category: 'alliance',
    summary: 'Steadied Corin Vance’s stranded survey crew on the sea-cave sanctuary ledge before high tide peaked.',
    rippleEffect: 'Corin’s crew backs the squad with signal flares and coordinated extraction against Old Saltjaw.',
    npcUpdates: [
      { npcId: 'npc-shipwreck-cartographer', newAttitude: 'Helpful', note: 'Swore his survey crew to sail beside the squad after their Otari Reef rescue.' },
    ],
  },
  s6_hydrographic_charts_saved: {
    flag: 's6_hydrographic_charts_saved',
    title: 'Secured Inner Sea Hydrographic Soundings',
    category: 'relic',
    summary: 'Recovered Corin Vance’s waterproof depth charts mapping the slack-tide corridor into the Sunken Beacon of Aroden’s Arch.',
    rippleEffect: 'Provides a loyal Pathfinder survey crew and exact tidal dive timings for Session 7.',
  },
  s6_coral_gear_found: {
    flag: 's6_coral_gear_found',
    title: 'Recovered Coral-Encrusted Azlanti Gear',
    category: 'relic',
    summary: 'Pried a living-coral bronze clockwork gear from the Tide-Needle’s shattered rudder-post.',
    rippleEffect: 'Warns the squad that active submerged clockwork guardians patrol Aroden’s Arch in Session 7.',
  },
  s6_krooth_defeated: {
    flag: 's6_krooth_defeated',
    title: 'Vanquished Old Saltjaw of Otari Reef',
    category: 'combat',
    summary: 'Slew the apex brine reef krooth and caustic tide-pool ooze during the spring high-tide surge.',
    rippleEffect: 'Clears Otari’s coastal reefs for Society survey vessels and earns coastal fame.',
  },
};

export function describeWorldFlag(flag: string): WorldFlagMetadata {
  const known = WORLD_FLAG_CATALOG[flag];
  if (known) return known;

  const formatted = flag
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());

  return {
    flag,
    title: formatted,
    category: 'intel',
    summary: 'Recorded in your Pathfinder Chronicle during a campaign expedition.',
    rippleEffect: 'Carried forward automatically into future imported sessions and handoff packets.',
  };
}
