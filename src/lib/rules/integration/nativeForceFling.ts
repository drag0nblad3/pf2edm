import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RandomSource,ReactionDecision,StateChange} from '../core/contracts';
import {ActionResolver} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import {EffectRegistry} from '../core/effectRegistry';
import {type RuleSnapshot} from '../core/transactions';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {spellCastingIssue,rollSpellDisruption} from './spellDisruption';
import {FORCE_FLING,forceFlingSource,forceFlingTraits,forceFlingCast} from './magusForceFling';
import {strikePilotIssues,type StrikeGeometry} from './atomicStrike';
import {createStrikeWindows} from './strikeWindows';
import {mutate as mutateCombatState} from './basicCombatState';
import {dieRollerFromRandom} from '../resolution/checks';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
const effect='activity.force-fling';
function resolver(snapshot:RuleSnapshot<Combatant[]>,r:ActionRequest,g:StrikeGeometry){
 const q=r.choices,actorId=r.actorId,targetId=r.targetIds[0];
 if(r.actionId!==FORCE_FLING||r.targetIds.length!==1||!q||Object.keys(q).length!==3||typeof q.optionKey!=='string'||typeof q.rank!=='number'||typeof q.weaponId!=='string')return;
 const selection={actorId,optionKey:q.optionKey,rank:q.rank},weaponId=q.weaponId;
 const actor=(s:readonly Combatant[])=>s.find(c=>c.id===actorId);
 const initial=actor(snapshot.state),cast=initial&&forceFlingCast(initial,selection);
 if(!initial||!cast)return;
 const issues=(s:readonly Combatant[],pay:boolean)=>{
  const a=actor(s);
  const errors=!a||a.finisherUsed||spellCastingIssue(a,cast.spell,g.tileMap)||pay&&(!forceFlingCast(a,selection)||!planCombatActionDebit(s,actorId,1,0))?['Force Fling cast unavailable']:strikePilotIssues(s,actorId,targetId,weaponId,g,'subordinate',0,false,FORCE_FLING,true);
  return errors.map(message=>({code:'force-fling-unavailable',ruleId:FORCE_FLING,message,source:forceFlingSource}));
 };
 const rules=new RuleRegistry(),effects=new EffectRegistry<Combatant[]>(),windows=createStrikeWindows(g),source=forceFlingSource;
 const def:ActionDefinition={id:FORCE_FLING,source,automation:'automated',traits:{action:forceFlingTraits.map(id=>({id}))},costs:[{id:FORCE_FLING+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[{id:FORCE_FLING+':strike',type:effect,data:{}}]};
 rules.registerAction(def);
 const mutate=(s:readonly Combatant[],change:StateChange):Combatant[]=>{
  if(change.type==='force-fling.debit'){
   const a=actor(s),p=a&&forceFlingCast(a,selection),debit=planCombatActionDebit(s,actorId,1,0);
   if(!a||!p||!debit||change.entityId!==actorId||change.source.id!==FORCE_FLING||issues(s,true).length)throw Error('Invalid Force Fling debit');
   return applyCombatActionDebit(s,debit).map(c=>c.id===actorId?{...c,...p.resources,spellstrikeSpent:a.spellstrikeSpent}:c);
  }
  if(change.type==='force-fling.recharge'){
   if(change.entityId!==actorId||change.source.id!==FORCE_FLING)throw Error('Invalid Force Fling recharge');
   return s.map(c=>c.id===actorId?{...c,spellstrikeSpent:false}:c);
  }
  return mutateCombatState([...s],change,g.regeneration,g);
 };
 effects.register({type:effect,validate:s=>issues(s,false),
  begin(s,i,rng){
   const a=actor(s)!,parent=i.action.context.instance!;
   return windows.begin(s,i.action,{instance:{id:i.occurrenceId,rootId:parent.rootId,parentId:parent.id,actorId,actionId:FORCE_FLING,mode:'subordinate'},targetId,weaponId,activity:{map:a.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},rng);
  },
  resume:(s,i,value,decision,rng)=>windows.resume(s,i.action,value,decision,rng)
 });
 return new ActionResolver(rules,{...effects.ports(mutate),mutate,context:(_s,d,q)=>({actorId:q.actorId,actionId:d.id,source:d.source,targetIds:q.targetIds,traits:d.traits,options:[],facts:{}}),validate:s=>issues(s,true),
  pay:()=>[{id:r.id+':debit',type:'force-fling.debit',entityId:actorId,source,data:{}}],
  onStart(s,_action,_event,rng){
   const disruption=rollSpellDisruption(actor(s)!,cast.spell,dieRollerFromRandom(rng));
   return {status:disruption.success?'continue':'disrupted',changes:disruption.success?[{id:r.id+':recharge',type:'force-fling.recharge',entityId:actorId,source,data:{}}]:[],events:[],trace:[]};
  },
  resolve:()=>{throw Error('Expected Force Fling activity');}
 },COMBAT_RULESET_VERSION);
}
export function routeForceFling(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const pilot=resolver(snapshot,request,g);
 if(!pilot)return {kind:'unsupported' as const,reason:'Unbound Force Fling cast'};
 if(decision)return {kind:'native' as const,result:pilot.resume(snapshot,decision,snapshot.revision,random)};
 if(!snapshot.pending&&!snapshot.receipts.some(r=>r.request.id===request.id)&&!pilot.availability(snapshot,request).allowed)return {kind:'unsupported' as const,reason:'Force Fling requires eligible weapon and grip, focus and target within 15 feet'};
 return {kind:'native' as const,result:pilot.execute(snapshot,request,snapshot.revision,random)};
}
