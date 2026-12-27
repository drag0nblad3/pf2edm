import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {dieRollerFromRandom} from '../resolution/checks';
import {getEffectiveAC,getTargetVisibilityState} from '../../combatEngine';
import {evaluateDegreeOfSuccess,rollFormula} from '../../pf2eRules';
import {nextAttackModifiers,spendNextAttackHelp} from '../combat/nextAttack';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {cannotAct} from '../combat/conditionState';
import {applyCombatActionDebit} from './combatActionDebit';
import {planSustainDebit,renewConditionSustain} from './combatSustain';
import {attackDamageReactionIssue,routeNativePlannedAttack,type PlannedAttackOutcome} from './nativePlannedAttack';
import {weaponTurnId} from './weaponHistory';
import {replaceTree,timberTrees,type TimberTree,type TreeStrike} from './timberSentinelStock';
import type {StrikeGeometry} from './atomicStrike';

export const ANIMATED_TREE_STRIKE='spell:animated-tree-strike';
export interface AnimatedTreeChoice {treeId:string;targetId:string;damageType:string}
type Fighter=TimberTree&{strike:TreeStrike&{free?:string}};
/** The caster's tree, and whether its Strike came with this turn's cast. A
 * later one is part of Sustaining the spell, which is possible once a turn. */
function bind(state:readonly Combatant[],actorId:string,treeId:string,g:StrikeGeometry){
 const caster=state.find(c=>c.id===actorId),entry=caster&&timberTrees([caster]).find(t=>t.tree.id===treeId&&!!t.tree.strike&&!t.ordinary);
 if(!caster||!entry||caster.defeated||caster.id!==g.turnOwnerId)return;
 const tree=entry.tree as Fighter,free=!!tree.strike.free&&tree.strike.free===weaponTurnId(caster,g.turnOwnerId,g.round);
 return {caster,row:entry.row,tree,free,
  // It attacks from its own square and flanks with nobody: it is no creature.
  attacker:{...caster,x:tree.x,y:tree.y,zFt:tree.zFt,size:'Medium' as const,spaceSquares:undefined,weapons:[],mountedOnId:undefined,mountedRiderId:undefined}};
}
function issue(state:readonly Combatant[],actorId:string,c:AnimatedTreeChoice,g:StrikeGeometry){
 const b=bind(state,actorId,c.treeId,g),target=state.find(t=>t.id===c.targetId);
 if(!b||!target||target.defeated||target.mergedFamiliar||target.id===actorId||(target.side==='enemy')===(b.caster.side==='enemy'))return 'Invalid tree or target';
 if(!b.tree.strike.types.includes(c.damageType))return 'Choose the damage type of the branches';
 if(!withinCreatureReach(b.attacker,target,b.tree.strike.reachFt)||checkCreatureLine(b.attacker,target,g.tileMap,b.tree.strike.reachFt,true).blocked)return 'Out of reach of the branches';
 if(b.free?cannotAct(b.caster):!planSustainDebit(state,actorId,g.turnOwnerId!)||!b.caster.conditions.some(k=>k.applicationId===b.tree.id&&renewConditionSustain(k,actorId)))return 'The spell cannot be Sustained now';
 if(!g.defensiveWindows&&attackDamageReactionIssue(state,target,true))return 'Damage reaction not available here';
}
function plan(state:readonly Combatant[],actorId:string,c:AnimatedTreeChoice,g:StrikeGeometry,random:RandomSource):PlannedAttackOutcome{
 const why=issue(state,actorId,c,g);if(why)throw Error(why);
 const {caster,row,tree,free,attacker}=bind(state,actorId,c.treeId,g)!,target=state.find(t=>t.id===c.targetId)!,roll=dieRollerFromRandom(random),{free:_made,...strike}=tree.strike;
 const paid=free?[...state]:applyCombatActionDebit(state,planSustainDebit(state,actorId,g.turnOwnerId!)!);
 const working=paid.map(a=>{
  if(a.id!==caster.id)return a;
  const kept=free?a:{...a,conditions:a.conditions.map(k=>k.applicationId===tree.id?renewConditionSustain(k,a.id)??k:k)};
  return replaceTree(kept,row,{...tree,strike});
 });
 const label=strike.name,seen=getTargetVisibilityState(attacker,target,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
 if(seen.flatCheckDC&&roll(20)<seen.flatCheckDC)return {state:working,label,damage:[],skipped:'Failed targeting flat check'};
 const natural=roll(20),total=natural+strike.dc-10+Math.max(0,...nextAttackModifiers(target,attacker,state,true).map(m=>m.value));
 const ac=getEffectiveAC(target,attacker,[...state],g.tileMap,{ranged:false}).ac,degree=evaluateDegreeOfSuccess(natural,total,ac),critical=degree==='criticalSuccess';
 const amount=degree==='success'||critical?rollFormula(strike.formula,roll).total*(critical?2:1):0;
 return {state:working.map(a=>a.id===target.id?spendNextAttackHelp(a,attacker,state,true):a),label,check:{natural,total,ac,degree},
  damage:amount?[{targetId:target.id,type:c.damageType,amount,isCrit:critical,magical:true,damageSource:{magical:true,ghostTouch:false,directEffectTraits:['plant','wood']}}]:[]};
}
/** What each of the caster's trees can hit now, for its buttons. */
export function animatedTreeOptions(state:readonly Combatant[],caster:Combatant,g:StrikeGeometry){
 return timberTrees([caster]).flatMap(({tree})=>{
  const b=bind(state,caster.id,tree.id,g);
  return b?[{treeId:tree.id,name:b.tree.strike.name,types:b.tree.strike.types,free:b.free,targets:state.filter(t=>!issue(state,caster.id,{treeId:tree.id,targetId:t.id,damageType:b.tree.strike.types[0]},g))}]:[];
 });
}
export function routeAnimatedTreeStrike(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,c:AnimatedTreeChoice,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const request:ActionRequest={id,actorId,actionId:ANIMATED_TREE_STRIKE,targetIds:[c.targetId],choices:{treeId:c.treeId,damageType:c.damageType}},b=bind(snapshot.state,actorId,c.treeId,g);
 return routeNativePlannedAttack(snapshot,request,g,{source:{id:ANIMATED_TREE_STRIKE,kind:'spell',name:b?.tree.strike.name??'Animated tree'},cost:b?.free?0:1,traits:b?.free?['attack']:['attack','concentrate'],damageWindows:!!g.defensiveWindows,
  issue:s=>issue(s,actorId,c,g),plan:(s,rng)=>plan(s,actorId,c,g,rng)},random,decision);
}
