import type {Combatant,EnemyAbility,CombatEncounterData} from '../../../types/pf2e';
import {spawnEncounterEnemies} from '../combat/encounterEnemies';
import {initialCombatantSnapshot} from './basicCombatState';
import {liveCompiledModifiers,tickLiveCompiledEffects} from './liveCompiledEffects';
import type {ActionDefinition,ActionRequest,RandomSource,ReactionDecision,Json,RuleSource,StateChange} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {EffectRegistry} from '../core/effectRegistry';
import {ActionResolver} from '../core/actionResolver';
import {equalJson} from '../core/predicates';
import type {RuleSnapshot} from '../core/transactions';
import type {CompiledEffectDefinition} from '../effects/compiledEffects';
import {compiledGuards,compiledRallies} from '../imports/compiledCreatureStrikes';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import {projectEnemyTemplate} from '../../pf2eRules';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {actionDisruption,sensoryConsequences} from '../effects/conditionChecks';
import {resolveFlatCheck,dieRollerFromRandom} from '../resolution/checks';
import {nativePrimitiveTimedModifier} from './nativePrimitiveTimedModifier';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {reconcileCombatMutation} from './basicCombatState';
import {nativeRegenerationIssue,assertRegenerationMutation} from './nativeRegenerationAuthority';
import type {StrikeGeometry} from './atomicStrike';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';

export const ENEMY_MODIFIER_PREFIX='monster-modifier:';
const idFor=(root:string,key:string)=>ENEMY_MODIFIER_PREFIX+JSON.stringify([root,key]);
const same=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
const find=(s:readonly Combatant[],id:string)=>s.find(a=>a.id===id);
const traits=['auditory','concentrate','emotion','linguistic','mental'];
type Binding={source:RuleSource;ability:EnemyAbility;definition:CompiledEffectDefinition;rangeFt:number;/** Its own guard rather than an order to allies. */self?:true;
 /** Itself and these allies, until its next turn starts. */members?:string;traits?:readonly string[]};
const effectId='bestiary-effects:TjRZbd52qWPjTbNT';
/** Lower the complete pinned action + linked effect occurrence. The action
 * text governs recipient, range and duration (the linked effect supplies
 * only the FlatModifier payload). No named condition or per-ability executor.
 * Additional source forms can use the same timed-modifier route. */
