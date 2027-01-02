import type { SessionNode } from '../../../types/pf2e';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.webp';

export const nodes: Record<string, SessionNode> = {
    'node-confirmation-eve': {
      id: 'node-confirmation-eve',
      type: 'downtime',
      title: 'The Eve of Confirmation',
      location: 'Grand Lodge of Absalom, After Dark',
      backdropUrl: grandLodgeHero,
      narration:
        'It is near midnight by the time you limp back through the Grand Lodge gates. The toast in Skyreach is not until the bells ring, and for one quiet hour nobody needs anything from you; four free days follow tomorrow’s Confirmation. Lamps burn in the Archive windows, someone is still in the sparring yard, and Bramble is packing up his cart. Each of you drifts somewhere, and someone is waiting there with a question.',
      nextNodeId: 'node-debrief',
      nextLabel: 'Ring the Bells for the Confirmation Toast',
      vignettes: [
        {
          id: 'dt-valsin-balcony',
          title: 'The Balcony Above Skyreach',
          npcId: 'npc-ambrus-valsin',
          npcName: 'Venture-Captain Ambrus Valsin',
          npcRole: 'Chamberlain of the Grand Lodge',
          location: 'Skyreach Balcony',
          setup:
            'Valsin leans on the stone rail with his collar open, watching the Starstone Cathedral glow over the harbor. He does not turn around when you step out.',
          prompt:
            '“Every initiate gives me the recruiting-hall answer when I ask why they joined. You’re a Field Agent in an hour, so give me the true one. Why are you here?”',
          responses: [
            {
              id: 'dt-valsin-someone-lost',
              label: '“To find someone the Society lost.”',
              tone: 'Devoted',
              reply:
                'Valsin is quiet for a moment. “Give me a name some evening, and I’ll pull the expedition logs myself. No promises about what’s in them.”',
              choice: {
                id: 's1_dt_why_joined',
                value: 'someone_lost',
                scope: 'character',
                summary: '{pc} told Valsin they joined to find someone the Society lost.',
                traits: ['devoted'],
                note: '{pc} joined the Pathfinders to find someone the Society lost.',
                dmHook: 'Ask the player who. Valsin’s offer to pull the expedition logs is a ready-made personal side story.',
              },
            },
            {
              id: 'dt-valsin-bigger-world',
              label: '“Because the world is bigger than where I started.”',
              tone: 'Curious',
              reply:
                'He smiles at the harbor. “It is. Much bigger, and most of it is trying to kill you. Enjoy it anyway. I did.”',
              choice: {
                id: 's1_dt_why_joined',
                value: 'bigger_world',
                scope: 'character',
                summary: '{pc} told Valsin they joined because the world is bigger than where they started.',
                traits: ['curious'],
                note: '{pc} joined the Pathfinders to see a bigger world than the one they grew up in.',
                dmHook: 'Give {pc} the first look at somewhere new in a later chapter.',
              },
            },
            {
              id: 'dt-valsin-debt',
              label: '“I owe a debt. This is how I pay it.”',
              tone: 'Haunted',
              reply:
                '“Then pay it carefully,” Valsin says, finally turning to look at you. “Debts have a way of growing when you’re not watching. If it ever comes due here, come to me first.”',
              choice: {
                id: 's1_dt_why_joined',
                value: 'debt',
                scope: 'character',
                summary: '{pc} told Valsin they joined the Society to pay off a debt.',
                traits: ['dutiful'],
                note: '{pc} joined the Pathfinders to pay off a debt.',
                dmHook: 'Ask the player what the debt is and to whom. Let it come due in Act I or II.',
              },
            },
            {
              id: 'dt-valsin-turn-it-around',
              requiresFlag: 'valsin_worry_spotted',
              label: '“You were worried this morning, about that dispatch. Why?”',
              tone: 'Perceptive',
              reply:
                'Valsin’s jaw works. “Because the Aspis knew which tower to dig under before my own scouts did. Someone inside these walls is selling us. Keep that to yourself.”',
              setsFlag: 'starstone_lodge_mole_suspected',
              choice: {
                id: 's1_dt_why_joined',
                value: 'pressed_valsin',
                scope: 'character',
                summary: '{pc} turned Valsin’s question around and learned he suspects a traitor inside the Lodge.',
                traits: ['perceptive'],
                note: '{pc} learned from Valsin that he suspects someone inside the Grand Lodge is selling secrets to the Aspis.',
                dmHook: 'Valsin now treats {pc} as a confidant on the mole hunt.',
              },
            },
          ],
        },
        {
          id: 'dt-dalen-stables',
          title: 'Mending Tack in the Stable Yard',
          npcId: 'npc-dalen',
          npcName: 'Dalen Korr',
          npcRole: 'Cairnlands Quartermaster',
          location: 'Grand Lodge Stable Yard',
          setup:
            'Dalen sits on an upturned bucket under a lantern, stitching a torn harness strap with more force than it needs. He came to deliver his wagon report and has not gone home.',
          prompt: '“Couldn’t sleep either? Hold this end. Talk if you want, or don’t.”',
          responses: [
            {
              id: 'dt-dalen-kept',
              requiresFlag: 'choice:s1_dalen_secret:kept',
              label: '“Your secret’s still safe with us.”',
              tone: 'Loyal',
              reply:
                'Dalen’s needle stops. “I know. That’s what keeps me up.” He pulls the stitch tight. “When Lira’s free, I’ll tell Tessa myself. I owe you that much honesty, at least.”',
              choice: {
                id: 's1_dt_dalen',
                value: 'reassured',
                scope: 'character',
                summary: '{pc} reassured Dalen that his secret was safe.',
                traits: ['loyal'],
                note: '{pc} reassured Dalen in the stable yard that his secret was safe with them.',
                dmHook: 'Dalen plans to confess once his sister Lira is free. Helping free her pays off two threads.',
              },
            },
            {
              id: 'dt-dalen-told',
              requiresFlag: 'choice:s1_dalen_secret:told_tessa',
              label: '“I’d tell Tessa again, Dalen. But I’m sorry it cost you.”',
              tone: 'Principled',
              reply:
                'He doesn’t look up. “Archive suspended my license an hour ago. Lira’s still bonded.” A long pause. “You did what Pathfinders do. Doesn’t mean I have to like you for it.”',
              choice: {
                id: 's1_dt_dalen',
                value: 'stood_by_it',
                scope: 'character',
                summary: '{pc} stood by telling Tessa, and apologized to Dalen for the cost.',
                traits: ['principled'],
                note: '{pc} apologized to Dalen without taking back what they told Tessa.',
                dmHook: 'Dalen’s license is suspended. He is bitter but not an enemy, and helping Lira could win him back.',
              },
            },
            {
              id: 'dt-dalen-urged',
              requiresFlag: 'choice:s1_dalen_secret:urged_confession',
              label: '“Are you still going to tell her?”',
              tone: 'Earnest',
              reply:
                '“Tomorrow,” Dalen says, then laughs at himself. “Gods, listen to me. Yes. Tomorrow. Will you come?”',
              choice: {
                id: 's1_dt_dalen',
                value: 'will_go_with_him',
                scope: 'character',
                summary: '{pc} agreed to stand with Dalen when he confesses to Tessa.',
                traits: ['compassionate'],
                note: '{pc} promised to be there when Dalen confesses to Tessa.',
                dmHook: 'Open Session 2 with Dalen’s confession to Tessa, and {pc} beside him.',
              },
            },
            {
              id: 'dt-dalen-lira',
              requiresFlag: 'dalen_confessed',
              label: '“Tell me about your sister.”',
              tone: 'Compassionate',
              reply:
                'Some of the tension leaves his shoulders. “Lira. Younger than me, smarter than me. She signed the bond to pay for our mother’s healer. The moneylender’s a man called Oszkar Venn, down in the Puddles. Bronze rings on every finger.”',
              setsFlag: 's1_lira_bond_known',
              choice: {
                id: 's1_dt_dalen',
                value: 'asked_about_lira',
                scope: 'character',
                summary: '{pc} asked Dalen about his sister Lira and learned the name of her moneylender, Oszkar Venn.',
                traits: ['compassionate'],
                note: '{pc} knows Dalen’s sister Lira is debt-bonded to Oszkar Venn in the Puddles.',
                dmHook: 'Oszkar Venn wears bronze rings; he is an Aspis money-launderer. Natural side-story hook in Absalom.',
              },
            },
            {
              id: 'dt-dalen-stories',
              label: 'Swap road stories until the lantern burns low',
              tone: 'Easygoing',
              reply:
                'Dalen turns out to have a terrible story about a gelatinous cube and a wagon of pickled eggs, and he tells it very badly. It is the best you have felt all day.',
              choice: {
                id: 's1_dt_dalen',
                value: 'road_stories',
                scope: 'character',
                summary: '{pc} swapped road stories with Dalen in the stable yard.',
                traits: ['sociable'],
                note: '{pc} spent the evening trading road stories with Dalen Korr.',
              },
            },
          ],
        },
        {
          id: 'dt-tessa-archive',
          title: 'The Archive Reading Room',
          npcId: 'npc-tessa-vane',
          npcName: 'Archivist Tessa Vane',
          npcRole: 'Grand Archive Specialist',
          location: 'Grand Archive Reading Room',
          setup:
            'Tessa sits alone at a long table under a green-shaded lamp, a fresh report half-written in front of her. She waves you into the chair opposite without looking up.',
          prompt:
            '“I’m drafting the official account of today for the Decemvirate. Every word goes into the Chronicles, permanently. Is there anything you’d rather I left out?”',
          responses: [
            {
              id: 'dt-tessa-everything',
              label: '“Leave nothing out. Report the truth.”',
              tone: 'Honest',
              reply:
                'Tessa finally looks up, and something in her face eases. “Good. You would be surprised how rarely I hear that.” She dips her pen.',
              choice: {
                id: 's1_dt_report',
                value: 'everything',
                scope: 'character',
                summary: '{pc} told Tessa to leave nothing out of the official report.',
                traits: ['honest'],
                note: '{pc} asked that the Chronicle record everything, good and bad.',
                dmHook: 'Tessa trusts {pc}’s field reports from now on.',
              },
            },
            {
              id: 'dt-tessa-close-call',
              label: '“Leave out how close we came to losing.”',
              tone: 'Proud',
              reply:
                '“Vanity,” Tessa says, but not unkindly. “I’ll say you prevailed. I won’t say it was easy, because nobody would believe me.”',
              choice: {
                id: 's1_dt_report',
                value: 'hide_close_call',
                scope: 'character',
                summary: '{pc} asked Tessa to leave out how close the squad came to losing.',
                traits: ['proud'],
                note: '{pc} would rather the Chronicle not record how close they came to failing.',
              },
            },
            {
              id: 'dt-tessa-attuned',
              requiresFlag: 'choice:s1_relay_protocol:attuned',
              label: '“Don’t mention that we attuned our Wayfinders to the relay.”',
              tone: 'Secretive',
              reply:
                'Her pen stops. “You did what?” A long breath. “I didn’t hear that. But if those compasses start pulling you somewhere, you come to me before anyone else.”',
              choice: {
                id: 's1_dt_report',
                value: 'hide_attunement',
                scope: 'character',
                summary: '{pc} asked Tessa to keep the Wayfinder attunement out of the official report.',
                traits: ['secretive'],
                note: '{pc} asked Tessa to hide the squad’s Wayfinder attunement from the Decemvirate.',
                dmHook: 'Tessa is now complicit. If the attunement is discovered, she is exposed too.',
              },
            },
            {
              id: 'dt-tessa-korvyn',
              requiresFlag: 'choice:s1_korvyn_fate:released',
              label: '“Leave out that we let Korvyn walk.”',
              tone: 'Secretive',
              reply:
                'Tessa sets the pen down very carefully. “Valsin will ask where your prisoner is. I won’t lie to him for you. I just won’t volunteer it.”',
              choice: {
                id: 's1_dt_report',
                value: 'hide_korvyn',
                scope: 'character',
                summary: '{pc} asked Tessa to leave Korvyn’s release out of the report.',
                traits: ['secretive'],
                note: '{pc} tried to keep Korvyn’s release out of the official record.',
                dmHook: 'Valsin finds out within a session or two. How {pc} handles that conversation matters.',
              },
            },
          ],
        },
        {
          id: 'dt-marcos-yard',
          title: 'The Sparring Yard After Dark',
          npcId: 'npc-marcos',
          npcName: 'Marcos Farabellus',
          npcRole: 'Master of Swords',
          location: 'Swords-School Sparring Yard',
          setup:
            'Marcos sits on the bleacher rail with a bottle of Taldan red, the powered-down training automaton slumped in the sand below him like a tired dog.',
          prompt:
            '“You walked past the Wall of Names this morning. Everybody does on Confirmation day. Tell me straight, initiate: are you afraid of ending up on it?”',
          responses: [
            {
              id: 'dt-marcos-yes',
              label: '“Yes. Every day.”',
              tone: 'Honest',
              reply:
                'Marcos hands you the bottle. “Good. Keep it. Fear is what makes you check the corner twice. The ones who aren’t afraid are the ones Hesk carves.”',
              choice: {
                id: 's1_dt_fear',
                value: 'afraid',
                scope: 'character',
                summary: '{pc} admitted to Marcos that they fear dying in the field.',
                traits: ['cautious'],
                note: '{pc} admitted they are afraid of dying in the field.',
              },
            },
            {
              id: 'dt-marcos-others',
              label: '“No. I’m afraid of someone else ending up on it because of me.”',
              tone: 'Protective',
              reply:
                'Marcos is quiet for a long time. “That one doesn’t go away,” he says at last. “Mine is the third name from the left on the second panel. Come train with me on rest days.”',
              choice: {
                id: 's1_dt_fear',
                value: 'afraid_for_others',
                scope: 'character',
                summary: '{pc} told Marcos they fear getting someone else killed.',
                traits: ['protective'],
                note: '{pc} is more afraid of getting a companion killed than of dying.',
                dmHook: 'Marcos offers {pc} extra training. He also lost a squadmate, which is a story he will tell if asked.',
              },
            },
            {
              id: 'dt-marcos-bold',
              label: '“Fear is for people who plan to lose.”',
              tone: 'Bold',
              reply:
                'Marcos laughs so loudly the automaton’s eyes flicker. “Ha! I said that once.” He stops laughing. “Then I learned better. Hope you learn it cheaper than I did.”',
              choice: {
                id: 's1_dt_fear',
                value: 'fearless',
                scope: 'character',
                summary: '{pc} told Marcos that fear is for people who plan to lose.',
                traits: ['bold'],
                note: '{pc} insists they do not fear death.',
                dmHook: 'Give {pc} a fight they should retreat from and see what they do.',
              },
            },
          ],
        },
        {
          id: 'dt-bramble-cart',
          title: 'Packing Up the Quartermaster’s Cart',
          npcId: 'npc-bramble',
          npcName: 'Quartermaster Bramble',
          npcRole: 'Grand Lodge Supply Master',
          location: 'Grand Lodge Courtyard',
          setup:
            'Bramble is lashing a tarp over his cart by lamplight, humming something off-key. He brightens when he sees you.',
          prompt:
            '“Every new agent gets one thing from my cart, free, to mark their Confirmation. Not a potion, something to remember the day by. Your Adventurer’s Kit covers the field supplies already. A blank journal or a tin whistle, perhaps. What’ll it be, and why?”',
          responses: [
            {
              id: 'dt-bramble-journal',
              label: '“The blank journal. I want to write today down while I still remember it.”',
              tone: 'Reflective',
              reply: '“A chronicler! Kreighton will be thrilled.” He presses a soft leather journal into your hands. “First page is the hardest.”',
              choice: {
                id: 's1_dt_keepsake',
                value: 'journal',
                scope: 'character',
                summary: '{pc} chose a blank journal from Bramble’s cart as their Confirmation keepsake.',
                traits: ['reflective'],
                note: '{pc} keeps a journal, starting with Confirmation day.',
              },
            },
            {
              id: 'dt-bramble-whistle',
              label: '“The tin whistle, so my squad can always find me.”',
              tone: 'Loyal',
              reply: 'Bramble beams and hands it over. “Three short blasts means come running. Everyone forgets that, so you remember it.”',
              choice: {
                id: 's1_dt_keepsake',
                value: 'whistle',
                scope: 'character',
                summary: '{pc} chose a tin whistle from Bramble’s cart so their squad can always find them.',
                traits: ['loyal'],
                note: '{pc} carries a tin whistle from Bramble: three short blasts means come running.',
              },
            },
            {
              id: 'dt-bramble-give',
              label: '“Nothing. Give it to the next initiate who needs it more.”',
              tone: 'Generous',
              reply: 'Bramble pauses, then tucks something into your pocket anyway: a stub of mapping chalk. “That one’s not from the cart. That one’s from me.”',
              choice: {
                id: 's1_dt_keepsake',
                value: 'gave_it_away',
                scope: 'character',
                summary: '{pc} turned down a Confirmation keepsake so the next initiate could have it.',
                traits: ['generous'],
                note: '{pc} gave up their keepsake for the next initiate. Bramble slipped them a stub of chalk anyway.',
              },
            },
          ],
        },
        {
          id: 'dt-miri-shop',
          requiresAnyFlag: ['miri_grateful', 'miri_cellar_tip', 'apothecary_shelves_studied'],
          title: 'Closing Time at the Amber Mortar',
          npcId: 'npc-miri',
          npcName: 'Alchemist Miri',
          npcRole: 'Proprietor of the Amber Mortar',
          location: 'Amber Mortar Apothecary, Ivy District',
          setup:
            'Miri sent a runner to the Lodge with a note: “Come by if you can.” You find her sweeping broken glass by candlelight, the door now fitted with three new locks.',
          prompt:
            '“I keep thinking about those thugs. Half of me wants to sell the shop and leave Absalom. You’ve seen worse than me today. Would you stay?”',
          responses: [
            {
              id: 'dt-miri-stay',
              label: '“Stay. Absalom needs people who don’t run.”',
              tone: 'Steadfast',
              reply: 'Miri looks around the wrecked shop, then nods, slowly. “Somebody has to sell you idiots healing draughts.”',
              choice: {
                id: 's1_dt_miri',
                value: 'stay',
                scope: 'character',
                summary: '{pc} convinced Miri to stay in Absalom and keep the Amber Mortar open.',
                traits: ['steadfast'],
                note: '{pc} told Miri that Absalom needs people who do not run.',
                dmHook: 'Miri stays and becomes a friendly provisioner for the squad in later Absalom chapters.',
              },
            },
            {
              id: 'dt-miri-go',
              label: '“Go, if it keeps you safe. Nothing in that shop is worth your life.”',
              tone: 'Caring',
              reply: 'Miri lets out a shaky laugh. “Nobody’s ever told me I was allowed to leave.” She sets the broom down. “I’ll think about it. Thank you.”',
              choice: {
                id: 's1_dt_miri',
                value: 'go',
                scope: 'character',
                summary: '{pc} told Miri it was all right to leave Absalom if it kept her safe.',
                traits: ['compassionate'],
                note: '{pc} told Miri her safety matters more than her shop.',
                dmHook: 'Miri may sell the shop and move to Diobel. A letter from her can find {pc} later.',
              },
            },
            {
              id: 'dt-miri-promise',
              label: '“Stay, and I’ll check on you whenever I’m in the city.”',
              tone: 'Protective',
              reply: 'Miri smiles properly for the first time all day. “I’m holding you to that, Pathfinder.”',
              choice: {
                id: 's1_dt_miri',
                value: 'promised_to_visit',
                scope: 'character',
                summary: '{pc} promised to check on Miri whenever they are in Absalom.',
                traits: ['protective'],
                note: '{pc} promised Miri they would check on her whenever they are in Absalom.',
                dmHook: 'Hold {pc} to the promise: the next time the squad is in Absalom, Miri needs help.',
              },
            },
          ],
        },
        {
          id: 'dt-korvyn-cell',
          requiresAnyFlag: ['choice:s1_korvyn_fate:watch', 'choice:s1_korvyn_fate:society'],
          title: 'The Holding Cell',
          npcName: 'Factor Korvyn',
          npcRole: 'Captured Aspis Overseer',
          location: 'Holding Cells Beneath the Lodge',
          setup:
            'Before he is moved for the night, Korvyn is kept in a whitewashed cell with a single candle. He is lounging on the cot as if it were a chaise.',
          prompt:
            '“Come to gloat? Fine, let’s play a game. You tell me one true thing about yourself, and I’ll tell you one true thing about my buyer.”',
          responses: [
            {
              id: 'dt-korvyn-truth',
              label: 'Tell him something true about yourself',
              tone: 'Candid',
              reply:
                'Korvyn listens with unsettling attention, then nods as if filing it away. “Fair trade. My buyer pays in Alkenstar pyrite and signs with a split astrolabe. And they knew your names before you accepted the Confirmation writ. Think about who could have told them.”',
              setsFlag: 'korvyn_traded_truth',
              choice: {
                id: 's1_dt_korvyn',
                value: 'told_truth',
                scope: 'character',
                summary: '{pc} traded Korvyn a personal truth for a hint that the buyer knew the squad’s names in advance.',
                traits: ['candid'],
                note: '{pc} told Factor Korvyn something true about themselves in exchange for information.',
                dmHook: 'Korvyn now knows something personal about {pc} and will use it if he is ever free.',
              },
            },
            {
              id: 'dt-korvyn-refuse',
              label: '“I’m not playing games with you.”',
              tone: 'Guarded',
              reply: '“Pity.” Korvyn closes his eyes. “It was going to be a good one.”',
              choice: {
                id: 's1_dt_korvyn',
                value: 'refused',
                scope: 'character',
                summary: '{pc} refused to play Korvyn’s game.',
                traits: ['guarded'],
              },
            },
            {
              id: 'dt-korvyn-lie',
              label: 'Tell him a convincing lie',
              tone: 'Cunning',
              reply:
                'Korvyn grins. “Liar. I like you.” He tells you something anyway: “The buyer has someone inside your Lodge.” Whether that is true is anyone’s guess.',
              setsFlag: 'starstone_lodge_mole_suspected',
              choice: {
                id: 's1_dt_korvyn',
                value: 'lied',
                scope: 'character',
                summary: '{pc} lied to Korvyn and got a claim about a traitor inside the Lodge in return.',
                traits: ['cunning'],
                note: '{pc} lied to Korvyn without blinking.',
                dmHook: 'Korvyn respects {pc} for the lie. He will seek them out specifically if he wants to deal.',
              },
            },
          ],
        },
      ],
    },

};
