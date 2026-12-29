import { ASHES_BACKDROP_URIS } from './artMetadata';
import type {
  ChaseScene,
  ConversationScene,
  DowntimeScene,
  ExplorationScene,
  OptionalPuzzle,
  SessionNode,
} from '../../../types/pf2e';

/**
 * Rich non-combat scenes for Act I (Sessions 0-4, Levels 1-4):
 * Downtime vignettes, a pine-mist road chase, Pharasmin hourglass puzzle,
 * pre-hunt silvering conversation, and Corvus's wax-notch cipher.
 */

export const S0_EVENING_WATCH_DOWNTIME: DowntimeScene = {
  id: 'ashes-s0-evening-watch',
  type: 'downtime',
  title: 'First Lanterns on the Wall',
  location: 'Lantern Watch · Chapel Hearth & Battlements',
  backdropUrl: ASHES_BACKDROP_URIS.lanternWatch,
  narration:
    'With the breached salt-line mended and the fallen watchman laid to ash, night settles quietly over Lantern Watch. Amber wall-lanterns hiss against the damp fog. Before morning muster at Level 2, each volunteer has time for one quiet exchange along the battlements or inside the chapel hearth.',
  nextNodeId: 'ashes-s0-debrief',
  nextLabel: 'Sign the Watch Roll & Advance to Level 2',
  vignettes: [
    {
      id: 'vig-s0-halden',
      title: 'A Cup of Bitter Tea on the Parapet',
      npcId: 'ashes-npc-ser-halden-kerr',
      npcName: 'Ser Halden Kerr',
      npcRole: 'Watch-Commander of Lantern Watch',
      location: 'South Curtain Wall Parapet',
      setup:
        'Halden rests his scarred gauntlets on the cold battlements, watching thin tongues of Gravelands fog lick the pines below.',
      prompt:
        '"You handled yourselves without panicking when that cadaver stepped over the salt. Tell me plain before you swear the watch-oath—what brought you out to this forgotten ridge instead of staying safe in Caliphas?"',
      responses: [
        {
          id: 'dt-s0-halden-oath',
          label: '"Someone has to keep the border lit so ordinary parishes do not stand alone."',
          tone: 'Steadfast',
          reply:
            'Halden lets out a low breath that almost sounds like relief. "Hold onto that. Banners tear and nobles hedge their bets, but folk remember who kept the gate shut."',
          choice: {
            id: 'ashes_s0_motive',
            value: 'protector',
            scope: 'character',
            summary: '{pc} swore to keep the border lit for the ordinary parishes behind Lantern Watch.',
            traits: ['steadfast', 'protective'],
            note: '{pc} joined Lantern Watch to protect ordinary border folk.',
            dmHook: 'Ser Halden leans on {pc} when refugee safety clashes with tactical speed in Acts II–IV.',
          },
        },
        {
          id: 'dt-s0-halden-reckoning',
          label: '"The Tyrant took too much from Lastwall already. I am here to take ground back."',
          tone: 'Fierce',
          reply:
            'Halden’s grey eyes sharpen with quiet approval. "Then sharpen your steel and watch your temper—we win this frontier one mile and one consecrated stone at a time."',
          choice: {
            id: 'ashes_s0_motive',
            value: 'reclaimer',
            scope: 'character',
            summary: '{pc} vowed to reclaim fallen Lastwall ground from the Whispering Tyrant’s shadow.',
            traits: ['fierce', 'resolute'],
            note: '{pc} carries a burning vow to reclaim Lastwall.',
            dmHook: 'Sir Malrik directly challenges {pc}’s oath on the Broken Bridge in Session 12.',
          },
        },
        {
          id: 'dt-s0-halden-mystery',
          label: '"That keepsake Mirela handed me answered my touch. I mean to learn why."',
          tone: 'Reflective',
          reply:
            'Halden glances down at the faintly glowing relic on your belt. "Dead crusaders do not pick careless hands. Listen to Mirela—she knows those old sparks better than anyone alive."',
          choice: {
            id: 'ashes_s0_motive',
            value: 'relic_bound',
            scope: 'character',
            summary: '{pc} felt a dormant Lastwall keepsake answer their touch and swore to see its purpose through.',
            traits: ['reflective', 'curious'],
            note: '{pc} feels personally bound to their inherited Lastwall keepsake.',
          },
        },
      ],
    },
    {
      id: 'vig-s0-tomas',
      title: 'Silver Polish Beside the Forge',
      npcId: 'ashes-npc-tomas-graves',
      npcName: 'Tomas "Cinder" Vane',
      npcRole: 'Lantern Watch Quartermaster & Smith',
      location: 'Courtyard Lean-To Smithy',
      setup:
        'Tomas rubs soot-darkened tallow across a spare lantern housing, humming an off-key dwarven hammer-tune.',
      prompt:
        '"Never mind the grand speeches—a good watch lives on dry boots, clean blades, and salt that does not clump. How do you plan to keep breathing once the fog gets thicker?"',
      responses: [
        {
          id: 'dt-s0-tomas-steel',
          label: '"Good silver, honest steel, and checking our straps before every march."',
          tone: 'Practical',
          reply:
            'Tomas grins through his soot-dusted beard. "Hah! Music to my ears. Bring me decent scrap from the road and I will keep your edges singing."',
          choice: {
            id: 'ashes_s0_tomas_bond',
            value: 'practical',
            scope: 'character',
            summary: '{pc} won Tomas Vane’s immediate respect with practical soldier’s discipline.',
            traits: ['practical'],
            note: '{pc} shares Tomas Vane’s no-nonsense respect for good gear.',
          },
        },
        {
          id: 'dt-s0-tomas-faith',
          label: '"Consecrated light and keeping our heads when the dead try to break our nerve."',
          tone: 'Calm',
          reply:
            'Tomas taps a brass lantern hood approvingly. "Fair enough—light keeps the shadows honest, and silver finishes what light starts. We will get along fine."',
          choice: {
            id: 'ashes_s0_tomas_bond',
            value: 'lamp_bearer',
            scope: 'character',
            summary: '{pc} pledged to keep consecrated light burning steady beside Tomas’s craft.',
            traits: ['calm'],
            note: '{pc} trusts consecrated light and steady nerves against the dark.',
          },
        },
      ],
    },
  ],
};

