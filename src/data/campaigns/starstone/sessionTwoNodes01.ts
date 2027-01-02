import type { SessionNode } from '../../../types/pf2e';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.webp';
import mapGrandLodgeCourtyard from '../../../assets/images/map_grand_lodge_courtyard_1796066068002.webp';

export const nodes: Record<string, SessionNode> = {
    'node-s2-archive-briefing': {
      id: 'node-s2-archive-briefing',
      type: 'exploration',
      title: 'Rain Over the Archive Steps',
      location: 'Grand Lodge of Absalom · Archive Wing',
      backdropUrl: grandLodgeHero,
      narration:
        'A fine coastal drizzle beads along the sandstone eaves of the Grand Lodge four days after your Confirmation toast. Your newly minted bronze Wayfinders hang warm against your cloaks as early-shift initiates hurry beneath waxed umbrellas across the courtyard.\n\nAt dawn, a folded slate-blue slip bearing Archivist Tessa Vane’s personal wax stamp arrived at your quarters: *“Come to the Archive Steps before the second bell. Quiet commission—bring a lantern and dry boots.”* Set your squad’s PF2e exploration activities and inspect the morning courtyard before speaking with Tessa.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Inspect at least 1 courtyard landmark before meeting Archivist Tessa Vane on the Archive Steps.',
      derivedFlags: [
        { requiresAll: ['s2_second_ink_dispatch'], setsFlag: 'starstone_lodge_mole_suspected' },
        { requiresAll: ['valsin_worry_spotted'], setsFlag: 'starstone_lodge_mole_suspected' },
        { requiresAll: ['korvyn_traded_truth'], setsFlag: 'starstone_lodge_mole_suspected' },
        { requiresAll: ['s2_noticed_watch_bulletin'], setsFlag: 's1_lira_bond_known' },
        { requiresAll: ['choice:s1_dt_dalen:asked_about_lira'], setsFlag: 's1_lira_bond_known' },
      ],
      hotspots: [
        {
          id: 'hs-s2-notice-board',
          alternateLore: { names: ["Absalom","Pathfinder Society"], dc: 13 },
          label: 'Scan the Morning Lodge Dispatch Board',
          description:
            'Rain-speckled parchment postings from the Six Factions, Absalom Harbor Watch bulletins, and a freshly pinned missing-courier notice.',
          skill: 'society',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 's2_noticed_watch_bulletin',
          outcomes: {
            criticalSuccess:
              'Tucked beneath a routine Puddles drainage notice, you spot a Watch ledger entry: three dockside debt-bonds were quietly purchased overnight by an unnamed clerk paying in clipped Alkenstar silver—and Grand Archive runner Milo Fenwick was last seen asking about those exact same bonds.',
            success:
              'A small ink note pinned at the bottom reports a Grand Archive courier overdue since midnight near the Foreign Quarter border.',
            failure:
              'Mostly routine notices: escort requests to Otari, salt-damaged scrolls needing transcription, and a reminder from Marcos Farabellus to oil your weapons in wet weather.',
            criticalFailure:
              'You read a smudged notice and become convinced the overdue courier was reassigned to the docks in Diobel last week.',
          },
        },
        {
          id: 'hs-s2-wayfinder-drizzle',
          label: 'Identify the Wayfinder Resonance Near the Astrolabe Basin',
          description:
            'Rain ripples across the courtyard fountain while the rotating brass rings hum faintly in the damp air. Your Wayfinder responds to a magical resonance; examine its properties.',
          checkAction: 'identify-magic',
          skill: 'arcana',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 's2_seed_harmonic_lens',
          noticesSeedId: 'seed-prec-harmonic-lens',
          outcomes: {
            criticalSuccess:
              'For three crisp heartbeats, your Wayfinder needles swing southwest—away from Siege Tower Seven and straight toward the earthquake-ruined Precipice Quarter! Someone is resonating an Azlanti astrolabe chart inside Absalom’s own walls.',
            success:
              'You identify the same magical resonance, now drawing the Wayfinder needle southwest toward the Precipice Quarter before it settles back to north.',
            failure:
              'Rainwater beads cleanly off the polished bronze casing; the compass points steadily north.',
            criticalFailure:
              'The brass housing feels cold—you assume damp sea air simply dulls Wayfinder enchantments.',
          },
        },
        {
          id: 'hs-s2-bramble-pack',
          label: 'Grab Wet-Weather Gear from Quartermaster Bramble',
          description:
            'The halfling quartermaster is sheltering under a waxed awning sorting oilcloth lantern hoods and alchemical vials. Ask him for a spare wet-weather kit.',
          checkAction: 'request',
          skill: 'diplomacy',
          dc: 14,
          setFlagOnSuccess: 's2_bramble_lantern_kit',
          lootFound: {
            name: 'Minor Healing Potion',
            gpValue: 4,
            description: 'Complimentary damp-weather field draught from Quartermaster Bramble (1d8 HP).',
          },
          outcomes: {
            criticalSuccess:
              'Bramble grins beneath his oversized rain-hat: “Confirmed agents already! If Tessa’s sending you into the Precipice, take a dry-wick lantern oil flask and a fresh healing draught on the house—and watch the cellar joists.”',
            success:
              'Bramble reminds you to keep your Adventurer’s Kit dry and hands over extra lantern oil and a Minor Healing Potion with a cheerful salute.',
            failure:
              'Bramble is elbow-deep in wet field kits and waves you onward with a “Keep your powder dry!”',
          },
        },
        {
          id: 'hs-s2-second-ink',
          alternateLore: { names: ['Pathfinder Society', 'Accounting', 'Underworld'], dc: 14 },
          label: 'Audit the Archive Courier Dispatch Log (Blue-Iron Ink)',
          description:
            'Inspect the rain-spotted courier sign-out slip pinned beside the Archive portico for irregularities in who routed Milo Fenwick—and your Confirmation writ.',
          skill: 'society',
          dc: 16,
          isSecret: true,
          setFlagOnSuccess: 's2_second_ink_dispatch',
          noticesSeedId: 'seed-s2-second-ink-mole',
          outcomes: {
            criticalSuccess:
              'Beneath Tessa’s slate-blue wax sits a second, fainter counter-initial in rare blue-iron ink: “V.M.”—the exact same clerk’s mark stamped on the back of your Siege Tower Seven Confirmation writ and on a Puddles debt transfer paid to bronze-ringed broker Oszkar Venn!',
            success:
              'You spot an unusual blue-iron ink counter-initial—“V.M.”—quietly stamped beside both Milo Fenwick’s missing route and your own Confirmation dispatch.',
            failure:
              'The ink has bled slightly in the morning drizzle, though Milo’s hurried departure time before midnight is plain enough.',
            criticalFailure:
              'The counter-initials look like routine Grand Archive clerical tallying from the night shift.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: mapGrandLodgeCourtyard,
        aspectRatio: '16 / 9',
        startXPct: 50,
        startYPct: 84,
        markers: [
          {
            id: 'mk-s2-dispatch',
            label: 'Morning Dispatch Board',
            subtitle: 'Lodge Notices',
            kind: 'skill_check',
            xPct: 30,
            yPct: 40,
            hotspotId: 'hs-s2-notice-board',
            eventText: 'Damp parchment notices flutter beneath the wooden awning beside the Wall of Names.',
          },
          {
            id: 'mk-s2-basin',
            label: 'Astrolabe Fountain',
            subtitle: 'Wayfinder Resonance Check',
            kind: 'skill_check',
            xPct: 50,
            yPct: 52,
            hotspotId: 'hs-s2-wayfinder-drizzle',
            eventText: 'Rain rings ripple over the rotating brass astrolabe fountain as your Wayfinders hum beneath your cloaks.',
          },
          {
            id: 'mk-s2-quartermaster',
            label: 'Quartermaster Bramble',
            subtitle: 'Field Provisions',
            kind: 'loot',
            xPct: 72,
            yPct: 62,
            hotspotId: 'hs-s2-bramble-pack',
            eventText: 'Quartermaster Bramble waves from beneath a striped oilcloth canopy.',
          },
          {
            id: 'mk-s2-tessa-steps',
            label: 'Archive Wing Steps',
            subtitle: 'Meet Archivist Tessa Vane',
            kind: 'exit',
            xPct: 50,
            yPct: 18,
            targetNodeId: 'node-s2-tessa-commission',
            eventText: 'Archivist Tessa Vane stands beneath the vaulted sandstone portico, turning a damp brass key between ink-stained fingers.',
          },
        ],
      },
      nextNodeId: 'node-s2-tessa-commission',
      nextLabel: 'Meet Archivist Tessa Vane',
    },

    'node-s2-tessa-commission': {
      id: 'node-s2-tessa-commission',
      type: 'conversation',
      title: 'A Quiet Commission from the Grand Archive',
      location: 'Grand Archive Reading Porch · Absalom',
      backdropUrl: grandLodgeHero,
      npcId: 'npc-tessa-vane',
      introNarration:
        'Archivist Tessa Vane steps out from the shadowed colonnade of the Archive Wing, dark hair pinned up with two brass styluses and rain darkening the hem of her slate-blue coat. She glances once toward Skyreach’s upper windows before lowering her voice.',
      startTurnId: 'turn-opening',
      returnNodeId: 'node-s2-prec-hub',
      nextNodeId: 'node-s2-prec-hub',
      turns: {
        'turn-opening': {
          id: 'turn-opening',
          speakerName: 'Archivist Tessa Vane',
          speakerRole: 'Grand Archive Specialist',
          text:
            '“Thank you for coming quickly—and quietly. Last night one of my junior Archive couriers, a sharp lad named Milo Fenwick, vanished between the Vault of Scrolls and the Foreign Quarter. Worse, he was carrying a sealed tube of First Age astrolabe rubbings we pulled after your Confirmation. His last chalk-mark was spotted outside **The Sunken Lantern**, a shuttered tavern on the muddy edge of the **Precipice Quarter**.”',
          options: [
            {
              id: 'opt-tessa-callback-told',
              label: '“You trusted us with Dalen’s report—tell us straight why this isn’t on Valsin’s desk.”',
              tone: 'Candid',
              requiresFlag: 'choice:s1_dalen_secret:told_tessa',
              nextTurnId: 'turn-hub',
              outcomes: {
                success:
                  'Tessa’s shoulders ease a fraction. “Because you proved last week you tell me the hard truth instead of burying it. If I log stolen First Age rubbings on the central docket right now, every clerk from here to the Aspis embassy hears about it by noon. I need four Pathfinders I actually trust to bring Milo—and those rubbings—home first.”',
              },
            },
            {
              id: 'opt-tessa-callback-kept',
              label: '“Sounds like someone’s been leaking Archive errands lately. Who else knew Milo’s route?”',
              tone: 'Guarded',
              requiresFlag: 'choice:s1_dalen_secret:kept',
              nextTurnId: 'turn-hub',
              outcomes: {
                success:
                  'Tessa’s gaze sharpens. “Only three desks in the Scrolls Wing—and that worries me more than I care to admit. After Siege Tower Seven, someone clearly has eyes on our couriers. Find Milo quietly before whoever bought his route catches up to him.”',
              },
            },
            {
              id: 'opt-tessa-sense-motive',
              label: 'Read Tessa’s posture—is she holding something back about Milo? (Perception · Secret)',
              tone: 'Observant',
              checkAction: 'sense-motive',
              timeMinutes: 1,
              dc: 16,
              isSecret: true,
              setsFlag: 's2_tessa_milo_guilt_noticed',
              nextTurnId: 'turn-hub',
              outcomes: {
                criticalSuccess:
                  'Tessa’s thumb keeps worrying a torn debt-receipt tucked inside her cuff. She suspects Milo wasn’t merely ambushed—she fears someone leveraged his family’s debts to make him hand over the folio, and she wants to save him before the Society charges him with theft.',
                success:
                  'Beneath her brisk professionalism, Tessa is genuinely worried that Milo got himself tangled in debt-collectors and didn’t dare ask the Lodge for help.',
                failure:
                  'Tessa looks tired and intensely focused on recovering the stolen First Age rubbings before dawn.',
                criticalFailure:
                  'Her clipped tone convinces you she is mostly afraid Master Kreighton Shaine will scold her for sloppy archive inventory.',
              },
            },
            {
              id: 'opt-tessa-direct',
              label: '“Give us the details on Milo, the rubbings, and the Precipice Quarter.”',
              tone: 'Focused',
              nextTurnId: 'turn-hub',
              outcomes: {
                success:
                  'Tessa nods crisply and lays a damp slate-chalk map across the stone balustrade.',
              },
            },
          ],
        },
        'turn-hub': {
          id: 'turn-hub',
          speakerName: 'Archivist Tessa Vane',
          speakerRole: 'Grand Archive Specialist',
          text:
            '“Ask what you need, then head into the Foreign and Precipice Quarters before night settles in. Remember: half of the Precipice sank into the mud during the Quake of ’98, and old Chelish cellars down there don’t stay empty—or quiet.”',
          isTopicHub: true,
          hubPrompt: 'Ask Tessa about the commission, then set your terms to depart.',
          options: [
            {
              id: 'opt-tessa-topic-rubbings',
              label: '“What is actually on those First Age astrolabe rubbings?”',
              topicTag: 'Rubbings',
              stayOnTurn: true,
              outcomes: {
                success:
                  '“Harmonic triangulation rings copied from pre-Earthfall bronze plates,” Tessa says quietly. “Cross-referenced with your Tower Seven notes, they map how the old Starstone beacons talk to each other across the Isle of Kortos. In the wrong hands, they’re a treasure map to every dormant relay on the island.”',
              },
            },
            {
              id: 'opt-tessa-topic-milo',
              label: '“Tell us about Milo Fenwick—would he run, or was he taken?”',
              topicTag: 'Milo',
              stayOnTurn: true,
              outcomes: {
                success:
                  '“Milo’s nineteen, quick on his feet, and fiercely loyal to his younger brother down in the Puddles,” Tessa murmurs. “If he stepped off-route toward the Sunken Lantern, somebody had a lever on him. Bring him back breathing—please.”',
              },
            },
            {
              id: 'opt-tessa-topic-korvyn',
              label: '“Could this tie back to Factor Korvyn’s split-astrolabe buyer?”',
              topicTag: 'Continuity',
              requiresAnyFlag: ['korvyn_interrogated', 'korvyn_released', 'seed_noticed_astrolabe'],
              stayOnTurn: true,
              setsFlag: 's2_linked_to_astrolabe',
              outcomes: {
                success:
                  'Tessa exhales slowly. “That is precisely what keeps me awake. Whoever paid Korvyn in Alkenstar pyrite wanted Tower Seven’s frequency. Now a courier carrying astrolabe rubbings vanishes three nights later? That isn’t coincidence.”',
              },
            },
            {
              id: 'opt-tessa-choice-quiet',
              label: '“We’ll keep this off Valsin’s docket and bring Milo home quietly.”',
              tone: 'Loyal',
              topicTag: 'Depart',
              concludesConversation: true,
              setsFlag: 's2_accepted_quietly',
              choice: {
                id: 's2_commission_terms',
                value: 'quiet_loyalty',
                summary: 'Agreed to handle Tessa’s Precipice Quarter commission quietly off Venture-Captain Valsin’s official docket.',
                scope: 'party',
                traits: ['loyal', 'discreet'],
                note: '{pc} agreed to keep Archivist Tessa Vane’s missing-courier commission off Valsin’s official ledger.',
                dmHook: 'Tessa appreciates the discretion; Valsin may later notice the missing Archive docket entry.',
              },
              outcomes: {
                success:
                  'Tessa presses a wax-sealed Archive pass into your palm. “Thank you. Start at the Sunken Lantern, check with Sorrina if you find strange wards, and watch the sunken townhouses past the Broken Angel Fountain.”',
              },
            },
            {
              id: 'opt-tessa-choice-valsin',
              label: '“We’ll take the job—but we’re logging a sealed copy with Venture-Captain Valsin first.”',
              tone: 'Principled',
              topicTag: 'Depart',
              concludesConversation: true,
              setsFlag: 's2_logged_with_valsin',
              choice: {
                id: 's2_commission_terms',
                value: 'notify_valsin',
                summary: 'Insisted on filing a sealed report with Venture-Captain Valsin before entering the Precipice Quarter.',
                scope: 'party',
                traits: ['principled', 'by-the-book'],
                note: '{pc} insisted on logging Tessa’s private commission with Venture-Captain Valsin.',
                dmHook: 'Valsin respects the protocol and keeps a Watch reserve nearby; Tessa is more cautious about sharing unverified suspicions.',
              },
              outcomes: {
                success:
                  'Tessa’s jaw tightens for a beat, then she nods briskly. “Fair enough—‘Explore, Report, Cooperate’ cuts both ways. Seal it to Valsin’s hand only, then hurry to the Foreign Quarter before the fog thickens.”',
              },
            },
            {
              id: 'opt-tessa-choice-payment',
              label: '“Quiet work carries extra risk—we expect full Grand Archive access and hazard pay.”',
              tone: 'Pragmatic',
              topicTag: 'Depart',
              concludesConversation: true,
              setsFlag: 's2_demanded_full_access',
              choice: {
                id: 's2_commission_terms',
                value: 'disclosed',
                summary: 'Negotiated full Grand Archive disclosure and hazard stipends in exchange for taking Tessa’s quiet commission.',
                scope: 'party',
                traits: ['pragmatic', 'sharp'],
                note: '{pc} demanded full disclosure and hazard pay from Archivist Tessa Vane.',
                dmHook: 'Tessa treats the squad as shrewd professionals and grants early Archive cipher privileges in Session 3.',
              },
              outcomes: {
                success:
                  'A wry half-smile crosses Tessa’s face. “You learn fast for fresh Field Agents. Bring back the rubbings intact and I’ll sign you full Vault of Scrolls reading privileges—and twelve gold apiece out of the Archive discretionary purse.”',
              },
            },
          ],
        },
      },
    },

};
