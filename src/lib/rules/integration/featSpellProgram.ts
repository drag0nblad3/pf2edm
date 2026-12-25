import {AMPED_GUIDANCE_PAYMENT,applyAmpedGuidancePayment} from './ampedGuidance';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision,RuleSource,StateChange} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {RuleRegistry} from '../core/ruleRegistry';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../core/primitiveNativeBinding';
import {ActionResolver} from '../core/actionResolver';
import {isJson} from '../core/predicates';
import {nativePrimitiveSpellAttack,type NativeSpellAttackReview} from './nativePrimitiveSpellAttack';
import {nativePrimitiveDamage,type NativeDamageReview} from './nativePrimitiveDamage';
import {spellAttackAC} from './spellChecks';
import {armedDefenseModifiers} from './armedDefense';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {rangedAttackThreats} from './manipulateReactionDriver';
import {validateSpellPoint} from './spellTargeting';
import {getTargetVisibilityState} from '../combat/visibility';
import {combatLightsForState} from './wispAbilities';
import {cannotAct} from '../combat/conditionState';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import type {StrikeGeometry} from './atomicStrike';
import data from '../../../data/compendium/primitive-feat-actions.json';

/** Class feat actions that run a declarative primitive program with the
 * owner's spell statistic, without casting a spell (Bleed Out: a ranged spell
 * attack whose persistent bleed equals the rank of the spell just cast). The
 * program rows live in primitive-feat-actions.json; this file only binds the
 * shared native leaves (spell attack, damage) and the action payment. */
type Row=(typeof data.records)[number];
const rows:readonly Row[]=data.records;
export const featSpellProgramId=(row:Pick<Row,'sourceId'>)=>'feat-program:'+row.sourceId;
export const BLEED_OUT=featSpellProgramId({sourceId:'feats:skPVYOSDj7oC6PSX'});
const rowFor=(actionId:string)=>rows.find(r=>featSpellProgramId(r)===actionId);
const DEBIT='feat-program.debit';
const featName=(row:Row)=>row.name.toLowerCase();

/** The spellcasting statistic and rank the program reads from the most recent action. */
function programBasis(actor:Combatant,row:Row){
 const recent=actor.mostRecentAction;
 if(row.rankFrom!=='most-recent-spell'||recent?.kind!=='spell-cast'||recent.cantrip||!recent.grantedSelfBloodMagic)return;
 const pool=actor.spellcasters?.[recent.casterIndex];
 return pool&&Number.isSafeInteger(pool.attackBonus)?{pool,rank:recent.spellRank}:undefined;
}
export function featSpellProgramReady(actor:Combatant|undefined,actionId:string):boolean{
 const row=rowFor(actionId);
 return !!row&&!!actor&&!actor.defeated&&!cannotAct(actor)&&acquiredClassFeat(actor,row.className,featName(row),row.level)&&!!programBasis(actor,row);
}
export function featSpellProgramRequest(id:string,actorId:string,actionId:string,targetId:string):ActionRequest{
 return {id,actorId,actionId,targetIds:[targetId]};
}