export const S1_BONE_COURIER_CHASE: ChaseScene = {
  id: 'ashes-s1-wagon-chase',
  type: 'chase',
  title: 'Pursuit Through the Pine Mist',
  location: 'Tamrivena Eastern Road · Sallowfield Spur',
  backdropUrl: ASHES_BACKDROP_URIS.tamrivenaRoad,
  restAvailability: 'none',
  restReason: 'A hooded Whispering Way runner bolted from the treeline with a stolen dispatch satchel—catch them before dusk!',
  narration:
    'As the last crossroads undead collapses, a lantern-flash flickers between the dripping pines! A hunched Whispering Way bone-courier who was watching the ambush vaults a fallen log clutching a wax-sealed scroll tube, sprinting north toward the Sallowfield ridge trail. Cut them off before they can summon the dusk ghoul pack onto your convoy!',
  quarryName: 'Whispering Way Bone-Courier',
  maxRounds: 4,
  xpReward: 40,
  quarryLeadStart: 1,
  durationMinutes: 10,
  winFlag: 'ashes_s1_courier_caught',
  loseFlag: 'ashes_s1_courier_escaped',
  winSummary:
    'You corner the breathless bone-courier against a mossy culvert and seize the wax-sealed route chit—revealing the ridge ghoul pack’s exact ambush timing and letting your squad brace the salt-wagon cleanly!',
  loseSummary:
    'The bone-courier vanishes into the mist-choked gorge, blowing a sharp bone-whistle that draws the ridge ghoul pack straight onto the Lantern Watch approach!',
  nextNodeId: 'ashes-s1-pursuit-combat',
  obstacles: [
    {
      id: 'obs-s1-rutted-ditch',
      stageNumber: 1,
      title: 'Flooded Wheel-Ruts & Brittle Brush',
      description: 'Ankle-deep rainwater and slick pine needles turn the narrow cart-track into a treacherous slog.',
      chasePointsRequired: 2,
      approaches: [
        {
          id: 'app-s1-1-ath',
          label: 'Vault straight across the muddy culvert (Athletics)',
          skill: 'athletics',
          dc: 15,
          flavor: 'Drive off the wet cobbles and clear the ditch in one clean stride.',
        },
        {
          id: 'app-s1-1-surv',
          label: 'Cut across the firm pine-root bank (Survival)',
          skill: 'survival',
          dc: 15,
          flavor: 'Read the high ground and slice seconds off the bend.',
        },
        {
          id: 'app-s1-1-acro',
          label: 'Skim along the fallen milestone curbstone (Acrobatics)',
          skill: 'acrobatics',
          dc: 16,
          flavor: 'Keep light footing along the narrow stone verge above the mud.',
        },
      ],
    },
    {
      id: 'obs-s1-bone-snares',
      stageNumber: 2,
      title: 'Whispering Way Knuckle-Bone Trip-Lines',
      description: 'The fleeing courier yanks a waxed cord, snapping rattling bone-charms and briar wire across the deer path.',
      chasePointsRequired: 2,
      approaches: [
        {
          id: 'app-s1-2-thief',
          label: 'Slice the taut tension cord mid-stride (Thievery)',
          skill: 'thievery',
          dc: 16,
          flavor: 'Flick a dagger through the trigger knot so the briars collapse harmlessly.',
        },
        {
          id: 'app-s1-2-rel',
          label: 'Speak a sharp Pharasmin ward to hush the rattling charms (Religion)',
          skill: 'religion',
          dc: 15,
          flavor: 'Break the courier’s minor hex before the bone-charms snag your boots.',
        },
        {
          id: 'app-s1-2-nat',
          label: 'Duck under the spruce boughs beside the snare line (Nature)',
          skill: 'nature',
          dc: 15,
          flavor: 'Use the thick evergreen curtain to bypass the cleared trap-lane.',
        },
      ],
    },
    {
      id: 'obs-s1-ridge-cut',
      stageNumber: 3,
      title: 'Fog-Blanketed Limestone Culvert',
      description: 'Thick twilight mist swallows the Sallowfield turnoff as the courier scrambles up a mossy embankment.',
      chasePointsRequired: 2,
      approaches: [
        {
          id: 'app-s1-3-stealth',
          label: 'Angle quietly along the fog bank to cut off the exit (Stealth)',
          skill: 'stealth',
          dc: 16,
          flavor: 'Move downwind so the courier runs straight into your waiting flank.',
        },
        {
          id: 'app-s1-3-intim',
          label: 'Shout Lantern Watch’s arrest challenge to rattle the runner (Intimidation)',
          skill: 'intimidation',
          dc: 16,
          flavor: 'Your booming command makes the courier stumble on the loose shale.',
        },
        {
          id: 'app-s1-3-soc',
          label: 'Anticipate the Tamrivena tax-road shortcut (Society)',
          skill: 'society',
          dc: 15,
          flavor: 'Know where the old county milestone path rejoins the ridge trail.',
        },
      ],
    },
  ],
};

