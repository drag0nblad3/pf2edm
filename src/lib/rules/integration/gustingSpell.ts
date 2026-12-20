import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {ActionRequest,EffectDefinition,EventResolution,Json} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {planGroundMovement,type GroundGeometry,type GroundPlan} from './groundMovement';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {createBoardMovementHandler} from './boardMovementHandler';
import {getBasicCombatRegistry,FLY} from './basicCombatRegistry';
import {manipulateThreats} from './manipulateReactionDriver';
import {getTileElevationFt,occupiedSquareKeys} from '../combat/gridGeometry';
import {isRecord} from '../core/predicates';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {planSpellCastDebit} from './spellCastDebit';
import {planCastExecution,type CastExecutionSelection} from './spellCastResources';

export const GUSTING_SPELL='feats:riQ8sn3Gpbr3LdtR';
export const GUSTING_EFFECT='spell.gusting-flight';
export const GUSTING_PAYMENT='spell.gusting-debit';
export const gustingFlightEffect:EffectDefinition={id:'gusting-flight',type:GUSTING_EFFECT,data:{}};
export const gustingSource={id:GUSTING_SPELL,kind:'feat' as const,name:'Gusting Spell'};
const shapeAction={id:GUSTING_SPELL,traits:['air','manipulate','spellshape']};
export type GustingPoint={x:number;y:number};
type Move=Extract<GroundPlan,{route:'resolver'}>;
const json=(x:unknown)=>JSON.stringify(x);
export function gustingPoint(value:unknown):GustingPoint|undefined{
 if(!isRecord(value)||Object.keys(value).length!==2||!Number.isSafeInteger(value.x)||!Number.isSafeInteger(value.y))return;
 return {x:Number(value.x),y:Number(value.y)};
}
/** One Cast a Spell immediately following a paid spellshape. The published
 * compiled spell traits, not damage type or editable display text, authorize it. */
export function gustingSpellRequest(request:ActionRequest,point:GustingPoint):ActionRequest{
 return {...request,choices:{...request.choices,gustingAfter:{x:point.x,y:point.y}}};
}
export function gustingShapeIssue(state:readonly Combatant[],actor:Combatant,g:GroundGeometry):string|undefined{
 if(!ownedArchetypeGrant(actor,'gustingSpell')||actor.masterCombatantId||actor.mountedOnId||actor.mountedRiderId||
 actor.defeated||actor.currentHp<=0||g.strike?.turnOwnerId!==actor.id||combatActionRestrictions(actor,shapeAction).length)return 'Owned Winged Warrior Gusting Spell and an acting caster required';
 // Do not silently suppress the distinct spellshape Manipulate trigger or flat check.
 if(manipulateThreats(state,actor,g).length||actionDisruption(projectCombatConditions(actor),shapeAction))return 'Gusting Spell activation reaction or flat check requires a separate window';
}
export function gustingCastDebit(state:readonly Combatant[],selection:CastExecutionSelection,spell:SpellEntry,g:GroundGeometry){
 const actor=state.find(c=>c.id===selection.actorId);
 if(!actor||gustingShapeIssue(state,actor,g)||selection.actionCost>2||g.strike?.regeneration?.grants.length)return;
 const option=planCastExecution(actor,selection);
 if(!option.ok||option.option.psiAmp)return;
 const shape=planCombatActionDebit(state,actor.id,1,0,'ordinary');
 if(!shape)return;
 const shaped=applyCombatActionDebit(state,shape);
 const cast=planSpellCastDebit(shaped,selection,spell);
 if(!cast.ok||!['cantrip','focus','prepared','spontaneous','innate'].includes(cast.castKind))return;
 return {shape,cast};
}
/** The spell itself supplies this short Fly, not a lasting fly Speed or
 * an activation of an ancestry feat. Projection exists only for path search.
 * Level, solid landings are the currently reviewed flight representation. */
