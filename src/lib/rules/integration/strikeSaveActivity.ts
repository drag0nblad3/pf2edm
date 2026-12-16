import {ordinaryEnemyHostileTarget} from '../combat/enemyAbilityLimits';
import type {Combatant,EnemyAbility,DegreeOfSuccess,SaveKey,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision,RuleSource,StateChange} from '../core/contracts';
import {ActionResolver} from '../core/actionResolver';
import {EffectRegistry,type EffectInvocation,type RegisteredEffectResolution} from '../core/effectRegistry';
import {RuleRegistry} from '../core/ruleRegistry';
import {applyChanges,type RuleSnapshot} from '../core/transactions';
import {equalJson} from '../core/predicates';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import {applySubtierTemplate,templateForCreature} from '../../pf2eRules';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {resolveRolledEffectSave} from '../combat/statistics';
import {dieRollerFromRandom} from '../resolution/checks';
import {STRIKE,strikePilotIssues,type StrikeGeometry} from './atomicStrike';
import {createStrikeWindows} from './strikeWindows';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {mutate as mutateCombatState} from './basicCombatState';
import {exactPublishedRangedPlacement} from './strikeTraitAdmission';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {resolveNativeSaveResponses,applyNativeSaveResponses,saveResponseData,saveResponsePossible} from './nativeSaveResponses';
import {createDamageWindows,damagePhase,type DamageDecision} from './nativeDamageWindows';
import {resolveExplicitSaveOutcome,validateExplicitSaveOutcomes} from './spellSaveOutcomes';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {explicitConditionImmunity} from './creatureImmunity';

export const STRIKE_SAVE_PREFIX='monster-activity:strike-save:';
const STRIKE_EFFECT='activity.strike-result';
const SAVE_EFFECT='activity.save-on-hit';
const prefix='Published rule (manual unless separately automated): ';
const same=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
const actorFor=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
const actionId=(root:string,slug:string)=>STRIKE_SAVE_PREFIX+JSON.stringify([root,slug]);
const key=(x:{name:string;slug?:string|null})=>x.slug??x.name.trim().toLowerCase().replace(/[\s_]+/g,'-');
const empty={damageMultiplier:0,conditions:[]};
type Binding={source:RuleSource;weapon:WeaponAttack;save:SaveKey;dc:number;outcomes:unknown};
/** Lower a complete printed Strike + first-increment save clause. All
 * rolls, payment, MAP, damage and conditions remain native primitives.
 * No dispatch by creature name, action name or request-supplied DC. */