function makeResolver(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry){
 const row=rowFor(request.actionId),owner=snapshot.state.find(a=>a.id===request.actorId);
 const basis=row&&owner?programBasis(owner,row):undefined;
 const steps=basis&&row?(row.profiles as Record<string,unknown>)[String(basis.rank)]:undefined;
 const rules=new RuleRegistry(),lookup=(id:string)=>rules.action(id);
 if(!row||!basis||!isJson(steps)||!Array.isArray(steps))return;
 const source:RuleSource={id:row.sourceId,kind:'feat',name:row.name,origin:row.publication};
 const spellLike={rank:basis.rank,isCantrip:false,isFocus:false,traits:[...row.traits]};
 const issueFor=(state:readonly Combatant[]):string|undefined=>{
  const caster=state.find(a=>a.id===request.actorId),target=state.find(a=>a.id===request.targetIds[0]);
  if(request.targetIds.length!==1||!caster||!target||target.defeated||target.id===caster.id)return 'One other creature required';
  if(caster.id!==g.turnOwnerId||!featSpellProgramReady(caster,request.actionId))return row.name+' requirements are not met';
  if(row.target==='enemy'&&target.side===caster.side)return 'Target an enemy';
  if(!validateSpellPoint(caster,target,row.rangeFt,g.encounter,g.tileMap).ok)return 'Target out of range or line of effect';
  if(getTargetVisibilityState(caster,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state==='hidden')return 'Hidden target not migrated';
  if(rangedAttackThreats(state,caster,{encounter:g.encounter,tileMap:g.tileMap,strike:g}).length)return 'Ranged attack reaction requires manual resolution';
  if(!planCombatActionDebit(state,caster.id,row.cost,1))return 'Not enough actions';
 };
 const attack=nativePrimitiveSpellAttack(lookup,(state,origin,target)=>{
  if(origin.id!==request.actorId||target.id!==request.targetIds[0])return;
  const pool=origin.spellcasters?.[owner!.mostRecentAction!.casterIndex];
  if(!pool||pool!==basis.pool&&JSON.stringify(pool)!==JSON.stringify(basis.pool))return;
  const ac=spellAttackAC(target,origin,[...state],g.tileMap,spellLike,{encounterId:g.encounter.id,nowSeconds:g.nowSeconds},true,armedDefenseModifiers(target,'targeted-spell'));
  return {ordinaryRollAuthorized:true,attackBonus:pool.attackBonus,attribute:pool.ability,ac:ac.ac,circumstanceBonus:ac.circumstanceBonus,context:{onOwnTurn:true,effectClock:{encounterId:g.encounter.id,nowSeconds:g.nowSeconds}}};
 },undefined,g);
 const damage=nativePrimitiveDamage(lookup,(state,origin,target)=>origin.id===request.actorId&&target.id===request.targetIds[0]&&!target.defeated?
  {ordinarySettlementAuthorized:true,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds,responseWindows:g.defensiveWindows===true,...(g.regeneration?.grants.length?{regeneration:g.regeneration}:{})}:undefined,undefined,g.defensiveWindows?g:undefined);
 const native=new PrimitiveNativeRegistry<Combatant[],NativeSpellAttackReview&NativeDamageReview>();
 native.register('check.spell-attack',attack.contract);
 native.register('damage.apply',damage.contract);
 const action:PrimitiveActionReview['action']={id:request.actionId,source,traits:{action:row.traits.map(id=>({id}))},target:{kind:'creature',min:1,max:1},costs:[{id:request.actionId+':action',resource:'actions',amount:row.cost}]};
 const review:PrimitiveActionReview={sourceId:row.sourceId,sourceFingerprint:row.sourceFingerprint,fullActionReview:'approved',steps,action};
 const bound=native.bind({sourceId:row.sourceId,sourceFingerprint:row.sourceFingerprint,steps},review,{ordinarySpellAttack:true,featSpellAttack:true,castRank:basis.rank,ordinaryDamage:true,rollPolicy:'individual',magical:true});
 if(!bound.ok)return;
 rules.registerAction(bound.definition);
 const mutate=(state:Readonly<Combatant[]>,change:StateChange):Combatant[]=>{
  if(change.type===DEBIT){
   if(change.id!==request.id+':debit'||change.entityId!==request.actorId||change.source.id!==source.id)throw Error('Unbound feat program payment');
   const debit=planCombatActionDebit(state,request.actorId,row.cost,0);
   if(!debit)throw Error('Feat program payment unavailable');
   return applyCombatActionDebit(state,debit);
  }
  if(change.type==='primitive.native-spell-attack')return attack.mutate(state,change);
  if(change.type==='primitive.native-damage')return damage.mutate(state,change);
  if(change.type===AMPED_GUIDANCE_PAYMENT)return applyAmpedGuidancePayment(state,change);
  throw Error('Unknown feat program change '+change.type);
 };
 return new ActionResolver(rules,{...native.effects.ports(mutate),mutate,
  context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,targetIds:r.targetIds,source:d.source,traits:d.traits,options:[],facts:{}}),
  validate:state=>{const issue=issueFor(state);return issue?[{code:'feat-program',ruleId:request.actionId,message:issue,source}]:[];},
  pay:()=>[{id:request.id+':debit',entityId:request.actorId,type:DEBIT,source,data:{}}],
  onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),
  resolve:()=>{throw Error('Registered program runner required');}},COMBAT_RULESET_VERSION);
}
const unavailable=(request:ActionRequest)=>({status:'rejected' as const,issues:[{code:'feat-program-unbound',ruleId:request.actionId,message:'Feat program unavailable'}],trace:[]});
export const isFeatSpellProgramAction=(id:string)=>!!rowFor(id);
export function previewFeatSpellProgram(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry){
 const r=makeResolver(snapshot,request,g);
 return r?r.availability(snapshot,request):{allowed:false as const,issues:unavailable(request).issues};
}
export function executeFeatSpellProgram(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,revision:number,g:StrikeGeometry,random:RandomSource){
 const r=makeResolver(snapshot,request,g);
 return r?r.execute(snapshot,request,revision,random):{...unavailable(request),snapshot};
}
export function resumeFeatSpellProgram(snapshot:RuleSnapshot<Combatant[]>,decision:ReactionDecision,revision:number,g:StrikeGeometry,random:RandomSource){
 const request=snapshot.pending?.request;
 const r=request&&request.id===decision.transactionId&&isFeatSpellProgramAction(request.actionId)?makeResolver(snapshot,request,g):undefined;
 return r?r.resume(snapshot,decision,revision,random):{status:'rejected' as const,snapshot,issues:[{code:'unknown-pending-transaction',ruleId:decision.transactionId,message:'No pending feat program'}],trace:[]};
}