export const S2_OSSUARY_PUZZLE_EXPLORATION: ExplorationScene = {
  id: 'ashes-s2-ossuary-puzzle',
  type: 'exploration',
  title: 'Landing of the Three Hourglasses',
  location: 'Sallowfield Undercroft · Reliquary Landing',
  backdropUrl: ASHES_BACKDROP_URIS.carrionOssuary,
  restAvailability: 'short_only',
  maxShortRests: 1,
  restReason: 'Brief breath at the limestone landing before pushing into the ossuary gallery.',
  narration:
    'At the foot of the belfry stair, three carved Pharasmin hourglass reliefs frame an iron-banded parish reliquary niche sealed against tomb-robbers. Fresh chalk scuffs beside the masonry reveal where Brother Corvus tried—and failed—to force the lock before moving deeper into the crypt.',
  allowExplorationActivityPick: true,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s2-parish-register',
      label: 'Read the damp Sallowfield funeral ledger',
      description: 'Check which parish graves were disturbed first and what symbols Pharasmin priests used on the landing.',
      skill: 'religion',
      dc: 15,
      setFlagOnSuccess: 'ashes_s2_hourglass_clue_1',
      outcomes: {
        criticalSuccess:
          'You read the marginal liturgy cleanly: Pharasma’s cycle always moves from Birth (White Sand) to Reckoning (Silver Scale) to Final Rest (Ash Spiral).',
        success:
          'The parish prayer notes the first hourglass represents Birth (White Sand) and the middle seal honors Reckoning (Silver Scale).',
        failure: 'Water stains blur the middle column, though the first seal clearly depicts White Sand.',
        criticalFailure: 'Brittle vellum flakes away in the damp crypt air.',
      },
    },
    {
      id: 'hs-s2-corvus-scuffs',
      label: 'Study the silvered pry-marks around the niche',
      description: 'Inspect the broken chalk notes Brother Corvus dropped beside the third dial.',
      skill: 'occultism',
      dc: 16,
      setFlagOnSuccess: 'ashes_s2_hourglass_clue_2',
      outcomes: {
        criticalSuccess:
          'Corvus’s hasty sketch confirms the third seal must face the Ash Spiral—never the Bone Crown he tried to force.',
        success: 'The cultist’s scratched note rules out the Bone Crown and points toward the Ash Spiral.',
        failure: 'Only smudges of white chalk and wax remain on the flagstone.',
        criticalFailure: 'Smearing the chalk obscures the last glyph.',
      },
    },
    {
      id: 'hs-s2-triage-shrine',
      label: 'Gather consecrated oil from the chapel wall-sconce',
      description: 'Salvage an untouched vial of Pharasmin anointing oil and silver coins left as burial offerings.',
      skill: 'medicine',
      dc: 15,
      setFlagOnSuccess: 'ashes_s2_oil_salvaged',
      goldFoundGp: 12,
      outcomes: {
        criticalSuccess:
          'You recover 12 gp in clean silver funeral offerings and steady your squad’s nerves with aromatic myrrh-oil.',
        success: 'You gather 12 gp in parish coin offerings left safely untouched in the wall-niche.',
        failure: 'The oil flask has cracked dry, leaving only cold wax.',
        criticalFailure: 'Glass shards rattle softly down the stairs toward the ossuary.',
      },
    },
  ],
  optionalPuzzle: {
    id: 'puz-s2-hourglass-seals',
    title: 'The Three Pharasmin Hourglass Seals',
    subtitle: 'Consecrated Parish Reliquary Dial Lock',
    prompt:
      'Three rotating limestone medallions seal Sallowfield’s emergency consecrated reliquary box. Turn each medallion to reflect Pharasma’s true threefold passage of a mortal soul—from beginning, through judgment, to final rest.',
    clueFlags: [
      {
        flag: 'ashes_s2_hourglass_clue_1',
        hint: 'Funeral Ledger: Seal I is White Sand (Birth), and Seal II is Silver Scale (Reckoning).',
      },
      {
        flag: 'ashes_s2_hourglass_clue_2',
        hint: 'Chalk Note: Seal III honors Final Rest with the Ash Spiral (not the Bone Crown).',
      },
    ],
    dials: [
      {
        id: 'dial-s2-first',
        label: 'First Seal · Beginning',
        options: ['White Sand', 'Crimson Wax', 'Iron Chain'],
        correctOption: 'White Sand',
      },
      {
        id: 'dial-s2-second',
        label: 'Second Seal · Judgment',
        options: ['Gilded Crown', 'Silver Scale', 'Broken Bell'],
        correctOption: 'Silver Scale',
      },
      {
        id: 'dial-s2-third',
        label: 'Third Seal · Final Rest',
        options: ['Bone Crown', 'Green Flame', 'Ash Spiral'],
        correctOption: 'Ash Spiral',
      },
    ],
    bypassSkill: 'religion',
    bypassDc: 17,
    failureHint: 'Think of Pharasma’s cycle: clean White Sand for life’s start, Silver Scale for judgment, and Ash Spiral for peaceful rest.',
    setsFlagOnSolve: 'ashes_s2_reliquary_unlocked',
    lootReward: {
      name: 'Holy Water & Parish Silver Tithe (24 gp)',
      gpValue: 24,
      description: 'Two stoppered flasks of Pharasmin holy water and a velvet purse of silver tithe coins tucked behind the sealed hourglass panel.',
    },
    solveNarration:
      'All three limestone medallions click home with a soft chime, sliding open the concealed reliquary niche to reveal Pharasmin holy water, 24 gp in silver offerings, and an ancient Shining Crusade harmonic engraving on the inner lid: **"First Tone of the Fivefold Seal-Chord: SILVER — the Hourglass of Rest."**',
    failNarration:
      'The stone latch remains sealed against tampering. The main stair into the ossuary gallery still lies open ahead.',
  },
  nextLabel: 'Descend Into the Ossuary Gallery',
  nextNodeId: 'ashes-s2-ossuary-combat',
};

