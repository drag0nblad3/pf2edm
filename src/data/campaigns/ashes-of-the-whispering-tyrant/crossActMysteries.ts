import { ASHES_BACKDROP_URIS } from './artMetadata';
import type {
  ChaseScene,
  ConversationScene,
  ExplorationScene,
  OptionalPuzzle,
  SessionNode,
} from '../../../types/pf2e';

/**
 * Campaign-spanning multi-act mysteries, secret hub leads, master puzzles,
 * and major narrative branching routes across Acts I–VII of
 * Ashes of the Whispering Tyrant:
 *
 * 1. The Seventh Lantern Conspiracy (Acts I -> II -> IV -> VI):
 *    S5 Secret Hub Lead (Seal #19 Audit) -> S7 Turn Evelina & Arrest Cassian Vesper Tribunal
 *    -> S15 Evelina's Phylactery Collapse Ritual (or escaped Vesper interrogation) -> S20 Coalition payoff.
 * 2. The Oath of Sir Malrik (Acts I -> II -> III -> IV -> VI):
 *    S12 Redemption Reckoning & Ash-Funeral Branch -> S13 Secret Third Bridge Remnant Hub Lead
 *    & Underground Sluice Flank -> S22 Third Bridge Assault Banner.
 * 3. The Sunken Lantern Reef Run (Act IV -> Act V):
 *    S17 War-Chart Strategic Split -> 2-Scene Naval Reef Chase & Stern-Castle Sabotage route.
 * 4. The Fivefold Seal-Chord Master Puzzle (Acts I -> II -> III -> IV -> V -> VII):
 *    S24 Master 5-Dial Resonance Lock -> S24 Harmonic Breach alternate route & Secret Third Ending.
 */

// =============================================================================
// ARC 1: THE SEVENTH LANTERN CONSPIRACY (S5 Secret Lead, S7 Tribunal, S15 Ritual)
// =============================================================================

export const S5_LEAD_SEAL_AUDIT: ExplorationScene = {
  id: 'ashes-s5-lead-seal-audit',
  type: 'exploration',
  title: 'Audit of Palatine Seal #19 · The Seventh Lantern',
  location: 'Lepidstadt Palatine Hall · Sealed Diplomatic Pouch Vault',
  backdropUrl: ASHES_BACKDROP_URIS.lepidstadtHall,
  narration:
    'Acting on the suspicious Palatine double-key countermark and Brother Corvus’s ciphered *PYRE* manifest naming *"Lantern Seven — Seal #19"*, you slip into the midnight diplomatic pouch room behind Lady Dracov’s chambers. Stacks of wax-stamped border dispatches sit beside a locked brass clerk’s strongbox bearing the monogram **C.V.**',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s5-vesper-wax-die',
      label: 'Inspect the monogrammed strongbox for Palatine Seal #19',
      description: 'Compare the brass wax die inside against Corvus’s forged border dispatches (Thievery or Society DC 20).',
      skill: 'society',
      dc: 20,
      setFlagOnSuccess: 'ashes_s5_vesper_die_found',
      noticesSeedId: 'ashes-seed-seventh-lantern',
      outcomes: {
        criticalSuccess:
          'Bullseye! Inside Clerk-Archivist **Cassian Vesper’s** private strongbox sits a duplicate Seal #19 die notched with the exact Whispering Way siphon mark—plus a carbon copy routing Tamrivena’s salt-cart schedule and Lepidstadt’s auction waivers straight to **Countess Evelina** in Caliphas!',
        success:
          'You match the notched Seal #19 wax die to Lady Dracov’s trusted courier-clerk **Cassian Vesper**, linking his desk directly to Corvus’s border ambushes and House Evelina.',
        failure:
          'A smear of rose-colored wax and burned paper edges still confirm someone at Desk #19 leaked Lastwall routes to Caliphas.',
      },
    },
    {
      id: 'hs-s5-cipher-copy',
      label: 'Copy the hidden Caliphas liquidation schedule beneath the blotter',
      description: 'Lift the pressure-impressions from Vesper’s leather desk blotter (Crafting or Stealth DC 20).',
      skill: 'crafting',
      dc: 20,
      setFlagOnSuccess: 'ashes_s5_evelina_betrayal_note',
      goldFoundGp: 30,
      outcomes: {
        criticalSuccess:
          'Rubbing charcoal across the leather blotter reveals a chilling Whispering Way margin note: *"Once Evelina empties her vaults for Carrion Hill, liquidate House Evelina before dawn."* Plus 30 gp in hush-coin!',
        success:
          'The blotter impression reveals that the Whispering Way plans to betray Countess Evelina once Carrion Hill’s shipment clears—leverage she does not yet suspect! You also pocket 30 gp in bribe silver.',
        failure: 'Heavy ink smears obscure the fine lines beneath the blotter.',
      },
    },
  ],
  nextLabel: 'Return to Lepidstadt Hub',
  nextNodeId: 'ashes-s5-lepidstadt-hub',
  returnNodeId: 'ashes-s5-lepidstadt-hub',
};

