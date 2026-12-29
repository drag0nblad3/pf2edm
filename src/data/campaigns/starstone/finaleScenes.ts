import type { ConversationScene, DialogueOption, ExplorationScene, SessionModule } from '../../../types/pf2e';
import { applyStarstoneHazards } from './hazardPlacements';

// Content-only draft: use existing scene/flag/puzzle machinery. Do not alter enemy
// stats, combat terrain, or final boss actions. Fixed advancement remains intact.
export function draftFinaleScenes(session: SessionModule): void {
  const n = session.sessionNumber;
  if (n < 21 || n > 26) return;
  const id = (suffix: string) => `node-s${n}-${suffix}`;
  const flag = (suffix: string) => `s${n}_${suffix}`;
  const { nodes } = session;
  applyStarstoneHazards(nodes);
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
          requiresFlag: 's21_vault_of_keys_saved', setsFlag: respected },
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
      { name: 'West Spire', x: 0, y: 2, dx: 2, dy: 1, flag: flag('bearing_west'), direction: 'Two east, one south' },
      { name: 'North Arch', x: 6, y: 0, dx: -1, dy: 2, flag: flag('bearing_north'), direction: 'One west, two south' },
      { name: 'Low Gate', x: 0, y: 6, dx: 2, dy: -1, flag: flag('bearing_low'), direction: 'Two east, one north' },
    ];
    recon.hotspots = bearings.map((bearing, i) => ({
      id: i === 0 ? `hs-s${n}-glyphs` : flag('survey_' + i), label: 'Survey ' + bearing.name,
      description: 'Read the invariant geometry on this landmark.', skill: (['arcana', 'occultism', 'survival'] as const)[i],
      dc: 38, setFlagOnSuccess: bearing.flag,
      outcomes: { success: 'The ' + bearing.name + ' bearing runs ' + bearing.direction + '.', failure: 'The inscriptions are unclear; the standard approach remains open.' },
    }));
    recon.optionalPuzzle = {
      id: flag('impossible_coordinate'), title: 'The Impossible Coordinate',
      prompt: 'The seven-by-seven lattice obeys three laws. From the West Spire, travel toward the interior: each southward step requires twice that distance eastward. From the North Arch, descend twice as far as you move west. From the Low Gate, every northward step is paired with two eastward steps. Each law defines a straight ray, and the safe cell satisfies all three. Surveying a landmark illuminates its ray; you can also infer the result directly from the inscriptions.',
      mechanic: { kind: 'triangulation', size: 7, bearings }, dials: [],
      bypassSkill: 'arcana', bypassDc: 43, maxAttempts: 3,
      failureHint: 'Mark the first legal displacement from each landmark, then repeat the same displacement. Do not change the ratio of horizontal to vertical distance.',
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
      id: flag('resonance_balance'), title: 'The Closing Chasm',
      prompt: 'The ward pulses are closing the First Age service passages. Start at the entry, retrieve the alignment token in the vault, then return to the entry before twelve pulses elapse. The chart shows travel costs and the last pulse at which each passage can be crossed. Passages work both ways until closed. A tempting short route to the vault is not enough: plan the return journey before committing.',
      mechanic: {
        kind: 'route', start: 'entry', cache: 'vault', budget: 12,
        places: [
          { id: 'entry', label: 'Entry' }, { id: 'conduit', label: 'Conduit' },
          { id: 'gallery', label: 'Gallery' }, { id: 'vault', label: 'Token vault' },
          { id: 'bridge', label: 'Bridge' }, { id: 'cistern', label: 'Cistern' },
          { id: 'stair', label: 'Spiral stair' }, { id: 'landing', label: 'Landing' },
        ],
        passages: [
          { from: 'entry', to: 'conduit', cost: 1, closesAt: 3 },
          { from: 'conduit', to: 'gallery', cost: 2, closesAt: 5 },
          { from: 'gallery', to: 'vault', cost: 2, closesAt: 7 },
          { from: 'vault', to: 'bridge', cost: 3, closesAt: 10 },
          { from: 'bridge', to: 'cistern', cost: 2, closesAt: 12 },
          { from: 'cistern', to: 'entry', cost: 2, closesAt: 12 },
          { from: 'conduit', to: 'stair', cost: 1, closesAt: 6 },
          { from: 'stair', to: 'vault', cost: 4, closesAt: 8 },
          { from: 'gallery', to: 'bridge', cost: 3, closesAt: 10 },
          { from: 'entry', to: 'landing', cost: 1, closesAt: 12 },
          { from: 'landing', to: 'bridge', cost: 5, closesAt: 12 },
          { from: 'stair', to: 'cistern', cost: 4, closesAt: 10 },
        ],
      },
      dials: [], bypassSkill: 'crafting', bypassDc: 45, maxAttempts: 3,
      failureHint: 'Calculate the latest arrival time at the vault by working backward from the entry along the available return passages.',
      setsFlagOnSolve: solved, solveNarration: 'You recover the token before the service passages close. The token opens a quiet bypass around the outer picket.',
      failNarration: 'The ward pulses close the service passages, but the main stairs remain open.',
      lootReward: { name: 'First Age maintenance ingot', gpValue: 1200, description: 'A sealed ingot recovered from the service passage.' },
    };
    route('recon', 'skirmish', 'gauntlet', solved, 'Bypassed the outer picket through the secured service passage');
    recon.nextLabel = 'Descend through the service passage if opened, otherwise take the main stairs';
  }

  if (n === 26) {
    const camp = nodes[id('camp')];
    if (camp?.type !== 'exploration') return;
    const solved = flag('first_age_seal_aligned');
    const options = ['Mirror', 'Key', 'Failsafe', 'Bell', 'Anchor', 'Cipher'];
    camp.optionalPuzzle = {
      id: flag('first_age_seal'), title: 'The First Age Seal',
      prompt: 'Six emblems must each be used exactly once. Six inscriptions survive: (1) Exactly one activation separates the Anchor from the Cipher, with the Anchor earlier. (2) The Mirror immediately follows the Key. (3) The Failsafe follows the Cipher, not necessarily immediately. (4) The Bell precedes the Key. (5) The Mirror is not last. (6) The Bell is not first. Determine the only sequence that satisfies every inscription.',
      dials: ['Anchor', 'Bell', 'Cipher', 'Key', 'Mirror', 'Failsafe'].map((correctOption, i) => ({
        id: flag('seal_' + i), label: 'Position ' + (i + 1),
        options: [...options.slice(i), ...options.slice(0,i)], correctOption,
      })),
      clueFlags: [
        { flag: 's18_failsafe_codex_recovered', hint: 'The Codex confirms that the Failsafe is later than the Cipher, but not necessarily next.' },
        { flag: 's19_prime_cipher_claimed', hint: 'The Cipher’s rubbing shows a single intervening emblem after the Anchor.' },
        { flag: 's23_climax_victory', hint: 'Axis’s records treat the Anchor-to-Cipher spacing as fixed.' },
        { flag: 's22_climax_victory', hint: 'The Maze confirms that the Bell precedes the Key, and the Key and Mirror form an adjacent pair.' },
      ],
      bypassSkill: 'occultism', bypassDc: 45, maxAttempts: 3,
      failureHint: 'Try the Key and Mirror as a two-position block. Count how many places remain before and after the block for the other constraints.',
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
