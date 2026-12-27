import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import {
  S8_BASTION_GATEHOUSE_ENCOUNTER,
  S8_SEMAPHORE_EXTREME_ENCOUNTER,
} from './sessionEightEncounters';

const escadarCliffSeacaveMap = FUTURE_SESSION_BATTLEMAPS.escadarCliffSeacaveMap;
const escadarFortressMap = FUTURE_SESSION_BATTLEMAPS.escadarFortressMap;
const escadarSemaphoreMap = FUTURE_SESSION_BATTLEMAPS.escadarSemaphoreMap;

export const nodes: Record<string, SessionNode> = {
  // 9. OVERNIGHT SAFE CAMP & LONG REST BEFORE DAY 2'S SEVERE + EXTREME FINALE!
  'node-s8-seacave-camp': {
    id: 'node-s8-seacave-camp',
    type: 'conversation',
    title: 'Before the Dawn Cordon: Night Watch in the Sea-Cave',
    location: 'Escadar · Corin Vance’s Hidden Sea-Cave Berth',
    backdropUrl: escadarCliffSeacaveMap,
    npcId: 'npc-calisro',
    introNarration:
      'Hooded amber lanterns throw quiet ripples across the basalt vault while Corin Vance boils spiced tea over a smokeless brazier. A salt-soaked courier gull drops onto the taffrail bearing Venture-Captain Valsin’s wax-sealed dawn signal: Escadar’s loyal marines are sealing the Outer Bastion from the landward side at first light. Take an 8-hour Long Rest and Daily Preparations here—tomorrow’s climb ends at the Semaphore Crown in an Extreme showdown.',
    startTurnId: 'turn-s8-camp-open',
    returnNodeId: 'node-s8-bastion-gatehouse-fight',
    nextNodeId: 'node-s8-bastion-gatehouse-fight',
    restAvailability: 'full',
    recommendLongRest: true,
    restReason: 'Safe overnight anchorage inside the sea-cave! Take an 8-hour Long Rest & Daily Preparations before Day 2’s Severe Gatehouse assault and Extreme Act II Finale.',
    turns: {
      'turn-s8-camp-open': {
        id: 'turn-s8-camp-open',
        speakerName: 'Venture-Captain Calisro Benarry',
        speakerRole: 'Horizon Hunters Faction Leader',
        text:
          '“Take the night, squad—dry your boots, patch every bruised rib, and prep your sharpest spells. From Diobel’s oyster wharves to Otari Reef to Aroden’s Arch, we’ve been chasing this bastard’s wake for a month. At dawn, we take the Outer Bastion and end the Kortos ring for good. Before we turn in—what’s on your mind tonight?”',
        isTopicHub: true,
        hubPrompt: 'Share a quiet character moment around the sea-cave brazier or prep for dawn (be sure to take your Long Rest in the Camp/Rest bar!):',
        options: [
          {
            id: 'opt-s8-camp-rp-duty',
            label: '“We came across the Inner Sea as junior Pathfinders—tomorrow we finish Act II as veterans.”',
            tone: 'Steadfast',
            stayOnTurn: true,
            choice: {
              id: 's8_camp_reflection',
              value: 'veteran_resolve',
              scope: 'character',
              summary: '{pc} reflected on how far the squad has grown since Absalom before the dawn assault on Escadar’s Citadel.',
              traits: ['bold', 'inspiring'],
            },
            outcomes: {
              success:
                'Calisro taps her tin mug against yours with a fierce grin, and Corin Vance raises his spyglass in quiet salute. “To the finest crew on the Starstone Isle.”',
            },
          },
          {
            id: 'opt-s8-camp-rp-secret',
            label: '“Kest is just one link—Alkenstar, the Mana Wastes, maybe even Osirion are still out there.”',
            tone: 'Far-Sighted',
            stayOnTurn: true,
            choice: {
              id: 's8_camp_reflection',
              value: 'eyes_on_horizon',
              scope: 'character',
              summary: '{pc} looked past Escadar toward the wider Split-Astrolabe network stretching into Alkenstar and beyond.',
              traits: ['cautious', 'methodical'],
            },
            outcomes: {
              success:
                'Calisro nods slowly over the chart table. “Aye. One storm at a time, Pathfinder—break Kest’s mirror at dawn, and we’ll take the wind straight south to Alkenstar.”',
            },
          },
          {
            id: 'opt-s8-camp-med',
            label: 'Tend Corin’s rope-burned deckhands and mix salt-spray tonics for morning (Medicine)',
            topicTag: 'Camp Prep',
            stayOnTurn: true,
            skill: 'medicine',
            dc: 22,
            setsFlag: 's8_crew_tended',
            outcomes: {
              success:
                'Corin’s grateful sailors slip two freshly distilled restorative draughts into your pack and swear to hold the landing pier against all comers.',
              failure:
                'The deckhands appreciate the bandaging, even if the sea-damp keeps everyone stiff.',
            },
          },
          {
            id: 'opt-s8-camp-dawn',
            label: 'Break camp at first light and scale the cliff stair toward the Outer Bastion Gatehouse.',
            concludesConversation: true,
            outcomes: {
              success:
                'Gray dawn breaks over Escadar Harbor! Two red flares rise from Valsin’s landward cordon—your cue to storm the Outer Bastion landing pier!',
            },
          },
        ],
      },
    },
  },

  // 10. FIGHT 4: OUTER BASTION GATEHOUSE (Severe 120 XP · 5 Enemies)
  'node-s8-bastion-gatehouse-fight': {
    id: 'node-s8-bastion-gatehouse-fight',
    type: 'combat',
    title: 'Dawn Breach: The Outer Bastion Gatehouse',
    location: 'Escadar · Outer Semaphore Citadel Courtyard',
    encounter: S8_BASTION_GATEHOUSE_ENCOUNTER,
    victoryFlag: 's8_bastion_gatehouse_won',
    victoryNarration:
      'The Sarglagon dissolves into steaming black brine as the last prowling Nucol fiend collapses across the cobblestones! Below the raised portcullis, Calisro Benarry and Signal-Captain Holt’s loyal Escadar marines surge into the courtyard to hold the lower fortress. High overhead, a blinding cyan shaft of Starstone light lances out of the Semaphore Crown—aimed dead south toward the Mana Wastes!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Calisro holds the lower gatehouse stairs while Kest’s heliograph charges—you have 20 minutes for Treat Wounds and Refocus before breaching the top deck!',
    nextNodeId: 'node-s8-semaphore-standoff',
  },

  // 11. PRE-CLIMAX STANDOFF ATOP THE SEMAPHORE CROWN
  'node-s8-semaphore-standoff': {
    id: 'node-s8-semaphore-standoff',
    type: 'conversation',
    title: 'Crown of Glass & Lightning: Confronting the Kortos Director',
    location: 'Escadar · Semaphore Tower Top Deck',
    backdropUrl: escadarSemaphoreMap,
    npcId: 'npc-escadar-commander',
    introNarration:
      'Gale winds whip across the octagonal battlements as you burst up the spiral stone stairs. At the gleaming brass heliograph pedestal stands Commodore Harlan Kest—coat snapping around his boots, twin winged Coarti contract-devils circling the blazing Azlanti triangulation ring, and a trident-bearing Vordine devil enforcer bracing across the sunlit stone!',
    startTurnId: 'turn-s8-standoff-open',
    returnNodeId: 'node-s8-semaphore-climax',
    nextNodeId: 'node-s8-semaphore-climax',
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'The spiral stair landing offers 20 minutes of hurried recovery before stepping onto the blazing semaphore deck.',
    turns: {
      'turn-s8-standoff-open': {
        id: 'turn-s8-standoff-open',
        speakerName: 'Commodore Harlan Kest',
        speakerRole: 'Split-Astrolabe Kortos Director',
        text:
          '“Valsin’s relentless little hounds! You stole Varnish’s prism in Diobel, pulled Selene’s cipher from Aroden’s Arch, and still you arrive just in time to watch history lock into place! Every First Age harmonic around the Starstone Isle is already singing down this beam straight into Alkenstar’s Grand Gunworks. Lay down your Wayfinders—or let my infernal court sign your epitaph in fire!”',
        isTopicHub: true,
        hubPrompt: 'Disrupt Kest’s heliograph focus or read his infernal court before the Extreme Finale begins:',
        options: [
          {
            id: 'opt-s8-standoff-occult',
            label: 'Disrupt the heliograph’s sharp mirror-angles with a discordant Wayfinder pulse (Occultism)',
            topicTag: 'Break Mirror Angles',
            stayOnTurn: true,
            skill: 'occultism',
            dc: 24,
            setsFlag: 's8_kest_ritual_rattled',
            outcomes: {
              criticalSuccess:
                'A sharp harmonic crack warps the heliograph bezel! Kest staggers back cursing as his devil escort recoils—every foe starts Off-Guard on Round 1!',
              success:
                'Your Wayfinder counter-chime rattles the brass tripod, throwing Kest’s whole formation Off-Guard on Round 1!',
              failure:
                'The brass shutters snap cleanly through the distortion without slowing Kest’s devils.',
            },
          },
          {
            id: 'opt-s8-standoff-intim',
            label: '“Calisro’s marines have your courtyard and Valsin has your Admiralty warrant—your Kortos ring is dead!” (Intimidation)',
            topicTag: 'Shatter Composure',
            stayOnTurn: true,
            skill: 'intimidation',
            dc: 24,
            setsFlag: 's8_kest_ritual_rattled',
            outcomes: {
              success:
                'For the first time all week, Commodore Kest’s aristocratic poise cracks! His misfired shutter order leaves his guardians Off-Guard on Round 1!',
              failure:
                'Kest smiles thinly. “Then I’ll leave Escadar a charred lesson for the Decemvirate.”',
            },
          },
          {
            id: 'opt-s8-standoff-rel',
            label: 'Read the Coarti contract-devils’ infernal tether and call out their flanking arc (Religion)',
            topicTag: 'Read Devil Tether',
            stayOnTurn: true,
            skill: 'religion',
            dc: 23,
            setsFlag: 's8_hellcat_spotted',
            outcomes: {
              success:
                'Brimstone on sea-salt! You pinpoint the Coarti devils’ binding sigils and Vordine vanguard stance before they strike—warning every ally to guard the flank!',
              failure:
                'Blinding glare off the brass mirrors hides the devils’ exact flanking signal.',
            },
          },
          {
            id: 'opt-s8-expose-veren-maelis',
            label: 'Reveal the “V.M.” Second-Ink ledger from Skyreach: “Your Grand Lodge handler already signed your burn warrant, Kest!”',
            topicTag: 'Grand Lodge Mole Gambit',
            requiresFlag: 'starstone_mole_case_proven',
            nextTurnId: 'turn-s8-kest-flip',
            outcomes: {
              success:
                'You unfold the blue-iron tally slips copied from Absalom’s vaults—countersigned “V.M.” in Skyreach Archival Ink. Every line of blood drains from Commodore Kest’s face as he reads the final line: “Liquidate Escadar relay and Kortos Director upon Alkenstar lock.”',
            },
          },
          {
            id: 'opt-s8-standoff-fight',
            label: 'Step onto the blazing semaphore deck and end the Kortos conspiracy!',
            concludesConversation: true,
            outcomes: {
              success:
                'Kest slams the brass aperture wide! Lightning cracks off the Azlanti triangulation ring as his fourfold guard surges across the octagonal stone!',
            },
          },
        ],
      },
      'turn-s8-kest-flip': {
        id: 'turn-s8-kest-flip',
        speakerName: 'Commodore Harlan Kest',
        speakerRole: 'Split-Astrolabe Kortos Director',
        text:
          '“Veren Maelis… that desk-bound Skyreach leach swore the Decemvirate would never trace the blue-iron vouchers! He ordered my own Coarti escort to collapse the tower on top of me the moment Alkenstar confirms receipt!” Kest’s hand hovers inches above the heliograph shutter-brake—his devils hiss in warning, waiting on a single command.',
        options: [
          {
            id: 'opt-s8-kest-flip-convince',
            label: '“Dismiss your devils and beam a poisoned coordinate to Alkenstar—testify against Veren Maelis and you walk out alive.” (Diplomacy)',
            tone: 'Counter-Signal Gambit',
            skill: 'diplomacy',
            dc: 24,
            setsFlag: 's8_kest_flipped_informant',
            concludesConversation: true,
            choice: {
              id: 's8_kest_gambit',
              value: 'flipped_kest_informant',
              onSuccessOnly: true,
              scope: 'party',
              summary: 'Exposed Skyreach mole Veren Maelis’s burn warrant to flip Commodore Harlan Kest into an informant and hijack the Escadar heliograph.',
              traits: ['cunning', 'diplomatic', 'perceptive'],
              dmHook: 'Unlocks the Counter-Signal Trap alternate climax in Session 8, misleads Alkenstar’s Horologist in Act III, and gives Valsin ironclad testimony to purge Veren Maelis in Session 21.',
            },
            outcomes: {
              criticalSuccess:
                'Kest snaps his silver whistle backward—banishing the furious Coarti and Vordine straight back into Hell’s contract-ledger before they can strike! “Move quickly, Pathfinders! We have ninety seconds before Alkenstar’s Horologist reads the beam—let’s poison his coordinates and bury Maelis together!”',
              success:
                'With a cold, bitter laugh, Kest revokes his infernal writ—his snarling devils dissolve in brimstone smoke as he yields the brass heliograph pedestal. “Very well. Let’s feed Alkenstar’s Horologist a poisoned azimuth—and I’ll give Valsin the ink-key to Skyreach’s traitor.”',
              failure:
                'Kest’s nerve breaks the wrong way—he snarls “Dead men keep no Admiralty secrets!” and slams the heliograph lever wide open, loosing his infernal court!',
            },
          },
          {
            id: 'opt-s8-kest-flip-deceive',
            label: '“Valsin already offered immunity to whoever names Skyreach’s mole first—drop your devils and take the deal while it stands!” (Deception)',
            tone: 'Counter-Signal Bluff',
            skill: 'deception',
            dc: 24,
            setsFlag: 's8_kest_flipped_informant',
            concludesConversation: true,
            choice: {
              id: 's8_kest_gambit',
              value: 'bluffed_kest_informant',
              onSuccessOnly: true,
              scope: 'party',
              summary: 'Bluffed Commodore Harlan Kest with Veren Maelis’s burn warrant to dismiss his devils and hijack the Escadar heliograph.',
              traits: ['cunning', 'deceptive'],
              dmHook: 'Unlocks the Counter-Signal Trap alternate climax in Session 8, misleads Alkenstar’s Horologist in Act III, and exposes Veren Maelis in Session 21.',
            },
            outcomes: {
              criticalSuccess:
                'Kest buys the bluff completely and banishes his devils on the spot! “Get Valsin’s scribe up here—I’ll poison Alkenstar’s beam myself and hand you Veren Maelis on a silver platter!”',
              success:
                'Swallowing hard, Kest dismisses his infernal escort and steps away from the brass shutter-brake. “Fine! You get Alkenstar’s receiver and Maelis’s ledger—keep your Chamberlain to his word.”',
              failure:
                'Kest sees straight through the bluff and throws the brass shutters wide, unleashing his infernal court!',
            },
          },
          {
            id: 'opt-s8-kest-flip-reject',
            label: '“No deals with traitors—stand and answer for Diobel and Aroden’s Arch!”',
            tone: 'Uncompromising',
            concludesConversation: true,
            outcomes: {
              success:
                'Kest’s mouth twists into a bitter smirk as he throws the shutter wide. “Then let the mirrors burn us all!”',
            },
          },
        ],
      },
    },
  },

  // 11B. MAJOR ALTERNATE CLIMAX: THE COUNTER-SIGNAL TRAP (Bypasses Extreme Finale for 160 XP!)
  'node-s8-counter-signal-trap': {
    id: 'node-s8-counter-signal-trap',
    type: 'exploration',
    title: 'Alternate Climax: The Counter-Signal Trap',
    location: 'Escadar · Outer Citadel Heliograph Crown (Hijacked Array)',
    backdropUrl: escadarSemaphoreMap,
    narration:
      'With Commodore Kest’s devils dismissed back to Hell and Calisro’s marines sealing the stair below, the roaring cyan shaft of Starstone light lies completely in your hands! You have ninety seconds before Alkenstar’s Clockwork Horologist locks the southbound receiver array—re-index the Azlanti prism-gears to feed the Mana Wastes a poisoned harmonic bearing, and extract Kest’s signed testimony naming Skyreach Clerk-Scrivener Veren Maelis as the Grand Lodge mole.',
    restAvailability: 'none',
    restReason: 'The Alkenstar receiver window is live right now—lock the poisoned beam before the atmospheric skip closes!',
    minHotspotsRequired: 1,
    minHotspotsHint: 'Complete at least one counter-signal operation atop the hijacked heliograph deck before signaling Valsin.',
    derivedFlags: [
      {
        requiresAll: ['s8_kest_flipped_informant'],
        setsFlag: 's8_horologist_misled',
      },
      {
        requiresAll: ['s8_kest_flipped_informant'],
        setsFlag: 's8_counter_signal_sent',
      },
      {
        requiresAll: ['s8_kest_flipped_informant'],
        setsFlag: 's8_alkenstar_bearing_locked',
      },
    ],
    hotspots: [
      {
        id: 'hs-s8-poisoned-azimuth',
        label: 'Feed a Poisoned Azimuth Into Alkenstar’s Receiver Array (Occultism)',
        description: 'Shift the heliograph’s twin sapphire prisms three degrees off true Azlanti resonance so the Horologist’s Mana Wastes foundry calculates dead-magic siding schedules wrong.',
        skill: 'occultism',
        dc: 22,
        alternateLore: { names: ['Engineering', 'Clockwork', 'Azlanti'], dc: 20 },
        setFlagOnSuccess: 's8_horologist_misled',
        noticesSeedId: 'seed-s7-alkenstar-receiver',
        lootFound: {
          name: 'Azlanti Prism Vernier & Kest’s Admiralty Seal',
          gpValue: 220,
          description: 'Precision-ground optical prisms and Kest’s sealed signal codebooks—proving the exact Alkenstar Gunworks receiver coordinates.',
        },
        outcomes: {
          criticalSuccess:
            'A crystalline chime rings off the brass crown as your poisoned pulse rockets south across the Inner Sea! Alkenstar’s receiver acknowledges receipt with three crisp violet flashes—the Horologist swallowed the bait hook, line, and sinker!',
          success:
            'Your re-indexed prism bends the beam just enough to pass automated parity checks while scrambling Alkenstar’s foundry rail timings for weeks to come.',
          failure:
            'The prism shutters judder under the gale, yet Kest’s manual override still dumps enough harmonic static into the southbound pulse to throw the Horologist off schedule.',
        },
      },
      {
        id: 'hs-s8-maelis-burn-docket',
        label: 'Seal Kest’s Sworn Cipher-Docket Against Skyreach Mole Veren Maelis (Society)',
        description: 'Cross-verify Kest’s Escadar drop-dates against the blue-iron “V.M.” initials so Valsin’s Decemvirate tribunal cannot be stonewalled when you return to Absalom.',
        skill: 'society',
        dc: 22,
        alternateLore: { names: ['Pathfinder Society', 'Legal'], dc: 20 },
        setFlagOnSuccess: 's8_secret_sothis_sigil',
        noticesSeedId: 'seed-s8-osirian-counter-sigil',
        outcomes: {
          criticalSuccess:
            'Kest signs every page in cold fury—exposing Veren Maelis’s entire Skyreach siphon pipeline AND pointing out a microscopic Osirian Sun-Obelisk counter-mark hidden inside the lens collar!',
          success:
            'Kest countersigns the blue-iron docket naming Clerk-Scrivener Veren Maelis and reveals a secondary counter-mark pointing past Alkenstar toward Osirion.',
          failure:
            'Kest’s handwriting shakes in the sea-gale, though the blue-iron seal match alone is enough to put Veren Maelis on borrowed time.',
        },
      },
    ],
    nextNodeId: 'node-s8-act2-resolution',
    nextLabel: 'Hand the Manacled Informant & Hijacked Lens Over to Valsin',
  },

  // 12. FIGHT 5: ACT II EXTREME FINALE — ESCADAR SEMAPHORE TOWER DECK (Extreme 160 XP · 4 Enemies)
  'node-s8-semaphore-climax': {
    id: 'node-s8-semaphore-climax',
    type: 'combat',
    title: 'Act II Extreme Finale: The Escadar Semaphore Deck',
    location: 'Escadar · Outer Citadel Heliograph Crown',
    encounter: S8_SEMAPHORE_EXTREME_ENCOUNTER,
    victoryFlag: 's8_semaphore_climax_won',
    victoryNarration:
      'Commodore Harlan Kest crashes across the cracking zodiac floor as both winged Coarti contract-devils dissolve in brimstone sparks and the Vordine enforcer’s trident clatters silent! Before the Azlanti heliograph fades into clean morning sea-air, its final vernier lock burns one unmistakable coordinate into the brass chart plate: the Grand Gunworks of Alkenstar, deep in the Mana Wastes!',
    noticesSeedOnVictoryId: 'seed-s7-alkenstar-receiver',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s8-act2-resolution',
  },

  // 13. ACT II RESOLUTION & MAJOR FUTURE-AFFECTING CHOICE
  'node-s8-act2-resolution': {
    id: 'node-s8-act2-resolution',
    type: 'conversation',
    title: 'Closing the Starstone Isle: The Signal South',
    location: 'Escadar · Admiralty Harbor Pier',
    backdropUrl: escadarSemaphoreMap,
    npcId: 'npc-ambrus-valsin',
    introNarration:
      'Under a clearing azure sky, Escadar marines escort a manacled Commodore Kest down the bastion stair while Venture-Captains Ambrus Valsin and Calisro Benarry examine the still-warm Azlanti triangulation lens and Kest’s sealed Alkenstar diplomatic pouch. Act II is won—and your final call shapes how Act III opens in the Mana Wastes.',
    startTurnId: 'turn-s8-res-open',
    returnNodeId: 'node-s8-downtime',
    nextNodeId: 'node-s8-downtime',
    turns: {
      'turn-s8-res-open': {
        id: 'turn-s8-res-open',
        speakerName: 'Venture-Captain Ambrus Valsin',
        speakerRole: 'Chamberlain of the Grand Lodge',
        text:
          '“You broke the Split-Astrolabe’s hold on the entire Starstone Isle—Absalom, Diobel, Aroden’s Arch, and Escadar are secure. Now the trail runs straight south into Alkenstar’s Grand Gunworks, where Venture-Captain Stella Fane is waiting for our next move. Before we ship out across the Inner Sea, how do you want to play Kest’s captured lens and diplomatic pouch?”',
        options: [
          {
            id: 'opt-s8-res-counter-signal',
            label: '“Pulse a falsified counter-harmonic south through Kest’s lens to scramble Alkenstar’s foundry receivers!”',
            tone: 'Bold Sabotage',
            setsFlag: 's8_counter_signal_sent',
            hiddenIfAnyFlag: ['s8_kest_flipped_informant'],
            concludesConversation: true,
            choice: {
              id: 's8_act2_closing_move',
              value: 'counter_harmonic_pulse',
              scope: 'party',
              summary: 'Fired a falsified counter-harmonic south from Escadar to disrupt the Split-Astrolabe’s Alkenstar Gunworks receivers.',
              traits: ['bold', 'cunning'],
              dmHook: 'Rattles the planar brokers inside Alkenstar’s Ledger Vault in Session 9, giving the party an opening tactical edge!',
            },
            outcomes: {
              success:
                'Calisro whoops as a crisp violet pulse snaps south over the horizon! “That’ll fry their Mana Wastes ledgers before we even step off the gangplank!”',
            },
          },
          {
            id: 'opt-s8-res-stella-cipher',
            label: '“Send Kest’s intact pyrite cipher by fast courier bird straight to Venture-Captain Stella Fane in Alkenstar.”',
            tone: 'Covert Tradecraft',
            setsFlag: 's8_stella_fane_advance_warning',
            concludesConversation: true,
            choice: {
              id: 's8_act2_closing_move',
              value: 'warn_stella_fane',
              scope: 'party',
              summary: 'Dispatched Kest’s intact pyrite cipher ahead to Venture-Captain Stella Fane in Alkenstar to prepare a covert Gunworks entry.',
              traits: ['methodical', 'secretive'],
              dmHook: 'Unlocks a low-Awareness forged foundry badge entry advantage during Session 9’s Grand Gunworks Infiltration!',
            },
            outcomes: {
              success:
                'Valsin seals the cipher onto his fastest Grand Lodge falcon. “Stella Fane will have forged shift-badges and foundry blueprints waiting on her desk before your ship docks at Nex’s border.”',
            },
          },
          {
            id: 'opt-s8-res-tribunal',
            label: '“Turn Kest and every sealed docket publicly over to Escadar’s Admiralty Tribunal to cement an Inner Sea naval alliance.”',
            tone: 'Honorable Alliance',
            setsFlag: 's8_admiralty_tribunal',
            concludesConversation: true,
            choice: {
              id: 's8_act2_closing_move',
              value: 'admiralty_tribunal',
              scope: 'party',
              summary: 'Handed Commodore Kest openly to Escadar’s Admiralty Tribunal, securing lasting naval backing for the Pathfinder Society.',
              traits: ['honorable', 'diplomatic'],
              dmHook: 'Secures Escadar naval resupply crates and diplomatic letters of transit that open doors with Alkenstar’s shieldmarshals and dwarven guilds in Act III.',
            },
            outcomes: {
              success:
                'Signal-Captain Holt salutes crisply as Escadar’s Admiralty signs a formal naval charter backing Pathfinder expeditions across the Inner Sea!',
            },
          },
        ],
      },
    },
  },

  // 14. CHARACTER-FOCUSED DOWNTIME: VOYAGE SOUTH TOWARD ALKENSTAR (7 DAYS)
  'node-s8-downtime': {
    id: 'node-s8-downtime',
    type: 'downtime',
    title: 'South Across the Inner Sea: Farewell to the Starstone Isle',
    location: 'Inner Sea · Fast Clipper Bound for the Mana Wastes',
    backdropUrl: escadarFortressMap,
    narration:
      'Seven bright sailing days carry your squad south from Escadar’s cliff fortresses toward the arid coast of Geb and the overland canyon road into Alkenstar. As the distant white silhouette of Absalom fades below the northern horizon, share a final Act II watch with the allies who saw you through.',
    nextNodeId: 'node-s8-debrief',
    nextLabel: 'Close Act II & Advance to Level 8',
    vignettes: [
      {
        id: 'vig-s8-valsin',
        title: 'A Veteran’s Wayfinder',
        npcId: 'npc-ambrus-valsin',
        npcName: 'Venture-Captain Ambrus Valsin',
        npcRole: 'Chamberlain of the Grand Lodge',
        location: 'Escadar Departure Quay',
        setup:
          'Before your clipper casts off, Ambrus Valsin walks the gangplank alone to hand you a leather-bound dispatch case stamped with the Open Road seal.',
        prompt:
          '“When you walked into my study as nervous initiates before Confirmation, I wondered whether you’d survive Siege Tower Seven. Now you’ve dismantled an entire coastal syndicate. Tell me—what’s changed most in you since Absalom?”',
        responses: [
          {
            id: 'dt-s8-valsin-bond',
            label: '“I learned to trust the people standing beside me more than any single blade or spell.”',
            tone: 'Loyal',
            reply:
              'Valsin’s rare, genuine smile reaches his eyes. “That’s the only armor that lasts out in the Mana Wastes. Watch each other’s backs in Alkenstar.”',
            choice: {
              id: 's8_dt_valsin',
              value: 'squad_trust',
              scope: 'character',
              summary: '{pc} told Venture-Captain Valsin that trusting the squad is the greatest lesson learned across Acts I–II.',
              traits: ['loyal', 'warm'],
            },
          },
          {
            id: 'dt-s8-valsin-truth',
            label: '“I learned that First Age secrets never stay buried—someone always tries to weaponize them.”',
            tone: 'Wary',
            reply:
              'Valsin nods gravely. “Keep that edge sharp in Alkenstar. The Grand Gunworks turns old magic into black powder faster than anywhere on Golarion.”',
            choice: {
              id: 's8_dt_valsin',
              value: 'wary_vigilance',
              scope: 'character',
              summary: '{pc} warned Valsin that First Age secrets always attract dangerous hands, vowing vigilance in Act III.',
              traits: ['prudent', 'sharp'],
            },
          },
        ],
      },
      {
        id: 'vig-s8-calisro',
        title: 'Last Toast of the Horizon Hunters',
        npcId: 'npc-calisro',
        npcName: 'Venture-Captain Calisro Benarry',
        npcRole: 'Horizon Hunters Faction Leader',
        location: 'Wave-Chaser Quarterdeck Farewell',
        setup:
          'Calisro Benarry leans over the Wave-Chaser’s rail with two tin cups of spiced rum as your southbound clipper pulls alongside for the transfer.',
        prompt:
          '“Three ports, a sea-cave dragon, a sunken Arch, and an island fortress—not bad for one Act! You’re trading salt spray for black-powder smog in Alkenstar. Got any parting words for your old sea captain?”',
        responses: [
          {
            id: 'dt-s8-calisro-return',
            label: '“Keep a berth warm on the Wave-Chaser—we’ll need your helm again before this network falls.”',
            tone: 'Spirited',
            reply:
              'Calisro laughs loud enough to startle the gulls. “Count on it, Pathfinder! Whistle from any coast on the Inner Sea and I’ll bring full canvas!”',
            choice: {
              id: 's8_dt_calisro',
              value: 'sail_again',
              scope: 'character',
              summary: '{pc} promised Venture-Captain Calisro Benarry they would sail aboard the Wave-Chaser again later in the campaign.',
              traits: ['warm', 'bold'],
            },
          },
          {
            id: 'dt-s8-calisro-toast',
            label: '“Here’s to clean charts, quiet locks, and never fighting another Coral Dragon before breakfast.”',
            tone: 'Wry',
            reply:
              'Calisro wipes a tear of laughter and clinks your cup. “Fair winds, squad—give Stella Fane my best in the smog-chutes!”',
            choice: {
              id: 's8_dt_calisro',
              value: 'wry_toast',
              scope: 'character',
              summary: '{pc} shared a wry farewell toast with Calisro Benarry as Act II’s maritime voyages wrapped up.',
              traits: ['humorous', 'bold'],
            },
          },
        ],
      },
      {
        id: 'vig-s8-corin',
        title: 'Corin’s Brass Sextant',
        npcId: 'npc-shipwreck-cartographer',
        npcName: 'Hydrographer Corin Vance',
        npcRole: 'Pathfinder Society Coastal Surveyor',
        location: 'Clipper Foredeck',
        setup:
          'Before returning to Otari, Corin Vance presses a slim oiled-leather chart tube into your hands—freshly inked with the triangulation bearings from Diobel, Aroden’s Arch, and Escadar.',
        prompt:
          '“You pulled me off a drowned reef in Fogfen and let me help bring down a Commodore. I plotted every bearing we took—just in case whatever’s waiting in Alkenstar points somewhere even older.”',
        responses: [
          {
            id: 'dt-s8-corin-keep',
            label: '“Your soundings saved our skins twice over, Corin—we’ll carry these charts all the way to the finish.”',
            tone: 'Grateful',
            reply:
              'Corin beams with quiet pride. “If you ever spot a shoreline on the far side of the Mana Wastes, you know who to write!”',
            choice: {
              id: 's8_dt_corin',
              value: 'treasure_charts',
              scope: 'character',
              summary: '{pc} thanked Hydrographer Corin Vance for his loyalty and kept his complete Act II triangulation charts for Acts III–IV.',
              traits: ['grateful', 'methodical'],
            },
          },
        ],
      },
    ],
  },

  // 15. ACT II FINALE DEBRIEF (FULL LEVEL — 1,000 XP → ADVANCES SQUAD TO LEVEL 8!)
  'node-s8-debrief': {
    id: 'node-s8-debrief',
    type: 'debrief',
    title: 'Act II Complete · Session 8: The Escadar Signal',
    location: 'Escadar → Southbound Clipper to Alkenstar',
    baseSummary:
      'In a gripping two-day Act II climax, your squad chased down a Faceless Stalker courier across Escadar’s storm-lashed breakwater, unmasked Commodore Harlan Kest inside the Admiralty Citadel, cleared the subterranean Sea-Cistern, sailed dark beneath Erran’s sea-cliffs with Corin Vance past a bribed Coral Dragon, rested for dawn, breached the Outer Bastion Gatehouse, and toppled Kest alongside his infernal Coarti and Vordine court atop the blazing Semaphore Crown! With the Kortos conspiracy shattered and the southern triangulation bearing locked onto Alkenstar’s Grand Gunworks, Act II closes in triumph.',
    xpAward: 1000,
    goldAwardPerPc: 100,
    reputationAward: 3,
    factionAffected: "Envoy's Alliance",
    nextArcTeaser:
      'With 1,000 XP earned, your squad advances to Level 8 and enters Act III: Dust, Gears & Dead Magic! Next stop: Session 9 — Gears of the Gunworks in Alkenstar!',
  },
};