export function bindEnemyModifier(a:Combatant,id:string,g:StrikeGeometry):Binding|undefined{
 const placed=ownedEnemyPlacement(a,g.encounter),root=placed?.compendiumId&&lookupCreature(placed.compendiumId);
 if(!placed||!root)return;
 const projection=projectEnemyTemplate(a,g.encounter,root.level);
 if(!projection)return;
 const guard=compiledGuards.get(root.id),rally=compiledRallies.get(root.id);
 for(const row of root.abilities){
  if(rally?.name===row.name){
   const slug=row.slug??row.name.toLowerCase().replace(/\s+/g,'-'),rows=(list:Combatant['abilities'])=>list?.filter(x=>x.name===row.name&&x.ruleSlug===slug&&x.type==='manual'&&x.actions===1)??[];
   if(id!==idFor(root.id,slug))continue;
   if(row.action!=='action'||row.actions!==1||rows(a.abilities).length!==1||rows(projection.effective.abilities).length!==1)return;
   return {source:{id,kind:'creature',name:row.name,origin:root.id},ability:rows(a.abilities)[0],rangeFt:rally.rangeFt,members:rally.members,traits:row.traits,definition:{source:{id:rally.sourceId,kind:'creature',name:row.name,origin:root.id},duration:{kind:'origin-start-or-elapsed',rounds:1,seconds:6},
    members:[{id:rally.sourceId+'/rule:0',kind:'modifier',selectors:['attack','damage'],type:'status',value:rally.value,predicate:{all:[]},requiresEffectTraits:false}]}};
  }
  if(guard?.name===row.name){
   const slug=row.slug??row.name.toLowerCase().replace(/\s+/g,'-'),rows=(list:Combatant['abilities'])=>list?.filter(x=>x.name===row.name&&x.ruleSlug===slug&&x.type==='manual'&&x.actions===1)??[];
   if(id!==idFor(root.id,slug))continue;
   if(row.action!=='action'||row.actions!==1||row.traits.length||rows(a.abilities).length!==1||rows(projection.effective.abilities).length!==1)return;
   const source:RuleSource={id,kind:'creature',name:row.name,origin:root.id};
   return {source,ability:rows(a.abilities)[0],self:true,rangeFt:0,definition:{source:{id:guard.sourceId,kind:'creature',name:row.name,origin:root.id},duration:{kind:'origin-start-or-elapsed',rounds:1,seconds:6},
    members:[{id:guard.sourceId+'/rule:0',kind:'modifier',selectors:guard.reflex?['ac','reflex']:['ac'],type:'circumstance',value:guard.ac,predicate:{all:[]},requiresEffectTraits:false}]}};
  }
  const key=row.slug??row.name.toLowerCase().replace(/\s+/g,'-');
  if(id!==idFor(root.id,key)||row.action!=='action'||row.actions!==1||!same([...row.traits].sort(),[...traits].sort()))continue;
  const m=/^The [\w -]+ orders their shipmates to fight without mercy\. All allied creatures of equal or lower level within (\d+) feet of the ship captain gain a \+1 status bonus to attack rolls and damage rolls until the end of the ship captain's next turn\.\s+@UUID\[Compendium\.pf2e\.bestiary-effects\.Item\.Effect: No Quarter!\]$/.exec(row.text);
  if(!m)continue;
  const owned=a.abilities?.filter(x=>x.name===row.name&&x.ruleSlug===key)??[],authored=projection.effective.abilities.filter(x=>x.name===row.name&&x.ruleSlug===key);
  if(owned.length!==1||authored.length!==1||!same(owned[0],authored[0])||owned[0].description!=='Published rule (manual unless separately automated): '+row.text||owned[0].actions!==1||owned[0].type!=='manual'||!same([...(owned[0].traits??[])].sort(),[...traits].sort()))return;
  const source:RuleSource={id,kind:'creature',name:row.name,origin:root.id};
  const definition:CompiledEffectDefinition={source:{id:effectId,kind:'creature',name:'Effect: No Quarter!',origin:root.id},duration:{kind:'next-turn-boundary',subject:'origin',boundary:'end'},members:[{id:effectId+'/rule:0',kind:'modifier',selectors:['attack','damage'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]};
  return {source,ability:owned[0],definition,rangeFt:Number(m[1])};
 }
}
function recipient(a:Combatant,t:Combatant,b:Binding,g:StrikeGeometry){
 if(b.self)return a.id===t.id&&!t.defeated&&t.currentHp>0&&!t.compiledEffects?.groups.some(group=>group.sourceId===b.definition.source.id);
 if(b.members!==undefined){
  const guild=ownedEnemyPlacement(a,g.encounter)?.guild,traits=b.traits??[];
  return a.side===t.side&&!t.defeated&&t.currentHp>0&&!t.compiledEffects?.groups.some(group=>group.sourceId===b.definition.source.id)&&(a.id===t.id||
   (b.members==='guild'?!!guild&&ownedEnemyPlacement(t,g.encounter)?.guild===guild:!!t.traits?.some(x=>x.toLowerCase()===b.members))&&creatureDistanceFt(a,t)<=b.rangeFt&&
   !(traits.includes('auditory')&&sensoryConsequences(projectCombatConditions(t),{visionOnlyPrecise:false,incomingTraits:traits}).auditoryImmune)&&!explicitEffectTraitImmunities(t,traits).length);
 }
 return a.id!==t.id&&a.side===t.side&&!t.defeated&&t.currentHp>0&&t.level<=a.level&&!t.masterCombatantId&&!t.mountedOnId&&!t.mountedRiderId&&
  a.languages?.some(l=>t.languages?.includes(l))===true&&creatureDistanceFt(a,t)<=b.rangeFt&&!checkCreatureLine(a,t,g.tileMap).blocked&&
  !sensoryConsequences(projectCombatConditions(t),{visionOnlyPrecise:false,incomingTraits:traits}).auditoryImmune&&!explicitEffectTraitImmunities(t,traits).length&&
  !t.compiledEffects?.groups.some(group=>group.sourceId===b.definition.source.id);
}
const targets=(s:readonly Combatant[],a:Combatant,b:Binding,g:StrikeGeometry)=>s.filter(t=>recipient(a,t,b,g)).map(t=>t.id).sort();
function resolverFor(actor:Combatant,request:ActionRequest,g:StrikeGeometry){
 const b=bindEnemyModifier(actor,request.actionId,g);
 if(!b)return;
 const acts=b.self?[]:b.traits??traits;
 const rules=new RuleRegistry(),effects=new EffectRegistry<Combatant[]>();
 const eligible=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>{
  const a=find(state,originId),t=find(state,recipientId);
  return !!a&&!!t&&a.id===actor.id&&same(source,b.source)&&!!bindEnemyModifier(a,b.source.id,g)&&recipient(a,t,b,g);
 };
 const modifier=nativePrimitiveTimedModifier(id=>rules.action(id),eligible,{encounterId:g.encounter.id,turnOwnerId:actor.id,...(g.nowSeconds===undefined?{}:{nowSeconds:g.nowSeconds})},false,(action,effect)=>
  action.id===b.source.id&&effect.id===b.source.id+':apply'?{source:b.definition.source,memberId:b.definition.members[0].id}:undefined);
 const member=b.definition.members[0];
 if(member.kind!=='modifier')return;
 const def:ActionDefinition={id:b.source.id,source:b.source,automation:'automated',traits:{action:acts.map(id=>({id}))},costs:[{id:b.source.id+':actions',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:Math.max(1,request.targetIds.length)},effects:[{id:b.source.id+':apply',type:modifier.contract.handler.type,scope:'target',data:{recipient:'recipient',selectors:member.selectors,value:member.value,type:member.type,...(b.self||b.members!==undefined?{rounds:1}:{nextOriginEnd:true}),effectTrait:null}}]};
 rules.registerAction(def);effects.register(modifier.contract.handler);
 const issue=(state:readonly Combatant[],cost:boolean)=>{
  const a=find(state,actor.id);
  if(!a||g.turnOwnerId!==a.id||!bindEnemyModifier(a,b.source.id,g)||combatActionRestrictions(a,{id:b.source.id,traits:acts}).length||cost&&!planCombatActionDebit(state,a.id,1)||!request.targetIds.length||Object.keys(request.choices??{}).length||
   !same([...request.targetIds].sort(),targets(state,a,b,g)))return 'Invalid timed modifier owner, cost or recipients';
  return nativeRegenerationIssue(state,g.encounter.id,g.regeneration);
 };
 const mutate=(state:Readonly<Combatant[]>,change:StateChange)=>{
  let updated:Combatant[];
  if(change.type==='enemy-modifier.debit'){
   if(change.entityId!==actor.id||!same(change.source,b.source)||change.data.amount!==1||issue(state,true))throw Error('Invalid timed modifier debit');
   updated=applyCombatActionDebit(state,planCombatActionDebit(state,actor.id,1)!);
  }else updated=modifier.mutate(state,change);
  const next=reconcileCombatMutation(state,updated);assertRegenerationMutation(state,next,change,g.regeneration);return next;
 };
 return new ActionResolver(rules,{...effects.ports(mutate),mutate,
  context:(_state,d,q)=>({actorId:q.actorId,actionId:d.id,source:d.source,targetIds:q.targetIds,traits:d.traits,options:[],facts:{}}),
  validate:state=>{const message=issue(state,true);return message?[{code:'enemy-modifier-unavailable',ruleId:b.source.id,message}]:[];},
  pay:()=>[{id:request.id+':debit',entityId:actor.id,type:'enemy-modifier.debit',source:b.source,data:{amount:1}}],
  onStart:(state,_prepared,_event,random)=>{
   const a=find(state,actor.id)!;
   const disruption=actionDisruption(projectCombatConditions(a),{id:b.source.id,traits:acts});
   return {status:disruption&&!resolveFlatCheck(disruption.dc,dieRollerFromRandom(random)).success?'disrupted':'continue',changes:[],events:[],trace:[]};
  },resolve:()=>{throw Error('Expected registered modifier effect');}
 },COMBAT_RULESET_VERSION);
}
/** `guard`: an action left over after everything else it could do. */
export function chooseEnemyModifier(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:StrikeGeometry,guard=false):ActionRequest|undefined{
 const a=find(snapshot.state,actorId),placed=g.encounter.enemies.find(e=>e.id===a?.sourceEnemyId);
 if(!a||!placed?.compendiumId||a.actionsRemaining<1||(guard?a.actionsRemaining!==1||a.attacksThisTurn===0&&a.weapons.length>0:a.attacksThisTurn!==0))return;
 for(const ab of a.abilities??[]){
  const actionId=idFor(placed.compendiumId,ab.ruleSlug??ab.name.toLowerCase().replace(/\s+/g,'-')),b=bindEnemyModifier(a,actionId,g);
  if(!b||!!b.self!==guard)continue;
  const request={id,actorId,actionId,targetIds:targets(snapshot.state,a,b,g)};
  // A call that reaches nobody else is worth less than what else it could do.
  if(b.members!==undefined&&request.targetIds.every(t=>t===a.id))continue;
  if(request.targetIds.length&&resolverFor(a,request,g)?.availability(snapshot,request).allowed)return request;
 }
}
export function routeEnemyModifier(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const a=find(snapshot.state,request.actorId),resolver=a&&resolverFor(a,request,g);
 if(!resolver||decision)return {kind:'unsupported' as const,reason:'Unbound enemy modifier activity'};
 if(!snapshot.pending&&!snapshot.receipts.some(r=>r.request.id===request.id)&&!resolver.availability(snapshot,request).allowed)return {kind:'unsupported' as const,reason:'Invalid enemy modifier recipients'};
 return {kind:'native' as const,result:resolver.execute(snapshot,request,snapshot.revision,random)};
}

/** Execute against a genuinely placed eligible ally; no synthetic grant or
 * fabricated source is needed to establish the ordinary campaign route. */
export function enemyModifierGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 const placed=encounter.enemies.find(e=>e.id===actor.sourceEnemyId);if(!placed?.compendiumId)return;
 const actionId=idFor(placed.compendiumId,ability.ruleSlug??ability.name.toLowerCase().replace(/\s+/g,'-'));
 const tileMap=new Map(),g={encounter:{...encounter,gridWidth:Math.max(16,encounter.gridWidth??0),gridHeight:Math.max(16,encounter.gridHeight??0)},tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const b=bindEnemyModifier(actor,actionId,g);if(!b)return;
 if(b.members!==undefined){
  const origin={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0},clock={...g,nowSeconds:0},snapshot=initialCombatantSnapshot([origin]),request={id:'rally-greenlight',actorId:origin.id,actionId,targetIds:[origin.id]};
  const run=routeEnemyModifier(snapshot,request,clock,{next:()=>0.5}),after=run.kind==='native'&&run.result.status==='completed'?run.result.snapshot.state[0]:undefined;
  return after&&['attack','damage'].every(s=>liveCompiledModifiers(after,s,undefined,{nowSeconds:0}).length===1)&&!liveCompiledModifiers(tickLiveCompiledEffects(after,[origin.id],'start'),'attack',undefined,{nowSeconds:6}).length?[]:['Native call did not complete or did not expire'];
 }
 if(b.self){
  const origin={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:1,attacksThisTurn:1},clock={...g,nowSeconds:0},snapshot=initialCombatantSnapshot([origin]),request=chooseEnemyModifier(snapshot,origin.id,'guard-greenlight',clock,true);
  const run=request?.actionId===actionId?routeEnemyModifier(snapshot,request,clock,{next:()=>0.5}):undefined,after=run?.kind==='native'&&run.result.status==='completed'?run.result.snapshot.state[0]:undefined;
  return after&&liveCompiledModifiers(after,'ac',undefined,{nowSeconds:0}).length===1&&!liveCompiledModifiers(tickLiveCompiledEffects(after,[origin.id],'start'),'ac',undefined,{nowSeconds:6}).length?[]:['Native guard did not complete or did not expire'];
 }
 const allies:Combatant[]=[];spawnEncounterEnemies(allies,encounter,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
 const origin={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const ally=allies.find(c=>recipient(origin,{...c,x:3,y:1,zFt:0,conditions:[]},b,g));
 if(!ally)return ['No placed eligible allied modifier recipient'];
 const target={...ally,x:3,y:1,zFt:0,conditions:[]};
 const snapshot=initialCombatantSnapshot([origin,target]);
 const request=chooseEnemyModifier(snapshot,origin.id,'enemy-modifier-greenlight',g);
 if(!request||request.actionId!==actionId)return ['No legal native timed modifier candidate'];
 try{
  const routed=routeEnemyModifier(snapshot,request,g,{next:()=>0.5});
  if(routed.kind!=='native'||routed.result.status!=='completed')return ['Native modifier activity did not complete'];
  const after=routed.result.snapshot.state,received=after.find(c=>c.id===target.id)!;
  if(after.find(c=>c.id===origin.id)?.actionsRemaining!==2||liveCompiledModifiers(received,'attack')[0]?.value!==1||liveCompiledModifiers(received,'damage')[0]?.value!==1)return ['Native modifier or action debit missing'];
  const during=tickLiveCompiledEffects(received,[origin.id],'end'),ended=tickLiveCompiledEffects(during,[origin.id],'end');
  return liveCompiledModifiers(during,'attack').length===1&&liveCompiledModifiers(ended,'attack').length===0?[]:['Origin-owned expiration missing'];
 }catch(e){return ['Native modifier activity failed: '+String(e).slice(0,160)];}
}
