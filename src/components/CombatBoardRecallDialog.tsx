import {knowYourEnemyAiders} from '../lib/rules/integration/marshalFollowups';
import {checkCreatureLine} from '../lib/rules/combat/visibility';
import {giftPaying} from '../lib/rules/integration/sustainedGifts';
import {clueInOptions} from '../lib/rules/integration/investigatorLead';
import {inspectionAvailable} from '../lib/rules/integration/investigatorInspection';
import {trainingAvailable} from '../lib/rules/combat/recallKnowledge';
import {canTellMonsterHunter,alreadyGrantedMonsterHunter,ownsKnowledgeIsPower} from '../lib/rules/integration/monsterHunter';
import { loremasterEtudeOptions } from '../lib/rules/integration/bardReactions';
import {automaticRecallOptions} from '../lib/enemyIntel';
import { RecallKnowledgeModal } from './RecallKnowledgeModal';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardRecallDialog({context}: {context:TacticalBoardViewContext}) {
  const { encounter,round,turnOwner,activeActionsRemaining,tileMap, setCombatants, combatants, recallSelection, recallModalTargetId, setRecallModalTargetId, activeCombatant, handleConfirmRecallKnowledge,finishStratagem } = context;
  return (<>
      {/* PF2e Remastered / Organized Play Recall Knowledge Modal */}
      {activeCombatant && (recallModalTargetId||activeCombatant.combatAssessmentOffer) && (() => {
        const rkTarget = combatants.find(
          (c) => c.id === (activeCombatant.combatAssessmentOffer?.targetId??recallModalTargetId) && c.side === 'enemy' && (!!activeCombatant.combatAssessmentOffer||!c.defeated)
        );
        if (!rkTarget) return null;
        return (
          <RecallKnowledgeModal tileMap={tileMap}
            combatants={combatants}
            actor={activeCombatant}
            target={rkTarget}
            assessmentBonus={activeCombatant.combatAssessmentOffer?.bonus}
            grantedBy={activeCombatant.combatAssessmentOffer?.grantedBy}
            freeCheck={recallSelection?.hunterId===activeCombatant.id}
            ordinaryAvailable={activeActionsRemaining>0||!!giftPaying(activeCombatant,'recall-knowledge')||!!activeCombatant.combatAssessmentOffer||recallSelection?.hunterId===activeCombatant.id}
            allowTraining={!activeCombatant.combatAssessmentOffer&&!recallSelection?.hunterId&&activeActionsRemaining>0&&turnOwner?.id===activeCombatant.id&&trainingAvailable(activeCombatant)&&context.canSeeTarget(activeCombatant,rkTarget)}
            allowInspection={!activeCombatant.combatAssessmentOffer&&!recallSelection&&turnOwner?.id===activeCombatant.id&&inspectionAvailable(activeCombatant,{encounterId:encounter.id,round,nowSeconds:context.inspectionNowSeconds})}
            automaticOptionIds={!activeCombatant.combatAssessmentOffer&&!recallSelection&&turnOwner?.id===activeCombatant.id?automaticRecallOptions(activeCombatant,rkTarget,{encounterId:encounter.id,round}).map(o=>o.id):[]}
            tellableAllies={activeCombatant.combatAssessmentOffer?.stratagem||ownsKnowledgeIsPower(activeCombatant)?combatants.filter(c=>c.id!==activeCombatant.id&&canTellMonsterHunter(activeCombatant,c)):activeCombatant.className?.toLowerCase()==='ranger'&&activeCombatant.huntedPreyId===rkTarget.id&&activeCombatant.feats?.some(f=>f.name.toLowerCase()==='monster hunter')?combatants.filter(c=>c.id!==activeCombatant.id&&canTellMonsterHunter(activeCombatant,c)&&!alreadyGrantedMonsterHunter(activeCombatant,rkTarget)):[]}
            clueOptions={clueInOptions(combatants,activeCombatant,rkTarget,{encounterId:encounter.id,round,nowSeconds:context.inspectionNowSeconds},tileMap)}
            aidersFor={!activeCombatant.combatAssessmentOffer&&!recallSelection?.hunterId&&activeActionsRemaining>0&&turnOwner?.id===activeCombatant.id&&context.canSeeTarget(activeCombatant,rkTarget)?skill=>knowYourEnemyAiders(combatants,activeCombatant,skill,(a,b)=>checkCreatureLine(a,b,tileMap).blocked):undefined}
            stratagem={activeCombatant.combatAssessmentOffer?.stratagem}
            etudeOptions={loremasterEtudeOptions(activeCombatant,combatants,tileMap)}
            onCancel={() => {setRecallModalTargetId(null);if(activeCombatant.combatAssessmentOffer?.stratagem)finishStratagem(rkTarget.id);else if(activeCombatant.combatAssessmentOffer)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,combatAssessmentOffer:undefined}:c));}}
            onConfirm={handleConfirmRecallKnowledge}
          />
        );
      })()}
  </>);
}
