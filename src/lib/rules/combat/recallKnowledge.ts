import {creatureDistanceFt} from './gridGeometry';
import { heldImplementBonus, lanternActive } from '../integration/thaumaturge';
import type { Combatant, DegreeOfSuccess, EnemyKnowledge, RecalledFactEntry, RecallQuestionKey, SkillKey } from '../../../types/pf2e';
import {assuranceResult} from '../exploration/medicineFeats';
import {loreAssuranceResult} from '../exploration/skillTrainingFeats';
import {untrainedCheckBonus} from '../exploration/untrainedImprovisation';
import {evaluateCheckDegree} from '../resolution/checks';
import { ALL_SKILLS, formatMod, formatSecretRollText, rollSecretCheck } from '../../pf2eRules';
import { getEnemyKnowledge } from './enemyDeduction';
import { buildTrueAnswer, buildFalseAnswer } from './recallAnswers';
import { outwitSkillBonus,activeSkillStratagem } from '../../playerRules';
import { resolveCombatSkillCheck } from './statistics';
import { bardicLoreModifier } from '../integration/bardFeatures';
import { stackModifiers } from '../resolution/modifiers';
import { combatConditionCandidates } from '../integration/combatConditionModifiers';

export interface RecallQuestionSpec {
  key: RecallQuestionKey;
  label: string;
  shortPrompt: string;
  description: string;
}

export const RECALL_QUESTIONS: RecallQuestionSpec[] = [
  {
    key: 'lowest_save',
    label: 'Lowest Save',
    shortPrompt: 'Which saving throw is its weakest?',
    description: 'Identifies the creature’s lowest save (Fortitude, Reflex, or Will).',
  },
  {
    key: 'weaknesses',
    label: 'Weaknesses',
    shortPrompt: 'What damage types exploit its weaknesses?',
    description: 'Reveals any damage weaknesses (or confirms it has none).',
  },
  {
    key: 'resistances_immunities',
    label: 'Resistances & Immunities',
    shortPrompt: 'What damage or effects does it resist or ignore?',
    description: 'Reveals damage resistances and immunities (or confirms none).',
  },
  {
    key: 'special_abilities',
    label: 'Special Abilities & Reactions',
    shortPrompt: 'What special attacks or reactions should we expect?',
    description: 'Uncovers Reactive Strike, AoE abilities, debuffs, or special actions.',
  },
  {
    key: 'highest_save',
    label: 'Highest Save',
    shortPrompt: 'Which saving throw is its strongest?',
    description: 'Identifies the save you should avoid targeting.',
  },
  {
    key: 'defenses_ac',
    label: 'Armor & AC',
    shortPrompt: 'How well-armored is it?',
    description: 'Narrows the creature’s Base AC range (or pinpoints it on a Crit).',
  },
  {
    key: 'attacks_tactics',
    label: 'Attacks & Tactics',
    shortPrompt: 'What weapons, range, and fighting style does it use?',
    description: 'Reveals primary weapons, reach/range, and tactical behavior.',
  },
  {
    key: 'speed_senses',
    label: 'Speed, Senses & Traits',
    shortPrompt: 'How fast is it, what are its senses, and what is it?',
    description: 'Reveals exact Speed, vision type, level tier, and creature traits.',
  },
];

export const PFS_RK_STAGE_ADJ = [0, 2, 5, 10] as const;

// ==================== PF2e Remastered / Organized Play Recall Knowledge ====================

export interface RecallSkillOption {
  id: string;
  label: string;
  modifier: number;
  fixedTotal?:number;
  dcAdjustment: 0 | -2 | -5;
  loreTier?: 'specific' | 'unspecific';
  notes?: string;
}

export function getRecallEscalationInfo(intel: EnemyKnowledge): {
  stage: number;
  adjustment: number;
  label: string;
  exhausted: boolean;
} {
  if (intel.rkStage >= PFS_RK_STAGE_ADJ.length) {
    return { stage: intel.rkStage, adjustment: 10, label: 'Exhausted', exhausted: true };
  }
  const adj = PFS_RK_STAGE_ADJ[intel.rkStage];
  const labels = ['Standard (+0)', 'Hard (+2)', 'Very Hard (+5)', 'Incredibly Hard (+10)'];
  return {
    stage: intel.rkStage,
    adjustment: adj,
    label: labels[intel.rkStage] ?? 'Incredibly Hard (+10)',
    exhausted: false,
  };
}

