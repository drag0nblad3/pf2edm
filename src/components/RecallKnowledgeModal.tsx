import {ownsKnowledgeIsPower} from '../lib/rules/integration/monsterHunter';
import {giftPaying} from '../lib/rules/integration/sustainedGifts';
import React, { useMemo, useState } from 'react';
import { BookOpen, Check, EyeOff, Lock, X } from 'lucide-react';
import { Combatant, RecallQuestionKey } from '../types/pf2e';
import {
  getEnemyKnowledge,
  getRecallEscalationInfo,
  getRecallSkillOptions,
  hasDubiousKnowledge,
  RECALL_QUESTIONS,
  RecallSkillOption,
} from '../lib/enemyIntel';
import { formatMod } from '../lib/pf2eRules';
import { DmOnly } from '../lib/dmMode';

interface RecallKnowledgeModalProps {
  tileMap?:Map<string,import('../types/pf2e').GridTile>;
  actor: Combatant;
  assessmentBonus?: number;grantedBy?: string;
  /** Known Weaknesses: the check is part of Devise a Stratagem. */
  stratagem?: boolean;
  target: Combatant;
  combatants?: readonly Combatant[];
  freeCheck?: boolean;
  allowTraining?:boolean;
  allowInspection?:boolean;
  automaticOptionIds?:readonly string[];
  ordinaryAvailable?:boolean;
  tellableAllies?: readonly Combatant[];
  etudeOptions?:readonly {id:string;name:string}[];
  clueOptions?:readonly {id:string;name:string;bonus:number}[];
  /** Know Your Enemy: allies who can Aid with this skill. */
  aidersFor?:(optionId:string)=>readonly {id:string;name:string}[];
  onCancel: () => void;
  onConfirm: (
    primaryQuestion: RecallQuestionKey,
    bonusQuestion: RecallQuestionKey | null,
    skillOption: RecallSkillOption,
    toldIds?: readonly string[],
    etudeCasterId?:string,
    automatic?:boolean,training?:boolean,inspection?:boolean,clueHelperId?:string,aiderId?:string
  ) => void;
}

