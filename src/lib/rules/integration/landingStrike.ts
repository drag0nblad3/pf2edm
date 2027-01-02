import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionInstance,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision,StateChange} from '../core/contracts';
import type {PreparedAction} from '../core/actionResolver';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import type {InnateCastBinding} from './rootInnateCastStart';
import {equalJson} from '../core/predicates';
import {createActivity} from '../resolution/activities.mjs';
import {bindPublishedLanding} from './publishedStrikeSeries';
import {applyNonTraversalPlacement} from '../combat/legacyBoardMovement';
import {canPlaceFootprint,getPf2eDistanceFt,getTileElevationFt,withinCreatureReach,isNear} from '../combat/gridGeometry';
import {computeReachableCells} from '../combat/reachability';
import {meleeReachFt} from '../combat/sizeEffects';
import {innateTeleportCounter,innateTeleportIssue,innateTeleportSpell,innateTeleportStock} from './astralBlink';
import {spendAbilityResource} from './abilityResources';
import {castSince,noteCast} from './recentCasts';
import {burrowDestinations} from './burrowMovement';
import {strikePilotIssues,STRIKE} from './atomicStrike';
import {createStrikeWindows} from './strikeWindows';
import {runSequentialActivity} from './sequentialActivity';
import type {GroundGeometry} from './groundMovement';

/** It arrives somewhere without walking there and makes one melee Strike: by
 * a spell it casts, or by burrowing and leaping out of the ground.
 *
 * Rulings: it lands where the target is in reach. A leap out of the ground
 * draws no reactions, as surfacing does not. */
export const LANDING_STRIKE='activity:landing-strike',LANDING_POUNCE='activity:landing-pounce',LANDED='creature.landed';
const definition=(id:string,amount:number):ActionDefinition=>({id,source:{id,kind:'creature',name:'Land and Strike'},automation:'automated',traits:{action:[]},costs:[{id:id+':cost',resource:'actions',amount}],target:{min:1,max:1,kind:'creature'},effects:[{id:id+':resolve',type:LANDING_STRIKE,data:{}}]});
/** By a spell, for two actions, and out of the ground, for three. */
export const landingStrikeDefinition=definition(LANDING_STRIKE,2),landingPounceDefinition=definition(LANDING_POUNCE,3);
type Point={x:number;y:number};
export type LandingChoice=Point&{targetId:string;leap?:true};
export const landingRequest=(id:string,actorId:string,c:LandingChoice):ActionRequest=>({id,actorId,actionId:c.leap?LANDING_POUNCE:LANDING_STRIKE,targetIds:[c.targetId],choices:{firstX:c.x,firstY:c.y}});
type Saved={kind:'landing-strike-v1';activity:ReturnType<typeof createActivity>;choice:LandingChoice;child?:{id:string;continuation:Json}};
const program={id:LANDING_STRIKE,mapTiming:'sequential' as const,steps:[{actionId:LANDED},{actionId:STRIKE,optional:true}]};
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;