export const S7_VESPER_TRIBUNAL: ConversationScene = {
  id: 'ashes-s7-vesper-tribunal',
  type: 'conversation',
  title: 'Tribunal of the Seventh Lantern',
  location: 'Caliphas · Palatine Courier Vault (Before Dawn)',
  backdropUrl: ASHES_BACKDROP_URIS.lepidstadtHall,
  npcId: 'ashes-npc-lady-ilona-dracov',
  restAvailability: 'short_only',
  introNarration:
    'No swords are drawn across Countess Evelina’s banquet marble. Confronted with your cross-act proof that **Clerk-Archivist Cassian Vesper**—the Whispering Way’s Seventh Lantern inside the Palatine Council—already signed her house’s death warrant, Evelina seals a cold blood-signed counter-ledger and hands over her full Carrion Hill shipping manifest in exchange for dawn amnesty.\n\nOne hour before sunrise, you and Lady Ilona Dracov kick open the Palatine Courier Vault in Caliphas—catching **Cassian Vesper** in the act of burning Seal #19’s ciphers in an iron brazier!',
  startTurnId: 'turn-s7-vesper-ambush',
  returnNodeId: 'ashes-s7-debrief',
  nextNodeId: 'ashes-s7-debrief',
  turns: {
    'turn-s7-vesper-ambush': {
      id: 'turn-s7-vesper-ambush',
      speakerName: 'Clerk-Archivist Cassian Vesper',
      speakerRole: 'The Seventh Lantern · Compromised Palatine Courier-Master',
      text: '"Lady Dracov?! Wait—put those warrants down! You cannot possibly trust the sworn word of a Caliphas vampire over twelve years of loyal council service! They threatened my sister’s vineyard outside Tamrivena—what was a clerk supposed to do against Magister Vorath?!"',
      options: [
        {
          id: 'opt-s7-vesper-dracov-justice',
          label: 'Hand Vesper’s notched Seal #19 die and Evelina’s ledger to Lady Dracov for a public Palatine trial.',
          tone: 'Principled',
          setsFlag: 'ashes_s7_vesper_arrested',
          nextTurnId: 'turn-s7-dracov-verdict',
          choice: {
            id: 'ashes_s7_vesper_fate',
            value: 'palatine_trial',
            scope: 'party',
            summary: 'The squad arrested Cassian Vesper cleanly in Caliphas and handed the Seventh Lantern over to Lady Dracov’s tribunal.',
            traits: ['principled', 'lawful'],
            dmHook: 'Lady Dracov’s coalition authority in Act VI (S20) stands unshakable.',
          },
          outcomes: {
            success:
              'Lady Dracov’s face turns to carved granite as she snaps iron manacles onto her former clerk’s wrists: "You sold Tamrivena’s salt-carts and Lastwall’s living smiths for comfort, Cassian. You will answer before every county magistrate."',
          },
        },
        {
          id: 'opt-s7-vesper-extract-cipher',
          label: 'Force Vesper to surrender Vorath’s full Vigil relay cipher before the guards haul him away (Intimidation or Society DC 21).',
          tone: 'Ruthless',
          skill: 'intimidation',
          dc: 21,
          setsFlag: 'ashes_s7_vesper_arrested',
          nextTurnId: 'turn-s7-dracov-verdict',
          choice: {
            id: 'ashes_s7_vesper_fate',
            value: 'cipher_extracted',
            scope: 'party',
            summary: 'The squad broke Cassian Vesper’s nerve during his arrest, seizing Magister Vorath’s complete Vigil relay notes.',
            traits: ['sharp', 'ruthless'],
            dmHook: 'Provides early Vigil relay proof alongside Evelina’s shadow-pact.',
          },
          outcomes: {
            criticalSuccess:
              'Vesper collapses onto the flagstones sobbing and coughs up the hidden copper tube inside his boot—holding Vorath’s full Vigil relay frequencies!',
            success:
              'Shaken to the bone, Vesper surrenders his backup cipher ledger before Palatine bailiffs drag him out in chains.',
            failure:
              'Vesper spits defiant curses as Palatine bailiffs haul him away, though Dracov’s clerks still salvage half his burned notes.',
          },
        },
      ],
    },
    'turn-s7-dracov-verdict': {
      id: 'turn-s7-dracov-verdict',
      speakerName: 'Lady Ilona Dracov',
      speakerRole: 'Ustalavic Palatine Council Magistrate',
      text: '"You exposed a traitor at my own elbow without burning half of Caliphas down—and forced Countess Evelina to turn her shadow-agents against the Whispering Way to save her own skin. Take her sealed Carrion Hill map and my personal Master Cipher warrant. When you reach Vigil, Evelina owes you one shadow-debt—do not hesitate to collect it."',
      options: [
        {
          id: 'opt-s7-seal-tribunal',
          label: '"Carrion Hill’s captive smiths are next—hold the Seventh Lantern tight until this war is over."',
          setsFlag: 'ashes_vampire_court_broken',
          concludesConversation: true,
          outcomes: {
            success:
              'With Cassian Vesper in iron chains and Countess Evelina bound by her nocturnal pact (`ashes_s7_evelina_turned`), you march toward Carrion Hill holding both the full catacomb layout and a secret shadow-ally for Act IV!',
          },
        },
      ],
    },
  },
};

