/**
 * Fightin' 'Round the World — Overarching 10-Stop Season Storyline:
 * "The Gilded Ledger Conspiracy", anchored by Coach Bramwell "Iron-Lung" Holt.
 *
 * Strictly isolated standalone data module (zero edits to main campaign files).
 */

export interface StoryChapterChoice {
  readonly id: string;
  readonly label: string;
  readonly outcomeText: string;
  readonly integrityDelta: number;
  readonly cluesGained: number;
  readonly hypeDelta: number;
  readonly purseDeltaCp: number;
  readonly targetRivalId?: string;
  readonly heatDelta?: number;
}

export interface SeasonStoryChapter {
  readonly regionId: string;
  readonly actNumber: number;
  readonly chapterTitle: string;
  readonly speaker: string;
  readonly briefing: string;
  readonly choices: readonly StoryChapterChoice[];
}

export const CORNER_COACH = {
  name: 'Coach Bramwell "Iron-Lung" Holt',
  role: 'Retired Grand Irorium Referee & Traveling Corner Strategist',
  bio: 'Thirty years calling bells from Alkenstar to Absalom taught Bramwell one truth: clean footwork wins bouts, but crooked weigh-in ledgers ruin champions.',
} as const;

export const SEASON_STORY_CHAPTERS: readonly SeasonStoryChapter[] = [
  {
    regionId: 'rust-belt-rumble',
    actNumber: 1,
    chapterTitle: 'Chapter 1: Stamped Iron & Loaded Scales',
    speaker: CORNER_COACH.name,
    briefing:
      'Bramwell drops a bent brass weigh-in token on your bench before the Alkenstar gong. "Someone shaved two ounces off the Iron Wall’s qualifier draw and slipped extra coin to the pit-sweepers. If we climb this circuit, we decide right now what kind of crew we are."',
    choices: [
      {
        id: 'ch1-log-token',
        label: 'Pocket the shaved token and log it quietly for the Abadaran auditors',
        outcomeText: 'You record the serial stamp in Bramwell’s ledger—your first thread linking local fixers to Absalom.',
        integrityDelta: 2,
        cluesGained: 1,
        hypeDelta: 0,
        purseDeltaCp: 0,
      },
      {
        id: 'ch1-warn-borin',
        label: 'Show Borin Ironmantle the tampered draw before the bell rings',
        outcomeText: 'Borin grunts with grudging respect. Word of your clean-ring grit spreads fast through Smokeside.',
        integrityDelta: 1,
        cluesGained: 1,
        hypeDelta: 1,
        purseDeltaCp: 0,
        targetRivalId: 'iron-wall',
        heatDelta: 1,
      },
      {
        id: 'ch1-take-quiet-tip',
        label: 'Sell the tip back to a dockside syndicate tout for early travel silver',
        outcomeText: 'Your purse feels heavier heading to Port Peril, though Bramwell narrows his eyes at the ink.',
        integrityDelta: -2,
        cluesGained: 0,
        hypeDelta: 1,
        purseDeltaCp: 500,
      },
    ],
  },
  {
    regionId: 'free-captains-cup',
    actNumber: 1,
    chapterTitle: 'Chapter 2: Salt-Soaked Manifests',
    speaker: CORNER_COACH.name,
    briefing:
      'On Port Peril’s creaking pier, a Shackles clerk accidentally leaves a Wayfarers’ Guild freight manifest pinned beside the bracket slate—listing sealed crates of non-regulation slick-oil addressed to "The Gilded Ledger."',
    choices: [
      {
        id: 'ch2-copy-manifest',
        label: 'Copy the Katapesh wax seal and vessel registry off the manifest',
        outcomeText: 'The trail points straight across the Obari routes to a syndicate broker in Katapesh.',
        integrityDelta: 1,
        cluesGained: 1,
        hypeDelta: 0,
        purseDeltaCp: 0,
      },
      {
        id: 'ch2-expose-pier',
        label: 'Kick the slick-oil barrels off Pier Four in front of the Free Captains',
        outcomeText: 'Port Peril roars at the spectacle, and the Gilded Corsairs toast your nerve from the rigging.',
        integrityDelta: 1,
        cluesGained: 0,
        hypeDelta: 2,
        purseDeltaCp: 0,
        targetRivalId: 'gilded-corsairs',
        heatDelta: 1,
      },
      {
        id: 'ch2-leverage-clerk',
        label: 'Quietly charge the panicked clerk a "harbor inspection fee" to stay silent',
        outcomeText: 'The clerk pays up in stamped Shackles silver, buying you supplies at the cost of a trail gone cold.',
        integrityDelta: -2,
        cluesGained: 0,
        hypeDelta: 0,
        purseDeltaCp: 1200,
      },
    ],
  },
  {
    regionId: 'golden-gauntlet',
    actNumber: 1,
    chapterTitle: 'Chapter 3: The Pactmaster’s Oddsmaker',
    speaker: CORNER_COACH.name,
    briefing:
      'Beneath Katapesh’s saffron awnings, a masked broker from the Gilded Exchange offers your squad a guaranteed top-half seed in Oppara—if you agree to stall one exhibition match to round six so high-roller side bets pay out.',
    choices: [
      {
        id: 'ch3-refuse-and-trace',
        label: 'Refuse flatly and have Bramwell tail the broker’s runner to their ledger house',
        outcomeText: 'You learn the Gilded Ledger isn’t rigging outcomes directly—they are steering brackets to protect a prized Absalom finalist.',
        integrityDelta: 2,
        cluesGained: 1,
        hypeDelta: 0,
        purseDeltaCp: 0,
      },
      {
        id: 'ch3-public-rebuke',
        label: 'Call out the syndicate offer live on the bazaar wager steps',
        outcomeText: 'Katapesh erupts. Fans rally behind you, and Long Hunt’s Elan Thorn nods silently from the rail.',
        integrityDelta: 1,
        cluesGained: 1,
        hypeDelta: 2,
        purseDeltaCp: 0,
        targetRivalId: 'long-hunt',
        heatDelta: 1,
      },
      {
        id: 'ch3-accept-retainer',
        label: 'Accept the broker’s hush retainer without promising anything in writing',
        outcomeText: 'Gold hits your lockbox, but whispers of syndicate backing follow your banner onto the Taldor ship.',
        integrityDelta: -3,
        cluesGained: 0,
        hypeDelta: -1,
        purseDeltaCp: 2500,
      },
    ],
  },
  {
    regionId: 'crowns-challenge',
    actNumber: 2,
    chapterTitle: 'Chapter 4: Whispers in the Marble Box',
    speaker: CORNER_COACH.name,
    briefing:
      'At Oppara’s gala, Dawn Company’s Celia Dawn pulls you aside behind a fluted column. "Someone threatened to revoke our travel stipend unless we drop out before Quantium. Have you seen a wax seal bearing twin scales?"',
    choices: [
      {
        id: 'ch4-ally-dawn',
        label: 'Share your Gilded Ledger notes with Celia Dawn and swear mutual backing',
        outcomeText: 'Celia hands over a forged Taldan stipend letter—solid proof that the conspiracy is purging honorable squads.',
        integrityDelta: 2,
        cluesGained: 1,
        hypeDelta: 1,
        purseDeltaCp: 0,
        targetRivalId: 'dawn-company',
        heatDelta: 1,
      },
      {
        id: 'ch4-bait-assembly',
        label: 'Feed a false rumor to Arcane Assembly’s Orren Quill to see who reacts',
        outcomeText: 'Orren’s sharp eyebrows twitch—not guilt, but recognition. He slips you a cipher key before departing.',
        integrityDelta: 0,
        cluesGained: 1,
        hypeDelta: 0,
        purseDeltaCp: 0,
        targetRivalId: 'arcane-assembly',
        heatDelta: 1,
      },
      {
        id: 'ch4-court-senators',
        label: 'Stay out of paddock politics and charm Oppara’s patrons for extra applause',
        outcomeText: 'Senatorial cheers lift your tour profile, though Celia walks away carrying the burden alone.',
        integrityDelta: -1,
        cluesGained: 0,
        hypeDelta: 2,
        purseDeltaCp: 1800,
      },
    ],
  },
  {
    regionId: 'trial-of-ancestors',
    actNumber: 2,
    chapterTitle: 'Chapter 5: Blood on the Glacier Ledger',
    speaker: CORNER_COACH.name,
    briefing:
      'Mid-tour in the Tusk Mountains, Bramwell returns from the judges’ tent pale beneath his beard. "I recognized the handwriting on the draw-sheet. It’s Cassian Verre—the Grand Circuit treasurer who pushed me off the Absalom referee bench six years ago."',
    choices: [
      {
        id: 'ch5-vow-audit',
        label: 'Swear to bring Cassian Verre’s full ledger before the Absalom Tribunal',
        outcomeText: 'Bramwell clasps your captain’s shoulder and hands over his old Irorium master-whistle and seal notes.',
        integrityDelta: 2,
        cluesGained: 1,
        hypeDelta: 1,
        purseDeltaCp: 0,
      },
      {
        id: 'ch5-rally-rivals',
        label: 'Tell Rakka Redhand that Verre’s odds-makers called Red Tide "predictable fodder"',
        outcomeText: 'Rakka roars loud enough to shake icicles off the eaves—Red Tide vows to smash every rigged seed in sight.',
        integrityDelta: 0,
        cluesGained: 1,
        hypeDelta: 2,
        purseDeltaCp: 0,
        targetRivalId: 'red-tide',
        heatDelta: 2,
      },
      {
        id: 'ch5-focus-endurance',
        label: 'Tell Bramwell personal grudges wait until after the mountain purse is won',
        outcomeText: 'You keep your squad cold-eyed and focused, banking highland patronage coin without stirring the judges.',
        integrityDelta: -1,
        cluesGained: 0,
        hypeDelta: 0,
        purseDeltaCp: 3500,
      },
    ],
  },
  {
    regionId: 'five-winds',
    actNumber: 2,
    chapterTitle: 'Chapter 6: The Nexian Timing Discrepancy',
    speaker: CORNER_COACH.name,
    briefing:
      'In Quantium, Clockwork Collective’s Otto Rivet waves a stack of brass punch-cards at you. "The rotating stone discs delayed three seconds whenever the top syndicate favorite held center! Help me verify the chronometer log!"',
    choices: [
      {
        id: 'ch6-verify-cards',
        label: 'Co-sign Otto’s timing audit and preserve the crystal projection reel',
        outcomeText: 'You secure undeniable mechanical proof of ring-timing tampering—Verre’s syndicate can’t spin this away.',
        integrityDelta: 2,
        cluesGained: 1,
        hypeDelta: 0,
        purseDeltaCp: 0,
        targetRivalId: 'clockwork-collective',
        heatDelta: 1,
      },
      {
        id: 'ch6-broadcast-glitch',
        label: 'Project the slowed disc-timing footage straight over the Spire Promenade',
        outcomeText: 'Quantium’s archmages hiss in outrage, forcing emergency independent stewards onto the arena floor.',
        integrityDelta: 1,
        cluesGained: 1,
        hypeDelta: 2,
        purseDeltaCp: 0,
      },
      {
        id: 'ch6-exploit-cadence',
        label: 'Keep the timing flaw to yourselves and drill around the extra three-second gap',
        outcomeText: 'Your crew quietly pockets an edge and a discreet consulting fee from a Nexian wager-house.',
        integrityDelta: -2,
        cluesGained: 0,
        hypeDelta: 0,
        purseDeltaCp: 5000,
      },
    ],
  },
  {
    regionId: 'emerald-crucible',
    actNumber: 3,
    chapterTitle: 'Chapter 7: Shadows Under the Canopy',
    speaker: CORNER_COACH.name,
    briefing:
      'Along Nantambu’s lantern-lit canals, Unseen Hand’s Shade Merrow steps out of the mist with a bound dossier. "Verre hired fixers to spike your water flasks before the semifinals. We intercepted them—because nobody steals our rematch."',
    choices: [
      {
        id: 'ch7-accept-dossier',
        label: 'Accept Shade’s intercepted courier ledger and honor their clean rematch',
        outcomeText: 'Inside are signed disbursement tallies linking Verre directly to three circuit sponsors—huge evidence.',
        integrityDelta: 1,
        cluesGained: 2,
        hypeDelta: 0,
        purseDeltaCp: 0,
        targetRivalId: 'unseen-hand',
        heatDelta: 2,
      },
      {
        id: 'ch7-turn-over-magaambya',
        label: 'Deliver the intercepted vials to Nantambu’s Magaambyan arbiters publicly',
        outcomeText: 'The Crucible tightens paddock security across the continent, winning your team roaring Mwangi loyalty.',
        integrityDelta: 2,
        cluesGained: 1,
        hypeDelta: 2,
        purseDeltaCp: 0,
      },
      {
        id: 'ch7-pay-shadow-bounty',
        label: 'Buy Shade’s silence on the whole affair so sponsors don’t panic',
        outcomeText: 'Sponsors stay calm and send an emergency bonus, though Shade smirks as they vanish into the reeds.',
        integrityDelta: -2,
        cluesGained: 0,
        hypeDelta: 0,
        purseDeltaCp: 7500,
      },
    ],
  },
  {
    regionId: 'celestial-masters',
    actNumber: 3,
    chapterTitle: 'Chapter 8: The Divided Pavilion',
    speaker: CORNER_COACH.name,
    briefing:
      'In Goka, rumors of Verre’s Gilded Ledger split the circuit paddock in half. Fourfold Path’s Mei Lin invites you to a candlelit bridge: "Tell me plainly—are The Sovereigns complicit in Verre’s scheme, or are they his unwitting shield?"',
    choices: [
      {
        id: 'ch8-investigate-sovereigns',
        label: 'Promise Mei Lin you will find out whether Valerius knows before accusing him',
        outcomeText: 'Mei Lin bows deeply and gifts you her sealed Tian Xia transit witness statement for the Absalom panel.',
        integrityDelta: 2,
        cluesGained: 1,
        hypeDelta: 1,
        purseDeltaCp: 0,
        targetRivalId: 'fourfold-path',
        heatDelta: 1,
      },
      {
        id: 'ch8-indict-dynasty',
        label: 'Declare before the Goka press that The Sovereigns’ crown is bought and paid for',
        outcomeText: 'The headline rockets across two continents. Ticket demand explodes and Valerius sends a cold steel reply.',
        integrityDelta: -1,
        cluesGained: 0,
        hypeDelta: 2,
        purseDeltaCp: 0,
        targetRivalId: 'sovereigns',
        heatDelta: 3,
      },
      {
        id: 'ch8-broker-truce',
        label: 'Broker a quiet paddock pact so every squad gets paid through Goka',
        outcomeText: 'Guild merchants gratefully award a peacemaker stipend, leaving the truth for Mendev.',
        integrityDelta: 0,
        cluesGained: 1,
        hypeDelta: 0,
        purseDeltaCp: 9000,
      },
    ],
  },
  {
    regionId: 'dragons-crown',
    actNumber: 3,
    chapterTitle: 'Chapter 9: Valerius at the Ramparts',
    speaker: CORNER_COACH.name,
    briefing:
      'On Nerosyan’s wind-scoured parapet, Valerius the Unbroken meets you alone without armor. "My archmage Ilyana finally broke Verre’s vault cipher tonight. He used our dynasty’s name to skim every regional purse for five years. Beat us cleanly in Absalom—and help us bury his ledger."',
    choices: [
      {
        id: 'ch9-seal-pact',
        label: 'Clasp gauntlets with Valerius and combine your evidence for the Grand Tribunal',
        outcomeText: 'Ilyana hands over the final encrypted vault key. Your case against Cassian Verre is airtight.',
        integrityDelta: 3,
        cluesGained: 2,
        hypeDelta: 1,
        purseDeltaCp: 0,
        targetRivalId: 'sovereigns',
        heatDelta: 2,
      },
      {
        id: 'ch9-challenge-honorable',
        label: 'Accept the vault key, but warn Valerius you’ll take the Golden Laurel first',
        outcomeText: 'Valerius laughs for the first time all season: "Wouldn’t have it any other way, contender!"',
        integrityDelta: 2,
        cluesGained: 1,
        hypeDelta: 2,
        purseDeltaCp: 0,
        targetRivalId: 'sovereigns',
        heatDelta: 3,
      },
      {
        id: 'ch9-demand-reparations',
        label: 'Demand Verre’s seized slush fund be split among undercard squads first',
        outcomeText: 'Scrapyard Saints, Iron Wall, and Red Tide cheer your name—an emergency purse share hits your ledger.',
        integrityDelta: 1,
        cluesGained: 1,
        hypeDelta: 1,
        purseDeltaCp: 15000,
      },
    ],
  },
  {
    regionId: 'world-grand-championship',
    actNumber: 4,
    chapterTitle: 'Chapter 10: The Grand Irorium Reckoning',
    speaker: CORNER_COACH.name,
    briefing:
      'Forty thousand voices shake the Grand Irorium stone. Cassian Verre sits high in the gilded stewards’ box while Bramwell buttons his old Absalom referee coat. "This is the final bell, kids. Present the ledger—or settle it purely on the sand."',
    choices: [
      {
        id: 'ch10-full-tribunal',
        label: 'Present the Gilded Ledger dossier to the Abadaran Grand Council before the finals',
        outcomeText: 'With Bramwell’s testimony and your collected clues, Verre is stripped of office on the spot—the finals are fought under a spotless banner!',
        integrityDelta: 3,
        cluesGained: 1,
        hypeDelta: 2,
        purseDeltaCp: 20000,
      },
      {
        id: 'ch10-sand-verdict',
        label: 'Dedicate the championship walkout to every rival who fought clean from Alkenstar',
        outcomeText: 'All eleven rival squads line the Grand Tunnel to salute your walkout—an unforgettable Golden Laurel climax.',
        integrityDelta: 2,
        cluesGained: 0,
        hypeDelta: 3,
        purseDeltaCp: 15000,
      },
      {
        id: 'ch10-seize-syndicate-purse',
        label: 'Force Verre into an immediate public double-purse restitution payout',
        outcomeText: 'The treasury doors swing open under forty thousand roaring witnesses, flooding the finals with historic prize gold.',
        integrityDelta: -1,
        cluesGained: 0,
        hypeDelta: 1,
        purseDeltaCp: 40000,
      },
    ],
  },
];

export function getStoryChapterForRegion(regionId: string): SeasonStoryChapter {
  return SEASON_STORY_CHAPTERS.find((c) => c.regionId === regionId) ?? SEASON_STORY_CHAPTERS[0];
}