/**
 * Evaluates all legal Recall Knowledge skills & Lores for a PC against a specific enemy,
 * applying PF2e Remastered Lore DC reductions (Specific -5, Unspecific -2) and Outwit Ranger +2 circ!
 */
export function keenRecollectionBonus(actor:Combatant,skill:SkillKey):number{
  // Investigator progression edge lqbki, class-features:DZWQspPi4IkfXV2E.
  // An explicit untrained rank and a known unmodified ability base are needed.
  // Do not add the full level to an opaque or already-bonused imported total.
  if(actor.side!=='pc'||actor.className?.trim().toLowerCase()!=='investigator'||
     !Number.isSafeInteger(actor.level)||actor.level<3||actor.skillRanks?.[skill]!==0)return 0;
  const ability=ALL_SKILLS.find(s=>s.key===skill)?.ability;
  const base=actor.skills[skill];
  if(!ability||!Number.isSafeInteger(base)||base!==actor.playerAttributes?.[ability])return 0;
  return actor.level;
}

export function getRecallSkillOptions(actor: Combatant, target: Combatant, assessmentBonusOrState:number|readonly Combatant[]=0, state:readonly Combatant[]=[actor]): RecallSkillOption[] {
  const assessmentBonus=typeof assessmentBonusOrState==='number'?assessmentBonusOrState:0;
  if(typeof assessmentBonusOrState!=='number')state=assessmentBonusOrState;
  const options: RecallSkillOption[] = [];
  const outwitBonus =
    outwitSkillBonus(actor,target.id,'recall-knowledge',true);

  const stratagemBonus=activeSkillStratagem(actor,target.id)?1:0;
  const coreSkills: SkillKey[] =
    target.recallKnowledgeSkills && target.recallKnowledgeSkills.length > 0
      ? target.recallKnowledgeSkills
      : ['arcana', 'society'];

  const tomeBonus=heldImplementBonus(actor,'tome');
  const lanternBonus=state.some(c=>c.side===actor.side&&lanternActive(c)&&creatureDistanceFt(c,actor)<=20&&creatureDistanceFt(c,target)<=20)?1:0;
  for (const sk of coreSkills) {
    const keen = keenRecollectionBonus(actor,sk);
    const improvised=actor.side==='pc'&&actor.skills[sk]!==undefined?untrainedCheckBonus(actor,sk,actor.skillRanks?.[sk],actor.skills[sk],actor.playerAttributes):0;
    const mod = resolveCombatSkillCheck(actor,sk,[{source:'Outwit',type:'circumstance',value:outwitBonus},{source:keen>=improvised?'Keen Recollection':'Untrained Improvisation',type:'proficiency',value:Math.max(keen,improvised)},{source:'Skill Stratagem',type:'circumstance',value:stratagemBonus},{source:'Combat Assessment',type:'circumstance',value:assessmentBonus},{source:'Tome implement',type:'circumstance',value:tomeBonus},{source:'Lantern implement',type:'status',value:lanternBonus}]).total;
    options.push({
      id: `skill:${sk}`,
      label: sk.charAt(0).toUpperCase() + sk.slice(1),
      modifier: mod,
      dcAdjustment: 0,
      notes: [outwitBonus>0?'+2 Outwit Prey':'',keen>0?'+'+keen+' Keen Recollection':'',stratagemBonus?'+1 Skill Stratagem':'',assessmentBonus>0?'+'+assessmentBonus+' Combat Assessment (circumstance)':'',tomeBonus>0?'+1 Tome implement':'',lanternBonus>0?'+1 Lantern implement':''].filter(Boolean).join(' · ')||undefined,
    });
  }

  const bardic=bardicLoreModifier(actor);
  if(bardic!==undefined){
    const mods=stackModifiers([...combatConditionCandidates(actor,'skill-mental','int'),{source:'Outwit',type:'circumstance',value:outwitBonus}]);
    options.push({id:'lore:Bardic Lore',label:'Bardic Lore',modifier:bardic+mods.total,dcAdjustment:0,notes:'Any topic; standard DC'});
  }

  // Check PC Lore skills for Specific (-5) or Unspecific (-2) matches against creature name/traits
  const nameLower = target.name.toLowerCase();
  const traitsLower = (target.traits ?? []).map((t) => t.toLowerCase());
  const haystack = `${nameLower} ${traitsLower.join(' ')} ${target.subtitle.toLowerCase()}`;

  const unspecificCategories: Record<string, string[]> = {
    humanoid: ['mercantile', 'underworld', 'warfare', 'absalom', 'pathfinder', 'guild', 'legal', 'city', 'gladiatorial', 'scouting', 'sailing', 'labor'],
    construct: ['engineering', 'architecture', 'crafting', 'alchemy', 'golem', 'clockwork', 'academia'],
    animal: ['hunting', 'forest', 'farming', 'herbalism', 'stabling', 'nature'],
    beast: ['hunting', 'wilderness', 'scouting', 'monster'],
    undead: ['undead', 'vampire', 'necromancy', 'graveyard', 'esoteric'],
    fiend: ['hell', 'abyss', 'planar', 'esoteric'],
  };

  for (const lore of actor.lores ?? []) {
    const cleanLore = lore.name.toLowerCase().replace(/\blore\b/g, '').trim();
    if (!cleanLore||cleanLore==='bardic') continue;

    // Specific Lore (-5 DC): directly names the creature, faction (e.g. Aspis), or exact creature trait
    const tokens = cleanLore.split(/\s+/).filter((t) => t.length >= 4);
    const isSpecific =
      haystack.includes(cleanLore) ||
      tokens.some((tok) => nameLower.includes(tok) || traitsLower.includes(tok));

    let isUnspecific = false;
    if (!isSpecific) {
      for (const [trait, keywords] of Object.entries(unspecificCategories)) {
        if (haystack.includes(trait) && keywords.some((kw) => cleanLore.includes(kw))) {
          isUnspecific = true;
          break;
        }
      }
      // Pathfinder Society Lore / Warfare Lore / Esoteric Lore are broadly applicable as Unspecific Lore in PFS
      if (
        cleanLore.includes('pathfinder society') ||
        cleanLore.includes('esoteric') ||
        cleanLore.includes('warfare')
      ) {
        isUnspecific = true;
      }
    }

    if (isSpecific || isUnspecific) {
      const dcAdj: -5 | -2 = isSpecific ? -5 : -2;
      options.push({
        id: `lore:${lore.name}`,
        label: lore.name,
        modifier: lore.modifier + Math.max(outwitBonus,stratagemBonus,assessmentBonus,tomeBonus)+lanternBonus,
        dcAdjustment: dcAdj,
        loreTier: isSpecific ? 'specific' : 'unspecific',
        notes: `${isSpecific ? 'Specific Lore (-5 DC)' : 'Unspecific Lore (-2 DC)'}${outwitBonus > 0 ? ' · +2 Outwit' : stratagemBonus ? ' · +1 Skill Stratagem' : ''}${assessmentBonus>0?' · +2 Combat Assessment (circumstance)':''}${tomeBonus>0?' · +1 Tome implement':''}${lanternBonus>0?' · +1 Lantern implement':''}`,
      });
    }
  }

  // Fixed choices use the same applicable skill/Lore and DC adjustment, never
  // the rolled modifier. Keep normal choices first (no hidden DC-based default).
  const fixedOptions=options.flatMap(opt=>{
    const fixedTotal=opt.id.startsWith('skill:')?assuranceResult(actor,opt.id.slice(6) as SkillKey,actor.level,actor.skillRanks?.[opt.id.slice(6) as SkillKey]??0):
      loreAssuranceResult(actor,opt.label);
    return fixedTotal===undefined?[]:[{...opt,id:'assurance:'+opt.id,label:opt.label+' · Assurance',modifier:0,fixedTotal,notes:undefined}];
  });
  // Sort by effective advantage: modifier - dcAdjustment (higher is better!)
  options.sort((a, b) => b.modifier - b.dcAdjustment - (a.modifier - a.dcAdjustment));
  return [...options,...fixedOptions];
}

