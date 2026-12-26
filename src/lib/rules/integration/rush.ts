import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision,RuleEvent,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {equalJson} from '../core/predicates';
import {templateDC} from '../core/creatureTemplate';
import {createActivity} from '../resolution/activities.mjs';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {projectEnemyTemplate} from '../../pf2eRules';
import {compiledRushes,type Rush} from '../imports/compiledCreatureStrikes';
import {creatureRevision,publishedRoot} from '../imports/creatureRevision';
import {cannotAct} from '../combat/conditionState';
import {checkCreatureLine} from '../combat/visibility';
import {creatureDistanceFt,getTileElevationFt,tileKey} from '../combat/gridGeometry';
import {computeReachableCells} from '../combat/reachability';
import {abilityResourceIssue,spendAbilityResource,type AbilityFrequency} from './abilityResources';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {settleAuraContact,type AuraContact} from './creatureSaveAuras';
import {planGroundMovement,projectGroundMove,type GroundGeometry,type GroundPlan} from './groundMovement';
import {runSequentialActivity} from './sequentialActivity';

/** Up to double its Speed in a straight line without reactions, and a save for
 * every creature it was adjacent to on the way, its own allies included.
 *
 * Rulings: "a straight line" is one of the eight directions of the grid. The
 * saves come once the movement is over, for each creature once. */
export const RUSH='activity:rush',RUSHED='creature.rushed';
const source={id:RUSH,kind:'creature' as const,name:'Rush'};
export const rushDefinition:ActionDefinition={id:RUSH,source,automation:'automated',traits:{action:[]},costs:[{id:RUSH+':cost',resource:'actions',amount:2}],target:{min:0,max:0,kind:'self'},effects:[{id:RUSH+':resolve',type:'activity.rush',data:{}}]};
type Point={x:number;y:number};
export const rushRequest=(id:string,actorId:string,x:number,y:number):ActionRequest=>({id,actorId,actionId:RUSH,targetIds:[],choices:{firstX:x,firstY:y}});
type Move=Extract<GroundPlan,{route:'resolver'}>;
type Saved={kind:'rush-v1';activity:ReturnType<typeof createActivity>;to:Point;path:string[];move?:Move;child?:{id:string;continuation:Json}};
// Double its Speed is two Strides end to end.
const program={id:RUSH,mapTiming:'sequential' as const,steps:[{actionId:'basic:stride',optional:true},{actionId:'basic:stride',optional:true}]};
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;

