import {MAGUS_FEAT_IDS,settleBurningCascade,CAPTURE_MAGIC} from './magusFollowups';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';
import {extendBreathCapacity} from '../effects/breath';
import {RELOADING_CASCADE,reloadingCascadeSource,ownsVolatileSpark} from './magusVolatileSpark';
import {TENACIOUS,tenaciousSource,tenaciousRequirements,exitTenacious} from './fighterStances';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {clearAgileShieldMode} from './equipmentModeState';
/**
 * Class stances (monk stances, magus Arcane Cascade) as rules-engine actions.
 * Each stance is a registered 1-action stance-trait action; entry goes through
 * the shared stance slot (../effects/stances.ts), so it is mutually exclusive
 * with every other stance (Point Blank, Everstand, ...) and honors the
 * one-round re-entry lockout. Stance benefits are read from stanceState by the
 * helpers in ../../earlyClassFeatures.ts.
 */
import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, ActionRequest, RuleIssue, RuleSource, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import { enterStance } from '../effects/stances';
import {EVERSTAND_STANCE,everstandSource,everstandPlan,POINT_BLANK_STANCE,pointBlankSource,pointBlankPlan} from './fighterStances';
import { combatActionRestrictions } from './combatConditionProjection';
import {
  CLASS_STANCES, MONK_STANCES, classStanceActionId, isMonkStance, stanceEntryProblem, inexorableIronTempHp, floodStanceRemaining,
  type ClassStanceName,
} from '../../earlyClassFeatures';

export const STANCE_ENTER_EFFECT = 'stance.enter';
const sourceFor = (stance: ClassStanceName) => ({
  id: isMonkStance(stance) ? MONK_STANCES[stance].sourceId : 'feats:arcane-cascade',
  kind: 'feat' as const,
  name: stance,
});

const stanceSources=[{id:TENACIOUS,source:tenaciousSource},...CLASS_STANCES.map(stance=>({id:classStanceActionId(stance),source:sourceFor(stance)}))];
export const classStanceActionIds: readonly string[] = stanceSources.map(s=>s.id);

export const classStanceDefinitions: readonly ActionDefinition[] = stanceSources.map(({id,source}) => {
  return {
    id, source, automation: 'automated', traits: { action: [{ id: 'stance' }] },
    costs: [{ id: id + ':action', resource: 'actions', amount: 1 }],
    target: { min: 0, max: 0, kind: 'self' },
    effects: [{ id: id + ':enter', type: STANCE_ENTER_EFFECT, data: { stanceId: id } }],
  } as ActionDefinition;
});

export function classStanceRequest(id: string, actorId: string, stance: ClassStanceName): ActionRequest {
  return { id, actorId, actionId: classStanceActionId(stance), targetIds: [] };
}

/** Shared-stance plan plus class requirements (acquired, unarmored monk, on the ground). */
export function classStancePlan(actor: Combatant, stance: ClassStanceName, inEncounter: boolean) {
  const problem = stanceEntryProblem({ ...actor, armored: actor.wearingArmor }, stance)
    ?? (combatActionRestrictions(actor, { id: classStanceActionId(stance), traits: ['stance'] }).length ? `You can't enter ${stance} now.` : undefined);
  const id = classStanceActionId(stance);
  const plan = enterStance(actor.stanceState ?? {}, id, [id], actor.stanceTurnSequence ?? 0, inEncounter, !problem);
  return !plan.ok && problem ? { ok: false as const, reason: problem } : plan;
}

type StanceBinding={
 source:RuleSource;
 plan:(actor:Combatant,inEncounter:boolean)=>ReturnType<typeof enterStance>;
 entry?:{grip:'two-handed-shield'}|{temporaryHp:'inexorable-iron'|'tenacious'};
};
/** Existing reviewed entry requirements are boundary adapters; one primitive
 * owns stance entry, exclusion, lockout and the replayable state change.
 * Entry benefits are trusted binding data, never request choices. */
