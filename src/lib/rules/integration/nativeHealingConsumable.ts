import type {Combatant,ConsumableItem} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RandomSource,StateChange} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import {dieRollerFromRandom} from '../resolution/checks';
import {isReviewedAmountFormula,rollReviewedFormula} from './reviewedPrimitiveValues';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {applyCombatHealing} from './combatHealing';
import {combatActionRestrictions} from './combatConditionProjection';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkLineAndCover,cannotAct,hasCondition} from '../../combatEngine';
import {reconcileCombatMutation} from './basicCombatState';
import {nativeRegenerationIssue,assertRegenerationMutation} from './nativeRegenerationAuthority';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import type {StrikeGeometry} from './atomicStrike';

export const USE_HEALING_CONSUMABLE='basic:use-healing-consumable';
const source={id:USE_HEALING_CONSUMABLE,kind:'basic',name:'Drink healing consumable'} as const;
const definition:ActionDefinition={id:source.id,source,automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:[{id:source.id+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:source.id+':heal',type:'consumable.heal',data:{}}]};
const registry=new RuleRegistry();
registry.registerAction(definition);

/** Migrate the existing authored single-action self-drink behavior only.
 * Published activation, held-item/Interact sequences, ally administration
 * and non-healing riders require separate source-bound mechanics. */
export function isOrdinaryHealingConsumable(item:ConsumableItem|undefined):item is ConsumableItem & {healFormula:string}{
 return !!item&&(item.category==='potion'||item.category==='elixir')&&isReviewedAmountFormula(item.healFormula)&&
  !item.damageFormula&&!item.damageType&&!item.autoHit&&!item.splashDamage&&!item.persistentDamage&&!item.appliesConditionToTarget&&
  !item.appliesConditionToSelf&&!item.partyBuffCondition&&!item.removesConditions?.length&&!item.riderManual;
}
function itemFor(actor:Combatant,itemId:string){
 const items=(actor.consumables??[]).filter(i=>i.id===itemId);
 const item=items.length===1?items[0]:undefined;
 return isOrdinaryHealingConsumable(item)&&Number.isSafeInteger(item.quantity)&&Number.isSafeInteger(item.usedThisSession)&&
  item.usedThisSession>=0&&item.quantity>item.usedThisSession?item:undefined;
}
export function routeNativeHealingConsumable(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,itemId:string,g:StrikeGeometry,random:RandomSource){
 const request:ActionRequest={id,actorId,actionId:source.id,targetIds:[actorId],choices:{itemId}};
 const issue=(state:readonly Combatant[]):string|undefined=>{
  const a=state.find(c=>c.id===actorId);
  const regeneration=nativeRegenerationIssue(state,g.encounter.id,g.regeneration);
  if(regeneration)return regeneration;
  if(!a||a.side!=='pc'||a.id!==g.turnOwnerId||a.masterCombatantId||new Set(state.map(c=>c.id)).size!==state.length)return 'Invalid healing consumable owner or turn';
  if(!itemFor(a,itemId))return 'Healing consumable unavailable or unsupported';
  if(cannotAct(a)||['Grabbed','Restrained','Confused','Fleeing','Controlled','Sickened'].some(n=>hasCondition(a,n as Parameters<typeof hasCondition>[1]))||
   combatActionRestrictions(a,{id:source.id,traits:['manipulate'],willinglyIngests:true}).length||!planCombatActionDebit(state,a.id,1))return 'Cannot drink healing consumable';
  if(g.regeneration?.grants.some(grant=>grant.recipientId===actorId||state.some(c=>c.id===grant.recipientId&&c.masterCombatantId===actorId)))return 'Healing consumable regeneration scope not migrated';
  if(reactiveStrikeCandidates(a,a,state,'manipulate',(r,p)=>!checkLineAndCover(r.x,r.y,p.x,p.y,g.tileMap).blocked).length)return 'Healing consumable reaction window not migrated';
 };
 const issues=(state:readonly Combatant[])=>{const message=issue(state);return message?[{code:'healing-consumable-unavailable',ruleId:source.id,message}]:[];};
 function settle(state:readonly Combatant[],dice:readonly number[]){
  const reason=issue(state);if(reason)throw Error(reason);
  const actor=state.find(c=>c.id===actorId)!,item=itemFor(actor,itemId)!;
  let cursor=0;
  const amount=rollReviewedFormula(item.healFormula,sides=>{
   const value=dice[cursor++];
   if(!Number.isInteger(value)||value<1||value>sides)throw Error('Invalid healing die');
   return value;
  });
  if(cursor!==dice.length||!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid healing amount or dice receipt');
  const debit=planCombatActionDebit(state,actorId,1)!;
  const paid=applyCombatActionDebit(state,debit).map(c=>c.id===actorId?{...c,consumables:c.consumables?.map(i=>i.id===itemId?{...i,usedThisSession:i.usedThisSession+1}:i)}:c);
  const healed=applyCombatHealing(paid,actorId,amount,{magical:item.category==='potion'});
  const next=reconcileCombatMutation(state,healed.state);
  assertRegenerationMutation(state,next,undefined,g.regeneration);
  return {next,amount,restored:healed.restored};
 }
 const ports:ResolverPorts<Combatant[]>={
  context:(_s,d,q)=>({actorId:q.actorId,targetIds:q.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{}}),
  validate:state=>issues(state),effectSupport:state=>issues(state),
  pay:(_state,a)=>{if(a.costs.length!==1||a.costs[0].amount!==1)throw Error('Invalid healing item cost');return [];},
  onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),
  resolve(state,_action,rng){
   const item=itemFor(state.find(c=>c.id===actorId)!,itemId)!;
   const roll=dieRollerFromRandom(rng),dice:number[]=[];
   rollReviewedFormula(item.healFormula,sides=>{const n=roll(sides);dice.push(n);return n;});
   const {amount,restored}=settle(state,dice);
   const change:StateChange={id:id+':heal',type:'consumable.heal',entityId:actorId,source,data:{itemId,dice,amount,restored}};
   return {changes:[change],events:[{id:id+':healed',type:'effect.outcome',transactionId:id,actorId,actionId:source.id,targetIds:[actorId],data:{kind:'healing',amount,restored,itemName:item.name}}],trace:[]};
  },
  mutate(state,change){
   if(change.type!=='consumable.heal'||change.id!==id+':heal'||change.entityId!==actorId||change.source.id!==source.id||change.data.itemId!==itemId||
     !Array.isArray(change.data.dice))throw Error('Invalid healing consumable receipt');
   const result=settle(state,change.data.dice as readonly number[]);
   if(change.data.amount!==result.amount||change.data.restored!==result.restored)throw Error('Healing consumable outcome mismatch');
   return result.next;
  }
 };
 const native=new ActionResolver(registry,ports,COMBAT_RULESET_VERSION);
 if(snapshot.pending||snapshot.receipts.some(r=>r.request.id===id))return {kind:'native' as const,result:native.execute(snapshot,request,snapshot.revision,random)};
 const preview=native.availability(snapshot,request);
 if(!preview.allowed)return {kind:'unsupported' as const,reason:preview.issues.map(i=>i.message).join('; ')};
 return {kind:'native' as const,result:native.execute(snapshot,request,snapshot.revision,random)};
}