export const S15_PHYLACTERY_COLLAPSE: ExplorationScene = {
  id: 'ashes-s15-phylactery-collapse',
  type: 'exploration',
  title: 'Countess Evelina’s Shadow-Debt · Shattering the Mirror-Ward',
  location: 'Vorath’s Undercroft · Outer Phylactery Resonance Ring',
  backdropUrl: ASHES_BACKDROP_URIS.caliphasFoundry,
  restAvailability: 'none',
  restReason: 'The silver counter-key Evelina’s courier slipped into your hand is humming—crack Vorath’s outer phylactery ring before he rallies his choir!',
  narration:
    'True to her Act II blood-pact, Countess Evelina’s nocturnal courier left a razor-thin silver tuning-prism tucked inside your Vigil pack: **the exact harmonic counter-key to Magister Vorath’s Phylactery Choir**! As Vorath sneers from his floating dais, you slam Evelina’s silver prism straight into the vault’s outer floor-conduit, triggering a catastrophic resonance backlash across his defensive chorus!',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s15-drive-counterkey',
      label: 'Drive Evelina’s silver counter-key into Vorath’s choir anchor',
      description: 'Collapse the Lich’s outer Phylactery Choir before combat joins (Arcana, Religion, or Thievery DC 29).',
      skill: 'arcana',
      dc: 29,
      setFlagOnSuccess: 'ashes_s15_choir_shattered',
      goldFoundGp: 350,
      outcomes: {
        criticalSuccess:
          'Blinding silver feedback surges through the obsidian floor! Vorath’s entire **Phylactery Choir** implodes into silent ash before drawing a single breath, cracking his crystal soul-cage and spilling 350 gp in enchanted vault seals across the tiles!',
        success:
          'Evelina’s counter-key shatters the choir’s arcane tether—wiping the **Phylactery Choir** clean out of the battle and leaving Vorath exposed beside his Bone-Guard!',
        failure:
          'Sparks rip across the tiles—even half-aligned, Evelina’s silver prism disrupts the **Phylactery Choir’s** summoning anchor and removes them from the fight!',
      },
    },
  ],
  nextLabel: 'Strike the Exposed Lich Magister Vorath!',
  nextNodeId: 'ashes-s15-vorath-combat',
};

// =============================================================================
// ARC 3: THE OATH OF SIR MALRIK (S12 Redemption Funeral, S13 Secret Lead & Flank)
// =============================================================================

export const S12_MALRIK_ASH_FUNERAL: ExplorationScene = {
  id: 'ashes-s12-malrik-ash-funeral',
  type: 'exploration',
  title: 'Ash-Funeral of the Third Sun-Lance',
  location: 'Broken Bridge to Vigil · Consecrated Center Pier',
  backdropUrl: ASHES_BACKDROP_URIS.brokenBridge,
  restAvailability: 'short_only',
  narration:
    'Silence washes over the mist-filled gorge. Hearing the exact roll of four hundred Vigil citizens who escaped alive because he held this span—and confronted with proof of the Whispering Way’s false soul-rivet hammered into his dying chest—**Sir Malrik** lowers his greatsword.\n\nWith both iron gauntlets, the Graveknight grips the violet-glowing rivet bolted into his own breastplate and wrenches it free in a shower of blinding amber fire. Dropping to one knee before the ruined Ozem Bridge-Chapel, his voice echoes clear and human for the first time in years: *"Four hundred lived… then my watch is finally done. Carry our Third Bridge standard back into Vigil, Wardens—my men still wait in the dark beneath the square."*',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s12-claim-purged-standard',
      label: 'Consecrate Sir Malrik’s ash and lift the Purged Third Bridge Standard',
      description: 'Complete the Pharasmin watch-release rite at Consecration Site 3 and claim the redeemed standard of the Third Sun-Lance (Religion or Diplomacy DC 25).',
      skill: 'religion',
      dc: 25,
      setFlagOnSuccess: 'ashes_s12_malrik_banner_claimed',
      goldFoundGp: 280,
      outcomes: {
        criticalSuccess:
          'Sir Malrik’s cursed plate crumbles into clean silver dust as **Consecration Site 3** blazes across the gorge! His sun-gold **Third Bridge Standard** ignites in your hands alongside 280 gp in untouched Ozem regimental seals—ready to command the phantom garrison still lingering beneath ruined Vigil!',
        success:
          'Consecrated warmth floods the bridge-chapel as Malrik passes cleanly into Pharasma’s peace. You lift the **Purged Third Bridge Standard** and 280 gp in Ozem seals.',
        failure:
          'Even as the violet embers cool gently to grey, the **Third Bridge Standard** stands upright in the stone—waiting for your squad to carry it into Vigil.',
      },
    },
  ],
  derivedFlags: [
    { requiresAll: ['ashes_s12_malrik_redeemed'], setsFlag: 'ashes_malrik_unmade' },
    { requiresAll: ['ashes_s12_malrik_redeemed'], setsFlag: 'ashes_consecration_site_3' },
    { requiresAll: ['ashes_s12_malrik_redeemed'], setsFlag: 'ashes_s12_malrik_banner_claimed' },
  ],
  nextLabel: 'Hold Watch at the Newly Consecrated Bridge-Chapel',
  nextNodeId: 'ashes-s12-act3-downtime',
};

