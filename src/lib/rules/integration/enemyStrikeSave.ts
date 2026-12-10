import type {Combatant,EnemyAbility,SaveKey,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionInstance,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision,RuleSource,StateChange} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {EffectRegistry,type EffectHandler,type RegisteredEffectResolution} from '../core/effectRegistry';
import {ActionResolver} from '../core/actionResolver';
import {applyChanges,type RuleSnapshot} from '../core/transactions';
import {equalJson} from '../core/predicates';
import {lookupCreature} from '../../bestiary';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {resolveRolledEffectSave} from '../combat/statistics';
import {strikeRangeIncrement} from '../../playerRules';
import {STRIKE,strikePilotIssues,type StrikeGeometry} from './atomicStrike';
import {createStrikeWindows} from './strikeWindows';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {mutate as mutateCombatState,reconcileCombatMutation} from './basicCombatState';
import {nativePrimitiveCondition} from './nativePrimitiveCondition';
import {resolveNativeSaveResponses,applyNativeSaveResponses,saveResponseData,saveResponsePossible} from './nativeSaveResponses';
import {createDamageWindows,damagePhase,type DamageDecision} from './nativeDamageWindows';
import {dieRollerFromRandom} from '../resolution/checks';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {assertRegenerationMutation} from './nativeRegenerationAuthority';

export const ENEMY_STRIKE_SAVE_PREFIX='monster-activity:strike-save:';
const STRIKE_EFFECT='activity.subordinate-strike-outcome',SAVE_EFFECT='check.native-defender-save';
const CONDITION_EFFECT='primitive.native-condition',DEBIT='enemy-activity.debit',SAVE_RESPONSE='activity.save-response';
const prefix='Published rule (manual unless separately automated): ';
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
const same=(a:unknown,b:unknown)=>equalJson(json(a),json(b));
const find=(s:readonly Combatant[],id:string)=>s.find(c=>c.id===id);
const slug=(a:{name:string;slug?:string})=>a.slug??a.name.trim().toLowerCase().replace(/[\s_]+/g,'-');
const actionId=(root:string,key:string)=>ENEMY_STRIKE_SAVE_PREFIX+JSON.stringify([root,key]);
type Policy={weaponName:string;save:SaveKey;dc:number;condition:'Stunned'|'Frightened';failure:number;criticalFailure:number};
/** Complete bounded source clause. Weapon, defense, DC and outcome values
 * are independently reusable inputs, never action-name dispatch. */
