import type { SessionNode } from '../../../types/pf2e';
import sunkenVaultMap from '../../../assets/images/sunken_vault_battlemap_1796053627331.jpg';
import mapCairnlandsTowerSeven from '../../../assets/images/map_cairnlands_tower_seven_1796066072152.jpg';
import { VAULT_CLIMAX_ENCOUNTER, PUDDLES_DOCKS_ENCOUNTER, CAIRNLANDS_CAUSEWAY_ENCOUNTER, AZLANTI_SANCTUM_ENCOUNTER } from './sessionOneEncounters';

export const nodes: Record<string, SessionNode> = {
    'node-cairnlands-approach': {
      id: 'node-cairnlands-approach',
      type: 'exploration',
      title: 'Siege Tower Seven Outer Ruins',
      location: 'Siege Tower Seven, The Cairnlands',
      backdropUrl: sunkenVaultMap,
      narration:
        'Beyond the causeway, ivy-choked Siege Tower Seven looms against the twilight sky. Fresh iron pry-marks scar an ancient Azlanti hatchway set into the cellar foundation, and rhythmic metallic clangs echo up through the stone—accompanied by a low, vibrating hum that makes every Wayfinder on your belts shiver softly. Use 10-Minute Recovery if needed, scout the perimeter carefully (sweeping the shadowed walls may reveal hidden approaches), and then descend into the cellar.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Investigate the wagon ruts or search the outer perimeter around Siege Tower Seven before descending.',
      hotspots: [
        {
          id: 'hs-tower-tracks',
          alternateLore: { names: ["Cairnlands","Scouting"], dc: 13 },
          label: 'Read the Bootprints & Wagon Ruts',
          description: 'Assess how many intruders went down into Tower Seven’s cellar.',
          skill: 'survival',
          dc: 14,
          isSecret: true,
          setFlagOnSuccess: 'cairn_tracks_read',
          outcomes: {
            criticalSuccess:
              'Heavy Aspis iron-shod boots descended in two waves—the first crew guards the upper antechamber while their Factor dragged a brass relay cradle deeper down!',
            success:
              'Fresh Aspis bootprints lead down the main stair, with dropped crossbow bolts and scorched oil rags near the threshold.',
            failure:
              'Dry Cairnlands dust makes it hard to tell how many boots crossed the threshold.',
            criticalFailure:
              'The tracks look weeks old—this vault may already be completely deserted.',
          },
        },
        {
          id: 'hs-vent-grate',
          exclusiveGroup: 's1-vent-approach',
          label: 'Inspect the Overgrown Masonry Vent',
          description: 'Examine the rusted iron grate choked with briars along the western wall.',
          skill: 'stealth',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 'secret_stair_discovered',
          outcomes: {
            criticalSuccess:
              'You slip aside a rusted grate leading straight onto the vault’s shadowed rim—your squad can catch the Aspis cell Off-Guard on Round 1!',
            success:
              'A narrow drainage chute lets your scouts creep close unseen, catching foes Off-Guard on Round 1.',
            failure:
              'Only collapsed rubble blocks the side vents—the main stair is your way in.',
            criticalFailure:
              'A loose stone tumbles loudly down the shaft; hopefully the ringing hammer blows below drowned it out.',
          },
        },
        {
          id: 'hs-s1-vent-magic',
          exclusiveGroup: 's1-vent-approach',
          label: 'Work the Rusted Vent Silently with Grease, Pest Form, or Vanishing Tracks',
          description: 'Slick the seized iron hinges, scout the narrow chute in tiny beast form, or veil your footing along the western wall.',
          utilitySpell: { names: ['Grease', 'Pest Form', 'Vanishing Tracks'], minRank: 1, minutes: 1 },
          setFlagOnSuccess: 'secret_stair_discovered',
          outcomes: {
            success:
              'The rusted drainage vent yields without a scrape, giving your squad a silent overlook onto the cellar rim—catching the Aspis vanguard Off-Guard on Round 1!',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: mapCairnlandsTowerSeven,
        aspectRatio: '16 / 9',
        startXPct: 47,
        startYPct: 89,
        ambientHint: '',
        markers: [
          {
            id: 'mk-cairn-tracks',
            label: 'Muddy Wagon Ruts & Bootprints',
            subtitle: 'Approach Causeway',
            kind: 'skill_check',
            xPct: 49,
            yPct: 72,
            hotspotId: 'hs-tower-tracks',
          },
          {
            id: 'mk-cairn-vent',
            label: 'Overgrown Masonry Vent Grate',
            subtitle: 'Hidden Side Approach · Western Wall',
            kind: 'skill_check',
            xPct: 15,
            yPct: 28,
            hiddenByDefault: true,
            hiddenUntilAnyFlag: ['cairn_tracks_read', 'cairn_campfire_intel'],
            discoverRadiusPct: 17,
            discoveryNote: 'Tucked beneath the briars along the western ruin wall, a rusted iron drainage vent overlooks the cellar rim.',
            hotspotId: 'hs-vent-grate',
          },
          {
            id: 'mk-cairn-waystone',
            label: 'Sunken Azlanti Waystone',
            subtitle: 'Hidden Relic · Southwest Weeds',
            kind: 'event',
            xPct: 18,
            yPct: 78,
            hiddenByDefault: true,
            hiddenUntilAnyFlag: ['seed_noticed_hum'],
            discoverRadiusPct: 16,
            discoveryNote: 'A mossy First Age boundary stone pulses softly in answer to your squad’s bronze Wayfinders.',
            eventText:
              'Half-swallowed by Cairnlands heather stands an octagonal Azlanti mile-marker etched with star-charts that still hum with faint harmonic energy.',
            inlineDialogue: {
              greeting:
                'A small recessed socket in the pillar matches the exact diameter of a Pathfinder Wayfinder.',
              options: [
                {
                  id: 'waystone-attune',
                  topicTag: 'Resonance Ward',
                  stayOnTurn: true,
                  label: 'Press your Wayfinder into the star-socket to draw out the dormant ward',
                  skill: 'arcana',
                  dc: 14,
                  setsFlag: 'valsin_impressed',
                  lootFound: {
                    name: 'Scroll of Heal (Rank 1)',
                    gpValue: 4,
                    description: 'Preserved inside a watertight brass cylinder beneath the Azlanti mile-marker.',
                  },
                  outcomes: {
                    criticalSuccess:
                      'Azure starlight ripples through your squad’s Wayfinders with an unmistakable protective blessing—and a hidden base compartment clicks open, revealing an untouched Scroll of Heal!',
                    success:
                      'The star-socket chimes softly, bolstering your squad’s resolve and releasing a sealed Scroll of Heal from its base.',
                    failure:
                      'The ancient runes flare dimly and fade—too much salt wind has eroded the outer channel.',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-cairn-campfire',
            label: 'Smoldering Aspis Campfire',
            subtitle: 'Smuggler Watch Camp',
            kind: 'event',
            xPct: 87,
            yPct: 78,
            eventText:
              'A ring of blackened stones still curls with thin woodsmoke beside hastily dropped bedrolls and banded supply crates—the Aspis crew descended into the vault only minutes ago.',
            inlineDialogue: {
              greeting:
                'Beside the warm embers lie a half-burned watch parchment and an unlatched leather courier pack.',
              options: [
                {
                  id: 'camp-search-pack',
                  topicTag: 'Search Supplies',
                  stayOnTurn: true,
                  label: 'Rummage through the abandoned Aspis supply pack',
                  lootFound: {
                    name: 'Lesser Smokestick',
                    gpValue: 3,
                    description: 'Creates a 5-ft burst of concealing smoke (recovered from the Aspis watch camp).',
                  },
                  outcomes: {
                    success:
                      'Tucked beneath spare lantern wicks and dried rations you recover an unused Lesser Smokestick!',
                  },
                },
                {
                  id: 'camp-read-tally',
                  topicTag: 'Inspect',
                  stayOnTurn: true,
                  label: 'Examine the charred shift tally and ash ring beside the firepit',
                  skill: 'survival',
                  dc: 14,
                  isSecret: true,
                  setsFlag: 'cairn_campfire_intel',
                  outcomes: {
                    criticalSuccess:
                      'The surviving lines warn: “Watch the central brass guardian’s steam vent—its halberd reaches far across the circular stone dais! Factor Korvyn is already prepping the lower Sanctum.”',
                    success:
                      'You make out a hasty scribbled warning about the clockwork guardian’s long halberd reach and steam vents.',
                    failure:
                      'Only singed supply counts for rope, crowbars, and lamp oil remain legible.',
                    criticalFailure:
                      'The charred note appears to claim all ancient guardians inside Tower Seven have already been safely dismantled.',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-cairn-banners',
            label: 'Tattered Chelish Siege Standards',
            subtitle: 'Eastern Battlement',
            kind: 'event',
            xPct: 84,
            yPct: 27,
            eventText:
              'Ragged crimson standards hang limp along the shattered eastern battlement—relics of an ancient failed siege against Absalom’s impenetrable walls.',
            inlineDialogue: {
              greeting:
                'As your squad approaches the weathered battlements, the wind carries a faint harmonic thrum straight up from the bedrock beneath the tower.',
              options: [
                {
                  id: 'banner-history',
                  topicTag: 'Wayfinder Resonance',
                  stayOnTurn: true,
                  label: 'Hold your Wayfinder against the humming battlement stone',
                  skill: 'nature',
                  dc: 14,
                  isSecret: true,
                  setsFlag: 'seed_noticed_hum',
                  noticesSeedId: 'seed-starstone-hum',
                  outcomes: {
                    criticalSuccess:
                      'Your Wayfinder vibrates like a struck tuning fork—this tower’s foundations were quarried directly atop an Azlanti ley-conduit connected to the Starstone itself!',
                    success:
                      'The compass needle locks dead-center on the hatchway inside Tower Seven, echoing a distant subterranean chime.',
                    failure:
                      'The breeze rattles the tattered cloth; if magic lingers here, it lies deeper underground.',
                    criticalFailure:
                      'The vibration feels like harmless wind resonance whistling through cracked Chelish masonry.',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-cairn-hatch',
            label: 'Pried-Open Azlanti Hatchway',
            subtitle: 'Descend into the Tower Seven Cellar (Act III)',
            kind: 'climax',
            xPct: 55,
            yPct: 26,
            targetNodeId: 'node-tower-cellar-conv',
            eventText:
              'Warm amber lantern light spills up through the pried brass hatch inside the circular ruin. Clanking clockwork gears and crisp Aspis commands echo from the cellar below—descend when ready!',
          },
        ],
      },
      nextNodeId: 'node-tower-cellar-conv',
      nextLabel: 'Descend into the Tower Seven Cellar (Act III)',
    },

    'node-tower-cellar-conv': {
      id: 'node-tower-cellar-conv',
      type: 'conversation',
      title: 'Act III · Threshold of the Sunken Vault',
      location: 'Upper Antechamber Stair, Siege Tower Seven',
      backdropUrl: sunkenVaultMap,
      introNarration:
        'Descending the spiral stair beneath the pried brass hatch, you emerge onto an arched stone landing overlooking the Sunken Starstone Antechamber. Below, four iron wall sconces flicker across a circular runic dais where a caustic cistern ooze surges up from the flooded drains beside an armed Aspis crew. At the far doorway stands a sleek man in a burgundy coat pinned with a brass serpent—Factor Korvyn—barking final orders to his vanguard before slipping deeper into the Sanctum.',
      startTurnId: 'cellar-1',
      returnNodeId: 'node-vault-combat',
      nextNodeId: 'node-vault-combat',
      turns: {
        'cellar-1': {
          id: 'cellar-1',
          speakerName: 'Factor Korvyn',
          speakerRole: 'Aspis Consortium Field Overseer',
          isTopicHub: true,
          hubPrompt: 'Press Korvyn for answers or rattle his crew before the Antechamber battle begins.',
          text: '“Well, well—Valsin’s fresh initiates made it past my roadblock. Impressive! Sadly, you’re an hour too late. The upper chamber is already crawling, and the real prize lies in the Calibration Sanctum below. Stay up here and entertain my vanguard while I finish harvesting the core!”',
          options: [
            {
              id: 'cellar-ask-astrolabe',
              topicTag: 'Interrogate',
              stayOnTurn: true,
              label: '“Who hired the Aspis Consortium—and what does the Split Brass Astrolabe mean?”',
              tone: 'Sharp',
              outcomes: {
                success:
                  'Korvyn’s smooth smirk twitches for half a heartbeat. “My, my—someone’s been snooping around the Wall of Names. Let’s just say our client in the Mana Wastes pays twice what the Grand Lodge offers, and they don’t bury First Age wonders in dusty basements.”',
              },
            },
            {
              id: 'cellar-rattle-crew',
              topicTag: 'Undermine Morale',
              stayOnTurn: true,
              label: 'Call out that Korvyn is leaving his own crew behind as bait beside a caustic cistern ooze!',
              tone: 'Persuasive',
              skill: 'intimidation',
              dc: 15,
              setsFlag: 'korvyn_morale_shaken',
              outcomes: {
                criticalSuccess:
                  'The Aspis crossbowman and duelist trade uneasy glances as Korvyn steps backward through the inner arch—you have fractured their trust in their overseer!',
                success:
                  'Your sharp taunt lands; several hirelings hesitate as Korvyn slips toward the lower stair.',
                failure:
                  'Korvyn chuckles coldly. “Nice try, Pathfinders—my crew knows who signs their hazard pay.”',
              },
            },
            {
              id: 'cellar-breach',
              topicTag: 'Engage Vanguard',
              concludesConversation: true,
              label: 'Drop into the Antechamber — Break Through the Aspis Vanguard & Cistern Ooze!',
              tone: 'Heroic',
              outcomes: {
                success:
                  'Korvyn sweeps through the inner blast arch as the caustic cistern ooze surges across the flagstones and the Aspis vanguard leaps onto the raised Starstone dais!',
              },
            },
          ],
        },
      },
    },

    'node-vault-combat': {
      id: 'node-vault-combat',
      type: 'combat',
      title: 'The Sunken Starstone Antechamber',
      location: 'Upper Vault Beneath Siege Tower Seven',
      encounter: VAULT_CLIMAX_ENCOUNTER,
      victoryFlag: 'vault_relay_recovered',
      victoryNarration:
        'With a final hiss of neutralizing acid, the Sunken Vault Cistern Ooze collapses onto the circular Starstone dais and the Aspis vanguard yields. Across the northern wall, the heavy Azlanti blast doors stand cracked ajar—spilling cool azure light and a deep harmonic hum from the Calibration Gallery below. Patch your wounds with 10-Minute Recovery before pursuing Factor Korvyn!',
      noticesSeedOnVictoryId: 'seed-starstone-hum',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-inner-sanctum-explore',
    },

};
