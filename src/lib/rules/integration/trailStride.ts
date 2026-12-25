import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {equalJson} from '../core/predicates';
import {createActivity} from '../resolution/activities.mjs';
import {ownedEnemyPlacement} from '../../bestiary';
import {projectEnemyTemplate} from '../../pf2eRules';
import {compiledTrails,trailFormulas,type Trail} from '../imports/compiledCreatureStrikes';
import {checkCreatureLine} from '../combat/visibility';
import {creatureDistanceFt,footprintCells,getTileElevationFt,tileKey,withinCreatureReach} from '../combat/gridGeometry';
import {computeReachableCells} from '../combat/reachability';
import {meleeReachFt} from '../combat/sizeEffects';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {planGroundMovement,type GroundGeometry,type GroundPlan} from './groundMovement';
import {runSequentialActivity} from './sequentialActivity';
import {bindTemporaryTerrain,grantCombatTerrain,type TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';

/** A Stride that leaves something burning in every square the creature exits. */
export const TRAIL_STRIDE='activity:trail-stride',TRAIL_LAID='creature.trail-laid';
export const trailStrideDefinition:ActionDefinition={id:TRAIL_STRIDE,source:{id:TRAIL_STRIDE,kind:'creature',name:'Burning Stride'},automation:'automated',traits:{action:[]},
 costs:[{id:TRAIL_STRIDE+':cost',resource:'actions',amount:2}],target:{min:0,max:0,kind:'self'},effects:[{id:TRAIL_STRIDE+':resolve',type:'activity.trail-stride',data:{}}]};
export const trailStrideRequest=(id:string,actorId:string,x:number,y:number):ActionRequest=>({id,actorId,actionId:TRAIL_STRIDE,targetIds:[],choices:{firstX:x,firstY:y}});

function owned(actor:Combatant|undefined,g:GroundGeometry|undefined):(Trail&{dealt:string})|undefined{
 const root=actor&&g&&ownedEnemyPlacement(actor,g.encounter)?.compendiumId,trail=root?compiledTrails.get(root):undefined;
 if(!actor||!g||!trail||actor.abilities?.filter(a=>a.name===trail.name&&a.actions===2).length!==1)return;
 const template=projectEnemyTemplate(actor,g.encounter)?.template;
 return {...trail,dealt:template?trailFormulas(trail)[template]:trail.formula};
}
type Move=Extract<GroundPlan,{route:'resolver'}>;
type Saved={kind:'trail-stride-v1';activity:ReturnType<typeof createActivity>;to:{x:number;y:number};path?:string[];move?:Move;child?:{id:string;continuation:Json}};
const program={id:TRAIL_STRIDE,mapTiming:'sequential' as const,steps:[{actionId:'basic:stride',optional:true}]};
function plan(state:readonly Combatant[],actorId:string,x:number,y:number,g:GroundGeometry|undefined):Move|string{
 const a=state.find(c=>c.id===actorId);
 if(!a||a.side!=='enemy'||!g?.strike||g.strike.turnOwnerId!==a.id||a.defeated||a.currentHp<=0||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Requires its own turn';
 if(!owned(a,g))return 'Does not leave a trail';
 const move=planGroundMovement(state,a.id,'stride',x,y,g);
 return move.route!=='resolver'?move.reason:move.path.length<2?'It must leave its square':move;
}
/** Every square its space covered and then left, up to where it stopped. */
function exited(actor:Combatant,path:readonly string[]):{x:number;y:number}[]{
 const end=path.lastIndexOf(tileKey(actor.x,actor.y)),cells=new Map<string,{x:number;y:number}>();
 for(let i=1;i<=end;i++){
  const at=(key:string)=>{const [x,y]=key.split(',').map(Number);return footprintCells({...actor,x,y});};
  const next=new Set(at(path[i]).map(c=>tileKey(c.x,c.y)));
  for(const c of at(path[i-1]))if(!next.has(tileKey(c.x,c.y)))cells.set(tileKey(c.x,c.y),{x:c.x,y:c.y});
 }
 return [...cells.values()];
}
function trailGrant(state:readonly Combatant[],actor:Combatant,path:readonly string[],id:string,g:GroundGeometry):TemporaryTerrainGrant|undefined{
 const trail=owned(actor,g);
 if(!trail||!g.strike||actor.defeated)return;
 // A square burns once, however often the creature crosses it.
 const burning=new Set(state.flatMap(c=>c.temporaryTerrain??[]).filter(t=>t.sourceId===trail.sourceId).flatMap(t=>t.cells.map(c=>tileKey(c.x,c.y))));
 const cells=exited(actor,path).filter(c=>!burning.has(tileKey(c.x,c.y))&&g.tileMap.get(tileKey(c.x,c.y))?.terrain!=='wall');
 if(!cells.length)return;
 return bindTemporaryTerrain({anchor:'cast-area',difficult:false,damage:{formula:trail.dealt,type:trail.damageType,trigger:'enter-square-or-start-turn'},duration:{value:trail.rounds,unit:'round'}},{id:JSON.stringify([id,'trail']),sourceId:trail.sourceId,...(trail.traits.length?{sourceTraits:trail.traits}:{})},g.encounter,g.tileMap,cells,
  {originId:actor.id,recipientId:actor.id,clock:{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.strike.turnOwnerId!,phase:'during-turn',turnCapOnly:true}});
}
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
/** A receipt replays only what the creature's own walk would leave. */
export function applyTrailLaid(state:Readonly<Combatant[]>,change:StateChange,g:GroundGeometry):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),{path,rootId,laidGround}=change.data;
 if(!actor||!Array.isArray(path)||!path.every((k):k is string=>typeof k==='string')||typeof rootId!=='string')throw Error('Invalid trail');
 const grant=trailGrant(state,actor,path,rootId,g);
 if(!grant||!equalJson(json(grant),laidGround))throw Error('Trail differs from its receipt');
 return grantCombatTerrain(state,g.encounter,grant);
}
export function createTrailStrideHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,stride:ActionDefinition):EffectHandler<Combatant[]>{
 const select=(i:EffectInvocation)=>({x:Number(i.action.context.facts['activity.firstX']??NaN),y:Number(i.action.context.facts['activity.firstY']??NaN)});
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{const to=select(i),p=plan(state,i.action.context.actorId,to.x,to.y,g);return typeof p==='string'?[{code:'unsupported-trail',ruleId:TRAIL_STRIDE,message:p,source:trailStrideDefinition.source}]:[];};
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,actorId=i.action.context.actorId;
  if(!parent||!g?.strike||parent.actionId!==TRAIL_STRIDE||saved.activity.instanceId!==parent.id||!equalJson(json(saved.activity.plan),json(program))||!equalJson(json(select(i)),json(saved.to)))throw Error('Invalid trail continuation');
  const child=(id:string)=>activityChildInvocation(parent,id,stride,movementChildFacts(saved.move!));
  return runSequentialActivity(state,saved,{mutate,
   prepare(working){
    const move=plan(working,actorId,saved.to.x,saved.to.y,g);
    if(typeof move==='string')return 'interrupt';
    saved.move=move;saved.path=[...move.path];return 'ready';
   },
   begin:(working,_saved,_index,id,rng)=>movement.begin(working,child(id),rng),
   resume(working,_saved,_index,id,continuation,decision,rng){if(!saved.move)throw Error('Missing active Stride plan');return movement.resume!(working,child(id),continuation,decision,rng);},
   finished(){delete saved.move;},
   finalize(working){
    const actor=working.find(c=>c.id===actorId),trail=owned(actor,g),grant=actor&&saved.path&&trailGrant(working,actor,saved.path,parent.rootId,g);
    return grant&&trail?{changes:[{id:parent.id+':trail',type:TRAIL_LAID,entityId:actorId,source:{id:trail.sourceId,kind:'creature',name:trail.name},data:{rootId:parent.rootId,path:saved.path!,laidGround:json(grant)}}]}:{};
   }},random,response);
 }
 return {type:'activity.trail-stride',validate,
  begin(state,i,random){
   if(validate(state,i).length)throw Error('Trail unavailable');
   return run(state,i,{kind:'trail-stride-v1',activity:createActivity(program,i.action.context.instance!.id),to:select(i)},random);
  },
  resume(state,i,value,decision,random){
   const saved=structuredClone(value) as unknown as Saved;
   if(saved?.kind!=='trail-stride-v1')throw Error('Invalid trail continuation');
   return run(state,i,saved,random,decision);
  }};
}
/** Its opening move when one Stride brings a foe within reach: the way there
 * that leaves the most fire beside its foes. */
