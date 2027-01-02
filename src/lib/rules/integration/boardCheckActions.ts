import {skillFortune,spendCheckMisfortune} from '../combat/attackMisfortune';
import {ampedGuidanceBonus,ampedGuidanceCasters,failed,payAmpedGuidance} from './ampedGuidance';
import type {NumericModifier} from '../resolution/modifiers';
import {planPreparedAid,settlePreparedAid,type AidTask} from './preparedAid';
export {AID_ASSURANCE_SKILLS,preparedAidAssurance} from './preparedAid';
import type { Combatant, CombatLogEntry, DegreeOfSuccess, GridTile, PendingHeroReroll, SkillKey } from '../../../types/pf2e';
import {ancestryLuckOptions,persistentNatural,selectAncestryLuckRoll,payAncestryLuck,type LuckContext,type AncestryLuckName} from '../../ancestryReactions';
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
    /** Optional response to the final check, before applying its consequences. */
    beforeApply?: (nat:number,continueCheck:()=>void)=>void;
    fortuneApplied?:()=>boolean;
    /** What an ally's amped Guidance would add once bonuses stack, and how the check takes it. */
    guided?: { gain: (bonus: NumericModifier) => number; add: (gain: number) => void };
  };
/** Offers an ally's amped Guidance on a failed check it would turn, then settles the check. */
export type OfferGuidance = (ally: Combatant, shown: Pick<PendingHeroReroll, 'label' | 'previousTotal' | 'previousNat' | 'dc'> | { label: string; secret: true }, turns: (bonus: NumericModifier) => boolean, settle: (bonus?: NumericModifier) => void) => void;

interface BoardCheckContext {
  combatants: Combatant[];
  tileMap?: Map<string, GridTile>;
  setCombatants: CombatantUpdater;
  setPendingHeroReroll: (prompt: PendingHeroReroll | null) => void;
  pushLog: PushLog;
}

/** Sequential hero-point decisions and the legacy prepared Aid reaction. */
export function createBoardCheckActions({ combatants, tileMap = new Map(), setCombatants, setPendingHeroReroll, pushLog }: BoardCheckContext) {
  // One resolver snapshot must not spend the same reaction twice.
  const guided = new Set<string>();
  const offerGuidance: OfferGuidance = (ally, shown, turns, settle) => {
    const casters = ally.side === 'pc' ? ampedGuidanceCasters(combatants, ally.id, tileMap).filter((c) => !guided.has(c.id) && turns(ampedGuidanceBonus(c))) : [];
    if (!casters.length) return settle();
    let decided = false;
    const once = (run: () => void) => () => {
      if (decided) return;
      decided = true;
      run();
    };
    setPendingHeroReroll({
      pcId: ally.id,
      pcName: ally.name,
      ...('secret' in shown ? { label: shown.label, previousTotal: 0, previousNat: 0, dc: 0, guidance: 'secret' as const } : { ...shown, guidance: 'open' as const }),
      heroAvailable: false,
      luckOptions: casters.map((c) => ({
        name: `Guidance (Amp): ${c.name}, reaction and 1 Focus Point`,
        onUse: once(() => {
          guided.add(c.id);
          setCombatants((prev) => payAmpedGuidance(prev, c.id, ally.id));
          pushLog({ actorName: c.name, side: 'pc', action: 'Guidance (Amp)', detail: `Reaction and 1 Focus Point: +${ampedGuidanceBonus(c).value} status bonus to ${ally.name}'s ${shown.label}.` });
          settle(ampedGuidanceBonus(c));
        }),
      })),
      onReroll: () => {},
      onKeep: once(() => settle()),
    });
  };
  /** The result that stands may still be lifted before it takes effect. */
  const settleCheck = (t: HeroCheckTask, nat: number, next: () => void) => {
    const lift = t.guided, before = t.degreeOf(nat);
    const turns = (bonus: NumericModifier) => {
      if (!lift || !failed(before)) return false;
      const gain = lift.gain(bonus);
      lift.add(gain);
      const after = t.degreeOf(nat);
      lift.add(-gain);
      return after !== before;
    };
    offerGuidance(t.pc, { label: t.label, previousTotal: t.totalOf(nat), previousNat: nat, dc: t.dc }, turns, (bonus) => {
      if (bonus) lift?.add(lift.gain(bonus));
      let applied=false;
      const apply=()=>{if(applied)return;applied=true;if(t.luckContext?.kind==='skill')setCombatants(prev=>prev.map(c=>c.id===t.pc.id?spendCheckMisfortune(c):c));t.apply(nat);next();};
      if(t.beforeApply)t.beforeApply(nat,apply);else apply();
    });
  };
  const runChecksWithHeroPoints = (tasks: HeroCheckTask[], done?: () => void) => {
    const heroLeft = new Map(tasks.map((t) => [t.pc.id, combatants.find((c) => c.id === t.pc.id)?.heroPoints ?? 0]));
    const usedLuck=new Map<string,Set<AncestryLuckName>>();
    const step = (from: number) => {
      for (let i = from; i < tasks.length; i++) {
        const t = tasks[i];
        const deg = t.degreeOf(t.nat);
        const left = heroLeft.get(t.pc.id) ?? 0;
        const actor=combatants.find(c=>c.id===t.pc.id)??t.pc;
        const luck=ancestryLuckOptions(actor,t.luckContext,deg,t.fortune,{natural:t.nat,modifier:t.totalOf(t.nat)-t.nat}).filter(n=>!usedLuck.get(actor.id)?.has(n));
        const heroAvailable=t.pc.side==='pc'&&left>0&&!t.fortune&&!t.fortuneApplied?.()&&!(t.luckContext?.kind==='skill'&&skillFortune(actor))&&(deg==='failure'||deg==='criticalFailure');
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
              setCombatants(prev=>prev.map(c=>c.id===actor.id?payAncestryLuck(c,name):c));
              const steady=name==='Elven Persistence'&&t.luckContext?.kind==='skill'?persistentNatural(actor,t.luckContext.skill,deg,{natural:t.nat,modifier:t.totalOf(t.nat)-t.nat}):undefined;
              if(steady!==undefined){
                pushLog({actorName:actor.name,side:'pc',action:name,detail:t.label+': '+t.totalOf(t.nat)+' → '+t.totalOf(steady)+' vs DC '+t.dc,degree:t.degreeOf(steady)});
                settleCheck(t,steady,()=>step(i+1));
                return;
              }
              const second=rollD20(),chosen=selectAncestryLuckRoll(name,t.nat,second,t.degreeOf);
              pushLog({actorName:actor.name,side:'pc',action:name,detail:t.label+': '+t.nat+' → '+second+' (used '+chosen+') vs DC '+t.dc,degree:t.degreeOf(chosen)});
              settleCheck(t,chosen,()=>step(i+1));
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
              settleCheck(t, second, () => step(i + 1));
            },
            onKeep: () => {
              if(decided)return;
              decided=true;
              settleCheck(t, t.nat, () => step(i + 1));
            },
          });
          return;
        }
        return settleCheck(t, t.nat, () => step(i + 1));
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
  return { runChecksWithHeroPoints, offerGuidance, resolvePreparedAid };
}