const stanceBindings=new Map<string,StanceBinding>([
 [RELOADING_CASCADE,{source:reloadingCascadeSource,plan:(actor,inEncounter)=>ownsVolatileSpark(actor)?classStancePlan(actor,'Arcane Cascade',inEncounter):{ok:false as const,reason:'Volatile Spark is not acquired'}}],
 [TENACIOUS,{source:tenaciousSource,entry:{temporaryHp:'tenacious'},plan:(a,encounter)=>
   enterStance(a.stanceState??{},TENACIOUS,[TENACIOUS],a.stanceTurnSequence??0,encounter,
     a.stanceState?.active?.id!==TENACIOUS&&tenaciousRequirements(a)&&
     !combatActionRestrictions(a,{id:TENACIOUS,traits:['stance']}).length)}],
 [EVERSTAND_STANCE,{source:everstandSource,plan:everstandPlan,entry:{grip:'two-handed-shield'}}],
 [POINT_BLANK_STANCE,{source:pointBlankSource,plan:pointBlankPlan}],
 ...CLASS_STANCES.map((stance):[string,StanceBinding]=>[
   classStanceActionId(stance),{source:sourceFor(stance),plan:(actor,inEncounter)=>classStancePlan(actor,stance,inEncounter),
     entry:{temporaryHp:'inexorable-iron'}}]),
]);
export const combatStanceActionIds=[...stanceBindings.keys()];
export function combatStancePlan(actor:Combatant,id:string,inEncounter:boolean){
 return stanceBindings.get(id)?.plan(actor,inEncounter);
}
function bindingFor(data:StateChange['data'],source:RuleSource,actionId?:string){
 const id=data.stanceId;
 if(Object.keys(data).length!==1||typeof id!=='string'||actionId!==undefined&&actionId!==id)throw Error('Invalid stance entry data');
 const binding=stanceBindings.get(id);
 if(!binding||binding.source.id!==source.id||binding.source.kind!==source.kind)throw Error('Unknown or mismatched stance source');
 return {id,binding};
}
export function createStanceEnterHandler(turnOwnerId:string|undefined):EffectHandler<Combatant[]>{
 const validate=(state:readonly Combatant[],i:EffectInvocation):RuleIssue[]=>{
   const {actorId}=i.action.context,source=i.action.definition.source;
   const fail=(message:string)=>[{code:'stance-unavailable',ruleId:i.effect.id,source,message}];
   try{
     const {binding}=bindingFor(i.effect.data,source,i.action.definition.id);
     const actor=state.find(c=>c.id===actorId);
     const plan=actor?binding.plan(actor,turnOwnerId===actorId):undefined;
     return plan?.ok?[]:fail(plan&&!plan.ok?plan.reason:'Actor unavailable');
   }catch{return fail('Unknown or mismatched stance source');}
 };
 return {type:STANCE_ENTER_EFFECT,validate,begin(state,i,random){
   const issues=validate(state,i);if(issues.length)throw Error(issues[0].message);
   const {id,binding}=bindingFor(i.effect.data,i.action.definition.source,i.action.definition.id);
   const actorId=i.action.context.actorId,dice:number[]=[],die=dieRollerFromRandom(random),roll=(sides:number)=>{const n=checkedDie(die,sides);dice.push(n);return n;};
   // Burning Cascade: entering Arcane Cascade also burns the foes beside you.
   const burned=id===classStanceActionId('Arcane Cascade')?settleBurningCascade(state,actorId,'force',roll).hitTargetIds.length:0;
   const changes:StateChange[]=[{id:i.occurrenceId,entityId:actorId,
     type:STANCE_ENTER_EFFECT,source:binding.source,data:{stanceId:id}},
     ...(burned?[{id:i.occurrenceId+':burning-cascade',entityId:actorId,type:BURNING_CASCADE_EFFECT,source:{id:MAGUS_FEAT_IDS.burningCascade,kind:'feat' as const,name:'Burning Cascade'},data:{dice}}]:[])];
   return {status:'continue',changes,events:[],trace:[]};
 }};
}
export const BURNING_CASCADE_EFFECT='stance.burning-cascade';
export function applyBurningCascade(state:readonly Combatant[],change:StateChange):Combatant[]{
 const tape=Array.isArray(change.data.dice)?[...change.data.dice] as number[]:[];
 return settleBurningCascade(state,change.entityId,'force',sides=>checkedDie(()=>tape.shift()!,sides)).state;
}
/** "You shift into the stance": part of another action, so neither the stance's
 * own action nor its once-a-round limit applies. */
export function shiftIntoStance(actor:Combatant,stance:ClassStanceName):Combatant{
 const id=classStanceActionId(stance);
 if(actor.stanceState?.active?.id===id)return actor;
 const base=actor.stanceState?.active?.id===TENACIOUS?exitTenacious(actor):actor;
 return {...base,stanceState:{...base.stanceState,active:{id,effectIds:[id]}},conditions:base.conditions.filter(c=>c.applicationId!==CAPTURE_MAGIC)};
}
export function applyStanceEnterChange(actor:Combatant,change:StateChange):Combatant{
 if(change.type!==STANCE_ENTER_EFFECT||change.entityId!==actor.id)throw Error('Invalid stance entry change');
 const {binding}=bindingFor(change.data,change.source);
 const plan=binding.plan(actor,true);
 if(!plan.ok)throw Error(plan.reason);
 const base=plan.removeEffectIds.includes(TENACIOUS)?exitTenacious(actor):actor;
 const entered={...base,stanceState:plan.state,conditions:base.conditions.filter(c=>c.applicationId!==CAPTURE_MAGIC)};
 // Never restart a spent breath or erase an existing suffocation lifecycle.
 if(floodStanceRemaining(entered)>0&&entered.aquaticBreath)entered.aquaticBreath=extendBreathCapacity(entered.aquaticBreath,entered.id,MONK_STANCES['Flood Stance'].sourceId,floodStanceRemaining(entered));
 const entry=binding.entry;
 if(entry&&'grip'in entry)return clearAgileShieldMode({...entered,freeHands:0});
 if(entry&&'temporaryHp'in entry&&entry.temporaryHp==='tenacious'){
   if(entered.conditions.some(c=>c.name==='Tenacious Stance Recovery'&&c.sourceId===TENACIOUS))return entered;
   return grantCombatTemporaryHp(entered,Math.max(1,Math.floor(actor.level/2)),TENACIOUS);
 }
 if(entry&&'temporaryHp'in entry)return grantCombatTemporaryHp(entered,inexorableIronTempHp(entered),'arcane-cascade:'+entered.id);
 return entered;
}