export const S13_LEAD_THIRD_BRIDGE: ConversationScene = {
  id: 'ashes-s13-lead-third-bridge',
  type: 'conversation',
  title: 'Muster of the Third Bridge Remnant',
  location: 'Ruins of Vigil · Sunken Sun-Lance Muster Crypt',
  backdropUrl: ASHES_BACKDROP_URIS.ruinsOfVigil,
  introNarration:
    'The moment you carry Sir Malrik’s redeemed **Third Bridge Standard** past Vigil’s east gate, a faint silver trumpet answers from an iron cellar grate beneath Monument Row! Descending the ash-draped steps, you find twelve translucent, armor-clad spectral knights of the Third Sun-Lance standing silently at attention—not bound by Tar-Baphon, but waiting endlessly for their commander’s dismissal.',
  startTurnId: 'turn-s13-remnant',
  returnNodeId: 'ashes-s13-vigil-recon-hub',
  nextNodeId: 'ashes-s13-vigil-recon-hub',
  turns: {
    'turn-s13-remnant': {
      id: 'turn-s13-remnant',
      speakerName: 'Banner-Sergeant Aldous of the Third Sun-Lance',
      speakerRole: 'Lingering Spectral Watchman of Vigil',
      text: '"That standard… Sir Malrik’s sun-gold pennon, clean of ash and violet fire! Did the Commander truly pass free? Speak true, living wardens—is the Third Bridge finally relieved?"',
      options: [
        {
          id: 'opt-s13-relieve-remnant',
          label: 'Lower Malrik’s standard in salute and speak the watch-relief oath: "Four hundred lived. Your Commander passed free—stand down in honor."',
          tone: 'Solemn',
          setsFlag: 'ashes_s13_remnant_oath_sworn',
          concludesConversation: true,
          choice: {
            id: 'ashes_s13_remnant_fate',
            value: 'honored_relief',
            scope: 'party',
            summary: 'The squad relieved the phantom Third Sun-Lance beneath Vigil with Sir Malrik’s redeemed standard, earning the Cathedral Sluice-Key.',
            traits: ['honorable', 'solemn'],
            dmHook: 'Unlocks the hidden Underground Sluice Flank straight past Vigil’s outer barricades.',
          },
          outcomes: {
            success:
              'Twelve spectral longswords flash upward in one thunderous, silent salute! Sergeant Aldous lays a gleaming iron **Cathedral Flood-Sluice Key** onto your gauntlet: "Take the lower water-tunnel beneath Monument Plaza—it surfaces directly behind the Whispering Way’s parade-street choir! Now let us join the Commander in peace."',
          },
        },
      ],
    },
  },
};

