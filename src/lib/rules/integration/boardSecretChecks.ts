import type { Combatant, CombatLogEntry, PendingHeroReroll, RecallQuestionKey, GridTile } from '../../../types/pf2e';
import type { CombatResultBanner } from '../../../components/CombatVfxLayer';
import { getEnemyKnowledge, getRecallEscalationInfo, getRecallSkillOptions, resolveOrganizedPlayRecallKnowledge, updateCombatantsWithEnemyIntel, type RecallSkillOption, automaticRecallOptions,automaticRecallOption,spendAutomaticRecall } from '../../enemyIntel';
import { addOrUpdateCondition, hasCondition, removeCondition, cannotAct, getEffectiveSkill, getPf2eDistanceFt3D, checkLineAndCover } from '../../combatEngine';
import { rollSecretCheck, formatSecretRollText, rollD20, evaluateDegreeOfSuccess } from '../../pf2eRules';
import {wispDarkState,wispUnseenFor,settleWispSeek} from './wispVisibility';
import {canConcentrateWhileRaging} from '../../playerRules';
import {resolveSeekPerception,resolveCombatSkillCheck,resolveCombatPerceptionDC} from '../combat/statistics';
import {assuranceResult} from '../exploration/medicineFeats';
import {coverStealthBonus,detectionFor,hideOutcome,seekOutcome,setDetectionFor,sheltered,type StealthShelter} from '../combat/stealthDetection';
import {recordMastermindIdentification,consumeSkillStratagem,activeSkillStratagem,hasRangerMonsterHunter,hasRangerMonsterWarden,rangerPreyActive} from '../../playerRules';
import {grantMonsterHunterRewards,alreadyGrantedMonsterHunter,canTellMonsterHunter} from './monsterHunter';
import { playSfx } from '../../sfx';
import { planLoremasterEtude } from './bardReactions';
import { clearBardComposition } from './bardComposition';
import { rollSpellDisruption } from './spellDisruption';

interface BoardSecretContext {
  activeCombatant: Combatant | null | undefined;
  activeActionsRemaining: number;
  encounterClock?:import('./abilityResources').AbilityClock;
  turnOwnerId?:string;
  recallModalTargetId: string | null;
  huntRecallActorId?: string;
  combatants: Combatant[];
  tileMap: Map<string,GridTile>;
  setRecallModalTargetId: (id: string | null) => void;
  spendActions: (id: string, cost: number) => void;
  setCombatants: (update: (prev: Combatant[]) => Combatant[]) => void;
  showResultBanner: (banner: Omit<CombatResultBanner,'id'>) => void;
  pushLog: (entry: Omit<CombatLogEntry,'id'|'round'>) => void;
  pendingHeroReroll: PendingHeroReroll | null;
  selectedTarget: Combatant | null | undefined;
  /** Cover and concealment `actor` has from `observer` (Hide's requirement and bonus). */
  stealthShelterFrom?: (actor: Combatant, observer: Combatant) => StealthShelter;
}

