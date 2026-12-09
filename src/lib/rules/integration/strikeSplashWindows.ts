import type {Combatant} from '../../../types/pf2e';
import type {Json,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import type {StrikeInput,PhaseResult} from './strikeWindows';
import {settleStrikeSplash,splashFerocityAmount,type StrikeSplashFollowup} from './strikeSplashSettlement';
import {defensiveCandidates} from './strikeDefensiveReactions';
import {phaseFamiliarCandidate} from './witchHexEffects';

const target=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
const event=(input:StrikeInput,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({
 id:input.instance.id+':window:'+type+':'+String(data.window),type,transactionId:input.instance.rootId,actorId:input.instance.actorId,actionId:'basic:strike',targetIds:[input.targetId],instance:input.instance,
 ...(input.parentEventId?{parentEventId:input.parentEventId}:{}),data,
});
/** Secondary damage uses its own event and reaction scope. The recipient
 * queue was frozen by the actual attack outcome; no additional attack roll,
 * payment, or critical-hit effects are introduced by these windows. */
export function settleSplashQueue(state:readonly Combatant[],input:StrikeInput,followup:StrikeSplashFollowup,geometry:StrikeGeometry,random:RandomSource,priorChanges:readonly StateChange[]=[],priorEvents:readonly RuleEvent[]=[],firstResistance?:number,skipFerocity=false):PhaseResult{
 const a=target(state,input.instance.actorId),t=target(state,followup.primaryId),weapon=a?.weapons.find(v=>v.id===followup.weaponId);
 if(!a||!t||!weapon||input.targetId!==followup.primaryId||input.weaponId!==followup.weaponId||new Set(followup.recipientIds).size!==followup.recipientIds.length)throw Error('Invalid splash queue source');
 let working=[...state];const changes=[...priorChanges],events=[...priorEvents];
 for(let i=0;i<followup.recipientIds.length;i++){
  const id=followup.recipientIds[i],victim=target(working,id);
  if(!victim||victim.defeated)continue;
  const fam=geometry.defensiveWindows&&!(i===0&&firstResistance!==undefined)?phaseFamiliarCandidate(working,id):undefined;
  if(fam){
   const trigger:RuleEvent={...event(input,'damage.before',{window:'phase-familiar',amount:weapon.damageComponents?.filter(v=>v.category==='splash').reduce((n,v)=>n+Number(v.formula),0)??0,splash:true}),id:input.instance.id+':splash-window:'+id,targetIds:[id]};
   if(defensiveCandidates(working,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'splash-familiar',input,followup:{...followup,recipientIds:followup.recipientIds.slice(i)},reactorId:fam.caster.id}),changes,events,trace:[]};
  }
  const lethal=geometry.defensiveWindows&&!(i===0&&skipFerocity)?splashFerocityAmount(working,a,weapon,victim,geometry):undefined;
  if(lethal!==undefined){
   const trigger={...event(input,'damage.before',{window:'ferocity',amount:lethal,critical:false,nonlethal:false,splash:true}),id:input.instance.id+':splash-ferocity:'+id,targetIds:[id]};
   if(defensiveCandidates(working,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'splash-ferocity',input,followup:{...followup,recipientIds:followup.recipientIds.slice(i)},reactorId:id}),changes,events,trace:[]};
  }
  const settled=settleStrikeSplash(working,input.instance,a,t,weapon,[id],geometry,random,i===0&&firstResistance!==undefined&&firstResistance>=0?firstResistance:undefined);
  working=settled.state;changes.push(...settled.changes);events.push(...settled.events);
 }
 return {status:'finished',changes,events,trace:[]};
}