export const S13_SLUICE_FLANK: ExplorationScene = {
  id: 'ashes-s13-sluice-flank',
  type: 'exploration',
  title: 'The Third Bridge Cathedral Flood-Sluice',
  location: 'Ruins of Vigil · Subterranean Sluice Tunnel',
  backdropUrl: ASHES_BACKDROP_URIS.ruinsOfVigil,
  restAvailability: 'short_only',
  maxShortRests: 1,
  narration:
    'Guided by the phantom Third Sun-Lance’s iron key, your squad slips down a dry Lastwall drainage vault running straight underneath the enemy barricade and Monument Plaza! Overhead, armored graveknight patrols march obliviously across the cobbles while your team emerges right behind the Rancorous Priesthood’s parade-street flank!',
  allowExplorationActivityPick: true,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s13-sluice-cache',
      label: 'Unlock the Third Sun-Lance emergency armory chest inside the sluice',
      description: 'Claim the regiment’s untouched consecrated silver reserve before springing the rear ambush (Thievery or Religion DC 27).',
      skill: 'religion',
      dc: 27,
      setFlagOnSuccess: 'ashes_s13_sluice_armory_opened',
      goldFoundGp: 320,
      outcomes: {
        criticalSuccess:
          'You unlock a dry cedar chest holding 320 gp in stamped Ozem silver bars and pristine tactical chalk maps of the parade courtyard!',
        success:
          'You recover 320 gp in untouched regimental silver from the subterranean armory chest.',
        failure:
          'Rusty iron clasps hold tight, though the exit grate right behind Parade Street swings open silently.',
      },
    },
  ],
  nextLabel: 'Emerge Behind the Parade-Street Phalanx!',
  nextNodeId: 'ashes-s13-banners-combat',
};

// =============================================================================
// ARC 4: THE SUNKEN LANTERN REEF NAVAL ROUTE SPLIT (S17 Command, Chase, Sabotage)
// =============================================================================

export const S17_CHART_DECISION: ConversationScene = {
  id: 'ashes-s17-chart-decision',
  type: 'conversation',
  title: 'Course Across the Ashen Mere',
  location: 'Flagship Lantern’s Resolve · Wheelhouse Chart-Table',
  backdropUrl: ASHES_BACKDROP_URIS.encarthanLighthouse,
  npcId: 'ashes-npc-captain-maren-vess',
  restAvailability: 'short_only',
  introNarration:
    'Out beyond the wet bowsprit, twelve black-sail war-galleys form a barbed crescent blocking direct approach to the Isle of Terror. Two starkly different naval plans lie spread across the oilskin chart-table: a brutal frontal grapple-wedge through the center blockade, or a daring moonless **Sunken Lantern Reef Night-Run** threading submerged Lastwall wrecks to drop directly onto the enemy flagship’s exposed stern!',
  startTurnId: 'turn-s17-course',
  returnNodeId: 'ashes-s17-deck-muster',
  nextNodeId: 'ashes-s17-deck-muster',
  turns: {
    'turn-s17-course': {
      id: 'turn-s17-course',
      speakerName: 'Captain Maren Vess',
      speakerRole: 'Caliphas Flotilla Commodore',
      text: '"Speak the order, Wardens. Do we ram straight into the Marshal’s grappling line deck-to-deck—or if you brought true soundings from Vigil’s archivists, Vesper’s seized papers, or my weather-gauge, do we cut all lanterns and thread the **Sunken Lantern Reef** to hit his stern-castle blind?"',
      options: [
        {
          id: 'opt-s17-reef-run',
          label: 'Commit the flagship to the Sunken Lantern Reef Night-Run! (Requires Vigil Reef Charts, Vesper’s Soundings, or Captain Vess’s Weather-Gauge)',
          tone: 'Daring',
          requiresAnyFlag: [
            'ashes_s17_weather_gauge',
            'ashes_s14_reef_charts_recovered',
            'ashes_s15_vesper_charts_extracted',
          ],
          setsFlag: 'ashes_s17_reef_route_chosen',
          concludesConversation: true,
          choice: {
            id: 'ashes_s17_naval_strategy',
            value: 'sunken_reef_run',
            scope: 'party',
            summary: 'The squad took the flagship through the treacherous Sunken Lantern Reef by night to outflank the entire undead blockade.',
            traits: ['daring', 'strategic'],
            dmHook: 'Branches Session 17 into the 2-scene Reef Chase & Stern-Castle Sabotage naval arc.',
          },
          outcomes: {
            success:
              'Captain Vess grins fiercely and snuffs the binnacle lamp: "All hands silent! Hood the bow-lanterns, hard a-starboard—we are taking *Lantern’s Resolve* straight through the graveyard shoals!"',
          },
        },
        {
          id: 'opt-s17-direct-assault',
          label: '"Hold course dead ahead—lock grapples on the enemy vanguard and fight deck-to-deck!"',
          tone: 'Relentless',
          setsFlag: 'ashes_s17_direct_route_chosen',
          concludesConversation: true,
          choice: {
            id: 'ashes_s17_naval_strategy',
            value: 'direct_boarding',
            scope: 'party',
            summary: 'The squad drove the allied flotilla straight into the black-sail blockade for a relentless deck-to-deck boarding assault.',
            traits: ['bold', 'relentless'],
          },
          outcomes: {
            success:
              'Ser Halden Kerr draws his broadsword on the forecastle as all twelve ships sound brass boarding-horns across the dark water!',
          },
        },
      ],
    },
  },
};

