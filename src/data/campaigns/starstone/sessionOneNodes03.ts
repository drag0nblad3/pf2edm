import type { SessionNode } from '../../../types/pf2e';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.webp';
import teahouseArt from '../../../assets/images/teahouse_diplomacy_1796053625909.webp';
import npcTessaVane from '../../../assets/images/npc_tessa_vane_1796062575743.webp';
import npcMarcosFarabellus from '../../../assets/images/npc_marcos_farabellus_1796062577529.webp';
import npcKreightonShaine from '../../../assets/images/npc_kreighton_shaine_1796062577526.webp';
import npcDalenKorr from '../../../assets/images/npc_dalen_korr_1796209803344.webp';

export const nodes: Record<string, SessionNode> = {
    'node-masters-influence': {
      id: 'node-masters-influence',
      type: 'influence',
      title: 'The Three Deans of the Pathfinder Society',
      location: 'Grand Lodge Pavilion, Absalom',
      backdropUrl: grandLodgeHero,
      narration:
        'Under the marble colonnade of the Grand Lodge, the Society’s three training Deans hold court for Confirmation initiates. Over 3 rounds, use behind-the-screen Discovery checks to read each Dean’s quirks—or speak directly to earn their School Boons before departing for the Cairnlands.',
      totalRounds: 3,
      nextNodeId: 'node-lodge-absalom-hub',
      npcs: [
        {
          id: 'npc-marcos',
          name: 'Marcos Farabellus',
          role: 'Master of Swords',
          appearance: 'Broad-shouldered Taldan veteran in scuffed breastplate, booming laugh, ever-present training rapier.',
          portraitUrl: npcMarcosFarabellus,
          perceptionDC: 15,
          willDC: 16,
          discoverySkills: [
            {
              skill: 'athletics',
              dc: 14,
              reveals: 'Weakness: Loves bold martial poise, Athletics drills, and decisive frontline camaraderie.',
              falseReveal: 'Marcos prefers quiet bookish deference and dislikes displays of physical confidence.',
            },
            {
              skill: 'medicine',
              dc: 15,
              reveals: 'Biases: Values protecting weaker teammates and smart battlefield triage over reckless heroics.',
              falseReveal: 'He respects lone-wolf bravado above squad cooperation.',
            },
          ],
          influenceSkills: [
            { skill: 'athletics', dc: 14, note: 'Demonstrate crisp shield-wall or flanking footwork' },
            { skill: 'intimidation', dc: 15, note: 'Match his booming battlefield banter' },
            { skill: 'performance', dc: 15, note: 'Deliver a rallying squad-oath with ringing battlefield cadence' },
          ],
          biases: ['Squad survival over solo glory'],
          weaknesses: ['Practical tactics & Athletics'],
          resistances: ['Excuses and hesitation'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Swords-School Flank Signal',
              rewardDescription: 'Marcos drills your squad on rapid entry formations (+2 Party Initiative in the Confirmation Climax).',
              setsFlag: 'masters_tactics_boon',
            },
          ],
        },
        {
          id: 'npc-kreighton',
          name: 'Kreighton Shaine',
          role: 'Master of Scrolls',
          appearance: 'Silver-haired elf perched sideways on a stack of Osiriani tomes, squinting cheerfully through mismatched lenses.',
          portraitUrl: npcKreightonShaine,
          perceptionDC: 15,
          willDC: 17,
          discoverySkills: [
            {
              skill: 'society',
              dc: 14,
              reveals: 'Weakness: Delights in curious questions about Golarion history, Crafting, and careful field note-taking.',
              falseReveal: 'Kreighton is strictly formal and hates unscripted tangents.',
            },
            {
              skill: 'crafting',
              dc: 15,
              reveals: 'Biases: Currently fascinated by First Age Azlanti clockwork relays found around the Cairnlands.',
              falseReveal: 'He has no interest in constructs or mechanical relics.',
            },
          ],
          influenceSkills: [
            { skill: 'society', dc: 14, note: 'Ask about the history of the Cairnlands siege castles' },
            { skill: 'crafting', dc: 15, note: 'Examine his Azlanti brass gear sketches' },
            { skill: 'occultism', dc: 15, note: 'Debate Earthfall myths and forgotten chronicles' },
          ],
          biases: ['Curiosity and meticulous field chronicles'],
          weaknesses: ['History & Azlanti puzzles'],
          resistances: ['Careless looting'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Azlanti Shutoff Cadence',
              rewardDescription: 'Kreighton sketches a chalk shutoff phrase that grants +2 Initiative in the Antechamber and disables the Resonance Construct’s physical resistance in the Sanctum.',
              setsFlag: 'kreighton_bypass_rubbing',
            },
          ],
        },
        {
          id: 'npc-sorrina',
          name: 'Sorrina Westyr',
          role: 'Master of Spells',
          appearance: 'Oread arcanist with crystalline flecks along her brow, floating three rune-etched prisms lazily beside her shoulder.',
          perceptionDC: 16,
          willDC: 17,
          discoverySkills: [
            {
              skill: 'arcana',
              dc: 15,
              reveals: 'Weakness: Respects precise magical observation (Arcana, Nature, or Religion) and disciplined curiosity.',
              falseReveal: 'Sorrina only speaks to arcane wizards and ignores divine or primal magic.',
            },
          ],
          influenceSkills: [
            { skill: 'arcana', dc: 15, note: 'Compare Wayfinder ley-line tremors near the Starstone' },
            { skill: 'religion', dc: 15, note: 'Discuss the divine mystery of Aroden’s Starstone' },
            { skill: 'nature', dc: 15, note: 'Trace elemental tremors beneath the Isle of Kortos' },
          ],
          biases: ['Magical discipline and careful observation'],
          weaknesses: ['Arcane, Primal, or Divine insight'],
          resistances: ['Bluffing about magic'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Sorrina’s Resonance Note',
              rewardDescription: 'Sorrina reveals that someone bearing a Split Brass Astrolabe mark has been tapping First Age relays across the Inner Sea.',
              setsFlag: 'seed_noticed_astrolabe',
              noticesSeedId: 'seed-split-astrolabe',
            },
          ],
        },
      ],
    },





    'node-teahouse-conv': {
      id: 'node-teahouse-conv',
      type: 'conversation',
      title: 'The Sunken Lantern Teahouse',
      location: 'Petal District, Absalom',
      backdropUrl: teahouseArt,
      npcId: 'npc-tessa-vane',
      introNarration:
        'Stepping beyond the Grand Lodge gates into Absalom’s blossom-lined Petal District, you leave clanging armor behind for manicured gardens, cedar screens, and drifting jasmine steam. Beneath warm paper lanterns at the Sunken Lantern Teahouse, Archivist Tessa Vane sets down her porcelain cup as your squad enters—her silver spectacles gleaming as her eyes flick sharply across your brand-new initiate Wayfinders. Beside a painted cedar divider sits a weathered, cloaked scout nursing spiced chai: Dalen Korr.',
      startTurnId: 'turn-1',
      returnNodeId: 'node-lodge-absalom-hub',
      nextNodeId: 'node-teahouse-influence',
      turns: {
        'turn-1': {
          id: 'turn-1',
          speakerName: 'Archivist Tessa Vane',
          speakerRole: 'Grand Archive Specialist',
          isTopicHub: true,
          hubPrompt: 'Question Tessa about the Azlanti vault, read her composure, or ask about Dalen before starting the formal Influence parley.',
          text: '“Confirmation initiates? Valsin really is stretched thin this season. Sit down before you draw every gossip in the Petal District, and keep your voices low. Siege Tower Seven isn’t merely an old Chelish redoubt left over from some forgotten siege. Before I decide whether to lend green initiates my grandfather’s construct bypass sigil, ask your questions—and let me see whether you actually understand what lies down there.”',
          options: [
            {
              id: 'opt-ask-vault-history',
              topicTag: 'Azlanti History',
              stayOnTurn: true,
              label: '“What really lies beneath Siege Tower Seven?”',
              tone: 'Inquisitive',
              outcomes: {
                success:
                  'Tessa lowers her voice over the rim of her teacup. “Before Aroden ever raised the Starstone, First Age Azlanti engineers built subterranean calibration chambers around the Isle of Kortos—harmonic relays tuned to ancient Wayfinders. Centuries later, an invading Chelish general built Siege Tower Seven directly on top of one without ever realizing what hummed beneath his cellar floorboards. If the Aspis Consortium rips that core out with crowbars, they’ll destroy irreplaceable history—or wake something far worse.”',
              },
            },
            {
              id: 'opt-sense-motive',
              topicTag: 'Observe',
              stayOnTurn: true,
              label: 'Read Tessa’s composure as she mentions the Aspis',
              tone: 'Insightful',
              checkAction: 'sense-motive',
              timeMinutes: 0.5,
              dc: 15,
              isSecret: true,
              setsFlag: 'tessa_motive_read',
              outcomes: {
                criticalSuccess:
                  'Her ink-stained fingers tap twice against her saucer whenever the Cairnlands are mentioned—she isn’t worried about initiates breaking stonework; she is genuinely rattled because whoever hired the Aspis knew her grandfather’s private Grand Archive index numbers.',
                success:
                  'Beneath her brisk academic exterior, she seems deeply anxious about a mysterious third party pulling the Aspis Consortium’s strings from behind the curtain.',
                failure:
                  'She maintains a cool, scholarly poker face; it is hard to tell whether she is proud, guarded, or simply exhausted.',
                criticalFailure:
                  'You get the distinct impression Tessa is stalling because she is secretly selling archive blueprints to the Aspis Consortium.',
              },
            },
            {
              id: 'opt-scholar-callback',
              topicTag: 'Academic Bond',
              stayOnTurn: true,
              label: 'Invoke Azlanti Astrolabe Scholarship',
              tone: 'Scholarly',
              skill: 'arcana',
              dc: 14,
              requiresTraitOrBgKeyword: 'scholar',
              setsFlag: 'tessa_scholar_bond',
              noticesSeedId: 'seed-split-astrolabe',
              outcomes: {
                criticalSuccess:
                  'Tessa blinks in delighted surprise, nearly spilling her jasmine tea. “Wait—you actually read my monograph on First Age calibration rings? And you caught the split-astrolabe motif on the margins too? Forgive my skepticism—finally, initiates who read past the cover page!”',
                success:
                  'Your grasp of Azlanti calibration mechanics earns a warm, grudging smile from Tessa and shifts her shoulders from guarded to intrigued.',
                failure:
                  'Tessa politely corrects your dates on the Earthfall calendar with a raised eyebrow, though she appreciates the honest effort.',
              },
            },
            {
              id: 'opt-ask-dalen',
              topicTag: 'Cairnlands Scout',
              stayOnTurn: true,
              label: '“Who is the scout by the cedar screen—Dalen Korr?”',
              tone: 'Observant',
              outcomes: {
                success:
                  'Tessa glances sideways toward the weathered Horizon Hunter. “Dalen runs honest supply wagons across the Cairnlands ruin-roads and knows every collapsed sapping tunnel around Tower Seven. He has no patience for polished noble speeches, mind you—speak plainly about survival and Aspis smuggling, and he may draw you a flanking route straight into the vault.”',
              },
            },
            {
              id: 'opt-dalen-aside',
              topicTag: 'A Quiet Word',
              stayOnTurn: true,
              label: 'Dalen catches your eye and nods toward the garden. Step outside with him',
              tone: 'Discreet',
              setsFlag: 'dalen_confessed',
              outcomes: {
                success:
                  'Out among the dripping wisteria, Dalen keeps his voice low. “Before Tessa hands you anything, you should know. Last month I sold a copy of my Tower Seven survey to a stranger. My sister Lira is debt-bonded to a Puddles moneylender and I needed the coin. I didn’t know it would end up in Aspis hands. If Tessa finds out, the Archive pulls my license and Lira stays bonded. So. What are you going to do with that?”',
              },
            },
            {
              id: 'opt-dalen-keep-secret',
              topicTag: 'Dalen’s Secret',
              stayOnTurn: true,
              requiresFlag: 'dalen_confessed',
              label: '“It stays between us. Help us stop them and we’re square.”',
              tone: 'Loyal',
              choice: {
                id: 's1_dalen_secret',
                value: 'kept',
                summary: 'Kept Dalen’s secret: he sold his Tower Seven survey to an Aspis buyer.',
                traits: ['loyal'],
                note: '{pc} promised Dalen his secret would stay with the squad.',
                dmHook: 'Dalen owes the squad. Tessa may discover the sale later and ask why they hid it.',
              },
              outcomes: {
                success:
                  'Dalen lets out a breath he has clearly been holding all afternoon. “I won’t forget that.” He presses a folded strip of oilcloth into your hand: a sketch of a collapsed sapping tunnel on the tower’s east side.',
              },
            },
            {
              id: 'opt-dalen-urge-confession',
              topicTag: 'Dalen’s Secret',
              stayOnTurn: true,
              requiresFlag: 'dalen_confessed',
              label: '“Tell her yourself, before tonight. We’ll stand with you when you do.”',
              tone: 'Earnest',
              choice: {
                id: 's1_dalen_secret',
                value: 'urged_confession',
                summary: 'Urged Dalen to confess the survey sale to Tessa himself, and offered to stand with him.',
                traits: ['honest', 'compassionate'],
                note: '{pc} pushed Dalen to own up to Tessa and promised to back him.',
                dmHook: 'Whether Dalen actually tells Tessa is open. Decide by the squad’s Influence with him at the teahouse.',
              },
              outcomes: {
                success:
                  'Dalen stares at the wet flagstones, then nods once. “After the tower. If we live, I’ll tell her.” He sounds like a man who means it and hates that he means it.',
              },
            },
            {
              id: 'opt-dalen-tell-tessa',
              topicTag: 'Dalen’s Secret',
              stayOnTurn: true,
              requiresFlag: 'dalen_confessed',
              label: 'Walk back inside and tell Tessa what Dalen did',
              tone: 'Principled',
              choice: {
                id: 's1_dalen_secret',
                value: 'told_tessa',
                summary: 'Told Tessa that Dalen sold his Tower Seven survey to an Aspis buyer.',
                traits: ['principled', 'honest'],
                note: '{pc} chose the Society’s tenet to report the truth over Dalen’s trust.',
                dmHook: 'Dalen is Unfriendly toward the squad until they help Lira. Tessa trusts them more.',
              },
              outcomes: {
                success:
                  'Tessa’s teacup stops halfway to her lips. She looks past you at Dalen in the doorway for a long, cold moment. “Thank you for telling me,” she says to you, and it is not warm. Dalen turns and walks out into the rain.',
              },
            },
            {
              id: 'opt-enter-influence',
              topicTag: 'Begin Parley',
              concludesConversation: true,
              label: 'Pull Up Chairs — Begin Formal Influence Parley with Tessa & Dalen',
              tone: 'Tactical',
              outcomes: {
                success:
                  'Dalen Korr slides his chair over beside Tessa’s cedar table, resting a copper-rimmed compass beside the teapot. “Alright, Pathfinders—our carriage leaves in half an hour. Let’s hear what you’ve got.”',
              },
            },
          ],
        },
      },
    },

    'node-teahouse-influence': {
      id: 'node-teahouse-influence',
      type: 'influence',
      title: 'Influence Parley: Tessa Vane & Dalen Korr',
      location: 'Sunken Lantern Teahouse, Petal District',
      backdropUrl: teahouseArt,
      narration:
        'Over 3 rounds of teahouse diplomacy, use behind-the-screen Discovery checks to uncover each contact’s biases and weaknesses, or press directly to earn Influence Points before their carriage departs.',
      totalRounds: 3,
      nextNodeId: 'node-lodge-absalom-hub',
      npcs: [
        {
          id: 'npc-tessa',
          name: 'Archivist Tessa Vane',
          role: 'Grand Archive Specialist',
          appearance: 'Crisp emerald coat, ink-stained fingers, silver spectacles on a brass chain.',
          portraitUrl: npcTessaVane,
          perceptionDC: 15,
          willDC: 16,
          discoverySkills: [
            {
              skill: 'occultism',
              dc: 14,
              reveals: 'Weakness: Deeply respects careful Arcana or Society reasoning.',
              falseReveal: 'She appears easily cowed by loud Intimidation and martial threats.',
            },
            {
              skill: 'society',
              dc: 15,
              reveals: 'Resistance: Despises Intimidation and careless destruction of artifacts.',
              falseReveal: 'She responds warmly to bribes and underworld Deception.',
            },
          ],
          influenceSkills: [
            { skill: 'arcana', dc: 14, note: 'Discuss Azlanti clockwork preservation' },
            { skill: 'diplomacy', dc: 15, note: 'Pledge Grand Archive accountability' },
            { skill: 'religion', dc: 15, note: 'Cite the sacred preservation oaths of the Starstone' },
          ],
          biases: ['Preserves First Age relics above all'],
          weaknesses: ['Arcana & Academic rigor'],
          resistances: ['Intimidation'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Clockwork Bypass Sigil',
              rewardDescription: 'Opens the dry gallery sluice (+2 Initiative in the Antechamber) and disables the Azlanti Resonance Construct’s physical resistance in the Sanctum.',
              setsFlag: 'tessa_vault_key',
            },
            {
              points: 4,
              rewardTitle: 'Split Astrolabe Folio Copy',
              rewardDescription: 'Tessa quietly hands over a rubbing linking the split astrolabe to an unknown benefactor.',
              setsFlag: 'seed_noticed_astrolabe',
              noticesSeedId: 'seed-split-astrolabe',
            },
          ],
        },
        {
          id: 'npc-dalen',
          name: 'Dalen Korr',
          role: 'Cairnlands Quartermaster',
          appearance: 'Weathered leather duster, copper-rimmed compass, shrewd gaze.',
          portraitUrl: npcDalenKorr,
          perceptionDC: 15,
          willDC: 15,
          discoverySkills: [
            {
              skill: 'deception',
              dc: 14,
              reveals: 'Weakness: Appreciates blunt pragmatism, Survival craft, and streetwise candor.',
              falseReveal: 'Dalen only listens to devout Religion sermons.',
            },
            {
              skill: 'diplomacy',
              dc: 14,
              reveals: 'Biases: Hates Aspis Consortium tax-dodgers who cut into honest Absalom trade.',
              falseReveal: 'Dalen is secretly loyal to the Aspis Consortium.',
            },
          ],
          influenceSkills: [
            { skill: 'survival', dc: 14, note: 'Compare Cairnlands siege-castle hazards' },
            { skill: 'deception', dc: 15, note: 'Trade street rumors and smuggling codes' },
            { skill: 'intimidation', dc: 16, note: 'Warn him the Aspis will burn his route' },
          ],
          biases: ['Values field-tested grit over noble titles'],
          weaknesses: ['Cairnlands survival talk'],
          resistances: ['Stiff bureaucracy'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Collapsed Ventilation Tunnel Map',
              rewardDescription: 'Lets the party flank Tower Seven’s vault entrance, catching foes Off-Guard on Round 1.',
              setsFlag: 'secret_stair_discovered',
            },
          ],
        },
      ],
    },

};
