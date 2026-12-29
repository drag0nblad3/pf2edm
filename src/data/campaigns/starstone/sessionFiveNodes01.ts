import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';

const diobelDocksMap = FUTURE_SESSION_BATTLEMAPS.diobelDocksMap;

export const nodes: Record<string, SessionNode> = {
    // 1. SEA ARRIVAL & UNDERCOVER ENTRY (Exploration, Travel Time, Exclusive Approach, Utility Spells, Underused Skills!)
    'node-s5-sea-arrival': {
      id: 'node-s5-sea-arrival',
      type: 'exploration',
      title: 'Salt-Mist Landfall: Slipping Into Diobel Harbor',
      location: 'Western Kortos Coast · Approach to Diobel Docks',
      backdropUrl: diobelDocksMap,
      travelMinutes: 240,
      allowExplorationActivityPick: true,
      narration:
        'Four hours under a brisk westerly bring Venture-Captain Calisro Benarry’s cutter "Wave-Chaser" within sight of Diobel’s timber breakwaters. Aspis harbor lookouts watch every incoming vessel from the oyster-weighing piers. Choose ONE cover approach to land unnoticed, and inspect the harbor signs before meeting Calisro below deck.',
      requiredAttemptGroups: ['s5-dock-entry'],
      minHotspotsRequired: 2,
      minHotspotsHint: 'Choose a harbor landing approach and investigate at least one coastal omen before meeting Calisro.',
      hotspots: [
        {
          id: 'hs-s5-entry-disguise',
          exclusiveGroup: 's5-dock-entry',
          label: 'Bluff the Harbor Bailiff as Pearl-Buyers (Deception)',
          description: 'Use simple merchant attire and the crew’s Chelish oyster-merchant credentials to pass as pearl-buyers while docking.',
          skill: 'deception',
          checkAction: 'impersonate-simple',
          isSecret: true,
          timeMinutes: 1,
          dc: 20,
          alternateLore: { names: ['Mercantile', 'Sailing'], dc: 18 },
          setFlagOnSuccess: 's5_dock_cover_intact',
          outcomes: {
            criticalSuccess:
              'The tallyman waves your cutter straight to a quiet private slip and mutters that the "Gilded Barnacle" shifts anchorage at midnight!',
            success:
              'Your salt-stained pearl-buyer papers pass inspection without tipping off the Aspis dock lookouts.',
            failure:
              'The bailiff stamps your docking slip grudgingly, leaving a runner eyeing your gear from the breakwater.',
          },
        },
        {
          id: 'hs-s5-entry-disguise-magic',
          exclusiveGroup: 's5-dock-entry',
          label: 'Slip Past the Harbor Bailiff with Illusory Disguise, Charm, or Mind Reading',
          description: 'Mask your party as routine Chelish pearl-buyers, warm the tallyman’s disposition, or skim his surface doubts before answering.',
          utilitySpell: { names: ['Illusory Disguise', 'Charm', 'Mind Reading'], minRank: 1, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's5_dock_cover_intact',
          outcomes: {
            success:
              'Your magic smooths right past pier scrutiny—the tallyman waves the Wave-Chaser into a quiet slip without tipping off the Aspis lookouts.',
          },
        },
        {
          id: 'hs-s5-entry-shanty',
          exclusiveGroup: 's5-dock-entry',
          label: 'Stage a Boisterous Sailors’ Chanty Diversion (Performance)',
          description: 'Lead a rollicking Kortos wharf-song from the foredeck so the bailiffs look at the singers instead of your gear crates.',
          skill: 'performance',
          dc: 20,
          alternateLore: { names: ['Sailing', 'Piracy', 'Alcohol'], dc: 18 },
          setFlagOnSuccess: 's5_dock_cover_intact',
          outcomes: {
            criticalSuccess:
              'Half the dockhands clap along while Calisro’s crew unloads your gear untouched—and a grinning oyster-shucker tips you off about the customs shed!',
            success:
              'Your tavern-ready harmonies draw every eye to the bow while your weapons slip safely ashore.',
            failure:
              'A sour chorus earns jeers from the pier, and two dock-enforcers note your faces as you step off the gangplank.',
          },
        },
        {
          id: 'hs-s5-entry-rigging',
          exclusiveGroup: 's5-dock-entry',
          label: 'Drop Overside & Balance Along the Sea-Wall Pilings (Acrobatics)',
          description: 'Vault quietly onto the barnacle-slick low-tide pilings beneath the wharf planks out of sight of the tollhouse.',
          skill: 'acrobatics',
          dc: 20,
          setFlagOnSuccess: 's5_dock_cover_intact',
          outcomes: {
            criticalSuccess:
              'You glide across the wet pilings like harbor gulls, emerging inside the wharf shadow completely unseen!',
            success:
              'Nimble footwork carries the squad ashore beneath the tollhouse without a splash.',
            failure:
              'A loose barnacle sends a clatter into the water; you make shore dry, but the pier guards stay alert.',
          },
        },
        {
          id: 'hs-s5-entry-rigging-magic',
          exclusiveGroup: 's5-dock-entry',
          label: 'Bypass the Tollhouse Pier with Invisibility, Water Walk, Water Breathing, or Levitate',
          description: 'Cross the dark harbor basin unseen, skim over the swell, swim beneath the pilings, or float cleanly onto the inner wharf.',
          utilitySpell: { names: ['Invisibility', 'Water Walk', 'Water Breathing', 'Levitate'], minRank: 2, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's5_dock_cover_intact',
          outcomes: {
            success:
              'Your spell carries the squad cleanly past the tollhouse breakwaters into the wharf shadows without drawing a single Aspis glance.',
          },
        },
        {
          id: 'hs-s5-gozreh-shrine',
          label: 'Read the Driftwood Shrine of Gozreh on the Breakwater (Religion)',
          description: 'Offer a brass obol and interpret the tide-ribbons knotted by Diobel’s pearl divers.',
          skill: 'religion',
          dc: 19,
          alternateLore: { names: ['Gozreh', 'Ocean', 'Fishing'], dc: 17 },
          setFlagOnSuccess: 's5_gozreh_omen',
          extraFlagsOnSuccess: ['s5_otari_buoy_clue'],
          noticesSeedId: 'seed-s5-otari-buoy',
          outcomes: {
            criticalSuccess:
              'The tide-ribbons warn of an unnatural harmonic undertow in Smuggler’s Cove—and tangled beneath the shrine sits a battered Pathfinder distress buoy stamped "TIDE-NEEDLE · OTARI"!',
            success:
              'Gozreh’s wind-omens steady your nerves for the night’s tide, and you spot a drifting Pathfinder distress buoy snagged near the reef stones.',
            failure:
              'Salt spray blurs the knotted charms, though the sea breeze still carries an eerie metallic hum from the cove.',
          },
        },
        {
          id: 'hs-s5-prism-hum',
          label: 'Sense the Harmonic Undertow in the Harbor Swell (Occultism)',
          description: 'Dip a brass compass needle into the harbor chop to gauge the distance and resonance of the stolen tuning prism.',
          skill: 'occultism',
          dc: 20,
          alternateLore: { names: ['Azlanti', 'Engineering'], dc: 18 },
          setFlagOnSuccess: 's5_prism_attuned',
          outcomes: {
            criticalSuccess:
              'Your compass needle vibrates at a steady fifth—confirming the prism is cracked and actively discharging sonic ripples every twelve seconds!',
            success:
              'You lock onto the tuning prism’s faint harmonic thrum drifting in from the western sea-cove.',
            failure:
              'The iron hulls in Diobel harbor scramble the compass reading.',
          },
        },
      ],
      nextNodeId: 'node-s5-calisro-briefing',
      nextLabel: 'Meet Venture-Captain Calisro Benarry Aboard the Wave-Chaser',
    },

    // 2. BRIEFING CONVERSATION WITH CALISRO BENARRY
    'node-s5-calisro-briefing': {
      id: 'node-s5-calisro-briefing',
      type: 'conversation',
      title: 'Chart-Table Briefing: The Gilded Barnacle',
      location: 'Diobel Harbor · Cabin of the Wave-Chaser',
      backdropUrl: diobelDocksMap,
      npcId: 'npc-calisro',
      introNarration:
        'Venture-Captain Calisro Benarry unrolls a salt-curled chart of Diobel’s oyster-baron docks and western limestone coves, weighting the corners with brass belaying pins.',
      startTurnId: 'turn-s5-calisro-open',
      returnNodeId: 'node-s5-wharf-hub',
      nextNodeId: 'node-s5-wharf-hub',
      restAvailability: 'full',
      restReason: 'Safe cabin aboard the Wave-Chaser — rest or adjust preparations before hitting Diobel’s wharves.',
      turns: {
        'turn-s5-calisro-open': {
          id: 'turn-s5-calisro-open',
          speakerName: 'Venture-Captain Calisro Benarry',
          speakerRole: 'Horizon Hunters Faction Leader',
          text:
            '“Welcome to Diobel, agents—where the oyster-barons outvote the town council and half the harbor lanterns signal smugglers! Your Cairnlands manifest paid off: the Aspis salvage brig Gilded Barnacle slipped into the western sea-cove at dusk to load a cracked Azlanti tuning prism before the midnight ebb. We have three bells before high slack to cut their support ashore and find their cove channel.”',
          isTopicHub: true,
          hubPrompt: 'Ask Calisro about Diobel’s factions, the salvage brig, or the Kortos coast before hitting the wharves:',
          options: [
            {
              id: 'opt-s5-cal-baron',
              label: '“Who controls the bonded customs piers here—and can she be turned?”',
              topicTag: 'Oyster-Baroness',
              stayOnTurn: true,
              outcomes: {
                success:
                  'Calisro grins wickedly. “Lady Marissa Varn, richest oyster-baron on the west wharf. She doesn’t love the Aspis Consortium—she just hates losing cargo tolls. Impress her at her Pearl-House Salon and she’ll sign a customs seal that walks you straight past the lockup guards.”',
              },
            },
            {
              id: 'opt-s5-cal-captain',
              label: '“What do we know about the brig’s captain and crew?”',
              topicTag: 'Gilded Barnacle',
              stayOnTurn: true,
              skill: 'intimidation',
              dc: 19,
              outcomes: {
                success:
                  '“Captain Merek Varnish—an ex-Chelish privateer who rules by fear, backed by a Consortium tide arcanist named Veyra. His deckhands drink at the Barnacle & Bell cantina before midnight watch; rattle them or bluff their bosun and they’ll hesitate when we swing aboard.”',
                failure:
                  '“Captain Merek Varnish commands her—fast with twin cutlasses and backed by an Aspis mage. Don’t let him pin you on the low waist while he holds the quarterdeck.”',
              },
            },
            {
              id: 'opt-s5-cal-buoy',
              label: '“We spotted a Pathfinder distress buoy stamped TIDE-NEEDLE from Otari—know her?”',
              topicTag: 'Otari Distress Buoy',
              requiresFlag: 's5_otari_buoy_clue',
              stayOnTurn: true,
              noticesSeedId: 'seed-s5-otari-buoy',
              outcomes: {
                success:
                  'Calisro’s grin fades into steel concern. “Hydrographer Corin Vance’s survey sloop! He’s carrying the only soundings of the sunken Arch of Aroden. Finish the Gilded Barnacle tonight, and we’ll sail south to Fogfen Reef first thing after leave to pull him out!”',
              },
            },
            {
              id: 'opt-s5-cal-launch',
              label: '“We have three bells before ebb tide—let’s hit Diobel’s wharves.”',
              concludesConversation: true,
              outcomes: {
                success:
                  'Calisro hands you a hooded brass signal lamp. “Two quick flashes from the sea-wall when you’re ready for the skiffs. Go shake Diobel’s foundations!”',
              },
            },
          ],
        },
      },
    },

    // 3. DIOBEL WHARVES INVESTIGATION HUB (4 Distinct Leads, Pick 2-3 Before Ebb Tide!)
    'node-s5-wharf-hub': {
      id: 'node-s5-wharf-hub',
      type: 'hub',
      title: 'Diobel’s Oyster-Baron Docks (Three Bells to Ebb Tide)',
      location: 'Diobel · Western Wharves & Pearl-House Row',
      backdropUrl: diobelDocksMap,
      narration:
        'Lantern mist curls along Diobel’s creaking timber piers. You have time for up to THREE operations before the midnight ebb pulls the Gilded Barnacle out to sea. Complete at least TWO leads to track the prism’s cove anchorage—then launch the midnight skiff pursuit across the oyster flats!',
      maxTimeSegments: 3,
      minTimeSegmentsRequired: 2,
      restAvailability: 'short_only',
      restReason: 'Only three bells remain before the midnight ebb pulls the Gilded Barnacle out to sea — 10-minute rests only.',
      climaxNodeId: 'node-s5-skiff-chase',
      climaxLabel: 'Launch Midnight Skiffs Across the Oyster Flats',
      mapConfig: {
        mapImageUrl: diobelDocksMap,
        aspectRatio: '3 / 4',
        startXPct: 48,
        startYPct: 82,
        ambientHint: 'Explore Diobel’s wharf leads before the midnight tide turns.',
        markers: [
          {
            id: 'mk-s5-salon',
            label: 'Pearl-House Salon',
            subtitle: 'Influence Lady Marissa Varn (Unlocks Customs Bypass)',
            kind: 'hub_lead',
            hubLeadId: 'lead-s5-baron-salon',
            xPct: 76,
            yPct: 26,
            triggerRadiusPct: 12,
          },
          {
            id: 'mk-s5-cantina',
            label: 'Barnacle & Bell Cantina',
            subtitle: 'Performance / Deception Heist-Prep (Semaphore Code)',
            kind: 'hub_lead',
            hubLeadId: 'lead-s5-shanty-tavern',
            xPct: 54,
            yPct: 50,
            triggerRadiusPct: 12,
          },
          {
            id: 'mk-s5-shakedown',
            label: 'Oyster-Pen Slips',
            subtitle: 'Moderate Combat (80 XP): Wharf Raiders, Kelpie & Shark',
            kind: 'hub_lead',
            hubLeadId: 'lead-s5-wharf-shakedown',
            xPct: 26,
            yPct: 54,
            triggerRadiusPct: 12,
          },
          {
            id: 'mk-s5-customs',
            label: 'Bonded Customs Lockup',
            subtitle: 'Solo Mini-Boss (80 XP) or Seal Bypass',
            kind: 'hub_lead',
            hubLeadId: 'lead-s5-bonded-customs',
            xPct: 74,
            yPct: 68,
            triggerRadiusPct: 12,
          },
          {
            id: 'mk-s5-skiff-exit',
            label: 'Sea-Wall Skiff Slip',
            subtitle: 'Launch Midnight Pursuit Across the Oyster Flats',
            kind: 'climax',
            targetNodeId: 'node-s5-skiff-chase',
            xPct: 22,
            yPct: 22,
            triggerRadiusPct: 12,
          },
        ],
      },
      leads: [
        {
          id: 'lead-s5-baron-salon',
          title: 'The Oyster-Baroness’s Pearl-House Salon',
          location: 'Diobel · Varn Pearl-House',
          category: 'Influence',
          description:
            'Outmaneuver Oyster-Baroness Lady Marissa Varn in a razor-sharp velvet-gloved social duel using Deception, Performance, Intimidation, or Religion to win her customs seal (unlocks a non-combat bypass of the Bonded Customs Lockup!).',
          targetNodeId: 'node-s5-baron-salon',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s5-shanty-tavern',
          title: 'The Barnacle & Bell Dockside Cantina',
          location: 'Diobel · West Pier Alehouse',
          category: 'Investigation',
          description:
            'Infiltrate the Aspis crew’s pre-watch drinking den using Performance, Deception, Intimidation, and Besmara’s dice superstitions to steal the cove semaphore code and divide Captain Varnish’s crew.',
          targetNodeId: 'node-s5-shanty-tavern',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s5-wharf-shakedown',
          title: 'Trouble at the Oyster-Pen Slips',
          location: 'Diobel · Western Tidal Pens',
          category: 'Optional Combat',
          description:
            'Wharf pirates, a bound oyster-pen kelpie, and a trickster draxie are cornering local divers who saw the prism crate loaded onto a lighter barge (Moderate · 80 XP).',
          targetNodeId: 'node-s5-wharf-shakedown',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-s5-bonded-customs',
          title: 'Raid or Walk Into the Bonded Customs Lockup',
          location: 'Diobel · Pier Four Customs Slip',
          category: 'Optional Combat',
          description:
            'Recover the prism’s transshipment ledger and a +1 Armor Potency Runestone from Aspis mastermind Pip and his watch-hound—or walk straight through without drawing steel if you hold Lady Varn’s customs seal (Moderate · 80 XP)!',
          targetNodeId: 'node-s5-bonded-customs',
          timeCostSegments: 1,
          optional: true,
        },
      ],
    },

    // LEAD A: HIGH-STAKES SOLO INFLUENCE DUEL WITH OYSTER-BARONESS MARISSA VARN
    'node-s5-baron-salon': {
      id: 'node-s5-baron-salon',
      xpReward:80,
      type: 'influence',
      title: 'Velvet & Salt: The Oyster-Baroness’s Pearl-House Salon',
      location: 'Diobel · Varn Pearl-House Veranda',
      backdropUrl: diobelDocksMap,
      narration:
        'Lanternlight glints off mother-of-pearl shutters as Oyster-Baroness Lady Marissa Varn weighs black pearls on brass scales. Unlike Absalom’s polite diplomats, Diobel’s barons respect nerve, flair, and sharp trade-craft. Across three rounds, win her customs seal and learn where the Aspis brig hides.',
      totalRounds: 3,
      npcs: [
        {
          id: 'inf-s5-lady-varn',
          name: 'Oyster-Baroness Lady Marissa Varn',
          role: 'Ruling Factor of Diobel’s West Wharves',
          appearance: 'A sharp-eyed merchant magnate in sea-green silk draped with heavy silver pearl-chains and a ivory-handled cane.',
          portraitUrl: NPC_GENERATED_PORTRAITS.oysterBaron,
          perceptionDC: 21,
          willDC: 22,
          discoverySkills: [
            {
              skill: 'deception',
              dc: 19,
              reveals: 'Marissa is secretly furious that the Aspis skipped her 12% customs levy—she loves a bold bluff that humiliates them.',
              falseReveal: 'Marissa is secretly on the Aspis payroll and will betray anyone who mentions the Consortium.',
            },
            {
              skill: 'religion',
              dc: 20,
              reveals: 'She keeps a discreet shrine to Abadar and Gozreh behind her vault—oaths sworn on fair tide and fair weight move her.',
            },
            {
              skill: 'occultism',
              dc: 20,
              reveals: 'The Azlanti prism’s hum has been killing her prize black-pearl beds all week—she wants it off her coast tonight.',
            },
            {
              skill: 'society',
              dc: 20,
              reveals: 'Diobel’s Pearl-House compact lets any oyster-baron void an Aspis slip-bond whenever foreign cargo harms local beds.',
            },
          ],
          influenceSkills: [
            { skill: 'performance', dc: 20, note: 'Deliver a theatrical toast or witty salon barb that dazzles her rival brokers.' },
            { skill: 'deception', dc: 19, note: 'Float a credible rumor that Absalom’s Harbormaster is auditing Aspis hulls unless she cooperates.' },
            { skill: 'diplomacy', dc: 21, note: 'Propose a clean Pathfinder salvage charter protecting her west-wharf pearl beds.' },
            { skill: 'intimidation', dc: 21, note: 'Warn her coldly that the cracked Azlanti prism will ruin every oyster bed in Diobel if it discharges.' },
            { skill: 'religion', dc: 20, note: 'Appeal to Abadar’s fair-weight laws and Gozreh’s stewardship of the pearl beds.' },
          ],
          biases: ['Delights in theatrical confidence, sharp leverage, and protecting Diobel’s pearl beds.'],
          weaknesses: ['Losing black-pearl yields to the prism’s sonic discharge terrifies her ledger-keepers.'],
          resistances: ['Dislikes blunt Absalom threats that treat Diobel like a subordinate borough.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Oyster-Baroness’s Customs Seal',
              rewardDescription:
                'Lady Varn presses her pearl-wax customs writ into your hand—letting you walk past the Bonded Customs Lockup guards without a fight!',
              setsFlag: 's5_baron_writ',
            },
            {
              points: 4,
              rewardTitle: 'Smuggler Cove Chart & Prize Warrant',
              rewardDescription:
                'Marissa hands over a private Kortos salvage warrant naming the Gilded Barnacle’s hidden cove channel and adding a 50 gp pearl bonus!',
              setsFlag: 's5_baron_full_ally',
              noticesSeedId: 'seed-s5-aroden-coordinates',
            },
          ],
        },
      ],
      nextNodeId: 'node-s5-wharf-hub',
    },

    // LEAD B: BARNACLE & BELL CANTINA HEIST-PREP (Underused Skills Showcase!)
};
