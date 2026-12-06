import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import {
  S8_CLIFF_SEACAVE_ENCOUNTER,
  S8_SEA_CISTERN_ENCOUNTER,
  S8_SEAWALL_LOCK_ENCOUNTER,
} from './sessionEightEncounters';

const escadarSeawallLockMap = FUTURE_SESSION_BATTLEMAPS.escadarSeawallLockMap;
const escadarSeaCisternMap = FUTURE_SESSION_BATTLEMAPS.escadarSeaCisternMap;
const escadarCliffSeacaveMap = FUTURE_SESSION_BATTLEMAPS.escadarCliffSeacaveMap;
const escadarFortressMap = FUTURE_SESSION_BATTLEMAPS.escadarFortressMap;

export const nodes: Record<string, SessionNode> = {
  // 1. COLD-OPEN CHASE RIGHT OFF THE GANGPLANK (Breaks S5-S7 Briefing Opener!)
  'node-s8-seawall-chase': {
    id: 'node-s8-seawall-chase',
    type: 'chase',
    title: 'Squall on the Breakwater: Intercept the Semaphore Courier',
    location: 'Escadar · Isle of Erran Storm-Slick Seawall',
    backdropUrl: escadarSeawallLockMap,
    narration:
      'Before the Wave-Chaser’s mooring hawser even hits Escadar’s rain-lashed bollards, Venture-Captain Calisro Benarry shouts and points across the breakwater! A cloaked figure in borrowed naval oilskins bolts from the harbor semaphore hut clutching a smoking brass dispatch cylinder—sprinting straight toward the flooded tidal locks!',
    quarryName: 'The Split-Astrolabe Semaphore Courier',
    maxRounds: 4,
    quarryLeadStart: 1,
    restAvailability: 'none',
    restReason: 'The courier is sprinting for the flooded breakwater locks—no time to pause!',
    winFlag: 's8_courier_caught',
    loseFlag: 's8_courier_escaped',
    winSummary:
      'You cut the courier off right beside the flooded tide-lock! As the oilskin hood drops away, pale rubbery skin ripples beneath—a Faceless Stalker sleeper-agent whistling for its seawall pack!',
    loseSummary:
      'The courier vaults the lock gate just ahead of your grasp and hurls the brass cylinder toward waiting shapeshifters—dragging you straight into a prepared seawall ambush!',
    nextNodeId: 'node-s8-seawall-lock-fight',
    obstacles: [
      {
        id: 'obs-s8-seawall-cargo',
        stageNumber: 1,
        title: 'Spilled Naval Rope-Coils & Storm Spray',
        description: 'Breaking whitecaps slam across the stone quay while startled dockhands scatter through wet cargo nets.',
        chasePointsRequired: 3,
        approaches: [
          {
            id: 'app-s8-1-acro',
            label: 'Vault Across the Wet Mooring Bollards (Acrobatics)',
            skill: 'acrobatics',
            dc: 22,
            flavor: 'Bound cleanly over slick hawser lines without losing stride.',
          },
          {
            id: 'app-s8-1-perf',
            label: 'Bark a Naval Deck-Order to Part the Dockhands (Performance)',
            skill: 'performance',
            dc: 22,
            flavor: 'Project an officer’s booming cadence so sailors clear a straight lane down the quay.',
          },
          {
            id: 'app-s8-1-nat',
            label: 'Time the Breakwater Wave-Trough Before Dashing (Nature)',
            skill: 'nature',
            dc: 22,
            flavor: 'Read the swell interval to sprint between crashing curtains of spray.',
          },
        ],
      },
      {
        id: 'obs-s8-seawall-gate',
        stageNumber: 2,
        title: 'Swinging Iron Lock-Bridge & Fog Lanterns',
        description: 'The fleeing courier kicks the counterweight lever, swinging the narrow tidal lock bridge halfway open over churning black water!',
        chasePointsRequired: 3,
        approaches: [
          {
            id: 'app-s8-2-ath',
            label: 'Leap the Widening Gap Over the Flooded Lock (Athletics)',
            skill: 'athletics',
            dc: 23,
            flavor: 'Launch off the wet curbstone and slam down on the far masonry lip.',
          },
          {
            id: 'app-s8-2-thief',
            label: 'Snag the Counterweight Chain With a Quick Hook (Thievery)',
            skill: 'thievery',
            dc: 23,
            flavor: 'Catch the pawl-gear before the iron leaf swings out of reach.',
          },
          {
            id: 'app-s8-2-surv',
            label: 'Track the Glowing Pyrite-Ash Smudges Through the Squall (Survival)',
            skill: 'survival',
            dc: 22,
            flavor: 'Spot the courier’s wet boot-prints skirting the outer breakwater rim.',
          },
        ],
      },
      {
        id: 'obs-s8-seawall-ambush',
        stageNumber: 3,
        title: 'Darkened Quay Capstans & Decoy Cloaks',
        description: 'Three identical oilskin coats duck behind stacked supply crates near the far tidal sluice—only one carries the smoking signal cylinder!',
        chasePointsRequired: 3,
        approaches: [
          {
            id: 'app-s8-3-stealth',
            label: 'Flank Quietly Along the Lee Side of the Crates (Stealth)',
            skill: 'stealth',
            dc: 23,
            flavor: 'Circle unseen behind the decoy cloaks to flush the true runner.',
          },
          {
            id: 'app-s8-3-soc',
            label: 'Spot the Forged Escadar Naval Shoulder-Pip (Society)',
            skill: 'society',
            dc: 22,
            flavor: 'Recognize the outdated harbor insignia pinned crookedly to the courier’s lapel.',
          },
          {
            id: 'app-s8-3-intim',
            label: 'Roar a Challenge That Makes the True Courier Flinch (Intimidation)',
            skill: 'intimidation',
            dc: 23,
            flavor: 'Force the infiltrator to clutch the concealed brass tube reflexively.',
          },
        ],
      },
    ],
  },

  // 2. FIGHT 1: FLOODED SEAWALL LOCK (Moderate 80 XP · 6 Enemies)
  'node-s8-seawall-lock-fight': {
    id: 'node-s8-seawall-lock-fight',
    type: 'combat',
    title: 'Flooded Seawall Lock: The Sleeper Cell Strikes',
    location: 'Escadar · Harbor Breakwater Tidal Lock',
    encounter: S8_SEAWALL_LOCK_ENCOUNTER,
    victoryFlag: 's8_seawall_lock_won',
    victoryNarration:
      'The last skittering aberration splashes lifelessly into the black harbor lock as Escadar lantern-bearers rush onto the quay—led by Venture-Captain Ambrus Valsin in a rain-darkened cloak and Calisro Benarry wiping brine from her cutlass. The Faceless Stalkers’ disguise strips away in the rain: they wore fresh naval pass-chits signed inside the Citadel itself!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Valsin’s harbor-guard escort holds the breakwater for 20 minutes while you bind wounds before entering the locked Citadel.',
    nextNodeId: 'node-s8-harbor-briefing',
  },

  // 3. ACT II CONVERGENCE BRIEFING: VALSIN & CALISRO ON THE QUAY
  'node-s8-harbor-briefing': {
    id: 'node-s8-harbor-briefing',
    type: 'conversation',
    title: 'Council on the Rain-Slick Quay',
    location: 'Escadar · Naval Admiralty Pier',
    backdropUrl: escadarFortressMap,
    npcId: 'npc-ambrus-valsin',
    introNarration:
      'Beneath the shelter of the customs archway, Venture-Captain Ambrus Valsin clasps your forearms with rare relief as Calisro Benarry spreads Selene Varr’s Aroden’s Arch cipher-ledger beside the wet Faceless Stalker pass-chits. Farther down the fog-bound slipway, Hydrographer Corin Vance’s sloop rocks quietly at anchor, sails reefed and lanterns masked.',
    startTurnId: 'turn-s8-brief-open',
    returnNodeId: 'node-s8-fortress-deduction',
    nextNodeId: 'node-s8-fortress-deduction',
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'The evening semaphore watch changes in half an hour—enough for quick first aid and spell focus recovery, not a full night’s sleep.',
    turns: {
      'turn-s8-brief-open': {
        id: 'turn-s8-brief-open',
        speakerName: 'Venture-Captain Ambrus Valsin',
        speakerRole: 'Chamberlain of the Grand Lodge',
        text:
          '“Welcome to Escadar, Pathfinders—I see trouble still greets you at the gangplank. Between Captain Varnish’s cracked Diobel prism, Corin Vance’s reef charts, and Selene Varr’s captured ledger from Aroden’s Arch, we know one thing for certain: the Split-Astrolabe’s Kortos Director is wearing an Escadar naval uniform right now. One of three senior Citadel officers signed those Faceless Stalker passes. Expose the wrong officer and the real Director triggers a fortress lockdown and fires the final triangulation beam south to Alkenstar.”',
        isTopicHub: true,
        hubPrompt: 'Bring your Act II leads together with Valsin and Calisro before entering the Citadel:',
        options: [
          {
            id: 'opt-s8-brief-s7-trace',
            label: 'Cross-check our Aroden’s Arch relay protocol against Escadar’s mirror schedule (Arcana)',
            topicTag: 'Aroden’s Arch Payoff',
            stayOnTurn: true,
            skill: 'arcana',
            dc: 22,
            setsFlag: 's8_harmonic_window_mapped',
            outcomes: {
              criticalSuccess:
                'Whether tracing the faint pulse or plotting the damped surge, your math nails the exact 2:00 AM star-window when the Citadel’s heliograph must fire south!',
              success:
                'Your calculations from Aroden’s Arch prove the mole needs high-altitude optical clearance—narrowing the suspect pool to someone with direct heliograph keys.',
              failure:
                'Storm clouds scatter the harbor harmonics, though Calisro still logs the tide-window on her slate.',
            },
          },
          {
            id: 'opt-s8-brief-s5-prism',
            label: 'Compare Diobel’s tuning prism fractures with the Faceless Stalkers’ pass-wax (Crafting)',
            topicTag: 'Diobel Prism Clue',
            stayOnTurn: true,
            skill: 'crafting',
            dc: 22,
            setsFlag: 's8_pyrite_wax_matched',
            outcomes: {
              success:
                'Microscopic flecks of Alkenstar pyrite dust glitter inside the naval wax seal—the exact alloy used on Captain Varnish’s Diobel crates and Factor Korvyn’s Act I ledger!',
              failure:
                'Seawater blurred the wax impression, leaving only faint pyrite streaks.',
            },
          },
          {
            id: 'opt-s8-brief-corin',
            label: 'Confirm Corin Vance’s dark-water extraction plan beneath the Outer Citadel cliffs (Diplomacy)',
            topicTag: 'Corin Vance’s Sloop',
            stayOnTurn: true,
            skill: 'diplomacy',
            dc: 21,
            setsFlag: 's8_corin_signal_arranged',
            outcomes: {
              success:
                'Calisro grins fiercely. “Corin’s crew owes you their lives from Otari Reef—flash two green lanterns from the sea-cave and he’ll hold a dry berth right under the enemy’s nose!”',
              failure:
                'Corin nods nervously from the gangplank, promising to keep watch off the outer shoals as best he can.',
            },
          },
          {
            id: 'opt-s8-brief-rp',
            label: '“We’ve chased this cabal from Absalom’s docks to Aroden’s Arch—how do you want to handle the Admiralty’s pride?”',
            topicTag: 'Character Roleplay',
            stayOnTurn: true,
            choice: {
              id: 's8_brief_stance',
              value: 'pathfinder_candor',
              scope: 'character',
              summary: '{pc} weighed Escadar’s naval pride against the urgency of stopping the Split-Astrolabe’s Kortos Director.',
              traits: ['diplomatic', 'resolved'],
            },
            outcomes: {
              success:
                'Valsin’s stern expression softens a fraction. “Escadar’s admirals hate outsiders meddling in their signal corps—so bring airtight proof, not rumors. I’ll keep the garrison commanders talking while you read the room.”',
            },
          },
          {
            id: 'opt-s8-brief-enter',
            label: 'Step into Escadar’s Admiralty Citadel and question the three semaphore officers.',
            concludesConversation: true,
            outcomes: {
              success:
                'Valsin produces a crimson Grand Lodge diplomatic seal. The heavy oak doors of Escadar’s Citadel swing open onto the lantern-lit signal gallery.',
            },
          },
        ],
      },
    },
  },

  // 4. CLOSED-FORTRESS 3-SUSPECT WHODUNIT (Influence + Alibi Cross-Examination + Hidden Sothis Secret!)
  'node-s8-fortress-deduction': {
    id: 'node-s8-fortress-deduction',
    type: 'influence',
    title: 'The Signal Gallery: Three Officers, One Traitor',
    location: 'Escadar · Admiralty Citadel Signal Gallery',
    backdropUrl: escadarFortressMap,
    narration:
      'Inside the vaulted Citadel gallery, Valsin has summoned the three officers holding master keys to Escadar’s naval semaphore deck: veteran Signal-Captain Maren Holt, fidgety Quartermaster-Clerk Orlo Dren, and impeccably composed Commodore Harlan Kest. You have four swift rounds of cross-examination to inspect their alibis, check their logbooks, and uncover who truly runs the Split-Astrolabe’s Kortos ring!',
    totalRounds: 4,
    durationMinutes: 40,
    restAvailability: 'none',
    restReason: 'The three Citadel suspects are gathered under Valsin’s diplomatic summons—you must finish the inquiry before the watch rotates.',
    nextNodeId: 'node-s8-accusation-council',
    npcs: [
      {
        id: 'inf-s8-captain-holt',
        name: 'Signal-Captain Maren Holt',
        role: 'Veteran Outer-Wall Watch Officer',
        portraitUrl: NPC_GENERATED_PORTRAITS.escadarWatchCaptain,
        appearance:
          'Scarred, salt-weathered, and blunt. Her oil-lantern log has a suspicious forty-minute gap during the exact storm squall—and she is fiercely defensive about her watch crew.',
        perceptionDC: 22,
        willDC: 23,
        biases: ['Distrusts smooth-talking Admiralty bureaucrats who blame deck officers.'],
        weaknesses: ['Respects genuine concern for common sailors and honest Gozren compassion.'],
        resistances: ['Brushes off empty threats unless backed by hard watch-log evidence.'],
        discoverySkills: [
          { skill: 'medicine', dc: 21, reveals: 'Fresh fever-poultice stains on her cuffs hint she was tending sick sailors, not smugglers.' },
          { skill: 'religion', dc: 21, reveals: 'A salt-worn Gozren hospice token hangs inside her collar—she values mercy above rigid regulation.' },
        ],
        influenceSkills: [
          { skill: 'diplomacy', dc: 22, note: 'Speak sailor-to-sailor with candor.' },
          { skill: 'intimidation', dc: 23, note: 'Press her directly on the forty-minute log gap.' },
          { skill: 'society', dc: 22, note: 'Cite Escadar naval duty statutes accurately.' },
        ],
        thresholds: [
          {
            points: 1,
            rewardTitle: 'Holt’s True Alibi: Smuggling Sick Sailors',
            rewardDescription:
              'Fresh fever-poultice stains on her cuffs prove she spent the missing forty minutes quietly escorting two plague-struck dockhands to a Gozren hospice—NOT meeting smugglers!',
            setsFlag: 's8_clue_holt_cleared',
          },
          {
            points: 2,
            rewardTitle: 'Watch-Captain’s Oath',
            rewardDescription:
              'Convinced of your integrity, Captain Holt whispers that Commodore Kest secretly replaced the upper heliograph’s standard glass with an unfamiliar turquoise crystal two nights ago.',
            setsFlag: 's8_clue_holt_witness',
          },
        ],
      },
      {
        id: 'inf-s8-clerk-dren',
        name: 'Quartermaster-Clerk Orlo Dren',
        role: 'Admiralty Lamp-Oil & Ledger Clerk',
        portraitUrl: NPC_GENERATED_PORTRAITS.freightClerkMarek,
        appearance:
          'Sweating heavily and clutching a double-columned supply book. Fresh pyrite-wax drippings stain his ledger sleeve—making him look glaringly guilty at first glance.',
        perceptionDC: 20,
        willDC: 20,
        biases: ['Terrified of hanging for treason over petty lamp-oil skimming.'],
        weaknesses: ['Cracks fast when offered clemency or shown his own forged pass-stamp.'],
        resistances: ['Deflects broad accusations with frantic bureaucratic jargon.'],
        discoverySkills: [
          { skill: 'thievery', dc: 21, reveals: 'His brass signet-ring clasp was pried loose and re-soldered—someone lifted it while he slept!' },
          { skill: 'deception', dc: 21, reveals: 'His panic is petty guilt over skimmed oil barrels, not the icy poise of a conspiracy mastermind.' },
        ],
        influenceSkills: [
          { skill: 'intimidation', dc: 21, note: 'Lay out the penalty for naval treason.' },
          { skill: 'diplomacy', dc: 22, note: 'Offer protection if he names who stole his stamp.' },
          { skill: 'crafting', dc: 22, note: 'Expose the mismatched pyrite-wax alloy on his cuff.' },
        ],
        thresholds: [
          {
            points: 1,
            rewardTitle: 'Patsy Exposed: Forged Pass-Books',
            rewardDescription:
              'Dren cracks under pressure: he DID take 40 gold to skim lamp-oil barrels, but he never touched the semaphore shutters—someone stole his stamp while he drank at the Anchor Tap!',
            setsFlag: 's8_clue_dren_patsy',
          },
          {
            points: 2,
            rewardTitle: 'The Cistern Drop Schedule',
            rewardDescription:
              'Terrified of hanging for treason, Dren hands over a torn freight slip signed with Commodore Kest’s personal sea-urchin cipher ordering heavy crates hauled into the Fortress Sea-Cistern tonight!',
            setsFlag: 's8_clue_cistern_manifest',
          },
        ],
      },
      {
        id: 'inf-s8-commodore-kest',
        name: 'Commodore Harlan Kest',
        role: 'Senior Admiralty Signal Architect',
        portraitUrl: NPC_GENERATED_PORTRAITS.escadarCommander,
        appearance:
          'Cool, aristocratic, and unnervingly polite. His watch logs are mathematically flawless—almost TOO flawless—and a gleaming brass lens monocle hangs from his silver chain.',
        perceptionDC: 24,
        willDC: 24,
        biases: ['Views Pathfinder agents as loud, uncultured amateurs playing at grand strategy.'],
        weaknesses: ['Prideful about First Age optics—baiting his technical vanity makes him slip.'],
        resistances: ['Impervious to crude bluster; only sharp intellectual traps rattle his veneer.'],
        discoverySkills: [
          { skill: 'occultism', dc: 23, reveals: 'Faint violet refractive burns along his fingertips match Selene Varr’s Azlanti pyrite rod!' },
          { skill: 'arcana', dc: 23, reveals: 'His brass monocle lens is ground to Starstone harmonic curvature—not ordinary marine glass.' },
        ],
        influenceSkills: [
          { skill: 'deception', dc: 23, note: 'Feign ignorance to bait him into boasting about optical angles.' },
          { skill: 'society', dc: 23, note: 'Pin down an impossible timestamp in his polished Admiralty logs.' },
          { skill: 'performance', dc: 22, note: 'Stage a sharp cross-examination that puts the whole gallery watching his hands.' },
        ],
        thresholds: [
          {
            points: 1,
            rewardTitle: 'The Unnatural Mirror Angles',
            rewardDescription:
              'Your sharp gaze catches faint violet refractive burns along Kest’s fingertips—identical to the Azlanti harmonic burn on Selene Varr’s pyrite rod from Aroden’s Arch!',
            setsFlag: 's8_clue_kest_harmonics',
          },
          {
            points: 2,
            rewardTitle: 'HIDDEN SECRET: The Sothis Sun-Obelisk Counter-Mark',
            rewardDescription:
              'When Kest tilts his brass monocle in the candlelight, you glimpse an impossible microscopic engraving inside the bezel—not an Alkenstar gear, but an ancient Osirian Sun-Obelisk cipher! Alkenstar isn’t the final buyer; it’s only the next relay on a continental network!',
            setsFlag: 's8_secret_sothis_sigil',
            noticesSeedId: 'seed-s8-osirian-counter-sigil',
          },
        ],
      },
    ],
  },

  // 5. PLAYER-DRIVEN ACCUSATION COUNCIL (Consequences Matter!)
  'node-s8-accusation-council': {
    id: 'node-s8-accusation-council',
    type: 'conversation',
    title: 'Before the Admiralty: Name the Kortos Director',
    location: 'Escadar · Citadel Strategy Alcove',
    backdropUrl: escadarFortressMap,
    npcId: 'npc-ambrus-valsin',
    introNarration:
      'Valsin draws you into a curtained side alcove while Escadar’s marine sergeant waits for your arrest warrant. Calisro rests one hand on her boarding pistol, watching the gallery door.',
    startTurnId: 'turn-s8-accuse-open',
    returnNodeId: 'node-s8-sea-cistern-fight',
    nextNodeId: 'node-s8-sea-cistern-fight',
    restAvailability: 'none',
    restReason: 'The suspects are waiting in the next room—name your culprit before the window closes!',
    turns: {
      'turn-s8-accuse-open': {
        id: 'turn-s8-accuse-open',
        speakerName: 'Venture-Captain Ambrus Valsin',
        speakerRole: 'Chamberlain of the Grand Lodge',
        text:
          '“The Admiralty sergeant will only authorize one arrest before night watch locks the harbor chains. Look closely at what you uncovered—whose hand has been guiding Diobel, Aroden’s Arch, and Escadar’s mirrors?”',
        options: [
          {
            id: 'opt-s8-accuse-kest',
            label: 'Accuse Commodore Harlan Kest—the mastermind using Dren as a patsy and smuggling Azlanti optics through the Sea-Cistern!',
            tone: 'Sharp Deduction',
            setsFlag: 's8_mole_named_kest',
            concludesConversation: true,
            choice: {
              id: 's8_mole_accusation',
              value: 'accused_kest_correctly',
              scope: 'party',
              summary: 'Cleanly unmasked Commodore Harlan Kest as the Split-Astrolabe’s Kortos Director before Escadar’s Admiralty.',
              traits: ['perceptive', 'decisive'],
              dmHook: 'Earns Escadar Watch gratitude and catches Kest’s Sea-Cistern extraction aberrations Off-Guard on Round 1.',
            },
            outcomes: {
              success:
                'The instant Valsin speaks Kest’s name, the Commodore’s polite mask shatters! He snaps a silver whistle—cracking the gallery lamps in violet static—and bolts straight through the floor hatch toward the Sea-Cistern! Because you nailed him early, his smuggler cell is caught scrambling mid-load!',
            },
          },
          {
            id: 'opt-s8-accuse-dren',
            label: 'Accuse Quartermaster-Clerk Orlo Dren—the pyrite-wax stains on his ledger look damning.',
            tone: 'Hasty Arrest',
            setsFlag: 's8_false_accusation',
            concludesConversation: true,
            choice: {
              id: 's8_mole_accusation',
              value: 'accused_dren_mistakenly',
              scope: 'party',
              summary: 'Mistakenly arrested Quartermaster Dren, allowing Commodore Kest a ten-minute head start to trigger a fortress lockdown.',
              traits: ['impulsive'],
              dmHook: 'Kest reaches the Sea-Cistern prepared, though Dren quickly confesses Kest’s route so the pursuit continues.',
            },
            outcomes: {
              success:
                'As marines seize the wailing clerk, Dren screams Kest’s name—and you spin around just in time to see Commodore Kest already vanishing down the Sea-Cistern stair with a cool smirk! You sprint in pursuit into a primed cistern ambush!',
            },
          },
          {
            id: 'opt-s8-accuse-holt',
            label: 'Accuse Signal-Captain Maren Holt—her missing forty minutes on watch cannot be coincidence.',
            tone: 'Hasty Arrest',
            setsFlag: 's8_false_accusation',
            concludesConversation: true,
            choice: {
              id: 's8_mole_accusation',
              value: 'accused_holt_mistakenly',
              scope: 'party',
              summary: 'Mistakenly challenged Captain Holt, giving Commodore Kest a head start toward the Sea-Cistern.',
              traits: ['suspicious'],
              dmHook: 'Holt clears her name immediately and vows to guard the harbor cordon, while Kest’s cistern monsters wait ready.',
            },
            outcomes: {
              success:
                'Captain Holt’s fierce roar of outrage stops dead when the hospice healer bursts in confirming her alibi—and everyone realizes Commodore Kest has already slipped the gallery! Calisro kicks open the Sea-Cistern grate as you charge after him!',
            },
          },
        ],
      },
    },
  },

  // 6. FIGHT 2: SUBTERRANEAN SEA-CISTERN (Moderate 80 XP · 3 Enemies)
  'node-s8-sea-cistern-fight': {
    id: 'node-s8-sea-cistern-fight',
    type: 'combat',
    title: 'Beneath the Citadel: The Sea-Cistern Extraction',
    location: 'Escadar · Flooded Fortress Sea-Cistern',
    encounter: S8_SEA_CISTERN_ENCOUNTER,
    victoryFlag: 's8_sea_cistern_won',
    victoryNarration:
      'The towering Aqudel sinks beneath churning black ripples as the last Bogwid tumbles off the arched stone bridge! Beyond the iron sluice grate, Commodore Kest’s launch vanishes into the harbor fog—heading straight for the sheer coastal cliffs of the Outer Semaphore Citadel, where Escadar’s ancient hilltop heliograph crown stands ready to fire at dawn!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Corin Vance is waiting just beyond the harbor chain—grab 20 minutes of Treat Wounds and Refocus before boarding his darkened sloop.',
    nextNodeId: 'node-s8-corin-cliff-run',
  },

  // 7. DARK-WATER CLIFF APPROACH WITH CORIN VANCE (Exploration + Hidden First Age Secret + Optional Puzzle!)
  'node-s8-corin-cliff-run': {
    id: 'node-s8-corin-cliff-run',
    type: 'exploration',
    title: 'Running Dark Beneath the Cliffs of Erran',
    location: 'Escadar · Outer Citadel Sea-Cave Approach',
    backdropUrl: escadarCliffSeacaveMap,
    narration:
      'True to his Session 7 oath, Hydrographer Corin Vance ghosts his black-sailed sloop through the Outer Citadel’s reef shoals with oars muffled in wool. Moonbeams pierce a collapsed sea-cave skylight ahead, illuminating a smuggling dock—and the glowing emerald shimmer of something huge coiled beneath the bioluminescent kelp!',
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Corin holds steerage just outside the surf line—one quick 10-minute breather before rowing into the grotto.',
    nextNodeId: 'node-s8-cliff-seacave-fight',
    nextLabel: 'Row Into the Moonlit Sea-Cave Grotto',
    hotspots: [
      {
        id: 'hs-s8-corin-currents',
        label: 'Read the Reef Eddies & Dragon-Wake',
        description: 'Peer through the clear turquoise surf where heavy wing-beats stirred the glowing plankton minutes ago.',
        skill: 'nature',
        dc: 23,
        setFlagOnSuccess: 's8_dragon_breath_read',
        lootFound: {
          name: "Resilient",
          gpValue: 340,
          equipmentSourceId: 'equipment:eSjQgsl3pYkirOwk',
          description: "Careful inspection of the reef reveals a sealed armor runestone among a wrecked naval survey kit.",
        },
        outcomes: {
          criticalSuccess:
            'Corin gasps as you point out iridescent shed scales wedged in the coral—a Young Coral Dragon! You map its preferred swoop lane and spot a camouflaged Sargassum Heap lurking beside the landing dock. You recover Resilient.',
          success:
            'Shed coral-pink scales and crushed kelp prove a territorial Coral Dragon guards the grotto channel alongside a predatory kelp mass. You recover Resilient.',
          failure:
            'Churning moonlight hides what moved beneath the reef ledges.',
        },
      },
      {
        id: 'hs-s8-hidden-azlanti-casket',
        label: 'Inspect the Submerged First Age Pillar Niche (Hidden Secret)',
        description: 'Half-buried behind a curtain of bioluminescent kelp sits a carved stone niche that predates Escadar’s fortress by millennia.',
        skill: 'religion',
        dc: 24,
        setFlagOnSuccess: 's8_secret_azlanti_casket',
        noticesSeedId: 'seed-s8-osirian-counter-sigil',
        lootFound: {
          name: 'First Age Azlanti Starstone Bearing Casket',
          gpValue: 260,
          description: 'A waterproof orichalcum compass-box holding a tarnished silver plate mapping three ancient harmonic relays: Kortos, Mana Wastes, and the Sphinx River in Osirion!',
        },
        outcomes: {
          criticalSuccess:
            'Hidden Secret Uncovered! Recognizing the pre-Earthfall Arodenic star-blessing etched around the niche, you pop the concealed latch—recovering an intact First Age Bearing Casket charting relays all the way to Sothis in Osirion!',
          success:
            'Hidden Secret Uncovered! You pry free a salt-sealed Azlanti casket proving the Split-Astrolabe’s network stretches far past Alkenstar into ancient Osirion!',
          failure:
            'Barnacles and surge currents keep the mossy stone seam hidden from quick inspection.',
        },
      },
      {
        id: 'hs-s8-muffled-oars',
        exclusiveGroup: 's8-skiff-approach',
        label: 'Rig Muffled Oarlocks & Storm-Sling Lines',
        description: 'Prep Corin’s landing skiff with wrapped rowlocks and quick-release grapnels before entering the grotto.',
        skill: 'survival',
        dc: 22,
        setFlagOnSuccess: 's8_skiff_rigged_quiet',
        outcomes: {
          success:
            'Your slick rigging keeps the skiff whisper-quiet right up to the timber dock—Corin flashes a silent thumbs-up from the tiller!',
          failure:
            'A stubborn oarlock creaks loudly in the cavern echo, alerting the grotto’s guardians.',
        },
      },
      {
        id: 'hs-s8-skiff-magic',
        exclusiveGroup: 's8-skiff-approach',
        label: 'Veil Corin’s Skiff with Silence, Veil of Privacy, Solid Fog, or Invisibility',
        description: 'Hush the slap of oars against the cavern walls or shroud the landing launch from keen draconic senses as you enter the grotto.',
        utilitySpell: { names: ['Silence', 'Veil of Privacy', 'Solid Fog', 'Invisibility'], minRank: 2, maxTargets: 4, minutes: 1 },
        setFlagOnSuccess: 's8_skiff_rigged_quiet',
        outcomes: {
          success:
            'Shrouded by your magic, Corin’s sloop glides ghost-quiet straight up to the timber grotto dock without tipping off the guardians.',
        },
      },
      {
        id: 'hs-s8-grotto-scry-magic',
        label: 'Scout the Sea-Cave Guardians with Clairvoyance, Clairaudience, Locate, or Telepathy',
        description: 'Project a magical sensor past the collapsed skylight to pinpoint the coiled dragon and whatever lurks inside the glowing kelp.',
        utilitySpell: { names: ['Clairvoyance', 'Clairaudience', 'Locate', 'Telepathy'], minRank: 3, minutes: 1 },
        setFlagOnSuccess: 's8_dragon_breath_read',
        outcomes: {
          success:
            'Your divination maps the Young Coral Dragon’s swoop lane and exposes a camouflaged Sargassum Heap coiled beside the landing dock before you row in!',
        },
      },
      {
        id: 'hs-s8-reef-passage-magic',
        label: 'Guide the Launch Past the Cliff Watch with Safe Passage, Water Breathing, Unfettered Movement, or Air Walk',
        description: 'Chart a magically shielded channel through the jagged shoals so Corin’s launch slips clear of Kest’s upper cliff sentries.',
        utilitySpell: { names: ['Safe Passage', 'Water Breathing', 'Unfettered Movement', 'Air Walk'], minRank: 2, maxTargets: 4, minutes: 1 },
        setFlagOnSuccess: 's8_cliff_watch_fooled',
        outcomes: {
          success:
            'Your spell guides the darkened launch cleanly through the reef shoals beneath Kest’s cliffside watch without drawing a single challenge lantern.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s8-kelp-lantern-cipher',
      title: 'Optional Naval Signal Puzzle: Corin’s Hooded Reef-Code',
      subtitle: 'Match Kest’s Three-Color Cliff Shutter Sequence',
      prompt:
        'Commodore Kest’s coastal watch flashes a three-color brass lantern code from the upper cliff window to verify friendly smuggling launches. Kest’s captured cipher-slip reads: “First flash honors the Deep (Blue), the Middle flash is always Sun-Gold (Amber), and the Final flash warns the Reef (Green).” Dial the three hooded shutter lenses to slip Corin’s sloop past the outer sentries!',
      dials: [
        {
          id: 'dial-s8-1',
          label: 'First Shutter Flash',
          options: ['Blue (Deep)', 'Amber (Sun-Gold)', 'Green (Reef)'],
          correctOption: 'Blue (Deep)',
        },
        {
          id: 'dial-s8-2',
          label: 'Middle Shutter Flash',
          options: ['Blue (Deep)', 'Amber (Sun-Gold)', 'Green (Reef)'],
          correctOption: 'Amber (Sun-Gold)',
        },
        {
          id: 'dial-s8-3',
          label: 'Final Shutter Flash',
          options: ['Blue (Deep)', 'Amber (Sun-Gold)', 'Green (Reef)'],
          correctOption: 'Green (Reef)',
        },
      ],
      bypassSkill: 'society',
      bypassDc: 23,
      setsFlagOnSolve: 's8_cliff_watch_fooled',
      solveNarration:
        'Spot-on! Two distant shutter-clicks acknowledge your Blue–Amber–Green code from the cliff turret—the outer watch waves Corin’s dark-sailed sloop cleanly into the sea-cave!',
      failNarration:
        'The cliff lantern flickers suspiciously, though Corin slips under the basalt overhang before they raise an alarm.',
    },
  },

  // 8. FIGHT 3: MOONLIT SEA-CAVE GROTTO (Moderate 80 XP · 2 Enemies: Young Coral Dragon + Sargassum Heap)
  'node-s8-cliff-seacave-fight': {
    id: 'node-s8-cliff-seacave-fight',
    type: 'combat',
    title: 'Moonlit Sea-Cave: The Coral Dragon’s Toll',
    location: 'Escadar · Outer Citadel Sea-Cave Grotto',
    encounter: S8_CLIFF_SEACAVE_ENCOUNTER,
    victoryFlag: 's8_cliff_seacave_won',
    victoryNarration:
      'With a resonant hiss of steaming brine, Vaelorix the Young Coral Dragon breaks off into the moonlit surf—leaving behind the reef-rubies Kest paid her—as the last tangled kelp fronds collapse! Corin Vance eases his dark-sailed sloop right alongside the timber dock beneath the overhanging limestone arch. Above you, only the Outer Bastion Gatehouse and the Semaphore Crown remain.',
    allowPostCombatRecovery: true,
    restAvailability: 'full',
    recommendLongRest: true,
    restReason: 'Corin Vance’s concealed sea-cave grotto is dry, hidden from the Citadel battlements, and safe for an 8-hour Long Rest & Daily Preparations before Day 2’s Severe Gatehouse + Extreme Semaphore Finale!',
    nextNodeId: 'node-s8-seacave-camp',
  },
};