export const S3_SILVER_BRIEFING: ConversationScene = {
  id: 'ashes-s3-silver-briefing',
  type: 'conversation',
  title: 'Silver Edges & Wolf-Tracks',
  location: 'Lantern Watch · Smithy & Reliquary Porch',
  backdropUrl: ASHES_BACKDROP_URIS.lanternWatch,
  npcId: 'ashes-npc-tomas-graves',
  restAvailability: 'full',
  introNarration:
    'Before you ride toward Shudderwood’s misty timberline, Tomas "Cinder" Vane wraps fresh silver wire around a quiver of bolts while Warden-Confessor Mirela spreads a charcoal map of stolen Lastwall banner convoys.',
  startTurnId: 'turn-s3-prep',
  returnNodeId: 'ashes-s3-forest-track',
  nextNodeId: 'ashes-s3-forest-track',
  turns: {
    'turn-s3-prep': {
      id: 'turn-s3-prep',
      speakerName: 'Warden-Confessor Mirela Vance',
      speakerRole: 'Pharasmin Reliquary Archivist',
      text: '"Our scouts spotted huge lupine prints around the overturned Lastwall banner-wagon—silver-scarred pelts, meaning a Shudderwood werewolf pack. Tomas thinks we should go in heavy with silver and cold iron, yet the pack never raided our farms before the Whispering Way started planting bone-totems in their woods. How do you mean to approach them?"',
      options: [
        {
          id: 'opt-s3-ask-tomas',
          label: '"Tomas, what did the refugees actually see in the trees?"',
          stayOnTurn: true,
          outcomes: {
            success:
              'Tomas grunts, tapping a silvered dagger: "A massive grey alpha driving black-robed trappers away from the brook—until the trappers dragged our banner chest into his glade. Watch your flanks either way."',
          },
        },
        {
          id: 'opt-s3-approach-truce',
          label: '"If the Whispering Way is poaching their woods too, we will offer the alpha a truce first."',
          tone: 'Diplomatic',
          setsFlag: 'ashes_s3_planned_truce',
          concludesConversation: true,
          choice: {
            id: 'ashes_s3_pack_stance',
            value: 'truce_first',
            scope: 'party',
            summary: 'The squad resolved to seek a truce with Shudderwood’s werewolf pack against the Whispering Way.',
            traits: ['diplomatic', 'pragmatic'],
            dmHook: 'Mirela commends the party’s restraint; Alpha Varek opens parley less hostile.',
          },
          outcomes: {
            success:
              'Mirela nods approvingly: "A shared enemy makes a strong border ward. Keep your silver sheathed until you read the alpha’s eyes."',
          },
        },
        {
          id: 'opt-s3-approach-cautious',
          label: '"Keep the silver handy—we recover the banner-case first and judge the pack on the trail."',
          tone: 'Guarded',
          setsFlag: 'ashes_s3_planned_cautious',
          concludesConversation: true,
          choice: {
            id: 'ashes_s3_pack_stance',
            value: 'steel_ready',
            scope: 'party',
            summary: 'The squad rode into Shudderwood with silver ready, prioritizing the stolen Lastwall banner-case.',
            traits: ['cautious', 'disciplined'],
          },
          outcomes: {
            success:
              'Tomas tosses you two packets of fresh silver-dust polishing cloths: "Smart. Trust steel until a wolf proves it can talk sense."',
          },
        },
      ],
    },
  },
};

