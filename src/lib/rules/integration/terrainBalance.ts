import {mudOn} from './impulseAftermath';
import {markToppled} from './conditionResponses';
import {ownedSkillDegree} from '../imports/ownedCheckRules';
import {skatingBonus} from '../effects/compiledCoatings';
import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MovementPoint,MovementProgress} from './movementWindows';
import type {GroundGeometry} from './groundMovement';
import {combatTerrainRoster,planTemporaryTerrainBalance,temporaryBalanceCells} from './temporaryBattlefieldTerrain';
import {WINTER_SLEET,hasStanceTerrain} from './auraStanceTerrain';
import {safeFromAura} from './safeElements';
import {contactsGroundDuringMove} from '../combat/groundContact';
import {resolveCombatSkillCheck,resolveRolledEffectSave} from '../combat/statistics';
import {dieRollerFromRandom,evaluateCheckDegree} from '../resolution/checks';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {combatEffectClock} from './reviewedAuraBoundary';

/** Move actions that must Balance onto the surface. Grease: a creature that Steps or Crawls doesn't attempt a check.
 * Jumps (one landing), flight, swimming and forced movement are not this. */
const BALANCE_MODES=new Set(['stride','sneak','tumble']);
export const BALANCE_FALL='movement.balance-fall';
export type BalanceFailureChoice='stop'|'fall';
export const isBalanceFailureChoice=(v:unknown):v is BalanceFailureChoice=>v==='stop'||v==='fall';

/** Slick ground under this mover. A kineticist's own ice, and anyone its Safe Elements spare, is left alone. */
function zones(state:readonly Combatant[],g:GroundGeometry,moverId?:string){
 if(!state.some(c=>c.temporaryTerrain?.some(z=>z.balance)||hasStanceTerrain(c)))return [];
 const spared=(ownerId:string)=>ownerId===moverId||safeFromAura(state.find(c=>c.id===ownerId)!,moverId!);
 return combatTerrainRoster(state,g.encounter).filter(z=>z.balance&&!(z.sourceId===WINTER_SLEET&&moverId&&spared(z.originId)));
}
/** True when a route moves a ground mover onto a balance surface (planner guard). */
export function routeMeetsBalanceSurface(state:readonly Combatant[],actor:Combatant,mode:string,points:readonly MovementPoint[],g:GroundGeometry){
 const z=zones(state,g,actor.id);
 return !!z.length&&contactsGroundDuringMove(actor,mode)&&points.slice(1).some((to,i)=>!!planTemporaryTerrainBalance(z,g.encounter,g.tileMap,{...actor,...to},{...actor,...points[i]}));
}
/** Squares a successful Balance treats as difficult terrain for the rest of the move. */
export function balanceDifficultCells(state:readonly Combatant[],g:GroundGeometry,progress:MovementProgress):ReadonlySet<string>|undefined{
 return progress.balanceDegree==='success'?temporaryBalanceCells(zones(state,g),g.encounter,g.tileMap):undefined;
}
/** One d20 to keep one's feet: Balance or a Reflex save, whichever serves better. */
function keepFeet(state:readonly Combatant[],actor:Combatant,dc:number,traits:readonly string[],g:GroundGeometry,random:RandomSource){
 const natural=dieRollerFromRandom(random)(20);
 const effectClock=g.strike?combatEffectClock(state,g.strike):undefined;
 const save=resolveRolledEffectSave(actor,'reflex',natural,dc,traits,[],undefined,{magical:true,movement:{inflictsProne:true},effectClock});
 const acrobatics=natural+resolveCombatSkillCheck(actor,'acrobatics',[],'rolled-skill','balance',undefined,effectClock).total;
 // Oiled feet make an Acrobatics result one degree worse, so the save may serve better.
 const order:readonly DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'],slippery=skatingBonus(actor.conditions)>0;
 const skillDegree=((d:DegreeOfSuccess)=>slippery?order[Math.max(0,order.indexOf(d)-1)]:d)(ownedSkillDegree(actor,'acrobatics','balance',evaluateCheckDegree(natural,acrobatics,dc)));
 const useSkill=slippery?order.indexOf(skillDegree)>order.indexOf(save.degree):acrobatics>save.rollTotal;
 const total=useSkill?acrobatics:save.rollTotal;
 const degree:DegreeOfSuccess=useSkill?skillDegree:save.degree;
 return {natural,useSkill,total,degree};
}
/** Coated in mud: the creature falls at the end of its move unless it keeps its feet. */
export function mudAtMoveEnd(state:readonly Combatant[],i:EffectInvocation,moved:boolean,random:RandomSource,g:GroundGeometry|undefined,mode:string):{changes:StateChange[];events:RuleEvent[]}|undefined{
 const actor=state.find(c=>c.id===i.action.context.actorId),mud=actor&&!actor.defeated&&moved?mudOn(actor,mode):undefined;
 if(!g||!actor||!mud)return;
 const {natural,useSkill,total,degree}=keepFeet(state,actor,mud.spellDC!,['earth','water'],g,random),fell=degree==='failure'||degree==='criticalFailure';
 const id=i.occurrenceId+':mud',instance=i.action.context.instance!;
 return {changes:fell?[{id,type:'movement.landing-prone',entityId:actor.id,source:i.action.definition.source,data:{}}]:[],
  events:[{id:id+':event',type:'check.degree',transactionId:instance.rootId,actorId:instance.actorId,actionId:instance.actionId,targetIds:[],instance,
   data:{kind:'movement-skill',label:'Keep your feet in the mud',skill:useSkill?'acrobatics':'reflex',degree,total,dc:mud.spellDC!,natural}}]};
}
/**
 * Grease (Player Core): a creature using an action to move onto the surface
 * attempts a Balance check or a Reflex save against the spell DC; one d20,
 * whichever statistic is better. Balance outcomes (Player Core):
 * critical success moves normally; success treats the surface as difficult
 * terrain; failure is the mover's choice of remaining stationary (the move
 * ends before the surface) or falling (prone, turn ends); critical failure
 * falls. The failure choice is declared with the move, since both options
 * are fixed and known in advance. One check per move action.
 */