function owned(actor:Combatant|undefined):Rush|undefined{
 const rush=actor&&compiledRushes.get(publishedRoot(actor)??'');
 return rush&&actor!.abilities?.filter(a=>a.name===rush.name&&a.actions===2).length===1?rush:undefined;
}
const cooldown=(rush:Rush):AbilityFrequency=>({kind:'recharge',clock:'round',delay:{kind:'die',sides:rush.recharge as 4}});
/** The squares of the straight way to a point, or none. */
function straight(from:Point,to:Point):string[]|undefined{
 const dx=to.x-from.x,dy=to.y-from.y,n=Math.max(Math.abs(dx),Math.abs(dy));
 if(!Number.isSafeInteger(n)||!n||dx&&dy&&Math.abs(dx)!==Math.abs(dy))return;
 return Array.from({length:n+1},(_,i)=>tileKey(from.x+Math.sign(dx)*i,from.y+Math.sign(dy)*i));
}
const place=(key:string):Point=>{const [x,y]=key.split(',').map(Number);return {x,y};};
const stride=(state:readonly Combatant[],actorId:string,path:readonly string[],g:GroundGeometry)=>{
 const {x,y}=place(path.at(-1)!),move=planGroundMovement(state,actorId,'stride',x,y,g,path,false,false,5,true);
 return move.route==='resolver'?move:undefined;
};
/** As far along the line as one Stride goes. */
function leg(state:readonly Combatant[],actorId:string,line:readonly string[],g:GroundGeometry):Move|undefined{
 const a=state.find(c=>c.id===actorId)!,at=line.indexOf(tileKey(a.x,a.y));
 if(at<0)return;
 for(let end=Math.min(line.length,at+1+Math.floor(a.speedFt/5)+4);end>at+1;end--){
  const move=stride(state,actorId,line.slice(at,end),g);
  if(move)return move;
 }
}
function issue(state:readonly Combatant[],actorId:string,to:Point,g:GroundGeometry|undefined):string|undefined{
 const a=state.find(c=>c.id===actorId),rush=owned(a);
 if(!a||!rush)return 'It has no such rush';
 if(!g?.strike||g.strike.turnOwnerId!==a.id||g.strike.regeneration?.grants.length||cannotAct(a)||a.defeated||a.currentHp<=0||a.conditions.some(c=>['Confused','Fleeing','Controlled','Flying'].includes(c.name)))return 'Requires its own turn on the ground';
 const used=abilityResourceIssue(a.abilityResources,a.id,rush.sourceId,cooldown(rush),{encounterId:g.encounter.id,round:g.strike.round});
 if(used)return used;
 const line=straight(a,to);
 if(!line)return 'Not a straight line';
 const first=leg(state,a.id,line,g);
 if(!first)return 'The way is not free';
 if(first.path.at(-1)===line.at(-1))return;
 const second=leg(projectGroundMove(state,a.id,first,g),a.id,line,g);
 return second?.path.at(-1)===line.at(-1)?undefined:'Farther than double its Speed';
}
/** Whoever stood beside the way it really went, nearest its start first. */
function beside(state:readonly Combatant[],actor:Combatant,path:readonly string[],g:GroundGeometry):Combatant[]{
 const walked=path.slice(0,path.lastIndexOf(tileKey(actor.x,actor.y))+1).map(k=>{const p=place(k);return {...actor,...p,zFt:getTileElevationFt(p.x,p.y,g.tileMap)};});
 const met=(c:Combatant)=>walked.findIndex(at=>creatureDistanceFt(at,c)<=5&&!checkCreatureLine(at,c,g.tileMap).blocked);
 return state.filter(c=>c.id!==actor.id&&!c.defeated&&!c.mergedFamiliar&&(c.currentHp>0||c.side==='pc')).map(c=>({c,at:met(c)})).filter(x=>x.at>=0).sort((a,b)=>a.at-b.at||(a.c.id<b.c.id?-1:1)).map(x=>x.c);
}
function settle(state:readonly Combatant[],actorId:string,path:readonly string[],id:string,g:GroundGeometry,roll:DieRoller){
 const strike=g.strike!,actor=state.find(c=>c.id===actorId)!,rush=owned(actor)!,delay=roll(rush.recharge);
 let working=state.map(c=>c.id===actorId?{...c,abilityResources:spendAbilityResource(c.abilityResources,c.id,rush.sourceId,cooldown(rush),{encounterId:g.encounter.id,round:strike.round},delay)}:c);
 const saves:{targetId:string;facts:RuleEvent['data']}[]=[],template=projectEnemyTemplate(actor,g.encounter)?.template??'none';
 const aura:AuraContact['aura']={aura:{id:rush.sourceId},id:rush.sourceId,source:{id:rush.sourceId,kind:'creature',name:rush.name,origin:publishedRoot(actor)!},revision:creatureRevision,fingerprint:rush.sourceId,creatureId:actor.sourceEnemyId!,nativeAbility:actor.abilities!.find(a=>a.name===rush.name)!,review:'complete',
  frequency:'unlimited',actions:2,traits:[...rush.traits],save:rush.save,dc:templateDC(template,rush.dc),magical:rush.traits.some(t=>['arcane','divine','occult','primal','magical'].includes(t)),damage:[],outcomes:rush.outcomes,target:{kind:'area',shape:'emanation',rangeFt:5,sizeFt:5,includeOrigin:false}};
 for(const c of actor.defeated?[]:beside(working,actor,path,g)){
  const result=settleAuraContact(working,{ownerId:actorId,recipientId:c.id,aura},strike,id+':'+c.id,roll);
  working=result.state;saves.push({targetId:c.id,facts:result.facts.save});
 }
 return {state:working,saves};
}
export function applyRushed(state:readonly Combatant[],change:StateChange,g:GroundGeometry):Combatant[]{
 const {path,dice,degrees}=change.data;
 if(change.source.id!==RUSH||!Array.isArray(path)||!path.every((k):k is string=>typeof k==='string')||!Array.isArray(dice)||!g.strike||!owned(state.find(c=>c.id===change.entityId)))throw Error('Invalid rush receipt');
 const tape=[...dice] as {sides:number;value:number}[],result=settle(state,change.entityId,path,change.id,g,sides=>{const d=tape.shift();if(d?.sides!==sides)throw Error('Missing rush die');return checkedDie(()=>d.value,sides);});
 if(tape.length||!equalJson(json(result.saves.map(s=>[s.targetId,s.facts.degree])),degrees as Json))throw Error('Rush differs from its receipt');
 return result.state;
}
export function createRushHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,strideAction:ActionDefinition):EffectHandler<Combatant[]>{
 const select=(i:EffectInvocation):Point=>({x:Number(i.action.context.facts['activity.firstX']??NaN),y:Number(i.action.context.facts['activity.firstY']??NaN)});
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{const message=issue(state,i.action.context.actorId,select(i),g);return message?[{code:'rush-unavailable',ruleId:RUSH,message,source}]:[];};
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,actorId=i.action.context.actorId;
  if(!parent||!g?.strike||parent.actionId!==RUSH||saved.activity.instanceId!==parent.id||!equalJson(json(saved.activity.plan),json(program))||!equalJson(json(select(i)),json(saved.to)))throw Error('Invalid rush continuation');
  const child=(id:string)=>activityChildInvocation(parent,id,strideAction,movementChildFacts(saved.move!));
  return runSequentialActivity(state,saved,{mutate,
   prepare(working){
    const a=working.find(c=>c.id===actorId)!;
    if(a.x===saved.to.x&&a.y===saved.to.y)return 'skip';
    const move=leg(working,actorId,saved.path,g);
    if(!move)return 'interrupt';
    saved.move=move;return 'ready';
   },
   begin:(working,_saved,_index,id,rng)=>movement.begin(working,child(id),rng),
   resume(working,_saved,_index,id,continuation,decision,rng){if(!saved.move)throw Error('Missing active Stride plan');return movement.resume!(working,child(id),continuation,decision,rng);},
   finished(){delete saved.move;},
   finalize(working){
    const id=parent.id+':rush',dice:{sides:number;value:number}[]=[],live=dieRollerFromRandom(random),r=settle(working,actorId,saved.path,id,g,sides=>{const value=live(sides);dice.push({sides,value});return value;});
    return {changes:[{id,type:RUSHED,entityId:actorId,source,data:{path:saved.path,dice,degrees:json(r.saves.map(s=>[s.targetId,s.facts.degree]))}}],
     events:r.saves.map(s=>({id:id+':'+s.targetId+':save',type:'check.degree' as const,transactionId:parent.rootId,actorId,actionId:RUSH,targetIds:[s.targetId],data:s.facts}))};
   }},random,response);
 }
 return {type:'activity.rush',validate,
  begin(state,i,random){
   if(validate(state,i).length)throw Error('Rush unavailable');
   const to=select(i),a=state.find(c=>c.id===i.action.context.actorId)!;
   return run(state,i,{kind:'rush-v1',activity:createActivity(program,i.action.context.instance!.id),to,path:straight(a,to)!},random);
  },
  resume(state,i,value,decision,random){
   const saved=structuredClone(value) as unknown as Saved;
   if(saved?.kind!=='rush-v1')throw Error('Invalid rush continuation');
   return run(state,i,saved,random,decision);
  }};
}
/** Its way to a foe that no single Stride reaches, or past at least three foes
 * with an action left to Strike. It spares its allies when it can. */
