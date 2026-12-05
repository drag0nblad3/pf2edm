import {recallsTeachings} from './psychicActions';
import type { Combatant, CombatLogEntry, DegreeOfSuccess, PendingHeroReroll, SkillKey } from '../../../types/pf2e';
import {ancestryLuckOptions,selectAncestryLuckRoll,spendAncestryDailyUse,type LuckContext,type AncestryLuckName} from '../../ancestryReactions';
import { cannotAct, hasCondition, resolveCombatSkillCheck, statusPenalty } from '../../combatEngine';
import { rollD20, degreeLabel, evaluateDegreeOfSuccess } from '../../pf2eRules';
import { resolveContextualFeatCheck } from '../imports/runtimeModifiers';
import { overtureForSkill, overtureAidDegree } from './bardComposition';
import { receivedAidBonus, inheritedActionCheckDegree, waivesAidFailurePenalty } from '../imports/inheritedCheckEffects';
import {resolveSkillAssurance} from '../exploration/medicineFeats';

/** Only skill checks already routed through the board's prepared Aid resolver. */
export const AID_ASSURANCE_SKILLS=['athletics','deception','intimidation'] as const;
export function preparedAidAssurance(actor:Combatant,skill?:SkillKey){
 const chosen=actor.preparedAidAssuranceSkill;
 if(!chosen||chosen!==skill||!AID_ASSURANCE_SKILLS.some(s=>s===chosen))return undefined;
 return resolveSkillAssurance(actor,chosen,15);
}


type CombatantUpdater = (update: (prev: Combatant[]) => Combatant[]) => void;
type PushLog = (entry: Omit<CombatLogEntry, 'id' | 'round'>) => void;

export type HeroCheckTask = {
    pc: Combatant;
    luckContext?: LuckContext;
    fortune?: boolean;
    label: string;
    dc: number;
    nat: number;
    totalOf: (nat: number) => number;
    degreeOf: (nat: number) => DegreeOfSuccess;
    apply: (nat: number) => void;
    fortuneApplied?:()=>boolean;
  };

interface BoardCheckContext {
  combatants: Combatant[];
  setCombatants: CombatantUpdater;
  setPendingHeroReroll: (prompt: PendingHeroReroll | null) => void;
  pushLog: PushLog;
}