export function planGustingFlight(state:readonly Combatant[],actorId:string,point:GustingPoint,g:GroundGeometry):Move|undefined{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||!ownedArchetypeGrant(actor,'gustingSpell')||actor.defeated||actor.currentHp<=0||actor.masterCombatantId||
 actor.mountedOnId||actor.mountedRiderId||g.strike?.turnOwnerId!==actor.id)return;
 const projected={...actor,alternateSpeeds:{...actor.alternateSpeeds,fly:10}};
 const move=planGroundMovement(state.map(c=>c.id===actorId?projected:c),actorId,'fly',point.x,point.y,g,undefined,false,true);
 if(move.route!=='resolver'||move.path.length<2||move.cost>10)return;
 if(move.path.some(key=>{const [x,y]=key.split(',').map(Number);return occupiedSquareKeys({...actor,x,y}).some(k=>{
  const [tx,ty]=k.split(',').map(Number),terrain=g.tileMap.get(k)?.terrain;
  return getTileElevationFt(tx,ty,g.tileMap)!==actor.zFt||terrain==='water'||terrain==='hazard'||terrain==='wall';
 });}))return;
 return move;
}
/** Only the internally bound spell tail creates these child facts. Ordinary
 * Fly requests cannot acquire this exception from a client choice. */
export function gustingFlightChild(actor:Combatant,i:EffectInvocation):boolean{
 return i.action.context.instance?.mode==='subordinate'&&i.action.definition.id==='basic:fly'&&
 /^spell:compiled-effect:[12]$/.test(i.action.context.parentActionId??'')&&
 i.action.context.facts['movement.gustingSpell']===true&&!!ownedArchetypeGrant(actor,'gustingSpell');
}
type Saved={kind:'gusting-flight-v1';move:Move;inner:Json;parentId:string};
export function createGustingFlightHandler(g:GroundGeometry,request:ActionRequest,point:GustingPoint):EffectHandler<Combatant[]>{
 const movement=createBoardMovementHandler(g),fly=getBasicCombatRegistry().action(FLY)!;
 const child=(i:EffectInvocation,move:Move)=>activityChildInvocation(i.action.context.instance!,i.occurrenceId+':fly',fly,{...movementChildFacts(move),'movement.gustingSpell':true});
 const canonical=(i:EffectInvocation)=>i.action.context.instance?.id===request.id&&i.action.context.instance.mode==='ordinary'&&
 i.action.context.actorId===request.actorId&&i.targetId===undefined&&json(i.effect)===json(gustingFlightEffect);
 // If the already-cast spell or a reaction prevents the optional movement,
 // retain the spell's settled effects rather than labeling the cast disrupted.
 const settle=(i:EffectInvocation,move:Move,r:EventResolution):EventResolution=>r.status==='pending'?
 {...r,continuation:{kind:'gusting-flight-v1',move,inner:r.continuation,parentId:i.action.context.instance!.id} as unknown as Json}:
 r.status==='disrupted'?{...r,status:'continue'}:r;
 return {type:GUSTING_EFFECT,
 validate(state,i){return canonical(i)&&planGustingFlight(state,request.actorId,point,g)?[]:[{code:'gusting-flight-unavailable',ruleId:i.effect.id,message:'Choose a legal 10-foot Gusting Spell landing'}];},
 begin(state,i,random){
  if(!canonical(i))throw Error('Invalid Gusting Spell effect');
  const move=planGustingFlight(state,request.actorId,point,g);
  if(!move)return {status:'continue',changes:[],events:[],trace:[]};
  const invocation=child(i,move);
  if(movement.validate(state,invocation).length)throw Error('Invalid Gusting Spell movement');
  return settle(i,move,movement.begin(state,invocation,random));
 },
 resume(state,i,value,decision,random){
  const saved=value as unknown as Saved;
  if(!movement.resume||!canonical(i)||saved?.kind!=='gusting-flight-v1'||saved.parentId!==request.id||saved.move.x!==point.x||saved.move.y!==point.y||saved.move.cost>10)throw Error('Invalid Gusting Spell continuation');
  return settle(i,saved.move,movement.resume(state,child(i,saved.move),saved.inner,decision,random));
 }};
}
