import type { SessionNode } from '../../../types/pf2e';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.webp';
import mapGrandLodgeCourtyard from '../../../assets/images/map_grand_lodge_courtyard_1796066068002.webp';
import mapAbsalomDistrictsHub from '../../../assets/images/map_absalom_districts_hub_1796066073036.webp';

export const nodes: Record<string, SessionNode> = {
    'node-s3-evidence-room': {
      id: 'node-s3-evidence-room',
      type: 'exploration',
      title: 'Skyreach Evidence Locker & Cartography Desk',
      location: 'Grand Lodge · Skyreach Vault Annex',
      backdropUrl: grandLodgeHero,
      narration:
        'Rain hammers the tall stained-glass lancets of Skyreach. Venture-Captain Ambrus Valsin has summoned your newly promoted squad to review every scrap of evidence seized from Siege Tower Seven and House Vaelen before the midnight tide lifts in the Puddles. Inspect at least two dossiers before stepping into Valsin’s briefing.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 2,
      minHotspotsHint: 'Review at least 2 evidence dossiers before meeting Venture-Captain Valsin.',
      mapConfig: {
        mapImageUrl: mapGrandLodgeCourtyard,
        aspectRatio: '16 / 10',
        startXPct: 50,
        startYPct: 72,
        ambientHint: 'Move between Skyreach’s evidence tables and courier alcoves to cross-check your Act I clues.',
        markers: [
          {
            id: 'mk-s3-pyrite',
            label: 'Pyrite-Wax Shipping Seals',
            subtitle: 'Crafting / Society DC 18',
            kind: 'skill_check',
            xPct: 30,
            yPct: 45,
            hotspotId: 'hs-s3-pyrite-seals',
          },
          {
            id: 'mk-s3-clockwork-crate',
            label: 'Cairnlands Survey Bill',
            subtitle: 'Perception / Survival DC 18',
            kind: 'skill_check',
            xPct: 68,
            yPct: 44,
            hotspotId: 'hs-s3-cairnlands-bill',
          },
          {
            id: 'mk-s3-milo-tip',
            label: 'Milo’s Street Note',
            subtitle: 'Thievery / Diplomacy DC 17',
            kind: 'skill_check',
            xPct: 50,
            yPct: 28,
            hotspotId: 'hs-s3-milo-note',
          },
          {
            id: 'mk-s3-to-valsin',
            label: 'Valsin’s War Room',
            subtitle: 'Enter Briefing',
            kind: 'exit',
            xPct: 50,
            yPct: 86,
            targetNodeId: 'node-s3-briefing',
          },
        ],
      },
      hotspots: [
        {
          id: 'hs-s3-pyrite-seals',
          alternateLore: { names: ["Engineering","Alkenstar"], dc: 16 },
          label: 'Inspect Korvyn’s Pyrite-Wax Manifests',
          description: 'Compare the metallic pyrite dust from Siege Tower Seven against Alkenstar foundry export stamps.',
          skill: 'crafting',
          dc: 18,
          setFlagOnSuccess: 's3_alkenstar_broker_traced',
          noticesSeedId: 'seed-s3-alkenstar-broker',
          outcomes: {
            criticalSuccess:
              'You match the exact copper-pyrite alloy ratio to a private lens foundry in Absalom’s Clockwork Quarter—funded directly by an Alkenstar credit house!',
            success:
              'The pyrite wax matches smelting slag from Alkenstar’s Gunworks, channeled through a Clockwork Quarter workshop.',
            failure:
              'The wax is smudged by harbor brine, though the Puddles Transfer House Four wharf code remains legible.',
          },
        },
        {
          id: 'hs-s3-cairnlands-bill',
          alternateLore: { names: ["Mercantile","Accounting","Cairnlands"], dc: 16 },
          label: 'Cross-Check Outbound Cairnlands Freight',
          description: 'Decipher the numerical accounting marks in a smudged charcoal tally of six brass-tipped stakes shipped through the North Gate.',
          checkAction: 'decipher-writing-numerical',
          isSecret: true,
          skill: 'society',
          dc: 18,
          setFlagOnSuccess: 's3_cairnlands_stakes_spotted',
          noticesSeedId: 'seed-s3-cairnlands-stakes',
          outcomes: {
            criticalSuccess:
              'You spot Dalen Korr’s sector numbers penciled in the margin—six harmonic brass survey stakes were hauled up the Northern Watch-Road two nights ago!',
            success:
              'You confirm a side shipment of heavy brass survey stakes left the Puddles headed north into the Cairnlands.',
            failure:
              'The wagon receipt is torn in half, leaving only a northbound toll stamp.',
          },
        },
        {
          id: 'hs-s3-milo-note',
          label: 'Check the Courier Drop-Box',
          description: 'Retrieve a folded cipher slip left by Puddles informants—or Courier Milo Fenwick if you spared him.',
          skill: 'thievery',
          dc: 17,
          setFlagOnSuccess: 's3_milo_watch_tip',
          lootFound: {
            name: 'Spell Scroll (2nd-Rank Sound Body)',
            gpValue: 12,
            description: 'Tucked beside a wax-sealed note from Archivist Tessa Vane’s emergency kit.',
          },
          outcomes: {
            criticalSuccess:
              'Inside sits a crisp shift-change schedule for the Clockwork Quarter workshop plus an emergency Sound Body scroll!',
            success:
              'You slip open the hidden latch and recover shift timings for the Aspis foundry guards plus a handy scroll.',
            failure:
              'The box holds only a hurried chalk sketch of Transfer House Four’s pier pilings.',
          },
        },
      ],
      nextNodeId: 'node-s3-briefing',
      nextLabel: 'Report to Venture-Captain Valsin',
    },

    'node-s3-briefing': {
      id: 'node-s3-briefing',
      type: 'conversation',
      title: 'Raid Writ: Transfer House Four',
      location: 'Grand Lodge · Venture-Captain’s Study',
      backdropUrl: grandLodgeHero,
      npcId: 'npc-ambrus-valsin',
      introNarration:
        'Venture-Captain Ambrus Valsin stands behind a walnut desk spread with harbor charts of the Puddles. Beside him, Archivist Tessa Vane taps a scarlet wax pin onto Wharf Four.',
      startTurnId: 'turn-s3-open',
      turns: {
        'turn-s3-open': {
          id: 'turn-s3-open',
          speakerName: 'Venture-Captain Ambrus Valsin',
          speakerRole: 'Chamberlain of the Grand Lodge',
          text:
            '“Pathfinders. Thanks to your fieldwork at Siege Tower Seven and House Vaelen, we finally have the Aspis Consortium’s neck in a noose. Their pyrite-sealed shipping ledger sits inside Transfer House Four in the Puddles—and word says an Alkenstar syndicate overseer named Vexen plans to burn it before midnight tide. How are we playing this raid?”',
          isTopicHub: true,
          hubPrompt: 'Discuss operational angles with Valsin and Tessa, then finalize your raid approach.',
          options: [
            {
              id: 'opt-s3-valsin-bonds',
              label: 'Invoke the Puddles debt-ledger we turned over after House Vaelen (Request Watch Warrant)',
              topicTag: 'Continuity',
              requiresFlag: 's2_bonds_to_valsin',
              stayOnTurn: true,
              setsFlag: 's3_watch_warrant',
              outcomes: {
                success:
                  'Valsin produces a stamped Harbor Watch writ with a grim smile. “Already signed. Watch lanterns will pin their river boats down—giving you clean Initiative on the pier!”',
              },
            },
            {
              id: 'opt-s3-valsin-burned',
              label: 'Acknowledge we burned the debt-bonds—ask how Puddles dockfolk are reacting',
              topicTag: 'Continuity',
              requiresFlag: 's2_bonds_burned',
              stayOnTurn: true,
              setsFlag: 's3_guard_bribed',
              outcomes: {
                success:
                  'Valsin exhales through his nose, then chuckles softly. “Without those bonds, the Watch won’t touch Transfer House Four—but half the Puddles dockhands owe you a favor. One already promised to unlatch the warehouse rear shutter tonight.”',
              },
            },
            {
              id: 'opt-s3-valsin-korvyn',
              label: 'Ask what Factor Korvyn revealed under Lodge questioning',
              topicTag: 'Intel',
              requiresFlag: 'choice:s1_korvyn_fate:society',
              stayOnTurn: true,
              setsFlag: 's3_foundry_blueprints',
              outcomes: {
                success:
                  '“Korvyn cracked when we showed him the split-astrolabe rubbings,” Valsin murmurs. “He sketched the seam weaknesses on Vexen’s Alkenstar clockwork guards—your squad can bypass their armored plating.”',
              },
            },
            {
              id: 'opt-s3-lira-canal-manifest',
              label: 'Cross-check Lira Korr’s sluice timetable (or Korvyn’s berth tag) against Transfer House Four’s canal lock',
              topicTag: 'Secret Route',
              requiresAnyFlag: ['s2_lira_bond_voided', 'choice:s1_korvyn_fate:released'],
              stayOnTurn: true,
              setsFlag: 's3_canal_barge_manifest',
              outcomes: {
                success:
                  'Tessa’s eyes widen as you overlay the hidden Puddles sluice timings onto Valsin’s wharf chart. “If Lira—or your canal tip—drops the midnight tide-gate behind Transfer House Four, Vexen’s escape barge gets boxed into the lock! You can hijack the ledger barge directly instead of fighting through the main warehouse floor!”',
              },
            },
            {
              id: 'opt-s3-second-ink-audit',
              label: 'Show Valsin the blue-iron “V.M.” counter-initial and demand the Skyreach night-clerk roster (Society)',
              topicTag: 'Mole Hunt',
              requiresAnyFlag: ['starstone_lodge_mole_suspected', 's2_second_ink_dispatch'],
              skill: 'society',
              dc: 18,
              stayOnTurn: true,
              setsFlag: 's3_mole_cipher_ledger',
              outcomes: {
                criticalSuccess:
                  'Valsin’s knuckles whiten around his pen as you match the blue-iron flourishes to a single Skyreach dispatch clerk: **Veren Maelis**—currently on courier rotation to Escadar’s naval semaphore office! “Say nothing in the hallways,” Valsin murmurs. “Get me hard proof from Vexen or Escadar, and we end this leak forever.”',
                success:
                  'Comparing the blue-iron counter-initial against Skyreach’s clerical rolls narrows the Lodge leak to **Clerk-Scrivener Veren Maelis**—who stamped your Confirmation writ and recently requested transfer papers near Escadar.',
                failure:
                  'Several Skyreach clerks share the surname initial “M.”—you’ll need to check Tessa’s Archive cipher desk or Vexen’s vault ledger to nail down the full name.',
              },
            },
            {
              id: 'opt-s3-valsin-diplomacy',
              label: 'Press Valsin for a Harbor Watch contingency warrant anyway',
              topicTag: 'Tactics',
              checkAction: 'request',
              skill: 'diplomacy',
              dc: 18,
              stayOnTurn: true,
              setsFlag: 's3_watch_warrant',
              outcomes: {
                criticalSuccess:
                  'Your crisp operational briefing convinces Valsin to call in a personal marker with the Puddles Watch—securing signal-flare cover for your pier approach!',
                success:
                  'Valsin pens a quick sealed harbor writ that will rattle Aspis lookouts once the raid begins.',
                failure:
                  '“The Watch won’t wade into the Puddles at midnight without signed extortion bonds,” Valsin says firmly. “You’ll have to rely on Pathfinder steel and street smarts.”',
              },
            },
            {
              id: 'opt-s3-valsin-deploy',
              label: '“We have our orders. Let’s stage our infiltration plan and hit Wharf Four before midnight tide.”',
              tone: 'Decisive',
              concludesConversation: true,
              choice: {
                id: 's3_raid_doctrine',
                value: 'methodical_prep',
                summary: 'Committed to a coordinated Puddles heist against Overseer Vexen’s Transfer House Four.',
                scope: 'party',
                traits: ['tactical', 'thorough'],
              },
              outcomes: {
                success:
                  'Valsin claps a heavy hand on the map table. “Stage your infiltration, hit any side target you need, and slip into Transfer House Four before Vexen burns that ledger!”',
              },
            },
          ],
        },
      },
      returnNodeId: 'node-s3-heist-staging',
      nextNodeId: 'node-s3-heist-staging',
    },

    'node-s3-heist-staging': {
      id: 'node-s3-heist-staging',
      type: 'exploration',
      title: 'Heist Blueprint Table: Operation Midnight Tide',
      location: 'Absalom · Hidden Puddles Staging Loft',
      backdropUrl: mapAbsalomDistrictsHub,
      narration:
        'Lanterns burn low inside a rain-lashed loft overlooking the flooded canals of the Puddles. Rather than wasting the night chasing rumors across town, your squad has mapped a direct **Timed Infiltration** into **Transfer House Four** before midnight high tide.\n\nOptionally run a pre-heist side strike (raid the Clockwork Quarter Foundry, flip Soggy Capstan informants, or decode Tessa’s pyrite cipher) using the map pins below—or review the local canal tide and shrine notes right here and launch **Operation Midnight Tide** immediately!',
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Midnight tide lifts in two hours — take 10-minute rests while staging, no overnight sleep.',
      minHotspotsRequired: 1,
      minHotspotsHint: 'Check at least 1 staging intel point before launching Operation Midnight Tide.',
      hotspots: [
        {
          id: 'hs-s3-tide-timing',
          label: 'Gauge the Midnight Brackish Flood Tide',
          description: 'Study the storm-drain waterlines and floating river weed to predict when the pilings beneath Wharf Four will silence footsteps.',
          skill: 'nature',
          dc: 17,
          setFlagOnSuccess: 's3_tide_window_mapped',
          outcomes: {
            criticalSuccess:
              'You time the slack-tide surge to the exact quarter-hour—the roaring sluice-water will mask your entry into Wharf Four cleanly!',
            success:
              'You chart the quietest flood-channel eddy beneath Transfer House Four’s timber pilings.',
            failure:
              'Gusting coastal rain churns the canal surface, making exact slack-tide timing guesswork.',
          },
        },
        {
          id: 'hs-s3-harbor-shrine',
          label: 'Identify the Sunken Abadar & Gozreh Wharf Wards',
          description: 'Old copper prayer-plaques hammered into the flooded bridge pilings still resonate faintly against illicit Aspis charms. Identify the active divine wards.',
          checkAction: 'identify-magic',
          skill: 'religion',
          dc: 18,
          isSecret: true,
          setFlagOnSuccess: 's3_shrine_ward_noted',
          outcomes: {
            criticalSuccess:
              'You recognize how old Puddles tide-wards short out pyrite alarm bells along the south seawall—a priceless edge during the infiltration!',
            success:
              'You identify a magical boundary ward protecting the sacred stones separating harbor watch jurisdiction from Aspis smuggling slips.',
            failure:
              'Salt moss has worn the old inscriptions nearly smooth.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: mapAbsalomDistrictsHub,
        aspectRatio: '16 / 10',
        startXPct: 48,
        startYPct: 46,
        ambientHint: 'Run optional pre-heist side ops on the map or launch the Timed Infiltration of Transfer House Four directly.',
        markers: [
          {
            id: 'mk-s3-stage-tide',
            label: 'Canal Tide-Markings',
            subtitle: 'Nature DC 17 · Flood Window',
            kind: 'skill_check',
            xPct: 38,
            yPct: 58,
            hotspotId: 'hs-s3-tide-timing',
          },
          {
            id: 'mk-s3-stage-shrine',
            label: 'Sunken Wharf Shrine',
            subtitle: 'Religion DC 18 · Ward Notes',
            kind: 'skill_check',
            xPct: 56,
            yPct: 58,
            hotspotId: 'hs-s3-harbor-shrine',
          },
          {
            id: 'mk-s3-lead-foundry',
            label: 'Pyrite Lens Foundry (Side Raid)',
            subtitle: 'Clockwork Quarter · Solo Mini-Boss (80 XP)',
            kind: 'exit',
            xPct: 68,
            yPct: 30,
            targetNodeId: 'node-s3-foundry-combat',
          },
          {
            id: 'mk-s3-lead-influence',
            label: 'Soggy Capstan Tavern (Informants)',
            subtitle: 'Puddles Docks · Influence',
            kind: 'exit',
            xPct: 26,
            yPct: 64,
            targetNodeId: 'node-s3-dock-influence',
          },
          {
            id: 'mk-s3-lead-archive',
            label: 'Archive Cipher Desk (Research)',
            subtitle: 'Grand Lodge · Investigation',
            kind: 'exit',
            xPct: 36,
            yPct: 24,
            targetNodeId: 'node-s3-archive-cipher',
          },
          {
            id: 'mk-s3-launch-heist',
            label: 'Launch Operation Midnight Tide',
            subtitle: 'Timed Infiltration Heist · Wharf Four',
            kind: 'climax',
            xPct: 76,
            yPct: 74,
            targetNodeId: 'node-s3-heist-infiltration',
          },
        ],
      },
      nextNodeId: 'node-s3-heist-infiltration',
      nextLabel: 'Launch Operation Midnight Tide (Timed Infiltration)',
    },

};
