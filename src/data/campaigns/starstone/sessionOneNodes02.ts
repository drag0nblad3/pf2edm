import type { SessionNode } from '../../../types/pf2e';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.webp';
import mapAbsalomDistrictsHub from '../../../assets/images/map_absalom_districts_hub_1796066073036.webp';

export const nodes: Record<string, SessionNode> = {
    'node-valsin-oath': {
      id: 'node-valsin-oath',
      type: 'conversation',
      title: 'Audience in Skyreach Hall',
      location: 'Skyreach, Grand Lodge of Absalom',
      backdropUrl: grandLodgeHero,
      npcId: 'npc-ambrus-valsin',
      introNarration:
        'Tall arched windows of amber stained glass bathe the oak map tables of Skyreach in warm afternoon light. Sea charts of the Inner Sea, charcoal rubbings of Osiriani obelisks, and pinned red wax markers cover every available surface. Venture-Captain Ambrus Valsin—Chamberlain of the Grand Lodge—closes a heavy leather-bound Pathfinder Chronicle and folds his scarred hands as your four initiates step to attention.',
      startTurnId: 'valsin-hub',
      returnNodeId: 'node-lodge-absalom-hub',
      nextNodeId: 'node-lodge-absalom-hub',
      turns: {
        'valsin-hub': {
          id: 'valsin-hub',
          speakerName: 'Venture-Captain Ambrus Valsin',
          speakerRole: 'Chamberlain of the Grand Lodge',
          isTopicHub: true,
          hubPrompt: 'Explore as many briefing topics with Venture-Captain Valsin as you like before accepting your Confirmation Writ.',
          text: '“At ease, initiates—save the stiff posture for Taldan parades. By sunset, if you return with your wits, your companions, and your field notebooks intact, the Decemvirate will enter your names into the register as full Pathfinder Field Agents. Remember our three tenets: Explore the lost corners of Golarion, Report the truth for the Chronicles, and Cooperate with your fellow agents. We have ten minutes before the bells ring—ask whatever you need about Absalom, the Society, or today’s trial.”',
          options: [
            {
              id: 'valsin-topic-absalom',
              topicTag: 'Setting Lore',
              stayOnTurn: true,
              label: '“Tell us about Absalom, the Starstone, and the Cairnlands.”',
              tone: 'Inquisitive',
              outcomes: {
                success:
                  'Valsin gestures toward the tall window where the floating Starstone Cathedral gleams above the skyline. “Nearly five thousand years ago, Aroden raised the Starstone from the sea floor and founded Absalom right here on the Isle of Kortos. Every ambitious warlord, lich, and empire since has tried to conquer the city—and every single one failed. Their shattered fortresses still ring our northern wall in a windswept wasteland called the Cairnlands. That’s where your Confirmation takes place at dusk: beneath Siege Tower Seven.”',
              },
            },
            {
              id: 'valsin-topic-schools',
              topicTag: 'Pathfinder Society',
              stayOnTurn: true,
              label: '“How do the Three Schools and Six Factions fit into our work?”',
              tone: 'Curious',
              outcomes: {
                success:
                  'He taps three brass medallions beside his inkwell. “Every Pathfinder trains under three pillars: Swords under Marcos Farabellus for steel and survival, Scrolls under Kreighton Shaine for history and chronicles, and Spells under Sorrina Westyr for arcane, primal, divine, and occult mastery. Beyond the Schools, our Six Factions—Grand Archive, Horizon Hunters, Envoy’s Alliance, Radiant Oath, Verdant Wheel, and Vigilant Seal—each pursue their own ideals within the Society. Cooperate across faction lines, and you’ll live twice as long.”',
              },
            },
            {
              id: 'valsin-topic-aspis',
              topicTag: 'Rivals & Threat',
              stayOnTurn: true,
              label: '“Who are the Aspis Consortium, and why are scouts worried about Tower Seven?”',
              tone: 'Cautious',
              outcomes: {
                success:
                  'Valsin’s jaw tightens slightly. “The Aspis Consortium calls itself a merchant cartel, wears bronze snake badges, and loots Golarion’s ruins for whichever warlord pays highest. Normally Siege Tower Seven is a quiet Chelish ruin we use for initiate mapping drills. Yesterday, however, our lookout spotted hooded lanterns, muffled iron picks, and smuggling boats slipping between the Puddles docks and the northern moors. Keep your eyes wide open.”',
              },
            },
            {
              id: 'valsin-sense-motive',
              topicTag: 'Observe',
              stayOnTurn: true,
              label: 'Study Valsin’s posture and the folded parchment beneath his elbow',
              tone: 'Perceptive',
              checkAction: 'sense-motive',
              timeMinutes: 0.5,
              dc: 15,
              isSecret: true,
              setsFlag: 'valsin_worry_spotted',
              outcomes: {
                criticalSuccess:
                  'Beneath his crisp military poise, Valsin’s thumb keeps brushing a wax-broken courier dispatch stamped with a Cairnlands grid coordinate. He isn’t merely warning you out of habit—he strongly suspects an Aspis cell has already breached an uncataloged Azlanti sub-vault beneath Tower Seven, and he’s watching to see whether your squad prepares thoroughly before dusk.',
                success:
                  'Something about today’s Cairnlands survey has Valsin tighter-jawed than usual; this isn’t merely a routine ceremony, and he is quietly hoping your squad uncovers who tipped off the Aspis.',
                failure:
                  'He reads like a weathered commander who has briefed a thousand nervous initiates before you—firm, fair, and perpetually short on sleep.',
                criticalFailure:
                  'You get the distinct sense Valsin thinks your squad is underqualified and quietly hopes the Deans wash you out before sunset.',
              },
            },
            {
              id: 'valsin-share-bg',
              topicTag: 'Squad Introduction',
              stayOnTurn: true,
              label: 'Introduce your squad’s backgrounds & why you joined the Pathfinders',
              checkAction: 'make-impression',
              timeMinutes: 1,
              tone: 'Earnest',
              skill: 'diplomacy',
              dc: 14,
              setsFlag: 'valsin_impressed',
              outcomes: {
                criticalSuccess:
                  'Valsin’s stern expression softens into a genuine, rare grin as he listens to your squad’s varied origins. “Good—that is exactly the grit the Lodge needs. Half the Inner Sea thinks Pathfinders are dusty librarians until they meet agents like you. I’ll send word down to the Three Deans to keep an eye on your squad.”',
                success:
                  'Valsin listens intently to your stories, asks a sharp follow-up question about your travels to Absalom, and jots a favorable note in the margin of your Confirmation dossier.',
                failure:
                  'Valsin gives a clipped, soldierly nod. “Ambition is fine in Skyreach, initiates. Clean field notes and living teammates in the Cairnlands are what earn a name in the Chronicles.”',
              },
            },
            {
              id: 'valsin-ready-writ',
              topicTag: 'Conclude Briefing',
              label: '“We’re ready, Venture-Captain. Give us our Confirmation docket.”',
              tone: 'Decisive',
              nextTurnId: 'valsin-2-trial',
              outcomes: {
                success:
                  'Valsin stands, sweeps a wax-sealed folder across the map table, and meets each of your eyes in turn.',
              },
            },
          ],
        },
        'valsin-2-trial': {
          id: 'valsin-2-trial',
          speakerName: 'Venture-Captain Ambrus Valsin',
          speakerRole: 'Chamberlain of the Grand Lodge',
          text: '“Here is your Confirmation docket—along with a 24 gp Society field stipend for potions, alchemical bombs, scrolls, or talismans at Quartermaster Bramble’s Outfitter. Five leads across Absalom are open for the afternoon—complete at least two before dusk, then march north to Siege Tower Seven. If you want tactical advice, consult the Masters at the Lodge.”\n\nHe holds the writ a moment longer before letting go. “One more thing. If you find Aspis agents under that tower, what do I tell the Watch to expect from my squad?”',
          options: [
            {
              id: 'valsin-doctrine-alive',
              topicTag: 'Your Answer',
              label: '“Prisoners. We bring them back alive to answer for it.”',
              tone: 'Principled',
              concludesConversation: true,
              choice: {
                id: 's1_aspis_doctrine',
                value: 'alive',
                summary: 'Promised Valsin the squad would bring Aspis agents back alive.',
                traits: ['merciful', 'lawful'],
                note: '{pc} promised Valsin the squad would take Aspis agents alive.',
                dmHook: 'Valsin will check whether the squad kept its word. A captured Korvyn fits; a released one does not.',
              },
              outcomes: {
                success:
                  'Valsin’s mouth twitches toward approval. “Good. A live prisoner tells the Chronicles more than a dead one.” He stamps your writ with the Glyph of the Open Road and slides a heavy coin purse across the table. “Explore, Report, Cooperate. Go.”',
              },
            },
            {
              id: 'valsin-doctrine-answers',
              topicTag: 'Your Answer',
              label: '“Answers first. The Watch can have whatever’s left.”',
              tone: 'Pragmatic',
              concludesConversation: true,
              choice: {
                id: 's1_aspis_doctrine',
                value: 'answers',
                summary: 'Told Valsin the squad would put answers ahead of handing Aspis agents to the Watch.',
                traits: ['pragmatic'],
                note: '{pc} told Valsin that answers come before the Watch.',
                dmHook: 'Valsin quietly flags the squad as willing to bend procedure. Good candidates for deniable work later.',
              },
              outcomes: {
                success:
                  'Valsin studies you for a long moment. “Honest, at least. Just remember whose name is on the writ.” He stamps it and slides the coin purse across. “Explore, Report, Cooperate. Go.”',
              },
            },
            {
              id: 'valsin-doctrine-squad',
              topicTag: 'Your Answer',
              label: '“Whatever brings all four of us home.”',
              tone: 'Protective',
              concludesConversation: true,
              choice: {
                id: 's1_aspis_doctrine',
                value: 'squad_first',
                summary: 'Told Valsin the squad’s first duty is bringing all four of its agents home.',
                traits: ['protective'],
                note: '{pc} told Valsin that bringing the squad home comes first.',
                dmHook: 'Farabellus hears about this and approves. Test it later with a mission objective that competes with squad safety.',
              },
              outcomes: {
                success:
                  '“Farabellus will like you,” Valsin says dryly, and stamps the writ. “So do I, as it happens. Explore, Report, Cooperate. Go.”',
              },
            },
          ],
        },
      },
    },

    'node-lodge-absalom-hub': {
      id: 'node-lodge-absalom-hub',
      type: 'hub',
      title: 'Act I · Initiation Day Across Absalom',
      location: 'City at the Center of the World',
      backdropUrl: grandLodgeHero,
      narration:
        'With your Swords-School readiness trial passed and your 24 gp Confirmation supply stipend in hand, you unfold Valsin’s wax-sealed docket. Five leads stretch across Absalom before dusk—complete at least 2 leads to unlock the North Gate toward the Cairnlands (4 hours total). Visit Quartermaster Bramble’s Outfitter anytime to buy potions, bombs, scrolls, or talismans before marching north!',
      maxTimeSegments: 4,
      minTimeSegmentsRequired: 2,
      restAvailability: 'short_only',
      restReason: 'Four hours remain before dusk at the North Gate — take 10-minute rests between Absalom leads, not an 8-hour camp.',
      climaxNodeId: 'node-cairnlands-road-ambush-conv',
      climaxLabel: 'March North to the Cairnlands (Act II)',
      leads: [
        {
          id: 'lead-masters',
          title: 'Meet the Three Deans: Swords, Spells & Scrolls',
          location: 'Grand Lodge Courtyard',
          category: 'Influence',
          description:
            'Speak with Marcos Farabellus, Kreighton Shaine, and Sorrina Westyr under the colonnade before leaving the Lodge.',
          targetNodeId: 'node-masters-influence',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-teahouse',
          title: 'Parley at the Sunken Lantern Teahouse',
          location: 'Petal District, Absalom',
          category: 'Conversation',
          description:
            'Archivist Tessa Vane and Cairnlands scout Dalen Korr sent word to meet quietly over jasmine tea outside the Lodge walls.',
          targetNodeId: 'node-teahouse-conv',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-apothecary',
          title: 'Inspect the Ransacked Apothecary',
          location: 'Ivy District, Absalom',
          category: 'Investigation',
          description:
            'A Society-allied alchemist reported a midnight break-in; the shop’s back room still reeks of singed wax and reagents.',
          targetNodeId: 'node-apothecary',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-docks',
          title: 'Stake Out the Puddles Dock Warehouse',
          location: 'The Puddles Waterfront',
          category: 'Optional Combat',
          description:
            'Rumor places unmarked barges and bronze-badged dockhands unloading crates along Absalom’s half-flooded piers.',
          targetNodeId: 'node-docks-conv',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-chase',
          title: 'Intercept the Aspis Rooftop Courier',
          location: 'Precipice Quarter Ruins',
          category: 'Chase',
          description:
            'A runner wearing a bronze serpent pin was spotted cutting across the cracked rooftops of the Precipice Quarter.',
          targetNodeId: 'node-precipice-chase',
          timeCostSegments: 1,
          optional: true,
        },
      ],
      mapConfig: {
        mapImageUrl: mapAbsalomDistrictsHub,
        aspectRatio: '16 / 9',
        startXPct: 31,
        startYPct: 56,
        ambientHint: '',
        markers: [
          {
            id: 'hub-mk-masters',
            label: 'Three Deans Colonnade',
            subtitle: 'Influence · Grand Lodge',
            kind: 'hub_lead',
            xPct: 21,
            yPct: 34,
            hubLeadId: 'lead-masters',
          },
          {
            id: 'hub-mk-outfitter',
            label: 'Grand Bazaar Outfitter',
            subtitle: 'Buy Supplies & Gear · 0 Time Segments',
            kind: 'event',
            xPct: 18,
            yPct: 77,
            npcId: 'npc-bramble',
            npcName: 'Quartermaster Bramble',
            npcRole: 'Grand Lodge & Bazaar Provisioner',
            eventText:
              'Bramble’s requisition stall and nearby Bazaar apothecaries carry healing potions, Bottled Lightning (handy against clockworks), Alchemist’s Fire, Scrolls of Heal & Bless, and Potency Crystals. Open the Outfitter below to spend your Confirmation stipend and salvaged coin.',
          },
          {
            id: 'hub-mk-teahouse',
            label: 'Sunken Lantern Teahouse',
            subtitle: 'Conversation & Parley · Petal District',
            kind: 'hub_lead',
            xPct: 51,
            yPct: 49,
            hubLeadId: 'lead-teahouse',
          },
          {
            id: 'hub-mk-apothecary',
            label: 'Amber Mortar Apothecary',
            subtitle: 'Explorable Interior · Ivy District',
            kind: 'hub_lead',
            xPct: 64,
            yPct: 55,
            hubLeadId: 'lead-apothecary',
          },
          {
            id: 'hub-mk-docks',
            label: 'Puddles Pier Seven',
            subtitle: 'Standoff & Night Combat · The Puddles',
            kind: 'hub_lead',
            xPct: 78,
            yPct: 74,
            hubLeadId: 'lead-docks',
          },
          {
            id: 'hub-mk-chase',
            label: 'Precipice Quarter',
            subtitle: 'Rooftop Chase · Haunted Ruins',
            kind: 'hub_lead',
            xPct: 82,
            yPct: 33,
            hubLeadId: 'lead-chase',
          },
          {
            id: 'hub-mk-smuggler-cache',
            label: 'Ivy Alley Signal Lantern',
            subtitle: 'Bonus Lead · Unmarked Aspis Dead-Drop',
            kind: 'event',
            xPct: 43,
            yPct: 31,
            hiddenByDefault: true,
            hiddenUntilAnyFlag: [
              'seed_noticed_pyrite',
              'apothecary_shelves_studied',
              'docks_ambush_cleared',
              'chase_caught_courier',
            ],
            discoverRadiusPct: 12,
            discoveryNote:
              'A tarnished bronze serpent lantern marks an unguarded Aspis courier drop between the Petal and Ivy Districts (0 Time Segments).',
            eventText:
              'Beneath a narrow stone arch off the north thoroughfare hangs an unlit bronze lantern etched with a coiled serpent. A loose cobblestone at its base conceals a waterproof Aspis courier tube—no lookouts are in sight.',
            inlineDialogue: {
              greeting:
                'This hidden relay cache costs no time segment to check. How do you handle the Aspis drop-box?',
              options: [
                {
                  id: 'cache-disarm-trip',
                  topicTag: 'Sabotage & Salvage',
                  stayOnTurn: true,
                  label: 'Disarm the spring-needle latch and inspect the causeway ambush orders',
                  checkAction: 'disable-a-device',
                  skill: 'thievery',
                  dc: 14,
                  setsFlag: 'causeway_counter_ambush',
                  lootFound: {
                    name: 'Lesser Healing Potion',
                    gpValue: 12,
                    description: 'Recovered from the Aspis alley drop-box (2d8+5 HP).',
                  },
                  outcomes: {
                    criticalSuccess:
                      'You unhook the brass needle effortlessly! Inside are exact lantern-signal positions for the Cairnlands Causeway ambush—your squad will turn the tables on them—plus a Lesser Healing Potion.',
                    success:
                      'You spring the catch cleanly, uncovering the Cairnlands roadblock plan and a tucked-away Lesser Healing Potion.',
                    failure:
                      'The latch snaps a tiny smoke-pellet inside, smudging the orders before you can pull them free.',
                  },
                },
                {
                  id: 'cache-decode-cipher',
                  topicTag: 'Read Coded Ledger',
                  stayOnTurn: true,
                  label: 'Decipher the abbreviated Tower Seven shift roster before closing the stone',
                  checkAction: 'decipher-writing',
                  timeMinutes: 1,
                  skill: 'society',
                  dc: 14,
                  isSecret: true,
                  setsFlag: 'cairn_campfire_intel',
                  outcomes: {
                    criticalSuccess:
                      'You recognize Aspis shorthand instantly: Factor Korvyn left an Arcanist and a tethered Resonance Construct guarding the lower sanctum—and warns his crew to stay clear of the upper sentry’s sweeping halberd.',
                    success:
                      'You transcribe the Tower Seven watch notes detailing the upper clockwork sentry and Korvyn’s lower vault team.',
                    failure:
                      'The damp parchment blurs into illegible cargo weights and pier tallies.',
                    criticalFailure:
                      'The roster appears to say Tower Seven has been abandoned since dawn.',
                  },
                },
              ],
            },
          },
          {
            id: 'hub-mk-cairnlands-gate',
            label: 'North Gate → Cairnlands',
            subtitle: 'March North Along the Cairnlands Causeway (Act II)',
            kind: 'climax',
            xPct: 56,
            yPct: 21,
            targetNodeId: 'node-cairnlands-road-ambush-conv',
            eventText:
              'Beyond Absalom’s northern wall stretch the windswept moors and ruined siege castles of the Cairnlands. Once you have completed at least 3 Absalom Confirmation leads, march north along the Cairnlands Causeway toward Siege Tower Seven.',
          },
        ],
      },
    },

};