export const S17_REEF_CHASE: ChaseScene = {
  id: 'ashes-s17-reef-chase',
  type: 'chase',
  title: 'Threading the Sunken Lantern Reef',
  location: 'Lake Encarthan · Submerged Crusade Wreck-Shoals',
  backdropUrl: ASHES_BACKDROP_URIS.encarthanLighthouse,
  restAvailability: 'none',
  restReason: 'Razor-sharp granite teeth and skeletal wreck-masts scrape inches beneath your keel—keep ahead of the sweeping ghost-searchlights!',
  narration:
    'With every lamp hooded, *Lantern’s Resolve* glides into the howling stone maze of the Sunken Lantern Reef. Overhead, sweeping green corpse-lights from the Marshal’s outer picket galleys rake the mist while shattered crusade hulls claw just beneath the foam. Pilot the flagship clean through the graveyard shoals before the blockade spots your wake!',
  quarryName: 'Sweeping Blockade Searchlight Line',
  maxRounds: 4,
  xpReward: 100,
  quarryLeadStart: 1,
  durationMinutes: 15,
  winFlag: 'ashes_s17_reef_threaded_clean',
  loseFlag: 'ashes_s17_reef_hull_scraped',
  winSummary:
    'Ghost-quiet mastery! *Lantern’s Resolve* slips past every outer picket galley undetected and drifts straight beneath the towering black stern-castle of the Marshal’s flagship!',
  loseSummary:
    'A jagged granite tooth shears splinters along the starboard strakes, forcing a breathless sprint through the spray—yet you still emerge clean behind the enemy blockade line under the flagship’s stern!',
  nextNodeId: 'ashes-s17-stern-sabotage',
  obstacles: [
    {
      id: 'obs-s17-wreck-masts',
      stageNumber: 1,
      title: 'Forest of Submerged Ozem Ship-Masts',
      description: 'Waterlogged iron yardarms and tangled rigging chains jut out of the surging lake troughs.',
      chasePointsRequired: 3,
      approaches: [
        { id: 'app-s17-1-nat', label: 'Read the whitewater eddies to call razor helm shifts (Nature)', skill: 'nature', dc: 32, flavor: 'Thread a needle between sunken bronze prows.' },
        { id: 'app-s17-1-surv', label: 'Navigate directly off the pre-fall Vigil reef soundings (Survival)', skill: 'survival', dc: 31, flavor: 'Track every submerged basalt spire by dead reckoning.' },
        { id: 'app-s17-1-ath', label: 'Man the twin stern steering sweeps against the crosscurrent (Athletics)', skill: 'athletics', dc: 32, flavor: 'Wrench the heavy oak hull hard to port in seconds.' },
      ],
    },
    {
      id: 'obs-s17-corpse-lights',
      stageNumber: 2,
      title: 'Sweeping Necrotic Picket-Lanterns',
      description: 'Two outer black-sail cutters swing emerald lantern beams straight across the leeward fog bank!',
      chasePointsRequired: 3,
      approaches: [
        { id: 'app-s17-2-stealth', label: 'Drop sails flush and drift silent inside the wave-shadow (Stealth)', skill: 'stealth', dc: 32, flavor: 'Turn the entire flagship into an invisible black silhouette.' },
        { id: 'app-s17-2-arc', label: 'Bend the swirling lake-mist into a brief refractive veil (Arcana)', skill: 'arcana', dc: 32, flavor: 'Scatter the emerald searchlight safely across empty water.' },
        { id: 'app-s17-2-rel', label: 'Mute your awakened Relics beneath blessed wool cloaks (Religion)', skill: 'religion', dc: 31, flavor: 'Hide every spark of consecrated light until the cutters pass.' },
      ],
    },
    {
      id: 'obs-s17-stern-eddy',
      stageNumber: 3,
      title: 'Boiling Stern-Wake of the Drowned Flagship',
      description: 'Towering black oak stern-galleries loom overhead as cold suction drags your bow toward the enemy rudder chains!',
      chasePointsRequired: 3,
      approaches: [
        { id: 'app-s17-3-acro', label: 'Leap the slick bowsprit to hook muffled grapples onto the stern gallery (Acrobatics)', skill: 'acrobatics', dc: 33, flavor: 'Anchor silent wool-wrapped hooks straight into the Marshal’s cabin window.' },
        { id: 'app-s17-3-thief', label: 'Snare and jam the enemy flagship’s massive bronze rudder-chain (Thievery)', skill: 'thievery', dc: 33, flavor: 'Lock the dread galley dead in the water.' },
        { id: 'app-s17-3-craft', label: 'Brace silk-padded fender spars to kiss the hull without a sound (Crafting)', skill: 'crafting', dc: 32, flavor: 'Bring both pitching hulls together softer than falling snow.' },
      ],
    },
  ],
};

