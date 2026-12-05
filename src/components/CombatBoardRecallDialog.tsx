import {monsterHunterCandidates,consumeMonsterHunterReward,canTellMonsterHunter,alreadyGrantedMonsterHunter} from '../lib/rules/integration/monsterHunter';
import { loremasterEtudeOptions, counterPerformanceModes, planCounterPerformance, betterCounterResult, type CounterPerformanceResult } from '../lib/rules/integration/bardReactions';
import { RecallKnowledgeModal } from './RecallKnowledgeModal';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardRecallDialog({context}: {context:TacticalBoardViewContext}) {
  const { tileMap, setCombatants, combatants, recallSelection, recallModalTargetId, setRecallModalTargetId, activeCombatant, handleConfirmRecallKnowledge } = context;
  return (<>
      {/* PF2e Remastered / Organized Play Recall Knowledge Modal */}
      {activeCombatant && (recallModalTargetId||activeCombatant.combatAssessmentOffer) && (() => {
        const rkTarget = combatants.find(
          (c) => c.id === (activeCombatant.combatAssessmentOffer?.targetId??recallModalTargetId) && c.side === 'enemy' && (!!activeCombatant.combatAssessmentOffer||!c.defeated)
        );
        if (!rkTarget) return null;
        return (
          <RecallKnowledgeModal
            combatants={combatants}
            actor={activeCombatant}
            target={rkTarget}
            assessmentBonus={activeCombatant.combatAssessmentOffer?.bonus}
            freeCheck={recallSelection?.hunterId===activeCombatant.id}
            tellableAllies={activeCombatant.className?.toLowerCase()==='ranger'&&activeCombatant.huntedPreyId===rkTarget.id&&activeCombatant.feats?.some(f=>f.name.toLowerCase()==='monster hunter')?combatants.filter(c=>c.id!==activeCombatant.id&&canTellMonsterHunter(activeCombatant,c)&&!alreadyGrantedMonsterHunter(activeCombatant,rkTarget)):[]}
            etudeOptions={loremasterEtudeOptions(activeCombatant,combatants,tileMap)}
            onCancel={() => {setRecallModalTargetId(null);if(activeCombatant.combatAssessmentOffer)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,combatAssessmentOffer:undefined}:c));}}
            onConfirm={handleConfirmRecallKnowledge}
          />
        );
      })()}
  </>);
}
