import type { SessionNode } from '../../../types/pf2e';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.jpg';
import mapGrandLodgeCourtyard from '../../../assets/images/map_grand_lodge_courtyard_1796066068002.jpg';

export const nodes: Record<string, SessionNode> = {
    'node-arrival-absalom': {
      id: 'node-arrival-absalom',
      type: 'exploration',
      title: 'Gates of the Grand Lodge',
      location: 'Foreign Quarter, Absalom · 4724 AR',
      backdropUrl: grandLodgeHero,
      narration:
        'Bronze bells roll across the harbor mist of Absalom—the City at the Center of the World—where Qadiran silk galleys, Osiriani barges, and Ulfen longships crowd beneath the colossal floating spire of the Starstone Cathedral. Beyond the bustling spice stalls and embassies of the Foreign Quarter rise the ivy-cloaked sandstone walls of the Grand Lodge, headquarters of the Pathfinder Society for four hundred years.\n\nInside the cobbled courtyard beneath Skyreach Tower, initiates from every corner of Golarion check straps, polish fresh bronze Wayfinders, and trade hushed rumors beside the black-marble Wall of Names. Today is your Confirmation: three years of study under the Deans of Swords, Spells, and Scrolls distilled into one decisive afternoon across Absalom, culminating in a live field survey out in the haunted siege castles of the Cairnlands. Set your squad’s PF2e exploration habits and inspect the courtyard before reporting to Venture-Captain Ambrus Valsin.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Explore at least 1 courtyard landmark (Wall of Names, Astrolabe Fountain, or Quartermaster Cart) before entering Skyreach.',
      hotspots: [
        {
          id: 'hs-wall-of-names',
          alternateLore: { names: ["Pathfinder Society","Absalom"], dc: 13 },
          label: 'Walk Along the Wall of Names',
          description:
            'A sweeping black-marble monument engraved with the names of Pathfinders lost across Azlant, Osirion, the Mwangi Expanse, and beyond.',
          skill: 'society',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 'seed_noticed_astrolabe',
          noticesSeedId: 'seed-split-astrolabe',
          outcomes: {
            criticalSuccess:
              'You trace four centuries of Pathfinder chronicles—and notice something unsettling near the base of last season’s panel: an agent’s name was chiseled cleanly out of the stone, leaving only a tiny hairline symbol of a brass astrolabe split vertically down the center. Whoever erased them wanted the Lodge to forget their final expedition.',
            success:
              'Between the legendary names of lost Venture-Captains, your eye catches a fresh gouge beside a scrubbed-out entry: a tiny split brass astrolabe scratched deep into the marble.',
            failure:
              'The monument is solemn and awe-inspiring—hundreds of Pathfinders who died upholding “Explore, Report, Cooperate” from the Crown of the World to the Shackles.',
            criticalFailure:
              'You notice a chipped astrolabe carving and feel certain it is simply an archaic seal of the Envoy’s Alliance faction.',
          },
        },
        {
          id: 'hs-wayfinder-resonance',
          label: 'Identify the Resonance in Your Newly Issued Brass Wayfinder',
          description:
            'Every Pathfinder carries a Wayfinder—an ancient Azlanti compass replica that casts Light on command and holds magical aeon stones. Its needle is already humming faintly with an unexplained magical resonance; identify that effect.',
          checkAction: 'identify-magic',
          skill: 'arcana',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 'seed_noticed_hum',
          noticesSeedId: 'seed-starstone-hum',
          outcomes: {
            criticalSuccess:
              'As you thumb the brass clasp, the compass needle refuses to settle on magnetic north—instead it shivers faintly toward the Starstone Cathedral, then clicks decisively toward the Cairnlands ridge to the north. Something beneath the ruined siege castles is broadcasting on a First Age Azlanti frequency.',
            success:
              'You identify an external magical resonance briefly drawing your Wayfinder’s needle toward the Cairnlands siege towers before it snaps back to true north.',
            failure:
              'The craftsmanship is solid Grand Lodge brasswork—pushing the catch floods your palm with clean, steady torchlight.',
            criticalFailure:
              'The compass needle wobbles briefly; you assume the Lodge quartermaster magnetized this season’s initiate batch poorly.',
          },
        },
        {
          id: 'hs-faction-banners',
          label: 'Check the Six Faction Banners & Request Spare Supplies',
          description:
            'Banners of the Grand Archive, Envoy’s Alliance, Horizon Hunters, Radiant Oath, Verdant Wheel, and Vigilant Seal snap above the supply cart. Ask Bramble to spare gear for your Confirmation.',
          checkAction: 'request',
          skill: 'diplomacy',
          dc: 14,
          setFlagOnSuccess: 'lodge_supplies_granted',
          lootFound: {
            name: 'Minor Healing Potion',
            gpValue: 4,
            description: 'Issued by the Grand Lodge quartermaster for Confirmation initiates (1d8 HP).',
          },
          outcomes: {
            criticalSuccess:
              'A grinning Halfling quartermaster named Bramble recognizes your squad’s faction pins, shares lively gossip on the Six Factions’ friendly rivalries, and slips a Minor Healing Potion into your pack with a wink and reminds you to check the mapping chalk in your Adventurer’s Kit.',
            success:
              'You chat warmly with the quartermaster about your faction’s goals and walk away with a complimentary Minor Healing Potion.',
            failure:
              'The quartermaster is buried in Osirion shipping manifests and waves you along with a reminder to check your Adventurer’s Kit and a brisk “Don’t break anything expensive out there!”',
          },
        },
        {
          id: 'hs-wall-dead-drop',
          label: 'Pry Open the Hollowed Marble Urn',
          description:
            'A weathered memorial urn tucked into the ivy-shadowed alcove behind the far western edge of the Wall of Names. Its small lid has no easy grip; use the crowbar in your Adventurer’s Kit to pry at the weakened mortar seam (a separately owned crowbar works too).',
          checkAction: 'force-open-pry',
          skill: 'athletics',
          dc: 14,
          setFlagOnSuccess: 'lodge_dead_drop_found',
          lootFound: {
            name: 'Potency Crystal (Talisman)',
            gpValue: 4,
            description: 'Affix to a weapon before combat. Free-action activation before an attack roll makes that weapon +1 striking through the end of the turn.',
          },
          outcomes: {
            criticalSuccess:
              'You lift the small lid cleanly at the mortar seam without disturbing the ivy—inside rests a waxed oilcloth bundle holding a Potency Crystal and a torn charcoal rubbing of Siege Tower Seven’s cellar floorplan!',
            success:
              'Inside the hollowed base of the urn you recover a Potency Crystal wrapped in faded Grand Archive parchment.',
            failure:
              'The small lid resists your leverage; forcing it further in broad daylight would draw every initiate’s gaze.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: mapGrandLodgeCourtyard,
        aspectRatio: '16 / 9',
        startXPct: 48,
        startYPct: 86,
        ambientHint: '',
        markers: [
          {
            id: 'mk-wall-of-names',
            label: 'Wall of Names',
            subtitle: 'Memorial Monument',
            kind: 'skill_check',
            xPct: 30,
            yPct: 36,
            hotspotId: 'hs-wall-of-names',
            eventText:
              'Sunlight catches thousands of chiseled Pathfinder names across the sweeping curve of black marble—agents lost from the haunted spires of Ustalav to the sunken vaults of Azlant.',
          },
          {
            id: 'mk-astrolabe-fountain',
            label: 'Wayfinder Astrolabe Fountain',
            subtitle: 'Courtyard Basin',
            kind: 'skill_check',
            xPct: 50,
            yPct: 50,
            hotspotId: 'hs-wayfinder-resonance',
            eventText:
              'Cool azure water cascades beneath rotating brass rings patterned after First Age Azlanti navigation spheres. Your newly issued Wayfinders grow faintly warm as you approach the basin.',
          },
          {
            id: 'mk-initiate-board',
            label: 'Initiate Notice Board',
            subtitle: 'Golarion & Absalom Field Bulletins',
            kind: 'event',
            xPct: 16,
            yPct: 68,
            eventText:
              'Pinned with brass tacks are fresh dispatches from across the Inner Sea, a district safety notice for Absalom, and a chalk-drawn map of the Cairnlands siege castles.',
            inlineDialogue: {
              greeting:
                'Several notices flutter in the harbor breeze beside the benches. Which bulletin do you pause to read?',
              options: [
                {
                  id: 'board-tenets',
                  topicTag: 'Pathfinder Society',
                  stayOnTurn: true,
                  label: 'Read the Confirmation Charter (“Explore, Report, Cooperate”)',
                  outcomes: {
                    success:
                      '“Four centuries ago, adventurers gathered at the Wounded Wisp tavern to trade impossible tales and maps. Today the Pathfinder Society spans Golarion—guided by three tenets: Explore lost places, Report honestly for the Chronicles, and Cooperate with fellow Pathfinders across all six factions.”',
                  },
                },
                {
                  id: 'board-absalom-warning',
                  topicTag: 'City Watch Bulletin',
                  stayOnTurn: true,
                  label: 'Check the Absalom District Watch Advisories',
                  outcomes: {
                    success:
                      'Pinned in crimson ink: “Puddles waterfront fog heavier than usual after sunset; merchant watch reports unlicensed barge crews hauling brass-banded crates toward the northern Cairnlands gate. Precipice Quarter remains off-limits after dusk due to lingering quake-haunts.”',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-quartermaster-cart',
            label: 'Quartermaster Bramble’s Cart',
            subtitle: 'Conversation & Gear Check',
            kind: 'conversation',
            xPct: 74,
            yPct: 75,
            npcId: 'npc-bramble',
            npcName: 'Quartermaster Bramble',
            npcRole: 'Grand Lodge Supply Master',
            inlineDialogue: {
              greeting:
                'A brisk halfling adjusts his brass monocle beneath the six snapping faction banners and hops onto the cart tailgate. “Fresh Confirmation squad, eh? Check your straps and Adventurer’s Kit! Need faction gossip or a spare field draught before Valsin works you ragged?”',
              options: [
                {
                  id: 'bramble-factions',
                  topicTag: 'Six Factions',
                  stayOnTurn: true,
                  label: '“How do the Six Factions work for new Field Agents?”',
                  outcomes: {
                    success:
                      'Bramble ticks them off on ink-smudged fingers: “Grand Archive chases relics and lore, Horizon Hunters blaze new trails, Envoy’s Alliance builds diplomatic bridges, Radiant Oath champions the helpless, Verdant Wheel guards nature’s balance, and Vigilant Seal locks away planar horrors. Wear whichever badge fits your heart—just watch each other’s backs!”',
                  },
                },
                {
                  id: 'bramble-supplies',
                  topicTag: 'Confirmation Kit',
                  stayOnTurn: true,
                  label: 'Chat warmly about your faction goals & request spare Confirmation supplies',
                  checkAction: 'request',
                  skill: 'diplomacy',
                  dc: 14,
                  setsFlag: 'lodge_supplies_granted',
                  lootFound: {
                    name: 'Minor Healing Potion',
                    gpValue: 4,
                    description: 'Issued by Quartermaster Bramble for Confirmation initiates (1d8 HP).',
                  },
                  outcomes: {
                    criticalSuccess:
                      'Bramble beams, recognizing your squad’s faction pins, and tucks a crimson Minor Healing Potion straight into your pack with a wink and checks your Adventurer’s Kit. “Bring back a good story for the Chronicles!”',
                    success:
                      'Bramble nods approvingly and hands across a complimentary Minor Healing Potion from his reserve crate.',
                    failure:
                      'Bramble laughs and taps a towering Osirion manifest. “Wish I could spare the good vials, kids, but my ledger’s audited by the Grand Archive! Trust your Adventurer’s Kit and quick wits.”',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-stonecutter-hesk',
            label: 'Stonecutter Hesk',
            subtitle: 'Role-Play · Carver of the Wall of Names',
            kind: 'conversation',
            xPct: 42,
            yPct: 40,
            npcId: 'npc-hesk',
            npcName: 'Stonecutter Hesk',
            npcRole: 'Carver of the Wall of Names',
            inlineDialogue: {
              greeting:
                'A stooped dwarf in a dust-white apron sets down her chisel beside a fresh, unlettered panel. “Confirmation day. I ask every initiate the same question, because one day I may have to carve the answer. If your name goes up on this wall, what should the line beneath it say you gave your life for?” (Each character answers once. Switch the agent to answer for someone else.)',
              options: [
                {
                  id: 'hesk-epitaph-companions',
                  topicTag: 'Epitaph',
                  stayOnTurn: true,
                  label: '“For the people standing next to me.”',
                  choice: {
                    id: 's1_wall_epitaph',
                    value: 'companions',
                    scope: 'character',
                    summary: '{pc} told Hesk their epitaph should read: “For the people standing next to me.”',
                    traits: ['loyal'],
                    note: '{pc} would want to be remembered for dying for their companions.',
                    dmHook: 'Put a squadmate of {pc} in real danger in a later chapter and give them the chance to live up to it.',
                  },
                  outcomes: {
                    success:
                      'Hesk nods slowly and runs a thumb over the blank stone. “Most of the names on this wall would say the same. Keep them alive, and I never have to pick up the chisel.”',
                  },
                },
                {
                  id: 'hesk-epitaph-truth',
                  topicTag: 'Epitaph',
                  stayOnTurn: true,
                  label: '“For the truth, so it wasn’t lost.”',
                  choice: {
                    id: 's1_wall_epitaph',
                    value: 'truth',
                    scope: 'character',
                    summary: '{pc} told Hesk their epitaph should read: “For the truth, so it wasn’t lost.”',
                    traits: ['principled'],
                    note: '{pc} would want to be remembered for protecting the truth.',
                    dmHook: 'Offer {pc} a moment where reporting honestly costs the squad something.',
                  },
                  outcomes: {
                    success:
                      '“Report,” Hesk murmurs, tapping the middle tenet carved above the wall. “The one people forget is the hardest. Good answer.”',
                  },
                },
                {
                  id: 'hesk-epitaph-discovery',
                  topicTag: 'Epitaph',
                  stayOnTurn: true,
                  label: '“For finding something no one had seen in a thousand years.”',
                  choice: {
                    id: 's1_wall_epitaph',
                    value: 'discovery',
                    scope: 'character',
                    summary: '{pc} told Hesk their epitaph should read: “For finding something no one had seen in a thousand years.”',
                    traits: ['curious'],
                    note: '{pc} would want to be remembered for a great discovery.',
                    dmHook: 'Tempt {pc} with a discovery that is dangerous to claim.',
                  },
                  outcomes: {
                    success:
                      'Hesk chuckles, a sound like gravel. “Explorers. You always want the first line and never the last. Find it, then come back and tell me about it.”',
                  },
                },
                {
                  id: 'hesk-epitaph-none',
                  topicTag: 'Epitaph',
                  stayOnTurn: true,
                  label: '“Save your chisel. I don’t plan to end up on that wall.”',
                  choice: {
                    id: 's1_wall_epitaph',
                    value: 'not_dying',
                    scope: 'character',
                    summary: '{pc} told Hesk they have no plans to end up on the Wall of Names.',
                    traits: ['defiant'],
                    note: '{pc} refused to imagine their own epitaph.',
                    dmHook: 'Hesk remembers. If {pc} ever drops to dying, she can send a dry note afterwards.',
                  },
                  outcomes: {
                    success:
                      'Hesk snorts. “Every name on here said that too.” Then, more softly: “I hope you’re right. I’ve got enough to carve.”',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-wall-dead-drop',
            label: 'Hollowed Marble Urn',
            subtitle: 'Hidden Alcove · Wall of Names',
            kind: 'skill_check',
            xPct: 14,
            yPct: 24,
            hiddenByDefault: true,
            hiddenUntilAnyFlag: ['seed_noticed_astrolabe'],
            discoverRadiusPct: 16,
            discoveryNote: 'Behind the ivy-draped western flank of the Wall of Names, a memorial urn sits slightly ajar.',
            hotspotId: 'hs-wall-dead-drop',
            eventText:
              'Half-concealed behind climbing courtyard ivy, a cracked black-marble urn bears the faint hairline scratch of a split brass astrolabe.',
          },
          {
            id: 'mk-skyreach-doors',
            label: 'Skyreach Tower Doors',
            subtitle: 'Report to Venture-Captain Ambrus Valsin',
            kind: 'exit',
            xPct: 79,
            yPct: 24,
            targetNodeId: 'node-valsin-oath',
            eventText:
              'Two carved stone lions flank the wide sandstone stairs ascending to the gilded oak doors of Skyreach. Inside waits Venture-Captain Ambrus Valsin with your Confirmation Writ.',
          },
        ],
      },
      nextNodeId: 'node-valsin-oath',
      nextLabel: 'Report to Venture-Captain Ambrus Valsin in Skyreach',
    },

};