/** "A creature under an ongoing spell effect", as far as the board records one. */
const underSpell=(c:Combatant)=>!!c.compiledEffects?.groups.some(g=>g.sourceId.startsWith('spells:'))||c.conditions.some(k=>k.counteractTarget?.kind==='spell');
/** It lands beside such a creature, or beside one that cast a spell since its own last turn. */
const fed=(state:readonly Combatant[],a:Combatant,p:Point)=>state.some(c=>c.id!==a.id&&!c.defeated&&isNear({...a,...p},c,5)&&(underSpell(c)||castSince(c,a.id)));
/** Every place it can burst out of the ground: near enough to where it is or can burrow. */
function leapCells(state:readonly Combatant[],a:Combatant,feet:number,g:GroundGeometry):Point[]{
 const from=[{x:a.x,y:a.y},...burrowDestinations(state,a,g).filter(d=>!d.surface)],n=Math.floor(feet/5),seen=new Map<string,Point>();
 for(const f of from)for(let y=f.y-n;y<=f.y+n;y++)for(let x=f.x-n;x<=f.x+n;x++){
  const key=x+','+y;
  if(seen.has(key)||getPf2eDistanceFt(f.x,f.y,x,y)>feet||x<0||y<0||x>=g.encounter.gridWidth||y>=g.encounter.gridHeight)continue;
  if(canPlaceFootprint({...a,x,y,zFt:getTileElevationFt(x,y,g.tileMap),burrowDepthFt:undefined},g.encounter,g.tileMap,[...state]))seen.set(key,{x,y});
 }
 return [...seen.values()];
}
function landed(state:readonly Combatant[],a:Combatant,p:Point,g:GroundGeometry):Combatant[]{
 return applyNonTraversalPlacement(state,a.id,{x:p.x,y:p.y,zFt:getTileElevationFt(p.x,p.y,g.tileMap)}).map(c=>c.id===a.id?{...c,burrowDepthFt:undefined}:c);
}
function arrivalIssue(state:readonly Combatant[],actorId:string,p:Point,leap:boolean,g:GroundGeometry|undefined):string|undefined{
 const a=state.find(c=>c.id===actorId),rule=a&&g?.strike&&bindPublishedLanding(a,g.strike);
 if(!a||!rule||!g?.strike||g.strike.turnOwnerId!==a.id||(rule.mode==='leap')!==leap)return 'It has no such activity';
 if(a.defeated||a.currentHp<=0||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Requires its own turn';
 if(rule.mode==='teleport')return innateTeleportIssue(a,state,g.strike,p.x,p.y);
 return a.burrowDepthFt!==5?'It has to be burrowed':leapCells(state,a,rule.leapFt!,g).some(c=>c.x===p.x&&c.y===p.y)?undefined:'Out of reach of its leap';
}
function strikeIssue(state:readonly Combatant[],actorId:string,targetId:string,g:GroundGeometry):string|undefined{
 const a=state.find(c=>c.id===actorId),rule=a&&bindPublishedLanding(a,g.strike!);
 return rule?strikePilotIssues(state,actorId,targetId,rule.weaponId,g.strike!,'subordinate',0,false,STRIKE,true).join('; ')||undefined:'Strike unavailable';
}
export function landingIssue(state:readonly Combatant[],actorId:string,c:LandingChoice,g:GroundGeometry|undefined):string|undefined{
 const issue=arrivalIssue(state,actorId,c,!!c.leap,g);
 return issue??strikeIssue(landed(state,state.find(a=>a.id===actorId)!,c,g!),actorId,c.targetId,g!);
}
/** The spell of a landing by teleportation is cast like any other: reactions and disruption come first. */
export function landingCast(state:readonly Combatant[],action:PreparedAction,g:GroundGeometry):InnateCastBinding|undefined{
 const c=action.context,a=state.find(x=>x.id===c.actorId),stock=c.actionId===LANDING_STRIKE&&a?innateTeleportStock(a):undefined;
 return a&&stock&&{spell:innateTeleportSpell,stock,cast:innateTeleportCounter(a),ready:(working,prepared)=>!arrivalIssue(working,c.actorId,{x:Number(prepared.context.facts['activity.firstX']??NaN),y:Number(prepared.context.facts['activity.firstY']??NaN)},false,g)};
}
export function applyLanded(state:readonly Combatant[],change:StateChange,g:GroundGeometry):Combatant[]{
 const {x,y,leap,free}=change.data,p={x:Number(x),y:Number(y)},a=state.find(c=>c.id===change.entityId);
 if(!a||arrivalIssue(state,a.id,p,leap===true,g)||free!==(leap===true||fed(state,a,p)))throw Error('Landing differs from its receipt');
 const moved=landed(leap===true?state:noteCast(state,a.id),a,p,g),stock=free?undefined:innateTeleportStock(a)!;
 return stock?moved.map(c=>c.id===a.id?{...c,abilityResources:spendAbilityResource(c.abilityResources,c.id,stock.key,stock.frequency,{encounterId:g.encounter.id,round:g.strike!.round,nowSeconds:g.strike!.nowSeconds})}:c):moved;
}
export function createLandingStrikeHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const windows=g?.strike?createStrikeWindows(g.strike):undefined;
 const select=(i:EffectInvocation):LandingChoice=>({x:Number(i.action.context.facts['activity.firstX']??NaN),y:Number(i.action.context.facts['activity.firstY']??NaN),targetId:i.action.context.targetIds[0],...(i.action.definition.id===LANDING_POUNCE?{leap:true as const}:{})});
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{const message=landingIssue(state,i.action.context.actorId,select(i),g);return message?[{code:'landing-unavailable',ruleId:i.action.definition.id,message,source:i.action.definition.source}]:[];};
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,actorId=i.action.context.actorId,s=saved.choice;
  if(!parent||!g?.strike||!windows||saved.activity.instanceId!==parent.id||!equalJson(json(saved.activity.plan),json(program))||!equalJson(json(select(i)),json(s)))throw Error('Invalid landing continuation');
  // A critical hit that is more than a hit follows the whole Strike.
  const withRider=(working:readonly Combatant[],id:string,r:EventResolution):EventResolution=>{
   const rule=bindPublishedLanding(working.find(c=>c.id===actorId)!,g.strike!);
   if(!rule?.critical||r.status!=='continue'||!r.events.some(e=>e.type==='check.after'&&e.data.kind==='attack'&&e.data.degree==='criticalSuccess'))return r;
   return {...r,changes:[...r.changes,{id:id+':critical',type:'strike.condition',entityId:s.targetId,source:i.action.definition.source,data:{condition:{name:rule.critical}}}]};
  };
  return runSequentialActivity(state,saved,{mutate,
   prepare:(working,_saved,index)=>index===0?arrivalIssue(working,actorId,s,!!s.leap,g)?'interrupt':'ready':strikeIssue(working,actorId,s.targetId,g)?'skip':'ready',
   begin(working,_saved,index,id,rng){
    const a=working.find(c=>c.id===actorId)!;
    if(index===0){
     const rule=bindPublishedLanding(a,g.strike!)!;
     return {status:'continue',events:[],trace:[],changes:[{id:id+':landed',type:LANDED,entityId:actorId,source:{id:rule.sourceId,kind:'creature',name:rule.name},data:{x:s.x,y:s.y,fromX:a.x,fromY:a.y,leap:!!s.leap,free:!!s.leap||fed(working,a,s)}}]};
    }
    const child:ActionInstance={id,rootId:parent.rootId,parentId:parent.id,actorId,actionId:STRIKE,mode:'subordinate'};
    return withRider(working,id,windows.begin(working,i.action,{instance:child,targetId:s.targetId,weaponId:bindPublishedLanding(a,g.strike!)!.weaponId,activity:{map:a.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},rng));
   },
   resume:(working,_saved,_index,id,continuation,decision,rng)=>withRider(working,id,windows.resume(working,i.action,continuation,decision,rng)),
  },random,response);
 }
 return {type:LANDING_STRIKE,validate,
  begin(state,i,random){
   if(validate(state,i).length)throw Error('Landing unavailable');
   return run(state,i,{kind:'landing-strike-v1',activity:createActivity(program,i.action.context.instance!.id),choice:select(i)},random);
  },
  resume(state,i,value,decision,random){
   const saved=structuredClone(value) as unknown as Saved;
   if(saved?.kind!=='landing-strike-v1')throw Error('Invalid landing continuation');
   return run(state,i,saved,random,decision);
  }};
}
/** Out of the ground whenever it is in it. By a spell only at a foe that no
 * Stride brings within reach, and rather beside one whose spells feed it. */
