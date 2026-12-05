import type { Combatant, CombatLogEntry, PendingHeroReroll, RecallQuestionKey, GridTile } from '../../../types/pf2e';
import type { CombatResultBanner } from '../../../components/CombatVfxLayer';
import { getEnemyKnowledge, getRecallEscalationInfo, getRecallSkillOptions, resolveOrganizedPlayRecallKnowledge, updateCombatantsWithEnemyIntel, type RecallSkillOption } from '../../enemyIntel';
import { addOrUpdateCondition, hasCondition, removeCondition, getEffectiveSkill, getPf2eDistanceFt3D, checkLineAndCover } from '../../combatEngine';
import { rollSecretCheck, formatSecretRollText, rollD20, evaluateDegreeOfSuccess } from '../../pf2eRules';
import {wispDarkState,wispUnseenFor,settleWispSeek} from './wispVisibility';
import {resolveSeekPerception} from '../combat/statistics';
import {recordMastermindIdentification} from '../../playerRules';
import { playSfx } from '../../sfx';
import { planLoremasterEtude } from './bardReactions';
import { clearBardComposition } from './bardComposition';
import { rollSpellDisruption } from './spellDisruption';

interface BoardSecretContext {
  activeCombatant: Combatant | null | undefined;
  activeActionsRemaining: number;
  recallModalTargetId: string | null;
  combatants: Combatant[];
  tileMap: Map<string,GridTile>;
  setRecallModalTargetId: (id: string | null) => void;
  spendActions: (id: string, cost: number) => void;
  setCombatants: (update: (prev: Combatant[]) => Combatant[]) => void;
  showResultBanner: (banner: Omit<CombatResultBanner,'id'>) => void;
  pushLog: (entry: Omit<CombatLogEntry,'id'|'round'>) => void;
  pendingHeroReroll: PendingHeroReroll | null;
  selectedTarget: Combatant | null | undefined;
}

/** Recall Knowledge and secret visibility checks retain separate player and GM detail. */
export function createBoardSecretChecks({ activeCombatant, activeActionsRemaining, recallModalTargetId, combatants, tileMap, setRecallModalTargetId, spendActions, setCombatants, showResultBanner, pushLog, pendingHeroReroll, selectedTarget }: BoardSecretContext) {
  const handleConfirmRecallKnowledge = (
    primaryQuestion: RecallQuestionKey,
    bonusQuestion: RecallQuestionKey | null,
    skillOption: RecallSkillOption,
    etudeCasterId?:string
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
    const verifiedSkill=getRecallSkillOptions(activeCombatant,target).find(s=>s.id===skillOption.id);
    if(!verifiedSkill)return;
    skillOption=verifiedSkill;

    const intel=getEnemyKnowledge(target);
    const willRoll=!intel.rkSecretFailedPcIds.includes(activeCombatant.id)&&!getRecallEscalationInfo(intel).exhausted;
    let fortune=false;
    if(etudeCasterId&&willRoll){
      const caster=combatants.find(c=>c.id===etudeCasterId);
      const plan=caster&&planLoremasterEtude(caster,activeCombatant,combatants,tileMap);
      if(!caster||!plan)return;
      const disruption=rollSpellDisruption(caster,plan.spell,()=>rollD20());
      fortune=disruption.success;
      setCombatants(prev=>{
        const next=prev.map(c=>c.id===caster.id?{...c,...plan.resources,reactionAvailable:false,compositionUsedThisTurn:true}:c);
        return fortune?clearBardComposition(next,caster.id):next;
      });
      pushLog({actorName:caster.name,side:'pc',action:"Loremaster's Etude",detail:fortune?'Reaction and 1 Focus Point spent; the secret Recall Knowledge check uses fortune.':'Reaction and Focus Point spent; the composition was disrupted.'});
    }
    spendActions(activeCombatant.id, 1);
    playSfx('click');

    const res = resolveOrganizedPlayRecallKnowledge(
      activeCombatant,
      target,
      primaryQuestion,
      bonusQuestion,
      skillOption,
      fortune
    );

    setCombatants((prev) =>
      updateCombatantsWithEnemyIntel(prev, target.id, res.applyToIntel).map(c=>c.id===activeCombatant.id?recordMastermindIdentification(c,target.id,res.settledDegree):c)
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
      // The board does not yet expose freeform Seek area selection. For
      // reviewed invisibility, use a GM-selected 15-ft radius around the seeker
      // (30-ft diameter) with clear line. Preserve other legacy Hide handling.
      const hiddenFoes = combatants.filter(c=>{
        if(c.side!=='enemy'||c.defeated)return false;
        if(wispDarkState(c))return wispUnseenFor(c,activeCombatant)==='undetected'&&
          getPf2eDistanceFt3D(activeCombatant.x,activeCombatant.y,activeCombatant.zFt,c.x,c.y,c.zFt)<=15&&
          !checkLineAndCover(activeCombatant.x,activeCombatant.y,c.x,c.y,tileMap).blocked;
        return hasCondition(c,'Hidden');
      });
      let revealed = 0;
      const seekRolls: string[] = [];
      // RAW: one secret Perception roll, separately compared to each DC.
      const natural=rollD20();
      for (const foe of hiddenFoes) {
        const modifier=resolveSeekPerception(activeCombatant,foe.id).total,total=natural+modifier;
        const dark=!!wispDarkState(foe);
        const dc=10+(Number.isFinite(foe.skills.stealth)?getEffectiveSkill(foe,'stealth'):5);
        const degree=evaluateDegreeOfSuccess(natural,total,dc);
        seekRolls.push(`${foe.name}: ${formatSecretRollText({natural,modifier,total,dc,degree})}`);
        if (degree === 'success' || degree === 'criticalSuccess') {
          revealed++;
          setCombatants(prev=>prev.map(c=>c.id===foe.id?{...c,conditions:dark?
            settleWispSeek(c,activeCombatant.id,degree):removeCondition(c.conditions,'Hidden')}:c));
        }
      }
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Seek (Secret)',
        detail: revealed > 0 ? `Located ${revealed} foe(s); invisible creatures remain hidden.` : 'You scan the chamber carefully; nothing new reveals itself.',
        isSecret: true,
        gmDetail: seekRolls.length > 0 ? seekRolls.join(' · ') : 'No hidden foes on the map; nothing to find.',
      });
    }
  };
  return { handleConfirmRecallKnowledge, handleSecretCombatCheck };
}
