import {planHostileTargetHistory,applyHostileTargetHistory} from './classFeatsL4NonCoreMartial';
import {mayCastReactionSpell,strikeSpellGround} from './reactionSpells';
import type {ReactionResistance} from './combatDamageInput';
import {mayRedirectDamage} from './protectorsSacrifice';
import {mayChooseSurvival} from '../effects/survivalReaction';
import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,Json,RandomSource,RuleEvent,RuleSource,StateChange,ReactionDecision} from '../core/contracts';
import {sameRequest,type RuleSnapshot} from '../core/transactions';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import {resolveRolledEffectSave} from '../combat/statistics';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {dieRollerFromRandom} from '../resolution/checks';
import {applyCombatDamage,resolveCombatDamageMitigation} from './combatDamage';
import {nativeRegenerationIssue,directRegenerationDamageAuthority,regenerationPhaseKind,assertRegenerationMutation,settleRegenerationConditionOutcome} from './nativeRegenerationAuthority';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {mutate as combatMutate,reconcileCombatMutation} from './basicCombatState';
import {createCastReactionStart} from './spellCastReaction';
import {strikePilotIssues} from './atomicStrike';
import {applyCombatActionDebit,planCombatActionDebit} from './combatActionDebit';
import {manipulateThreats,rangedAttackThreats,rootReactionWindowsEnabled} from './manipulateReactionDriver';
import {planDamageTriggeredRetaliation} from './ruggedTravel';
import {damageReactionCandidate} from './damageReactionEligibility';
import {createDamageWindows,damagePhase,resumeDamagePhase,type DamageDecision} from './nativeDamageWindows';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {deduceBaseTargetFromRoll,mergeBound,updateCombatantsWithEnemyIntel} from '../../enemyIntel';
import type {StrikeGeometry} from './atomicStrike';
import {grantCombatTerrain,type TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';
import {equalJson} from '../core/predicates';
import {settleVesselDefense} from './vesselDefenses';
import {settleSpiritShieldDamage} from './spiritShieldRetaliation';

export const attackJson=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
export interface PlannedAttackDamage {
 targetId:string;amount:number;type:string;isCrit:boolean;splash?:boolean;splashAmount?:number;alchemicalSplash?:true;magical?:boolean;spell?:boolean;damageSource?:import('../imports/monsterDamageDefenses').DamageSourceContext;persistent?:import('../../../types/pf2e').PersistentDamageComponent;additionalPersistent?:import('../../../types/pf2e').PersistentDamageComponent[];
}
export interface PlannedAttackSaveRider {
 targetId:string;save:'fortitude'|'reflex'|'will';dc:number;traits:readonly string[];
 upgrade?:true;outcomes:Partial<Record<DegreeOfSuccess,readonly ConditionInstance[]>>;
}
export interface PlannedAttackOutcome {
 state:Combatant[];label:string;
 check?:{natural:number;total:number;ac:number;degree:DegreeOfSuccess};
 skipped?:string;damage:readonly PlannedAttackDamage[];saveRiders?:readonly PlannedAttackSaveRider[];
 condition?:{targetId:string;condition:ConditionInstance;requiresDamage?:true};
 /** Foes who answered a move that came before the attack. */
 notes?:readonly {detail:string;targetId:string}[];
 /** Fixed-cell terrain the activity leaves behind whatever its outcome (Smoke Bomb cloud). */
 terrainGrant?:TemporaryTerrainGrant;
}
/** A trusted internal binder derives the plan from authoritative owned state.
 * Not a caller-provided packet RPC. Existing check and cost planners remain
 * the owners of those rules. */
export interface NativeAttackBinding {
 /** The attack is a Strike (a thrown bomb), not only an attack roll. */
 strike?:true;
 source:RuleSource;/** 0: an action already paid for brings it. */cost:0|1|2|3;traits:readonly string[];damageWindows?:boolean;
 /** `paid`: its cost was charged when it started, before a reaction to it. */
 issue(state:readonly Combatant[],paid?:boolean):string|undefined;
 plan(state:readonly Combatant[],random:RandomSource,paid?:boolean):PlannedAttackOutcome;
 /** A ranged attack provokes as one; a manipulate trait provokes by itself. */
 ranged?:boolean;
 /** Its own charge at the start, for a plan that knows it is paid. Otherwise the ordinary charge stands in until the plan settles. */
 pay?(state:readonly Combatant[]):Combatant[];
 /** What is used up besides its actions when a reaction disrupts it, such as a spell's focus point. */
 lost?(state:readonly Combatant[]):Combatant[];
 /** Trusted source-owned post-effect action, replayed after damage settlement. */
 afterEffects?(state:readonly Combatant[],plan:PlannedAttackOutcome,roll:ReturnType<typeof dieRollerFromRandom>,tell:(told:readonly {detail:string;targetId:string}[])=>void):Combatant[];
}
export function attackDamageReactionIssue(state:readonly Combatant[],target:Combatant,magical:boolean){
 return damageReactionCandidate(state,target.id,magical)?'Damage reaction not migrated':undefined;
}
function settle(state:readonly Combatant[],r:ActionRequest,g:StrikeGeometry,b:NativeAttackBinding,random:RandomSource,decisions:readonly DamageDecision[]=[],paid=false){
 const windows=createDamageWindows(r,decisions);
 const reason=nativeRegenerationIssue(state,g.encounter.id,g.regeneration)??b.issue(state,paid);if(reason)throw Error(reason);
 const actor=state.find(a=>a.id===r.actorId)!,target=state.find(a=>a.id===r.targetIds[0])!;
 const plan=b.plan(state,random,paid),roll=dieRollerFromRandom(random);
 assertRegenerationMutation(state,plan.state,undefined,g.regeneration);
 let working=plan.state;
 const events:RuleEvent[]=[];
 const event=(type:RuleEvent['type'],data:RuleEvent['data'],targetId:string,actorId=actor.id,actionId=r.actionId)=>events.push({id:r.id+':attack:'+events.length,transactionId:r.id,actorId,actionId,targetIds:[targetId],type,data});
 const tell=(told:readonly {detail:string;targetId:string}[])=>told.forEach(t=>event('check.after',{kind:'class-feat',label:'Reaction',detail:t.detail},t.targetId,t.targetId));
 tell(plan.notes??[]);
 if(plan.check){
   const {natural,total,ac,degree}=plan.check;
   event('check.degree',{degree,natural,total,itemName:plan.label},target.id);
   if(target.side==='enemy'){
     const incoming=deduceBaseTargetFromRoll(natural,total,degree,ac-target.ac);
     working=updateCombatantsWithEnemyIntel(working,target.id,intel=>({...intel,baseAc:mergeBound(intel.baseAc,incoming)}));
   }
 }else if(plan.skipped)event('check.after',{reason:plan.skipped,itemName:plan.label},target.id);
 // Trickster's Mirrors may take the hit instead: only what splashes past the target still lands.
 const defense=plan.check&&settleVesselDefense(working,{id:r.id,rootId:r.id},actor.id,target.id,plan.check.degree,g,roll,!!b.strike);
 if(defense){working=defense.state;events.push(...defense.events);}
 const onMirror=(id:string)=>!!defense?.intercepted&&id===target.id;
 // Shields of the Spirit: an enemy that makes this attack against a shielded ally takes spirit damage, hit or miss.
 if(plan.check){const shield=settleSpiritShieldDamage(working,{id:r.id,rootId:r.id},actor.id,target.id,g,roll);working=shield.state;events.push(...shield.events);}
 const damagedTargets=new Set<string>(),resisted=new Map<string,readonly ReactionResistance[]>();
 for(const d of plan.damage){
   if(onMirror(d.targetId)&&!d.splash)continue;
   const victim=working.find(a=>a.id===d.targetId);
   if(!victim)throw Error('Missing attack recipient');
   if(!b.damageWindows&&damageReactionCandidate(working,victim.id,!!d.magical,d.amount))throw Error('Damage reaction became eligible');
   const splashAmount=d.splash?d.amount:d.splashAmount??0;
   if(!Number.isSafeInteger(splashAmount)||splashAmount<0||splashAmount>d.amount)throw Error('Invalid planned splash component');
   const packets=[...(d.amount===0?[{type:d.type,amount:0}]:[]),...(d.amount>splashAmount?[{type:d.type,amount:d.amount-splashAmount}]:[]),...(splashAmount?[{type:d.type,amount:splashAmount,tags:['splash-damage']}]:[])];
   const castable=!!b.damageWindows&&d.amount>0&&mayCastReactionSpell(working),given=resisted.get(victim.id)??[];
   const left=(now:readonly Combatant[],given:readonly ReactionResistance[])=>resolveCombatDamageMitigation(now,now.find(a=>a.id===d.targetId)!,{targetId:d.targetId,rawDamage:d.amount,damageType:d.type,isCrit:d.isCrit,extra:{auraTileMap:g.tileMap,attackerId:actor.id,criticalAttack:d.isCrit,magical:d.magical,...(d.spell?{spell:true}:{}),damageSource:d.damageSource,alchemicalSplash:d.alchemicalSplash,packets,reactionResistances:given}});
   const mitigated=(castable||victim.lifelink||mayChooseSurvival(victim)||mayRedirectDamage(working,victim.id))&&b.damageWindows?left(working,given).total:undefined;
   const protectedDamage=windows.protect(working,victim.id,!!d.magical,packets,plan.label,roll,mitigated,{critical:d.isCrit},castable?{left,given,attackerId:actor.id,...(b.strike&&!d.splash?{strike:true}:{}),ground:strikeSpellGround(g)}:undefined);
   // Resistance against this attack holds for all of its damage.
   if(protectedDamage.reactionResistances)resisted.set(victim.id,protectedDamage.reactionResistances);
   assertRegenerationMutation(working,protectedDamage.state,undefined,g.regeneration);
   working=protectedDamage.state;
   const amount=protectedDamage.packets.reduce((n,p)=>n+p.amount,0);
   const boneArmor=planDamageTriggeredRetaliation(working,d.targetId,[{type:d.type,amount}],g.tileMap);
   const result=applyCombatDamage(working,{targetId:d.targetId,rawDamage:amount,damageType:d.type,isCrit:d.isCrit,extra:{auraTileMap:g.tileMap,lifelinkOwnerId:protectedDamage.lifelinkOwnerId,phaseFamiliarResistance:protectedDamage.phaseFamiliarResistance,...(resisted.has(d.targetId)?{reactionResistances:resisted.get(d.targetId)}:{}),...(protectedDamage.magicShieldHardness===undefined?{}:{magicShieldHardness:protectedDamage.magicShieldHardness}),attackerId:actor.id,criticalAttack:d.isCrit,magical:d.magical,...(d.spell?{spell:true}:{}),damageSource:d.damageSource,alchemicalSplash:d.alchemicalSplash,packets:protectedDamage.packets,...(d.persistent||d.additionalPersistent?.length?{persistent:[...(d.persistent?[d.persistent]:[]),...(d.additionalPersistent??[])],persistentOrigin:{sourceId:actor.id,applicationId:r.id}}:{}),...('orcFerocity' in protectedDamage?{orcFerocity:protectedDamage.orcFerocity}:{}),...('sacrifice' in protectedDamage?{sacrifice:protectedDamage.sacrifice}:{}),boneArmor}},g.turnOwnerId,roll,directRegenerationDamageAuthority(g.regeneration,d.targetId,!!boneArmor));
   working=result.state;
   if(result.damage>0)damagedTargets.add(d.targetId);
   event('damage.after',{amount:result.damage,hpLost:result.hpDamage,damageType:d.type,splash:!!d.splash,itemName:plan.label},protectedDamage.lifelinkOwnerId??d.targetId);
   for(const hit of result.boneArmor?.hits??[])event('damage.after',{amount:hit.amount,hpLost:hit.hpLost,damageType:'piercing'},hit.targetId,d.targetId,'creature:bone-armor');
 }
 if(plan.condition&&!onMirror(plan.condition.targetId)&&(!plan.condition.requiresDamage||damagedTargets.has(plan.condition.targetId))){
   const row=plan.condition;
   const next=settleRegenerationConditionOutcome(working,row.targetId,g.turnOwnerId,g.regeneration,protectedByRegeneration=>settleCombatConditionGrants(working,row.targetId,[row.condition],{sourceId:actor.id,applicationId:r.id},protectedByRegeneration));
   working=next;
   event('condition.apply',{condition:row.condition.name},row.targetId);
 }
 for(const rider of plan.saveRiders??[]){
   const recipient=working.find(c=>c.id===rider.targetId);
   if(!recipient||recipient.defeated||recipient.mergedFamiliar||explicitEffectTraitImmunities(recipient,rider.traits,'area',actor).length||
     rider.traits.includes('olfactory')&&recipient.immunities?.some(t=>t.trim().toLowerCase()==='olfactory'))continue;
   const result=resolveRolledEffectSave(recipient,rider.save,roll(20),rider.dc,rider.traits,[],actor.traits,{magical:false});
   const degrees:readonly DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
   const degree=rider.upgrade?degrees[Math.min(3,degrees.indexOf(result.degree)+1)]:result.degree;
   event('check.degree',{degree,natural:result.natural,total:result.rollTotal,dc:rider.dc,save:rider.save,itemName:plan.label},recipient.id);
   const grants=rider.outcomes[degree]??[];
   if(grants.length){
     working=settleRegenerationConditionOutcome(working,recipient.id,g.turnOwnerId,g.regeneration,protectedByRegeneration=>settleCombatConditionGrants(working,recipient.id,grants,{sourceId:actor.id,applicationId:r.id},protectedByRegeneration));
     for(const grant of grants)event('condition.apply',{condition:grant.name},recipient.id);
   }
 }
 if(b.strike||b.source.kind==='spell')for(const history of planHostileTargetHistory(working,r.id,r.actorId,r.targetIds,b.source))working=applyHostileTargetHistory(working,history);
 if(b.afterEffects){const next=b.afterEffects(working,plan,roll,tell);assertRegenerationMutation(working,next,undefined,g.regeneration);working=next;}
 if(plan.terrainGrant)working=grantCombatTerrain(working,g.encounter,plan.terrainGrant);
 windows.finish();
 const final=reconcileCombatMutation(state,working);
 assertRegenerationMutation(working,final,undefined,g.regeneration);
 return {state:final,events,terrainGrant:plan.terrainGrant};
}
/** One ActionResolver adapter for native attack activities. Preview is pure;
 * execution and replay use the same trusted plan and exact random tape. */
export function routeNativePlannedAttack(snapshot:RuleSnapshot<Combatant[]>,r:ActionRequest,g:StrikeGeometry,b:NativeAttackBinding,random:RandomSource,decision?:ReactionDecision){
 const phaseKind=regenerationPhaseKind('planned-attack-v1',g.regeneration);
 const registry=new RuleRegistry(),source=b.source;
 // The snapshot keeps the state before the action until it settles, so a resume finds the same answer.
 const ground={encounter:g.encounter,tileMap:g.tileMap,strike:g},attacker=snapshot.state.find(a=>a.id===r.actorId);
 const answers=(found:ReturnType<typeof manipulateThreats>)=>found.some(({reactor,weapon})=>!strikePilotIssues(snapshot.state,reactor.id,r.actorId,weapon.id,g,'reaction',0).length);
 const opened=rootReactionWindowsEnabled(g)&&!!attacker&&b.cost>0&&(b.traits.includes('manipulate')&&answers(manipulateThreats(snapshot.state,attacker,ground))||!!b.ranged&&answers(rangedAttackThreats(snapshot.state,attacker,ground)));
 const debit=opened&&!b.pay?planCombatActionDebit(snapshot.state,r.actorId,b.cost,b.traits.includes('attack')?1:0):undefined;
 const charge=(state:readonly Combatant[])=>{if(b.pay)return b.pay(state);if(!debit)throw Error('Attack debit unavailable');return applyCombatActionDebit(state,debit);};
 // A plan that charges for itself sees the state with that charge taken back, and nothing else changed.
 const paidBy=opened&&!b.pay&&debit?charge(snapshot.state):undefined;
 const uncharged=(state:readonly Combatant[]):Combatant[]=>!paidBy?[...state]:state.map(c=>{
  const before=snapshot.state.find(a=>a.id===c.id),after=paidBy.find(a=>a.id===c.id);
  if(!before||!after||before===after)return c;
  const next={...c} as Record<string,unknown>,was=before as unknown as Record<string,unknown>,then=after as unknown as Record<string,unknown>;
  for(const key of new Set([...Object.keys(was),...Object.keys(then)]))if(JSON.stringify(was[key])!==JSON.stringify(then[key])){
   if(typeof was[key]==='number'&&typeof then[key]==='number')next[key]=(next[key] as number)+(was[key] as number)-(then[key] as number);
   else if(JSON.stringify(next[key])===JSON.stringify(then[key]))next[key]=was[key];
  }
  return next as unknown as Combatant;
 });
 const def:ActionDefinition={id:source.id,source,automation:'automated',traits:{action:b.traits.map(id=>({id}))},costs:[{id:source.id+':actions',resource:'actions',amount:b.cost}],target:{min:1,max:1,kind:'creature'},effects:[{id:source.id+':attack',type:'attack.planned',data:{}}]};
 registry.registerAction(def);
 const issues=(state:readonly Combatant[])=>{const message=nativeRegenerationIssue(state,g.encounter.id,g.regeneration)??b.issue(state);return message?[{code:'attack-unavailable',ruleId:r.actionId,message}]:[];};
 const run=(state:readonly Combatant[],rng:RandomSource,decisions:readonly DamageDecision[])=>{
   const result=settle(uncharged(state),r,g,b,rng,decisions,opened&&!!b.pay);
   const change:StateChange={id:r.id+':attack',entityId:r.actorId,type:'attack.planned',source,data:result.terrainGrant?{terrainGrant:attackJson(result.terrainGrant)}:{}};
   return {changes:[change],events:result.events,trace:[]};
 };
 const reactionStart=opened?createCastReactionStart(ground,r,b.traits.includes('manipulate')?true:{id:r.actionId,traits:[]},!!b.ranged,(state,change)=>mutate(state,change),()=>({status:'continue',changes:[],events:[],trace:[]}),undefined,source.kind==='spell'||b.traits.includes('impulse')):undefined;
 const ports:ResolverPorts<Combatant[]>={
  context:(_s,d,q)=>({actorId:q.actorId,targetIds:q.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{}}),
  validate:state=>issues(state),effectSupport:state=>issues(state),
  // The trusted planner owns payment once, together with its outcome.
  pay:(_state,a)=>{if(a.costs.length!==1||a.costs[0].amount!==b.cost)throw Error('Unsupported activity cost');return opened?[{id:r.id+':debit',entityId:r.actorId,type:'attack.debit',source,data:{}}]:[];},
  onStart:(state,action,_event,rng)=>reactionStart?reactionStart.open(state,action,rng):{status:'continue',changes:[],events:[],trace:[]},
  resumeStart:(state,action,value,response,rng)=>{if(!reactionStart)throw Error('No attack start window');return reactionStart.resume(state,action,value,response,rng);},
  resolve(){throw Error('Planned attack requires phased resolution');},
  // A reaction can leave the attacker unable to finish: the actions are gone all the same.
  resolvePhased:(state,_action,rng)=>opened&&b.issue(uncharged(state),!!b.pay)?{status:'continue',changes:[],events:[{id:r.id+':lost',transactionId:r.id,actorId:r.actorId,actionId:r.actionId,targetIds:r.targetIds,type:'check.after',data:{reason:b.issue(uncharged(state),!!b.pay)!,itemName:source.name}}],trace:[]}:damagePhase(phaseKind,rng,(tape,decisions)=>run(state,tape,decisions)),
  resumeResolution:(state,_action,value,choice,rng,history)=>resumeDamagePhase(phaseKind,rng,value,choice,history,(tape,decisions)=>run(state,tape,decisions)),
  mutate:(state,change)=>mutate(state,change),
  finalize:(_initial,_state,_request,_action,status)=>status==='disrupted'&&b.lost?[{id:r.id+':lost',entityId:r.actorId,type:'attack.lost',source,data:{}}]:[],
 };
 function mutate(state:Readonly<Combatant[]>,change:StateChange):Combatant[]{
   if(change.type==='attack.debit'){
    if(!opened||change.id!==r.id+':debit'||change.entityId!==r.actorId)throw Error('Invalid attack debit');
    return charge(state);
   }
   if(change.type==='attack.lost'){
    if(!b.lost||change.id!==r.id+':lost'||change.entityId!==r.actorId)throw Error('Invalid disrupted attack');
    return b.lost(state);
   }
   if(opened&&change.type!=='attack.planned')return combatMutate([...state],change,g.regeneration,g);
   if(change.type!=='attack.planned'||change.id!==r.id+':attack'||change.entityId!==r.actorId)throw Error('Invalid attack receipt');
   const tape=[...(change.data.tape as readonly number[])];
   const result=settle(uncharged(state),r,g,b,{next:()=>{const v=tape.shift();if(v===undefined)throw Error('Attack dice missing');return v;}},change.data.decisions as unknown as readonly DamageDecision[],opened&&!!b.pay);
   if(tape.length)throw Error('Unused attack dice');
   if(!equalJson(change.data.terrainGrant??null,result.terrainGrant?attackJson(result.terrainGrant):null))throw Error('Attack terrain evidence mismatch');
   return result.state;
 }
 const native=new ActionResolver(registry,ports,COMBAT_RULESET_VERSION);
 if(decision){
   const original=snapshot.pending?.request??snapshot.receipts.find(x=>x.request.id===decision.transactionId)?.request;
   if(!original||!sameRequest(original,r))return {kind:'unsupported' as const,reason:'Native attack request changed'};
   return {kind:'native' as const,result:native.resume(snapshot,decision,snapshot.revision,random)};
 }
 // Never fall back to a second execution for an existing transaction ID or pending action.
 if(snapshot.pending||snapshot.receipts.some(receipt=>receipt.request.id===r.id))return {kind:'native' as const,result:native.execute(snapshot,r,snapshot.revision,random)};
 const preview=native.availability(snapshot,r);
 if(!preview.allowed)return {kind:'unsupported' as const,reason:preview.issues.map(i=>i.message).join('; ')};
 return {kind:'native' as const,result:native.execute(snapshot,r,snapshot.revision,random)};
}
