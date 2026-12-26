import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK3_ENCOUNTER_MAP } from './encountersBook3';
import { SUNBOUGH_BOOK3_MAPS } from './maps';

/**
 * Book 3, Chapter 2: Vanished Villagers & Savanna Scale-Lords (Levels 9 -> 10).
 * Session 9 of Canopy of a Thousand Voices ("Howl of the Endless Tempest").
 *
 * Covers:
 * - Raid alarm & Kituva aftermath dynamically reflecting your Session 8 Restoration Tier
 *   and Iboka's crossroads decision
 * - Baobab Plains trail encounters: Kongamato Aerial Predator (peaceful ration/soothe bypass)
 *   & Graveknight Bharla Sajor (post-battle cursed armor destruction check)
 * - Savanna Scale-Lords Flagship Diplomacy Hub: Scout-Leader Krezak, Elder Star-Reader Zirra,
 *   Prodigy Vesk aptitude test & Sunbough endorsement (unlocks Ch. 11 allies!),
 *   conditional Bharla Vengeance allied camp defense, and "A Gift Foretold" prophecy exchange
 * - Baobab Orchard Hub (B1-B6): rescuing 5 escaped villagers, seeing through Mobogo's fake surrender,
 *   healing the wounded Behemoth Hippopotamus peacefully, and interrogating Raider Stragglers
 *   to locate the Prison of the Vacant Eye
 */
