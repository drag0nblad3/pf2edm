import type {Combatant,CombatEncounterData,GridTile,WeaponAttack} from '../../../types/pf2e';
import {CREATE_THRALL,createThrallPlacement,thrallProfile,validThrall,liveThrallSnapshot,storeThrallSnapshot,liveThrallCheckpointIssue,ownsCommandThrall,type ThrallSnapshot,type ThrallEntity,type CreateThrallRequest,type ThrallPlacement} from './thrallLifecycle';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {planGroundMovement} from './groundMovement';
import {cannotAct} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {multipleAttackPenalty} from '../resolution/checks';

export const COMMAND_THRALL='actions:Gja1hFvwLUVkcQC9';
const command=COMMAND_THRALL;
type Geometry={encounter:CombatEncounterData;tileMap:Map<string,GridTile>};
type CommandRequest={ownerId:string;turnOwnerId:string;thrallId:string;encounterId:string};
/** A temporary geometry/check projection, never an independent initiative
 * entry. Only the documented thrall stats are authoritative. Zero AC/saves
 * here are placeholders and must not be used as DCs or saving throw bonuses. */
export function thrallCombatProjection(t:ThrallEntity,owner:Combatant):Combatant|undefined{
 const p=thrallProfile(owner);
 if(!p||t.ownerId!==owner.id||!validThrall(t,t.encounterId))return;
 const weapon:WeaponAttack={id:t.id+':unarmed',name:'Thrall Strike',weaponCategory:'unarmed',group:'brawling',attackBonus:0,damageDice:p.damageDice,damageDie:6,damageBonus:0,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:['unarmed']};
 return {id:t.id,name:'Thrall',side:owner.side,level:-1,traits:p.traits,vision:'normal',x:t.x,y:t.y,zFt:t.zFt,size:t.size,maxHp:1,currentHp:1,tempHp:0,ac:0,speedFt:p.speedFt,perception:0,initiative:owner.initiative,
  saves:{fortitude:0,reflex:0,will:0},skills:{},weapons:[weapon],immunities:p.immunities,
  hasReactiveStrike:false,hasShieldBlock:false,hasNimbleDodge:false,hasChampionsReaction:false,hasBattleMedicine:false,hasGangUp:false,hasCatFall:false,hasBravery:false,battleMedicineUsedOn:[],sneakAttackDice:0,
  actionsRemaining:0,reactionAvailable:false,attacksThisTurn:0,conditions:t.prone?[{name:'Prone'}]:[],heroPoints:0,tokenColor:owner.tokenColor,subtitle:'Thrall',defeated:false,masterCombatantId:owner.id};
}
function commandContext(state:ThrallSnapshot,r:CommandRequest){
 const owner=state.combatants.find(c=>c.id===r.ownerId),selected=state.thralls.filter(t=>t.id===r.thrallId);
 if(!owner||owner.id!==r.turnOwnerId||cannotAct(owner)||selected.length!==1||selected[0].ownerId!==owner.id||
  !ownsCommandThrall(owner)||
  combatActionRestrictions(owner,{id:command,traits:['concentrate','necromancer','thrall']}).length||
  state.thralls.some(t=>!validThrall(t,r.encounterId)))return;
 const actor=thrallCombatProjection(selected[0],owner);
 if(!actor)return;
 const projections=state.thralls.map(t=>{
  const o=state.combatants.find(c=>c.id===t.ownerId);
  return o&&thrallCombatProjection(t,o);
 });
 if(projections.some(p=>!p))return;
 return {owner,actor,actors:[...state.combatants,...projections as Combatant[]],thrall:selected[0]};
}
type StrideRequest=CommandRequest&{x:number;y:number;path?:readonly string[];mode?:'crawl'};
/** Shared native ground route, no action economy on the temporary actor.
 * Routes needing hazards/fall/reaction settlement fail closed for now. */
