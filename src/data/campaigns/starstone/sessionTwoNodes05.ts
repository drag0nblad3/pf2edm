import type { SessionNode } from '../../../types/pf2e';
import teahouseArt from '../../../assets/images/teahouse_diplomacy_1796053625909.webp';

export const nodes: Record<string, SessionNode> = {
    'node-s2-venn-counting-house': {
      id: 'node-s2-venn-counting-house',
      type: 'exploration',
      title: 'Secret Lead: Oszkar Venn’s Puddles Counting-House',
      location: 'The Puddles · Shuttered Pawnshop & Ledger Room',
      backdropUrl: teahouseArt,
      narration:
        'Down a rain-slick alley where canal water laps at mossy stone thresholds stands a narrow counting-house stamped with three tarnished bronze rings. Through the grimy transom you see a sharp-eyed young woman—Dalen Korr’s sister **Lira**—sorting Aspis transfer bills under a flickering oil lamp while bronze-ringed broker **Oszkar Venn** counts Alkenstar silver in the alcove beside her. Venn sold her signed bond on overnight to a clerk with a half-moon lantern stamp, but he still holds her to work off the interest. Work quietly to void that claim and take his signet as proof before returning to the Precipice hub.',
      allowExplorationActivityPick: true,
      restAvailability: 'none',
      minHotspotsRequired: 1,
      minHotspotsHint: 'Inspect at least 1 target inside Oszkar Venn’s counting-house before slipping back into the Precipice Quarter.',
      hotspots: [
        {
          id: 'hs-s2-venn-void-bond',
          label: 'Void Venn’s Interest Claim on Lira Korr & Slip Her Out',
          description:
            'Expose the forged interest tallies in Oszkar Venn’s notarized claim book—or pick the iron lockbox while Lira distracts the guard at the door.',
          skill: 'society',
          dc: 16,
          alternateLore: { names: ['Legal', 'Mercantile', 'Underworld'], dc: 14 },
          setFlagOnSuccess: 's2_lira_bond_voided',
          outcomes: {
            criticalSuccess:
              'You prove Venn altered the healer’s principal by triple-inking the margins and tear his claim clean out of the book! Lira Korr slips out into the rain, grinning: “He sold my signed bond to that half-moon buyer, so I’m not clear until you find it. Tell Dalen I owe you one—and when you raid Transfer House Four, meet me by the midnight canal sluice!”',
            success:
              'You strike Venn’s claim from the book and usher Lira Korr out the rear alley door. “My signed bond went to the half-moon buyer,” she warns. She presses a chalk canal-sluice timetable into your palm before vanishing into the mist.',
            failure:
              'Venn’s shutter slams shut before you can reach the claim book, and he hustles Lira into the back room. You will have to find her signed bond to help her now.',
          },
        },
        {
          id: 'hs-s2-venn-bronze-ring',
          label: 'Lift Oszkar Venn’s Spare Bronze Signet & Skyreach Receipt',
          description:
            'Pilfer the counterfeit bronze signet stamp Venn uses to clear Split-Astrolabe shipments through Puddles customs.',
          skill: 'thievery',
          dc: 16,
          isSecret: true,
          setFlagOnSuccess: 's2_venn_ring_seized',
          noticesSeedId: 'seed-s2-second-ink-mole',
          outcomes: {
            criticalSuccess:
              'Wrapped in velvet beside Venn’s spare bronze signet sits a Skyreach courier slip initialed in blue-iron ink: “V.M.”—proving Venn pays a Lodge clerk directly and brokers antiquities for a Nexian envoy in Alkenstar!',
            success:
              'You pocket Oszkar Venn’s spare bronze signet ring and a blue-iron initialed dispatch stub signed “V.M.”—leverage that will sting Venn badly if you ever cross paths again.',
            failure:
              'The brass drawer clicks loudly against its catch, forcing you to retreat empty-handed before Venn calls his bruisers.',
          },
        },
      ],
      returnNodeId: 'node-s2-prec-hub',
      nextNodeId: 'node-s2-prec-hub',
      nextLabel: 'Slip Back Into the Precipice Quarter Hub',
    },

    'node-s2-downtime': {
      id: 'node-s2-downtime',
      type: 'downtime',
      title: 'Dawn Breaking Over the Foreign Quarter',
      location: 'Grand Lodge & The Sunken Lantern Porch',
      backdropUrl: teahouseArt,
      narration:
        'By the time you walk back across the Foreign Quarter border, the storm has broken into cool golden dawn. Warm lamplight spills from the Grand Archive windows and the hearth of The Sunken Lantern. A week of leave follows this commission. Each Pathfinder has time for one quiet conversation before Archivist Tessa Vane closes the commission.',
      nextNodeId: 'node-s2-debrief',
      nextLabel: 'Close the Commission & Collect Rewards',
      vignettes: [
        {
          id: 'vig-s2-tessa',
          title: 'Warm Tea in the Archive Study',
          npcId: 'npc-tessa-vane',
          npcName: 'Archivist Tessa Vane',
          npcRole: 'Grand Archive Specialist',
          location: 'Grand Archive Reading Alcove',
          setup:
            'Tessa spreads the recovered First Age astrolabe rubbings under brass paperweights, steam rising from two chipped porcelain mugs.',
          prompt:
            '“You brought back the rubbings, saved a foolish nineteen-year-old courier, and handed us the address of an Aspis transfer house in the Puddles. Tell me honestly—does work like tonight make you proud to wear that Wayfinder, or uneasy about how deep this goes?”',
          responses: [
            {
              id: 'dt-s2-tessa-proud',
              label: '“Proud. Ordinary people needed help before the scholars got their scrolls.”',
              tone: 'Earnest',
              reply:
                'Tessa’s stern expression softens into a rare, genuine smile. “Good. Never let the Grand Archive forget that history is made of living people first.”',
              choice: {
                id: 's2_dt_tessa',
                value: 'people_first',
                scope: 'character',
                summary: '{pc} told Tessa that helping living Absalom folk mattered even more than the scrolls.',
                traits: ['compassionate'],
                note: '{pc} reminded Tessa Vane that people come before dusty scrolls.',
                dmHook: 'Tessa leans on {pc} whenever a future mission balances scholarly preservation against human lives.',
              },
            },
            {
              id: 'dt-s2-tessa-uneasy',
              label: '“Uneasy. Someone bought our courier’s route—this isn’t random anymore.”',
              tone: 'Vigilant',
              reply:
                'Tessa lowers her mug quietly. “Agreed. Keep your eyes open in the Puddles—the split-astrolabe buyer knows Absalom better than they should.”',
              choice: {
                id: 's2_dt_tessa',
                value: 'vigilant',
                scope: 'character',
                summary: '{pc} warned Tessa that the split-astrolabe buyer is deliberately targeting Lodge couriers.',
                traits: ['vigilant'],
                note: '{pc} stays alert for leaks inside the Grand Lodge.',
                dmHook: 'Tessa shares suspicious Lodge correspondence with {pc} first in Session 3.',
              },
            },
            {
              id: 'dt-s2-tessa-scholar',
              label: '“Fascinated. Those red-chalk rings around Diobel and Aroden’s Arch mean we’re just getting started.”',
              tone: 'Curious',
              reply:
                'Tessa laughs softly and taps the charcoal sheet. “Spoken like a true Pathfinder. Get some sleep—you’ll want sharp eyes when we open the Alkenstar ledger.”',
              choice: {
                id: 's2_dt_tessa',
                value: 'curious',
                scope: 'character',
                summary: '{pc} was eager to follow the triangulated Kortos astrolabe trail toward Diobel and beyond.',
                traits: ['curious'],
                note: '{pc} is eager to chase the First Age astrolabe trail across the Isle of Kortos.',
              },
            },
          ],
        },
        {
          id: 'vig-s2-dalen',
          title: 'Quiet Words on the Lantern Porch',
          npcId: 'npc-dalen',
          npcName: 'Scout Dalen Korr',
          npcRole: 'Cairnlands Quartermaster',
          location: 'The Sunken Lantern Steps',
          setup:
            'Dalen leans against the damp porch rail watching the morning fog lift off the Precipice rooftops, turning an unlit pipe between his palms.',
          prompt:
            '“Word travels fast when a Puddles debt-broker loses their strongbox. Whatever you did with Lira’s bond down in that cellar—I won’t forget you walked into a haunted basement for folk who aren’t even Venture-Captains. Why stick your neck out for strangers?”',
          responses: [
            {
              id: 'dt-s2-dalen-kin',
              label: '“Because nobody gets out of the mud alone. Tell Lira she can breathe easy.”',
              tone: 'Warm',
              reply:
                'Dalen exhales a long breath he seems to have been holding for weeks. “I will. And when you head north into the Cairnlands again, you’ve got the best scout in Absalom watching your flank.”',
              choice: {
                id: 's2_dt_dalen',
                value: 'solidarity',
                scope: 'character',
                summary: '{pc} assured Dalen Korr that nobody climbs out of the mud alone.',
                traits: ['loyal', 'warm'],
                note: '{pc} earned Dalen Korr’s fierce personal loyalty.',
                dmHook: 'Dalen specifically asks for {pc} when launching Session 4 (Wolves of the Cairnlands).',
              },
            },
            {
              id: 'dt-s2-dalen-debt',
              label: '“Don’t thank me yet—we still have to shut down that Puddles transfer house.”',
              tone: 'Driven',
              reply:
                'Dalen gives a grim, approving nod. “Fair point. Give me twenty minutes to sketch their alley watch-shifts before you kick in their door.”',
              choice: {
                id: 's2_dt_dalen',
                value: 'unfinished_business',
                scope: 'character',
                summary: '{pc} told Dalen the job isn’t done until the Puddles transfer house is shut down.',
                traits: ['driven'],
                note: '{pc} is determined to dismantle the Puddles transfer house in Session 3.',
              },
            },
            {
              id: 'dt-s2-dalen-caution',
              label: '“Just promise me you’re done making desperate deals with strangers, Dalen.”',
              tone: 'Blunt',
              reply:
                'Dalen meets your gaze without flinching. “Done. On my sister’s name—never again.”',
              choice: {
                id: 's2_dt_dalen',
                value: 'held_to_account',
                scope: 'character',
                summary: '{pc} made Dalen Korr swear off desperate side-deals for good.',
                traits: ['blunt', 'principled'],
                note: '{pc} held Dalen Korr strictly to his word.',
              },
            },
          ],
        },
        {
          id: 'vig-s2-kreighton',
          title: 'Red Chalk on the Scrolls Table',
          npcId: 'npc-kreighton',
          npcName: 'Master Kreighton Shaine',
          npcRole: 'Master of Scrolls',
          location: 'Scrolls Wing Drafting Table',
          setup:
            'Kreighton Shaine has pinned Vaelen’s astrolabe rubbings beside an enormous brass-weighted map of the Isle of Kortos, muttering happily to himself.',
          prompt:
            '“Splendid field craft! Look here—Siege Tower Seven, House Vaelen’s cellar, a transfer dock in the Puddles, and out west on the coast, Diobel! Tell me, young Pathfinder: when you stare at a puzzle this old, what question burns brightest in your mind?”',
          responses: [
            {
              id: 'dt-s2-kreighton-who',
              label: '“Who built the network—and why wake it up now, ten thousand years after Earthfall?”',
              tone: 'Analytical',
              reply:
                'Kreighton’s eyes gleam behind his spectacles. “Precisely the right question! Azlanti relays don’t wake themselves—someone is tuning them like strings on a harp.”',
              choice: {
                id: 's2_dt_kreighton',
                value: 'asked_why_now',
                scope: 'character',
                summary: '{pc} focused on who is deliberately waking a ten-thousand-year-old Azlanti relay network.',
                traits: ['analytical'],
                note: '{pc} suspects someone is intentionally tuning the First Age relays.',
              },
            },
            {
              id: 'dt-s2-kreighton-money',
              label: '“Follow the pyrite wax. Whoever pays for lenses and debt-bonds leaves a coin trail.”',
              tone: 'Practical',
              reply:
                'Kreighton chuckles. “Ha! Ambrus Valsin would hug you for saying that—scholars chase stars, smart agents chase ledgers!”',
              choice: {
                id: 's2_dt_kreighton',
                value: 'follow_the_coin',
                scope: 'character',
                summary: '{pc} told Kreighton Shaine to follow the Alkenstar pyrite coin trail first.',
                traits: ['pragmatic'],
                note: '{pc} prioritizes tracing the Alkenstar pyrite coin trail.',
              },
            },
            {
              id: 'dt-s2-kreighton-ghosts',
              label: '“How many other forgotten scholars are still trapped in the ruins along those lines?”',
              tone: 'Reflective',
              reply:
                'Kreighton falls unusually quiet for a moment. “More than our Chronicles care to count. Keep your gentle heart sharp—you’ll need it before this arc ends.”',
              choice: {
                id: 's2_dt_kreighton',
                value: 'remember_the_lost',
                scope: 'character',
                summary: '{pc} wondered how many forgotten souls still linger along the ancient harmonic lines.',
                traits: ['reflective'],
                note: '{pc} carries empathy for those left behind in ancient ruins.',
              },
            },
          ],
        },
        {
          id: 'vig-s2-calisro',
          title: 'Salt Air & Rumors at the Gate',
          npcId: 'npc-calisro',
          npcName: 'Venture-Captain Calisro Benarry',
          npcRole: 'Horizon Hunters Faction Leader',
          location: 'Grand Lodge Harbor Gate',
          setup:
            'Calisro Benarry shoulders her sea-chest by the courtyard archway, ready to return to her harbor sloop before noon tide.',
          prompt:
            '“Heard you pulled a courier and a bundle of First Age charts out of a flooded Chelish basement before breakfast. Not bad for agents who just got their Wayfinders! When Absalom gets too small for this chase, are you ready to get sea-spray on your boots?”',
          responses: [
            {
              id: 'dt-s2-calisro-eager',
              label: '“Say the word, Captain—save us four berths whenever the trail hits the coast.”',
              tone: 'Bold',
              reply:
                'Calisro barks a warm laugh and claps your shoulder hard enough to rattle armor. “Now THAT is Horizon Hunters spirit! Finish your Puddles business, then look for my flag in Diobel!”',
              choice: {
                id: 's2_dt_calisro',
                value: 'sea_ready',
                scope: 'character',
                summary: '{pc} eagerly asked Calisro Benarry to hold berths for the squad once the trail leaves Absalom.',
                traits: ['bold', 'adventurous'],
                note: '{pc} is eager to sail with Venture-Captain Calisro Benarry in Act II.',
              },
            },
            {
              id: 'dt-s2-calisro-city',
              label: '“One city block at a time—we’re settling Absalom’s Puddles ledger before we board any ship.”',
              tone: 'Grounded',
              reply:
                'Calisro grins approvingly. “Smart head on your shoulders. Never leave a tangled anchor behind you before setting sail.”',
              choice: {
                id: 's2_dt_calisro',
                value: 'steady_pace',
                scope: 'character',
                summary: '{pc} told Calisro they intend to clean up Absalom’s Puddles trail thoroughly before sailing west.',
                traits: ['grounded'],
                note: '{pc} believes in finishing local threads cleanly before moving on.',
              },
            },
            {
              id: 'dt-s2-calisro-intel',
              label: '“Tell us everything you saw near the Arch of Aroden first.”',
              tone: 'Inquisitive',
              reply:
                'Calisro lowers her voice. “Green-blue light pulsing beneath the waves at low tide—just like that cellar lantern you described. Keep your Wayfinders tuned, friend.”',
              choice: {
                id: 's2_dt_calisro',
                value: 'asked_arch_aroden',
                scope: 'character',
                summary: '{pc} pressed Calisro Benarry for early details on strange lights beneath the Arch of Aroden.',
                traits: ['inquisitive'],
                note: '{pc} learned of underwater harmonic lights pulsing beneath the Arch of Aroden.',
                dmHook: 'Directly foreshadows Session 7 (The Sunken Beacon of Aroden’s Arch).',
              },
            },
          ],
        },
      ],
    },

    'node-s2-debrief': {
      id: 'node-s2-debrief',
      type: 'debrief',
      title: 'Commission Closed: The Astrolabe Rubbings',
      location: 'Grand Archive · Grand Lodge of Absalom',
      baseSummary:
        'With dawn clearing the mist over Absalom’s Precipice Quarter, Archivist Tessa Vane closes your first post-Confirmation Lodge Commission. Courier Milo Fenwick is safe, House Vaelen’s flooded cellar is quiet, and Vaelen’s First Age astrolabe rubbings rest securely on the Archive drafting tables—pointing straight toward a covert Aspis transfer house in the Puddles and a wider harmonic ring circling the Isle of Kortos!',
      xpAward: 500,
      goldAwardPerPc: 12,
      reputationAward: 4,
      factionAffected: 'Grand Archive',
      nextArcTeaser:
        'With 1,000 total XP earned, your squad is ready to Level Up to Level 3—and follow the pyrite-wax debt ledger into the Puddles and Clockwork Quarter in Session 3: The Alkenstar Ledger!',
    },
};