export const SUNBOUGH_SESSION_9_SAVANNA_PURSUIT: SessionModule = {
  id: 'sunbough-s9-savanna-pursuit',
  schemaVersion: 2,
  sessionNumber: 9,
  title: 'Vanished Villagers & Savanna Scale-Lords',
  subtitle: 'Book 3, Chapter 2 · Kituva Raid, Baobab Plains & Baobab Orchard',
  golarionRegion: 'Kituva, Baobab Plains & Baobab Orchard',
  levelRange: { min: 9, max: 10 },
  advancementXp: 1000,
  downtimeDays: 3,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  ventureCaptain: 'Elder Star-Reader Zirra & Scout-Leader Krezak',
  summary:
    'Race back to smoke-wreathed Kituva after raiders abduct Kolnaka and dozens of villagers, track their trail across the storm-swept Baobab Plains past a swooping Kongamato and Graveknight Bharla Sajor, forge a historic alliance with the Savanna Scale-Lords by mentoring prodigy Vesk, and liberate the Baobab Orchard slave-waystation to learn the location of the Prison of the Vacant Eye!',
  continuityNotes:
    'Directly honors your Session 8 Kituva Restoration choices and Iboka decision, determines whether Graveknight Bharla’s armor is permanently destroyed before the Scale-Lords camp, and sets up Prodigy Vesk’s endorsement and "A Gift Foretold" payoffs for Session 11’s Julara Rebellion.',
  foreshadowingSeeds: [
    {
      id: 'seed-b3-vacant-eye-skull',
      title: 'The Cyclops-Skull Mountain of the Vacant Eye',
      hintText:
        'Captured Knights of the Squall stragglers confess that Kituva’s healthiest captives were marched north to a hollow skull-shaped crag ruled by a past-seeing cyclops historian named Halbrix Far-Sight.',
      originSession: 9,
      status: 'seeded',
      triggerFlag: 's9_vacant_eye_located',
    },
    {
      id: 'seed-b3-gift-foretold',
      title: 'A Gift Foretold by Star-Reader Zirra',
      hintText:
        'Elder Star-Reader Zirra prophesied that a humble keepsake given freely along your road will return tenfold when Julara’s storm reaches its zenith.',
      originSession: 9,
      status: 'seeded',
      triggerFlag: 's9_gift_foretold_active',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s9-kituva-aftermath',
      question:
        'Seeing the smoke over Kituva proved that quiet groundwork during peacetime saves lives when storms strike. What lingered most with you among the stilt-houses before you took the northern trail?',
      priority: 15,
      dmNote: 'Reflects the Session 8 -> Session 9 Kituva Restoration payoff.',
    },
    {
      id: 'refl-s9-vesk-mentorship',
      question:
        'Sponsoring Prodigy Vesk to study at Sunbough opened a bridge between Kafira’s river-college and the proud Savanna Scale-Lords. What makes Vesk different from the initiates you first met back on campus?',
      requiresFlag: 's9_vesk_endorsed',
      priority: 14,
      dmNote: 'Highlights the flagship Savanna Scale-Lords diplomacy hub.',
    },
    {
      id: 'refl-s9-mercy-river',
      question:
        'At the river ford, pausing mid-pursuit to tend a wounded Behemoth Hippopotamus chose compassion even under urgent pressure. When does slowing down to heal make a hero faster in the end?',
      requiresFlag: 's9_hippo_healed',
      priority: 11,
      dmNote: 'Celebrates the peaceful hippo healing bypass.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's9-kongamato-approach',
      defaultTargetId: 's9-kongamato-combat',
      targetNodeId: 's9-bharla-approach',
      requiresFlag: 's9_kongamato_calmed',
      label: 'Toss Spiced Field Rations & Soothe the Hungry Kongamato Along the Ridge (Full 60 XP Bypass)',
      xpReward: 60,
    },
    {
      fromNodeId: 's9-bharla-aftermath',
      defaultTargetId: 's9-bharla-vengeance-intro',
      targetNodeId: 's9-scale-lords-hub',
      requiresFlag: 's9_bharla_armor_destroyed',
      label: 'Purify & Shatter Bharla Sajor’s Cursed Graveknight Armor So She Cannot Rejuvenate at the Scale-Lords Camp (Full 80 XP Bypass)',
      xpReward: 80,
    },
    {
      fromNodeId: 's9-hippo-parley',
      defaultTargetId: 's9-hippo-combat',
      targetNodeId: 's9-stragglers-combat',
      requiresFlag: 's9_hippo_healed',
      label: 'Extract the Barbed Raider Spear & Heal the Behemoth Hippopotamus Peacefully (Full 80 XP Bypass)',
      xpReward: 80,
    },
  ],
  startNodeId: 's9-kituva-aftermath',
  nodes: {
    // ── 1. KITUVA RAID AFTERMATH ───────────────────────────────────────────
    's9-kituva-aftermath': {
      id: 's9-kituva-aftermath',
      type: 'conversation',
      title: 'Smoke Over Kituva — Aftermath of the Squall Raid',
      location: 'Kituva River Village · Silt-Red Lake',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.drownedReachesOverview.url,
      introNarration:
        'You reach **Kituva** at sunrise to find charred reed-roofs and heavy boot-tracks cutting north into the tall golden grass of the **Baobab Plains**. Thanks to whatever repairs your cohort completed during downtime, weeping survivors emerge from stilt shelters to grip your hands—**Kolnaka** and over a dozen village craftspeople were bound and marched north by black-cloaked **Knights of the Squall** led by a towering armored undead knight! *(If Iboka stayed in Kituva during Session 8, she fought fiercely beside her father until taken captive too; if she remained with your expedition, she stands pale and steel-eyed at your shoulder, swearing to bring Kolnaka home!)*',
      startTurnId: 'turn-s9-kituva-1',
      returnNodeId: 's9-kongamato-approach',
      nextNodeId: 's9-kongamato-approach',
      turns: {
        'turn-s9-kituva-1': {
          id: 'turn-s9-kituva-1',
          speakerName: 'Kituva Survivors & Onyija',
          speakerRole: 'Post-Raid Triage & Pursuit Council',
          text: '"They spoke of taking captives up past the old baobab orchard toward a stone face in the cliffs! Tell us what to do with the wounded, Lore-Speakers—and promise you’ll bring Kolnaka back!"',
          options: [
            {
              id: 'opt-s9-kituva-heal',
              label: '[Medicine / Healing] Treat the burned fishers swiftly and leave Onyija, Dario, and your student cohort behind to guard and mend Kituva.',
              skill: 'medicine',
              dc: 25,
              stayOnTurn: true,
              setsFlag: 's9_kituva_tended',
              outcomes: {
                criticalSuccess:
                  'Every wounded villager stabilizes cleanly; Onyija salutes with fierce calm: "Not another raider sets foot on these boards while your class holds Kituva. Go bring Kolnaka home!"',
                success:
                  'Your field bandages ease the worst burns while your students take confident command of Kituva’s watch.',
                failure:
                  'Your remedies help the elders rest comfortably as your students form a protective ring around the village.',
              },
            },
            {
              id: 'opt-s9-kituva-fortified-bonus',
              label: '[Session 8 Continuity] Check the hidden reed-skiffs and warning bells you built during downtime for eyewitness clues!',
              topicTag: 'Fortified Kituva Payoff',
              requiresFlag: 's8_kituva_fortified',
              stayOnTurn: true,
              setsFlag: 's9_raider_count_known',
              outcomes: {
                success:
                  'Because your watch bells sounded early, three fisher scouts watched the entire raid from the reeds—counting exactly two dozen raiders, a graveknight riding a scarred destrier, and a wagon headed straight for the **Baobab Orchard**!',
              },
            },
            {
              id: 'opt-s9-kituva-track',
              label: '[Survival] Inspect the northern wagon ruts, iron horseshoe gouges, and dropped cloth scraps before giving chase.',
              skill: 'survival',
              dc: 25,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's9_trail_locked',
              outcomes: {
                success:
                  'Clear trail! Heavy armored hoofprints veer northeast toward a dry gully, while the main captive column heads north across the **Savanna Scale-Lords’** ancestral grazing belt.',
                failure:
                  'The wide trampled grass leads unmistakably north into the Baobab Plains.',
              },
            },
            {
              id: 'opt-s9-kituva-iboka-vow',
              label: '[Mentorship] Reassure Iboka (or swear upon her folded Sunbough ribbon if she was taken) that no student or neighbor will be left behind.',
              tone: 'Compassionate',
              concludesConversation: true,
              setsFlag: 's9_pursuit_begun',
              outcomes: {
                success:
                  'With fresh water-skins and determined hearts, your cohort breaks into a steady pursuit northward across the wind-whipped Baobab Plains!',
              },
            },
            {
              id: 'opt-s9-kituva-pursue',
              label: 'Leave your cohort securing Kituva and strike north at full speed along the raiders’ trail!',
              tone: 'Urgent',
              concludesConversation: true,
              setsFlag: 's9_pursuit_begun',
              outcomes: {
                success:
                  'Tall savanna grass bends beneath gathering monsoon clouds as you race onto the Baobab Plains!',
              },
            },
          ],
        },
      },
    },

    // ── 2. AERIAL PREDATOR (KONGAMATO) ─────────────────────────────────────
    's9-kongamato-approach': {
      id: 's9-kongamato-approach',
      type: 'conversation',
      title: 'Shadow Over the Baobab Ridge: The Kongamato',
      location: 'Baobab Plains Cliff-Trail (30×20)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.aerialPredator.url,
      introNarration:
        'A leathery shadow sweeps across the red earth! Circling fifty feet above the rocky ridge is a **Huge Kongamato**—a scarred, crested sky-reptile whose nestlings shriek from a high baobab fork after raiders fired crossbow bolts up into its rookery hours ago.',
      startTurnId: 'turn-s9-kong-1',
      returnNodeId: 's9-kongamato-combat',
      nextNodeId: 's9-kongamato-combat',
      turns: {
        'turn-s9-kong-1': {
          id: 'turn-s9-kong-1',
          speakerName: 'Circling Kongamato',
          speakerRole: 'Territorial Sky-Predator',
          text: 'The massive red-winged beast folds its pinions into a warning stoop, screeching furiously as it mistakes your cloaked party for the crossbow-wielding raiders who harried its nest!',
          options: [
            {
              id: 'opt-s9-kong-calm',
              label: '[Nature / Handle Animal] Lower your weapons, toss salted expedition meat clear of the trail, and mimic a calm non-predatory sky-call!',
              skill: 'nature',
              dc: 25,
              setsFlag: 's9_kongamato_calmed',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'The Kongamato flares its enormous wings inches above the ground, snatches the tossed rations gently, and wheels peacefully back to its rookery—dropping a gleaming fallen bronze amulet from the raiders’ ambush! (Full 60 XP Peaceful Bypass!)',
                success:
                  'Recognizing you are neither armed raiders nor nest-robbers, the Kongamato snags the spiced meat and lets you skirt the ridge unharmed! (Full 60 XP Peaceful Bypass!)',
                failure:
                  'Still stinging from the raiders’ bolts, the Kongamato folds its wings and dives straight at your vanguard!',
              },
            },
            {
              id: 'opt-s9-kong-stealth',
              label: '[Stealth] Slip through the wind-carved baobab hollows beneath the canopy line while the beast circles the far bluff.',
              skill: 'stealth',
              dc: 26,
              setsFlag: 's9_kongamato_calmed',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your boots whisper through dry red grass until the great shadow drifts away over the eastern plateau! (Full 60 XP Bypass!)',
                failure:
                  'Loose scree clatters down the slope—the Kongamato’s amber eye locks straight onto you!',
              },
            },
            {
              id: 'opt-s9-kong-rk',
              label: '[Recall Knowledge: Nature] Assess the Kongamato’s dive-reach and elemental tolerances before deciding whether to soothe or brace.',
              skill: 'nature',
              dc: 24,
              isSecret: true,
              stayOnTurn: true,
              outcomes: {
                success:
                  'Kongamatos are fierce swoopers that snatch isolated targets into the air, yet they rarely chase grounded travelers who offer food and back respectfully clear of their rookery tree.',
                failure:
                  'Its wingspan alone easily tops thirty feet—keep tight formation if it stoops!',
              },
            },
            {
              id: 'opt-s9-kong-fight',
              label: 'Brace spears and ready ranged spells to bring the diving predator down!',
              tone: 'Bold',
              concludesConversation: true,
              outcomes: {
                success:
                  'With a thunderous snap of crimson wings, the Kongamato plummets into the clearing!',
              },
            },
          ],
        },
      },
    },

    's9-kongamato-combat': {
      id: 's9-kongamato-combat',
      type: 'combat',
      victoryFlag: 's9_kongamato_combat_won',
      title: 'Baobab Ridge: Swooping Kongamato',
      location: 'Baobab Plains Cliff-Trail (30×20)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.aerialPredator),
      allowPostCombatRecovery: true,
      nextNodeId: 's9-bharla-approach',
    },

    // ── 3. UNDEAD KNIGHT BHARLA SAJOR ──────────────────────────────────────
    's9-bharla-approach': {
      id: 's9-bharla-approach',
      type: 'conversation',
      title: 'The Shell-Strewn Clearing: Graveknight Bharla Sajor',
      location: 'Baobab Plains Clearing (18×12)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.undeadKnight.url,
      introNarration:
        'Ahead, crimson lightning flickers across a wind-scoured clearing littered with sun-bleached tortoise shells. Standing motionless beside a scorched mile-marker is **Bharla Sajor**—a terrifying **Graveknight** clad in blackened storm-plate, left behind as the Knights of the Squall’s lethal rearguard to butcher any pursuers from Kituva!',
      startTurnId: 'turn-s9-bharla-1',
      returnNodeId: 's9-bharla-combat',
      nextNodeId: 's9-bharla-combat',
      turns: {
        'turn-s9-bharla-1': {
          id: 'turn-s9-bharla-1',
          speakerName: 'Bharla Sajor, Graveknight of the Squall',
          speakerRole: 'Undead Rearguard Commander',
          text: 'Violet sparks hiss through Bharla’s visor grille: "So the river-school sends teachers after sheep! My commander **Ajban Kimora** promised me worthy steel before Julara’s storm breaks—come let my armor drink your spells!"',
          options: [
            {
              id: 'opt-s9-bharla-rk',
              label: '[Recall Knowledge: Religion] Identify Graveknight rejuvenation—how does one permanently destroy such an undead champion?',
              skill: 'religion',
              dc: 25,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's9_knows_graveknight_rejuv',
              outcomes: {
                criticalSuccess:
                  'CRITICAL INSIGHT! A Graveknight’s soul is bound inside its cursed armor—if you only slay her body and leave the plate intact, she will rejuvenate within days and hunt you straight to the Savanna Scale-Lords’ camp! You MUST purify and shatter her armor after defeating her!',
                success:
                  'Graveknights channel elemental ruin and reform inside their armor unless the plate is ritually consecrated and destroyed after battle!',
                failure:
                  'Her blackened plate hums with necrotic storm-energy—expect deadly AoE blasts and heavy melee strikes.',
              },
            },
            {
              id: 'opt-s9-bharla-question',
              label: '[Diplomacy / Intimidation] Bait her vanity—ask why a proud knight serves Ajban Kimora’s kidnappers instead of fighting honorable foes.',
              skill: 'intimidation',
              dc: 25,
              stayOnTurn: true,
              setsFlag: 's9_bharla_taunted',
              outcomes: {
                success:
                  'Bharla’s gauntlets clench in fury: "Honor is what survives the hurricane! When the Four-Faced Shadow wakes beneath Julara, all the Drowned Reaches will kneel!" You just confirmed **Julara** as the cult’s true seat!',
                failure:
                  'Bharla answers only with a chilling metallic laugh, raising her jagged greatsword.',
              },
            },
            {
              id: 'opt-s9-bharla-engage',
              label: 'Spread out around the tortoise-shell cover and confront Graveknight Bharla Sajor!',
              tone: 'Bold',
              concludesConversation: true,
              outcomes: {
                success:
                  'Thunder cracks above the dry clearing as Bharla Sajor charges!',
              },
            },
            {
              id: 'opt-s9-bharla-terrain-read',
              label: '[Survival / Perception] Study the giant tortoise shells and rain-gullies around Bharla to pick high-ground cover against her storm-blasts.',
              skill: 'survival',
              dc: 24,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's9_bharla_terrain_scouted',
              outcomes: {
                success:
                  'The fossilized dome-shells offer solid line-of-sight breaks against lightning bolts while the east gully flanks straight behind her heavy plate!',
                failure:
                  'Loose mud and jagged shell-shards make the clearing treacherous—watch your footing!',
              },
            },
          ],
        },
      },
    },

    's9-bharla-combat': {
      id: 's9-bharla-combat',
      type: 'combat',
      victoryFlag: 's9_bharla_combat_won',
      title: 'Rearguard Duel: Graveknight Bharla Sajor',
      location: 'Baobab Plains Clearing (18×12)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.undeadKnightBharla),
      allowPostCombatRecovery: true,
      nextNodeId: 's9-bharla-aftermath',
    },

    's9-bharla-aftermath': {
      id: 's9-bharla-aftermath',
      type: 'conversation',
      title: 'The Blackened Plate — Fate of Bharla’s Armor',
      location: 'Baobab Plains Clearing',
      introNarration:
        'Bharla Sajor’s skeletal frame crumbles to ash inside her scorching **blackened full plate**—yet even empty, the breastplate hums with a faint, ominous violet heartbeat. What do you do with her cursed armor before continuing north to the Savanna Scale-Lords’ camp?',
      startTurnId: 'turn-s9-bharla-post-1',
      returnNodeId: 's9-bharla-vengeance-intro',
      nextNodeId: 's9-bharla-vengeance-intro',
      turns: {
        'turn-s9-bharla-post-1': {
          id: 'turn-s9-bharla-post-1',
          speakerName: 'Cursed Graveknight Plate',
          speakerRole: 'Post-Battle Decision',
          text: 'Smoke curls steadily from the empty gorget as static prickles along your forearms. Leaving it intact—or strapping it to a pack-mule—feels dangerously unnatural.',
          options: [
            {
              id: 'opt-s9-bharla-destroy-religion',
              label: '[Religion / Consecrate] Perform a Sunbough purification rite and shatter every cursed plate over a cleansing fire so Bharla can NEVER rejuvenate!',
              skill: 'religion',
              dc: 25,
              setsFlag: 's9_bharla_armor_destroyed',
              concludesConversation: true,
              outcomes: {
                success:
                  'With a piercing wail of escaping storm-wind, the blackened breastplate cracks cleanly in half and turns to harmless iron slag! Bharla Sajor is laid to rest forever—saving the Scale-Lords camp from her vengeance! (Full 80 XP Bypass!)',
                failure:
                  'The stubborn necrotic wards resist your first rite—you bury the plate deep beneath rocks, unaware the dark pulse still beats weakly beneath the dust...',
              },
            },
            {
              id: 'opt-s9-bharla-destroy-crafting',
              label: '[Crafting / Acid & Hammer] Douse the runes in alchemical acid and smash the breastplate’s sigil-core into dust!',
              skill: 'crafting',
              dc: 25,
              setsFlag: 's9_bharla_armor_destroyed',
              concludesConversation: true,
              outcomes: {
                success:
                  'Hissing green vapor eats straight through the necrotic runes as your hammer shatters the core! Bharla Sajor will never rise again! (Full 80 XP Bypass!)',
                failure:
                  'Your hammer dents the pauldrons, yet the enchanted breastplate refuses to split before storm rain forces you onward.',
              },
            },
            {
              id: 'opt-s9-bharla-leave-it',
              label: '[Haste] Leave the heavy, smoking plate in the clearing—Kolnaka and the villagers cannot afford another hour’s delay!',
              tone: 'Urgent',
              setsFlag: 's9_bharla_armor_intact',
              concludesConversation: true,
              outcomes: {
                success:
                  'You sprint northward toward the Savanna Scale-Lords’ lookout hill—unaware that faint purple lightning is already knitting new sinew inside the empty helm behind you...',
              },
            },
            {
              id: 'opt-s9-bharla-arcana-unweave',
              label: '[Arcana / Occultism] Trace the storm-binding ley-seam inside the breastplate and short-circuit its rejuvenation anchor cleanly!',
              skill: 'arcana',
              dc: 25,
              setsFlag: 's9_bharla_armor_destroyed',
              concludesConversation: true,
              outcomes: {
                success:
                  'Arcs of violet static snap harmlessly into the wet earth as the breastplate splits right down its rune-seam—Bharla Sajor’s curse is ended forever! (Full 80 XP Bypass!)',
                failure:
                  'The necrotic weave snaps back angrily, forcing you to abandon the smoking plate before you can sever its anchor.',
              },
            },
          ],
        },
      },
    },

    // Conditional Bharla Vengeance Battle at Scale-Lords Camp
    's9-bharla-vengeance-intro': {
      id: 's9-bharla-vengeance-intro',
      type: 'conversation',
      title: 'Midnight Alarm: Bharla Sajor’s Vengeance!',
      location: 'Savanna Scale-Lords Hilltop Perimeter',
      introNarration:
        'Just as you reach the lantern-lit perimeter of the **Savanna Scale-Lords’** camp, a bone-chilling war-cry splits the dusk! Rejuvenated inside her unshattered armor, **Bharla Sajor** charges up the savanna slope with shrieking storm-wights at her heels—forcing you to fight shoulder-to-shoulder beside **Scout-Leader Krezak’s** Scale-Kin warriors!',
      startTurnId: 'turn-s9-veng-1',
      returnNodeId: 's9-bharla-vengeance-combat',
      nextNodeId: 's9-bharla-vengeance-combat',
      turns: {
        'turn-s9-veng-1': {
          id: 'turn-s9-veng-1',
          speakerName: 'Scout-Leader Krezak',
          speakerRole: 'Savanna Scale-Lords Sentinel',
          text: '"By the Ancestor-Stars, that iron corpse followed your scent straight to our tents! Hold the west flank with my spearmen—we’ll shatter her armor to filings when she falls this time!"',
          options: [
            {
              id: 'opt-s9-veng-hold',
              label: 'Lock shields beside Scout-Leader Krezak’s warriors and crush Bharla Sajor’s vengeance assault!',
              tone: 'Bold',
              concludesConversation: true,
              outcomes: {
                success:
                  'Scale-Kin war-drums roar as lightning flashes across the camp palisade!',
              },
            },
            {
              id: 'opt-s9-veng-protect-elders',
              label: '[Tactics] Position between the camp’s elder tents and the approaching wights so no Scale-Kin noncombatant is touched!',
              tone: 'Protective',
              concludesConversation: true,
              outcomes: {
                success:
                  'Krezak flashes a fierce fang-grin of approval as you meet the undead charge head-on!',
              },
            },
            {
              id: 'opt-s9-veng-rally',
              label: '[Diplomacy] Call out clear Sunbough ward-signals so Krezak’s archers coordinate clean volleys with your spells!',
              tone: 'Tactical',
              concludesConversation: true,
              outcomes: {
                success:
                  'Spears and arcane bolts align in a brilliant defensive line across the ridge!',
              },
            },
            {
              id: 'opt-s9-veng-challenge-bharla',
              label: '[Intimidation] Step directly in front of the Scale-Lords banner and challenge Bharla Sajor by name to draw her storm-fury away from the scouts!',
              skill: 'intimidation',
              dc: 25,
              concludesConversation: true,
              outcomes: {
                success:
                  'Bharla’s helm snaps directly toward you with a furious hiss—keeping Krezak’s young hunters out of her first cleave!',
                failure:
                  'She answers with a bone-chilling shriek and charges the hilltop line!',
              },
            },
          ],
        },
      },
    },

    's9-bharla-vengeance-combat': {
      id: 's9-bharla-vengeance-combat',
      type: 'combat',
      victoryFlag: 's9_bharla_vengeance_combat_won',
      title: 'Allied Camp Defense: Bharla’s Vengeance',
      location: 'Savanna Scale-Lords Perimeter (18×12)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.bharlaVengeanceCamp),
      allowPostCombatRecovery: true,
      nextNodeId: 's9-scale-lords-hub',
    },

    // ── 4. SAVANNA SCALE-LORDS FLAGSHIP DIPLOMACY HUB ──────────────────────
    's9-scale-lords-hub': {
      id: 's9-scale-lords-hub',
      type: 'conversation',
      title: 'Savanna Scale-Lords Camp: Krezak, Zirra & Prodigy Vesk',
      location: 'Savanna Scale-Lords Star-Hill Encampment',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.drownedReachesOverview.url,
      introNarration:
        'Atop a breeze-swept ridge encircled by painted hide pavilions and carved bone star-wheels gathers a proud enclave of the **Savanna Scale-Lords** (Scale-Kin star-readers and swift savanna warriors). **Scout-Leader Krezak** stands tall beside serene, amber-eyed **Elder Star-Reader Zirra**—while at the edge of the firelight sits bright-scaled young **Prodigy Vesk**, tracing glowing star-constellations in red sand with uncanny natural magic.',
      startTurnId: 'turn-s9-sl-1',
      returnNodeId: 's9-orchard-hub',
      nextNodeId: 's9-orchard-path-combat',
      turns: {
        'turn-s9-sl-1': {
          id: 'turn-s9-sl-1',
          speakerName: 'Elder Star-Reader Zirra & Scout-Leader Krezak',
          speakerRole: 'Savanna Scale-Lords Council',
          text: 'Zirra inclines her crested head gracefully: "Greetings, Sunbough Lore-Speakers. Our scouts watched the Knights of the Squall drag Kituva’s people past our ridge toward the **Baobab Orchard**—and north beyond that toward a skull-faced mountain. Why should the Savanna Scale-Lords bleed beside river-city scholars?"',
          options: [
            {
              id: 'opt-s9-sl-diplomacy',
              label: '[Diplomacy / Society] Honor their sovereignty over the Baobab Plains, share everything you know of the Four-Faced Shadow cult, and propose an equal mutual-defense alliance!',
              skill: 'diplomacy',
              dc: 26,
              stayOnTurn: true,
              setsFlag: 's9_scale_lords_allied',
              outcomes: {
                criticalSuccess:
                  'Krezak strikes his spear-butt against the earth in emphatic approval: "Finally, Kafira’s scholars speak to us as proud peers! Our outriders will map every trail to the Baobab Orchard—and if you prove worthy mentors to our young star-prodigy, our warriors will march all the way to Julara!"',
                success:
                  'Elder Zirra smiles warmly: "Your respect speaks louder than iron. We grant your cohort safe passage, fresh guides to the Baobab Orchard, and our watchful friendship."',
                failure:
                  'Krezak crosses his scaled arms cautiously: "Fine words—show us what Sunbough teachers truly value by speaking with young Vesk first."',
              },
            },
            {
              id: 'opt-s9-sl-vesk-test',
              label: '[Mentorship · Prodigy Vesk] Sit beside young Vesk, evaluate his natural star-magic, and offer him a formal Sunbough Collegium faculty endorsement!',
              skill: 'arcana',
              dc: 25,
              stayOnTurn: true,
              setsFlag: 's9_vesk_endorsed',
              choice: {
                id: 's9_vesk_mentorship',
                value: 'endorsed_for_sunbough',
                summary: 'Evaluated Prodigy Vesk’s stellar gift and granted him formal Lore-Speaker endorsement to attend Sunbough—winning Scale-Lords military aid for Julara!',
                traits: ['mentorship', 'diplomatic', 'scholarly'],
              },
              outcomes: {
                criticalSuccess:
                  'Vesk weaves a miniature golden aurora between your palms! Elder Zirra’s eyes shine with rare pride: "Our greatest gift leaves for Kafira’s brightest halls—and in return, **Savanna Scale-Lords warriors WILL march to Julara’s cliff-gates** whenever you raise the signal!"',
                success:
                  'Vesk beams from ear to ear as you stamp his Sunbough letter of recommendation. Krezak clasps your forearm: "Teach him well, Lore-Speakers—our spears now stand behind your rebellion!"',
                failure:
                  'Vesk stumbles slightly during the complex rune test, yet your patient coaching wins Zirra’s deep trust—granting both Vesk’s endorsement and Scale-Lords backing!',
              },
            },
            {
              id: 'opt-s9-sl-gift-foretold',
              label: '[A Gift Foretold · Prophecy] Hear Elder Zirra’s star-reading—and exchange a personal, heartfelt keepsake to seal "A Gift Foretold"!',
              topicTag: 'A Gift Foretold',
              stayOnTurn: true,
              setsFlag: 's9_gift_foretold_active',
              outcomes: {
                success:
                  'Zirra cradles your humble gift beneath the star-wheel and presses a braided gold-and-amber cord into your palm: "Remember this night when the storm-cliff shakes in Julara—what is given without grasping returns when hope runs thinnest!" *(Activates Session 11 Gift Foretold payoff!)*',
              },
            },
            {
              id: 'opt-s9-sl-sense-zirra',
              label: '[Sense Motive] Read Elder Zirra’s subtle warnings about the skull-shaped fortress further north.',
              dc: 25,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's9_halbrix_rumor_heard',
              outcomes: {
                success:
                  'Zirra quietly confides that the cyclops ruling that mountain—**Halbrix Far-Sight**—was once a lonely scholar obsessed with First-Eye Empire star charts before the Knights of the Squall bribed her with ancient relics. "A fellow scholar might reach her conscience where steel fails..."',
                failure:
                  'Zirra’s serene expression reveals only that the road north grows darker after the Baobab Orchard.',
              },
            },
            {
              id: 'opt-s9-sl-depart',
              label: 'Thank Elder Zirra and Scout-Leader Krezak, and march northeast toward the Baobab Orchard!',
              nextTurnId: 'turn-s9-sl-2',
              outcomes: {
                success:
                  'Scale-Kin scouts escort you cleanly to the outer edge of the rustling baobab rows.',
              },
            },
          ],
        },
        'turn-s9-sl-2': {
          id: 'turn-s9-sl-2',
          speakerName: 'Scout-Leader Krezak',
          speakerRole: 'Baobab Orchard Perimeter',
          text: '"Ahead lies the Baobab Orchard—six clear zones around the farmstead and stone barn. Our trackers spotted five escaped Kituva villagers hiding in the northeast shed while raiders patrol the well. How do you strike?"',
          options: [
            {
              id: 'opt-s9-sl-stealth-orchard',
              label: '[Stealth] Slip through the western baobab rows to secure the northeast prisoner shed before sounding any alarm.',
              tone: 'Cautious',
              concludesConversation: true,
              setsFlag: 's9_orchard_stealth_entry',
              outcomes: {
                success:
                  'Shadowed by giant baobab trunks, you glide silently into the plantation rows!',
              },
            },
            {
              id: 'opt-s9-sl-bold-orchard',
              label: '[Bold Rescue] Strike straight along the central wagon track to shatter the courtyard sentries before they can threaten the shed!',
              tone: 'Bold',
              concludesConversation: true,
              outcomes: {
                success:
                  'Weapons gleaming in the afternoon haze, you surge into the Baobab Orchard yard!',
              },
            },
            {
              id: 'opt-s9-sl-scout-orchard',
              label: '[Tactical Sweep] Circle the southern well and L-shaped barn first to cut off any raiders trying to bolt toward the river.',
              tone: 'Tactical',
              concludesConversation: true,
              outcomes: {
                success:
                  'You fan out cleanly around the stone well and barn doors!',
              },
            },
            {
              id: 'opt-s9-sl-diversion-orchard',
              label: '[Deception / Scale-Kin Signal] Have Krezak’s outriders whistle like marsh-cranes from the south ridge to pull sentries off the prisoner shed!',
              skill: 'deception',
              dc: 25,
              setsFlag: 's9_orchard_stealth_entry',
              concludesConversation: true,
              outcomes: {
                success:
                  'Two sentries peel away toward the south baobab line, opening a clean lane straight into the compound!',
                failure:
                  'The raiders remain suspicious near the well—yet Krezak’s flankers still lock down their escape paths!',
              },
            },
          ],
        },
      },
    },

    // ── 5. BAOBAB ORCHARD HUB (B1-B6, 30×20) ───────────────────────────────
    's9-orchard-path-combat': {
      id: 's9-orchard-path-combat',
      type: 'combat',
      title: 'Something in the Branches',
      location: 'Baobab Orchard · The Path In (30×20)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.orchardAsanbosams),
      victoryFlag: 's9_orchard_path_won',
      victoryNarration:
        'Two of them drop. The others look at each other and are gone through the treetops. Ahead, between the trunks, you can see the roof of a farmhouse.',
      allowPostCombatRecovery: true,
      nextNodeId: 's9-orchard-hub',
    },

    's9-orchard-hub': {
      id: 's9-orchard-hub',
      type: 'hub',
      title: 'Baobab Orchard Raider Waystation (B1–B6)',
      location: 'Baobab Orchard Compound (30×20)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.baobabOrchard.url,
      restAvailability: 'short_only',
      maxShortRests: 2,
      narration:
        'Orderly rows of towering baobab trees frame a commandeered farmstead, a stone well, a locked northeast prisoner shed where **five escaped Kituva villagers** huddle quietly, and an L-shaped stone barn smelling of bog-rot and wet reeds. Clear both pockets of occupiers, free the survivors, and push north across the river ford!',
      maxTimeSegments: 2,
      minTimeSegmentsRequired: 1,
      segmentMinutes: 20,
      climaxNodeId: 's9-hippo-parley',
      climaxLabel: 'Northern River Ford → Cross the Creek & Hunt the Raider Stragglers!',
      leads: [
        {
          id: 'lead-s9-orchard-sentries',
          title: 'Farmstead & Northeast Shed (B1–B4) · Defeat Sentries & Free 5 Kituva Villagers',
          location: 'Baobab Orchard Yard & Shed',
          category: 'Optional Combat',
          description: 'Deal with the marsh giant and the Mire-Toads around the shed, then clear the farmhouse behind it.',
          targetNodeId: 's9-orchard-sentries-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s9-orchard-barn',
          title: 'L-Shaped Storage Barn (B5–B6) · Confront Mire-Toad Mobogo & Bog Scouts',
          location: 'Baobab Orchard Storage Barn',
          category: 'Optional Combat',
          description: 'Investigate the wet chanting coming from the southeast barn—watch for a deceptive surrender ruse!',
          targetNodeId: 's9-mobogo-parley',
          timeCostSegments: 1,
        },
      ],
    },

    's9-orchard-sentries-combat': {
      id: 's9-orchard-sentries-combat',
      type: 'combat',
      victoryFlag: 's9_orchard_sentries_combat_won',
      title: 'Baobab Orchard Yard: Sentries & Escaped Villagers',
      location: 'Baobab Orchard Compound (30×20)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.baobabOrchardSentries),
      allowPostCombatRecovery: true,
      nextNodeId: 's9-orchard-villagers-freed',
    },

    's9-orchard-villagers-freed': {
      id: 's9-orchard-villagers-freed',
      type: 'conversation',
      title: 'Five Escaped Kituva Villagers Freed!',
      location: 'Baobab Orchard · Northeast Prisoner Shed',
      introNarration:
        'You snap the iron padlock on the northeast shed, and **five trembling Kituva villagers** spill into the sunlight weeping with relief! Scale-Kin outriders emerge quietly from the orchard tree-line to escort them safely back to Kituva.',
      startTurnId: 'turn-s9-vill-1',
      returnNodeId: 's9-orchard-hub',
      nextNodeId: 's9-farmhouse-combat',
      turns: {
        'turn-s9-vill-1': {
          id: 'turn-s9-vill-1',
          speakerName: 'Freed Kituva Villagers',
          speakerRole: 'Rescued Captives',
          text: '"Thank the Sunbough! The main column marched Kolnaka and the rest across the river ford barely two hours ago—and beware the giant frog-priest holed up in the stone barn, he pretends to beg for mercy right before unleashing lightning!"',
          options: [
            {
              id: 'opt-s9-vill-heal',
              label: '[Medicine] Tend their rope-burns and entrust them to Krezak’s Scale-Kin scouts for safe escort home.',
              setsFlag: 's9_five_villagers_saved',
              concludesConversation: true,
              outcomes: {
                success:
                  'Every villager reaches Krezak’s waiting riders safely—five lives saved already!',
              },
            },
            {
              id: 'opt-s9-vill-ask-mobogo',
              label: '[Investigation] Ask what else they overheard the frog-priest and raiders discussing inside the barn.',
              stayOnTurn: true,
              setsFlag: 's9_mobogo_ruse_warned',
              outcomes: {
                success:
                  '"They argued about hauling barrels of salt-fish north to a place called the **Prison of the Vacant Eye**—and the barn commander hates the cyclops warden!"',
              },
            },
            {
              id: 'opt-s9-vill-return',
              label: 'See the villagers safely off and turn back toward the Baobab Orchard yard.',
              setsFlag: 's9_five_villagers_saved',
              concludesConversation: true,
              outcomes: {
                success:
                  'With the shed empty and safe, you turn your attention toward the ominous southeast barn.',
              },
            },
            {
              id: 'opt-s9-vill-ask-kolnaka',
              label: '[Diplomacy / Empathy] Ask tenderly how Kolnaka and Iboka held up on the march—and promise you will bring every single one home.',
              skill: 'diplomacy',
              dc: 23,
              stayOnTurn: true,
              outcomes: {
                success:
                  'An elder squeezes your wrist through tears: "Kolnaka sang Kituva river-hymns the whole march to keep the children calm—and Iboka dropped red-clay beads along every bend north toward the cliff-prison!"',
                failure:
                  'They wipe their eyes gratefully and point straight toward the northern river ford.',
              },
            },
          ],
        },
      },
    },
    's9-farmhouse-combat': {
      id: 's9-farmhouse-combat',
      type: 'combat',
      title: 'Grulla the Dreaming',
      location: 'Baobab Orchard · Farmhouse Main Room (30×20)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.farmhouseRitualist),
      victoryFlag: 's9_farmhouse_won',
      victoryNarration:
        'Grulla sinks into her own spiral, still trying to remember the last word. Snoring comes from behind the bunk room door. Then it stops.',
      allowPostCombatRecovery: true,
      nextNodeId: 's9-bunkroom-combat',
    },
    's9-bunkroom-combat': {
      id: 's9-bunkroom-combat',
      type: 'combat',
      title: 'The Bunk Room',
      location: 'Baobab Orchard · Bunk Room (30×20)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.farmhouseBunkroom),
      victoryFlag: 's9_bunkroom_won',
      victoryNarration:
        'The farmhouse is quiet. Only the barn is left, and whatever is croaking in it.',
      allowPostCombatRecovery: true,
      nextNodeId: 's9-orchard-path-combat',
    },

    // Mobogo Fake Surrender Parley -> Combat
    's9-mobogo-parley': {
      id: 's9-mobogo-parley',
      type: 'conversation',
      title: 'Storage Barn (B6): The Mire-Toad Mobogo’s Fake Surrender',
      location: 'Baobab Orchard · L-Shaped Storage Barn (30×20)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.baobabOrchard.url,
      introNarration:
        'Swinging open the double barn doors reveals a towering, wart-crowned **Mire-Toad Mobogo** kneeling beside two hay-wagons with webbed hands raised innocently in the air while bog-reeds rustle softly in the rafters above!',
      startTurnId: 'turn-s9-mobogo-1',
      returnNodeId: 's9-mobogo-combat',
      nextNodeId: 's9-mobogo-combat',
      turns: {
        'turn-s9-mobogo-1': {
          id: 'turn-s9-mobogo-1',
          speakerName: 'Mire-Toad Mobogo',
          speakerRole: 'Bog-Priest Ambusher',
          text: '"Croak—mercy, noble teachers! Mean Knights forced poor humble priest to watch wagons! Step closer, take my little bronze staff—I surrender completely!"',
          options: [
            {
              id: 'opt-s9-mobogo-sense',
              label: '[Sense Motive] Pierce the Mobogo’s theatrical groveling and spot the two Bog Scouts crouched behind the wagons!',
              dc: 25,
              isSecret: true,
              checkAction: 'sense-motive',
              setsFlag: 's9_saw_mobogo_ambush',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Complete fraud! His throat-sac is already swelling with a sonic croak spell while two scouts notch poisoned darts behind the barrels—you seize initiative cleanly and spoil their ambush!',
                success:
                  'You spot the hidden crossbowmen behind the wagons before stepping into range—nobody gets caught flat-footed!',
                failure:
                  'You step cautiously across the threshold as the Mobogo’s fake whine suddenly flips into a deafening battle-croak!',
              },
            },
            {
              id: 'opt-s9-mobogo-intimidate',
              label: '[Intimidation] Order him to kick his bronze staff ten feet across the floor and tell his hidden rafters-scouts to drop their bows!',
              skill: 'intimidation',
              dc: 26,
              setsFlag: 's9_saw_mobogo_ambush',
              concludesConversation: true,
              outcomes: {
                success:
                  'Startled that you spotted his scouts instantly, the Mobogo snarls and loses his surprise advantage as combat erupts!',
                failure:
                  'The Mobogo cackles wetly and unleashes a wave of bog-magic as his scouts spring out!',
              },
            },
            {
              id: 'opt-s9-mobogo-strike',
              label: 'Refuse to fall for a slaver’s trick—fan out around the barn doorway and attack!',
              tone: 'Bold',
              concludesConversation: true,
              outcomes: {
                success:
                  'The Mobogo drops his fake tears instantly and leaps atop the supply cart!',
              },
            },
            {
              id: 'opt-s9-mobogo-rk-nature',
              label: '[Recall Knowledge: Nature / Religion] Identify the Mobogo’s marsh-cult traditions and sonic croak tactics before stepping inside.',
              skill: 'nature',
              dc: 25,
              isSecret: true,
              stayOnTurn: true,
              outcomes: {
                success:
                  'Mire-Toad Mobogos are cunning amphibious spellcasters who pair sonic croak waves with engulfing tongues—spread out across the barn doorway so one blast can’t hit everyone!',
                failure:
                  'Its slick green hide and resonant throat-sac mark it as a dangerous bog-cult shaman.',
              },
            },
          ],
        },
      },
    },

    's9-mobogo-combat': {
      id: 's9-mobogo-combat',
      type: 'combat',
      victoryFlag: 's9_mobogo_combat_won',
      title: 'Storage Barn: Mire-Toad Mobogo & Bog Scouts',
      location: 'Baobab Orchard Storage Barn (30×20)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.baobabMobogoBarn),
      allowPostCombatRecovery: true,
      nextNodeId: 's9-orchard-path-combat',
    },

    // ── 6. RIVER FORD: WOUNDED BEHEMOTH HIPPOPOTAMUS ───────────────────────
    's9-hippo-parley': {
      id: 's9-hippo-parley',
      type: 'conversation',
      title: 'Crossing the River: The Wounded Behemoth Hippopotamus',
      location: 'Turquoise Savanna River Ford (24×16)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.crossingTheRiver.url,
      introNarration:
        'North of the orchard, the raiders’ tracks plunge directly across a shimmering turquoise river ford. Thrashing waist-deep in the central sandbar is a colossal **Huge Behemoth Hippopotamus**—bellowing in agony with a barbed black-iron Knights of the Squall boar-spear lodged painfully behind its shoulder!',
      startTurnId: 'turn-s9-hippo-1',
      returnNodeId: 's9-hippo-combat',
      nextNodeId: 's9-hippo-combat',
      turns: {
        'turn-s9-hippo-1': {
          id: 'turn-s9-hippo-1',
          speakerName: 'Wounded Behemoth Hippopotamus',
          speakerRole: 'Territorial River Titan',
          text: 'White foam boils around the massive beast’s jaws as it warns everyone off the shallow ford—clearly terrified that you mean to stab it again just like the cruel raiders who crossed before you.',
          options: [
            {
              id: 'opt-s9-hippo-heal',
              label: '[Nature / Medicine] Soothe the terrified titan from the riverbank, carefully draw out the barbed raider spear, and channel healing magic into its flank!',
              skill: 'medicine',
              dc: 25,
              setsFlag: 's9_hippo_healed',
              concludesConversation: true,
              choice: {
                id: 's9_river_hippo',
                value: 'healed_peacefully',
                summary: 'Extracted the raiders’ barbed spear and healed the Behemoth Hippopotamus, earning peaceful passage across the ford.',
                traits: ['compassionate', 'nature', 'healer'],
              },
              outcomes: {
                criticalSuccess:
                  'As the jagged spear slides free and golden light seals the wound, the Behemoth Hippopotamus blows a gentle spray of mist, nudges a dropped raider satchel onto the bank, and parts the current calmly while your cohort crosses! (Full 80 XP Peaceful Bypass!)',
                success:
                  'Your calm voice and healing salve ease the giant’s panic; it sinks contentedly into the deep southern eddy, leaving the sandbar wide open! (Full 80 XP Peaceful Bypass!)',
                failure:
                  'A sudden jolt of pain makes the huge beast panic and lunge across the shallows!',
              },
            },
            {
              id: 'opt-s9-hippo-nature',
              label: '[Nature / Animal Empathy] Speak calmly in primal tones, offering sweet baobab fruit from the orchard to prove you are Sunbough friends!',
              skill: 'nature',
              dc: 25,
              setsFlag: 's9_hippo_healed',
              concludesConversation: true,
              outcomes: {
                success:
                  'The hippopotamus crunches the sweet fruit happily, rolls lazily off the sandbar, and lets you wade across without a scratch! (Full 80 XP Peaceful Bypass!)',
                failure:
                  'Still furious from the barbed spear in its hide, the titan opens its enormous jaws and charges!',
              },
            },
            {
              id: 'opt-s9-hippo-sense',
              label: '[Recall Knowledge: Nature] Assess the beast’s wound and temperament from the driftwood bank before approaching.',
              skill: 'nature',
              dc: 23,
              isSecret: true,
              stayOnTurn: true,
              outcomes: {
                success:
                  'This hippopotamus isn’t malicious—only terrified by the iron spear jammed in its flank! Calming or healing it avoids a brutal brawl in waist-deep water.',
                failure:
                  'Its jaws can snap a river-skiff cleanly in two—watch your footing on the slick driftwood!',
              },
            },
            {
              id: 'opt-s9-hippo-fight',
              label: 'Force your way across the ford with weapons ready to subdue the charging titan!',
              tone: 'Bold',
              concludesConversation: true,
              outcomes: {
                success:
                  'Water explodes skyward as the Behemoth Hippopotamus surges across the sandbar!',
              },
            },
          ],
        },
      },
    },

    's9-hippo-combat': {
      id: 's9-hippo-combat',
      type: 'combat',
      victoryFlag: 's9_hippo_combat_won',
      title: 'River Ford: Behemoth Hippopotamus',
      location: 'Turquoise Savanna River Ford (24×16)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.riverHippopotamus),
      allowPostCombatRecovery: true,
      nextNodeId: 's9-stragglers-combat',
    },

    // ── 7. RAIDER STRAGGLERS & INTERROGATION ───────────────────────────────
    's9-stragglers-combat': {
      id: 's9-stragglers-combat',
      type: 'combat',
      victoryFlag: 's9_stragglers_combat_won',
      title: 'Stepping-Stone Creek: Knights of the Squall Stragglers',
      location: 'Palm-Fringed Creek Crossing (18×12)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.raiderStragglers),
      allowPostCombatRecovery: true,
      nextNodeId: 's9-stragglers-interrogation',
    },

    's9-stragglers-interrogation': {
      id: 's9-stragglers-interrogation',
      type: 'conversation',
      title: 'Interrogating the Stragglers: Road to the Vacant Eye',
      location: 'Northern Creek Crossing · Foothills of the Drowned Reaches',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.drownedReachesOverview.url,
      introNarration:
        'As the final storm-cloaked brute yields beside the stepping-stones, you unroll his oilskin dispatch map—revealing a jagged crag carved like a colossal one-eyed skull barely half a day’s climb north: **The Prison of the Vacant Eye**!',
      startTurnId: 'turn-s9-inter-1',
      returnNodeId: 's9-debrief',
      nextNodeId: 's9-debrief',
      turns: {
        'turn-s9-inter-1': {
          id: 'turn-s9-inter-1',
          speakerName: 'Captured Squall Straggler',
          speakerRole: 'Surrendered Raider',
          text: '"Alright, alright—don’t fry me! We were marching the Kituva captives up to the **Prison of the Vacant Eye** so **Warden Yonsa** and the cyclops oracle **Halbrix Far-Sight** can hold ’em until Boss **Ajban Kimora** calls for ’em in **Julara**!"',
          options: [
            {
              id: 'opt-s9-inter-entrances',
              label: '[Intimidation / Diplomacy] Press him for every secret entrance, guard rotation, and hazard around the Prison of the Vacant Eye!',
              skill: 'intimidation',
              dc: 25,
              setsFlag: 's9_vacant_eye_intel',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'He spills EVERYTHING: four ways inside—(1) the frontal **Eye Ledge** where guards accept cult passwords, (2) hopping tooth-boulders into the **Giant Riding Frog Pen**, (3) a **secret rock-door** tucked in the southwest cliffside, and (4) an **underwater flooded sea-cave** leading to the lower cells!',
                success:
                  'He sketches both the frontal Eye Ledge approach and the giant riding-frog moat below, confirming Warden Yonsa’s obsession with bad poetry.',
                failure:
                  'He mutters fearfully about cyclops giants and catfolk wardens before clamming up.',
              },
            },
            {
              id: 'opt-s9-inter-mercy',
              label: '[Compassionate Mercy] Offer fair treatment under Kafira law if he gives you the cult’s current Eye Ledge password and surrenders peacefully to Krezak’s patrols.',
              skill: 'diplomacy',
              dc: 25,
              setsFlag: 's9_vacant_eye_password',
              concludesConversation: true,
              outcomes: {
                success:
                  'Relieved to escape Ajban’s murderous cult, he whispers the current passphrase (*"Four shadows drink the storm"*) and points out the hidden cliffside ledge!',
                failure:
                  'He gives you the mountain’s bearings honestly, though he doesn’t know tonight’s fresh passphrase.',
              },
            },
            {
              id: 'opt-s9-inter-sense',
              label: '[Sense Motive] Check whether Kolnaka and the Kituva captives are still alive inside the Vacant Eye right now.',
              dc: 24,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              outcomes: {
                success:
                  'He isn’t lying—most captives are still being sorted at the Vacant Eye right now, though the first small batch may already be slated for transfer forty miles north to Julara!',
                failure:
                  'His eyes dart nervously toward the looming storm-peaks to the north.',
              },
            },
            {
              id: 'opt-s9-inter-march',
              label: 'Bind the raiders for Krezak’s scouts, mark the skull-crag on your chart, and prepare for Session 10!',
              setsFlag: 's9_vacant_eye_located',
              concludesConversation: true,
              outcomes: {
                success:
                  'Through parting rainclouds to the north, the colossal stone brow of the **Prison of the Vacant Eye** stares down over the valley!',
              },
            },
          ],
        },
      },
    },

    // ── 8. SESSION 9 DEBRIEF (LEVEL 10) ────────────────────────────────────
    's9-debrief': {
      id: 's9-debrief',
      type: 'debrief',
      title: 'Session 9 Complete — Savanna Allied & Level 10 Reached!',
      location: 'Foothills Beneath the Prison of the Vacant Eye',
      xpAward: 1000,
      // 1100 gp for the party of four.
      goldAwardPerPc: 275,
      reputationAward: 5,
      factionAffected: 'Grand Archive',
      setsFlag: 's9_vacant_eye_located',
      baseSummary:
        'You have completed **Book 3, Chapter 2 (*Vanished Villagers*)** and reached **Level 10**! Five Kituva villagers are already riding home under Scale-Kin escort, the proud **Savanna Scale-Lords** stand beside Sunbough, and the trail of **Kolnaka** and the Knights of the Squall leads straight up the rain-slick cliffs to the **Prison of the Vacant Eye**!',
      chronicleSummary:
        'Completed Book 3, Chapter 2 (Vanished Villagers & Savanna Scale-Lords): tended Kituva after the raid, crossed the Baobab Plains past the Kongamato and Graveknight Bharla Sajor, allied with the Savanna Scale-Lords & Prodigy Vesk, liberated the Baobab Orchard, and tracked the captives to the Prison of the Vacant Eye (Level 10).',
      nextArcTeaser:
        'Next in Chapter 10 (Prison of the Vacant Eye): find a way into the skull-shaped cyclops mountain, and free Iboka, Gully and the remaining captives.',
    },
  },
};
