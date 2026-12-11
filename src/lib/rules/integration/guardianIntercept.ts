import type {Combatant,DamagePacket} from '../../../types/pf2e';
import type {ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {computeReachableCells} from '../combat/reachability';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {planGroundMovement,projectGroundMove,type GroundPlan} from './groundMovement';
import {physicalDamage} from '../../damagePackets';

export const INTERCEPT_ATTACK='reaction:intercept-attack';
export const INTERCEPT_CHANGE='guardian.intercept',INTERCEPT_CLEAR='guardian.intercept-clear';
const source={id:'actions:vhO1f7oTD2s3Ncg9',kind:'basic',name:'Intercept Attack'} as const;
const action={id:INTERCEPT_ATTACK,traits:[],reaction:true};
const marker='Intercepting Attack' as const;
type Placement={kind:'stay'}|{kind:'move';plan:Extract<GroundPlan,{route:'resolver'}>};

/** Intercept is currently authorized for complete raw physical packet batches,
 * never a mixed hit or damage already reduced by the original recipient. */
export function rawPhysicalInterceptPackets(packets:readonly DamagePacket[]):boolean{
 return Array.isArray(packets)&&packets.length>0&&packets.every(p=>!!p&&typeof p.type==='string'&&physicalDamage(p.type)&&Number.isSafeInteger(p.amount)&&p.amount>=0&&(p.precision===undefined||Number.isSafeInteger(p.precision)&&p.precision>=0&&p.precision<=p.amount))&&packets.some(p=>p.amount>0);
}
function ownsIntercept(actor:Combatant){
 return actor.side==='pc'&&actor.className==='Guardian'&&actor.level>=1&&actor.feats?.some(f=>f.category==='Feature'&&f.level===1&&f.publishedFeatSourceId==='class-features:uSRq2tneVCknhI0P')===true;
}
export function interceptPlacement(state:readonly Combatant[],reactor:Combatant,ally:Combatant,attacker:Combatant,g:StrikeGeometry):Placement|undefined{
 if(!ownsIntercept(reactor)||!combatReactionEligible(reactor,action)||reactor.conditions.some(c=>c.name==='Confused'||c.name==='Fleeing')||
 reactor.id===ally.id||ally.side!==reactor.side||ally.defeated||attacker.side!=='enemy'||reactor.mountedOnId||reactor.mountedRiderId||reactor.companionKind||ally.companionKind||reactor.masterCombatantId||ally.masterCombatantId||state.some(c=>c.masterCombatantId===reactor.id||c.masterCombatantId===ally.id))return;
 const extended=attacker.conditions.some(c=>c.name==='Taunted'&&c.sourceId===reactor.id&&c.expiresOnId===reactor.id);
 const distance=creatureDistanceFt(reactor,ally);
 if(distance>(extended?15:10))return;
 if(distance<=5)return {kind:'stay'};
 // Reuse the native movement planner. Omit movement-reaction/consequence
 // authority so any path needing a nested reaction, hazard or fall stays off.
 const geometry={encounter:g.encounter,tileMap:g.tileMap};
 for(const mode of extended?['step','stride'] as const:['step'] as const){
  const cells=computeReachableCells(reactor,g.encounter,g.tileMap,[...state],mode);
  const moves=[...cells.keys()].flatMap(key=>{
   const [x,y]=key.split(',').map(Number);
   const p=planGroundMovement(state,reactor.id,mode,x,y,geometry);
   return p.route==='resolver'&&p.path.length>1&&creatureDistanceFt({...reactor,x:p.x,y:p.y,zFt:p.zFt},ally)<=5?[p]:[];
  }).sort((a,b)=>a.cost-b.cost||a.y-b.y||a.x-b.x);
  if(moves[0])return {kind:'move',plan:moves[0]};
 }
}
export function interceptRecipient(state:readonly Combatant[],allyId:string,eventId:string){
 const ally=state.find(c=>c.id===allyId);
 const marks=ally?.conditions.filter(c=>c.name===marker&&c.applicationId===eventId)??[];
 if(marks.length>1)throw Error('Multiple damage interceptors');
 return marks[0]?.sourceId;
}
export function interceptCandidates(state:readonly Combatant[],event:RuleEvent,g:StrikeGeometry):ReactionChoice[]{
 const ally=state.find(c=>c.id===event.targetIds[0]),attacker=state.find(c=>c.id===event.actorId);
 if(event.data.window!=='intercept'||!ally||!attacker||event.targetIds.length!==1||interceptRecipient(state,ally.id,event.id)||
 !Array.isArray(event.data.packets)||!rawPhysicalInterceptPackets(event.data.packets as unknown as DamagePacket[]))return [];
 return state.filter(c=>!!interceptPlacement(state,c,ally,attacker,g)).map(c=>({
  id:JSON.stringify([event.id,c.id,INTERCEPT_ATTACK]),eventId:event.id,reactorId:c.id,actionId:INTERCEPT_ATTACK}));
}
export function interceptChange(choice:ReactionChoice,event:RuleEvent):StateChange{
 return {id:choice.id+':redirect',type:INTERCEPT_CHANGE,entityId:choice.reactorId,source,
 data:{allyId:event.targetIds[0],attackerId:event.actorId,eventId:event.id}};
}
export function interceptClearChange(reactorId:string,allyId:string,eventId:string):StateChange{
 return {id:eventId+':clear-intercept',type:INTERCEPT_CLEAR,entityId:reactorId,source,data:{allyId,eventId}};
}
/** The shared placement and reaction debit own the mutation. The event marker
 * prevents a second guardian from redirecting the same damage window. */
export function applyInterceptChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):Combatant[]{
 const d=change.data;
 if(change.source.id!==source.id||change.source.kind!==source.kind||typeof d.allyId!=='string'||typeof d.eventId!=='string')throw Error('Invalid intercept source');
 const ally=state.find(c=>c.id===d.allyId),reactor=state.find(c=>c.id===change.entityId);
 if(!ally||!reactor)throw Error('Missing intercept participant');
 if(change.type===INTERCEPT_CLEAR){
  if(Object.keys(d).length!==2||interceptRecipient(state,ally.id,d.eventId)!==reactor.id)throw Error('Missing redirect receipt');
  return state.map(c=>c.id===ally.id?{...c,conditions:c.conditions.filter(k=>!(k.name===marker&&k.applicationId===d.eventId))}:c);
 }
 if(change.type!==INTERCEPT_CHANGE||Object.keys(d).length!==3||typeof d.attackerId!=='string'||interceptRecipient(state,ally.id,d.eventId))throw Error('Invalid intercept receipt');
 const attacker=state.find(c=>c.id===d.attackerId);
 const placement=attacker&&interceptPlacement(state,reactor,ally,attacker,g);
 if(!placement)throw Error('Intercept Attack unavailable');
 const moved=placement.kind==='move'?projectGroundMove(state,reactor.id,placement.plan,{encounter:g.encounter,tileMap:g.tileMap}):[...state];
 return moved.map(c=>c.id===reactor.id?spendCombatReaction(c,action):c.id===ally.id?{...c,conditions:[...c.conditions,{name:marker,sourceId:reactor.id,applicationId:d.eventId as string}]}:c);
}
