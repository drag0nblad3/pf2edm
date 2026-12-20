import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,RandomSource,ReactionChoice,RuleEvent,StateChange,ActionInstance} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {GroundGeometry,GroundPlan} from './groundMovement';
import {planGroundMovement,projectGroundMove} from './groundMovement';
import {computeReachableCells} from '../combat/reachability';
import {creatureDistanceFt,withinCreatureReach} from '../combat/gridGeometry';
import {reviewedSwimSpeed} from '../combat/waterMovement';
import {detectionFor} from '../combat/stealthDetection';
import {checkCreatureLine} from '../combat/visibility';
import {combatReactionEligible} from './combatReactionDebit';
import {PURSUIT_PROFILES} from './noEscape';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {strikePilotIssues,STRIKE,strikeSource} from './atomicStrike';
import {beginStrikePhase,type PhaseResult} from './strikeWindows';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {mutate} from './basicCombatState';
import {isDniMonsterAbility} from '../../monsterSpells';
import {lookupCreature} from '../../bestiary';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
/** Source parameters only; the reaction uses ordinary move and Strike resolution. */
const rows=[{root:'pathfinder-monster-core:WamGnH8v0QHz8NFr',name:'Ambush',id:'reaction:approach-strike:moray',weaponId:'QUcIjJglRfQBcSRB',range:20,mode:'swim',text:"Trigger A target creature passes within 20 feet of the giant moray eel's hiding place and has not detected the giant moray eel\n\n\nEffect The giant moray eel lunges out of its hiding place, Swims directly toward the triggering creature, and makes a jaws Strike against it. The target creature is @UUID[Compendium.pf2e.conditionitems.Item.Off-Guard] to this attack."}] as const;
type Row=typeof rows[number];
type Move=Extract<GroundPlan,{route:'resolver'}>;
export const ownedApproachStrikeReaction=(a:Combatant):Row|undefined=>{
 const r=a.monsterSaveRoot;
 const row=rows.find(v=>v.root===r?.parentId);
 if(!row||a.side!=='enemy'||r?.revision!==revision||r.actorId!==a.id||!r.placementId||r.placementId!==a.sourceEnemyId)return;
 const source=lookupCreature(row.root)?.abilities.filter(v=>v.name===row.name&&v.action==='reaction'&&v.text===row.text);
 const ability=a.abilities?.filter(v=>v.name===row.name);
 if(source?.length!==1||ability?.length!==1||ability[0].description!=='Published rule (manual unless separately automated): '+row.text||isDniMonsterAbility(row.root,ability[0]))return;
 return row;
};
export const isApproachStrikeReaction=(id:string)=>rows.some(r=>r.id===id);
const childGeometry=(g:GroundGeometry,id:string):GroundGeometry=>({...g,delegatedSwimActorId:id});
type Candidate={choice:ReactionChoice;move:Move;row:Row;targetId:string};
/** Strictly closing path. A nested departure Strike is deferred until the
 * generic reaction driver can directly host resumable subordinate movement. */