export const RecallKnowledgeModal: React.FC<RecallKnowledgeModalProps> = ({
  actor,tileMap,
  assessmentBonus,grantedBy='Combat Assessment',
  stratagem,
  target,
  combatants,
  freeCheck=false,
  allowTraining=false,allowInspection=false,automaticOptionIds=[],ordinaryAvailable=true,
  tellableAllies=[],
  onCancel,
  onConfirm,
  etudeOptions=[],clueOptions=[],aidersFor,
}) => {
  const intel = getEnemyKnowledge(target);
  const esc = getRecallEscalationInfo(intel);
  const skillOptions = useMemo(() => getRecallSkillOptions(actor, target, assessmentBonus??0, combatants,tileMap).filter(o=>ordinaryAvailable||allowInspection||automaticOptionIds.includes(o.id)), [actor,tileMap, target, assessmentBonus, combatants,ordinaryAvailable,allowInspection,automaticOptionIds]);
  const pcFailedAlready = intel.rkFailedPcIds.includes(actor.id);
  const dubious = hasDubiousKnowledge(actor);
  // A spell that is running may pay for the action.
  const price = giftPaying(actor,'recall-knowledge') ? 'free' : '1◆';

  const defaultPrimary =
    RECALL_QUESTIONS.find((q) => !intel.rkAskedQuestions.includes(q.key))?.key ?? 'lowest_save';
  const defaultBonus =
    RECALL_QUESTIONS.find(
      (q) => q.key !== defaultPrimary && !intel.rkAskedQuestions.includes(q.key)
    )?.key ??
    RECALL_QUESTIONS.find((q) => q.key !== defaultPrimary)?.key ??
    null;

  const [requestedPrimary, setPrimaryQuestion] = useState<RecallQuestionKey>(defaultPrimary);
  const [requestedBonus, setBonusQuestion] = useState<RecallQuestionKey | null>(defaultBonus);
  const [etudeCasterId,setEtudeCasterId]=useState('');
  const [clueHelperId,setClueHelperId]=useState('');
  const [aiderChoice,setAiderChoice]=useState('');
  const [selectedSkillId, setSelectedSkillId] = useState<string>(skillOptions[0]?.id ?? '');

  const selectedSkill =
    skillOptions.find((s) => s.id === selectedSkillId) ?? skillOptions[0];

  const aiders=selectedSkill&&selectedSkill.fixedTotal===undefined?aidersFor?.(selectedSkill.id)??[]:[];
  const aiderId=aiders.some(c=>c.id===aiderChoice)?aiderChoice:undefined;

  const eligibleQuestions = RECALL_QUESTIONS.filter(q=>!selectedSkill?.allowedQuestions||selectedSkill.allowedQuestions.includes(q.key));
  const primaryQuestion = eligibleQuestions.some(q=>q.key===requestedPrimary)?requestedPrimary:(eligibleQuestions.find(q=>!intel.rkAskedQuestions.includes(q.key))??eligibleQuestions[0])?.key??'lowest_save';
  const bonusQuestion = eligibleQuestions.some(q=>q.key===requestedBonus&&q.key!==primaryQuestion)?requestedBonus:(eligibleQuestions.find(q=>q.key!==primaryQuestion&&!intel.rkAskedQuestions.includes(q.key))??eligibleQuestions.find(q=>q.key!==primaryQuestion))?.key??null;

  const handleSelectPrimary = (key: RecallQuestionKey) => {
    setPrimaryQuestion(key);
    if (bonusQuestion === key) {
      const nextBonus =
        eligibleQuestions.find((q) => q.key !== key && !intel.rkAskedQuestions.includes(q.key))?.key ??
        eligibleQuestions.find((q) => q.key !== key)?.key ??
        null;
      setBonusQuestion(nextBonus);
    }
  };

  const [toldIds,setToldIds]=useState<string[]>([]);
  const blocked = esc.exhausted || pcFailedAlready || !selectedSkill;

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[88dvh] flex flex-col rounded-xl bg-[#161B26] border border-[#D4A24C]/45 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-white/10 flex items-start justify-between gap-3 bg-[#11141B]">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-[#E5B85C] font-medium">
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
              <span>{stratagem?'Known Weaknesses · Part of Devise a Stratagem':assessmentBonus!==undefined?grantedBy+' · No extra action':freeCheck?'Secret Check (included in Hunt Prey)':'Secret Check ('+price+')'} · Organized Play Rules</span>
            </div>
            <h2 className="font-display text-base font-bold text-[#F3F4F6] truncate mt-0.5">
              Recall Knowledge: {target.name}
            </h2>
            <p className="text-[11px] text-[#9CA3AF] mt-0.5">
              {actor.name} · Check #{intel.rkStage + 1} · Difficulty: <span className="text-[#F3F4F6] font-medium">{esc.label}</span>
              {dubious ? ' · Dubious Knowledge active' : ''}
            </p>
            <DmOnly className="mt-1.5">
              Base DC {target.recallKnowledgeDC ?? 16}
              {esc.adjustment ? ` +${esc.adjustment} (repeat)` : ''} = DC{' '}
              {(target.recallKnowledgeDC ?? 16) + esc.adjustment}
              {selectedSkill && selectedSkill.dcAdjustment
                ? `, ${selectedSkill.dcAdjustment > 0 ? '+' : ''}${selectedSkill.dcAdjustment} for ${selectedSkill.label} = DC ${
                    (target.recallKnowledgeDC ?? 16) + esc.adjustment + selectedSkill.dcAdjustment
                  }`
                : ''}
              {target.recallKnowledgeSkills && target.recallKnowledgeSkills.length > 0
                ? ` · Skills: ${target.recallKnowledgeSkills.join(', ')}`
                : ''}
            </DmOnly>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close Recall Knowledge"
            className="w-8 h-8 rounded-md bg-white/5 hover:bg-white/10 text-[#9CA3AF] hover:text-[#F3F4F6] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {blocked ? (
            <div className="rounded-lg bg-[#11141B] border border-[#E26A66]/40 p-3.5 flex items-start gap-2.5 text-xs text-[#FCA5A5]">
              <Lock className="w-4 h-4 shrink-0 mt-0.5 text-[#E26A66]" />
              <div>
                <div className="font-semibold text-[#F3F4F6]">
                  {esc.exhausted
                    ? 'No Further Recall Knowledge Possible'
                    : `${actor.name} Cannot Retry on ${target.name}`}
                </div>
                <p className="text-[#B4BAC6] mt-1">
                  {esc.exhausted
                    ? 'The party has already exhausted all escalating Recall Knowledge tiers (Standard → Hard → Very Hard → Incredibly Hard) on this creature type.'
                    : 'Under PF2e Remastered rules, once a character fails to Recall Knowledge on a creature, they cannot attempt again on that creature. Another party member may still try.'}
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* 1. Skill / Lore Selection */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#D1D5DB]">
                  1. Knowledge Skill or Applicable Lore
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {skillOptions.map((opt) => {
                    const active = selectedSkill?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedSkillId(opt.id)}
                        className={`text-left px-3 py-2 min-h-[42px] rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#D4A24C]/18 border-[#D4A24C]/65 text-[#F3F4F6]'
                            : 'bg-[#11141B] border-white/10 hover:border-white/25 text-[#D1D5DB]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                          <span className="truncate">{opt.label}</span>
                          <span className="font-mono tabular-nums text-[#E5B85C] shrink-0">
                            {opt.fixedTotal===undefined?formatMod(opt.modifier):opt.fixedTotal}
                          </span>
                        </div>
                        {opt.notes && (
                          <div className="text-[10px] text-[#62C38E] mt-0.5 truncate">{opt.notes}</div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {etudeOptions.length>0&&<label className="block text-xs text-[#D1D5DB]">Loremaster’s Etude (free action + 1 Focus Point)
                <select className="block w-full bg-[#11141B] border border-white/15 rounded px-3 py-2 mt-1" value={etudeCasterId} onChange={e=>setEtudeCasterId(e.target.value)}>
                  <option value="">Do not use fortune</option>{etudeOptions.map(c=><option value={c.id} key={c.id}>{c.name} — roll twice, keep higher</option>)}
                </select>
              </label>}
              {/* 2. Primary Question Picker */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#D1D5DB]">
                    2. Choose Your Question
                  </span>
                  <span className="text-[11px] text-[#9CA3AF]">Success answers 1 · Crit answers 2</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {eligibleQuestions.map((q) => {
                    const selected = primaryQuestion === q.key;
                    const alreadyAsked = intel.rkAskedQuestions.includes(q.key);
                    return (
                      <button
                        key={q.key}
                        type="button"
                        onClick={() => handleSelectPrimary(q.key)}
                        className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#D4A24C]/18 border-[#D4A24C]/70 text-[#F3F4F6]'
                            : 'bg-[#11141B] border-white/10 hover:border-white/25 text-[#D1D5DB]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-semibold truncate">{q.label}</span>
                          {alreadyAsked && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-[#62C38E] shrink-0">
                              <Check className="w-3 h-3" /> Known
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#9CA3AF] mt-0.5 leading-snug">
                          {q.shortPrompt}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Bonus Question on Critical Success */}
              <div className="space-y-1.5">
                <label
                  htmlFor="rk-bonus-question"
                  className="block text-xs font-semibold text-[#D1D5DB]"
                >
                  3. Bonus Follow-Up Question (if Critical Success)
                </label>
                <select
                  id="rk-bonus-question"
                  value={bonusQuestion ?? ''}
                  onChange={(e) =>
                    setBonusQuestion((e.target.value as RecallQuestionKey) || null)
                  }
                  className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
                >
                  {eligibleQuestions.filter((q) => q.key !== primaryQuestion).map((q) => (
                    <option key={q.key} value={q.key}>
                      {q.label} — {q.shortPrompt}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {!blocked&&aiders.length>0&&<label className="block text-xs text-[#D1D5DB]">Know Your Enemy (ally’s reaction to Aid)
            <select className="block w-full bg-[#11141B] border border-white/15 rounded px-3 py-2 mt-1" value={aiderId??''} onChange={e=>{setAiderChoice(e.target.value);setClueHelperId('');}}>
              <option value="">No Aid</option>{aiders.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>}
          {!blocked&&!aiderId&&selectedSkill?.fixedTotal===undefined&&clueOptions.length>0&&<label className="block text-xs text-[#D1D5DB]">Clue In (ally reaction)
            <select className="block w-full bg-[#11141B] border border-white/15 rounded px-3 py-2 mt-1" value={clueHelperId} onChange={e=>setClueHelperId(e.target.value)}>
              <option value="">No assistance</option>{clueOptions.map(c=><option key={c.id} value={c.id}>{c.name} · +{c.bonus} circumstance</option>)}
            </select>
          </label>}
          {!blocked&&tellableAllies.length>0&&<div className="space-y-1 pt-2 border-t border-white/10">
            <div className="text-xs font-semibold">{stratagem?'Known Weaknesses':ownsKnowledgeIsPower(actor)?'Knowledge is Power':'Monster Hunter'} — tell allies if critically successful</div>
            {tellableAllies.map(ally=><label key={ally.id} className="flex items-center gap-2 text-xs min-h-[32px]"><input type="checkbox" checked={toldIds.includes(ally.id)} onChange={e=>setToldIds(prev=>e.target.checked?[...prev,ally.id]:prev.filter(id=>id!==ally.id))}/>{ally.name}</label>)}
          </div>}
          {/* Previous Recalled Facts */}
          {intel.recalledFacts.length > 0 && (
            <div className="pt-2 border-t border-white/10 space-y-1">
              <div className="text-[11px] font-semibold text-[#9CA3AF]">
                Previously Recalled on {target.name}
              </div>
              <div className="space-y-1 text-xs text-[#D1D5DB]">
                {intel.recalledFacts.map((f) => (
                  <div key={f.id} className="text-[11px] leading-snug text-[#B4BAC6]">
                    <span className="text-[#E5B85C] font-medium">{f.questionLabel}:</span> {f.text}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-white/10 bg-[#11141B] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 min-h-[40px] rounded-md bg-white/5 hover:bg-white/10 text-xs font-medium text-[#D1D5DB] whitespace-nowrap cursor-pointer"
          >
            Cancel
          </button>
          {!blocked&&allowTraining&&selectedSkill&&selectedSkill.fixedTotal===undefined&&
            <button type="button" className="px-3 py-2 rounded-md border text-xs" onClick={()=>onConfirm(primaryQuestion,bonusQuestion,selectedSkill,toldIds,etudeCasterId||undefined,false,true,false,clueHelperId||undefined)}>
              Remember Your Training (1◆ · daily)
            </button>}
          {!blocked&&selectedSkill&&automaticOptionIds.includes(selectedSkill.id)&&<button type="button" onClick={()=>onConfirm(primaryQuestion,bonusQuestion,selectedSkill,toldIds,undefined,true)} className="px-3 py-2 min-h-[40px] rounded-md border border-[#D4A24C] text-[#E5B85C] text-xs font-semibold">Automatic Knowledge (Free)</button>}
          {!blocked&&allowInspection&&selectedSkill&&<button type="button" onClick={()=>onConfirm(primaryQuestion,bonusQuestion,selectedSkill,toldIds,etudeCasterId||undefined,false,false,true,selectedSkill.fixedTotal===undefined?clueHelperId||undefined:undefined)} className="px-3 py-2 min-h-[40px] rounded-md border border-[#D4A24C] text-[#E5B85C] text-xs font-semibold">Expeditious Inspection (Free)</button>}
          {!blocked && selectedSkill && ordinaryAvailable && (
            <button
              type="button"
              onClick={() => onConfirm(primaryQuestion, bonusQuestion, selectedSkill,toldIds,etudeCasterId||undefined,false,false,false,selectedSkill.fixedTotal===undefined&&!aiderId?clueHelperId||undefined:undefined,aiderId)}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>{assessmentBonus!==undefined?'Ask & Roll (no extra action)':selectedSkill.fixedTotal!==undefined?(freeCheck?'Ask with Assurance (Secret · 0 additional actions)':'Ask with Assurance (Secret · '+price+')'):freeCheck?'Ask & Roll Secret Check (0 additional actions)':'Ask & Roll Secret Check ('+price+')'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