export const S17_STERN_SABOTAGE: ExplorationScene = {
  id: 'ashes-s17-stern-sabotage',
  type: 'exploration',
  title: 'Silent Grapple Beneath the Marshal’s Stern-Castle',
  location: 'Enemy Black-Sail Flagship · Stern Powder-Deck & Anchor Well',
  backdropUrl: ASHES_BACKDROP_URIS.encarthanLighthouse,
  restAvailability: 'short_only',
  maxShortRests: 1,
  narration:
    'Bypassing the entire enemy vanguard line, you climb straight through the shattered stern-windows of the Marshal’s own flagship! Directly below the quarterdeck sits his humming **drowned anchor-fetish** and an unguarded naval pay-chest—cripple his stern-wards before bursting out onto the quarterdeck directly behind him!',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s17-sever-anchor-fetish',
      label: 'Shatter the Marshal’s drowned anchor-fetish beneath the rudder post',
      description: 'Break the necrotic ward feeding the black-sail flagship’s fog curtain (Religion, Crafting, or Thievery DC 32).',
      skill: 'religion',
      dc: 32,
      setFlagOnSuccess: 'ashes_s17_stern_flank_secured',
      goldFoundGp: 550,
      outcomes: {
        criticalSuccess:
          'You snap the rusted soul-anchor clean in half—cold mist evaporates across half a mile of lake, leaving the Marshal’s escort galleys stranded behind you as you seize 550 gp from his stern war-chest!',
        success:
          'The necrotic anchor-fetish cracks open, isolating the flagship quarterdeck and yielding 550 gp in salvaged naval sovereigns.',
        failure:
          'Sparks kick across the dark oak beams, drawing heavy iron boots overhead—time to burst straight onto the quarterdeck!',
      },
    },
  ],
  nextLabel: 'Burst Onto the Flagship Quarterdeck!',
  nextNodeId: 'ashes-s17-flotilla-combat',
};

// =============================================================================
// ARC 2: THE FIVEFOLD SEAL-CHORD MASTER PUZZLE & HARMONIC BREACH (S24)
// =============================================================================

export const S24_FIVEFOLD_MASTER_PUZZLE: OptionalPuzzle = {
  id: 'puz-s24-fivefold-seal-chord',
  title: 'The Fivefold Seal-Chord of the Shining Crusade',
  subtitle: 'Campaign-Spanning Five-Act Resonance Lock (Acts I → V → VII)',
  prompt:
    'Five obsidian tuning-monoliths circle the Sub-Sanctum landing—each carved to answer one of the five Consecration Sites spanning Sallowfield, Carrion Hill, Ozem’s Bridge, Vigil/Encarthan, and Adorak. Align all five harmonic tones gathered across your Level 1–20 journey to unlock the **Harmonic Breach** past the Pale Choir and awaken the **Fivefold Inversion** against the Second Radiant Fire!',
  clueFlags: [
    {
      flag: 'ashes_s2_reliquary_unlocked',
      hint: 'Act I (Sallowfield Hourglass Crypt): First Tone = Silver — the Hourglass of Rest.',
    },
    {
      flag: 'ashes_carrion_hill_cleared',
      hint: 'Act II (Carrion Hill Ossuary): Second Tone = Iron — the Anvil of Unbroken Bone.',
    },
    {
      flag: 'ashes_s11_coffer_triangulated',
      hint: 'Act III (Buried Ozem Vault): Third Tone = Ash — the Oath Kept in Silence.',
    },
    {
      flag: 'ashes_s14_soul_bell_rung',
      hint: 'Act IV (Vigil Cathedral Soul-Bell): Fourth Tone = Dawn — the Lantern Against the Tide.',
    },
    {
      flag: 'ashes_s18_prisms_aligned',
      hint: 'Act V (Encarthan Sea-Beacon Prisms): Fifth Tone = Star — the Crown of the Binding.',
    },
  ],
  dials: [
    {
      id: 'dial-s24-tone-1',
      label: 'First Monolith · Sallowfield Crypt (Act I)',
      options: ['Silver', 'Brimstone', 'Salt'],
      correctOption: 'Silver',
    },
    {
      id: 'dial-s24-tone-2',
      label: 'Second Monolith · Carrion Hill Ossuary (Act II)',
      options: ['Bone', 'Iron', 'Obsidian'],
      correctOption: 'Iron',
    },
    {
      id: 'dial-s24-tone-3',
      label: 'Third Monolith · Ozem Bridge & Vault (Act III)',
      options: ['Cinder', 'Blood', 'Ash'],
      correctOption: 'Ash',
    },
    {
      id: 'dial-s24-tone-4',
      label: 'Fourth Monolith · Vigil Soul-Bell (Act IV)',
      options: ['Dawn', 'Dusk', 'Eclipse'],
      correctOption: 'Dawn',
    },
    {
      id: 'dial-s24-tone-5',
      label: 'Fifth Monolith · Sea-Beacon & Adorak (Acts V–VI)',
      options: ['Void', 'Crown', 'Star'],
      correctOption: 'Star',
    },
  ],
  bypassSkill: 'religion',
  bypassDc: 42,
  failureHint:
    'Follow the five-act resonance from Sallowfield to Adorak: Silver (Hourglass), Iron (Anvil), Ash (Oath), Dawn (Bell), Star (Beacon Crown).',
  setsFlagOnSolve: 'ashes_s24_fivefold_chord_solved',
  lootReward: {
    name: 'Shining Crusade Fivefold Tuning-Crown (2,500 gp)',
    gpValue: 2500,
    description: 'Ancient star-silver harmonic circlet awakening the Fivefold Inversion option in the Resonance Crucible.',
  },
  solveNarration:
    'SILVER — IRON — ASH — DAWN — STAR! Five clear harmonic chords roar simultaneously from every corner of Lastwall straight down Gallowspire’s obsidian throat! Your Capstone Relics lock into a blinding pentagram of living light—unlocking both the **Harmonic Breach** across the abyssal chasm and the **Fivefold Inversion** capable of healing the Gravelands forever!',
  failNarration:
    'The five obsidian monoliths hum out of phase and fall quiet. Your Relics still burn fierce enough to smash the Second Fire by sheer force of arms.',
};

