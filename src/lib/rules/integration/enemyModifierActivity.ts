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
import {lookupCreature} from '../../bestiary';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {actionDisruption,sensoryConsequences} from '../effects/conditionChecks';
import {resolveFlatCheck,dieRollerFromRandom} from '../resolution/checks';
import {applyLiveCompiledEffect} from './liveCompiledEffects';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {reconcileCombatMutation} from './basicCombatState';
import {nativeRegenerationIssue,assertRegenerationMutation} from './nativeRegenerationAuthority';
import type {StrikeGeometry} from './atomicStrike';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';

export const ENEMY_MODIFIER_PREFIX='monster-modifier:';
const EFFECT='enemy.timed-modifiers';
const idFor=(root:string,key:string)=>ENEMY_MODIFIER_PREFIX+JSON.stringify([root,key]);
const same=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
const find=(s:readonly Combatant[],id:string)=>s.find(a=>a.id===id);
const traits=['auditory','concentrate','emotion','linguistic','mental'];
type Binding={source:RuleSource;ability:EnemyAbility;definition:CompiledEffectDefinition;rangeFt:number};
const effectId='bestiary-effects:TjRZbd52qWPjTbNT';
/** Lower the complete pinned action + linked effect occurrence. The action
 * text governs recipient, range and duration (the linked effect supplies
 * only the FlatModifier payload). No named condition or per-ability executor.
 * Additional source forms can use the same timed-modifier route. */