export function chooseLanding(actor:Combatant,state:readonly Combatant[],foes:readonly Combatant[],g:GroundGeometry|undefined):LandingChoice|undefined{
 const rule=g?.strike&&bindPublishedLanding(actor,g.strike),weapon=actor.weapons.find(w=>w.id===rule?.weaponId);
 if(!g?.strike||!rule||!weapon||actor.actionsRemaining<(rule.mode==='leap'?3:2)||actor.attacksThisTurn)return;
 const reach=meleeReachFt(actor,weapon),leap=rule.mode==='leap',near=(p:Point,f:Combatant)=>withinCreatureReach({...actor,...p,zFt:getTileElevationFt(p.x,p.y,g.tileMap),burrowDepthFt:undefined},f,reach);
 let cells:Point[];
 if(leap){if(actor.burrowDepthFt!==5)return;cells=leapCells(state,actor,rule.leapFt!,g);}
 else{
  const walks=[{x:actor.x,y:actor.y},...[...computeReachableCells(actor,g.encounter,g.tileMap,[...state],'stride').keys()].map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};})];
  if(!innateTeleportStock(actor)||walks.some(p=>foes.some(f=>near(p,f))))return;
  const n=Math.ceil(reach/5)+1;
  cells=foes.flatMap(f=>Array.from({length:(2*n+3)**2},(_,i)=>({x:f.x-n-1+i%(2*n+3),y:f.y-n-1+Math.floor(i/(2*n+3))})));
 }
 const ranked=cells.flatMap(p=>foes.filter(f=>near(p,f)).slice(0,1).map(f=>({p,f,free:fed(state,actor,p),away:getPf2eDistanceFt(actor.x,actor.y,p.x,p.y)}))).sort((a,b)=>Number(b.free)-Number(a.free)||a.away-b.away);
 for(const {p,f} of ranked){const c:LandingChoice={...p,targetId:f.id,...(leap?{leap:true as const}:{})};if(!landingIssue(state,actor.id,c,g))return c;}
}