export const S24_HARMONIC_BREACH: ExplorationScene = {
  id: 'ashes-s24-harmonic-breach',
  type: 'exploration',
  title: 'The Fivefold Harmonic Breach',
  location: 'Gallowspire Sub-Sanctum · Shattered Outer Resonance Ring',
  backdropUrl: ASHES_BACKDROP_URIS.gallowspireCrucible,
  restAvailability: 'short_only',
  maxShortRests: 1,
  narration:
    'As the colossal obcisidaemons pitch off the abyssal conduit bridge, you raise all five tones of the **Fivefold Seal-Chord** in unison! A towering lance of silver-and-starlight leaps straight across the chasm, crashing headlong into the Pale Choir’s emerald ignition barrier. Before the Kimenhul can complete a single syllable, the outer resonance dome shatters into harmless golden mist—clearing an unobstructed path straight onto the Pale Regent’s circular dais!',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  hotspots: [
    {
      id: 'hs-s24-stabilize-inversion',
      label: 'Anchor the Fivefold Inversion lattice at the threshold arch',
      description: 'Lock the pentagram’s frequency so the chained crystal’s vitality can be poured back into the dead soil of Lastwall when the Regent falls (Religion or Arcana DC 39).',
      skill: 'religion',
      dc: 39,
      setFlagOnSuccess: 'ashes_s24_inversion_anchored',
      outcomes: {
        criticalSuccess:
          'Five golden beams lock cleanly onto the chained emerald crystal—one word from your squad before the Pale Regent will turn Tar-Baphon’s doomsday engine into a fountain of living rebirth for the Gravelands!',
        success:
          'The Fivefold Inversion lattice holds steady around the inner vault arch, ready to channel the Second Fire back into living ground.',
        failure:
          'The green crystal strains fiercely against your chord, yet the Pale Choir’s blockade still lies shattered behind you.',
      },
    },
  ],
  nextLabel: 'Step Onto the Circular Dais to Face the Pale Regent',
  nextNodeId: 'ashes-s24-regent-parley',
};

export const ASHES_CROSS_ACT_MYSTERY_NODES: Record<string, SessionNode> = {
  [S5_LEAD_SEAL_AUDIT.id]: S5_LEAD_SEAL_AUDIT,
  [S7_VESPER_TRIBUNAL.id]: S7_VESPER_TRIBUNAL,
  [S12_MALRIK_ASH_FUNERAL.id]: S12_MALRIK_ASH_FUNERAL,
  [S13_LEAD_THIRD_BRIDGE.id]: S13_LEAD_THIRD_BRIDGE,
  [S13_SLUICE_FLANK.id]: S13_SLUICE_FLANK,
  [S15_PHYLACTERY_COLLAPSE.id]: S15_PHYLACTERY_COLLAPSE,
  [S17_CHART_DECISION.id]: S17_CHART_DECISION,
  [S17_REEF_CHASE.id]: S17_REEF_CHASE,
  [S17_STERN_SABOTAGE.id]: S17_STERN_SABOTAGE,
  [S24_HARMONIC_BREACH.id]: S24_HARMONIC_BREACH,
};
