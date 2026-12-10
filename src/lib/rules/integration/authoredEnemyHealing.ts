import type {Combatant,CombatEncounterData,EnemyAbility} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RandomSource,ReactionDecision,RuleSource,Json} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {EffectRegistry} from '../core/effectRegistry';
import {ActionResolver} from '../core/actionResolver';
import {equalJson} from '../core/predicates';
import type {RuleSnapshot,MutationPort} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {nativePrimitiveHealing} from './nativePrimitiveHealing';
import {abilitySpendEffect,createAbilitySpendHandler,applyAbilitySpendChange,ABILITY_SPEND_EFFECT,validAbilityFrequency} from './abilityResources';
import {authoredEnemyAbilityResourceKey,enemyAbilityIssue,enemyHealingRecipient,enemyMendingTargets} from '../combat/enemyAbilityLimits';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {hasCondition} from '../../combatEngine';
import {isReviewedAmountFormula,rollReviewedFormula} from './reviewedPrimitiveValues';
import {assertRegenerationMutation,nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {reconcileCombatMutation,initialCombatantSnapshot} from './basicCombatState';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {spawnEncounterEnemies} from '../combat/encounterEnemies';

export const AUTHORED_ENEMY_HEAL_PREFIX='monster-heal:authored:';
export const authoredEnemyHealingId=(placementId:string,index:number)=>AUTHORED_ENEMY_HEAL_PREFIX+JSON.stringify([placementId,index]);
const same=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
const allowedFields=['name','description','type','actions','rangeFt','damageFormula','frequency','healingTarget','ruleSlug','traits'];
/** Lower a complete authored declaration from the actual encounter, never a
 * request-supplied profile. Published sources require their pinned compiler. */
export function bindAuthoredEnemyHealing(actor:Combatant,id:string,g:StrikeGeometry){
 if(actor.side!=='enemy'||!actor.sourceEnemyId)return;
 const rows=g.encounter.enemies.filter(e=>e.id===actor.sourceEnemyId),placed=rows[0];
 if(rows.length!==1||placed.compendiumId||placed.level!==actor.level||actor.id!=='comb-en-'+placed.id+'-'+g.encounter.enemies.indexOf(placed))return;
 const index=placed.abilities.findIndex((_,i)=>authoredEnemyHealingId(placed.id,i)===id);
 const ab=placed.abilities[index],owned=actor.abilities?.[index];
 if(!ab||!owned||!same(ab,owned)||ab.type!=='heal'||!ab.healingTarget||Object.keys(ab).some(k=>!allowedFields.includes(k))||
  typeof ab.actions!=='number'||![1,2,3].includes(ab.actions)||!Number.isSafeInteger(ab.rangeFt)||ab.rangeFt!<=0||
  !isReviewedAmountFormula(ab.damageFormula)||ab.traits?.length)return;
 const target=ab.healingTarget;
 if(target.kind!=='other-ally'||typeof target.magical!=='boolean'||Object.keys(target).some(k=>!['kind','trait','magical'].includes(k))||
  target.trait!==undefined&&(typeof target.trait!=='string'||!target.trait.trim()))return;
 const frequency=ab.frequency??'unlimited';
 if(!validAbilityFrequency(frequency)||frequency!=='unlimited'&&frequency.kind!=='scope')return;
 const source:RuleSource={id,kind:'creature',name:ab.name,origin:placed.id};
 return {index,ab,source,frequency,actions:ab.actions,formula:ab.damageFormula,target};
}
function resolverFor(actor:Combatant,request:ActionRequest,g:StrikeGeometry){
 const b=bindAuthoredEnemyHealing(actor,request.actionId,g);if(!b)return;
 const rules=new RuleRegistry(),effects=new EffectRegistry<Combatant[]>();
 const owned=(a:Combatant,s:RuleSource)=>a.id===actor.id&&same(s,b.source)&&!!bindAuthoredEnemyHealing(a,s.id,g);
 const eligible=(state:readonly Combatant[],originId:string,recipientId:string,s:RuleSource)=>{
  const a=state.find(c=>c.id===originId),t=state.find(c=>c.id===recipientId);
  return !!a&&!!t&&owned(a,s)&&!t.masterCombatantId&&!t.mountedOnId&&!t.mountedRiderId&&enemyHealingRecipient(a,b.ab,t,g.tileMap);
 };
 const healing=nativePrimitiveHealing(id=>rules.action(id),eligible);
 const clock={encounterId:g.encounter.id,round:g.round};
 const definition:ActionDefinition={id:b.source.id,source:b.source,automation:'automated',traits:{action:[]},
  costs:[{id:b.source.id+':actions',resource:'actions',amount:b.actions}],target:{kind:'creature',min:1,max:1},
  effects:[...(b.frequency==='unlimited'?[]:[abilitySpendEffect(b.source.id+':frequency',authoredEnemyAbilityResourceKey(b.ab,b.index),b.frequency)]),
   {id:b.source.id+':heal',type:healing.contract.handler.type,scope:'target',data:{recipient:'recipient',formula:b.formula!,magical:b.target.magical}}]};
 rules.registerAction(definition);effects.register(healing.contract.handler);
 effects.register(createAbilitySpendHandler(id=>rules.action(id),owned,clock,g.turnOwnerId));
 const issue=(state:readonly Combatant[])=>{
  const a=state.find(c=>c.id===request.actorId);
  if(!a||a.id!==g.turnOwnerId||!owned(a,b.source)||new Set(state.map(c=>c.id)).size!==state.length||
   a.masterCombatantId||a.mountedOnId||a.mountedRiderId||['Confused','Fleeing','Controlled'].some(n=>hasCondition(a,n as Parameters<typeof hasCondition>[1]))||
   combatActionRestrictions(a,{id:b.source.id,traits:[]}).length||!planCombatActionDebit(state,a.id,b.actions)||
   request.targetIds.length!==1||Object.keys(request.choices??{}).length||!eligible(state,a.id,request.targetIds[0],b.source))return 'Invalid enemy healing owner, cost or recipient';
  return nativeRegenerationIssue(state,g.encounter.id,g.regeneration)??enemyAbilityIssue(a,b.ab,b.index,g.encounter.id,g.round,request.targetIds[0]);
 };
 const mutate:MutationPort<Combatant[]>=(state,change)=>{
  let updated:Combatant[];
  if(change.type==='enemy-action.debit'){
   if(change.id!==request.id+':debit'||change.entityId!==actor.id||!same(change.source,b.source)||change.data.amount!==b.actions||issue(state))throw Error('Invalid enemy healing debit');
   updated=applyCombatActionDebit(state,planCombatActionDebit(state,actor.id,b.actions)!);
  }else if(change.type===ABILITY_SPEND_EFFECT)updated=applyAbilitySpendChange(state,change,id=>rules.action(id),owned);
  else updated=healing.mutate(state,change);
  const next=reconcileCombatMutation(state,updated);assertRegenerationMutation(state,next,change,g.regeneration);return next;
 };
 const resolver=new ActionResolver(rules,{
  ...effects.ports(mutate),mutate,
  context:(_state,d,q)=>({actorId:q.actorId,actionId:d.id,source:d.source,targetIds:q.targetIds,traits:d.traits,facts:{},options:[]}),
  validate:state=>{const message=issue(state);return message?[{code:'enemy-healing-unavailable',ruleId:b.source.id,message}]:[];},
  pay:(_state,action)=>{if(action.costs.length!==1||action.costs[0].amount!==b.actions)throw Error('Invalid enemy action cost');
   return [{id:request.id+':debit',entityId:actor.id,type:'enemy-action.debit',source:b.source,data:{amount:b.actions}}];},
  onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),
  resolve:()=>{throw Error('Expected registered native effects');}
 },COMBAT_RULESET_VERSION);
 return {resolver,b};
}
export function routeAuthoredEnemyHealing(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const actor=snapshot.state.find(c=>c.id===request.actorId),bound=actor&&resolverFor(actor,request,g);
 if(!bound||decision)return {kind:'unsupported' as const,reason:'Unbound authored ordinary enemy healing'};
 if(!snapshot.pending&&!snapshot.receipts.some(r=>r.request.id===request.id)){
  const preview=bound.resolver.availability(snapshot,request);
  if(!preview.allowed)return {kind:'unsupported' as const,reason:preview.issues.map(i=>i.message).join('; ')};
 }
 return {kind:'native' as const,result:bound.resolver.execute(snapshot,request,snapshot.revision,random)};
}
export function chooseAuthoredEnemyHealing(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:StrikeGeometry):ActionRequest|undefined{
 const actor=snapshot.state.find(c=>c.id===actorId);if(!actor?.sourceEnemyId)return;
 for(const [i,ab] of (actor.abilities??[]).entries()){
  if(ab.type!=='heal'||!ab.healingTarget)continue;
  for(const target of enemyMendingTargets(actor,ab,snapshot.state,g.tileMap)){
   const request={id,actorId,actionId:authoredEnemyHealingId(actor.sourceEnemyId,i),targetIds:[target.id]};
   if(resolverFor(actor,request,g)?.resolver.availability(snapshot,request).allowed)return request;
  }
 }
}
/** Evidence from actual placed eligible allies. */
export function authoredEnemyHealingIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 if(ability.type!=='heal'||!ability.healingTarget)return;
 const index=actor.abilities?.indexOf(ability)??-1;if(index<0||!actor.sourceEnemyId)return ['Unbound authored healing occurrence'];
 const arena={...encounter,ambientLight:'bright' as const,gridWidth:Math.max(16,encounter.gridWidth??0),gridHeight:Math.max(16,encounter.gridHeight??0)};
 const tileMap=new Map(),g={encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const allies:Combatant[]=[];spawnEncounterEnemies(allies,encounter,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
 const origin={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,abilityResources:undefined};
 const ally=allies.find(c=>c.id!==actor.id&&enemyHealingRecipient(origin,ability,{...c,x:4,y:1,zFt:0},tileMap));
 if(!ally)return ['No placed eligible healing recipient'];
 const target={...ally,x:4,y:1,zFt:0,currentHp:Math.max(1,ally.maxHp-40),conditions:[]};
 const snapshot=initialCombatantSnapshot([origin,target]);
 const request=chooseAuthoredEnemyHealing(snapshot,origin.id,'enemy-healing-greenlight',g);
 if(!request||request.actionId!==authoredEnemyHealingId(actor.sourceEnemyId,index))return ['No legal native healing candidate'];
 try{
  const routed=routeAuthoredEnemyHealing(snapshot,request,g,{next:()=>0.5});
  if(routed.kind!=='native'||routed.result.status!=='completed')return ['Native healing did not complete'];
  const after=routed.result.snapshot.state;
  const amount=rollReviewedFormula(ability.damageFormula,sides=>Math.floor(sides/2)+1);
  if(after.find(c=>c.id===target.id)?.currentHp!==Math.min(target.maxHp,target.currentHp+amount)||after.find(c=>c.id===actor.id)?.actionsRemaining!==3-Number(ability.actions))return ['Native healing amount or debit differs'];
  if(ability.frequency&&ability.frequency!=='unlimited'&&!after.find(c=>c.id===actor.id)?.abilityResources?.entries.length)return ['Native healing resource debit missing'];
  return [];
 }catch(e){return ['Native healing failed: '+String(e).slice(0,120)];}
}