export function chooseRush(actor:Combatant,state:readonly Combatant[],foes:readonly Combatant[],g:GroundGeometry|undefined):Point|undefined{
 if(!g?.strike||actor.actionsRemaining<2||actor.attacksThisTurn||!owned(actor))return;
 const near=(p:Point,c:Combatant)=>{const at={...actor,...p,zFt:getTileElevationFt(p.x,p.y,g.tileMap)};return creatureDistanceFt(at,c)<=5&&!checkCreatureLine(at,c,g.tileMap).blocked;};
 if(foes.some(f=>near(actor,f)))return;
 const reached=[...computeReachableCells(actor,g.encounter,g.tileMap,[...state],'stride').keys()].some(k=>foes.some(f=>near(place(k),f)));
 const reach=2*Math.ceil(actor.speedFt/5);
 let best:{to:Point;worth:number}|undefined;
 for(const [dx,dy] of [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]])for(let n=reach;n>0;n--){
  const to={x:actor.x+dx*n,y:actor.y+dy*n};
  if(!foes.some(f=>near(to,f)))continue;
  const met=beside(state,{...actor,...to},straight(actor,to)!,g),hostile=met.filter(c=>foes.some(f=>f.id===c.id)).length,worth=hostile-(met.length-hostile);
  if(worth<=(best?.worth??0)||reached&&(hostile<3||actor.actionsRemaining<3)||issue(state,actor.id,to,g))continue;
  best={to,worth};
 }
 return best?.to;
}
