import { modeOptions } from '../lib/rules/integration/boardMapChoice';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import { L4_CLASS_FEAT_ACTION_SPECS } from '../lib/rules/integration/l4ClassFeatActionSpecs';
import { l4ActionIssue, l4ActionModes, l4ClassFeatRequest } from '../lib/rules/integration/l4ClassFeatActions';
import { ACT_TOGETHER, DEFEND_SUMMONER, GLIDER_FORM, HAUNTING_VISAGE, MANIFEST_EIDOLON, MELD_INTO_EIDOLON, SHRINK_DISMISS, SHRINK_DOWN, SWARM_EIDOLON, SWARM_FORM, SWARMING_ASSAULT, TANDEM_MOVEMENT, UNMANIFEST_EIDOLON, eidolonOf, isDispersedSwarm, isMeldedSummoner, isShrunk } from '../lib/rules/integration/eidolonActions';
import { ownsEidolonFeature } from '../lib/rules/integration/eidolonFeatures';
import { acquiredClassFeat } from '../lib/playerClassFeatOwnership';

const owns = (summoner: Parameters<typeof acquiredClassFeat>[0], feat: string, level = 4) => acquiredClassFeat(summoner, 'summoner', feat, level);

/** What a summoner and their eidolon do together, for whichever of them is selected. */
export function EidolonActionControls({ context }: { context: TacticalBoardViewContext }) {
  const { activeCombatant: a, turnOwner, selectedTarget, storedCombatants: state, boardStrikeGeometry, dispatchBoardTransaction, pilotSequence, setBoardChoice, startAreaAim, canPay } = context;
  const summoner = turnOwner?.side === 'pc' ? turnOwner : undefined, eidolon = summoner && eidolonOf(state, summoner.id);
  if (!a || !summoner || !eidolon || (a.id !== summoner.id && a.id !== eidolon.id)) return null;
  const bodily = !eidolon.defeated, commands = a.id === summoner.id, melded = isMeldedSummoner(summoner);
  const swarm = ownsEidolonFeature(eidolon, SWARM_EIDOLON), dispersed = isDispersedSwarm(eidolon);
  const shown = commands
    ? [...(bodily ? [...(melded ? [] : [ACT_TOGETHER]), ...(owns(summoner, 'tandem movement') && !melded ? [TANDEM_MOVEMENT] : []), ...(owns(summoner, 'meld into eidolon', 1) && !melded ? [MELD_INTO_EIDOLON] : []), UNMANIFEST_EIDOLON] : [MANIFEST_EIDOLON, ...(owns(summoner, 'meld into eidolon', 1) ? [MELD_INTO_EIDOLON] : [])])]
    : [...(melded ? [] : [ACT_TOGETHER]), ...(owns(summoner, 'defend summoner') && !melded ? [DEFEND_SUMMONER] : []), ...(owns(summoner, 'shrink down') ? [isShrunk(eidolon) ? SHRINK_DISMISS : SHRINK_DOWN] : []), ...(owns(summoner, 'glider form', 1) ? [GLIDER_FORM] : []), ...(swarm ? [SWARM_FORM, dispersed ? SWARMING_ASSAULT : HAUNTING_VISAGE] : []), ...(melded ? [UNMANIFEST_EIDOLON] : [])];
  return <>{shown.map((id) => {
    const spec = L4_CLASS_FEAT_ACTION_SPECS.find((s) => s.id === id)!, cost = spec.cost ?? 1, g = boardStrikeGeometry(), placed = id === MANIFEST_EIDOLON || id === TANDEM_MOVEMENT || id === GLIDER_FORM;
    const actor = id === ACT_TOGETHER ? summoner : a, modes = l4ActionModes(state, actor.id, id, undefined, g.strike);
    const targetId = spec.target === 'creature' ? selectedTarget?.id : undefined;
    const issue = !canPay(actor, cost) ? 'Not enough actions' : placed ? undefined : l4ActionIssue(state, actor.id, id, targetId, modes[0]?.key, g.strike);
    const send = (mode?: string) => dispatchBoardTransaction(l4ClassFeatRequest('board:eidolon-action:' + ++pilotSequence.current, actor.id, id, targetId ? [targetId] : [], mode === undefined ? undefined : { mode }), boardStrikeGeometry());
    const go = () => {
      if (id === MANIFEST_EIDOLON || id === GLIDER_FORM) startAreaAim({ kind: 'class-feat-burst', actionId: id });
      else if (id === TANDEM_MOVEMENT) startAreaAim({ kind: 'tandem-move' });
      else if (modes.length > 1) setBoardChoice({ title: spec.name, options: modeOptions(modes, spec.name), onPick: (i) => send(modes[i].key) });
      else send(modes[0]?.key);
    };
    const label = id === UNMANIFEST_EIDOLON ? 'Unmanifest' : id === SWARM_FORM ? (dispersed ? 'Condense' : 'Disperse') : spec.name;
    return <button key={id} type="button" disabled={!!issue} title={issue} onClick={go}
      className="px-2 py-1 rounded bg-[#D4A24C]/20 text-[#E5B85C] text-[10px] font-semibold border border-[#D4A24C]/40 whitespace-nowrap shrink-0 disabled:opacity-40">{label} ({cost ? '◆'.repeat(cost) : 'free'})</button>;
  })}</>;
}
