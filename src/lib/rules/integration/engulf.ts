import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision,RuleEvent,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {equalJson} from '../core/predicates';
import {templateDC} from '../core/creatureTemplate';
import {createActivity} from '../resolution/activities.mjs';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {cannotAct} from '../combat/conditionState';
import {resolveRolledEffectSave} from '../combat/statistics';
import {checkCreatureLine} from '../combat/visibility';
import {creatureDistanceFt,normalizeCreatureSize} from '../combat/gridGeometry';
import {computeReachableCells,movementAllowanceFt} from '../combat/reachability';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {planGroundMovement,type GroundGeometry,type GroundPlan} from './groundMovement';
import {runSequentialActivity} from './sequentialActivity';
import {applyCombatDamage} from './combatDamage';
import {canContain,containmentDamage,enterContainment} from './internalContainment';
import {reconcileAquaticBreath} from './aquaticBreath';
import {publishedEngulf} from './publishedSwallowWhole';

/** Engulf (Monster Core): the creature Strides up to double its Speed and takes
 * in a creature it moves over.
 *
 * Rulings: it goes to one creature and ends its movement in front of it. What
 * is left of its movement takes it over others beside it there, 5 feet for
 * each, while it has room. A creature that succeeds is pushed aside, so it
 * stays where it is; one that fails is pulled in there. */