function candidate(state:readonly Combatant[],actor:Combatant,target:Combatant,event:RuleEvent,g:GroundGeometry):Candidate|undefined{
 const row=ownedApproachStrikeReaction(actor);
 if(!row||!g.strike||g.strike.turnOwnerId===actor.id||actor.defeated||actor.currentHp<=0||target.defeated||target.currentHp<=0||target.mergedFamiliar||(actor.side==='enemy')===(target.side==='enemy')||actor.mountedOnId||actor.mountedRiderId||!combatReactionEligible(actor,{id:row.id,traits:[]})||
  detectionFor(actor.conditions,target.id)!=='undetected'||creatureDistanceFt(actor,target)>row.range||reviewedSwimSpeed(actor)===undefined)return;
 const delegated=childGeometry(g,actor.id);
 const reachable=computeReachableCells(actor,g.encounter,g.tileMap,[...state],row.mode);
 for(const [key,cell] of [...reachable].sort(([ak,a],[bk,b])=>a.cost-b.cost||ak.localeCompare(bk))){
  if(cell.path.length<2)continue;
  let previous=creatureDistanceFt(actor,target);
  if(cell.path.slice(1).some(k=>{const [x,y]=k.split(',').map(Number);const d=creatureDistanceFt({...actor,x,y},target);const fail=d>=previous;previous=d;return fail;}))continue;
  const [x,y]=key.split(',').map(Number);
  const move=planGroundMovement(state,actor.id,row.mode,x,y,delegated,cell.path,false,true);
  if(move.route!=='resolver')continue;
  const projected=projectGroundMove(state,actor.id,move,delegated);
  if(strikePilotIssues(projected,actor.id,target.id,row.weaponId,g.strike,'reaction',0).length)continue;
  if(!move.suppressReactions&&move.path.slice(0,-1).some((k,index)=>{
   const [x,y]=k.split(',').map(Number);
   const p={x,y,zFt:g.tileMap.get(k)?.elevationFt??0};
   const atDeparture=index===0?actor:{...actor,conditions:actor.conditions.filter(c=>c.name!=='Undetected'&&c.name!=='Hidden')};
   return reactiveStrikeCandidates(atDeparture,p,state,'departure',(r,pt)=>!checkCreatureLine(r,{...atDeparture,...pt},g.tileMap).blocked,g.strike).length>0;
  }))continue;
  const end=projected.find(c=>c.id===actor.id)!;
  if(state.some(c=>c.side!==actor.side&&PURSUIT_PROFILES.some(p=>p.owns(c)&&p.ready(c)&&combatReactionEligible(c,p.action)&&withinCreatureReach(c,actor,p.rangeFt(c))&&!withinCreatureReach(c,end,p.rangeFt(c)))))continue;
  return {choice:{id:JSON.stringify([event.id,actor.id,row.id,target.id]),eventId:event.id,reactorId:actor.id,actionId:row.id},move,row,targetId:target.id};
 }
}
export function approachStrikeReactionCandidates(state:readonly Combatant[],event:RuleEvent,g?:GroundGeometry):Candidate[]{
 if(!g||event.data.suppressedMovementReactions===true||!['movement.leave','movement.completed'].includes(event.type))return [];
 const target=state.find(a=>a.id===event.actorId);
 if(!target)return [];
 return state.flatMap(a=>{const c=candidate(state,a,target,event,g);return c?[c]:[];});
}
/** Pay one reaction; run the authorized Swim child on live state, then the
 * same Strike phase (including its defensive windows) as other reactions. */
export function beginApproachStrikeReaction(state:readonly Combatant[],choice:ReactionChoice,event:RuleEvent,parent:ActionInstance,g:GroundGeometry,random:RandomSource,swim:ActionDefinition,createMovement:(g:GroundGeometry)=>EffectHandler<Combatant[]>):PhaseResult{
 const selected=approachStrikeReactionCandidates(state,event,g).find(c=>c.choice.id===choice.id);
 if(!selected||!g.strike)throw Error('Approach Strike trigger unavailable');
 const mutateChange=(s:readonly Combatant[],c:StateChange)=>mutate([...s],c,g.strike?.regeneration,g.strike,g.tileMap,g.encounter);
 const debit:StateChange={id:choice.id+':reaction',type:'strike.reaction',entityId:choice.reactorId,source:strikeSource,data:{}};
 let working=mutateChange(state,debit);
 const childParent={...parent,actorId:choice.reactorId};
 const invocation=activityChildInvocation(childParent,choice.id+':swim',swim,movementChildFacts(selected.move));
 const movement=createMovement(childGeometry(g,choice.reactorId));
 const result=movement.begin!(working,invocation,random);
 if(result.status==='pending')throw Error('Nested approach movement reaction requires resumable child window');
 for(const c of result.changes)working=mutateChange(working,c);
 const changes=[debit,...result.changes],events=[...result.events];
 if(result.status==='disrupted'||strikePilotIssues(working,choice.reactorId,selected.targetId,selected.row.weaponId,g.strike,'reaction',0,true).length)return {status:'finished',changes,events,trace:[]};
 const strike=beginStrikePhase(working,{instance:{id:choice.id+':strike',rootId:parent.rootId,parentId:parent.id,actionId:STRIKE,actorId:choice.reactorId,mode:'reaction'},targetId:selected.targetId,weaponId:selected.row.weaponId,parentEventId:event.id,activity:{map:0,deferMap:true,penalty:0,collectDamage:false,offGuard:true}},g.strike,random,true);
 return {...strike,changes:[...changes,...strike.changes],events:[...events,...strike.events]};
}