export function beforeTerrainBalance(state:readonly Combatant[],i:EffectInvocation,from:MovementPoint,to:MovementPoint,index:number,random:RandomSource,g:GroundGeometry|undefined,progress:MovementProgress|undefined,mode:string){
 const actor=state.find(c=>c.id===i.action.context.actorId);
 if(!g||!actor||!progress||progress.balanceDegree||!BALANCE_MODES.has(mode)||!contactsGroundDuringMove(actor,mode))return;
 const z=zones(state,g,actor.id);
 const contact=z.length?planTemporaryTerrainBalance(z,g.encounter,g.tileMap,{...actor,...to},{...actor,...from}):undefined;
 if(!contact)return;
 const {natural,useSkill,total,degree}=keepFeet(state,actor,contact.dc,contact.sourceTraits??[],g,random);
 const fall=degree==='criticalFailure'||degree==='failure'&&i.action.context.facts['movement.balanceFailure']==='fall';
 const id=i.occurrenceId+':balance:'+index,instance=i.action.context.instance!;
 const event:RuleEvent={id:id+':event',type:'check.degree',transactionId:instance.rootId,actorId:instance.actorId,actionId:instance.actionId,targetIds:[],instance,
  data:{kind:'movement-skill',label:'Balance',skill:useSkill?'acrobatics':'reflex',degree,total,dc:contact.dc,natural,square:to.x+','+to.y,sourceId:contact.sourceId,...(degree==='failure'?{failureChoice:fall?'fall':'stop'}:{})}};
 const changes:StateChange[]=fall?[{id,type:BALANCE_FALL,entityId:actor.id,source:i.action.definition.source,data:{sourceId:contact.sourceId,...(useSkill&&degree==='criticalFailure'?{checkDC:contact.dc}:{})}}]:[];
 const ok=degree==='success'||degree==='criticalSuccess';
 return {status:ok?'continue' as const:'disrupted' as const,changes,events:[event],trace:[],...(ok?{balanceDegree:degree as 'success'|'criticalSuccess'}:{})};
}
/** A fall leaves the creature prone and ends its turn: no actions remain. */
export function applyBalanceFall(state:readonly Combatant[],change:StateChange,nowSeconds?:number):Combatant[]{
 const fallen=settleCombatConditionGrants(state,change.entityId,[{name:'Prone'}],undefined,false,nowSeconds),dc=change.data.checkDC;
 return (typeof dc==='number'?markToppled(state,fallen,change.entityId,dc):fallen).map(c=>c.id===change.entityId?{...c,actionsRemaining:0}:c);
}
