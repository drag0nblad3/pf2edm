import type {Combatant} from '../../../types/pf2e';
import type {RegenerationDamageAuthority} from './combatDamage';
import {regenerationPreventsDeath,settleRegenerationActorBoundary,validateRegenerationActorState,validateRegenerationSuppressions} from './regeneration';

/** The encounter owner supplies a complete reviewed grant census and the
 * latest primary-slot index for every recipient. These are not request
 * choices, nor can a saved suppression list grant itself regeneration.
 * This bounded adapter admits only permanent, explicitly active/inactive
 * grants on independent primary actors. Timed/unknown grants require their
 * own authoritative duration projection. */
export function nativeRegenerationIssue(state:readonly Combatant[],encounterId:string|undefined,authority?:RegenerationDamageAuthority):string|undefined{
 try{
  if(!authority)return state.some(a=>a.regenerationState)?'Regeneration lifecycle authority not available':undefined;
  if(!encounterId||authority.encounterId!==encounterId)throw Error('Regeneration encounter mismatch');
  validateRegenerationSuppressions(authority.grants,[]);
  const ids=new Set(state.map(a=>a.id));
  if(authority.grants.some(g=>!ids.has(g.recipientId)||g.activation==='unknown'||g.duration!==undefined))throw Error('Unsupported or missing regeneration grant recipient');
  for(const actor of state){
   const grants=authority.grants.filter(g=>g.recipientId===actor.id);
   if(!grants.length&&!actor.regenerationState)continue;
   if(!grants.length||actor.masterCombatantId||actor.companionKind||actor.isSummoned||state.some(a=>a.masterCombatantId===actor.id&&a.companionKind==='eidolon'))throw Error('Unbound or linked regeneration recipient');
   const turn=authority.recipientTurnIndices.get(actor.id);
   if(turn===undefined)throw Error('Missing regeneration recipient clock');
   validateRegenerationActorState(actor,authority.grants,encounterId,turn);
  }
 }catch(e){return e instanceof Error?e.message:String(e);}
}
export function createNativeRegenerationLifecycle(authority:RegenerationDamageAuthority|undefined,ownerId:string){
 const grants=authority?.grants??[];
 const indices=new Map(authority?.recipientTurnIndices);
 const has=(id:string)=>grants.some(g=>g.recipientId===id);
 const index=(id:string)=>{const n=indices.get(id);if(n===undefined)throw Error('Missing regeneration recipient index');return n;};
 const boundary=(state:Combatant[],id:string,phase:'start'|'end')=>!authority||!has(id)?state:settleRegenerationActorBoundary(state,grants,id,authority.encounterId,index(id),phase,authority.clock);
 const start=(state:Combatant[],id:string)=>{
  if(!has(id))return state;
  indices.set(id,index(id)+1);
  return boundary(state,id,'start');
 };
 return {
  preventsDeath(actor:Combatant){return has(actor.id)&&regenerationPreventsDeath(grants,actor.regenerationState?.suppressions??[],actor.id,authority?.clock);},
  damageAuthority(targetId:string):RegenerationDamageAuthority|undefined{return authority&&has(targetId)?{...authority,recipientTurnIndices:indices}:undefined;},
  end(state:Combatant[]){return boundary(state,ownerId,'end');},
  beforeStart(state:Combatant[],nextId:string,skipped:readonly string[]){
   let working=state;
   for(const id of skipped)working=boundary(start(working,id),id,'end');
   return start(working,nextId);
  },
  clockReceipt(){return [...indices.entries()].filter(([id])=>has(id)).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([actorId,turn])=>({actorId,turn}));}
 };
}
