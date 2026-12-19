import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,ActionInstance,EventResolution,RandomSource,ReactionDecision} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {createActivity} from '../resolution/activities.mjs';
import {runSequentialActivity,type SequentialContinuation} from './sequentialActivity';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {planGroundMovement,type GroundGeometry,type GroundPlan} from './groundMovement';
import {STRIKE,strikePilotIssues} from './atomicStrike';
import {createStrikeWindows} from './strikeWindows';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {detectionFor} from '../combat/stealthDetection';

/**
 * Underhanded Assault (PC1 rogue L2, feats:eoDDjIGAA67Z7rQt), 2 actions:
 * Sneak up to a foe adjacent to one of your allies. Against that foe you roll
 * as though you were hidden, even if it observes you, at a -2 penalty. If the
 * Stealth check against it succeeds, you can make a melee Strike against it at
 * the end of your Sneak. The Sneak is the ordinary native Sneak child; the
 * movement fact 'movement.underhanded' names the foe for finishSpecialMovement.
 * A success leaves the rogue undetected by that foe, which is what gates the Strike.
 */
export const UNDERHANDED_ASSAULT='activity:underhanded-assault';
const source={id:'feats:eoDDjIGAA67Z7rQt',kind:'feat' as const,name:'Underhanded Assault'};
export const underhandedAssaultDefinition:ActionDefinition={id:UNDERHANDED_ASSAULT,source,automation:'automated',traits:{action:[]},
 costs:[{id:UNDERHANDED_ASSAULT+':cost',resource:'actions',amount:2}],target:{kind:'creature',min:1,max:1},
 effects:[{id:UNDERHANDED_ASSAULT+':effect',type:'activity.underhanded-assault',data:{}}]};
export type UnderhandedSelection={actorId:string;targetId:string;weaponId:string;x:number;y:number};
export function underhandedAssaultRequest(id:string,s:UnderhandedSelection):ActionRequest{
 return {id,actorId:s.actorId,actionId:UNDERHANDED_ASSAULT,targetIds:[s.targetId],choices:{weaponId:s.weaponId,x:s.x,y:s.y}};
}
export const ownsUnderhandedAssault=(a:Combatant)=>acquiredClassFeat(a,'rogue','underhanded assault',2);
type Move=Extract<GroundPlan,{route:'resolver'}>;
type Plan={ok:false;reason:string}|{ok:true;move:Move};
export function planUnderhandedAssault(state:readonly Combatant[],s:UnderhandedSelection,g?:GroundGeometry):Plan{
 const a=state.find(c=>c.id===s.actorId),t=state.find(c=>c.id===s.targetId);
 if(!g?.strike||!a||!ownsUnderhandedAssault(a)||g.strike.turnOwnerId!==a.id||a.finisherUsed)return {ok:false,reason:'Underhanded Assault requires the feat on your turn'};
 if(!t||t.defeated||t.side===a.side||!state.some(c=>c.side===a.side&&c.id!==a.id&&!c.defeated&&!c.mergedFamiliar&&creatureDistanceFt(c,t)<=5))return {ok:false,reason:'Choose a foe adjacent to one of your allies'};
 const w=a.weapons.find(x=>x.id===s.weaponId);
 if(!w||w.isRanged)return {ok:false,reason:'Choose a melee weapon'};
 const move=planGroundMovement(state,a.id,'sneak',s.x,s.y,g);
 if(move.route!=='resolver')return {ok:false,reason:move.reason};
 if(move.path.length<2)return {ok:false,reason:'Choose a Sneak destination'};
 return {ok:true,move};
}
type Saved=SequentialContinuation&{kind:'underhanded-assault-v1';selection:UnderhandedSelection;move:Move};
export function createUnderhandedAssaultHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,sneak:ActionDefinition):EffectHandler<Combatant[]>{
 const windows=g?.strike?createStrikeWindows(g.strike):undefined;
 const select=(i:EffectInvocation):UnderhandedSelection=>({actorId:i.action.context.actorId,targetId:i.action.context.targetIds[0],weaponId:String(i.action.context.facts['activity.weaponId']??''),x:Number(i.action.context.facts['activity.x']??NaN),y:Number(i.action.context.facts['activity.y']??NaN)});
 const plan={id:UNDERHANDED_ASSAULT,mapTiming:'sequential' as const,steps:[{actionId:sneak.id},{actionId:STRIKE,optional:true}]};
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{const p=planUnderhandedAssault(state,select(i),g);return p.ok?[]:[{code:'underhanded-assault-unavailable',ruleId:UNDERHANDED_ASSAULT,message:p.reason,source}];};
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,s=select(i);
  if(!parent||!g?.strike||!windows||saved.kind!=='underhanded-assault-v1'||saved.activity.instanceId!==parent.id||JSON.stringify(s)!==JSON.stringify(saved.selection))throw Error('Invalid Underhanded Assault continuation');
  const child=(id:string)=>activityChildInvocation(parent,id,sneak,{...movementChildFacts(saved.move),'movement.underhanded':s.targetId});
  const strikeReady=(working:readonly Combatant[])=>{
   const a=working.find(c=>c.id===s.actorId);
   return !!a&&!a.defeated&&!a.finisherUsed&&detectionFor(a.conditions,s.targetId)==='undetected'&&!strikePilotIssues(working,s.actorId,s.targetId,s.weaponId,g.strike!,'subordinate',0,false,STRIKE,true).length;
  };
  return runSequentialActivity(state,saved,{
   mutate,
   prepare(working,_saved,index){
    if(index===0){const move=planGroundMovement(working,s.actorId,'sneak',s.x,s.y,g);if(move.route!=='resolver'||move.path.length<2)return 'interrupt';saved.move=move;return 'ready';}
    return strikeReady(working)?'ready':'skip';
   },
   begin(working,_saved,index,id,rng){
    if(index===0)return movement.begin(working,child(id),rng);
    const instance:ActionInstance={id,rootId:parent.rootId,parentId:parent.id,actorId:s.actorId,actionId:STRIKE,mode:'subordinate'};
    return windows.begin(working,i.action,{instance,targetId:s.targetId,weaponId:s.weaponId,activity:{map:working.find(c=>c.id===s.actorId)!.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},rng);
   },
   resume(working,_saved,index,id,value,decision,rng){
    return index===0?movement.resume!(working,child(id),value,decision,rng):windows.resume(working,i.action,value,decision,rng);
   }
  },random,response);
 }
 return {type:'activity.underhanded-assault',validate,
  begin(state,i,random){const s=select(i),p=planUnderhandedAssault(state,s,g);if(!p.ok)throw Error(p.reason);return run(state,i,{kind:'underhanded-assault-v1',selection:s,move:p.move,activity:createActivity(plan,i.action.context.instance!.id)},random);},
  resume(state,i,value,decision,random){const saved=structuredClone(value) as unknown as Saved;return run(state,i,saved,random,decision);}};
}