export function readStrikeSaveClause(text:string):Policy|undefined{
 const m=/^The [\w '’-]+ makes an? ([\w -]+) Strike against a creature within the weapon's first range increment\. On a success, the creature must succeed at a @Check\[(fortitude|reflex|will)\|dc:(\d+)\] save or be (Stunned|Frightened) ([1-9]) \(\4 ([1-9]) on a critical failure\)\.$/.exec(text);
 if(!m||Number(m[3])<1||Number(m[3])>60)return;
 return {weaponName:m[1].toLowerCase(),save:m[2] as SaveKey,dc:Number(m[3]),condition:m[4] as Policy['condition'],failure:Number(m[5]),criticalFailure:Number(m[6])};
}
type Binding={source:RuleSource;ability:EnemyAbility;policy:Policy;weapon:WeaponAttack;actions:2};
export function bindEnemyStrikeSave(actor:Combatant,id:string,g:StrikeGeometry):Binding|undefined{
 const rows=g.encounter.enemies.filter(e=>e.id===actor.sourceEnemyId),placed=rows[0],root=placed?.compendiumId&&lookupCreature(placed.compendiumId);
 if(actor.side!=='enemy'||rows.length!==1||!root||placed.appliedTemplate||root.level!==placed.level||placed.level!==actor.level||actor.id!=='comb-en-'+placed.id+'-'+g.encounter.enemies.indexOf(placed))return;
 const sources=root.abilities.filter(a=>actionId(root.id,slug(a))===id&&a.action==='action'&&a.actions===2&&!a.traits.length);
 if(sources.length!==1)return;
 const row=sources[0],policy=readStrikeSaveClause(row.text);
 if(!policy)return;
 const matching=(list:EnemyAbility[]|undefined)=>list?.filter(a=>a.ruleSlug===slug(row))??[];
 const acquired=matching(placed.abilities),owned=matching(actor.abilities);
 if(acquired.length!==1||owned.length!==1||!same(acquired[0],owned[0])||owned[0].name!==row.name||owned[0].type!=='manual'||owned[0].actions!==2||owned[0].traits?.length||owned[0].description!==prefix+row.text)return;
 const strikes=root.strikes.filter(w=>w.isRanged&&w.name.toLowerCase()===policy.weaponName);
 if(strikes.length!==1)return;
 const original=strikes[0],weapons=actor.weapons.filter(w=>w.id===original.id),placementWeapons=placed.weapons.filter(w=>w.id===original.id);
 if(weapons.length!==1||placementWeapons.length!==1)return;
 const weapon=weapons[0],p=placementWeapons[0];
 if(!weapon.isRanged||weapon.name!==original.name||weapon.rangeIncrementFt!==original.rangeIncrementFt||
  !same({...weapon,loaded:p.loaded},p))return;
 return {source:{id,kind:'creature',name:row.name,origin:root.id},ability:owned[0],policy,weapon,actions:2};
}

/** Two registered producers and ordinary conditional condition effects.
 * Strike owns its hit and damage windows; Save owns its own response window.
 * The effect registry, not the action adapter, evaluates the branch gates. */
function resolverFor(actor:Combatant,r:ActionRequest,g:StrikeGeometry){
 const b=bindEnemyStrikeSave(actor,r.actionId,g);
 if(!b||r.targetIds.length!==1||Object.keys(r.choices??{}).length!==1||r.choices?.weaponId!==b.weapon.id)return;
 const targetId=r.targetIds[0],weaponId=b.weapon.id,policy=b.policy,source=b.source,saveContext={save:policy.save,traits:[],magical:false};
 const registry=new RuleRegistry(),effects=new EffectRegistry<Combatant[]>(),windows=createStrikeWindows(g);
 const strikeId=source.id+':strike',saveId=source.id+':save';
 const definition:ActionDefinition={id:source.id,source,automation:'automated',traits:{action:[]},costs:[{id:source.id+':cost',resource:'actions',amount:2}],target:{kind:'creature',min:1,max:1},
  effects:[{id:strikeId,type:STRIKE_EFFECT,data:{weaponId}},
   {id:saveId,type:SAVE_EFFECT,when:{effectId:strikeId,outcomes:['hit']},data:{statistic:policy.save,dc:policy.dc}},
   ...(['failure','criticalFailure'] as const).map(degree=>({id:source.id+':'+degree,type:CONDITION_EFFECT,scope:'target' as const,when:{effectId:saveId,outcomes:[degree]},data:{recipient:'recipient',conditionId:'Compendium.pf2e.conditionitems.Item.'+policy.condition,name:policy.condition,value:policy[degree]}}))]};
 registry.registerAction(definition);
 const owned=(a:Combatant)=>a.id===r.actorId&&!!bindEnemyStrikeSave(a,source.id,g);
 const eligible=(state:readonly Combatant[],origin:string,recipient:string,s:RuleSource)=>origin===r.actorId&&recipient===targetId&&same(s,source)&&state.some(a=>a.id===origin&&owned(a));
 const condition=nativePrimitiveCondition(id=>registry.action(id),eligible);
 const issue=(state:readonly Combatant[],pay:boolean)=>{
  const a=find(state,r.actorId),t=find(state,targetId),w=a?.weapons.find(w=>w.id===weaponId);
  if(!a||!t||!w||!owned(a)||g.turnOwnerId!==a.id||combatActionRestrictions(a,{id:source.id,traits:[]}).length||
   pay&&!planCombatActionDebit(state,a.id,b.actions)||!Number.isSafeInteger(t.saves?.[policy.save])||
   t.masterCombatantId||t.mountedOnId||t.mountedRiderId||state.some(c=>c.masterCombatantId===t.id)||
   !g.outcomeWindows&&saveResponsePossible(t,saveContext))return 'Invalid activity owner, cost or save recipient';
  const range=strikeRangeIncrement(a,w);
  if(!range||creatureDistanceFt(a,t)>range)return 'Target beyond first range increment';
  return strikePilotIssues(state,a.id,t.id,w.id,g,'subordinate',0,false,STRIKE,true)[0];
 };
 const mutate=(state:Readonly<Combatant[]>,change:StateChange):Combatant[]=>{
  let next:Combatant[];
  if(change.type===DEBIT){
   if(change.id!==r.id+':debit'||change.entityId!==r.actorId||!same(change.source,source)||change.data.amount!==2||issue(state,true))throw Error('Invalid activity debit');
   next=applyCombatActionDebit(state,planCombatActionDebit(state,r.actorId,2)!);
  }else if(change.type===SAVE_RESPONSE){
   if(change.id!==JSON.stringify([r.id,saveId])+':response'||change.entityId!==targetId||!same(change.source,source))throw Error('Invalid activity save response');
   next=[...applyNativeSaveResponses(state,targetId,saveContext,change.data,g.outcomeWindows===true)];
  }else if(change.type===CONDITION_EFFECT)next=condition.mutate([...state],change);
  else return mutateCombatState(state,change,g.regeneration,g);
  const reconciled=reconcileCombatMutation(state,next);assertRegenerationMutation(state,reconciled,change,g.regeneration);return reconciled;
 };
 const reject=(state:readonly Combatant[])=>{const message=issue(state,false);return message?[{code:'strike-save-unavailable',ruleId:source.id,message}]:[];};
 function strikeResult(state:readonly Combatant[],result:EventResolution,priorHit:boolean,childId:string):RegisteredEffectResolution{
  const hit=priorHit||!!result.events?.some(e=>e.instance?.id===childId&&e.type==='check.after'&&e.data.kind==='attack'&&['success','criticalSuccess'].includes(String(e.data.degree)));
  if(result.status==='pending')return {...result,continuation:json({kind:'subordinate-strike-v1',inner:result.continuation,hit,childId})};
  if(result.status==='disrupted')return result;
  const settled=applyChanges([...state],result.changes,mutate,new Set()),t=find(settled,targetId),a=find(settled,r.actorId);
  return {...result,outcome:hit&&!!t&&!t.defeated&&!!a&&!a.defeated?'hit':'miss'};
 }
 const strike:EffectHandler<Combatant[]>={type:STRIKE_EFFECT,outcomes:['hit','miss'],validate:reject,
  begin(state,i,random){
   const parent=i.action.context.instance!,childId=i.occurrenceId;
   const instance:ActionInstance={id:childId,rootId:parent.rootId,parentId:parent.id,actionId:STRIKE,actorId:r.actorId,mode:'subordinate'};
   return strikeResult(state,windows.begin(state,i.action,{instance,targetId,weaponId,activity:{map:find(state,r.actorId)!.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},random),false,childId);
  },
  resume(state,i,value,decision,random){
   const saved=value as unknown as {kind:string;inner:Json;hit:boolean;childId:string};
   if(saved.kind!=='subordinate-strike-v1'||saved.childId!==i.occurrenceId||typeof saved.hit!=='boolean')throw Error('Invalid Strike outcome continuation');
   return strikeResult(state,windows.resume(state,i.action,saved.inner,decision,random),saved.hit,saved.childId);
  }};
 const phase='activity-native-save-v1';
 function saveRun(state:readonly Combatant[],rng:RandomSource,decisions:readonly DamageDecision[]){
  const t=find(state,targetId)!;
  const w=createDamageWindows(r,decisions,0,g.nowSeconds);
  const check=resolveNativeSaveResponses(t,saveContext,(subject,natural,extra)=>resolveRolledEffectSave(subject,policy.save,natural,policy.dc,[],extra),dieRollerFromRandom(rng),w,g.outcomeWindows===true);
  w.finish();
  const data=saveResponseData(check),changes:StateChange[]=Object.keys(data).length?[{id:JSON.stringify([r.id,saveId])+':response',type:SAVE_RESPONSE,entityId:targetId,source,data}]:[];
  return {changes,trace:[],events:[{id:r.id+':followup-save',type:'check.degree' as const,transactionId:r.id,actorId:r.actorId,actionId:r.actionId,targetIds:[targetId],data:{subjectId:targetId,degree:check.degree,saveType:policy.save,natural:check.natural,total:check.rollTotal,dc:policy.dc}}]};
 }
 const saveResult=(result:EventResolution):RegisteredEffectResolution=>result.status==='continue'?{...result,outcome:String(result.events[0]?.data.degree)}:result;
 const save:EffectHandler<Combatant[]>={type:SAVE_EFFECT,outcomes:['criticalSuccess','success','failure','criticalFailure'],validate:reject,
  begin(state,_i,random){return saveResult(damagePhase(phase,random,(rng,decisions)=>saveRun(state,rng,decisions),[],[],false));},
  resume(state,_i,value,decision,random){
   const v=value as unknown as {kind:string;tape:number[];decisions:DamageDecision[]};
   if(v.kind!==phase||!Array.isArray(v.tape)||!Array.isArray(v.decisions)||decision.windowId!==r.id+':save-window:'+v.decisions.length)throw Error('Invalid save continuation');
   return saveResult(damagePhase(phase,random,(rng,decisions)=>saveRun(state,rng,decisions),v.tape,[...v.decisions,{windowId:decision.windowId,choiceId:decision.choiceId}],false));
  }};
 effects.register(strike);effects.register(save);effects.register(condition.contract.handler);
 return new ActionResolver(registry,{...effects.ports(mutate),mutate,
  context:(_state,d,q)=>({actorId:q.actorId,actionId:d.id,source:d.source,targetIds:q.targetIds,traits:d.traits,facts:{},options:[]}),
  validate:state=>{const message=issue(state,true);return message?[{code:'strike-save-unavailable',ruleId:source.id,message}]:[];},
  pay:()=>[{id:r.id+':debit',entityId:r.actorId,type:DEBIT,source,data:{amount:2}}],
  onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),resolve:()=>{throw Error('Expected registered activity effects');}
 },COMBAT_RULESET_VERSION);
}
export function routeEnemyStrikeSave(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const a=find(snapshot.state,request.actorId),resolver=a&&resolverFor(a,request,g);
 if(!resolver)return {kind:'unsupported' as const,reason:'Unbound Strike-save activity'};
 if(decision)return {kind:'native' as const,result:resolver.resume(snapshot,decision,snapshot.revision,random)};
 if(!snapshot.pending&&!snapshot.receipts.some(r=>r.request.id===request.id)&&!resolver.availability(snapshot,request).allowed)return {kind:'unsupported' as const,reason:'No legal Strike-save activity'};
 return {kind:'native' as const,result:resolver.execute(snapshot,request,snapshot.revision,random)};
}
export function chooseEnemyStrikeSave(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:StrikeGeometry):ActionRequest|undefined{
 const actor=find(snapshot.state,actorId),placed=g.encounter.enemies.find(e=>e.id===actor?.sourceEnemyId);
 if(!actor||!placed?.compendiumId||actor.actionsRemaining<2||actor.attacksThisTurn!==0)return;
 for(const a of actor.abilities??[]){
  const key=actionId(placed.compendiumId,a.ruleSlug??slug(a)),b=bindEnemyStrikeSave(actor,key,g);
  if(!b)continue;
  for(const t of snapshot.state.filter(t=>t.side==='pc'&&!t.defeated).sort((a,b)=>creatureDistanceFt(actor,a)-creatureDistanceFt(actor,b))){
   const request={id,actorId,actionId:key,targetIds:[t.id],choices:{weaponId:b.weapon.id}};
   if(resolverFor(actor,request,g)?.availability(snapshot,request).allowed)return request;
  }
 }
}
