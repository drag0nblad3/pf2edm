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
import {DIMENSIONAL_ASSAULT,planDimensionalAssault,dimensionalAssaultDestinations} from './magusDimensionalAssault';
import {applyNonTraversalPlacement} from '../combat/legacyBoardMovement';
import {effectiveSpellRank,resolveSpellDC} from './spellChecks';
import {createCastReactionStart} from './spellCastReaction';
import {applyPreparedCounteractChange,PREPARED_COUNTERACT_CHANGE} from './preparedCounteractReaction';
const effect='activity.paid-focus-strike';
function resolver(snapshot:RuleSnapshot<Combatant[]>,r:ActionRequest,g:StrikeGeometry){
 const q=r.choices,actorId=r.actorId,targetId=r.targetIds[0];
 const teleport=r.actionId===DIMENSIONAL_ASSAULT,actionId=r.actionId;
 if(!teleport&&actionId!==FORCE_FLING||r.targetIds.length!==1||!q||Object.keys(q).length!==(teleport?4:3)||teleport&&typeof q.programChoice!=='string'||typeof q.optionKey!=='string'||typeof q.rank!=='number'||typeof q.weaponId!=='string')return;
 const selection={actorId,optionKey:q.optionKey,rank:q.rank,...(teleport?{programChoice:String(q.programChoice)}:{})},weaponId=q.weaponId;
 const actor=(s:readonly Combatant[])=>s.find(c=>c.id===actorId);
 const target=(s:readonly Combatant[])=>s.find(c=>c.id===targetId);
 const plan=(s:readonly Combatant[])=>{const a=actor(s),t=target(s);return a&&(teleport?t&&planDimensionalAssault(a,t,selection,s,g,weaponId):forceFlingCast(a,selection));};
 const initial=actor(snapshot.state),cast=plan(snapshot.state);
 const assault=cast&&'point' in cast?cast:undefined;
 if(!initial||!cast)return;
 const source=teleport?{id:DIMENSIONAL_ASSAULT,kind:'spell' as const,name:'Dimensional Assault'}:forceFlingSource;
 const sc=initial.spellcasters?.find(c=>c.tradition==='arcane'&&c.castingSource==='class')??initial.spellcasters?.find(c=>c.tradition==='arcane');
 const countercast=teleport&&sc?{rank:effectiveSpellRank(cast.spell,initial.level),dc:resolveSpellDC(initial,sc.spellDC,sc.ability).total,traits:cast.spell.traits??[],actions:cast.spell.actions}:undefined;
 const atDestination=(s:readonly Combatant[])=>assault?applyNonTraversalPlacement(s,actorId,assault.point):[...s];

 const issues=(s:readonly Combatant[],pay:boolean)=>{
  const a=actor(s);
  const errors=!a||a.finisherUsed||spellCastingIssue(a,cast.spell,g.tileMap)||pay&&(!plan(s)||!planCombatActionDebit(s,actorId,1,0))?['Focus Strike cast unavailable']:strikePilotIssues(atDestination(s),actorId,targetId,weaponId,g,'subordinate',0,false,actionId,true);
  return errors.map(message=>({code:'force-fling-unavailable',ruleId:actionId,message,source}));
 };
 const rules=new RuleRegistry(),effects=new EffectRegistry<Combatant[]>(),windows=createStrikeWindows(g);
 const def:ActionDefinition={id:actionId,source,automation:'automated',traits:{action:(cast.spell.traits??forceFlingTraits).map(id=>({id}))},costs:[{id:actionId+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[{id:actionId+':strike',type:effect,data:{}}]};
 rules.registerAction(def);
 const mutate=(s:readonly Combatant[],change:StateChange):Combatant[]=>{
  if(change.type==='force-fling.debit'){
   const a=actor(s),p=plan(s),debit=planCombatActionDebit(s,actorId,1,0);
   if(!a||!p||!debit||change.entityId!==actorId||change.source.id!==actionId||issues(s,true).length)throw Error('Invalid Force Fling debit');
   return applyCombatActionDebit(s,debit).map(c=>c.id===actorId?{...c,...p.resources,spellstrikeSpent:a.spellstrikeSpent}:c);
  }
  if(change.type==='force-fling.recharge'){
   if(change.entityId!==actorId||change.source.id!==actionId)throw Error('Invalid Force Fling recharge');
   return s.map(c=>c.id===actorId?{...c,spellstrikeSpent:false}:c);
  }
  if(change.type===PREPARED_COUNTERACT_CHANGE){if(!countercast)throw Error('Missing spell counteract authority');return applyPreparedCounteractChange(s,change,r,countercast,g);}
  if(change.type==='focus-strike.placement'){
   const a=actor(s),t=target(s);
   if(!assault||!a||!t||change.entityId!==actorId||change.source.id!==actionId||!dimensionalAssaultDestinations(a,t,cast.spell,s,g).some(d=>d.key===selection.programChoice&&d.weaponId===weaponId))throw Error('Invalid paid teleport destination');
   return atDestination(s);
  }
  return mutateCombatState([...s],change,g.regeneration,g);
 };
 effects.register({type:effect,validate:s=>issues(s,false),
  begin(s,i,rng){
   const a=actor(s)!,parent=i.action.context.instance!;
   return windows.begin(s,i.action,{instance:{id:i.occurrenceId,rootId:parent.rootId,parentId:parent.id,actorId,actionId,mode:'subordinate'},targetId,weaponId,activity:{map:a.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},rng);
  },
  resume:(s,i,value,decision,rng)=>windows.resume(s,i.action,value,decision,rng)
 });
 const castStart=createCastReactionStart({encounter:g.encounter,tileMap:g.tileMap,strike:g},r,cast.spell,false,mutate,(s,rng)=>{
   const disruption=rollSpellDisruption(actor(s)!,cast.spell,dieRollerFromRandom(rng));
   const changes:StateChange[]=disruption.success?[{id:r.id+':recharge',type:'force-fling.recharge',entityId:actorId,source,data:{}},...(assault?[{id:r.id+':placement',type:'focus-strike.placement',entityId:actorId,source,data:{}}]:[])]:[];
   return {status:disruption.success?'continue':'disrupted',changes,events:[],trace:[]};
 },countercast);
 return new ActionResolver(rules,{...effects.ports(mutate),mutate,context:(_s,d,q)=>({actorId:q.actorId,actionId:d.id,source:d.source,targetIds:q.targetIds,traits:d.traits,options:[],facts:{}}),validate:s=>issues(s,true),
  pay:()=>[{id:r.id+':debit',type:'force-fling.debit',entityId:actorId,source,data:{}}],
  onStart:(s,a,_event,rng)=>castStart.open(s,a,rng),
  resumeStart:(s,a,continuation,response,rng)=>castStart.resume(s,a,continuation,response,rng),
  resolve:()=>{throw Error('Expected Force Fling activity');}
 },COMBAT_RULESET_VERSION);
}
export function routeForceFling(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const pilot=resolver(snapshot,request,g);
 if(!pilot)return {kind:'unsupported' as const,reason:'Unbound focus Strike cast'};
 if(decision)return {kind:'native' as const,result:pilot.resume(snapshot,decision,snapshot.revision,random)};
 if(!snapshot.pending&&!snapshot.receipts.some(r=>r.request.id===request.id)&&!pilot.availability(snapshot,request).allowed)return {kind:'unsupported' as const,reason:'Focus Strike requires eligible weapon, focus and target geometry'};
 return {kind:'native' as const,result:pilot.execute(snapshot,request,snapshot.revision,random)};
}
