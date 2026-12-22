import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,CompiledEntry,CompiledResource} from '../core/contracts';
import {itemUsesLeft,spendItemUse} from './itemUses';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock,type AbilityFrequency} from '../integration/abilityResources';
import {combatReactionEligible,spendCombatReaction} from '../integration/combatReactionDebit';
import {spendTimedAction,timedActionReady} from '../integration/timedActionCooldown';

/** Pays a compiled action's published costs. Every pool uses a ledger that
 * already exists and is already saved: daily uses reset at daily preparations,
 * timed uses keep an absolute deadline, round and encounter uses live in the
 * encounter ledger, and a single-use item is a copy in its carried stack. Nothing here is a second clock or counter. */
export interface EntryPayer {
 readonly actor:Combatant;
 readonly entry:CompiledEntry;
 readonly actionId:string;
 /** The item copy or mounted instance that owns a `source` pool. */
 readonly applicationId?:string;
 /** The action pipeline already took this action's action cost. */
 readonly actionsPaid?:true;
 /** Needed by timed, round and encounter pools. */
 readonly clock?:AbilityClock;
}
type Pool={key:string;resource:CompiledResource;amount:number;itemId?:string};
/** A single-use item: each copy in the stack is one use. */
const copies=({resource,itemId}:Pool)=>resource.recovery.kind==='never'&&resource.scope==='source'&&resource.max===1?itemId:undefined;

const poolKey=(resource:CompiledResource,applicationId:string|undefined)=>
 resource.scope==='owner'?resource.id:applicationId?JSON.stringify([resource.id,applicationId]):undefined;
const dailyUses=(actor:Combatant,key:string)=>(actor.daily?.classFeatureDailyUses??[]).filter(k=>k===key).length;

/** The ledger policy of a round or encounter pool. */
function scoped(resource:CompiledResource):AbilityFrequency|undefined{
 const {kind}=resource.recovery;
 return kind==='round'||kind==='encounter'?{kind:'scope',scope:kind,limit:resource.max}:undefined;
}
function poolIssue(actor:Combatant,pool:Pool,clock:AbilityClock|undefined):string|undefined{
 const {key,resource,amount}=pool,{recovery,max}=resource,itemId=copies(pool);
 if(itemId!==undefined)return (itemUsesLeft(actor,itemId)??0)<amount||actor.consumables?.find(i=>i.id===itemId)?.equipmentSourceId!==resource.id.replace(/\/uses$/,'')?'No unused copy: '+itemId:undefined;
 if(recovery.kind==='daily-preparations')return dailyUses(actor,key)+amount>max?'No uses left today':undefined;
 if(amount!==1)return 'Unsupported pool cost: '+resource.id;
 if(!clock)return 'Clock required: '+resource.id;
 const policy=scoped(resource);
 if(policy)return abilityResourceIssue(actor.abilityResources,actor.id,key,policy,clock);
 // One deadline can only record one use.
 if(recovery.kind==='seconds'&&max===1)return timedActionReady(actor,key,clock,recovery.seconds)?undefined:'Not ready yet: '+resource.id;
 // Turn pools need the turn's identity; a copy with several uses needs its own count.
 return 'Unsupported pool: '+resource.id;
}
function spendPool(actor:Combatant,pool:Pool,clock:AbilityClock|undefined):Combatant{
 const {key,resource,amount}=pool,{recovery}=resource,policy=scoped(resource),itemId=copies(pool);
 if(itemId!==undefined)return spendItemUse(actor,itemId,amount);
 if(recovery.kind==='daily-preparations')return {...actor,daily:{...actor.daily,
  classFeatureDailyUses:[...actor.daily?.classFeatureDailyUses??[],...Array<string>(amount).fill(key)]}};
 if(policy)return {...actor,abilityResources:spendAbilityResource(actor.abilityResources,actor.id,key,policy,clock!)};
 if(recovery.kind==='seconds')return spendTimedAction(actor,key,clock!,recovery.seconds);
 throw Error('Unsupported pool: '+resource.id);
}
function bind({entry,actionId,applicationId,actionsPaid}:EntryPayer):{action:ActionDefinition;reaction:boolean;pools:Pool[]}|string{
 const action=entry.actions.find(a=>a.id===actionId);
 if(!action)return 'Unknown action: '+actionId;
 const pools=new Map<string,Pool>();
 let reaction=false;
 for(const cost of action.costs){
  if(cost.resource==='reaction'&&cost.amount===1&&!reaction){reaction=true;continue;}
  if(cost.resource==='actions'&&actionsPaid)continue;
  const resource=entry.resources.find(r=>r.id===cost.resource);
  // Action costs stay with the action pipeline, which owns quickened actions.
  if(!resource)return 'Unsupported cost: '+cost.resource;
  const key=poolKey(resource,applicationId);
  if(!key)return 'Item copy required: '+resource.id;
  pools.set(key,{key,resource,itemId:applicationId,amount:(pools.get(key)?.amount??0)+cost.amount});
 }
 return {action,reaction,pools:[...pools.values()]};
}
const reactionAction=(action:ActionDefinition)=>({id:action.id,traits:(action.traits.action??[]).map(t=>t.id),reaction:true});

/** Why this action cannot be paid now, or undefined when it can. */
export function entryPaymentIssue(payer:EntryPayer):string|undefined{
 const bound=bind(payer);
 if(typeof bound==='string')return bound;
 if(bound.reaction&&!combatReactionEligible(payer.actor,reactionAction(bound.action)))return 'Reaction unavailable';
 for(const pool of bound.pools){
  const issue=poolIssue(payer.actor,pool,payer.clock);
  if(issue)return issue;
 }
}
/** All costs or none: every cost is checked before the first is spent. */
export function payEntryAction(payer:EntryPayer):Combatant{
 const issue=entryPaymentIssue(payer),bound=bind(payer);
 if(issue||typeof bound==='string')throw Error(issue??String(bound));
 const actor=bound.reaction?spendCombatReaction(payer.actor,reactionAction(bound.action)):payer.actor;
 return bound.pools.reduce((a,pool)=>spendPool(a,pool,payer.clock),actor);
}