export const ENGULF='activity:engulf',ENGULFED='creature.engulfed';
const source={id:ENGULF,kind:'creature' as const,name:'Engulf'};
export const engulfDefinition:ActionDefinition={id:ENGULF,source,automation:'automated',traits:{action:[]},costs:[{id:ENGULF+':cost',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},effects:[{id:ENGULF+':resolve',type:'activity.engulf',data:{}}]};
type Point={x:number;y:number};
export type EngulfChoice={targetId:string;/** Up to two Strides; none when it is already there. */stops:readonly Point[]};
export function engulfRequest(id:string,actorId:string,{targetId,stops}:EngulfChoice):ActionRequest{
 const [a,b]=stops;
 return {id,actorId,actionId:ENGULF,targetIds:[targetId],choices:{...(a?{firstX:a.x,firstY:a.y}:{}),...(b?{secondX:b.x,secondY:b.y}:{})}};
}
type Move=Extract<GroundPlan,{route:'resolver'}>;
type Saved={kind:'engulf-v1';activity:ReturnType<typeof createActivity>;choice:{targetId:string;stops:Point[]};/** Feet it has moved. */moved:number;move?:Move;child?:{id:string;continuation:Json}};
const program={id:ENGULF,mapTiming:'sequential' as const,steps:[{actionId:'basic:stride',optional:true},{actionId:'basic:stride',optional:true}]};
/** A hold as it would be the moment it is pulled in, whoever held it before. */
const gripped=(state:readonly Combatant[],actorId:string,targetId:string):{state:Combatant[];hold:ConditionInstance}=>{
 const hold:ConditionInstance={name:'Grabbed',sourceId:actorId};
 return {hold,state:state.map(c=>c.id===targetId?{...c,conditions:[...c.conditions.filter(k=>k.name!=='Grabbed'&&k.name!=='Restrained'),hold]}:c)};
};
function pullable(state:readonly Combatant[],actorId:string,targetId:string):boolean{
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId),policy=actor&&publishedEngulf(actor);
 if(!actor||!target||!policy||actor.side===target.side||target.regenerationState||actor.regenerationState||target.aquaticBreathing!==undefined&&target.aquaticBreathing!=='air')return false;
 const held=gripped(state,actorId,targetId);
 return canContain(held.state,actor,held.state.find(c=>c.id===targetId)!,held.hold,{...policy,maxSize:normalizeCreatureSize(actor.size)??'Medium'});
}
const beside=(a:Combatant,t:Combatant,g:GroundGeometry)=>creatureDistanceFt(a,t)<=5&&!checkCreatureLine(a,t,g.tileMap).blocked;
function issue(state:readonly Combatant[],actorId:string,choice:EngulfChoice,g:GroundGeometry|undefined):string|undefined{
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===choice.targetId);
 if(!a||!t||a.side!=='enemy'||!g?.strike||g.strike.turnOwnerId!==a.id||g.strike.regeneration?.grants.length||cannotAct(a)||a.currentHp<=0||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Requires its own turn';
 if(choice.stops.some(p=>!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y))||choice.stops.length>2)return 'Invalid way to go';
 if(!pullable(state,a.id,t.id))return 'It cannot take in that creature';
 let at=a;
 for(const [i,p] of choice.stops.entries()){
  if(i===0){const move=planGroundMovement(state,a.id,'stride',p.x,p.y,g);if(move.route!=='resolver')return move.reason;if(move.path.length<2)return 'It must leave its square';}
  at={...at,x:p.x,y:p.y};
 }
 return creatureDistanceFt(at,t)<=5?undefined:'It does not reach that creature';
}
type Caught={targetId:string;natural:number;total:number;dc:number;degree:DegreeOfSuccess;damage:number;type:string};
function take(state:readonly Combatant[],actorId:string,targetId:string,g:GroundGeometry,roll:DieRoller):{state:Combatant[];caught:Caught}|undefined{
 const actor=state.find(c=>c.id===actorId)!,target=state.find(c=>c.id===targetId)!,policy=publishedEngulf(actor);
 if(!policy||actor.defeated||actor.currentHp<=0||target.defeated||!beside(actor,target,g)||!pullable(state,actorId,targetId))return;
 const dc=templateDC(actor.effectiveCreatureTemplate??'none',policy.save),helpless=cannotAct(target),natural=helpless?1:roll(20);
 const check=resolveRolledEffectSave(target,'reflex',natural,dc,[],[],actor.traits,{damaging:true}),degree=helpless?'criticalFailure' as const:check.degree;
 const caught={targetId,natural,total:check.rollTotal,dc,degree,damage:0,type:policy.damage.type};
 if(degree==='success'||degree==='criticalSuccess')return {state:[...state],caught};
 const held=gripped(state,actorId,targetId),inside=enterContainment(held.state,actorId,targetId,held.hold,{...policy,maxSize:normalizeCreatureSize(actor.size)??'Medium'});
 if(!inside)throw Error('Engulf changed after its save');
 const breathed=inside.map(c=>c.id===targetId?reconcileAquaticBreath(c,g.tileMap):c),hurt=containmentDamage(breathed.find(c=>c.id===targetId)!,roll)!;
 const result=applyCombatDamage(breathed,{targetId,rawDamage:hurt.amount,damageType:hurt.type,extra:{attackerId:actorId}},g.strike!.turnOwnerId!,roll);
 return {state:result.state,caught:{...caught,damage:result.damage}};
}
/** The one it came for, then others beside it, each asked once. */
function settle(state:readonly Combatant[],actorId:string,targetId:string,moved:number,g:GroundGeometry,roll:DieRoller){
 const actor=state.find(c=>c.id===actorId)!,first=take(state,actorId,targetId,g,roll);
 if(!first)return;
 const caught=[first.caught];
 let working=first.state,left=2*movementAllowanceFt(actor,state,'stride',undefined,5,g.strike!.nowSeconds)-moved;
 const others=state.filter(c=>c.id!==targetId&&c.id!==actorId&&c.side!==actor.side).map(c=>c.id).sort();
 for(const id of others){
  if(left<5)break;
  const next=take(working,actorId,id,g,roll);
  if(!next)continue;
  working=next.state;caught.push(next.caught);left-=5;
 }
 return {state:working,caught};
}
const facts=(caught:readonly Caught[])=>caught.map(c=>[c.targetId,c.degree]);
export function applyEngulfed(state:readonly Combatant[],change:StateChange,g:GroundGeometry):Combatant[]{
 const {targetId,moved,dice,degrees}=change.data;
 if(change.source.id!==ENGULF||typeof targetId!=='string'||!Number.isSafeInteger(moved)||Number(moved)<0||!Array.isArray(dice))throw Error('Invalid Engulf receipt');
 const tape=[...dice] as {sides:number;value:number}[],result=settle(state,change.entityId,targetId,Number(moved),g,sides=>{const d=tape.shift();if(d?.sides!==sides)throw Error('Missing Engulf die');return checkedDie(()=>d.value,sides);});
 if(!result||tape.length||!equalJson(facts(result.caught) as Json,degrees))throw Error('Engulf differs from its receipt');
 return result.state;
}
export function createEngulfHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,stride:ActionDefinition):EffectHandler<Combatant[]>{
 const select=(i:EffectInvocation):Saved['choice']=>{
  const f=i.action.context.facts,at=(x:string,y:string)=>f['activity.'+x]===undefined?[]:[{x:Number(f['activity.'+x]),y:Number(f['activity.'+y]??NaN)}];
  return {targetId:i.action.context.targetIds[0],stops:[...at('firstX','firstY'),...at('secondX','secondY')]};
 };
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{const message=issue(state,i.action.context.actorId,select(i),g);return message?[{code:'engulf-unavailable',ruleId:ENGULF,message,source}]:[];};
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,actorId=i.action.context.actorId,{targetId,stops}=saved.choice;
  if(!parent||!g?.strike||parent.actionId!==ENGULF||saved.activity.instanceId!==parent.id||JSON.stringify(saved.activity.plan)!==JSON.stringify(program)&&!equalJson(JSON.parse(JSON.stringify(saved.activity.plan)) as Json,JSON.parse(JSON.stringify(program)) as Json)||JSON.stringify(select(i))!==JSON.stringify(saved.choice))throw Error('Invalid Engulf continuation');
  const child=(id:string)=>activityChildInvocation(parent,id,stride,movementChildFacts(saved.move!));
  return runSequentialActivity(state,saved,{mutate,
   prepare(working,_saved,index){
    const to=stops[index];
    if(!to)return 'skip';
    const move=planGroundMovement(working,actorId,'stride',to.x,to.y,g);
    if(move.route!=='resolver'||move.path.length<2)return 'interrupt';
    saved.move=move;saved.moved+=move.cost;return 'ready';
   },
   begin:(working,_saved,_index,id,rng)=>movement.begin(working,child(id),rng),
   resume(working,_saved,_index,id,continuation,decision,rng){if(!saved.move)throw Error('Missing active Stride plan');return movement.resume!(working,child(id),continuation,decision,rng);},
   finished(){delete saved.move;},
   finalize(working){
    const dice:{sides:number;value:number}[]=[],live=dieRollerFromRandom(random),r=settle(working,actorId,targetId,saved.moved,g,sides=>{const value=live(sides);dice.push({sides,value});return value;});
    if(!r)return {};
    const id=parent.id+':engulf',event=(c:Caught,suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:id+':'+c.targetId+suffix,type,transactionId:parent.rootId,actorId,actionId:ENGULF,targetIds:[c.targetId],data});
    return {changes:[{id,type:ENGULFED,entityId:actorId,source,data:{targetId,moved:saved.moved,dice,degrees:facts(r.caught) as Json}}],
     events:r.caught.flatMap(c=>[event(c,':save','check.degree',{label:'Engulf',degree:c.degree,natural:c.natural,total:c.total,dc:c.dc,saveType:'reflex'}),...(c.damage?[event(c,':damage','damage.after',{label:'Engulf',amount:c.damage,damageType:c.type})]:[])])};
   }},random,response);
 }
 return {type:'activity.engulf',validate,
  begin(state,i,random){
   if(validate(state,i).length)throw Error('Engulf unavailable');
   return run(state,i,{kind:'engulf-v1',activity:createActivity(program,i.action.context.instance!.id),choice:select(i),moved:0},random);
  },
  resume(state,i,value,decision,random){
   const saved=structuredClone(value) as unknown as Saved;
   if(saved?.kind!=='engulf-v1')throw Error('Invalid Engulf continuation');
   return run(state,i,saved,random,decision);
  }};
}
/** Its opening move while somebody still fits inside: the nearest such foe. */
export function chooseEngulf(actor:Combatant,state:readonly Combatant[],foes:readonly Combatant[],g:GroundGeometry|undefined):EngulfChoice|undefined{
 if(!g?.strike||actor.actionsRemaining<2||!publishedEngulf(actor))return;
 const prey=foes.filter(f=>pullable(state,actor.id,f.id)).sort((a,b)=>creatureDistanceFt(actor,a)-creatureDistanceFt(actor,b)),ok=(c:EngulfChoice)=>!issue(state,actor.id,c,g);
 const cells=(from:Combatant)=>[...computeReachableCells(from,g.encounter,g.tileMap,state.map(c=>c.id===from.id?from:c),'stride').keys()].map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};});
 const near=(t:Combatant,p:Point)=>beside({...actor,...p},t,g),gone=(p:Point)=>creatureDistanceFt(actor,{...actor,...p});
 for(const t of prey)if(beside(actor,t,g))return {targetId:t.id,stops:[]};
 const once=prey.length?cells(actor):[];
 for(const t of prey){
  const stop=once.filter(p=>near(t,p)).sort((a,b)=>gone(a)-gone(b)).find(p=>ok({targetId:t.id,stops:[p]}));
  if(stop)return {targetId:t.id,stops:[stop]};
 }
 for(const t of prey){
  // The first Stride ends as near as it can get.
  const first=[...once].filter(p=>p.x!==actor.x||p.y!==actor.y).sort((a,b)=>creatureDistanceFt({...actor,...a},t)-creatureDistanceFt({...actor,...b},t))[0];
  const second=first&&cells({...actor,...first}).filter(p=>near(t,p)).sort((a,b)=>creatureDistanceFt({...actor,...first},{...actor,...a})-creatureDistanceFt({...actor,...first},{...actor,...b}))[0];
  if(first&&second&&ok({targetId:t.id,stops:[first,second]}))return {targetId:t.id,stops:[first,second]};
 }
}
