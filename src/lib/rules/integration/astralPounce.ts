import {staticRegenerationAuthorityKey,nativeRegenerationIssue} from './nativeRegenerationAuthority';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionInstance,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {ASTRAL_BLINK,astralBlinkDefinition,astralBlinkActorIssue,astralBlinkIssue,createTeleportHandler,ownsAstralBlink} from './astralBlink';
import {STRIKE,strikePilotIssues} from './atomicStrike';
import {createStrikeWindows} from './strikeWindows';
import {planGroundMovement,projectGroundMove,type GroundGeometry,type GroundPlan} from './groundMovement';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {runSequentialActivity} from './sequentialActivity';
import {createActivity} from '../resolution/activities.mjs';
import {buildBaselineActivityPlan} from '../resolution/activityPlans.mjs';
import {computeReachableCells} from '../combat/reachability';
import {getPf2eDistanceFt3D} from '../combat/gridGeometry';
import {applyNonTraversalPlacement} from '../combat/legacyBoardMovement';

export const ASTRAL_POUNCE='creature:stalker-astral-pounce';
const source={id:ASTRAL_POUNCE,kind:'creature' as const,name:'Astral Pounce'};
const description="Published rule (manual unless separately automated): Requirements The stalker hasn't used Astral Blink this round\nEffect The stalker Astral Blinks or Strides and makes a Strike at the end of that movement. If the stalker began this action @UUID[Compendium.pf2e.conditionitems.Item.Hidden], it remains hidden until after this ability's Strike. The stalker then Astral Blinks or Strides again, whichever it did not already do.";
export const astralPounceDefinition:ActionDefinition={id:ASTRAL_POUNCE,source,automation:'automated',traits:{action:[]},costs:[{id:ASTRAL_POUNCE+':cost',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},effects:[{id:ASTRAL_POUNCE+':effect',type:ASTRAL_POUNCE,data:{}}]};
type Point={x:number;y:number};
type Mode='blink'|'stride';
export type PounceSelection={actorId:string;targetId:string;weaponId:string;firstMode:Mode;first:Point;second:Point};
type Move=Extract<GroundPlan,{route:'resolver'}>;
type Prepared={mode:'blink';point:Point;zFt:number}|{mode:'stride';move:Move};
const find=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
const other=(mode:Mode):Mode=>mode==='blink'?'stride':'blink';
export function ownsAstralPounce(actor:Combatant):boolean{
 return ownsAstralBlink(actor)&&actor.abilities?.filter(a=>a.name==='Astral Pounce'&&a.actions===2&&a.description===description&&!(a.traits?.length)).length===1;
}
function reviewedWeapon(actor:Combatant,id:string):WeaponAttack|undefined{
 const rows=actor.weapons.filter(w=>w.id===id&&!w.isRanged&&w.reachFt===5&&((id==='gCj4jckwLaBUrTPE'&&w.damageType==='piercing')||(id==='EBETzpRMqyqep8dx'&&w.damageType==='slashing')));
 return rows.length===1?rows[0]:undefined;
}
function prepareMove(state:readonly Combatant[],actorId:string,mode:Mode,point:Point,g:GroundGeometry):Prepared|undefined{
 const a=find(state,actorId);
 if(!a||!g.strike)return;
 if(mode==='blink')return astralBlinkIssue(a,state,g.strike,point.x,point.y)?undefined:{mode,point,zFt:a.zFt};
 const move=planGroundMovement(state,actorId,'stride',point.x,point.y,g);
 return move.route==='resolver'&&move.path.length>=2&&move.zFt===a.zFt?{mode,move}:undefined;
}
function projected(state:readonly Combatant[],actorId:string,p:Prepared,g:GroundGeometry):Combatant[]{
 if(p.mode==='stride')return projectGroundMove(state,actorId,p.move,g);
 // Teleportation is not traversal and must not increment diagonal movement.
 return applyNonTraversalPlacement(state,actorId,{...p.point,zFt:p.zFt});
}
function strikeIssue(state:readonly Combatant[],s:PounceSelection,g:GroundGeometry):string|undefined{
 const a=find(state,s.actorId);
 if(!a||!g.strike||!reviewedWeapon(a,s.weaponId))return 'Exact Stalker melee Strike unavailable';
 return strikePilotIssues(state,s.actorId,s.targetId,s.weaponId,g.strike,'subordinate',0).join('; ')||undefined;
}
/** Hidden-start extension requires observer-aware subordinate Strike timing;
 * reject it instead of silently revealing the actor before the Strike. */
export function astralPounceIssue(state:readonly Combatant[],s:PounceSelection,g?:GroundGeometry):string|undefined{
 const a=find(state,s.actorId);
 if(!a||!g?.strike||g.strike.turnOwnerId!==a.id||!ownsAstralPounce(a)||!['blink','stride'].includes(s.firstMode))return 'Exact Astral Pounce and acting turn required';
 if(a.conditions.some(c=>['Hidden','Undetected','Invisible','Prone','Immobilized','Flying','Climbing'].includes(c.name)))return 'Unsupported Astral Pounce starting condition';
 const issue=astralBlinkActorIssue(a,{encounterId:g.encounter.id,round:g.strike.round});
 if(issue)return issue;
 const first=prepareMove(state,a.id,s.firstMode,s.first,g);
 if(!first)return 'First movement unavailable';
 const mid=projected(state,a.id,first,g);
 const strike=strikeIssue(mid,s,g);
 if(strike)return strike;
 if(!prepareMove(mid,a.id,other(s.firstMode),s.second,g))return 'Second movement unavailable';
}
export function astralPounceRequest(id:string,s:PounceSelection):ActionRequest{
 return {id,actorId:s.actorId,actionId:ASTRAL_POUNCE,targetIds:[s.targetId],choices:{firstMode:s.firstMode,firstX:s.first.x,firstY:s.first.y,secondX:s.second.x,secondY:s.second.y,weaponId:s.weaponId}};
}
type Saved={kind:'astral-pounce-v1';regenerationKey?:string;activity:ReturnType<typeof createActivity>;selection:PounceSelection;move?:Prepared;child?:{id:string;continuation:Json}};
export function createAstralPounceHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,stride:ActionDefinition):EffectHandler<Combatant[]>{
 const windows=g?.strike?createStrikeWindows(g.strike):undefined,blink=g?.strike?createTeleportHandler(g.strike):undefined;
 const selection=(i:EffectInvocation):PounceSelection=>{
  const f=i.action.context.facts;
  return {actorId:i.action.context.actorId,targetId:i.action.context.targetIds[0],weaponId:String(f['activity.weaponId']??''),firstMode:f['activity.firstMode'] as Mode,first:{x:Number(f['activity.firstX']??NaN),y:Number(f['activity.firstY']??NaN)},second:{x:Number(f['activity.secondX']??NaN),y:Number(f['activity.secondY']??NaN)}};
 };
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{
  const message=astralPounceIssue(state,selection(i),g);
  return message?[{code:'unsupported-astral-pounce',ruleId:ASTRAL_POUNCE,message,source}]:[];
 };
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,s=selection(i);
  if(!parent||!g?.strike||!windows||!blink||saved.activity.instanceId!==parent.id||saved.activity.plan.id!=='astral-pounce'||JSON.stringify(s)!==JSON.stringify(saved.selection))throw Error('Invalid Astral Pounce continuation');
  const childInvocation=(id:string,p:Prepared)=>p.mode==='blink'?activityChildInvocation(parent,id,astralBlinkDefinition,{'blink.x':p.point.x,'blink.y':p.point.y}):activityChildInvocation(parent,id,stride,movementChildFacts(p.move));
  return runSequentialActivity(state,saved,{
   mutate,
   prepare(working,_saved,index){
    if(index===1)return strikeIssue(working,s,g)?'interrupt':'ready';
    const p=prepareMove(working,s.actorId,index===0?s.firstMode:other(s.firstMode),index===0?s.first:s.second,g);
    if(!p)return 'interrupt';
    saved.move=p;return 'ready';
   },
   begin(working,_saved,index,id,rng){
    if(index!==1){const p=saved.move!;return (p.mode==='blink'?blink:movement).begin(working,childInvocation(id,p),rng);}
    const child:ActionInstance={id,rootId:parent.rootId,parentId:parent.id,actorId:s.actorId,actionId:STRIKE,mode:'subordinate'};
    return windows.begin(working,i.action,{instance:child,targetId:s.targetId,weaponId:s.weaponId,activity:{map:find(working,s.actorId)!.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},rng);
   },
   resume(working,_saved,index,id,continuation,decision,rng){
    if(index===1)return windows.resume(working,i.action,continuation,decision,rng);
    if(saved.move?.mode!=='stride')throw Error('Invalid movement continuation');
    return movement.resume!(working,childInvocation(id,saved.move),continuation,decision,rng);
   },
   finished(){delete saved.move;}
  },random,response);
 }
 return {type:ASTRAL_POUNCE,validate,begin(state,i,random){
  if(validate(state,i).length)throw Error('Astral Pounce unavailable');
  const s=selection(i),plan=buildBaselineActivityPlan('astral-pounce',(action:string)=>action==='stride'?stride.id:action==='blink'?ASTRAL_BLINK:STRIKE,{movement:s.firstMode});
  return run(state,i,{kind:'astral-pounce-v1',activity:createActivity(plan,i.action.context.instance!.id),selection:s,regenerationKey:staticRegenerationAuthorityKey(g?.strike?.regeneration)},random);
 },resume(state,i,value:Json,decision,random){
  const saved=structuredClone(value) as unknown as Saved;
  if(nativeRegenerationIssue(state,g?.encounter.id,g?.strike?.regeneration)||saved?.regenerationKey!==staticRegenerationAuthorityKey(g?.strike?.regeneration)||saved?.kind!=='astral-pounce-v1')throw Error('Invalid Astral Pounce continuation');
  return run(state,i,saved,random,decision);
 }};
}
function candidatePoints(state:readonly Combatant[],a:Combatant,mode:Mode,g:GroundGeometry):Point[]{
 if(mode==='stride')return [...computeReachableCells(a,g.encounter,g.tileMap,[...state],'stride').keys()].map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};});
 const points:Point[]=[];
 for(let y=a.y-3;y<=a.y+3;y++)for(let x=a.x-3;x<=a.x+3;x++)points.push({x,y});
 return points;
}
/** Exact geometry, first approach then strike then disengage; no fabricated
 * target or movement after a rejected parent transaction. */
