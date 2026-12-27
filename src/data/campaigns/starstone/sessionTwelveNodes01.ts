import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { S12_BACKSTAGE_AMBUSH_ENCOUNTER } from './sessionTwelveEncounters';

const alkenstarGalaMap = FUTURE_SESSION_BATTLEMAPS.alkenstarGalaMap;
const embassyVaultMap = FUTURE_SESSION_BATTLEMAPS.embassyVaultMap;

export const nodes: Record<string, SessionNode> = {
  // 1. BRIEFING: MASTER KREIGHTON SHAINE AT ALKENSTAR SKY-BAZAAR
  'node-s12-kreighton-briefing': {
    id: 'node-s12-kreighton-briefing',
    type: 'conversation',
    title: 'Velvet Gloves: Master Kreighton Shaine’s Embassy Row Briefing',
    location: 'Alkenstar · Sky-Bazaar Tea Terrace',
    backdropUrl: alkenstarGalaMap,
    npcId: 'npc-kreighton',
    introNarration:
      'Brass wind-chimes tinkle over Alkenstar’s glittering Sky-Bazaar as Master of Scrolls Kreighton Shaine—his travel-stained elven robes swapped for an immaculate emerald-and-gold gala coat—gestures across the canyon terrace toward Quantium’s private auction pavilion while Venture-Captain Stella Fane adjusts a pair of silver opera glasses.',
    startTurnId: 'turn-s12-brief-open',
    returnNodeId: 'node-s12-brass-auction-influence',
    nextNodeId: 'node-s12-brass-auction-influence',
    restAvailability: 'full',
    restReason: 'The Sky-Bazaar terrace is peaceful before doors open at dusk—finalize spells, disguises, and Daily Preparations.',
    turns: {
      'turn-s12-brief-open': {
        id: 'turn-s12-brief-open',
        speakerName: 'Master Kreighton Shaine',
        speakerRole: 'Master of Scrolls · Pathfinder Society',
        text:
          '“Ah, my favorite field investigators! You look wonderfully dusty—and remarkably well-timed! Tonight’s Brass Auction is hosted by Envoy Vaelor of Quantium, a charming Nexian scholar who has quietly acquired three stolen Grand Archive Scrolls-School folios—alongside the exact Osirian coordinates of the cabal’s next listening spire! Work the room with grace, win over Auctioneer Selvara and Shieldmarshal Inspector Dax, slip into the embassy’s clockwork vault, and don’t let Vaelor’s sky-barge lift off with our history!”',
        isTopicHub: true,
        hubPrompt: 'Review your leverage with Master Kreighton Shaine and Stella Fane before entering the Brass Auction:',
        options: [
          {
            id: 'opt-s12-brief-s9-cipher',
            label: 'Present the Session 9 Quantium Velvet Cipher & silent investigation notes (Society)',
            topicTag: 'Session 9 Payoff',
            requiresAnyFlag: ['s9_secret_nexian_cipher', 's9_nexian_trail_opened'],
            stayOnTurn: true,
            skill: 'society',
            dc: 26,
            setsFlag: 's12_nexian_leverage_prepped',
            outcomes: {
              criticalSuccess:
                'Kreighton Shaine claps in delight! “Remarkable! These emerald cipher headers prove Vaelor financed Furnace Hall Seven personally—flash that during the gala and his serene smile will crack wide open!”',
              success:
                'Kreighton notes the matching ink seals and slips you a private talking point that will rattle Envoy Vaelor.',
              failure:
                'The Nexian court phrasing is dense, though Stella still pins the cipher inside her lapel.',
            },
          },
          {
            id: 'opt-s12-brief-s11-rubbings',
            label: 'Compare your Silent Sun obelisk rubbings against Kreighton’s Scrolls-School catalog (Arcana)',
            topicTag: 'Session 11 Payoff',
            requiresAnyFlag: ['s11_osirion_rubbings_taken', 's11_secret_osirion_manifest'],
            stayOnTurn: true,
            skill: 'arcana',
            dc: 26,
            setsFlag: 's12_folio_marks_verified',
            outcomes: {
              success:
                'Exact match! The missing folios describe the First Age Sothis Resonance Spire—and Kreighton gives you the watermarks so Vaelor cannot palm off forgeries!',
              failure:
                'Even without matching every rubric, you know the three stolen folios carry Absalom’s star-and-scroll embossing.',
            },
          },
          {
            id: 'opt-s12-brief-venn-blackmail',
            label: 'Corner Absalom moneylender Oszkar Venn on the tea terrace with the proof you took from his Puddles business (Intimidation)',
            topicTag: 'Act I Debt-Ledger Payoff',
            requiresAnyFlag: ['s2_venn_ring_seized', 's3_venn_network_broken', 's3_lira_freed_ally'],
            stayOnTurn: true,
            skill: 'intimidation',
            dc: 26,
            setsFlag: 's12_venn_blackmailed',
            choice: {
              id: 's12_venn_reckoning',
              value: 'blackmailed_oszkar_venn',
              onSuccessOnly: true,
              scope: 'party',
              summary: 'Cornered Absalom debt-broker Oszkar Venn on Alkenstar’s Embassy Row using proof from Act I, forcing him to hand over Quantium’s private vault dumbwaiter key.',
              traits: ['cunning', 'relentless'],
              dmHook: 'Unlocks the Embassy Backroom Swap alternate route bypassing both the Backstage Ambush and Antiquities Vault fights for 140 XP!',
            },
            outcomes: {
              criticalSuccess:
                'Oszkar Venn’s teacup shatters on the marble terrace the instant he sees his own Puddles paper in your hand! Pale and sweating, he slips you the brass dumbwaiter key to Quantium’s rear pantry AND word of Envoy Vaelor’s escape: “He’s carrying the folios up to his sky-barge himself, and his mooring orders wait behind the vault—just keep my name off Kreighton Shaine’s warrant!”',
              success:
                'Realizing his Absalom syndicate cover is blown sky-high, Oszkar Venn caves in hushed terror—sliding Quantium’s rear pantry dumbwaiter key under your napkin so you can slip behind the vault and get at Vaelor’s escape plans!',
              failure:
                'Venn blusters furiously and slips behind two armed Nexian footmen before you can force the key from his pocket.',
            },
          },
          {
            id: 'opt-s12-brief-rp',
            label: '“From Absalom’s dusty cellars to Alkenstar’s finest high-society gala—ready to close out Act III in style?”',
            topicTag: 'Character Roleplay',
            stayOnTurn: true,
            choice: {
              id: 's12_act3_finale_stance',
              value: 'embraced_gala_intrigue',
              scope: 'character',
              summary: '{pc} stepped onto Alkenstar’s Embassy Row poised to close out Act III with sharp wit and steady nerve.',
              traits: ['poised', 'confident'],
            },
            outcomes: {
              success:
                'Kreighton Shaine raises a cup of spiced tea. “A true Pathfinder is equally at home in a mud-soaked trench or a gilded ballroom. Let’s show Quantium how Absalom bids!”',
            },
          },
          {
            id: 'opt-s12-brief-enter',
            label: 'Present your gilded invitations and step into the Brass Auction Gala.',
            concludesConversation: true,
            outcomes: {
              success:
                'Crystal chandeliers blaze overhead as brass string quartets strike up a waltz—the Brass Auction of Quantium’s Envoy has begun!',
            },
          },
        ],
      },
    },
  },

  // 2. SOCIAL INTRIGUE SUBSYSTEM: THE BRASS AUCTION GALA (4 Rounds · 3 Distinct NPCs!)
  'node-s12-brass-auction-influence': {
    id: 'node-s12-brass-auction-influence',
    type: 'influence',
    title: 'The Brass Auction: Four Rounds on the Gala Floor',
    location: 'Alkenstar · Sky-Bazaar Antiquities Gala',
    backdropUrl: alkenstarGalaMap,
    narration:
      'Gilded display cases gleam under gaslight chandeliers as nobles, Nexian arcanists, and Alkenstar guild factors swirl across the marble floor! Over four tense social rounds before Lot Twelve goes under the hammer, discover hidden biases and earn Influence Points with Envoy Vaelor, Auctioneer Lady Selvara, and Shieldmarshal Inspector Dax—opening a bloodless VIP vault route, securing official seizure warrants, or rattling Vaelor’s composure before the heist begins!',
    totalRounds: 4,
    durationMinutes: 60,
    restAvailability: 'none',
    restReason: 'The Brass Auction moves swiftly between champagne courses—keep mingling until the gavel drops!',
    nextNodeId: 'node-s12-vault-gallery-explore',
    npcs: [
      {
        id: 'inf-s12-envoy-vaelor',
        name: 'Envoy Vaelor of Quantium',
        role: 'Nexian Antiquarian & Secret Syndicate Broker',
        appearance: 'Immaculate emerald silk robes, a silver monocle, and an unnervingly musical laugh that never quite reaches his eyes.',
        portraitUrl: NPC_GENERATED_PORTRAITS.nexianEnvoy,
        perceptionDC: 28,
        willDC: 29,
        discoverySkills: [
          {
            skill: 'society',
            dc: 26,
            reveals: 'Vaelor’s pride in Nexian academic supremacy makes him vulnerable to Arcana debates and pointed mentions of First Age history.',
            falseReveal: 'Vaelor is merely a disinterested merchant who cares only about gold bids.',
          },
          {
            skill: 'occultism',
            dc: 27,
            reveals: 'A faint chime-tone hums inside his signet ring—matching a five-note crystal lock upstairs.',
          },
        ],
        influenceSkills: [
          { skill: 'arcana', dc: 26, note: 'Out-quote his First Age Osirian scholarship to make him slip.' },
          { skill: 'deception', dc: 27, note: 'Pose as rival high-stakes collectors hunting rare Starstone rubrics.' },
          { skill: 'performance', dc: 27, note: 'Match his theatrical wit and musical cadence in front of the crowd.' },
        ],
        biases: ['Enjoys intellectual sparring with peers who know pre-Earthfall lore.'],
        weaknesses: ['Pride in Quantium’s scholarship (-2 DC when challenged on First Age texts).'],
        resistances: ['Blunt threats in public (+2 DC to Intimidation on the gala floor).'],
        thresholds: [
          {
            points: 3,
            rewardTitle: 'Slip of the Tongue',
            rewardDescription: 'Stung by your erudition, Vaelor hums three notes of his private emerald chime-lock under his breath—revealing a key clue for the vault drawer!',
            setsFlag: 's12_vaelor_rattled',
          },
          {
            points: 6,
            rewardTitle: 'Unmasked Before the Salon',
            rewardDescription: 'You quietly prove you know about Furnace Hall Seven and the Silent Sun—forcing Vaelor into a hasty signal that leaves his backstage guards Off-Guard!',
            setsFlag: 's12_vaelor_unmasked',
          },
        ],
      },
      {
        id: 'inf-s12-lady-selvara',
        name: 'Auctioneer Lady Selvara',
        role: 'Sky-Bazaar Brass Auction Mistress',
        appearance: 'Sharp brass-rimmed spectacles, an ivory-and-copper gavel tucked into her sash, and an eagle eye for forged provenance.',
        portraitUrl: NPC_GENERATED_PORTRAITS.ladySelvara,
        perceptionDC: 27,
        willDC: 27,
        discoverySkills: [
          {
            skill: 'crafting',
            dc: 25,
            reveals: 'Selvara loathes forged provenance and respects genuine appraisal expertise.',
          },
          {
            skill: 'diplomacy',
            dc: 26,
            reveals: 'She is furious that Vaelor insisted on locking three unlisted folios in the private side-vault without her inspection.',
          },
        ],
        influenceSkills: [
          { skill: 'crafting', dc: 25, note: 'Spot an authentic Azlanti alloy mark on her display tray.' },
          { skill: 'diplomacy', dc: 26, note: 'Appeal to her professional pride in an honest Sky-Bazaar house.' },
          { skill: 'society', dc: 26, note: 'Present Kreighton Shaine’s Grand Archive provenance registry.' },
        ],
        biases: ['Fiercely protective of the Sky-Bazaar’s legal reputation.'],
        weaknesses: ['Hates being kept in the dark about unlisted vault lots.'],
        resistances: ['Bribes or sleazy backroom offers.'],
        thresholds: [
          {
            points: 3,
            rewardTitle: 'Private Lot Manifest',
            rewardDescription: 'Lady Selvara slips you the unlisted lot numbers for all three stolen Scrolls-School folios and notes the vault’s chime pattern.',
            setsFlag: 's12_auction_catalog_won',
          },
          {
            points: 6,
            rewardTitle: 'Balcony VIP Vault Pass',
            rewardDescription: 'Appalled by Vaelor’s hidden lots, Selvara hands you her brass Balcony VIP Pass—letting you bypass the Backstage Gallery Ambush completely!',
            setsFlag: 's12_gala_vip_pass',
          },
        ],
      },
      {
        id: 'inf-s12-inspector-dax',
        name: 'Shieldmarshal Inspector Dax',
        role: 'Embassy Row Security Warden',
        appearance: 'Burnished Grand Duchy star pinned to a dark wool greatcoat, heavy revolver balanced smoothly at his hip.',
        portraitUrl: NPC_GENERATED_PORTRAITS.inspectorDax,
        perceptionDC: 27,
        willDC: 28,
        discoverySkills: [
          {
            skill: 'intimidation',
            dc: 26,
            reveals: 'Dax respects seasoned veterans who back their words with hard proof.',
          },
          {
            skill: 'survival',
            dc: 25,
            reveals: 'Red Mana Wastes dust on his boots shows he tracked Smog-Ward runners all week.',
          },
        ],
        influenceSkills: [
          { skill: 'diplomacy', dc: 26, note: 'Share Alkenstar Gunworks & Smogstack Express evidence cleanly.' },
          { skill: 'intimidation', dc: 26, note: 'Warn him sharply what happens if Vaelor’s sky-barge clears Alkenstar airspace.' },
          { skill: 'athletics', dc: 27, note: 'Earn his veteran respect comparing high-bridge rail scars.' },
        ],
        biases: ['Deep loyalty to Alkenstar’s honest citizens and Master Bruga’s guilds.'],
        weaknesses: ['Wants a clean legal pretext to clamp down on Quantium’s private sky-barge.'],
        resistances: ['Unsubstantiated arcane jargon without physical proof.'],
        thresholds: [
          {
            points: 3,
            rewardTitle: 'Signed Seizure Warrant',
            rewardDescription: 'Inspector Dax signs an official Grand Duchy warrant authorizing your squad to reclaim stolen Grand Archive property.',
            setsFlag: 's12_dax_warrant_signed',
          },
          {
            points: 6,
            rewardTitle: 'Locked Sky-Barge Moorings',
            rewardDescription: 'Dax posts Shieldmarshal deputies on the lower anchor chains—stalling Vaelor’s launch and granting your squad +2 Initiative in the Rooftop Climax!',
            setsFlag: 's12_dax_perimeter_held',
          },
        ],
      },
    ],
  },

  // 3. VAULT GALLERY EXPLORATION + EMERALD CHIME-LOCK MELODY PUZZLE + UTILITY SPELLS
  'node-s12-vault-gallery-explore': {
    id: 'node-s12-vault-gallery-explore',
    type: 'exploration',
    title: 'Behind the Velvet Drapes: The Embassy Vault Gallery',
    location: 'Alkenstar · Quantium Embassy Private Wing',
    backdropUrl: embassyVaultMap,
    narration:
      'As the auctioneer’s gavel rings out for Lot Ten downstairs, your squad slips past the gilded velvet curtain into Quantium’s hushed upper gallery. Polished mahogany cases line the hall leading to the brass Antiquities Vault—while an inlaid four-chime emerald crystal drawer hums softly beside Envoy Vaelor’s private writing desk!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten minutes before Lot Twelve closes and Vaelor heads up to his rooftop sky-barge—work swiftly!',
    nextNodeId: 'node-s12-backstage-ambush-fight',
    nextLabel: 'Step Through the Curtain Toward the Antiquities Vault',
    hotspots: [
      {
        id: 'hs-s12-gala-eavesdrop',
        exclusiveGroup: 's12-cipher-read',
        label: 'Decode Envoy Vaelor’s Desk Folio & Private Bid Notes (Deception)',
        description:
          'Read between Vaelor’s double-booked auction ledger entries to uncover his musical chime mnemonic.',
        skill: 'deception',
        dc: 27,
        setFlagOnSuccess: 's12_envoy_cipher_read',
        outcomes: {
          success:
            'Aha! Scrawled along the margin is Vaelor’s five-note vault chime cadence: Jade, Lotus, Brass, Star, Lotus!',
          failure:
            'Flowery Nexian abbreviations obscure the key margin note.',
        },
      },
      {
        id: 'hs-s12-gala-eavesdrop-magic',
        exclusiveGroup: 's12-cipher-read',
        label: 'Extract Vaelor’s Cipher with Mind & Language Magic (Mind Reading, Truespeech, Telepathy, or Subconscious Suggestion)',
        description:
          'Translate Vaelor’s esoteric Nexian dialect effortlessly or skim the lingering surface cadence from his passing courier.',
        utilitySpell: { names: ['Mind Reading', 'Truespeech', 'Telepathy', 'Subconscious Suggestion'], minRank: 3, minutes: 1 },
        setFlagOnSuccess: 's12_envoy_cipher_read',
        outcomes: {
          success:
            'Every Nexian idiom snaps into crisp clarity—revealing Vaelor’s exact five-note chime cadence: Jade, Lotus, Brass, Star, Lotus!',
        },
      },
      {
        id: 'hs-s12-vault-bypass',
        exclusiveGroup: 's12-gallery-route',
        label: 'Pick the Concealed Servants’ Panel Flanking the Backstage Hall (Thievery)',
        description:
          'Unlock the inlaid walnut service panel so your squad can enter the backstage corridor from an unexpected flank.',
        skill: 'thievery',
        dc: 28,
        setFlagOnSuccess: 's12_gallery_bypass_found',
        outcomes: {
          success:
            'Click! The walnut panel swings silently inward—giving your squad a clean flanking entry (+2 Initiative in the Backstage Gallery)!',
          failure:
            'A stiff brass latch resists your picks before footsteps echo down the hall.',
        },
      },
      {
        id: 'hs-s12-vault-bypass-magic',
        exclusiveGroup: 's12-gallery-route',
        label: 'Slip Through the Private Gallery with Utility Magic (Knock, Translocate, Clairvoyance, or Invisibility)',
        description:
          'Pop the walnut panel noiselessly, scout behind the drapery, or blink straight into flanking position.',
        utilitySpell: { names: ['Knock', 'Translocate', 'Clairvoyance', 'Invisibility'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's12_gallery_bypass_found',
        outcomes: {
          success:
            'Your spell opens the flanking passage cleanly without a whisper (+2 Initiative in the Backstage Gallery)!',
        },
      },
      {
        id: 'hs-s12-ward-strip',
        label: 'Dull the Arcane Alarm Sigils Framing the Antiquities Vault Iris (Arcana)',
        description:
          'Bleed off the silver-wire threshold wards before opening the heavy clockwork vault door.',
        skill: 'arcana',
        dc: 28,
        setFlagOnSuccess: 's12_vault_wards_dulled',
        lootFound: {
          name: 'Aeon Stone (Flickering)',
          gpValue: 1200,
          description: 'Rare Nexian phase-flickering prism pried cleanly from the disabled ward socket.',
          equipmentSourceId: 'equipment:4VZeiIiJl13Bhyxo',
        },
        outcomes: {
          criticalSuccess:
            'Surgical precision! You neutralize the vault threshold sigils (+2 Initiative inside the Antiquities Vault) and claim an intact Flickering Aeon Stone!',
          success:
            'The alarm runes fade quietly (+2 Initiative inside the Antiquities Vault), yielding a Flickering Aeon Stone from the central socket!',
          failure:
            'Arcane static crackles off the silver inlays, forcing you back before you can touch the central stone.',
        },
      },
      {
        id: 'hs-s12-ward-strip-magic',
        label: 'Spoof or Unravel the Vault Threshold Wards with Magic (Dispel Magic, Hallucination, or Illusory Scene)',
        description:
          'Dispel the alarm circuit cleanly or mask your squad’s approach from the vault’s sentinel optics.',
        utilitySpell: { names: ['Dispel Magic', 'Hallucination', 'Illusory Scene'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's12_vault_wards_dulled',
        outcomes: {
          success:
            'The emerald threshold runes dim without chiming—giving your squad the drop on the Antiquities Vault guardians (+2 Initiative)!',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s12-emerald-chime',
      title: 'Quantium’s Emerald Chime-Lock',
      subtitle: '5-Note Acoustic Melody Puzzle',
      prompt:
        'Four tuned crystal-and-brass chimes crown Envoy Vaelor’s concealed strongbox drawer. A score etched beside them reads: begin at the lowest pitch; the second and last notes match; the third is one pitch above the first; the fourth is the highest. Use every chime at least once to spring the latch.',
      mechanic: {
        kind: 'melody',
        notes: [
          { id: 'jade', label: 'Jade · low', hz: 261.63 },
          { id: 'brass', label: 'Brass · mid-low', hz: 329.63 },
          { id: 'lotus', label: 'Lotus · mid-high', hz: 440 },
          { id: 'star', label: 'Star · high', hz: 587.33 },
        ],
        target: ['jade', 'lotus', 'brass', 'star', 'lotus'],
      },
      clueFlags: [
        { flag: 's12_vaelor_rattled', hint: 'Vaelor’s distracted hum began with Jade, rose to Lotus, then dipped to Brass.' },
        { flag: 's12_auction_catalog_won', hint: 'Selvara’s lot notes mention the final two chimes climb to Star before resolving back onto Lotus.' },
        { flag: 's12_envoy_cipher_read', hint: 'Vaelor’s margin note lists all five chimes cleanly: Jade → Lotus → Brass → Star → Lotus.' },
      ],
      dials: [],
      bypassSkill: 'performance',
      bypassDc: 32,
      failureHint: 'Three distinct pitches are fixed by the score. Which of the four pitches is left for the repeated note?',
      setsFlagOnSolve: 's12_chime_drawer_opened',
      lootReward: {
        name: 'Quantium Secret Folio Ledger & 350 gp in Emerald Cut-Gems',
        gpValue: 350,
        description: 'Vaelor’s private shipping manifesto and cut Nexian gems—plus a calming harmonic resonance that starts your party Blessed (+1 attacks) inside the Antiquities Vault!',
      },
      solveNarration:
        'Pure silver harmony ripples across the gallery! The concealed mahogany drawer glides open, revealing Vaelor’s secret Osirian shipping ledger and 350 gp in emerald cut-gems while steadying your squad’s focus (+1 Blessed in the Antiquities Vault)!',
      failNarration:
        'A flat discordant clink locks the crystal drawer shut—time to head straight for the main vault.',
    },
  },

  // 4. FIGHT 1: BACKSTAGE AMBUSH (Moderate 80 XP · 4 Foes · Bypassable via VIP Pass!)
  'node-s12-backstage-ambush-fight': {
    id: 'node-s12-backstage-ambush-fight',
    type: 'combat',
    title: 'Velvet & Steel: Backstage Gallery Intercept',
    location: 'Alkenstar · Sky-Bazaar Auction Hall',
    encounter: S12_BACKSTAGE_AMBUSH_ENCOUNTER,
    victoryFlag: 's12_backstage_ambush_won',
    victoryNarration:
      'The last Axiomite dissolves in golden sparks beside the fallen Quantium assassins! Ahead stands the massive brass iris of the Embassy Antiquities Vault—and faint ghostly light glows through its keyway!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten minutes to patch wounds behind the locked gallery doors before cracking the Antiquities Vault!',
    nextNodeId: 'node-s12-antiquities-vault-fight',
  },
};