function stride(state:ThrallSnapshot,g:Geometry,r:StrideRequest,paid:boolean){
 if(g.encounter.id!==r.encounterId)return;
 const ctx=commandContext(state,r);if(!ctx)return;
 const mode=r.mode??'stride';
 if(!!ctx.thrall.prone!==(mode==='crawl'))return;
 const route=planGroundMovement(ctx.actors,ctx.actor.id,mode,r.x,r.y,{encounter:g.encounter,tileMap:g.tileMap},r.path);
 if(route.route!=='resolver')return;
 const debit=paid?planCombatActionDebit(state.combatants,ctx.owner.id,1,0,'ordinary'):undefined;
 if(paid&&!debit)return;
 const combatants=debit?applyCombatActionDebit(state.combatants,debit):[...state.combatants];
 return {combatants,thralls:state.thralls.map(t=>t.id===ctx.thrall.id?{...t,x:route.x,y:route.y,zFt:route.zFt}:t),route};
}
export function planCommandThrallStride(state:ThrallSnapshot,g:Geometry,r:StrideRequest){return stride(state,g,r,true);}
/** Posture is stored on the owned token; ordinary condition projection and
 * stationary move reaction discovery remain the authorities. */
function posture(state:ThrallSnapshot,g:Geometry,r:CommandRequest&{posture:'drop-prone'|'stand'}){
 if(g.encounter.id!==r.encounterId)return;
 const ctx=commandContext(state,r);if(!ctx)return;
 const down=r.posture==='drop-prone';
 if(!!ctx.thrall.prone===down||combatActionRestrictions(ctx.actor,{id:r.posture,traits:['move']}).length)return;
 if(reactiveStrikeCandidates(ctx.actor,ctx.actor,ctx.actors,'stationary',(reactor,p)=>!checkCreatureLine(reactor,{...ctx.actor,...p},g.tileMap).blocked).length)return;
 return {combatants:[...state.combatants],thralls:state.thralls.map(t=>{
  if(t.id!==ctx.thrall.id)return t;
  if(down)return {...t,prone:true as const};
  const {prone:_prone,...standing}=t;return standing;
 })};
}
/** Create one thrall and immediately Command it to Stride as one activity.
 * A Puppeteer may optionally add a second uncommanded thrall. */
export function planCreateAndStrideThrall(state:ThrallSnapshot,g:Geometry,r:CreateThrallRequest,destination:{x:number;y:number;path?:readonly string[]},alreadyPaid=false){
 if(g.encounter.id!==r.clock.encounterId)return;
 const placed=createThrallPlacement(state,{gridWidth:g.encounter.gridWidth,gridHeight:g.encounter.gridHeight,tiles:g.tileMap},r,1,alreadyPaid);
 if(!placed)return;
 return stride(placed,g,{ownerId:r.ownerId,turnOwnerId:r.turnOwnerId,thrallId:placed.created[0].id,encounterId:r.clock.encounterId,...destination},false);
}
/** Strike intent uses the actual caster's occult class spell attack and MAP.
 * The common Strike executor still owns AC, concealment, reactions, damage
 * and commit; returning an intent does not spend resources or roll dice. */
export function planCommandThrallStrike(state:ThrallSnapshot,g:Geometry,r:CommandRequest&{targetId:string;damageType:string}){
 if(g.encounter.id!==r.encounterId)return;
 const ctx=commandContext(state,r);if(!ctx)return;
 const target=state.combatants.find(c=>c.id===r.targetId&&!c.defeated);
 const pools=ctx.owner.spellcasters?.filter(s=>s.castingSource==='class'&&s.tradition==='occult'&&s.ability==='int')??[];
 const profile=thrallProfile(ctx.owner)!;
 if(!target||(target.side==='enemy')===(ctx.owner.side==='enemy')||pools.length!==1||!Number.isFinite(pools[0].attackBonus)||
  !profile.damageTypes.includes(r.damageType)||!withinCreatureReach(ctx.actor,target,5)||checkCreatureLine(ctx.actor,target,g.tileMap,5,true).blocked||
  ctx.owner.finisherUsed||!Number.isSafeInteger(ctx.owner.attacksThisTurn)||ctx.owner.attacksThisTurn<0)return;
 const debit=planCombatActionDebit(state.combatants,ctx.owner.id,1,1,'ordinary');
 if(!debit)return;
 const map=multipleAttackPenalty({previousAttacks:ctx.owner.attacksThisTurn,onOwnTurn:true,agile:false});
 const weapon={...ctx.actor.weapons[0],attackBonus:pools[0].attackBonus,damageType:r.damageType};
 return {ownerId:ctx.owner.id,attacker:{...ctx.actor,weapons:[weapon]},weapon,targetId:target.id,map,debit};
}