/** Sequential hero-point decisions and the legacy prepared Aid reaction. */
export function createBoardCheckActions({ combatants, setCombatants, setPendingHeroReroll, pushLog }: BoardCheckContext) {
  const runChecksWithHeroPoints = (tasks: HeroCheckTask[], done?: () => void) => {
    const heroLeft = new Map(tasks.map((t) => [t.pc.id, combatants.find((c) => c.id === t.pc.id)?.heroPoints ?? 0]));
    const usedLuck=new Map<string,Set<AncestryLuckName>>();
    const step = (from: number) => {
      for (let i = from; i < tasks.length; i++) {
        const t = tasks[i];
        const deg = t.degreeOf(t.nat);
        const left = heroLeft.get(t.pc.id) ?? 0;
        const actor=combatants.find(c=>c.id===t.pc.id)??t.pc;
        const luck=ancestryLuckOptions(actor,t.luckContext,deg,t.fortune).filter(n=>!usedLuck.get(actor.id)?.has(n));
        const heroAvailable=t.pc.side==='pc'&&left>0&&!t.fortune&&!t.fortuneApplied?.()&&(deg==='failure'||deg==='criticalFailure');
        if (heroAvailable||luck.length) {
          let decided=false;
          setPendingHeroReroll({
            pcId: t.pc.id,
            pcName: t.pc.name,
            label: t.label,
            previousTotal: t.totalOf(t.nat),
            previousNat: t.nat,
            dc: t.dc,
            heroAvailable,
            luckOptions:luck.map(name=>({name,onUse:()=>{
              if(decided)return;
              decided=true;
              const seen=usedLuck.get(actor.id)??new Set<AncestryLuckName>();seen.add(name);usedLuck.set(actor.id,seen);
              setCombatants(prev=>prev.map(c=>c.id===actor.id?{...c,daily:spendAncestryDailyUse(c.daily,name)}:c));
              const second=rollD20(),chosen=selectAncestryLuckRoll(name,t.nat,second,t.degreeOf);
              pushLog({actorName:actor.name,side:'pc',action:name,detail:t.label+': '+t.nat+' → '+second+' (used '+chosen+') vs DC '+t.dc,degree:t.degreeOf(chosen)});
              t.apply(chosen);step(i+1);
            }})),
            onReroll: () => {
              if(decided||!heroAvailable)return;
              decided=true;
              heroLeft.set(t.pc.id, left - 1);
              setCombatants((prev) => prev.map((c) => (c.id === t.pc.id ? { ...c, heroPoints: Math.max(0, c.heroPoints - 1) } : c)));
              const second = rollD20();
              pushLog({
                actorName: t.pc.name,
                side: 'pc',
                action: 'Hero Point Reroll',
                detail: `${t.label}: ${t.totalOf(t.nat)} rerolled to ${t.totalOf(second)} (d20=${second}) vs DC ${t.dc} → ${degreeLabel(t.degreeOf(second))}.`,
                degree: t.degreeOf(second),
              });
              t.apply(second);
              step(i + 1);
            },
            onKeep: () => {
              if(decided)return;
              decided=true;
              t.apply(t.nat);
              step(i + 1);
            },
          });
          return;
        }
        t.apply(t.nat);
      }
      done?.();
    };
    step(0);
  };

  // React state setters are asynchronous; one resolver snapshot must not spend the same reaction twice.
  const aidSpent=new Set<string>();
  const resolvePreparedAid = (helped: Combatant, skill?: SkillKey): { value: number; aiderName?: string } => {
    const aider = combatants.find(
      (c) => (c.preparedAidForId === helped.id||overtureForSkill(c,helped.id,skill)||recallsTeachings(c,helped)) && c.id !== helped.id && c.side===helped.side && !c.defeated && c.reactionAvailable && !cannotAct(c)&&!hasCondition(c,'Confused')&&!aidSpent.has(c.id)&&!(c.side==='pc'&&c.reserveAid)&&(!c.preparedAidAssuranceSkill||!!preparedAidAssurance(c,skill))
    );
    if (!aider) return { value: 0 };
    const overture=overtureForSkill(aider,helped.id,skill);
    const aidSkill=overture?'performance':recallsTeachings(aider,helped)?'occultism':skill;
    const cooperation = [{source:'recipient:cooperation',type:'circumstance' as const,value:receivedAidBonus(helped)}];
    // Assurance applies only to the prepared skill itself, not to Overture or Recall the Teachings substitutions.
    const fixed=aidSkill===skill?preparedAidAssurance(aider,skill):undefined;
    const mod = fixed?0:aidSkill
      ? resolveCombatSkillCheck(aider,aidSkill,cooperation,'aid').total
      : resolveContextualFeatCheck(aider,'aid','attack',Math.max(0, ...aider.weapons.map((w) => w.attackBonus)) - statusPenalty(aider, 'attack-melee'),cooperation).total;
    const rank = aidSkill ? aider.skillRanks?.[aidSkill] ?? 2 : aider.attackProfRank ?? 2;
    const aidNat = fixed||overture&&rank>=8?null:rollD20();
    const rawDegree=fixed?inheritedActionCheckDegree(aider,'aid',aidSkill??'attack',fixed.degree).degree
      :aidNat===null?'criticalSuccess':inheritedActionCheckDegree(aider,'aid',aidSkill??'attack',evaluateDegreeOfSuccess(aidNat, aidNat + mod, 15)).degree;
    const aidDeg=overture?overtureAidDegree(rawDegree,rank):rawDegree;
    const value =
      aidDeg === 'criticalSuccess' ? (rank >= 8 ? 4 : rank >= 6 ? 3 : 2) : aidDeg === 'success' ? 1 : aidDeg === 'criticalFailure' && !waivesAidFailurePenalty(aider) ? -1 : 0;
    aidSpent.add(aider.id);
    setCombatants((prev) => prev.map((c) => (c.id === aider.id ? { ...c, reactionAvailable: false, preparedAidForId:overture?c.preparedAidForId:undefined,preparedAidAssuranceSkill:overture?c.preparedAidAssuranceSkill:undefined,conditions:overture?c.conditions.filter(k=>k.name!=='Uplifting Overture'||k.sourceId!==c.id):c.conditions } : c)));
    pushLog({
      actorName: aider.name,
      side: aider.side,
      action: overture?'Uplifting Overture · Aid ↺':'Aid ↺',
      detail: `Aids ${helped.name}: ${fixed?'Assurance '+fixed.total+' vs DC 15':aidNat===null?'Legendary Performance':(aidNat+mod)+' vs DC 15'} → ${degreeLabel(aidDeg)} (${value >= 0 ? '+' : ''}${value} circumstance).`,
      degree: aidDeg,
    });
    return { value, aiderName: aider.name };
  };
  return { runChecksWithHeroPoints, resolvePreparedAid };
}
