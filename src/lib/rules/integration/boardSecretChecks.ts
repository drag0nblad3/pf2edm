import {checkDegreeFor} from '../combat/unhurriedCheck';
import {rollSkillDie,spendCheckMisfortune} from '../combat/attackMisfortune';
import {TOME_ADEPT,tomeInsight} from './implementAdept';
import {acumenForCheck,spendAcumen} from './theoreticalAcumen';
import {failed} from './ampedGuidance';
import {KNOW_YOUR_ENEMY_ID,knowYourEnemyAiders,recallOptionSkill} from './marshalFollowups';
import {planSkillAid} from './preparedAid';
import {spendCombatReaction} from './combatReactionDebit';
import type {OfferGuidance} from './boardCheckActions';
import type {NumericModifier} from '../resolution/modifiers';
import {giftPaying} from './sustainedGifts';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {settleAncestryRecallRewards} from './ancestryRecallRewards';
import {clueInBonus,spendClueIn,sharedClueActive} from './investigatorLead';
import {inspectionAvailable,spendInspection} from './investigatorInspection';
import {settleRecallAid} from './familiarAid';
import {impreciseArchetypeSense,checkCreatureLine} from '../combat/visibility';
import {applyRecallResult,trainingAvailable,spendTraining} from '../combat/recallKnowledge';
import type { Combatant, CombatLogEntry, DegreeOfSuccess, PendingHeroReroll, RecallQuestionKey, GridTile } from '../../../types/pf2e';
import type { CombatResultBanner } from '../../../components/CombatVfxLayer';
import { getEnemyKnowledge, getRecallEscalationInfo, getRecallSkillOptions, resolveOrganizedPlayRecallKnowledge, type RecallSkillOption, automaticRecallOptions,automaticRecallOption,spendAutomaticRecall } from '../../enemyIntel';
import { cannotAct, getEffectiveSkill, checkLineAndCover } from '../../combatEngine';
import { formatSecretRollText, rollD20 } from '../../pf2eRules';
import {invisibleState,invisibleUnseenFor,settleInvisibleSeek} from './wispVisibility';
import {canConcentrateWhileRaging,consumeGuidance} from '../../playerRules';
import {resolveCombatPerceptionCheck,resolveSeekPerception,resolveCombatSkillCheck,resolveCombatPerceptionDC} from '../combat/statistics';
import {ownedCheckDegree} from '../imports/ownedCheckRules';
import {resolveSkillAssurance} from '../exploration/medicineFeats';
import {detectionFor,seekOutcome,setDetectionFor,type StealthShelter} from '../combat/stealthDetection';
import {recordMastermindIdentification,consumeSkillStratagem,activeSkillStratagem,hasRangerMonsterHunter,hasRangerMonsterWarden,rangerPreyActive} from '../../playerRules';
import {grantRecallCombatRewards,ownsKnowledgeIsPower,alreadyGrantedMonsterHunter,canTellMonsterHunter,grantKnownWeaknesses,withStratagemRoll,ADDITIONAL_RECOLLECTION,additionalRecollectionTargets} from './monsterHunter';
import {hideObservers,resolveCombatHide} from './combatHide';
import { playSfx } from '../../sfx';
import { planLoremasterEtude } from './bardReactions';
import { clearBardComposition } from './bardComposition';
import { rollSpellDisruption } from './spellDisruption';

interface BoardSecretContext {
  setBoardChoice?:(choice:{title:string;options:readonly {label:string;targetId?:string}[];onPick:(index:number)=>void})=>void;
  offerGuidance?: OfferGuidance;
  preciseSight?:(actor:Combatant,target:Combatant)=>boolean;
  canSeeTarget?:(actor:Combatant,target:Combatant)=>boolean;
  activeCombatant: Combatant | null | undefined;
  activeActionsRemaining: number;
  encounterClock?:import('./abilityResources').AbilityClock;
  turnOwnerId?:string;
  recallModalTargetId: string | null;
  huntRecallActorId?: string;
  combatants: Combatant[];
  tileMap: Map<string,GridTile>;
  setRecallModalTargetId: (id: string | null) => void;
  spendActions: (id: string, cost: number, addAttacks?: number, kind?: string) => void;
  setCombatants: (update: (prev: Combatant[]) => Combatant[]) => void;
  showResultBanner: (banner: Omit<CombatResultBanner,'id'>) => void;
  pushLog: (entry: Omit<CombatLogEntry,'id'|'round'>) => void;
  pendingHeroReroll: PendingHeroReroll | null;
  selectedTarget: Combatant | null | undefined;
  /** Cover and concealment `actor` has from `observer` (Hide's requirement and bonus). */
  stealthShelterFrom?: (actor: Combatant, observer: Combatant) => StealthShelter;
}

