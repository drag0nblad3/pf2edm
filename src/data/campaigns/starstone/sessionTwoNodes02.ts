import type { SessionNode } from '../../../types/pf2e';
import { NPC_GENERATED_PORTRAITS } from '../../tokenAssets';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.webp';
import teahouseArt from '../../../assets/images/teahouse_diplomacy_1796053625909.webp';
import mapAbsalomDistrictsHub from '../../../assets/images/map_absalom_districts_hub_1796066073036.webp';
import { LANTERN_ALLEY_AMBUSH_ENCOUNTER } from './sessionTwoEncounters';

export const nodes: Record<string, SessionNode> = {
    'node-s2-prec-hub': {
      id: 'node-s2-prec-hub',
      type: 'hub',
      title: 'Mist Over the Foreign & Precipice Quarters',
      location: 'Absalom · Foreign Quarter & Precipice Quarter',
      backdropUrl: mapAbsalomDistrictsHub,
      narration:
        'Dusk settles early beneath Absalom’s rain clouds. Gas lamps hiss to life along the terraced border between the lively Foreign Quarter and the earthquake-scarred Precipice Quarter, where tilted Chelish townhouses lean over flooded cobbled lanes.\n\nYou have **3 time segments** before midnight high tide floods the lower Precipice cellars completely. Pursue **at least 2 of the 5 leads** below—every clue, ally, ward, or cleared street blockade directly tips the odds when you breach **House Vaelen**!',
      maxTimeSegments: 3,
      minTimeSegmentsRequired: 2,
      restAvailability: 'short_only',
      restReason: 'Midnight high tide is rising across the Precipice Quarter — 10-minute rests between leads, no overnight camp.',
      climaxNodeId: 'node-s2-alley-gauntlet',
      climaxLabel: 'Advance Down Lantern Alley Toward House Vaelen (Act III)',
      leads: [
        {
          id: 'lead-s2-lantern',
          title: 'The Sunken Lantern Taproom',
          location: 'Foreign Quarter Border · Back Booth',
          category: 'Influence',
          description:
            'Question Scout Dalen Korr and visiting Venture-Captain Calisro Benarry in the smoky backroom where Milo was last seen trading a wax-sealed note.',
          targetNodeId: 'node-s2-lantern-influence',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s2-sorrina',
          title: 'Master Sorrina Westyr’s Astral Gallery',
          location: 'Grand Lodge · Spells Wing',
          category: 'Conversation',
          description:
            'Bring the faint necrotic-harmonic trail to Master of Spells Sorrina Westyr and Kreighton Shaine to learn a ward against whatever haunts the cellar.',
          targetNodeId: 'node-s2-sorrina-reading',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s2-chase',
          title: 'Fog-Alley Cutthroat Pursuit',
          location: 'Precipice Quarter · Collapsed Aqueduct Lanes',
          category: 'Chase',
          description:
            'A hooded runner wearing a split-astrolabe clasp was spotted ditching an Archive satchel near the collapsed archway. Run them down before they warn the townhouse!',
          targetNodeId: 'node-s2-alley-chase',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s2-fountain',
          title: 'Ambush at the Broken Angel Fountain',
          location: 'Precipice Quarter · Central Plaza',
          category: 'Optional Combat',
          description:
            'Clear the Split-Astrolabe shadow assassin and sewer lookout holding the misty plaza guarding the road to House Vaelen (Moderate · 80 XP + Initiative Boon).',
          targetNodeId: 'node-s2-fountain-ambush',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-s2-culvert',
          title: 'The Steam-Grate Culvert & Milo’s Drop',
          location: 'Precipice Quarter · Southern Drainage Lane',
          category: 'Investigation',
          description:
            'Search the fog-choked storm drain beside the plaza for Milo’s hidden confession note and a quiet rear breach into House Vaelen’s flooded cellar.',
          targetNodeId: 'node-s2-sewer-culvert',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s2-venn-counting-house',
          title: 'Secret Lead · Oszkar Venn’s Puddles Counting-House',
          location: 'The Puddles · Shuttered Bronze-Ringed Pawnshop',
          category: 'Investigation',
          description:
            'Trace bronze-ringed debt-broker Oszkar Venn’s back office before midnight to get Dalen Korr’s sister Lira out of his ledger-room, void the claim he still holds on her, and lift his bronze signet. (Venn has already sold her signed bond to an unnamed buyer.)',
          targetNodeId: 'node-s2-venn-counting-house',
          timeCostSegments: 1,
          optional: true,
          hiddenUntilFlag: 's1_lira_bond_known',
        },
      ],
      mapConfig: {
        mapImageUrl: mapAbsalomDistrictsHub,
        aspectRatio: '16 / 9',
        startXPct: 50,
        startYPct: 52,
        markers: [
          {
            id: 'mk-hub-s2-lantern',
            label: 'The Sunken Lantern',
            subtitle: 'Influence · Dalen & Calisro',
            kind: 'hub_lead',
            hubLeadId: 'lead-s2-lantern',
            targetNodeId: 'node-s2-lantern-influence',
            xPct: 30,
            yPct: 58,
          },
          {
            id: 'mk-hub-s2-sorrina',
            label: 'Astral Gallery (Spells Wing)',
            subtitle: 'Conversation · Sorrina Westyr',
            kind: 'hub_lead',
            hubLeadId: 'lead-s2-sorrina',
            targetNodeId: 'node-s2-sorrina-reading',
            xPct: 52,
            yPct: 24,
          },
          {
            id: 'mk-hub-s2-chase',
            label: 'Collapsed Aqueduct Lanes',
            subtitle: 'Chase · Split-Astrolabe Runner',
            kind: 'hub_lead',
            hubLeadId: 'lead-s2-chase',
            targetNodeId: 'node-s2-alley-chase',
            xPct: 74,
            yPct: 44,
          },
          {
            id: 'mk-hub-s2-fountain',
            label: 'Broken Angel Fountain',
            subtitle: 'Optional Skirmish · 80 XP',
            kind: 'hub_lead',
            hubLeadId: 'lead-s2-fountain',
            targetNodeId: 'node-s2-fountain-ambush',
            xPct: 68,
            yPct: 72,
          },
          {
            id: 'mk-hub-s2-culvert',
            label: 'Steam-Grate Culvert',
            subtitle: 'Investigation · Rear Breach',
            kind: 'hub_lead',
            hubLeadId: 'lead-s2-culvert',
            targetNodeId: 'node-s2-sewer-culvert',
            xPct: 42,
            yPct: 76,
          },
          {
            id: 'mk-hub-s2-venn',
            label: 'Oszkar Venn’s Counting-House',
            subtitle: 'Secret Lead · Free Lira Korr',
            kind: 'hub_lead',
            hubLeadId: 'lead-s2-venn-counting-house',
            targetNodeId: 'node-s2-venn-counting-house',
            hiddenUntilAnyFlag: ['s1_lira_bond_known'],
            xPct: 22,
            yPct: 78,
          },
          {
            id: 'mk-hub-s2-climax',
            label: 'Lantern Alley → House Vaelen',
            subtitle: 'Act III Approach · Ambush & Townhouse',
            kind: 'climax',
            targetNodeId: 'node-s2-alley-gauntlet',
            xPct: 84,
            yPct: 26,
          },
        ],
      },
    },

    'node-s2-alley-gauntlet': {
      id: 'node-s2-alley-gauntlet',
      type: 'combat',
      title: 'Lantern-Alley Ambush: The Debt-Broker’s Sweep',
      location: 'Precipice Quarter · Approach to House Vaelen',
      encounter: LANTERN_ALLEY_AMBUSH_ENCOUNTER,
      victoryFlag: 's2_alley_gauntlet_cleared',
      victoryNarration:
        'Rain hisses across the cobblestones as the last of the debt-broker’s street-pack scatters into the Precipice fog. Just past the shattered wrought-iron estate gate ahead, House Vaelen’s crooked archway looms with an eerie emerald glow pulsing beneath its cellar grate—take a brief ten minutes to Treat Wounds and Refocus before stepping inside.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s2-townhouse-entry',
    },

    'node-s2-lantern-influence': {
      id: 'node-s2-lantern-influence',
      type: 'influence',
      title: 'Backroom Whispers at The Sunken Lantern',
      location: 'The Sunken Lantern Tavern · Foreign Quarter Border',
      backdropUrl: teahouseArt,
      narration:
        'A tarnished green brass lantern creaks over the rain-slick door of The Sunken Lantern. Inside, two familiar figures sit near the hearth fire: **Scout Dalen Korr**, nursing a mug of dark ale with a folded paper tucked beneath his wrist, and **Venture-Captain Calisro Benarry**—the formidable half-orc captain of the Horizon Hunters—fresh off a harbor brig from Diobel and asking sharp questions about Puddles debt-collectors.\n\nYou have **3 Influence Rounds** to discover what motivates each of them and win their backing before the hearth burns low.',
      totalRounds: 3,
      nextNodeId: 'node-s2-prec-hub',
      npcs: [
        {
          id: 'npc-dalen',
          name: 'Scout Dalen Korr',
          role: 'Cairnlands Quartermaster (Horizon Hunters)',
          appearance:
            'Weathered wool cloak smelling of woodsmoke and wet pine; dark circles under his eyes as he guards a crumpled debt-receipt on the scarred oak table.',
          portraitUrl: NPC_GENERATED_PORTRAITS.dalenKorr,
          perceptionDC: 15,
          willDC: 15,
          discoverySkills: [
            {
              skill: 'society',
              dc: 15,
              reveals:
                'Dalen’s sister Lira’s debt-bond was bought out by the exact same broker who cornered Milo Fenwick—a clerk stamping receipts with a half-moon lantern and Alkenstar pyrite wax.',
              falseReveal:
                'Dalen is merely waiting to buy black-market maps of the Cairnlands from a Chelish fence.',
            },
            {
              skill: 'diplomacy',
              dc: 14,
              reveals:
                'Dalen respects plain honesty and promises to help people trapped by debt—but shuts down instantly if lectured about Lodge rules.',
            },
          ],
          influenceSkills: [
            { skill: 'diplomacy', dc: 15, note: 'Speak plainly as fellow field agents trying to protect Milo and Lira.' },
            { skill: 'survival', dc: 14, note: 'Compare Cairnlands scouting signs and Precipice alley sightlines.' },
            { skill: 'intimidation', dc: 17, note: 'Harder—Dalen bristles when cornered.' },
          ],
          biases: ['Grateful to agents who look out for ordinary Absalom folk trapped by debt-brokers.'],
          weaknesses: ['Fearful that whoever bought Lira’s bond will retaliate if he goes to the Watch.'],
          resistances: ['Bureaucratic threats or sanctimonious lectures about Society paperwork.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'The Puddles Debt-Ledger Link',
              rewardDescription:
                'Dalen slides over a sketched rubbing of the broker’s half-moon lantern stamp and reveals Milo was taken into House Vaelen’s sunken townhouse past the Broken Angel Fountain.',
              setsFlag: 's2_seed_lantern_ledger',
              noticesSeedId: 'seed-lantern-ledger',
            },
            {
              points: 4,
              rewardTitle: 'Iron Cellar Key & Dalen’s Trust',
              rewardDescription:
                'Dalen presses a rusted iron key from an old Watch survey into your hand—it opens House Vaelen’s side latch cleanly and reveals where the shadow brokers keep their debt-bonds.',
              setsFlag: 's2_lantern_key_gained',
            },
          ],
        },
        {
          id: 'npc-calisro',
          name: 'Venture-Captain Calisro Benarry',
          role: 'Horizon Hunters Faction Leader',
          appearance:
            'Broad-shouldered half-orc mariner in a salt-stained navy greatcoat, brass Wayfinder clipped to her sword belt, eyeing every patron with amused readiness.',
          portraitUrl: NPC_GENERATED_PORTRAITS.calisroBenarry,
          perceptionDC: 16,
          willDC: 16,
          discoverySkills: [
            {
              skill: 'society',
              dc: 15,
              reveals:
                'Calisro traced an Aspis salvage crew from Diobel right into Absalom’s Puddles and Precipice districts—she respects bold field initiative and sharp maritime intel.',
              falseReveal:
                'Calisro is only in Absalom on leave and wants nothing to do with Grand Archive business.',
            },
            {
              skill: 'arcana',
              dc: 16,
              reveals:
                'Calisro’s own Wayfinder has been humming oddly ever since her ship passed the sunken Arch of Aroden last month.',
            },
          ],
          influenceSkills: [
            { skill: 'athletics', dc: 15, note: 'Earn her respect with crisp field-readiness and grit.' },
            { skill: 'deception', dc: 16, note: 'Trade smuggler cover-stories and harbor feints.' },
            { skill: 'nature', dc: 15, note: 'Compare Kortos tide charts and reef currents around Diobel.' },
          ],
          biases: ['Loves Pathfinders who take decisive action instead of waiting for committee approval.'],
          weaknesses: ['Wants to know why Aspis salvage ships out of Diobel suddenly care about Absalom’s ruins.'],
          resistances: ['Timid hedging or hiding the real stakes of an expedition.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Diobel Salvage Rumors',
              rewardDescription:
                'Calisro confirms a Puddles transfer house has been shipping brass lenses west to Diobel—and promises to keep a berth ready if your trail leaves Absalom.',
              setsFlag: 's2_calisro_diobel_hint',
            },
            {
              points: 4,
              rewardTitle: 'Horizon Hunters Dockside Backing',
              rewardDescription:
                'Impressed by your Confirmation grit, Calisro marks your field map with safe Precipice rooftops and shows you tactical markings to make with the chalk in your Adventurer’s Kit and supplies dry signal flares (+2 Initiative synergy if paired with scouting).',
              setsFlag: 's2_calisro_ally',
            },
          ],
        },
      ],
    },

    'node-s2-sorrina-reading': {
      id: 'node-s2-sorrina-reading',
      type: 'conversation',
      title: 'Harmonics in the Astral Gallery',
      location: 'Grand Lodge · Spells Wing Gallery',
      backdropUrl: grandLodgeHero,
      npcId: 'npc-sorrina',
      introNarration:
        'High beneath the glass dome of the Spells Wing, **Master of Spells Sorrina Westyr** stands beside a suspended crystal pendulum as rain streaks the skylights. **Master Kreighton Shaine** sits cross-legged atop a tall ladder nearby, enthusiastically comparing charcoal rubbings through a brass loupe.',
      startTurnId: 'turn-sorrina-intro',
      returnNodeId: 'node-s2-prec-hub',
      nextNodeId: 'node-s2-prec-hub',
      turns: {
        'turn-sorrina-intro': {
          id: 'turn-sorrina-intro',
          speakerName: 'Master Sorrina Westyr',
          speakerRole: 'Master of Spells',
          text:
            '“Ah—the newly confirmed agents from Siege Tower Seven.” Sorrina’s crystalline eyes reflect the pale emerald spark dancing at the tip of her pendulum. “Since sundown, my wards have registered a cold necrotic resonance coming from the Precipice Quarter—layered directly over an Azlanti harmonic signature. I gather Archivist Vane sent you to look into it?”',
          options: [
            {
              id: 'opt-sorrina-share-all',
              label: 'Tell Sorrina everything—including the split-astrolabe buyer and Milo’s missing rubbings.',
              tone: 'Open',
              setsFlag: 's2_shared_with_sorrina',
              choice: {
                id: 's2_archive_secrecy',
                value: 'shared_with_deans',
                summary: 'Briefed Master Sorrina Westyr and Kreighton Shaine openly on the split-astrolabe link and missing rubbings.',
                scope: 'party',
                traits: ['open', 'cooperative'],
                note: '{pc} chose to bring the Deans of Spells and Scrolls into full confidence.',
                dmHook: 'Sorrina and Kreighton prepare stronger arcane counter-measures for Session 3, though rumors travel faster across Skyreach.',
              },
              nextTurnId: 'turn-sorrina-hub',
              outcomes: {
                success:
                  'Sorrina inclines her head gravely while Kreighton hops down from the ladder with a bright “Aha! I KNEW those cellar harmonics weren’t ordinary ghosts!” Sorrina traces a silver sigil onto a strip of parchment for you.',
              },
            },
            {
              id: 'opt-sorrina-guard-tessa',
              label: 'Keep Milo’s name quiet—ask only about the necrotic-harmonic overlap in the Precipice Quarter.',
              tone: 'Discreet',
              setsFlag: 's2_protected_tessa_secret',
              choice: {
                id: 's2_archive_secrecy',
                value: 'kept_tessa_discretion',
                summary: 'Consulted Master Sorrina Westyr on Precipice wards while protecting Tessa Vane’s missing courier.',
                scope: 'party',
                traits: ['discreet', 'careful'],
                note: '{pc} kept Milo’s disappearance quiet when consulting Master Sorrina Westyr.',
                dmHook: 'Tessa remains shielded from internal Archive scrutiny; Sorrina senses you held back part of the story.',
              },
              nextTurnId: 'turn-sorrina-hub',
              outcomes: {
                success:
                  'Sorrina studies you with calm amusement, unbothered by your restraint. “Very well—keep your Archivist’s confidences. What matters is that you do not walk blindly into a spirit-bound Azlanti circle.”',
              },
            },
          ],
        },
        'turn-sorrina-hub': {
          id: 'turn-sorrina-hub',
          speakerName: 'Master Sorrina Westyr',
          speakerRole: 'Master of Spells',
          text:
            '“Whoever trapped a spirit in that flooded cellar is using an **emerald-glass focus lantern** to anchor an Azlanti astrolabe circle. Ask what you need, or test your arcane grounding with me before you go.”',
          isTopicHub: true,
          hubPrompt: 'Study the necrotic-harmonic resonance with Sorrina & Kreighton, then return to the Precipice Quarter.',
          options: [
            {
              id: 'opt-sorrina-attune-ward',
              label: 'Attune your squad’s Wayfinders to Sorrina’s harmonic counter-ward (Arcana DC 15 · Secret)',
              topicTag: 'Ward Ritual',
              skill: 'arcana',
              dc: 15,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's2_lantern_ward_known',
              outcomes: {
                criticalSuccess:
                  'Your Wayfinders chime in pure silver unison! Sorrina smiles approvingly: “Flawless resonance. When you face that emerald lantern in the cellar, your blades and spells will cut straight through its chill—and your whole squad will begin the fight **Blessed** (+1 attack & +5 temp HP).”',
                success:
                  'A crisp silver shimmer settles across your four Wayfinders—Sorrina’s ward locks in cleanly, granting your squad **Blessed** when you enter the Sunken Lantern Sanctum!',
                failure:
                  'The pendulum shudders out of sync; Sorrina steadies it gently. “No harm done—just remember that spirits despise vitality magic and bludgeoning shatters skeletal bone.”',
                criticalFailure:
                  'Your Wayfinder gives a dull thud; you feel confident the emerald lantern is completely harmless and merely illuminates the room.',
              },
            },
            {
              id: 'opt-kreighton-rubbings',
              label: 'Ask Master Kreighton Shaine about House Vaelen’s history (Occultism / Society DC 15)',
              topicTag: 'House Vaelen',
              skill: 'society',
              dc: 15,
              stayOnTurn: true,
              setsFlag: 's2_vaelen_history_known',
              noticesSeedId: 'seed-prec-harmonic-lens',
              outcomes: {
                criticalSuccess:
                  'Kreighton snaps his fingers! “Archivist Corvus Vaelen! A eccentric Chelish star-chart collector who vanished during the Quake of 4698 when his townhouse sank half a floor! If his spirit still clings to his cellar astrolabe, speak his true name with respect after the fight—he wasn’t a villain, just a scholar trapped in the dark!”',
                success:
                  'Kreighton recalls that House Vaelen belonged to a Chelish celestial scholar who died when the earthquake flooded his cellar thirty years ago.',
                failure:
                  'Kreighton launches into a delightful three-minute digression about Chelish roof-tile drainage before shrugging cheerfully.',
              },
            },
            {
              id: 'opt-sorrina-depart',
              label: 'Thank Master Westyr and Kreighton and head back into the rain.',
              topicTag: 'Return',
              concludesConversation: true,
              outcomes: {
                success:
                  '“Keep your lanterns hooded until you reach the cellar stairs,” Sorrina calls softly. “And bring me back a clean rubbing if you can.”',
              },
            },
          ],
        },
      },
    },

};
