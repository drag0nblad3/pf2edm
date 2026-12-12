import {deliveryFamiliar,deliveryRoute,settleDelivery} from './spellDelivery';
import {isImmuneToSpell} from './spellImmunity';
import {isBardComposition,clearBardComposition} from './bardComposition';
import {witchHex} from './witchPatrons';
import {openWitchPatronTrigger} from './witchPatronEffects';
import {primitiveSpellRow,primitiveSpellIssue,bindPrimitiveSpellAction,primitiveEmanationTargets} from './primitiveSpellBinding';
import {planMidTurnStunSettlement,applyMidTurnStunSettlement} from './combatTurnSettlement';
import {combatLightsForState} from './wispAbilities';
import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,RuleSource,RuleEvent,ReactionDecision,EventResolution} from '../core/contracts';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {rangedAttackThreats,rootManipulateReactionIssue,rootReactionWindowsEnabled} from './manipulateReactionDriver';
import {createCastReactionStart} from './spellCastReaction';
import {mutate as combatMutate} from './basicCombatState';
import {RuleRegistry} from '../core/ruleRegistry';
import {EffectRegistry,type EffectInvocation} from '../core/effectRegistry';
import {buildRecipientEffectPlan} from './recipientEffectPlan.mjs';
import {registerCompiledRecipientPrimitives,applyCompiledRecipientChange,type CompiledRecipientBinding} from './compiledRecipientEffect';
import type {RuleSnapshot} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {planSpellCastDebit} from './spellCastDebit';
import type {CastExecutionSelection} from './spellCastResources';
import {applyLiveCompiledEffect,liveCompiledEffectIssue} from './liveCompiledEffects';
import {spellActionTraits,spellEffectImmunity,rollSpellDisruption,spellCastingIssue} from './spellDisruption';
import {planProjectileAllocation} from './spellAllocation';
import {resolveSpellTargetSelection} from './spellTargetSelection';
import {validateSpellPoint,resolveSpellArea} from './spellTargeting';
import {planAtomicSaveTargets} from './atomicSpellTargetPlan';
import {isRecord} from '../core/predicates';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkLineAndCover,getTargetVisibilityState} from '../../combatEngine';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {selfConditionSpellBinding,registerSelfConditionSpellGrant,applySelfConditionSpellGrant,SELF_CONDITION_CHANGE,SELF_CONDITION_GRANT} from './selfConditionSpell';

const costs=[1,2,3] as const;
const actionId=(cost:number)=>'spell:compiled-effect:'+cost;
const source:RuleSource={id:'spell:compiled-effect',kind:'spell',name:'Cast a reviewed effect'};
const compiledRegistry=new RuleRegistry();
const conditionRegistry=new RuleRegistry();
const applyEffectId='apply';
for(const cost of costs)compiledRegistry.registerAction({id:actionId(cost),source,automation:'automated',traits:{},
 costs:[{id:actionId(cost)+':actions',resource:'actions',amount:cost}],target:{min:1,max:1,kind:'creature'},
 effects:buildRecipientEffectPlan({applyId:applyEffectId})});
for(const cost of costs)conditionRegistry.registerAction({id:actionId(cost),source,automation:'automated',traits:{},costs:[{id:actionId(cost)+':actions',resource:'actions',amount:cost}],target:{min:1,max:1,kind:'creature'},effects:buildRecipientEffectPlan({applyId:applyEffectId}).map((effect,index)=>index===1?{...effect,type:SELF_CONDITION_GRANT,data:{}}:effect)});
export function compiledEffectSpellRequest(id:string,selection:CastExecutionSelection,targetId:string|readonly string[]):ActionRequest{
 return {id,actorId:selection.actorId,actionId:actionId(selection.actionCost),targetIds:typeof targetId==='string'?[targetId]:[...targetId],choices:{optionKey:selection.optionKey,rank:selection.rank,...(selection.programChoice!==undefined?{programChoice:selection.programChoice}:{})}};
}
export function compiledAllocatedSpellRequest(id:string,selection:CastExecutionSelection,projectileTargets:readonly string[]):ActionRequest{
 const request=compiledEffectSpellRequest(id,selection,[...new Set(projectileTargets)]);
 return {...request,choices:{...request.choices,projectileTargets:[...projectileTargets]}};
}
/** Area selections use the same authoritative geometry plan as native area
 * saves. Client coordinates are a choice, never a supplied recipient list. */