/** Recall Knowledge and secret visibility checks retain separate player and GM detail. */
export function createBoardSecretChecks({ offerGuidance=(_ally,_shown,_turns,settle)=>settle(),preciseSight,canSeeTarget,activeCombatant, activeActionsRemaining, encounterClock,turnOwnerId,recallModalTargetId, huntRecallActorId, combatants, tileMap, setRecallModalTargetId, spendActions, setCombatants, showResultBanner, pushLog, pendingHeroReroll, selectedTarget, stealthShelterFrom, setBoardChoice }: BoardSecretContext) {
  /** Known Weaknesses: the Recall Knowledge check is over (or skipped), so Devise a Stratagem rolls its d20. */
  const finishStratagem=(targetId:string,degree?:DegreeOfSuccess,toldIds:readonly string[]=[])=>{
    if(!activeCombatant)return;
    const d20=rollD20(),name=combatants.find(c=>c.id===targetId)?.name??'the target',told=combatants.filter(c=>toldIds.includes(c.id)&&c.id!==activeCombatant.id&&canTellMonsterHunter(activeCombatant,c));
    setCombatants(prev=>grantKnownWeaknesses(prev,activeCombatant.id,targetId,degree,toldIds).map(c=>c.id===activeCombatant.id?withStratagemRoll(c,targetId,d20,encounterClock?.round??c.devisedRound??1):c));
    pushLog({actorName:activeCombatant.name,side:'pc',action:'Devise a Stratagem',detail:'Pre-rolled d20 = '+d20+' for your next Strike against '+name+'!'+(degree==='criticalSuccess'?' Known Weaknesses: +1 to the next attack roll against it for '+[...told.map(c=>c.name),'your attack stratagem'].join(', ')+'.':'')});
  };
  const handleConfirmRecallKnowledge = (
    primaryQuestion: RecallQuestionKey,
    bonusQuestion: RecallQuestionKey | null,
    skillOption: RecallSkillOption,
    toldIds:readonly string[]=[],
    etudeCasterId?:string,
    automatic=false,training=false,inspection=false,clueHelperId?:string,aiderId?:string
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
    const clueHelper=clueHelperId&&combatants.find(c=>c.id===clueHelperId);
    const clueBonus=clueHelper&&encounterClock?clueInBonus(clueHelper,activeCombatant,target,encounterClock,tileMap):0;
    if(clueHelperId&&(!clueBonus||automatic))return;
    // Know Your Enemy: the ally's Aid is rolled first, and its result is part of the check.
    const recallAider=aiderId&&skillOption.fixedTotal===undefined&&canSeeTarget?.(activeCombatant,target)?knowYourEnemyAiders(combatants,activeCombatant,skillOption.id,(a,b)=>checkCreatureLine(a,b,tileMap).blocked).find(c=>c.id===aiderId):undefined;
    if(aiderId&&(!recallAider||clueHelperId||automatic||training||inspection||offer||free||activeActionsRemaining<1||turnOwnerId!==activeCombatant.id))return;
    const aid=recallAider?planSkillAid(combatants,recallAider,activeCombatant,recallOptionSkill(skillOption.id)!,rollD20):undefined;
    const currentSkill=getRecallSkillOptions(activeCombatant,target,offer?.bonus??0,combatants,tileMap,aid?.value??clueBonus).find(option=>option.id===skillOption.id);
    if(clueHelperId&&currentSkill?.fixedTotal!==undefined)return;
    if(!currentSkill)return;
    if(automatic&&(!encounterClock||turnOwnerId!==activeCombatant.id||offer||free||!automaticRecallOption(activeCombatant,currentSkill,encounterClock)))return;
    if(inspection&&(!encounterClock||turnOwnerId!==activeCombatant.id||offer||free||automatic||training||!inspectionAvailable(activeCombatant,encounterClock)))return;
    if(!offer&&!free&&!automatic&&!inspection&&activeActionsRemaining<1&&!giftPaying(activeCombatant,'recall-knowledge'))return;
    if(training&&(automatic||offer||free||currentSkill.fixedTotal!==undefined||turnOwnerId!==activeCombatant.id||
       !trainingAvailable(activeCombatant)||!canSeeTarget?.(activeCombatant,target)))return;

    const intel=getEnemyKnowledge(target);
    const willRoll=!intel.rkSecretFailedPcIds.includes(activeCombatant.id)&&!getRecallEscalationInfo(intel).exhausted;
    if((automatic||training||inspection||clueHelperId||aiderId)&&!willRoll)return;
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
    if(recallAider&&aid){
      setCombatants(prev=>prev.map(c=>c.id===recallAider.id?spendCombatReaction(c):c));
      pushLog({actorName:recallAider.name,side:'pc',action:'Know Your Enemy · Aid ↺',detail:aid.detail});
    }
    if(clueHelper&&clueBonus&&encounterClock){
      setCombatants(prev=>prev.map(c=>c.id===clueHelper.id?spendClueIn(c,activeCombatant,target,encounterClock,tileMap):c));
      pushLog({actorName:clueHelper.name,side:'pc',action:sharedClueActive(clueHelper,target,'recall-knowledge',encounterClock)?'Clue Them All In':'Clue In (Reaction)',detail:activeCombatant.name+' gains a +'+clueBonus+' circumstance bonus to this investigation check.'});
    }
    if(!offer&&!free&&!automatic&&!inspection)spendActions(activeCombatant.id,1,0,aid?KNOW_YOUR_ENEMY_ID:'recall-knowledge');
    playSfx('click');

    // The same dice settle the check again when an ally's Guidance is added.
    const dice:number[]=[];
    const recall=(option:RecallSkillOption)=>{
      let index=0;
      return resolveOrganizedPlayRecallKnowledge(activeCombatant,target,primaryQuestion,bonusQuestion,option,fortune,
        {roll:()=>dice[index++]??=fortune?rollD20():rollSkillDie(activeCombatant,rollD20),next:Math.random,factId:n=>`rk-${Date.now()}-${n}-${Math.random().toString(36).slice(2,6)}`},training);
    };
    const guidedSkill=(bonus:NumericModifier)=>getRecallSkillOptions(activeCombatant,target,offer?.bonus??0,combatants,tileMap,aid?.value??clueBonus,bonus).find(option=>option.id===skillOption.id)??currentSkill;
    const first=recall(currentSkill);
    offerGuidance(activeCombatant,{label:`Recall Knowledge: ${currentSkill.label}`,secret:true},
      bonus=>!!first.settledDegree&&failed(first.settledDegree)&&recall(guidedSkill(bonus)).settledDegree!==first.settledDegree,
      bonus=>settleRecall(bonus?recall(guidedSkill(bonus)):first));
    function settleRecall(res:typeof first){
    if(!activeCombatant||!target||!currentSkill)return;

    setCombatants((prev) =>
      offer&&!prev.some(c=>c.id===activeCombatant.id&&c.combatAssessmentOffer?.id===offer.id)?prev:grantRecallCombatRewards(applyRecallResult(settleRecallAid(prev,activeCombatant.id,currentSkill.id,!!res.settledDegree),activeCombatant.id,target,res).map(c=>c.id===activeCombatant.id?recordMastermindIdentification((()=>{const rewarded=settleAncestryRecallRewards(res.settledDegree&&currentSkill.fixedTotal===undefined?spendCheckMisfortune(c):c,target,currentSkill.id,res.settledDegree,encounterClock);const next=res.settledDegree?consumeSkillStratagem(rewarded,target.id):rewarded;const spent=training?spendTraining(next):automatic?spendAutomaticRecall(next,currentSkill,encounterClock!):inspection?spendInspection(next,encounterClock!):next;return offer?{...spent,combatAssessmentOffer:undefined}:spent})(),target.id,res.settledDegree):c),activeCombatant.id,target.id,res.settledDegree,toldIds)
    );
    if(offer?.stratagem)finishStratagem(offer.targetId,res.settledDegree,toldIds);

    if(offer?.id.startsWith(TOME_ADEPT)&&(res.settledDegree==='success'||res.settledDegree==='criticalSuccess'))setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?tomeInsight(c,target.id):c));
    // Additional Recollection: the free check is about another creature, and does not itself lead to a third.
    const others=setBoardChoice&&!offer?.id.startsWith(ADDITIONAL_RECOLLECTION)&&canSeeTarget?additionalRecollectionTargets(combatants,activeCombatant,target.id,res.settledDegree,canSeeTarget):[];
    if(others.length)setBoardChoice!({title:'Additional Recollection (free): Recall Knowledge about another creature',options:others.map(c=>({label:c.name,targetId:c.id})),
      onPick:i=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,combatAssessmentOffer:{id:ADDITIONAL_RECOLLECTION+':'+others[i].id,targetId:others[i].id,bonus:0,grantedBy:'Additional Recollection'}}:c))});

    const eligible=res.settledDegree==='criticalSuccess'&&hasRangerMonsterHunter(activeCombatant)&&rangerPreyActive(activeCombatant,target.id)&&!alreadyGrantedMonsterHunter(activeCombatant,target);
    const recipients=combatants.filter(c=>canTellMonsterHunter(activeCombatant,c)&&(c.id===activeCombatant.id||toldIds.includes(c.id)));
    const reward=eligible?' Monster Hunter: '+recipients.map(c=>c.name).join(', ')+' gain +1 to their next attack roll against this prey.'+
       (hasRangerMonsterWarden(activeCombatant)?' Monster Warden: +2 to their next AC or save against it.':''):'';
    showResultBanner({
      actorName: activeCombatant.name,
      actionName: `Recall Knowledge (${currentSkill.label}${inspection?' · Expeditious Inspection':training?' · Remember Your Training':automatic?' · Automatic Knowledge':free?' · Hunt Prey':''})`,
      headline: res.visiblyFailed
        ? `No New Insight on ${target.name}`
        : `Recalled Lore on ${target.name}`,
      detail: res.logText+reward+(res.settledDegree==='criticalSuccess'&&ownsKnowledgeIsPower(activeCombatant)?' Knowledge is Power: '+recipients.map(c=>c.name).join(', ')+' gain +1 to their next attack, AC and save against this creature.':''),
      tone: 'info',
    });
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: `Recall Knowledge (${currentSkill.label} · Secret${inspection?' · Expeditious Inspection':training?' · Remember Your Training':automatic?' · Automatic Knowledge':free?' · Hunt Prey':''})`,
      detail: res.logText+reward+(res.settledDegree==='criticalSuccess'&&ownsKnowledgeIsPower(activeCombatant)?' Knowledge is Power: '+recipients.map(c=>c.name).join(', ')+' gain +1 to their next attack, AC and save against this creature.':''),
      isSecret: true,
      gmDetail: res.gmDetail,
    });
    }
  };

  /**
   * Behind-the-DM-Screen Secret Checks in Combat (Recall Knowledge, Hide, Seek)
   * NEVER leaks raw d20, modifier, or DC!
   */
  const handleSecretCombatCheck = (kind: 'recall' | 'hide' | 'seek',useAssurance=false,inspection=false,clueHelperId?:string) => {
    if(pendingHeroReroll)return;
    if (!activeCombatant || activeCombatant.side !== 'pc'||cannotAct(activeCombatant)) return;
    const inspectReady=!!encounterClock&&turnOwnerId===activeCombatant.id&&inspectionAvailable(activeCombatant,encounterClock);
    if(clueHelperId&&kind!=='seek')return;
    const seekHelper=clueHelperId&&combatants.find(c=>c.id===clueHelperId);
    const seekLead=seekHelper&&combatants.find(c=>c.id===seekHelper.investigationTargetId);
    const seekClue=seekHelper&&seekLead&&encounterClock?clueInBonus(seekHelper,activeCombatant,seekLead,encounterClock,tileMap,'seek'):0;
    if(clueHelperId&&!seekClue)return;
    if(inspection&&(kind!=='seek'||useAssurance||!inspectReady||!canConcentrateWhileRaging(activeCombatant,['concentrate'],'seek')))return;
    if(activeActionsRemaining<1&&!inspection&&!(kind==='recall'&&giftPaying(activeCombatant,'recall-knowledge'))&&(kind!=='recall'||!encounterClock||turnOwnerId!==activeCombatant.id||!selectedTarget||!(inspectReady||automaticRecallOptions(activeCombatant,selectedTarget,encounterClock).length)))return;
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
      const fixed=useAssurance?resolveSkillAssurance(activeCombatant,'stealth',10)?.total:undefined;
      if(useAssurance&&fixed===undefined)return;
      // Player Core Hide: roll Stealth once against the Perception DC of each
      // creature that observes you and that you have cover or concealment from.
      const shelterFrom = (e: Combatant): StealthShelter => stealthShelterFrom?.(activeCombatant, e) ?? { cover: 0, concealed: true };
      const observers = hideObservers(combatants,activeCombatant,shelterFrom);
      if (!observers.length) {
        pushLog({ actorName: activeCombatant.name, side: activeCombatant.side, action: 'Hide',
          detail: 'Hide needs cover or concealment from a creature that can currently see you.' });
        return;
      }
      spendActions(activeCombatant.id, 1,0,'hide');
      playSfx('click');
      const natural = fixed===undefined?rollD20():10;
      const hide=(bonus?:NumericModifier)=>resolveCombatHide(combatants,activeCombatant,shelterFrom,natural,fixed,encounterClock,bonus);
      const plain=hide().checks;
      offerGuidance(activeCombatant,{label:'Hide',secret:true},bonus=>fixed===undefined&&hide(bonus).checks.some((c,i)=>failed(plain[i].degree)&&c.degree!==plain[i].degree),bonus=>{
      const {conditions,checks,hiddenFrom}=hide(bonus);
      const rolls=checks.map(({observer,natural,modifier,total,dc,degree})=>`${observer.name}: ${fixed===undefined?formatSecretRollText({natural,modifier,total,dc,degree}):'Assurance '+fixed+' vs DC '+dc+' → '+degree}`);
      setCombatants((prev) => prev.map((c) => c.id === activeCombatant.id ? { ...c, conditions } : c));
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Hide (Secret)',
        detail: 'You duck low into cover/shadow, unsure whether every sentry lost track of you.',
        isSecret: true,
        gmDetail: `${rolls.join(' · ')} (hidden from ${hiddenFrom} of ${observers.length})`,
      });
      });
      return;
    }

    if(inspection)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?spendInspection(c,encounterClock!):c));
    else spendActions(activeCombatant.id, 1);
    playSfx('click');

    if (kind === 'seek') {
      // The board does not yet expose freeform Seek area selection. For
      // reviewed invisibility, use a GM-selected 15-ft radius around the seeker
      // (30-ft diameter) with clear line. Preserve other legacy Hide handling.
      const hiddenFoes = combatants.filter(c=>{
        if(c.side!=='enemy'||c.defeated)return false;
        if(invisibleState(c))return invisibleUnseenFor(c,activeCombatant)==='undetected'&&
          creatureDistanceFt(activeCombatant,c)<=15&&
          !checkLineAndCover(activeCombatant.x,activeCombatant.y,c.x,c.y,tileMap).blocked;
        return detectionFor(c.conditions,activeCombatant.id)!=='observed';
      });
      // RAW: one secret Perception roll, separately compared to each DC.
      const natural=rollD20();
      const look=(foe:Combatant,bonus?:NumericModifier)=>{
        const sought={distanceFt:creatureDistanceFt(activeCombatant,foe),state:detectionFor(foe.conditions,activeCombatant.id),traits:foe.traits};
        const imprecise=impreciseArchetypeSense(activeCombatant,foe,tileMap);
        const onlyImprecise=preciseSight?.(activeCombatant,foe)===false;
        if(onlyImprecise&&!imprecise&&(activeCombatant.conditions.some(c=>c.name==='Deafened')||checkCreatureLine(activeCombatant,foe,tileMap,15).blocked))return;
        const clue=seekLead&&foe.id===seekLead.id?seekClue:0;
        const modifier=resolveSeekPerception(activeCombatant,foe.id,sought,!!imprecise,clue,encounterClock,bonus).total,total=natural+modifier;
        const dc=10+(Number.isFinite(foe.skills.stealth)?getEffectiveSkill(foe,'stealth',encounterClock):5);
        const degree=ownedCheckDegree(activeCombatant,{kind:'perception',statistic:'perception',action:'seek',targetTraits:foe.traits,targetLevel:foe.level},checkDegreeFor(activeCombatant,natural,total,dc)).degree;
        return {onlyImprecise,clue,modifier,total,dc,degree};
      };
      offerGuidance(activeCombatant,{label:'Seek',secret:true},bonus=>hiddenFoes.some(foe=>{const plain=look(foe);return !!plain&&failed(plain.degree)&&look(foe,bonus)?.degree!==plain.degree;}),bonus=>{
      let revealed = 0;
      const seekRolls: string[] = [];
      for (const foe of hiddenFoes) {
        const seen=look(foe,bonus);
        if(!seen)continue;
        const {onlyImprecise,clue,modifier,total,dc,degree}=seen;
        if(clue&&seekHelper&&encounterClock){
          setCombatants(prev=>prev.map(c=>c.id===seekHelper.id?spendClueIn(c,activeCombatant,foe,encounterClock,tileMap,'seek'):c));
          pushLog({actorName:seekHelper.name,side:'pc',action:sharedClueActive(seekHelper,foe,'seek',encounterClock)?'Clue Them All In':'Clue In (Reaction)',detail:activeCombatant.name+' receives investigation assistance on Seek.'});
        }
        const dark=!!invisibleState(foe);
        seekRolls.push(`${foe.name}: ${formatSecretRollText({natural,modifier,total,dc,degree})}`);
        if (dark) {
          if (degree === 'success' || degree === 'criticalSuccess') {
            revealed++;
            setCombatants(prev=>prev.map(c=>c.id===foe.id?{...c,conditions:settleInvisibleSeek(c,activeCombatant.id,degree)}:c));
          }
          continue;
        }
        // Seek only changes how the seeker perceives the creature.
        const previous=detectionFor(foe.conditions,activeCombatant.id),result=seekOutcome(previous,degree);
        const next=onlyImprecise&&result==='observed'?'hidden':result;
        if(next!==previous){
          revealed++;
          const observerIds=combatants.filter(c=>c.side!==foe.side&&!c.defeated).map(c=>c.id);
          setCombatants(prev=>prev.map(c=>c.id===foe.id?{...c,conditions:setDetectionFor(c.conditions,activeCombatant.id,next,observerIds)}:c));
        }
      }
      const studied=hiddenFoes.some(foe=>acumenForCheck(activeCombatant,foe.id,()=>resolveCombatPerceptionCheck(activeCombatant,{action:'seek',againstActorId:foe.id,effectClock:encounterClock}).total).length>0);
      if(seekRolls.length)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:(studied?spendAcumen:(k:typeof c.conditions)=>k)(consumeGuidance(c.conditions))}:c));
      const stratagemTarget=hiddenFoes.find(foe=>activeSkillStratagem(activeCombatant,foe.id));
      if(stratagemTarget)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?consumeSkillStratagem(c,stratagemTarget.id):c));
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: inspection?'Expeditious Inspection · Seek (Secret)':'Seek (Secret)',
        detail: revealed > 0 ? `Pinpointed ${revealed} foe(s) for yourself; allies still need to find them.` : 'You scan the chamber carefully; nothing new reveals itself.',
        isSecret: true,
        gmDetail: seekRolls.length > 0 ? seekRolls.join(' · ') : 'No hidden foes on the map; nothing to find.',
      });
      });
    }
  };
  return { handleConfirmRecallKnowledge,finishStratagem, handleSecretCombatCheck };
}