/** Recall Knowledge and secret visibility checks retain separate player and GM detail. */
export function createBoardSecretChecks({ activeCombatant, activeActionsRemaining, encounterClock,turnOwnerId,recallModalTargetId, huntRecallActorId, combatants, tileMap, setRecallModalTargetId, spendActions, setCombatants, showResultBanner, pushLog, pendingHeroReroll, selectedTarget, stealthShelterFrom }: BoardSecretContext) {
  const handleConfirmRecallKnowledge = (
    primaryQuestion: RecallQuestionKey,
    bonusQuestion: RecallQuestionKey | null,
    skillOption: RecallSkillOption,
    toldIds:readonly string[]=[],
    etudeCasterId?:string,
    automatic=false
  ) => {
    const offer=activeCombatant?.combatAssessmentOffer;
    if (!activeCombatant || activeCombatant.side !== 'pc' || cannotAct(activeCombatant)||pendingHeroReroll) {
      setRecallModalTargetId(null);
      return;
    }
    const target = combatants.find(
      (c) => c.id === (offer?.targetId??recallModalTargetId) && c.side === 'enemy' && (!!offer||!c.defeated)
    );
    setRecallModalTargetId(null);
    if (!target||pendingHeroReroll||!canConcentrateWhileRaging(activeCombatant,['concentrate'],'recall-knowledge')) return;
    // Only the one modal opened by a paid Hunt Prey (or a Combat Assessment offer) can waive the check cost.
    const free=!offer&&huntRecallActorId!==undefined;
    if(free&&(huntRecallActorId!==activeCombatant.id||!hasRangerMonsterHunter(activeCombatant)||!rangerPreyActive(activeCombatant,target.id)))return;
    const currentSkill=getRecallSkillOptions(activeCombatant,target,offer?.bonus??0,combatants).find(option=>option.id===skillOption.id);
    if(!currentSkill)return;
    if(automatic&&(!encounterClock||turnOwnerId!==activeCombatant.id||offer||free||!automaticRecallOption(activeCombatant,currentSkill,encounterClock)))return;
    if(!offer&&!free&&!automatic&&activeActionsRemaining<1)return;
    if(!offer&&!free&&!automatic)spendActions(activeCombatant.id, 1);

    const intel=getEnemyKnowledge(target);
    const willRoll=!intel.rkSecretFailedPcIds.includes(activeCombatant.id)&&!getRecallEscalationInfo(intel).exhausted;
    if(automatic&&!willRoll)return;
    let fortune=false;
    if(etudeCasterId&&willRoll&&currentSkill.fixedTotal===undefined){
      const caster=combatants.find(c=>c.id===etudeCasterId);
      const plan=caster&&planLoremasterEtude(caster,activeCombatant,combatants,tileMap);
      if(!caster||!plan)return;
      const disruption=rollSpellDisruption(caster,plan.spell,()=>rollD20());
      fortune=disruption.success;
      setCombatants(prev=>{
        const next=prev.map(c=>c.id===caster.id?{...c,...plan.resources,compositionUsedThisTurn:true}:c);
        return fortune?clearBardComposition(next,caster.id):next;
      });
      pushLog({actorName:caster.name,side:'pc',action:"Loremaster's Etude",detail:fortune?'Triggered free action and 1 Focus Point spent; the secret Recall Knowledge check uses fortune.':'Focus Point spent; the composition was disrupted.'});
    }
    playSfx('click');

    const res = resolveOrganizedPlayRecallKnowledge(
      activeCombatant,
      target,
      primaryQuestion,
      bonusQuestion,
      currentSkill,
      fortune
    );

    setCombatants((prev) =>
      offer&&!prev.some(c=>c.id===activeCombatant.id&&c.combatAssessmentOffer?.id===offer.id)?prev:grantMonsterHunterRewards(updateCombatantsWithEnemyIntel(prev, target.id, res.applyToIntel).map(c=>c.id===activeCombatant.id?recordMastermindIdentification((()=>{const next=res.settledDegree?consumeSkillStratagem(c,target.id):c;const spent=automatic?spendAutomaticRecall(next,currentSkill,encounterClock!):next;return offer?{...spent,combatAssessmentOffer:undefined}:spent})(),target.id,res.settledDegree):c),activeCombatant.id,target.id,res.settledDegree,toldIds)
    );

    const eligible=res.settledDegree==='criticalSuccess'&&hasRangerMonsterHunter(activeCombatant)&&rangerPreyActive(activeCombatant,target.id)&&!alreadyGrantedMonsterHunter(activeCombatant,target);
    const recipients=combatants.filter(c=>canTellMonsterHunter(activeCombatant,c)&&(c.id===activeCombatant.id||toldIds.includes(c.id)));
    const reward=eligible?' Monster Hunter: '+recipients.map(c=>c.name).join(', ')+' gain +1 to their next attack roll against this prey.'+
       (hasRangerMonsterWarden(activeCombatant)?' Monster Warden: +2 to their next AC or save against it.':''):'';
    showResultBanner({
      actorName: activeCombatant.name,
      actionName: `Recall Knowledge (${currentSkill.label}${automatic?' · Automatic Knowledge':free?' · Hunt Prey':''})`,
      headline: res.visiblyFailed
        ? `No New Insight on ${target.name}`
        : `Recalled Lore on ${target.name}`,
      detail: res.logText+reward,
      tone: 'info',
    });
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: `Recall Knowledge (${currentSkill.label} · Secret${automatic?' · Automatic Knowledge':free?' · Hunt Prey':''})`,
      detail: res.logText+reward,
      isSecret: true,
      gmDetail: res.gmDetail,
    });
  };

  /**
   * Behind-the-DM-Screen Secret Checks in Combat (Recall Knowledge, Hide, Seek)
   * NEVER leaks raw d20, modifier, or DC!
   */
  const handleSecretCombatCheck = (kind: 'recall' | 'hide' | 'seek',useAssurance=false) => {
    if(pendingHeroReroll)return;
    if (!activeCombatant || activeCombatant.side !== 'pc'||cannotAct(activeCombatant)) return;
    if(activeActionsRemaining<1&&(kind!=='recall'||!encounterClock||turnOwnerId!==activeCombatant.id||!selectedTarget||!automaticRecallOptions(activeCombatant,selectedTarget,encounterClock).length))return;
    const recallTarget =
      kind === 'recall' && selectedTarget && selectedTarget.side === 'enemy' && !selectedTarget.defeated
        ? selectedTarget
        : null;
    if (kind === 'recall') {
      if (!recallTarget||!canConcentrateWhileRaging(activeCombatant,['concentrate'],'recall-knowledge')) return;
      // Open PF2e Remastered / Organized Play question picker BEFORE spending the action!
      setRecallModalTargetId(recallTarget.id);
      return;
    }

    if(useAssurance&&kind!=='hide')return;
    if (kind === 'hide') {
      const fixed=useAssurance?assuranceResult(activeCombatant,'stealth',activeCombatant.level,activeCombatant.skillRanks?.stealth??0):undefined;
      if(useAssurance&&fixed===undefined)return;
      // Player Core Hide: roll Stealth once against the Perception DC of each
      // creature that observes you and that you have cover or concealment from.
      const foes = combatants.filter((c) => c.side !== activeCombatant.side && !c.defeated);
      const shelterFrom = (e: Combatant): StealthShelter => stealthShelterFrom?.(activeCombatant, e) ?? { cover: 0, concealed: true };
      const observers = foes.filter((e) => detectionFor(activeCombatant.conditions, e.id) === 'observed' && sheltered(shelterFrom(e)));
      if (!observers.length) {
        pushLog({ actorName: activeCombatant.name, side: activeCombatant.side, action: 'Hide',
          detail: 'Hide needs cover or concealment from a creature that can currently see you.' });
        return;
      }
      spendActions(activeCombatant.id, 1);
      playSfx('click');
      const natural = fixed===undefined?rollD20():10;
      const rolls: string[] = [];
      let conditions = activeCombatant.conditions;
      for (const observer of observers) {
        // One roll; the cover bonus can differ per observer.
        const modifier = fixed===undefined?resolveCombatSkillCheck(activeCombatant,'stealth',[{source:'Cover',type:'circumstance',value:coverStealthBonus(shelterFrom(observer))}],'rolled-skill').total:0;
        const total=fixed??natural+modifier;
        const dc=resolveCombatPerceptionDC(observer,activeCombatant.id).dc;
        const degree = evaluateDegreeOfSuccess(natural, total, dc);
        rolls.push(`${observer.name}: ${fixed===undefined?formatSecretRollText({natural,modifier,total,dc,degree}):'Assurance '+fixed+' vs DC '+dc+' → '+degree}`);
        conditions = setDetectionFor(conditions, observer.id,
          hideOutcome(detectionFor(conditions, observer.id), degree), foes.map((f) => f.id));
      }
      const hiddenFrom = observers.filter((o) => detectionFor(conditions, o.id) !== 'observed').length;
      setCombatants((prev) => prev.map((c) => c.id === activeCombatant.id ? { ...c, conditions } : c));
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Hide (Secret)',
        detail: 'You duck low into cover/shadow, unsure whether every sentry lost track of you.',
        isSecret: true,
        gmDetail: `${rolls.join(' · ')} (hidden from ${hiddenFrom} of ${observers.length})`,
      });
      return;
    }

    spendActions(activeCombatant.id, 1);
    playSfx('click');

    if (kind === 'seek') {
      // The board does not yet expose freeform Seek area selection. For
      // reviewed invisibility, use a GM-selected 15-ft radius around the seeker
      // (30-ft diameter) with clear line. Preserve other legacy Hide handling.
      const hiddenFoes = combatants.filter(c=>{
        if(c.side!=='enemy'||c.defeated)return false;
        if(wispDarkState(c))return wispUnseenFor(c,activeCombatant)==='undetected'&&
          getPf2eDistanceFt3D(activeCombatant.x,activeCombatant.y,activeCombatant.zFt,c.x,c.y,c.zFt)<=15&&
          !checkLineAndCover(activeCombatant.x,activeCombatant.y,c.x,c.y,tileMap).blocked;
        return detectionFor(c.conditions,activeCombatant.id)!=='observed';
      });
      let revealed = 0;
      const seekRolls: string[] = [];
      // RAW: one secret Perception roll, separately compared to each DC.
      const natural=rollD20();
      for (const foe of hiddenFoes) {
        const sought={distanceFt:getPf2eDistanceFt3D(activeCombatant.x,activeCombatant.y,activeCombatant.zFt,foe.x,foe.y,foe.zFt),state:detectionFor(foe.conditions,activeCombatant.id)};
        const modifier=resolveSeekPerception(activeCombatant,foe.id,sought).total,total=natural+modifier;
        const dark=!!wispDarkState(foe);
        const dc=10+(Number.isFinite(foe.skills.stealth)?getEffectiveSkill(foe,'stealth'):5);
        const degree=evaluateDegreeOfSuccess(natural,total,dc);
        seekRolls.push(`${foe.name}: ${formatSecretRollText({natural,modifier,total,dc,degree})}`);
        if (dark) {
          if (degree === 'success' || degree === 'criticalSuccess') {
            revealed++;
            setCombatants(prev=>prev.map(c=>c.id===foe.id?{...c,conditions:settleWispSeek(c,activeCombatant.id,degree)}:c));
          }
          continue;
        }
        // Seek only changes how the seeker perceives the creature.
        const previous=detectionFor(foe.conditions,activeCombatant.id),next=seekOutcome(previous,degree);
        if(next!==previous){
          revealed++;
          const observerIds=combatants.filter(c=>c.side!==foe.side&&!c.defeated).map(c=>c.id);
          setCombatants(prev=>prev.map(c=>c.id===foe.id?{...c,conditions:setDetectionFor(c.conditions,activeCombatant.id,next,observerIds)}:c));
        }
      }
      const stratagemTarget=hiddenFoes.find(foe=>activeSkillStratagem(activeCombatant,foe.id));
      if(stratagemTarget)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?consumeSkillStratagem(c,stratagemTarget.id):c));
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Seek (Secret)',
        detail: revealed > 0 ? `Pinpointed ${revealed} foe(s) for yourself; allies still need to find them.` : 'You scan the chamber carefully; nothing new reveals itself.',
        isSecret: true,
        gmDetail: seekRolls.length > 0 ? seekRolls.join(' · ') : 'No hidden foes on the map; nothing to find.',
      });
    }
  };
  return { handleConfirmRecallKnowledge, handleSecretCombatCheck };
}