export function chooseTrailStride(actor:Combatant,state:readonly Combatant[],foes:readonly Combatant[],g:GroundGeometry|undefined):{x:number;y:number}|undefined{
 if(!g?.strike||actor.actionsRemaining<3||actor.attacksThisTurn||!owned(actor,g))return;
 const reach=Math.max(0,...actor.weapons.filter(w=>!w.isRanged).map(w=>meleeReachFt(actor,w))),near=(x:number,y:number)=>foes.some(f=>withinCreatureReach({...actor,x,y,zFt:getTileElevationFt(x,y,g.tileMap)},f,reach)&&!checkCreatureLine({...actor,x,y,zFt:getTileElevationFt(x,y,g.tileMap)},f,g.tileMap).blocked);
 if(!reach||near(actor.x,actor.y))return;
 const cells=[...computeReachableCells(actor,g.encounter,g.tileMap,[...state],'stride').keys()].map(k=>k.split(',').map(Number) as [number,number]).filter(([x,y])=>near(x,y))
  .sort((a,b)=>creatureDistanceFt(actor,{...actor,x:b[0],y:b[1]})-creatureDistanceFt(actor,{...actor,x:a[0],y:a[1]})).slice(0,12);
 let best:{x:number;y:number;worth:number}|undefined;
 for(const [x,y] of cells){
  const move=plan(state,actor.id,x,y,g);
  if(typeof move==='string')continue;
  const worth=exited({...actor,x,y},move.path).filter(c=>foes.some(f=>creatureDistanceFt(f,{...c,zFt:f.zFt,size:'Medium'})<=5)).length;
  if(!best||worth>best.worth)best={x,y,worth};
 }
 return best&&{x:best.x,y:best.y};
}