export const S4_CORVUS_CIPHER_PUZZLE: OptionalPuzzle = {
  id: 'puz-s4-corvus-cipher',
  title: 'Brother Corvus’s Wax-Notch Cipher',
  subtitle: 'Caesar-Shifted Cabal Relay Password',
  prompt:
    'A lead-lined reliquary satchel tucked behind the abbey vestibule lectern carries a four-letter Whispering Way seal word: TCVI. Corvus’s scratched margin tally shows four notches—every plaintext letter was shifted forward by 4 positions in the alphabet (wrapping Z to A). Shift each ciphertext letter backward by 4 to decode the password.',
  mechanic: {
    kind: 'cipher',
    ciphertext: 'TCVI',
    shift: 4,
  },
  clueFlags: [
    {
      flag: 'ashes_s4_nave_ward_disabled',
      hint: 'Four wax-stylus notches line the ward-bar: T(-4)=P, C(-4)=Y, V(-4)=R, I(-4)=E.',
    },
    {
      flag: 'ashes_s4_sacristy_opened',
      hint: 'The sacristy inventory refers to Corvus’s "Second Fire" kindle-word—a four-letter word for a funeral flame.',
    },
  ],
  dials: [],
  bypassSkill: 'society',
  bypassDc: 19,
  failureHint: 'Move each letter in TCVI backward four steps through the alphabet (for C, wrap backward past A to Z, then Y).',
  setsFlagOnSolve: 'ashes_s4_cipher_decoded',
  lootReward: {
    name: 'Corvus’s Silver-Inlaid Dispatch Purse (40 gp)',
    gpValue: 40,
    description: 'Emergency Whispering Way travel coin and annotated chancel ward-notes revealing the Shadow lurking behind the pillars.',
  },
  solveNarration:
    'The brass letter-tumblers align on P-Y-R-E with a soft click! Inside lie 40 gp in Ustalavic silver crowns, Corvus’s sketch of the chancel conduit, and a startling margin dispatch addressed to **"Lantern Seven — Lepidstadt Palatine Dispatch Desk, Seal #19."**',
  failNarration:
    'The wax-locked brass cylinder stays shut, though the cloister archway ahead remains open.',
};

