import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,EventResolution,RandomSource,ReactionDecision} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {lookupCreature} from '../../bestiary';
import {abilitySpendEffect,roundUseIssue} from './abilityResources';
import {CREATE_DIVERSION,createDiversionBinding,spokenDiversionEligible} from './createDiversion';
import {resolvePaidSkillDefenseChild} from './skillDefenseEffects';
import {createActivity} from '../resolution/activities.mjs';
import {runSequentialActivity,type SequentialContinuation} from './sequentialActivity';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {planGroundMovement,type GroundGeometry,type GroundPlan} from './groundMovement';
import {computeReachableCells} from '../combat/reachability';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {detectionFor} from '../combat/stealthDetection';

const root='pathfinder-npc-core:GPRL88DEmTVn0jkY';
const source={id:root+'/item:REDittofWMSRrU98',name:'Distracting Escape',kind:'creature' as const};
export const DIVERSION_THEN_SNEAK='activity:diversion-then-sneak';
export const diversionThenSneakSource=source;
export function ownsDiversionThenSneak(a:Combatant){
 const rows=lookupCreature(root)?.abilities.filter(v=>v.name===source.name&&v.action==='action'&&v.actions===1)??[];
 const live=a.abilities?.filter(v=>v.name===source.name)??[];
 return a.side==='enemy'&&a.recallCreatureId===root&&a.monsterSaveRoot?.parentId===root&&a.monsterSaveRoot.actorId===a.id&&a.monsterSaveRoot.placementId===a.sourceEnemyId&&rows.length===1&&live.length===1&&live[0].actions===1&&live[0].type==='manual'&&live[0].description==='Published rule (manual unless separately automated): '+rows[0].text;
}
const effect='activity.diversion-then-sneak';
export const diversionThenSneakDefinition:ActionDefinition={id:DIVERSION_THEN_SNEAK,source,automation:'automated',traits:{action:[]},costs:[{id:DIVERSION_THEN_SNEAK+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:Number.MAX_SAFE_INTEGER},
 effects:[abilitySpendEffect(DIVERSION_THEN_SNEAK+':round',source.id,{kind:'scope',scope:'round',limit:1}),{id:DIVERSION_THEN_SNEAK+':resolve',type:effect,data:{}}]};
export type DiversionSneakSelection={observerIds:string[];x:number;y:number};
export function diversionThenSneakRequest(id:string,actorId:string,s:DiversionSneakSelection):ActionRequest{
 return {id,actorId,actionId:DIVERSION_THEN_SNEAK,targetIds:s.observerIds,choices:{x:s.x,y:s.y}};
}
type Move=Extract<GroundPlan,{route:'resolver'}>;
function plan(state:readonly Combatant[],actorId:string,s:DiversionSneakSelection,g?:GroundGeometry){
 const a=state.find(c=>c.id===actorId);
 if(!a||!g?.strike||g.strike.turnOwnerId!==a.id||!ownsDiversionThenSneak(a)||!s.observerIds.length||new Set(s.observerIds).size!==s.observerIds.length||s.observerIds.some(id=>!spokenDiversionEligible(a,state.find(c=>c.id===id),g.tileMap)))return;
 const move=planGroundMovement(state,a.id,'sneak',s.x,s.y,g);
 if(move.route==='resolver'&&move.path.length>1)return move;
}
export function chooseDiversionThenSneak(a:Combatant,state:readonly Combatant[],g:GroundGeometry):DiversionSneakSelection|undefined{
 if(!g.strike||!ownsDiversionThenSneak(a)||a.actionsRemaining<1||roundUseIssue(a,source.id,{encounterId:g.encounter.id,round:g.strike.round}))return;
 const observers=state.filter(c=>spokenDiversionEligible(a,c,g.tileMap)&&creatureDistanceFt(a,c)<=30);
 if(!observers.length)return;
 const observerIds=observers.map(c=>c.id);
 const cells=[...computeReachableCells(a,g.encounter,g.tileMap,[...state],'sneak')].sort(([k],[l])=>{
  const score=(key:string)=>{const [x,y]=key.split(',').map(Number);return Math.min(...observers.map(c=>creatureDistanceFt({...a,x,y},c)));};
  return score(l)-score(k);
 });
 for(const [key] of cells){const [x,y]=key.split(',').map(Number);const s={observerIds,x,y};if(plan(state,a.id,s,g))return s;}
}
type Saved=SequentialContinuation&{kind:'diversion-sneak-v1';selection:DiversionSneakSelection;move:Move};
export function createDiversionThenSneakHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,sneak:ActionDefinition):EffectHandler<Combatant[]>{
 const select=(i:EffectInvocation):DiversionSneakSelection=>({observerIds:[...i.action.context.targetIds],x:Number(i.action.context.facts['activity.x']??NaN),y:Number(i.action.context.facts['activity.y']??NaN)});
 const activity={id:DIVERSION_THEN_SNEAK,mapTiming:'sequential' as const,steps:[{actionId:CREATE_DIVERSION},{actionId:sneak.id,optional:true}]};
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,s=select(i);
  if(!parent||!g?.strike||saved.kind!=='diversion-sneak-v1'||saved.activity.instanceId!==parent.id||JSON.stringify(s)!==JSON.stringify(saved.selection))throw Error('Invalid diversion activity continuation');
  const child=(id:string)=>activityChildInvocation(parent,id,sneak,movementChildFacts(saved.move));
  return runSequentialActivity(state,saved,{
   mutate,
   prepare(working,_saved,index){
    if(index===0)return 'ready';
    const a=working.find(c=>c.id===parent.actorId);
    if(!a||!s.observerIds.some(id=>detectionFor(a.conditions,id)==='hidden'))return 'skip';
    const move=planGroundMovement(working,a.id,'sneak',s.x,s.y,g);
    if(move.route!=='resolver')return 'skip';
    saved.move=move;return 'ready';
   },
   begin(working,_saved,index,id,rng){
    return index===0?resolvePaidSkillDefenseChild(working,parent,createDiversionBinding,s.observerIds,g.strike!,rng,id):movement.begin(working,child(id),rng);
   },
   resume(working,_saved,index,id,value,decision,rng){
    if(index!==1||!movement.resume)throw Error('Unexpected diversion continuation');
    return movement.resume(working,child(id),value,decision,rng);
   }
  },random,response);
 }
 return {type:effect,validate(state,i){return plan(state,i.action.context.actorId,select(i),g)?[]:[{code:'diversion-sneak-unavailable',ruleId:DIVERSION_THEN_SNEAK,message:'Requires the owned activity, observers and a legal Sneak destination'}];},
 begin(state,i,random){const selection=select(i),move=plan(state,i.action.context.actorId,selection,g);if(!move)throw Error('Diversion activity unavailable');return run(state,i,{kind:'diversion-sneak-v1',selection,move,activity:createActivity(activity,i.action.context.instance!.id)},random);},
 resume(state,i,value,decision,random){return run(state,i,structuredClone(value) as unknown as Saved,random,decision);}};
}