export function bindEnemyModifier(a:Combatant,id:string,g:StrikeGeometry):Binding|undefined{
 const placed=g.encounter.enemies.find(e=>e.id===a.sourceEnemyId),root=placed?.compendiumId&&lookupCreature(placed.compendiumId);
 if(a.side!=='enemy'||!placed||!root||a.id!=='comb-en-'+placed.id+'-'+g.encounter.enemies.indexOf(placed)||a.level!==placed.level)return;
 for(const row of root.abilities){
  const key=row.slug??row.name.toLowerCase().replace(/\s+/g,'-');
  if(id!==idFor(root.id,key)||row.action!=='action'||row.actions!==1||!same([...row.traits].sort(),[...traits].sort()))continue;
  const m=/^The [\w -]+ orders their shipmates to fight without mercy\. All allied creatures of equal or lower level within (\d+) feet of the ship captain gain a \+1 status bonus to attack rolls and damage rolls until the end of the ship captain's next turn\.\s+@UUID\[Compendium\.pf2e\.bestiary-effects\.Item\.Effect: No Quarter!\]$/.exec(row.text);
  if(!m)continue;
  const owned=a.abilities?.filter(x=>x.name===row.name&&x.ruleSlug===key)??[],authored=placed.abilities.filter(x=>x.name===row.name&&x.ruleSlug===key);
  if(owned.length!==1||authored.length!==1||!same(owned[0],authored[0])||owned[0].description!=='Published rule (manual unless separately automated): '+row.text||owned[0].actions!==1||owned[0].type!=='manual'||!same([...(owned[0].traits??[])].sort(),[...traits].sort()))return;
  const source:RuleSource={id,kind:'creature',name:row.name,origin:root.id};
  const definition:CompiledEffectDefinition={source:{id:effectId,kind:'creature',name:'Effect: No Quarter!',origin:root.id},duration:{kind:'next-turn-boundary',subject:'origin',boundary:'end'},members:[{id:effectId+'/rule:0',kind:'modifier',selectors:['attack','damage'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]};
  return {source,ability:owned[0],definition,rangeFt:Number(m[1])};
 }
}
function recipient(a:Combatant,t:Combatant,b:Binding,g:StrikeGeometry){
 return a.id!==t.id&&a.side===t.side&&!t.defeated&&t.currentHp>0&&t.level<=a.level&&!t.masterCombatantId&&!t.mountedOnId&&!t.mountedRiderId&&
  a.languages?.some(l=>t.languages?.includes(l))&&creatureDistanceFt(a,t)<=b.rangeFt&&!checkCreatureLine(a,t,g.tileMap).blocked&&
  !sensoryConsequences(projectCombatConditions(t),{visionOnlyPrecise:false,incomingTraits:traits}).auditoryImmune&&!explicitEffectTraitImmunities(t,traits).length&&
  !t.compiledEffects?.groups.some(group=>group.sourceId===b.definition.source.id);
}
const targets=(s:readonly Combatant[],a:Combatant,b:Binding,g:StrikeGeometry)=>s.filter(t=>recipient(a,t,b,g)).map(t=>t.id).sort();
function resolverFor(actor:Combatant,request:ActionRequest,g:StrikeGeometry){
 const b=bindEnemyModifier(actor,request.actionId,g);
 if(!b)return;
 const rules=new RuleRegistry(),effects=new EffectRegistry<Combatant[]>();
 const def:ActionDefinition={id:b.source.id,source:b.source,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[{id:b.source.id+':actions',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:Math.max(1,request.targetIds.length)},effects:[{id:b.source.id+':apply',type:EFFECT,data:{}}]};
 rules.registerAction(def);
 const issue=(state:readonly Combatant[],cost:boolean)=>{
  const a=find(state,actor.id);
  if(!a||g.turnOwnerId!==a.id||!bindEnemyModifier(a,b.source.id,g)||combatActionRestrictions(a,{id:b.source.id,traits}).length||cost&&!planCombatActionDebit(state,a.id,1)||!request.targetIds.length||Object.keys(request.choices??{}).length||
   !same([...request.targetIds].sort(),targets(state,a,b,g)))return 'Invalid timed modifier owner, cost or recipients';
  return nativeRegenerationIssue(state,g.encounter.id,g.regeneration);
 };
 const application=(id:string)=>({id:JSON.stringify([request.id,'effect',id]),originId:actor.id,recipientId:id,encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId});
 const changeFor=(id:string):StateChange=>({id:JSON.stringify([request.id,'modifier',id]),entityId:id,type:EFFECT,source:b.definition.source,data:{originId:actor.id,groupId:application(id).id}});
 effects.register({type:EFFECT,validate(state){const message=issue(state,false);return message?[{code:'enemy-modifier-unavailable',ruleId:b.source.id,message}]:[];},begin(state,i,random){
  const a=find(state,actor.id)!;
  const disruption=actionDisruption(projectCombatConditions(a),{id:b.source.id,traits});
  if(disruption&&!resolveFlatCheck(disruption.dc,dieRollerFromRandom(random)).success)return {status:'disrupted',changes:[],events:[],trace:[]};
  return {status:'continue',changes:request.targetIds.map(changeFor),events:[{id:request.id+':benefit',transactionId:request.id,actorId:a.id,actionId:b.source.id,targetIds:request.targetIds,type:'effect.outcome',data:{effectName:b.source.name,status:'completed'}}],trace:[]};
 }});
 const mutate=(state:Readonly<Combatant[]>,change:StateChange)=>{
  let updated:Combatant[];
  if(change.type==='enemy-modifier.debit'){
   if(change.entityId!==actor.id||!same(change.source,b.source)||change.data.amount!==1||issue(state,true))throw Error('Invalid timed modifier debit');
   updated=applyCombatActionDebit(state,planCombatActionDebit(state,actor.id,1)!);
  }else{
   const a=find(state,actor.id),t=find(state,change.entityId);
   if(!a||!t||!request.targetIds.includes(t.id)||!same(change,changeFor(t.id))||!recipient(a,t,b,g))throw Error('Invalid timed modifier application');
   updated=applyLiveCompiledEffect(state,b.definition,application(t.id));
  }
  const next=reconcileCombatMutation(state,updated);assertRegenerationMutation(state,next,change,g.regeneration);return next;
 };
 return new ActionResolver(rules,{...effects.ports(mutate),mutate,
  context:(_state,d,q)=>({actorId:q.actorId,actionId:d.id,source:d.source,targetIds:q.targetIds,traits:d.traits,options:[],facts:{}}),
  validate:state=>{const message=issue(state,true);return message?[{code:'enemy-modifier-unavailable',ruleId:b.source.id,message}]:[];},
  pay:()=>[{id:request.id+':debit',entityId:actor.id,type:'enemy-modifier.debit',source:b.source,data:{amount:1}}],
  onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),resolve:()=>{throw Error('Expected registered modifier effect');}
 },COMBAT_RULESET_VERSION);
}
export function chooseEnemyModifier(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:StrikeGeometry):ActionRequest|undefined{
 const a=find(snapshot.state,actorId),placed=g.encounter.enemies.find(e=>e.id===a?.sourceEnemyId);
 if(!a||!placed?.compendiumId||a.actionsRemaining<1||a.attacksThisTurn!==0)return;
 for(const ab of a.abilities??[]){
  const actionId=idFor(placed.compendiumId,ab.ruleSlug??ab.name.toLowerCase().replace(/\s+/g,'-')),b=bindEnemyModifier(a,actionId,g);
  if(!b)continue;
  const request={id,actorId,actionId,targetIds:targets(snapshot.state,a,b,g)};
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