export function compiledAreaSpellRequest(id:string,selection:CastExecutionSelection,aim:{x:number;y:number}|undefined,state:readonly Combatant[],spell:SpellEntry,g:StrikeGeometry):ActionRequest|undefined{
 const caster=state.find(a=>a.id===selection.actorId);
 const profile=caster&&primitiveSpellRow(spell,caster,selection.actionCost,selection.programChoice);
 if(caster&&profile?.terrainOnly){
  if(!aim||!resolveSpellArea(spell,caster,aim,profile.rangeFt,g.encounter,g.tileMap))return;
  const request=compiledEffectSpellRequest(id,selection,[]);
  return {...request,choices:{...request.choices,areaAim:{x:aim.x,y:aim.y}}};
 }
 const plan=planAtomicSaveTargets(state,selection.actorId,spell,{kind:'area',aim},g.encounter,g.tileMap);
 if(!plan.ok||!plan.plan.targets.length&&!profile?.areaTerrain)return;
 const request=compiledEffectSpellRequest(id,selection,plan.plan.targets.map(t=>t.id));
 return {...request,choices:{...request.choices,areaAim:aim?{x:aim.x,y:aim.y}:null}};
}
function selectionFor(request:ActionRequest):CastExecutionSelection|undefined{
 const cost=costs.find(c=>actionId(c)===request.actionId),key=request.choices?.optionKey,rank=request.choices?.rank,programChoice=request.choices?.programChoice;
 if(!cost||typeof key!=='string'||typeof rank!=='number'||Object.keys(request.choices??{}).some(k=>k!=='optionKey'&&k!=='rank'&&k!=='projectileTargets'&&k!=='areaAim'&&k!=='deliveryId'&&k!=='programChoice')||programChoice!==undefined&&typeof programChoice!=='string')return;
 return {actorId:request.actorId,optionKey:key,rank,actionCost:cost,...(typeof programChoice==='string'?{programChoice}:{})};
}
function makeResolver(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,expectedSpell?:SpellEntry){
 const selection=selectionFor(request);
 const plan=selection?planSpellCastDebit(snapshot.state,selection,expectedSpell):undefined;
 const spell=plan?.ok?plan.spell:undefined;
 const definition=spell?.compiledEffect;
 const owner=snapshot.state.find(c=>c.id===request.actorId);
 const marker=spell&&owner?selfConditionSpellBinding(spell,owner):undefined;
 const profile=spell&&owner&&selection?primitiveSpellRow(spell,owner,selection.actionCost,selection.programChoice):undefined;
 const deliveryId=request.choices?.deliveryId;
 const courier=deliveryId!==undefined&&owner&&profile&&!spell?.itemActivation?deliveryFamiliar(snapshot.state,owner,profile):undefined;
 const castingSpell=spell&&profile?.vitality&&profile.cost>=2?{...spell,traits:[...new Set([...(spell.traits??[]),'concentrate'])]}:spell;
 const projectileTargets=request.choices?.projectileTargets;
 const allocationFor=(state:readonly Combatant[])=>{
  const caster=state.find(c=>c.id===request.actorId);
  if(!profile?.allocation||!caster||!Array.isArray(projectileTargets)||!projectileTargets.every(id=>typeof id==='string'))return;
  const allocation=planProjectileAllocation(profile.allocation,caster,projectileTargets as string[],state,profile.row.rangeFt,g.encounter,g.tileMap);
  if(!allocation.ok||JSON.stringify(allocation.allocations.map(a=>a.target.id))!==JSON.stringify(request.targetIds))return;
  return new Map(allocation.allocations.map(a=>[a.target.id,a.count]));
 };
 const allocatedCounts=allocationFor(snapshot.state);
 const aim=request.choices?.areaAim;
 const areaPlanFor=(state:readonly Combatant[])=>{
  if(!profile?.area||!spell||aim===undefined||aim!==null&&(!isRecord(aim)||Object.keys(aim).length!==2||!Number.isSafeInteger(aim.x)||!Number.isSafeInteger(aim.y)))return;
  const point=aim===null?undefined:{x:Number(aim.x),y:Number(aim.y)};
  if(profile.terrainOnly){
   const caster=state.find(a=>a.id===request.actorId&&!a.defeated);
   if(!caster||!point||request.targetIds.length)return;
   const area=resolveSpellArea(spell,caster,point,profile.rangeFt,g.encounter,g.tileMap);
   return area?{area,targets:[] as {id:string;coverBonus:number}[]}:undefined;
  }
  const p=planAtomicSaveTargets(state,request.actorId,spell,{kind:'area',aim:point},g.encounter,g.tileMap);
  if(!p.ok||JSON.stringify(p.plan.targets.map(t=>t.id))!==JSON.stringify(request.targetIds))return;
  return p.plan;
 };
 const areaPlan=areaPlanFor(snapshot.state);
 const areaCover=areaPlan&&new Map(areaPlan.targets.map(t=>[t.id,t.coverBonus]));
 const areaCells=profile?.areaTerrain?(state:readonly Combatant[])=>{const caster=state.find(a=>a.id===request.actorId&&!a.defeated);const area=caster&&spell&&isRecord(aim)&&Number.isSafeInteger(aim.x)&&Number.isSafeInteger(aim.y)?resolveSpellArea(spell,caster,{x:Number(aim.x),y:Number(aim.y)},profile.rangeFt,g.encounter,g.tileMap):undefined;return area&&[...area.cells].filter(k=>g.tileMap.get(k)?.terrain!=='wall').map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};});}:undefined;
 const registry=profile?new RuleRegistry():marker?conditionRegistry:compiledRegistry;
 const primitive=profile&&plan?.ok&&owner?bindPrimitiveSpellAction(registry,request.actionId,profile,plan,owner,g,allocatedCounts,areaCover,areaCells,courier?.id):undefined;
 const actualSource:RuleSource=primitive?registry.action(request.actionId)!.source:spell?{id:spell.id,kind:'spell',name:spell.name,...(spell.sourceBook?{origin:spell.sourceBook}:{})}:source;
 const application={id:request.id+':effect',originId:request.actorId,recipientId:profile?.areaTerrain?request.actorId:request.targetIds[0],encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId};
 const ground={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 // A ranged spell attack is a ranged attack for Reactive Strike's trigger.
 const rangedAttackCast=!!profile&&JSON.stringify(profile.steps).includes('"rangeMode":"ranged"');
 const getActors=(state:readonly Combatant[],recipientId=application.recipientId)=>({caster:state.find(c=>c.id===request.actorId),target:state.find(c=>c.id===recipientId)});
 const issueFor=(state:readonly Combatant[])=>{
  if(!selection||!plan?.ok||!spell||(!definition&&!marker&&!primitive))return 'Invalid or unavailable reviewed effect cast';
  if(projectileTargets!==undefined&&!profile?.allocation)return 'Unexpected projectile allocation';
  if(aim!==undefined&&!profile?.area)return 'Unexpected area aim';
  if(request.targetIds.length<(primitive&&profile?.areaTerrain?0:1)||request.targetIds.length>(primitive&&profile?profile.maxTargets:1)||new Set(request.targetIds).size!==request.targetIds.length||new Set(state.map(c=>c.id)).size!==state.length)return 'Invalid target identity';
  const {caster,target}=getActors(state);
  if(!caster||!target||caster.side!=='pc'||(!primitive&&target.side!=='pc')||target.defeated||caster.defeated||caster.id!==g.turnOwnerId||caster.masterCombatantId||caster.companionKind||(!profile?.linkedRecipient&&(target.masterCombatantId||target.companionKind)))return 'Unsupported recipient or caster';
  if(deliveryId!==undefined&&(!primitive||!courier||deliveryId!==courier.id||request.targetIds.length!==1||
     !deliveryRoute(state,caster,courier,target,g.encounter,g.tileMap)))return 'Spell Delivery requires an unused familiar in your space and a clear Stride to the target';
  if(!marker&&!primitive&&(spell.manualOnly||spell.ruleStatus==='resolved'||!spell.rankProfiles||spell.castVariants||!Array.isArray(spell.traits)||spell.saveType||spell.isSpellAttack||spell.damageFormula||spell.damageComponents||spell.damageType||spell.healFormula||spell.persistentDamage||spell.conditionApplied||spell.saveOutcomes||spell.saveImmunity||spell.targetCount||spell.areaRadiusFt||spell.lightEffect||spell.summonSubtype))return 'Only explicit rank-profile effect-only casts supported';
  if(primitive&&profile){
   if(profile.areaTerrain&&(caster.mountedOnId||caster.mountedRiderId||!areaCells?.(state)?.length))return 'Invalid ground area caster or placement';
   if(profile.allocation?!allocationFor(state):projectileTargets!==undefined)return 'Invalid projectile allocation';
   if(profile.area){if(!areaPlanFor(state))return 'Invalid area recipients or geometry';}
   else if(profile.emanation){
    const ids=primitiveEmanationTargets(state,caster,profile,g);
    if(!ids||JSON.stringify(ids)!==JSON.stringify(request.targetIds))return 'Invalid emanation recipients';
   }else if(!profile.allocation&&profile.maxTargets>1){
    const targets=resolveSpellTargetSelection(caster,spell,request.targetIds,state,profile.row.rangeFt,g.encounter,g.tileMap);
    if(!targets.ok)return 'Invalid primitive target selection: '+targets.reason;
   }
   for(const id of request.targetIds){
    const recipient=state.find(c=>c.id===id);
    if(!recipient||recipient.defeated||!profile.linkedRecipient&&(recipient.masterCombatantId||recipient.companionKind))return 'Unsupported recipient';
    const issue=primitiveSpellIssue(state,caster,recipient,spell,plan,profile,g,courier?.id);if(issue)return issue;
    if(!profile.linkedRecipient&&!profile.emanation&&!profile.area&&caster.id!==id&&getTargetVisibilityState(caster,recipient,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state==='hidden')return 'Hidden target not migrated';
   }
  }else if(spell.targetType==='self'){
   if(caster.id!==target.id||spell.rangeFt!==0)return 'Self target required';
  }else if(spell.targetType==='singleAlly'){
   if(!Number.isSafeInteger(spell.rangeFt)||spell.rangeFt<=0||!validateSpellPoint(caster,target,spell.rangeFt,g.encounter,g.tileMap).ok)return 'Invalid allied target or range';
  }else return 'Unsupported effect target';
  if(castingSpell&&spellCastingIssue(caster,castingSpell))return 'Casting traits restricted';
  if((spell.traits??[]).some(t=>['flourish','finisher','stance',...(!primitive?['attack']:[])].includes(t.trim().toLowerCase())))return 'Unsupported casting trait';
  if(caster.conditions.some(c=>['Hidden','Undetected','Confused','Fleeing','Guidance',...(primitive?[]:['Sure Strike'])].includes(c.name)))return 'Unsupported caster condition';
  if(!profile?.linkedRecipient&&!profile?.emanation&&!profile?.area&&caster.id!==target.id&&getTargetVisibilityState(caster,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state==='hidden')return 'Hidden target not migrated';
  // Primitive casts open the shared Reactive Strike window (castReactionWindow); others fail closed.
  if(spellActionTraits(spell).includes('manipulate')&&(primitive?rootManipulateReactionIssue(state,caster,ground):reactiveStrikeCandidates(caster,caster,state,'manipulate',(a,p)=>!checkLineAndCover(a.x,a.y,p.x,p.y,g.tileMap).blocked).length))return 'Casting reaction requires manual resolution';
  if(primitive&&rangedAttackCast&&!spellActionTraits(spell).includes('manipulate')&&rangedAttackThreats(state,caster,ground).length&&!rootReactionWindowsEnabled(g))return 'Ranged casting reaction requires manual resolution';
  if(primitive)return;
  if(marker)return marker.prohibited.some(n=>caster.conditions.some(c=>c.name===n))?'Self condition spell on cooldown':undefined;
  if(!definition)return 'Missing compiled effect';
  const issue=liveCompiledEffectIssue(definition);
  if(issue)return issue;
  try{applyLiveCompiledEffect(state,definition,application);}catch(e){return e instanceof Error?e.message:'Invalid effect application';}
 };
 const validate=(state:readonly Combatant[])=>{const issue=issueFor(state);return issue?[{code:'compiled-effect-cast',ruleId:request.actionId,message:issue,source:actualSource}]:[];};
 const event=(suffix:string,data:RuleEvent['data'],recipientId?:string):RuleEvent=>({id:request.id+':'+suffix+(recipientId?':'+recipientId:''),type:'check.after',transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:recipientId?[recipientId]:request.targetIds,data});
 const bind=():CompiledRecipientBinding=>{
  if(!definition)throw Error('Effect definition unavailable');
  return {definition,encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,changeType:'spell.compiled-effect'};
 };
 // The shared primitive owns the change payload. Retain the exact legacy
 // application and receipt identity; mutation revalidates the same invocation.
 const effectInvocation=():EffectInvocation=>{
  const d=registry.action(request.actionId);if(!d)throw Error('Unknown effect action');
  return {action:{definition:d,context:{source:d.source,actionId:d.id,actorId:request.actorId,targetIds:request.targetIds,traits:{},options:[],facts:{},instance:{id:request.id,rootId:request.id,actionId:d.id,actorId:request.actorId,mode:'ordinary'}},costs:d.costs,modifiers:[],exceptions:[]},effect:d.effects[1],index:1,occurrenceId:JSON.stringify([request.id,applyEffectId])};
 };
 const effects=primitive?.effects??new EffectRegistry<Combatant[]>();
 if(marker)registerSelfConditionSpellGrant(effects,marker);
 registerCompiledRecipientPrimitives(effects,{bind,...(primitive?{targetScoped:true as const}:{}),eligibility:(state,v,random)=>{
   if(!spell)throw Error('Effect spell unavailable');
   const {caster,target}=getActors(state,v.targetId),events:RuleEvent[]=[];
   if(!caster||!target||caster.defeated||target.defeated)throw Error('Effect recipient no longer eligible');
   if(spellEffectImmunity(target,spell).length||profile?.row.allDegreeImmunity&&isImmuneToSpell(target,spell,caster.id,g.encounter.id))return {outcome:'immune',events:[event('immune',{immune:true},v.targetId)]};
   if(!profile?.linkedRecipient&&!profile?.emanation&&!profile?.area&&caster.id!==target.id){
    const visibility=getTargetVisibilityState(caster,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones);
    if(visibility.flatCheckDC){
     const flat=resolveFlatCheck(visibility.flatCheckDC,dieRollerFromRandom(random));
     events.push(event('target-flat',{natural:flat.natural,dc:visibility.flatCheckDC,success:flat.success},v.targetId));
     if(!flat.success)return {outcome:'missed',events};
    }
   }
   return {outcome:'eligible',events};
 }});
 const disruptionStart=(state:readonly Combatant[],random:RandomSource):EventResolution=>{
   if(!spell)throw Error('Effect spell unavailable');
   const interruption=rollSpellDisruption(getActors(state).caster!,castingSpell??spell,dieRollerFromRandom(random));
   if(interruption.success&&courier){
     const {caster,target}=getActors(state);
     const active=caster&&deliveryFamiliar(state,caster,profile);
     const move=active&&caster&&target&&active.id===courier.id&&deliveryRoute(state,caster,active,target,g.encounter,g.tileMap);
     if(!move)return {status:'disrupted',changes:[],events:[event('delivery-failed',{success:false})],trace:[]};
     return {status:'continue',changes:[{id:request.id+':delivery',type:'spell.delivery',entityId:courier.id,source:actualSource,
       data:{targetId:target!.id,path:[...move.path]}}],events:[event('delivery',{success:true,familiarId:courier.id})],trace:[]};
   }
   return {status:interruption.success?'continue':'disrupted',changes:interruption.success&&primitive&&isBardComposition(spell)?[{id:request.id+':composition-replace',type:'spell.composition-replace',entityId:request.actorId,source:actualSource,data:{}}]:[],events:interruption.dc===null?[]:[event('casting-flat',{natural:interruption.natural,dc:interruption.dc,success:interruption.success,sources:interruption.sources})],trace:[]};
 };
 const castStart=primitive&&castingSpell?createCastReactionStart(ground,request,castingSpell,rangedAttackCast,(state,change)=>ports.mutate(state,change),disruptionStart):undefined;
 const ports:ResolverPorts<Combatant[]>={
  context:(_state,d,r)=>({actorId:r.actorId,targetIds:r.targetIds,source:d.source,actionId:d.id,traits:castingSpell?{action:spellActionTraits(castingSpell).map(id=>({id}))}:{},options:[],facts:{}}),
  validate,
  pay:(_state,action)=>{
   if(!selection||action.costs.length!==1||action.costs[0].amount!==selection.actionCost)throw Error('Invalid effect cast payment');
   return [{id:request.id+':debit',entityId:request.actorId,type:'spell.debit',source:actualSource,data:{optionKey:selection.optionKey,rank:selection.rank,cost:selection.actionCost,...(selection.programChoice!==undefined?{programChoice:selection.programChoice}:{})}}];
  },
  finalize:(initial,state,request,action,status)=>{
   const changes=planMidTurnStunSettlement(initial,state,g.turnOwnerId,request,action.definition.source);
   if(status==='completed'&&primitive&&spell&&witchHex(spell)&&openWitchPatronTrigger([...state],request.actorId,g.round).some((actor,i)=>actor!==state[i]))
    changes.push({id:request.id+':hex-patron',type:'spell.hex-patron',entityId:request.actorId,source:actualSource,data:{round:g.round}});
   return changes;
  },
  mutate:(state,change)=>{
    if(change.type==='combat.midturn-stun')return applyMidTurnStunSettlement(state,change);
    if(change.type==='spell.composition-replace'){
     if(!primitive||!spell||!isBardComposition(spell)||change.id!==request.id+':composition-replace'||change.entityId!==request.actorId||change.source.id!==actualSource.id)throw Error('Unbound composition replacement receipt');
     return clearBardComposition([...state],change.entityId);
    }
    if(change.type==='spell.hex-patron'){
     if(!primitive||!spell||!witchHex(spell)||change.id!==request.id+':hex-patron'||change.entityId!==request.actorId||change.data.round!==g.round||change.source.id!==actualSource.id)throw Error('Unbound hex patron receipt');
     return openWitchPatronTrigger([...state],change.entityId,g.round);
    }
   if(!selection||!spell||(!definition&&!marker&&!primitive))throw Error('Effect definition unavailable');
   if(change.type==='spell.delivery'){
     const {caster,target}=getActors(state);
     const active=caster&&deliveryFamiliar(state,caster,profile);
     if(!caster||!target||!active||active.id!==courier?.id||change.entityId!==active.id||change.data.targetId!==target.id||
       change.id!==request.id+':delivery'||change.source.id!==actualSource.id)throw Error('Invalid delivery receipt');
     return settleDelivery(state,caster,active,target,g.encounter,g.tileMap,change.data.path);
   }
   if(change.type==='spell.debit'){
    const result=planSpellCastDebit(state,selection,spell);
    if(!result.ok)throw Error(result.reason);
    return result.state;
   }
   // Reactive Strike changes from the casting window settle through the shared combat mutation.
   if(primitive&&!change.type.startsWith('primitive.'))return combatMutate(state,change,g.regeneration,g);
   if(primitive)return primitive.mutate(state,change);
   if(marker&&change.type===SELF_CONDITION_CHANGE)return applySelfConditionSpellGrant(state,change,effectInvocation(),marker);
   if(!marker&&change.type==='spell.compiled-effect')return applyCompiledRecipientChange(state,change,effectInvocation(),bind());
   throw Error('Unknown effect state change');
  },
  onStart:(state,action,_event,random)=>castStart?castStart.open(state,action,random):disruptionStart(state,random),
  resumeStart:(state,action,continuation,response,random)=>{if(!castStart)throw Error('No casting reaction window');return castStart.resume(state,action,continuation,response,random);},
  resolve:()=>{throw Error('Registered recipient effect runner required');}
 };
 return new ActionResolver(registry,{...ports,...effects.ports(ports.mutate)});
}
export function previewCompiledEffectSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,expectedSpell?:SpellEntry){
 return makeResolver(snapshot,request,g,expectedSpell).availability(snapshot,request);
}
export function executeCompiledEffectSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,revision:number,g:StrikeGeometry,random:RandomSource,expectedSpell?:SpellEntry){
 return makeResolver(snapshot,request,g,expectedSpell).execute(snapshot,request,revision,random);
}
/** Resume a pending compiled cast (the native spell attack's Hero Point
 * window). The resolver is rebuilt from the published pre-action state and
 * the pending request, so the same exact source, rank and plan are bound. */
export function resumeCompiledEffectSpell(snapshot:RuleSnapshot<Combatant[]>,decision:ReactionDecision,revision:number,g:StrikeGeometry,random:RandomSource){
 const request=snapshot.pending?.request;
 if(!request||request.id!==decision.transactionId||!isCompiledEffectSpellAction(request.actionId))return {status:'rejected' as const,snapshot,issues:[{code:'unknown-pending-transaction',ruleId:decision.transactionId,message:'No pending compiled cast'}],trace:[]};
 return makeResolver(snapshot,request,g).resume(snapshot,decision,revision,random);
}
export const isCompiledEffectSpellAction=(id:string)=>costs.some(c=>actionId(c)===id);
