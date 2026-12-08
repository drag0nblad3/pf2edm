import type { ConversationScene, DialogueOption, ExplorationScene, SessionModule } from '../../../types/pf2e';

// Content-only draft: use existing scene/flag/puzzle machinery. Do not alter enemy
// stats, combat terrain, or final boss actions. Fixed advancement remains intact.
export function draftFinaleScenes(session: SessionModule): void {
  const n = session.sessionNumber;
  if (n < 21 || n > 26) return;
  const id = (suffix: string) => `node-s${n}-${suffix}`;
  const flag = (suffix: string) => `s${n}_${suffix}`;
  const { nodes } = session;
  const briefing = nodes[id('briefing')];
  const recon = nodes[id('recon')];
  const skirmish = nodes[id('skirmish')];
  const gauntlet = nodes[id('gauntlet')];
  const climax = nodes[id('climax')];
  if (briefing?.type !== 'conversation' || recon?.type !== 'exploration' ||
      skirmish?.type !== 'combat' || gauntlet?.type !== 'combat' || climax?.type !== 'combat') return;

  const route = (from: string, normal: string, alternate: string, requiresFlag: string, label: string) => {
    (session.alternateRoutes ??= []).push({
      fromNodeId: id(from), defaultTargetId: id(normal), targetNodeId: id(alternate), requiresFlag, label,
    });
  };
  const conversation = (suffix: string, next: string, title: string, speakerName: string,
    introNarration: string, text: string, options: DialogueOption[], safe = false): ConversationScene => ({
      id: id(suffix), type: 'conversation', title, location: session.golarionRegion,
      introNarration, startTurnId: 'open', returnNodeId: id(next), nextNodeId: id(next),
      restAvailability: safe ? 'full' : 'none',
      turns: { open: { id: 'open', speakerName, speakerRole: 'Pathfinder', text, options } },
    });
  const finish = (key: string, label: string, success: string): DialogueOption => ({
    id: flag(key), label, concludesConversation: true, outcomes: { success },
  });
  const initiative = (encounter: typeof skirmish.encounter, earned: string, description: string) => {
    (encounter.flagEffects ??= []).push({ flag: earned, description, effectType: 'pc_bonus_initiative' });
  };

  if (n === 21) {
    // Both fights occur in either order; the same route flag can award its
    // existing accomplishment ledger entry only once. No duplicated encounters.
    const vaultFirst = flag('vault_first');
    const relief = (value: string, label: string, success: string): DialogueOption => ({
      ...finish(value, label, success),
      ...(value === 'vault_first' ? { setsFlag: vaultFirst } : {}),
      choice: { id: flag('relief_priority'), value, summary: label, scope: 'party' },
    });
    briefing.returnNodeId = briefing.nextNodeId = id('relief-choice');
    nodes[id('relief-choice')] = conversation('relief-choice', 'recon', 'Two calls for relief',
      'Ambrus Valsin', 'The Lodge is under attack. Both relief routes must be secured before you can reach the siege commander.',
      'The outer courtyards are under fire, and the reliquary doors are buckling. Which do we relieve first?',
      [
        relief('courtyard_first', 'Relieve the outer courtyard first', 'The courtyard defenders mark a route to the picket. The Vault crew will hold until you arrive.'),
        relief('vault_first', 'Relieve the Vault first', 'The reliquary defenders open a sheltered approach. Return to the courtyard once the inner guard is defeated.'),
      ]);
    route('recon', 'skirmish', 'gauntlet', vaultFirst, 'Vault relief priority');
    route('gauntlet', 'climax', 'skirmish', vaultFirst, 'Vault relief priority');
    route('skirmish', 'gauntlet', 'climax', vaultFirst, 'Vault relief priority');
    recon.nextLabel = 'Carry out the chosen relief plan';
    skirmish.victoryNarration = 'The courtyard defenders reclaim their position. Follow the relief plan to secure the remaining objective or confront the siege commander.';
    gauntlet.victoryNarration = 'The reliquary doors are secured. Follow the relief plan to secure the remaining objective or confront the siege commander.';
  }

  if (n === 22) {
    const respected = flag('echoes_respected');
    recon.nextNodeId = id('memorial');
    recon.nextLabel = 'Enter the memorial court';
    nodes[id('memorial')] = conversation('memorial', 'skirmish', 'The remembered oath',
      'Echo of a Pathfinder chronicler',
      'The echoes lower their weapons, but do not yet admit you. They ask what the Society means beyond treasure and renown.',
      'Tell us of a deed that mattered more than your own glory.',
      [
        { ...finish('remember_azlant', 'Describe recovering the Prime Harmonic Cipher to protect others', 'The chronicler recognizes the deed and opens the memorial passage.'),
          requiresFlag: 's19_prime_cipher_claimed', setsFlag: respected },
        { ...finish('remember_vault', 'Describe the defense of the Vault of Keys', 'The chronicler recognizes the defense of the Lodge and opens the passage.'),
          requiresFlag: 's21_climax_victory', setsFlag: respected },
        { ...finish('oath_check', 'Explain your oath to the Society (Diplomacy)', 'The echoes accept your explanation and let you pass.'),
          skill: 'diplomacy', dc: 38, setsFlag: respected,
          outcomes: { success: 'The echoes accept your explanation and let you pass.', failure: 'The echoes demand a demonstration of skill in the outer court.' } },
        finish('accept_trial', 'Accept the wardens’ trial by combat', 'The court opens for the trial.'),
      ]);
    route('memorial', 'skirmish', 'gauntlet', respected, 'Passed the memorial trial peacefully');
  }

  if (n === 23) {
    const solved = flag('axis_bearings_aligned');
    const bearings = [
      { name: 'North Gate', x: 2, y: 0, dx: 0, dy: 1, flag: flag('bearing_north'), direction: 'South' },
      { name: 'West Spire', x: 0, y: 2, dx: 1, dy: 0, flag: flag('bearing_west'), direction: 'East' },
      { name: 'Southeast Arch', x: 4, y: 4, dx: -1, dy: -1, flag: flag('bearing_southeast'), direction: 'Northwest' },
    ];
    recon.hotspots = bearings.map((bearing, i) => ({
      id: flag('survey_' + i), label: 'Survey ' + bearing.name,
      description: 'Read the invariant geometry on this landmark.', skill: (['arcana', 'occultism', 'survival'] as const)[i],
      dc: 38, setFlagOnSuccess: bearing.flag,
      outcomes: { success: 'The ' + bearing.name + ' bearing runs ' + bearing.direction + '.', failure: 'The inscriptions are unclear; the standard approach remains open.' },
    }));
    recon.optionalPuzzle = {
      id: flag('impossible_coordinate'), title: 'The Impossible Coordinate',
      prompt: 'On the five-by-five lattice, the North Gate looks away from the northern edge, the West Spire looks away from the western edge, and the Southeast Arch points toward the opposite corner. Locate the one square on all three rays. Survey the landmarks to illuminate the bearings.',
      mechanic: { kind: 'triangulation', size: 5, bearings }, dials: [],
      bypassSkill: 'arcana', bypassDc: 43, maxAttempts: 3,
      failureHint: 'Trace each ray inward from its landmark; the intersection must lie on every ray, not merely between the landmarks.',
      setsFlagOnSolve: solved, solveNarration: 'The route resolves into a stable approach, allowing your squad to deploy before the defenders react.',
      failNarration: 'The lattice remains uncertain. The marked standard route is still usable.',
    };
    initiative(skirmish.encounter, solved, 'The stable Axis approach grants +2 circumstance to Initiative.');
  }

  if (n === 24) {
    const evacuation: ExplorationScene = {
      id: id('evacuation'), type: 'exploration', title: 'Evacuate the Ascendant Court', location: session.golarionRegion,
      narration: 'Beyond the first clash, displaced residents crowd the bridge approaches. Attempt at least two relief tasks. Success helps the defenders; failures do not block the squad’s advance.',
      travelMinutes: 0, restAvailability: 'short_only', maxShortRests: 1,
      minHotspotsRequired: 2, minHotspotsHint: 'Attempt at least two relief tasks.',
      hotspots: [
        { id: flag('clear_rubble'), label: 'Clear a trapped doorway', description: 'Shift fallen masonry to free civilians.', skill: 'athletics', dc: 39, setFlagOnSuccess: flag('rubble_cleared'), outcomes: { success: 'The trapped residents escape.', failure: 'The relief crew takes over the difficult removal.' } },
        { id: flag('triage'), label: 'Triage the injured', description: 'Stabilize and organize the wounded for transport.', skill: 'medicine', dc: 39, setFlagOnSuccess: flag('injured_helped'), outcomes: { success: 'The medics can move the wounded safely.', failure: 'The medics need longer to organize transport.' } },
        { id: flag('direct_crowd'), label: 'Calm the crowd', description: 'Direct frightened civilians toward sheltered streets.', skill: 'diplomacy', dc: 39, setFlagOnSuccess: flag('crowd_guided'), outcomes: { success: 'The crowd moves in orderly groups.', failure: 'Watch officers continue guiding the crowd.' } },
        { id: flag('safe_streets'), label: 'Find an intact route', description: 'Survey debris and shifting passageways for the relief crews.', skill: 'survival', dc: 39, setFlagOnSuccess: flag('safe_streets_found'), outcomes: { success: 'A sheltered route keeps the relief crews out of danger.', failure: 'The crews use a slower marked detour.' } },
      ],
      nextNodeId: id('gauntlet'), nextLabel: 'Rejoin the defense at the inner bridge',
    };
    // Existing initiative effect on the next fight rewards successful street survey.
    initiative(gauntlet.encounter, flag('safe_streets_found'), 'The cleared approach grants +2 circumstance to Initiative.');
    skirmish.nextNodeId = evacuation.id;
    nodes[evacuation.id] = evacuation;
    const camp = nodes[id('camp')];
    if (camp?.type === 'exploration') {
      const prep = conversation('relief-supplies', 'climax', 'The defenders’ supply station', 'Ambrus Valsin',
        'The relief crews have assembled supplies at the secured forward camp.',
        'Replenish what you need before the assault. The next clash is the last chance to secure the bridge.',
        [finish('depart_supply', 'Return to the bridge', 'The defenders ready the assault route.')], true);
      camp.nextNodeId = prep.id; camp.nextLabel = 'Visit the relief supply station';
      nodes[prep.id] = prep;
    }
  }

  if (n === 25) {
    const solved = flag('resonance_balanced');
    recon.optionalPuzzle = {
      id: flag('resonance_balance'), title: 'The Resonance Balance',
      prompt: 'Balance the three reservoirs without creating or destroying energy. Transfer one unit at a time, and match the three engraved target values in at most four transfers. A balanced relay opens a hidden service passage around the outer picket.',
      mechanic: { kind: 'pressure', chambers: ['Crown', 'Chasm', 'Nexus'], initial: [6, 1, 2], target: [2, 4, 3], maxMoves: 4 },
      dials: [], bypassSkill: 'crafting', bypassDc: 45, maxAttempts: 3,
      failureHint: 'Compare each chamber’s surplus or deficit before moving anything. Every transfer must help meet a target.',
      setsFlagOnSolve: solved, solveNarration: 'The reservoirs stabilize and expose the quiet service passage. The outer picket can be bypassed.',
      failNarration: 'The service passage stays sealed, but the main stairs are open.',
    };
    route('recon', 'skirmish', 'gauntlet', solved, 'Bypassed the outer picket through the balanced service passage');
    recon.nextLabel = 'Descend through the service passage if opened, otherwise take the main stairs';
    // Bypass preserves the ordinary encounter loot only when the battle is fought;
    // the successful puzzle reveals a separate, non-repeatable cache.
    recon.optionalPuzzle.lootReward = { name: 'First Age maintenance ingot', gpValue: 1200, description: 'A sealed ingot recovered from the service passage.' };
  }

  if (n === 26) {
    const camp = nodes[id('camp')];
    if (camp?.type !== 'exploration') return;
    const solved = flag('first_age_seal_aligned');
    const options = ['Anchor', 'Cipher', 'Key', 'Failsafe'];
    camp.optionalPuzzle = {
      id: flag('first_age_seal'), title: 'The First Age Seal',
      prompt: 'The inscription requires four emblems, each once. The Cipher comes immediately after the Anchor. The Key comes before the Failsafe. The Anchor must come before the Key. Determine the sequence that prepares the safe approach into the nexus.',
      dials: ['Anchor', 'Cipher', 'Key', 'Failsafe'].map((correctOption, i) => ({
        id: flag('seal_' + i), label: 'Position ' + (i + 1),
        options: [options[(i+2)%4], options[(i+3)%4], options[i], options[(i+1)%4]], correctOption,
      })),
      clueFlags: [
        { flag: 's18_failsafe_codex_recovered', hint: 'The Codex says the Failsafe should close the sequence.' },
        { flag: 's19_prime_cipher_claimed', hint: 'The Cipher must follow a stable anchor directly.' },
        { flag: 's23_climax_victory', hint: 'Axis’s anchors are established before the resonance key is turned.' },
        { flag: 's22_climax_victory', hint: 'The Maze’s key is not the final seal.' },
      ],
      bypassSkill: 'occultism', bypassDc: 45, maxAttempts: 3,
      failureHint: 'Treat the Anchor and Cipher as one adjacent pair, then compare that pair with the Key.',
      setsFlagOnSolve: solved, solveNarration: 'The seal opens into a sheltered staging room and records your successful alignment.',
      failNarration: 'The outer staging route remains open even though the ancient seal resists.',
    };
    // Reuse existing initiative preparation flag effect, without adding combat
    // abilities, enemies, terrain, or a mandatory victory condition.
    initiative(climax.encounter, solved, 'The prepared First Age seal grants +2 circumstance to Initiative.');
    const preparation = conversation('final-preparation', 'climax', 'The last preparations', 'Master Sorrina Westyr',
      'The Deans secure the staging chamber. Their supplies and preparation space are available before the final descent.',
      'You have brought the Society this far. Take the time you need; we will hold the outer wards.',
      [finish('enter_nexus', 'Enter the nexus when ready', 'Sorrina steadies the wards and bids you farewell.')], true);
    camp.nextNodeId = preparation.id; camp.nextLabel = 'Make your last preparations';
    nodes[preparation.id] = preparation;
    const epilogue = conversation('homecoming', 'debrief', 'Homecoming at the Grand Lodge', 'Ambrus Valsin',
      'Absalom’s bells ring as the relief fleet returns. Valsin, Calisro Benarry, Sorrina Westyr and Tessa Vane receive the squad in the Grand Lodge.',
      'The city is safe, and the Chronicle is yours. What should the Society remember most about this expedition?',
      [
        { ...finish('remember_people', 'Remember the people we saved', 'Valsin promises to preserve their names alongside the deeds of the squad.'),
          choice: { id: flag('legacy'), value: 'people', summary: 'Asked the Society to honor the people saved.', scope: 'party' } },
        { ...finish('remember_knowledge', 'Preserve the knowledge we recovered', 'Tessa promises to catalogue the expedition’s discoveries for future generations.'),
          choice: { id: flag('legacy'), value: 'knowledge', summary: 'Asked the Society to preserve the expedition’s knowledge.', scope: 'party' } },
        { ...finish('remember_allies', 'Honor the allies who made this possible', 'Calisro raises a toast to the many crews and factions that carried the expedition home.'),
          choice: { id: flag('legacy'), value: 'allies', summary: 'Asked the Society to honor its allies.', scope: 'party' } },
      ]);
    climax.nextNodeId = epilogue.id;
    nodes[epilogue.id] = epilogue;
  }
}