export const S4_ACT1_DOWNTIME: DowntimeScene = {
  id: 'ashes-s4-act1-downtime',
  type: 'downtime',
  title: 'Dawn Over the Ridge · Act I Complete',
  location: 'Lantern Watch Chapel-Keep · Courtyard & Chapel',
  backdropUrl: ASHES_BACKDROP_URIS.lanternWatch,
  narration:
    'Rain clears into pale gold dawn as your squad rides back through Lantern Watch’s open portcullis carrying Sallowfield Abbey’s reclaimed reliquary sparks and Brother Corvus’s Lepidstadt ledger. A full week of refitting and consecration awaits before riding north into Ustalav’s counties. Spend a quiet evening with one of Lantern Watch’s pillars.',
  nextNodeId: 'ashes-s4-debrief',
  nextLabel: 'Close Act I & Advance to Level 5',
  vignettes: [
    {
      id: 'vig-s4-mirela',
      title: 'Reforging the Second Spark',
      npcId: 'ashes-npc-warden-mirela',
      npcName: 'Warden-Confessor Mirela Vance',
      npcRole: 'Pharasmin Reliquary Archivist',
      location: 'Lantern Watch Chapel Reliquary',
      setup:
        'Mirela carefully lowers Sallowfield’s reclaimed soul-lanterns beside your awakened Crusader Relics, soft white-gold light trembling across her duskwalker palms.',
      prompt:
        '"Corvus wore Pharasma’s spiral like a costume while harvesting the dead to light a second Radiant Fire. It shakes my faith in mortal courts—yet seeing your relics answer cleanly steadies me. When we march into Lepidstadt, do we hunt their secret buyers in the dark, or drag their names straight into the Palatine daylight?"',
      responses: [
        {
          id: 'dt-s4-mirela-daylight',
          label: '"Drag them into daylight. Lady Dracov and Ustalav’s courts must see the truth."',
          tone: 'Principled',
          reply:
            'Mirela folds Corvus’s ledger neatly in blue ribbon. "Then carry this evidence with steady hands. Light is harder to bury once magistrates sign their names beneath it."',
          choice: {
            id: 'ashes_s4_ustalav_doctrine',
            value: 'daylight_justice',
            scope: 'character',
            summary: '{pc} urged bringing the Whispering Way’s Ustalavic patrons into Palatine daylight.',
            traits: ['principled', 'honest'],
            note: '{pc} favors open justice and rallying Ustalav’s courts.',
          },
        },
        {
          id: 'dt-s4-mirela-shadow',
          label: '"Quiet blades first—nobles hide evidence the moment they hear a sermon coming."',
          tone: 'Pragmatic',
          reply:
            'Mirela offers a faint, wry smile. "Practical as ever. Just leave enough proof intact that Lady Dracov cannot call it a tavern rumor."',
          choice: {
            id: 'ashes_s4_ustalav_doctrine',
            value: 'quiet_strike',
            scope: 'character',
            summary: '{pc} favored striking the cabal’s Ustalavic buyers swiftly before they can burn their ledgers.',
            traits: ['pragmatic', 'sharp'],
            note: '{pc} prefers swift covert action against noble conspirators.',
          },
        },
      ],
    },
    {
      id: 'vig-s4-halden',
      title: 'Salute Beneath the New Salt-Line',
      npcId: 'ashes-npc-ser-halden-kerr',
      npcName: 'Ser Halden Kerr',
      npcRole: 'Watch-Commander of Lantern Watch',
      location: 'Lantern Watch Gatehouse',
      setup:
        'Fresh consecrated salt lines the courtyard gate three inches deep while Sallowfield’s militia carts unload cider and dry timber.',
      prompt:
        '"A month ago I wondered if this keep would still stand by frost. Now Sallowfield’s bells are ringing and Lady Dracov has summoned you to Lepidstadt. One soldier to another—how are you holding up after that abbey night?"',
      responses: [
        {
          id: 'dt-s4-halden-ready',
          label: '"Tired, bruised, and ready to take the fight north before Sir Malrik moves again."',
          tone: 'Driven',
          reply:
            'Halden claps a heavy gauntleted hand on your shoulder. "Good. Leave the border wall to me—go tear the roots out of their network in Lepidstadt."',
          choice: {
            id: 'ashes_s4_halden_morale',
            value: 'driven',
            scope: 'character',
            summary: '{pc} told Ser Halden they are ready to hunt Sir Malrik’s network north into Ustalav.',
            traits: ['driven'],
            note: '{pc} carries fierce momentum heading into Act II.',
          },
        },
        {
          id: 'dt-s4-halden-burden',
          label: '"It is heavier than I expected—seeing how easily good parishes nearly broke."',
          tone: 'Reflective',
          reply:
            'Halden nods slowly, looking out over the quiet farms. "Let that weight stay honest. It keeps you from turning into whatever Sir Malrik became."',
          choice: {
            id: 'ashes_s4_halden_morale',
            value: 'grounded',
            scope: 'character',
            summary: '{pc} spoke honestly with Halden about the human weight of holding the border.',
            traits: ['empathetic'],
            note: '{pc} remembers the human cost behind every victory.',
          },
        },
      ],
    },
    {
      id: 'vig-s4-tomas',
      title: 'Refitting the Squad’s Kits',
      npcId: 'ashes-npc-tomas-graves',
      npcName: 'Tomas "Cinder" Vane',
      npcRole: 'Lantern Watch Quartermaster & Smith',
      location: 'Lantern Watch Forge',
      setup:
        'Tomas lays out gleaming ghost-oil flasks and fresh whetstones along his anvil, squinting at a sketch of Caliphas’s old silver-glass foundry.',
      prompt:
        '"Lepidstadt nobles love fancy steel, but out here it’s good glass and sharp silver that keep you alive. When you finish with Lady Dracov’s auction, think you can spare a night to help an old smith settle a debt at Master Brek’s foundry?"',
      responses: [
        {
          id: 'dt-s4-tomas-promise',
          label: '"Count on it, Tomas. Lantern Watch deserves lenses that cut straight through the fog."',
          tone: 'Loyal',
          reply:
            'Tomas beams and slides an extra silvered oil-rag across the anvil. "Now that’s what I like to hear! First round of dwarven stout is on me when we mount them."',
          setsFlag: 'ashes_s4_promised_tomas_foundry',
          choice: {
            id: 'ashes_s4_tomas_promise',
            value: 'promised',
            scope: 'character',
            summary: '{pc} promised Tomas Vane to help recover Master Brek’s silvered lenses for Lantern Watch.',
            traits: ['loyal'],
            note: '{pc} pledged to upgrade Lantern Watch’s rampart lanterns with Tomas.',
          },
        },
      ],
    },
  ],
};

export const ASHES_ACT1_NONCOMBAT_NODES: Record<string, SessionNode> = {
  [S0_EVENING_WATCH_DOWNTIME.id]: S0_EVENING_WATCH_DOWNTIME,
  [S1_BONE_COURIER_CHASE.id]: S1_BONE_COURIER_CHASE,
  [S2_OSSUARY_PUZZLE_EXPLORATION.id]: S2_OSSUARY_PUZZLE_EXPLORATION,
  [S3_SILVER_BRIEFING.id]: S3_SILVER_BRIEFING,
  [S4_ACT1_DOWNTIME.id]: S4_ACT1_DOWNTIME,
};