export function chooseAstralPounce(a:Combatant,state:readonly Combatant[],target:Combatant,g:GroundGeometry):PounceSelection|undefined{
 if(a.actionsRemaining<2||a.attacksThisTurn!==0||!g.strike||!ownsAstralPounce(a)||astralBlinkActorIssue(a,{encounterId:g.encounter.id,round:g.strike.round}))return;
 const w=reviewedWeapon(a,'gCj4jckwLaBUrTPE');
 if(!w||getPf2eDistanceFt3D(a.x,a.y,a.zFt,target.x,target.y,target.zFt)<=w.reachFt)return;
 const distance=(p:Point,z=a.zFt)=>getPf2eDistanceFt3D(p.x,p.y,z,target.x,target.y,target.zFt);
 for(const firstMode of ['blink','stride'] as const){
  for(const first of candidatePoints(state,a,firstMode,g)){
   if(distance(first)>w.reachFt)continue;
   const move=prepareMove(state,a.id,firstMode,first,g);
   if(!move)continue;
   const mid=projected(state,a.id,move,g),actor=find(mid,a.id)!;
   const secondMode=other(firstMode);
   const points=candidatePoints(mid,actor,secondMode,g).sort((p,q)=>Math.abs(distance(p)-15)-Math.abs(distance(q)-15));
   for(const second of points){
    if(distance(second)<=w.reachFt)continue;
    const s={actorId:a.id,targetId:target.id,weaponId:w.id,firstMode,first,second};
    if(!astralPounceIssue(state,s,g))return s;
   }
  }
 }
}