export function hasDubiousKnowledge(actor: Combatant): boolean {
  return Boolean(
    actor.feats?.some((f) => f.name.toLowerCase().includes('dubious knowledge'))
  );
}

export interface RecallResolutionResult {
  logText: string;
  entriesAdded: RecalledFactEntry[];
  applyToIntel: (intel: EnemyKnowledge) => EnemyKnowledge;
  /** True only when a visible Failure occurred (or retry after secret crit-fail) */
  visiblyFailed: boolean;
  /** Raw secret roll + DC + true outcome, for DM Mode only */
  gmDetail?: string;
  /** Internal settled degree; undefined when no check was made. Never display in player logs. */
  settledDegree?: DegreeOfSuccess;
}

export function resolveOrganizedPlayRecallKnowledge(
  actor: Combatant,
  target: Combatant,
  primaryQuestion: RecallQuestionKey,
  bonusQuestion: RecallQuestionKey | null,
  skillOption: RecallSkillOption,
  fortune=false
): RecallResolutionResult {
  const gm: { detail?: string; degree?: DegreeOfSuccess } = {};
  const res = resolveRecallKnowledgeInner(actor, target, primaryQuestion, bonusQuestion, skillOption, gm,fortune);
  return { ...res, gmDetail: gm.detail, settledDegree: gm.degree };
}

