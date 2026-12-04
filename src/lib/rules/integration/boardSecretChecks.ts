import type { Combatant, CombatLogEntry, PendingHeroReroll, RecallQuestionKey } from '../../../types/pf2e';
import type { CombatResultBanner } from '../../../components/CombatVfxLayer';
import { resolveOrganizedPlayRecallKnowledge, updateCombatantsWithEnemyIntel, type RecallSkillOption } from '../../enemyIntel';
import { addOrUpdateCondition, hasCondition, removeCondition } from '../../combatEngine';
import { rollSecretCheck, formatSecretRollText } from '../../pf2eRules';
import { playSfx } from '../../sfx';

interface BoardSecretContext {
  activeCombatant: Combatant | null | undefined;
  activeActionsRemaining: number;
  recallModalTargetId: string | null;
  combatants: Combatant[];
  setRecallModalTargetId: (id: string | null) => void;
  spendActions: (id: string, cost: number) => void;
  setCombatants: (update: (prev: Combatant[]) => Combatant[]) => void;
  showResultBanner: (banner: Omit<CombatResultBanner,'id'>) => void;
  pushLog: (entry: Omit<CombatLogEntry,'id'|'round'>) => void;
  pendingHeroReroll: PendingHeroReroll | null;
  selectedTarget: Combatant | null | undefined;
}

/** Recall Knowledge and secret visibility checks retain separate player and GM detail. */
export function createBoardSecretChecks({ activeCombatant, activeActionsRemaining, recallModalTargetId, combatants, setRecallModalTargetId, spendActions, setCombatants, showResultBanner, pushLog, pendingHeroReroll, selectedTarget }: BoardSecretContext) {
  const handleConfirmRecallKnowledge = (
    primaryQuestion: RecallQuestionKey,
    bonusQuestion: RecallQuestionKey | null,
    skillOption: RecallSkillOption
  ) => {
    if (!activeCombatant || activeCombatant.side !== 'pc' || activeActionsRemaining < 1) {
      setRecallModalTargetId(null);
      return;
    }
    const target = combatants.find(
      (c) => c.id === recallModalTargetId && c.side === 'enemy' && !c.defeated
    );
    setRecallModalTargetId(null);
    if (!target) return;

    spendActions(activeCombatant.id, 1);
    playSfx('click');

    const res = resolveOrganizedPlayRecallKnowledge(
      activeCombatant,
      target,
      primaryQuestion,
      bonusQuestion,
      skillOption
    );

    setCombatants((prev) =>
      updateCombatantsWithEnemyIntel(prev, target.id, res.applyToIntel)
    );

    showResultBanner({
      actorName: activeCombatant.name,
      actionName: `Recall Knowledge (${skillOption.label})`,
      headline: res.visiblyFailed
        ? `No New Insight on ${target.name}`
        : `Recalled Lore on ${target.name}`,
      detail: res.logText,
      tone: 'info',
    });
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: `Recall Knowledge (${skillOption.label} · Secret)`,
      detail: res.logText,
      isSecret: true,
      gmDetail: res.gmDetail,
    });
  };

  /**
   * Behind-the-DM-Screen Secret Checks in Combat (Recall Knowledge, Hide, Seek)
   * NEVER leaks raw d20, modifier, or DC!
   */
  const handleSecretCombatCheck = (kind: 'recall' | 'hide' | 'seek') => {
    if(pendingHeroReroll)return;
    if (!activeCombatant || activeCombatant.side !== 'pc' || activeActionsRemaining < 1) return;
    const recallTarget =
      kind === 'recall' && selectedTarget && selectedTarget.side === 'enemy' && !selectedTarget.defeated
        ? selectedTarget
        : null;
    if (kind === 'recall') {
      if (!recallTarget) return;
      // Open PF2e Remastered / Organized Play question picker BEFORE spending the action!
      setRecallModalTargetId(recallTarget.id);
      return;
    }

    spendActions(activeCombatant.id, 1);
    playSfx('click');

    if (kind === 'hide') {
      const maxEnemyPercDC = Math.max(
        14,
        ...combatants.filter((c) => c.side === 'enemy' && !c.defeated).map((e) => 10 + e.perception)
      );
      const hideRoll = rollSecretCheck(activeCombatant.skills.stealth ?? 0, maxEnemyPercDC);
      const { degree } = hideRoll;
      if (degree === 'success' || degree === 'criticalSuccess') {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Hidden' }) } : c
          )
        );
      }
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Hide (Secret)',
        detail: 'You duck low into cover/shadow, unsure whether every sentry lost track of you.',
        isSecret: true,
        gmDetail: `Stealth vs best enemy Perception DC: ${formatSecretRollText(hideRoll)}${
          degree === 'success' || degree === 'criticalSuccess' ? ' (now Hidden)' : ' (still seen)'
        }`,
      });
      return;
    }

    if (kind === 'seek') {
      const hiddenFoes = combatants.filter((c) => c.side === 'enemy' && !c.defeated && hasCondition(c, 'Hidden'));
      let revealed = 0;
      const seekRolls: string[] = [];
      for (const foe of hiddenFoes) {
        const stealthDC = 10 + (foe.skills.stealth ?? 5);
        const seekRoll = rollSecretCheck(activeCombatant.perception, stealthDC);
        const { degree } = seekRoll;
        seekRolls.push(`${foe.name}: ${formatSecretRollText(seekRoll)}`);
        if (degree === 'success' || degree === 'criticalSuccess') {
          revealed++;
          setCombatants((prev) =>
            prev.map((c) => (c.id === foe.id ? { ...c, conditions: removeCondition(c.conditions, 'Hidden') } : c))
          );
        }
      }
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Seek (Secret)',
        detail: revealed > 0 ? `Spotted ${revealed} hidden foe(s) in the shadows!` : 'You scan the chamber carefully; nothing new reveals itself.',
        isSecret: true,
        gmDetail: seekRolls.length > 0 ? seekRolls.join(' · ') : 'No hidden foes on the map; nothing to find.',
      });
    }
  };
  return { handleConfirmRecallKnowledge, handleSecretCombatCheck };
}