import type {ActionDefinition,ActionRequest,Json,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {GroundGeometry} from './groundMovement';
import {isRecord} from '../core/predicates';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {computeReachableCells} from '../combat/reachability';

export const THRALL_EFFECT='entity.owned-thrall';
export const thrallActionDefinitions:ActionDefinition[]=[
 {id:CREATE_THRALL,source:{id:CREATE_THRALL,kind:'spell',name:'Create Thrall'},automation:'automated',traits:{action:['cantrip','concentrate','manipulate','necromancer','thrall'].map(id=>({id}))},costs:[{id:CREATE_THRALL+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:CREATE_THRALL+':placement',type:THRALL_EFFECT,data:{}}]},
 {id:COMMAND_THRALL,source:{id:COMMAND_THRALL,kind:'class',name:'Command a Thrall'},automation:'automated',traits:{action:['concentrate','necromancer','thrall'].map(id=>({id}))},costs:[{id:COMMAND_THRALL+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:COMMAND_THRALL+':stride',type:THRALL_EFFECT,data:{}}]}
];
export const thrallActionIds=thrallActionDefinitions.map(d=>d.id);
type ThrallChoice={placements:ThrallPlacement[];destination?:{x:number;y:number}}|{thrallId:string;destination:{x:number;y:number};mode?:'crawl'}|{thrallId:string;posture:'drop-prone'|'stand'};
const square=(v:unknown):v is {x:number;y:number}=>isRecord(v)&&Number.isSafeInteger(v.x)&&Number.isSafeInteger(v.y);
function readChoice(id:string,raw:unknown):ThrallChoice|undefined{
 if(!isRecord(raw))return;
 if(id===CREATE_THRALL&&Array.isArray(raw.placements)&&raw.placements.every(p=>square(p)&&isRecord(p)&&(p.size==='Small'||p.size==='Medium'))&&(raw.destination===undefined||square(raw.destination))){
  if(Object.keys(raw).some(k=>!['placements','destination'].includes(k)))return;
  return {placements:raw.placements.map(p=>({x:p.x,y:p.y,size:(p as ThrallPlacement).size} as ThrallPlacement)),...(raw.destination===undefined?{}:{destination:raw.destination as {x:number;y:number}})};
 }
 if(id===COMMAND_THRALL&&typeof raw.thrallId==='string'){
  if(square(raw.destination)&&(raw.mode===undefined||raw.mode==='crawl')&&Object.keys(raw).every(k=>['thrallId','destination','mode'].includes(k)))return {thrallId:raw.thrallId,destination:raw.destination,...(raw.mode==='crawl'?{mode:'crawl' as const}:{})};
  if((raw.posture==='drop-prone'||raw.posture==='stand')&&Object.keys(raw).every(k=>['thrallId','posture'].includes(k)))return {thrallId:raw.thrallId,posture:raw.posture};
 }
}
export function thrallActionRequest(id:string,actorId:string,actionId:string,choice:ThrallChoice):ActionRequest{
 return {id,actorId,actionId,targetIds:[],choices:{thrall:JSON.parse(JSON.stringify(choice)) as Json}};
}
/** The ActionResolver owns the single action debit. The underlying headless
 * planners still support their original standalone paid calls. This port
 * passes alreadyPaid only from the registered, cost-bearing activity. */
function nativeThrallPlan(state:readonly Combatant[],actorId:string,actionId:string,occurrenceId:string,choice:ThrallChoice,g?:GroundGeometry){
 const owner=state.find(c=>c.id===actorId),strike=g?.strike;
 if(!g||!strike||!owner||owner.id!==strike.turnOwnerId||!thrallProfile(owner)||liveThrallCheckpointIssue(state,g.encounter,g.tileMap))return;
 const snapshot=liveThrallSnapshot(state);
 if(actionId===CREATE_THRALL&&'placements' in choice){
  // The casting reaction window is not yet migrated for this entity effect.
  if(reactiveStrikeCandidates(owner,owner,state,'manipulate',(r,p)=>!checkCreatureLine(r,{...owner,...p},g.tileMap).blocked).length)return;
  const request={ownerId:actorId,turnOwnerId:strike.turnOwnerId,occurrenceId,placements:choice.placements,clock:{encounterId:g.encounter.id,round:strike.round}};
  return choice.destination?planCreateAndStrideThrall(snapshot,g,request,choice.destination,true):
   createThrallPlacement(snapshot,{gridWidth:g.encounter.gridWidth,gridHeight:g.encounter.gridHeight,tiles:g.tileMap},request,2,true);
 }
 if(actionId===COMMAND_THRALL&&'thrallId' in choice){
  const request={ownerId:actorId,turnOwnerId:strike.turnOwnerId,thrallId:choice.thrallId,encounterId:g.encounter.id};
  return 'posture' in choice?posture(snapshot,g,{...request,posture:choice.posture}):stride(snapshot,g,{...request,...choice.destination,mode:choice.mode},false);
 }
}
/** Board previews use exactly the same geometry and source gates as resolution. */
export function nativeThrallAvailable(state:readonly Combatant[],actorId:string,actionId:string,choice:ThrallChoice,g?:GroundGeometry){
 return !!nativeThrallPlan(state,actorId,actionId,'thrall-preview',choice,g);
}
export function thrallStrideOptions(state:readonly Combatant[],actorId:string,thrallId:string,g:GroundGeometry){
 const owner=state.find(c=>c.id===actorId),t=owner?.thralls?.find(t=>t.id===thrallId);
 const projection=t&&owner?thrallCombatProjection(t,owner):undefined;
 if(!projection)return [];
 const mode=t?.prone?'crawl':'stride';
 const cells=computeReachableCells(projection,g.encounter,g.tileMap,[...state,projection],mode);
 return [...cells.keys()].flatMap(key=>{const [x,y]=key.split(',').map(Number);return nativeThrallAvailable(state,actorId,COMMAND_THRALL,{thrallId,destination:{x,y},...(mode==='crawl'?{mode:'crawl' as const}:{})},g)?[{x,y}]:[];});
}
export function applyNativeThrallChange(state:readonly Combatant[],change:StateChange,g?:GroundGeometry):Combatant[]{
 const d=change.data,choice=readChoice(change.source.id,d.choice);
 if(change.type!==THRALL_EFFECT||!choice||typeof d.occurrenceId!=='string'||change.id!==d.occurrenceId+':thrall')throw Error('Invalid thrall activity receipt');
 const result=nativeThrallPlan(state,change.entityId,change.source.id,d.occurrenceId,choice,g);
 if(!result)throw Error('Thrall activity unavailable');
 return storeThrallSnapshot(result);
}
export function createNativeThrallHandler(g?:GroundGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:EffectInvocation)=>{
  const c=i.action.context,choice=readChoice(c.actionId,c.facts['thrall.choice']);
  return choice&&c.instance?.mode==='ordinary'&&nativeThrallPlan(state,c.actorId,c.actionId,i.occurrenceId,choice,g)?choice:undefined;
 };
 return {type:THRALL_EFFECT,validate(state,i){return read(state,i)?[]:[{code:'thrall-action-unavailable',ruleId:i.effect.id,message:'Choose a valid owned thrall activity and safe placement or route'}];},begin(state,i){
  const choice=read(state,i);if(!choice)throw Error('Thrall activity unavailable');
  return {status:'continue',changes:[{id:i.occurrenceId+':thrall',type:THRALL_EFFECT,entityId:i.action.context.actorId,source:i.action.definition.source,data:{occurrenceId:i.occurrenceId,choice:JSON.parse(JSON.stringify(choice)) as Json}}],events:[],trace:[]};
 }};
}


export function createThrallStrideOptions(state:readonly Combatant[],actorId:string,placements:ThrallPlacement[],g:GroundGeometry){
 const owner=state.find(c=>c.id===actorId),strike=g.strike;
 if(!owner||!strike||placements.length<1||placements.length>2)return [];
 const placed=createThrallPlacement(liveThrallSnapshot(state),{gridWidth:g.encounter.gridWidth,gridHeight:g.encounter.gridHeight,tiles:g.tileMap},{ownerId:actorId,turnOwnerId:strike.turnOwnerId,occurrenceId:'create-stride-preview',placements,clock:{encounterId:g.encounter.id,round:strike.round}},1,true);
 if(!placed)return [];
 const projection=thrallCombatProjection(placed.created[0],owner);
 if(!projection)return [];
 const cells=computeReachableCells(projection,g.encounter,g.tileMap,[...storeThrallSnapshot(placed),projection],'stride');
 return [...cells.keys()].flatMap(key=>{const [x,y]=key.split(',').map(Number);return nativeThrallAvailable(state,actorId,CREATE_THRALL,{placements,destination:{x,y}},g)?[{x,y}]:[];});
}