function resolveRecallKnowledgeInner(
  actor: Combatant,
  target: Combatant,
  primaryQuestion: RecallQuestionKey,
  bonusQuestion: RecallQuestionKey | null,
  skillOption: RecallSkillOption,
  gm: { detail?: string; degree?: DegreeOfSuccess },
  fortune:boolean
): RecallResolutionResult {
  const currentIntel = getEnemyKnowledge(target);
  const esc = getRecallEscalationInfo(currentIntel);
  const qSpec = RECALL_QUESTIONS.find((q) => q.key === primaryQuestion) ?? RECALL_QUESTIONS[0];
  const bonusSpec =
    bonusQuestion && bonusQuestion !== primaryQuestion
      ? RECALL_QUESTIONS.find((q) => q.key === bonusQuestion) ?? null
      : null;

  // If this PC previously crit-failed secretly, a follow-up attempt yields nothing and visibly locks them out (PF2e RAW!)
  if (currentIntel.rkSecretFailedPcIds.includes(actor.id) || esc.exhausted) {
    gm.detail = esc.exhausted
      ? 'No roll: Recall Knowledge on this foe is exhausted.'
      : `No roll: ${actor.name} critically failed earlier and is locked out.`;
    return {
      logText: `${target.name} (${qSpec.label}): Nothing further springs to mind about this foe.`,
      entriesAdded: [],
      visiblyFailed: true,
      applyToIntel: (intel) => ({
        ...intel,
        rkFailedPcIds: Array.from(new Set([...intel.rkFailedPcIds, actor.id])),
      }),
    };
  }

  const baseDC = target.recallKnowledgeDC ?? 16;
  // Re-derive the choice from the current actor and target to validate any
  // fixed (Assurance) total; the caller's situational modifier is kept.
  const current=getRecallSkillOptions(actor,target).find(o=>o.id===skillOption.id);
  if(!current){gm.detail='No roll: invalid or stale Recall Knowledge selection.';return {logText:'No eligible Recall Knowledge skill selected.',entriesAdded:[],visiblyFailed:true,applyToIntel:intel=>intel};}
  const effectiveDC = baseDC + esc.adjustment + current.dcAdjustment;
  const fixed=current.fixedTotal;
  const secretRoll=fixed===undefined?rollSecretCheck(skillOption.modifier,effectiveDC,fortune):undefined;
  const degree=fixed===undefined?secretRoll!.degree:evaluateCheckDegree(10,fixed,effectiveDC);
  gm.degree=degree;
  gm.detail = `${skillOption.label}${fortune&&fixed===undefined?' (fortune: higher of two dice)':''}: ${fixed===undefined?formatSecretRollText(secretRoll!):'fixed '+fixed+' vs DC '+effectiveDC+' → '+degree}${
    degree === 'criticalFailure' ? ' (the recalled fact is FALSE)' : ''
  }`;

  const nowId = () => `rk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (degree === 'criticalSuccess') {
    const primaryRes = buildTrueAnswer(target, primaryQuestion, true);
    const entries: RecalledFactEntry[] = [
      {
        id: nowId(),
        question: primaryQuestion,
        questionLabel: qSpec.label,
        askedByName: actor.name,
        skillUsed: skillOption.label,
        text: primaryRes.text,
      },
    ];

    // PF2e Remastered / Organized Play Crit Success: answer TWO questions!
    const fallbackBonusKey =
      bonusSpec?.key ??
      RECALL_QUESTIONS.find(
        (q) => q.key !== primaryQuestion && !currentIntel.rkAskedQuestions.includes(q.key)
      )?.key ??
      null;
    const resolvedBonusSpec = fallbackBonusKey
      ? RECALL_QUESTIONS.find((q) => q.key === fallbackBonusKey) ?? null
      : null;
    const bonusRes =
      fallbackBonusKey && resolvedBonusSpec
        ? buildTrueAnswer(target, fallbackBonusKey, false)
        : null;

    if (bonusRes && resolvedBonusSpec) {
      entries.push({
        id: nowId(),
        question: resolvedBonusSpec.key,
        questionLabel: resolvedBonusSpec.label,
        askedByName: actor.name,
        skillUsed: skillOption.label,
        text: bonusRes.text,
      });
    }

    const logDetail = bonusRes && resolvedBonusSpec
      ? `${target.name} — ${qSpec.label}: ${primaryRes.text} Also recalled (${resolvedBonusSpec.label}): ${bonusRes.text}`
      : `${target.name} — ${qSpec.label}: ${primaryRes.text}`;

    return {
      logText: logDetail,
      entriesAdded: entries,
      visiblyFailed: false,
      applyToIntel: (intel) => {
        let next = primaryRes.applyIntel(intel);
        if (bonusRes) next = bonusRes.applyIntel(next);
        const asked = Array.from(
          new Set([
            ...next.rkAskedQuestions,
            primaryQuestion,
            ...(resolvedBonusSpec ? [resolvedBonusSpec.key] : []),
          ])
        );
        return {
          ...next,
          rkStage: next.rkStage + 1,
          rkAskedQuestions: asked,
          recalledFacts: [...next.recalledFacts, ...entries],
        };
      },
    };
  }

  if (degree === 'success') {
    const primaryRes = buildTrueAnswer(target, primaryQuestion, false);
    const entry: RecalledFactEntry = {
      id: nowId(),
      question: primaryQuestion,
      questionLabel: qSpec.label,
      askedByName: actor.name,
      skillUsed: skillOption.label,
      text: primaryRes.text,
    };
    return {
      logText: `${target.name} — ${qSpec.label}: ${primaryRes.text}`,
      entriesAdded: [entry],
      visiblyFailed: false,
      applyToIntel: (intel) => {
        const next = primaryRes.applyIntel(intel);
        return {
          ...next,
          rkStage: next.rkStage + 1,
          rkAskedQuestions: Array.from(new Set([...next.rkAskedQuestions, primaryQuestion])),
          recalledFacts: [...next.recalledFacts, entry],
        };
      },
    };
  }

  if (degree === 'failure') {
    // Dubious Knowledge feat (PF2e RAW): on a failure, get 1 true and 1 false fact!
    if (hasDubiousKnowledge(actor)) {
      const trueRes = buildTrueAnswer(target, primaryQuestion, false);
      const falseText = buildFalseAnswer(target, primaryQuestion);
      const pair =
        Math.random() < 0.5
          ? `${trueRes.text} Alternatively, you half-remember: ${falseText}`
          : `${falseText} Alternatively, you half-remember: ${trueRes.text}`;
      const entry: RecalledFactEntry = {
        id: nowId(),
        question: primaryQuestion,
        questionLabel: `${qSpec.label} (Dubious)`,
        askedByName: actor.name,
        skillUsed: skillOption.label,
        text: pair,
      };
      return {
        logText: `${target.name} — ${qSpec.label} (Dubious Knowledge): ${pair}`,
        entriesAdded: [entry],
        visiblyFailed: true,
        applyToIntel: (intel) => ({
          ...intel,
          rkFailedPcIds: Array.from(new Set([...intel.rkFailedPcIds, actor.id])),
          recalledFacts: [...intel.recalledFacts, entry],
        }),
      };
    }

    return {
      logText: `${target.name} (${qSpec.label}): Nothing further springs to mind about this foe.`,
      entriesAdded: [],
      visiblyFailed: true,
      applyToIntel: (intel) => ({
        ...intel,
        rkFailedPcIds: Array.from(new Set([...intel.rkFailedPcIds, actor.id])),
      }),
    };
  }

  // Critical Failure: believable false fact, secretly locks out this PC (does NOT reveal they failed!)
  const falseText = buildFalseAnswer(target, primaryQuestion);
  const falseEntry: RecalledFactEntry = {
    id: nowId(),
    question: primaryQuestion,
    questionLabel: qSpec.label,
    askedByName: actor.name,
    skillUsed: skillOption.label,
    text: falseText,
    isFalse: true,
  };
  return {
    logText: `${target.name} — ${qSpec.label}: ${falseText}`,
    entriesAdded: [falseEntry],
    visiblyFailed: false,
    applyToIntel: (intel) => ({
      ...intel,
      rkSecretFailedPcIds: Array.from(new Set([...intel.rkSecretFailedPcIds, actor.id])),
      recalledFacts: [...intel.recalledFacts, falseEntry],
    }),
  };
}

