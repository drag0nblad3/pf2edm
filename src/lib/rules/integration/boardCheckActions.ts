import {planPreparedAid,settlePreparedAid,type AidTask} from './preparedAid';
export {AID_ASSURANCE_SKILLS,preparedAidAssurance} from './preparedAid';
import type { Combatant, CombatLogEntry, DegreeOfSuccess, PendingHeroReroll, SkillKey } from '../../../types/pf2e';
import {ancestryLuckOptions,selectAncestryLuckRoll,spendAncestryDailyUse,type LuckContext,type AncestryLuckName} from '../../ancestryReactions';
import { rollD20, degreeLabel } from '../../pf2eRules';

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
  const resolvePreparedAid = (helped: Combatant, skill?: SkillKey,task?:AidTask): { value: number; aiderName?: string } => {
    const plan=planPreparedAid(combatants,helped,rollD20,skill,aidSpent);
    if(!plan)return {value:0};
    const {aider,value,degree,detail,label,bravado}=plan;
    aidSpent.add(aider.id);
    setCombatants(prev=>settlePreparedAid(prev,helped.id,aider.id,skill,task?{task,degree}:undefined,bravado?degree:undefined)??prev);
    pushLog({actorName:aider.name,side:aider.side,action:label,detail,degree});
    return {value,aiderName:aider.name};
  };
  return { runChecksWithHeroPoints, resolvePreparedAid };
}