export function bindStrikeSave(actor:Combatant,id:string,g:StrikeGeometry):Binding|undefined{
 const placed=ownedEnemyPlacement(actor,g.encounter);
 const root=placed?.compendiumId&&lookupCreature(placed.compendiumId);
 if(!placed||!root||placed.appliedTemplate!==undefined&&!['weak','elite'].includes(placed.appliedTemplate))return;
 const effective=applySubtierTemplate(placed,templateForCreature(placed,g.encounter.creatureTemplates,'none'));
 const template=effective.appliedTemplate,delta=template==='elite'?2:template==='weak'?-2:0;
 const expectedLevel=root.level+(template==='elite'?(root.level<=0?2:1):template==='weak'?(root.level===1?-2:-1):0);
 if((!placed.appliedTemplate&&placed.level!==root.level)||effective.level!==expectedLevel||actor.level!==effective.level)return;
 for(const row of root.abilities){
  if(row.action!=='action'||row.actions!==2||row.traits.length||id!==actionId(root.id,key(row)))continue;
  const clause=/^The [\w '’-]+ makes (?:a|an) ([\w -]+) Strike against a creature within the weapon's first range increment\. On a success, the creature must succeed at a @Check\[(fortitude|reflex|will)\|dc:(\d+)\] save or be Stunned ([1-9]) \(Stunned ([1-9]) on a critical failure\)\.$/i.exec(row.text);
  if(!clause)continue;
  const matches=(list:EnemyAbility[]|undefined)=>list?.filter(a=>a.name===row.name&&a.ruleSlug===key(row))??[];
  const owned=matches(actor.abilities),authored=matches(effective.abilities);
  if(owned.length!==1||authored.length!==1||!same(owned[0],authored[0])||owned[0].description!==prefix+row.text||owned[0].type!=='manual'||owned[0].actions!==2||owned[0].traits?.length)return;
  const weapons=actor.weapons.filter(w=>w.isRanged&&w.name.toLowerCase()===clause[1].toLowerCase()&&exactPublishedRangedPlacement(actor,w,g.encounter));
  if(weapons.length!==1||!weapons[0].rangeIncrementFt)return;
  const outcomes={criticalSuccess:empty,success:empty,failure:{damageMultiplier:0,conditions:[{name:'Stunned',value:Number(clause[4])}]},criticalFailure:{damageMultiplier:0,conditions:[{name:'Stunned',value:Number(clause[5])}]}};
  if(validateExplicitSaveOutcomes(outcomes))return;
  return {source:{id,kind:'creature',name:row.name,origin:root.id},weapon:weapons[0],save:clause[2] as SaveKey,dc:Number(clause[3])+delta,outcomes};
 }
}
function resolverFor(actor:Combatant,request:ActionRequest,g:StrikeGeometry){
 const binding=bindStrikeSave(actor,request.actionId,g);
 if(!binding||request.targetIds.length!==1||Object.keys(request.choices??{}).length)return;
 const b:Binding=binding;
 const targetId=request.targetIds[0],rules=new RuleRegistry(),effects=new EffectRegistry<Combatant[]>(),windows=createStrikeWindows(g);
 const first=b.source.id+':strike',second=b.source.id+':save',saveContext={save:b.save,traits:[],magical:false};
 const definition:ActionDefinition={id:b.source.id,source:b.source,automation:'automated',traits:{action:[]},costs:[{id:b.source.id+':cost',resource:'actions',amount:2}],target:{kind:'creature',min:1,max:1},effects:[{id:first,type:STRIKE_EFFECT,data:{weaponId:b.weapon.id}},{id:second,type:SAVE_EFFECT,data:{save:b.save,dc:b.dc,outcomes:b.outcomes as Json},when:{effectId:first,outcomes:['hit']}}]};
 rules.registerAction(definition);
 const valid=(state:readonly Combatant[],cost:boolean)=>{
  const a=actorFor(state,actor.id),t=actorFor(state,targetId);
  if(!a||!t||!bindStrikeSave(a,b.source.id,g)||t.defeated||t.currentHp<=0||a.defeated||g.turnOwnerId!==a.id||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))||combatActionRestrictions(a,{id:b.source.id,traits:[]}).length||cost&&!planCombatActionDebit(state,a.id,2))return 'Unavailable activity owner or cost';
  if(creatureDistanceFt(a,t)>b.weapon.rangeIncrementFt!||!Number.isFinite(t.saves?.[b.save]))return 'Invalid first-increment target';
  if(saveResponsePossible(t,saveContext)&&!g.outcomeWindows)return 'Save response window unavailable';
  return strikePilotIssues(state,a.id,t.id,b.weapon.id,g,'subordinate',0,false,STRIKE,true).join('; ')||undefined;
 };
 const issues=(state:readonly Combatant[],cost:boolean)=>{const message=valid(state,cost);return message?[{code:'strike-save-unavailable',ruleId:b.source.id,message}]:[];};
 const hit=(state:readonly Combatant[])=>{const h=actorFor(state,actor.id)?.lastStrikeHit;return h?.targetId===targetId&&h.weaponId===b.weapon.id;};
 const mutate=(state:Readonly<Combatant[]>,change:StateChange):Combatant[]=>{
  if(change.type==='enemy-activity.debit'){
   if(change.entityId!==actor.id||!same(change.source,b.source)||change.data.amount!==2||valid(state,true))throw Error('Invalid Strike/save payment');
   return applyCombatActionDebit(state,planCombatActionDebit(state,actor.id,2)!);
  }
  if(change.type===SAVE_EFFECT){
   if(change.entityId!==targetId||!same(change.source,b.source)||!hit(state))throw Error('Invalid post-Strike save source');
   const degree=change.data.degree as DegreeOfSuccess;
   const outcome=resolveExplicitSaveOutcome(b.outcomes,degree,[],{originId:actor.id,targetId});
   const paid=applyNativeSaveResponses(state,targetId,saveContext,change.data,g.outcomeWindows===true);
   return settleSaveOutcome(paid,outcome,{originId:actor.id,targetId,applicationId:request.id,turnOwnerId:g.turnOwnerId,fallbackDamageType:'untyped',criticalDamage:false,magical:false,regeneration:g.regeneration},()=>{throw Error('Unexpected post-Strike damage dice');}).state;
  }
  return mutateCombatState(state,change,g.regeneration,g);
 };
 const completeStrike=(state:readonly Combatant[],result:EventResolution,childId:string,priorHit=false):RegisteredEffectResolution=>{
  // A failed visibility flat check does not necessarily clear lastStrikeHit.
  // Only this subordinate Strike's own finalized attack result opens the save.
  const freshHit=priorHit||!!result.events?.some(e=>e.instance?.id===childId&&e.type==='check.after'&&e.data.kind==='attack'&&(e.data.degree==='success'||e.data.degree==='criticalSuccess'));
  if(result.status==='pending')return {...result,continuation:{kind:'strike-result-v1',inner:result.continuation,hit:freshHit,childId}};
  if(result.status!=='continue')return result;
  const next=applyChanges([...state],result.changes??[],mutate,new Set());
  return {...result,outcome:freshHit&&hit(next)?'hit':'miss'};
 };
 effects.register({type:STRIKE_EFFECT,outcomes:['hit','miss'],validate:state=>issues(state,false),
  begin(state,i,random){
   const a=actorFor(state,actor.id)!,parent=i.action.context.instance!;
   return completeStrike(state,windows.begin(state,i.action,{instance:{id:i.occurrenceId,rootId:parent.rootId,parentId:parent.id,actorId:a.id,actionId:STRIKE,mode:'subordinate'},targetId,weaponId:b.weapon.id,activity:{map:a.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},random),i.occurrenceId);
  },
  resume(state,i,value,decision,random){
   const saved=value as unknown as {kind:string;inner:Json;hit:boolean;childId:string};
   if(saved.kind!=='strike-result-v1'||saved.childId!==i.occurrenceId||typeof saved.hit!=='boolean')throw Error('Invalid Strike result continuation');
   return completeStrike(state,windows.resume(state,i.action,saved.inner,decision,random),i.occurrenceId,saved.hit);
  }
 });
 function saveRun(state:readonly Combatant[],i:EffectInvocation,random:RandomSource,decisions:readonly DamageDecision[]){
  const target=actorFor(state,targetId);
  if(!hit(state)||!target)throw Error('Post-Strike save requires an actual hit');
  if(target.defeated||target.currentHp<=0||explicitConditionImmunity(target,{name:'Stunned'}))return {changes:[],events:[],trace:[]};
  const window=createDamageWindows(request,decisions,0,g.nowSeconds);
  const result=resolveNativeSaveResponses(target,saveContext,(subject,natural,extra)=>resolveRolledEffectSave(subject,b.save,natural,b.dc,[],extra,actorFor(state,actor.id)?.traits),dieRollerFromRandom(random),window,g.outcomeWindows===true);
  window.finish();
  const outcome=resolveExplicitSaveOutcome(b.outcomes,result.degree,[],{originId:actor.id,targetId});
  const event=(suffix:string,type:'check.degree'|'condition.apply',data:Record<string,Json>)=>({id:i.occurrenceId+':'+suffix,type,transactionId:request.id,actorId:actor.id,actionId:b.source.id,targetIds:[targetId],data});
  const change:StateChange={id:i.occurrenceId+':outcome',type:SAVE_EFFECT,entityId:targetId,source:b.source,data:{degree:result.degree,...saveResponseData(result)}};
  return {changes:[change],events:[event('save','check.degree',{degree:result.degree,saveType:b.save,label:b.source.name}),...outcome.conditions.map(c=>event('condition:'+c.name,'condition.apply',{condition:c.name,value:c.value??1,label:b.source.name}))],trace:[]};
 }
 const savePhase='strike-save-v1';
 effects.register({type:SAVE_EFFECT,validate:state=>issues(state,false),
  begin:(state,i,random)=>damagePhase(savePhase,random,(rng,decisions)=>saveRun(state,i,rng,decisions),[],[],false),
  resume(state,i,value,decision,random){
   const saved=value as unknown as {kind:string;tape:number[];decisions:DamageDecision[]};
   if(saved.kind!==savePhase||!Array.isArray(saved.tape)||!Array.isArray(saved.decisions)||decision.transactionId!==request.id||decision.windowId!==request.id+':save-window:'+saved.decisions.length)throw Error('Invalid Strike/save response');
   // The root registry validates the effect occurrence and pending decision.
   // Replay the same native save window and RNG prefix before settlement.
   return damagePhase(savePhase,random,(rng,decisions)=>saveRun(state,i,rng,decisions),saved.tape,[...saved.decisions,{windowId:decision.windowId,choiceId:decision.choiceId}],false);
  }
 });
 return new ActionResolver(rules,{...effects.ports(mutate),mutate,
  context:(_state,d,q)=>({actorId:q.actorId,actionId:d.id,source:d.source,targetIds:q.targetIds,traits:d.traits,options:[],facts:{}}),
  validate:state=>issues(state,true),
  pay:()=>[{id:request.id+':debit',entityId:actor.id,type:'enemy-activity.debit',source:b.source,data:{amount:2}}],
  onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),resolve:()=>{throw Error('Expected registered Strike/save effects');}
 },COMBAT_RULESET_VERSION);
}
export function routeStrikeSave(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const actor=actorFor(snapshot.state,request.actorId),resolver=actor&&resolverFor(actor,request,g);
 if(!resolver)return {kind:'unsupported' as const,reason:'Unbound Strike/save composition'};
 if(decision)return {kind:'native' as const,result:resolver.resume(snapshot,decision,snapshot.revision,random)};
 if(!snapshot.pending&&!snapshot.receipts.some(r=>r.request.id===request.id)&&!resolver.availability(snapshot,request).allowed)return {kind:'unsupported' as const,reason:'No legal Strike/save target'};
 return {kind:'native' as const,result:resolver.execute(snapshot,request,snapshot.revision,random)};
}
export function chooseStrikeSave(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:StrikeGeometry):ActionRequest|undefined{
 const actor=actorFor(snapshot.state,actorId),placed=g.encounter.enemies.find(e=>e.id===actor?.sourceEnemyId);
 if(!actor||!placed?.compendiumId||actor.actionsRemaining<2||actor.attacksThisTurn!==0)return;
 for(const a of actor.abilities??[]){
  const action=actionId(placed.compendiumId,a.ruleSlug??key(a));
  if(!bindStrikeSave(actor,action,g))continue;
  for(const t of snapshot.state.filter(ordinaryEnemyHostileTarget).sort((x,y)=>creatureDistanceFt(actor,x)-creatureDistanceFt(actor,y))){
   const request={id,actorId,actionId:action,targetIds:[t.id]};
   if(resolverFor(actor,request,g)?.availability(snapshot,request).allowed)return request;
  }
 }
}
