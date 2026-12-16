import {ordinaryEnemyHostileTarget} from '../combat/enemyAbilityLimits';
import type {Combatant,EnemyAbility,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionInstance,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision,RuleSource,StateChange} from '../core/contracts';
import {ActionResolver} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import {EffectRegistry,type EffectHandler,type EffectInvocation} from '../core/effectRegistry';
import {equalJson} from '../core/predicates';
import type {RuleSnapshot} from '../core/transactions';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import {applySubtierTemplate,templateForCreature} from '../../pf2eRules';
import dni from '../../../data/compendium/content-dni.json';
import {createActivity} from '../resolution/activities.mjs';
import {runSequentialActivity} from './sequentialActivity';
import {STRIKE,strikePilotIssues,type StrikeGeometry} from './atomicStrike';
import {createStrikeWindows} from './strikeWindows';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {mutate as mutateCombatState} from './basicCombatState';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {unseenStateFor} from '../combat/conditionState';

export const ALLY_REACTION_STRIKE_PREFIX='monster-activity:ally-reaction-strike:';
const EFFECT='activity.ally-reaction-strike';
const prefix='Published rule (manual unless separately automated): ';
const equal=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
const find=(s:readonly Combatant[],id:string)=>s.find(c=>c.id===id);
const jaws=(w:WeaponAttack)=>!w.isRanged&&w.name.trim().toLowerCase()==='jaws';
const followupWeapon=(w:WeaponAttack)=>jaws(w)||!w.isRanged&&w.name.trim().toLowerCase()==='beak';
const idFor=(parent:string,key:string)=>ALLY_REACTION_STRIKE_PREFIX+JSON.stringify([parent,key]);
type Binding={source:RuleSource;ability:EnemyAbility;actions:2};
/** Consume the complete supported clause, not a creature or action name.
 * The acquired placement and its published item must both own this text.
 * Similar-attack interpretation beyond explicit jaws/beaks stays manual. */
export function bindAllyReactionStrike(actor:Combatant,id:string,g:StrikeGeometry):Binding|undefined{
 const placed=ownedEnemyPlacement(actor,g.encounter),root=placed?.compendiumId&&lookupCreature(placed.compendiumId);
 if(!placed||!root||(placed.appliedTemplate!==undefined&&!['weak','elite'].includes(placed.appliedTemplate)))return;
 const effective=applySubtierTemplate(placed,templateForCreature(placed,g.encounter.creatureTemplates,'none'));
 const expected=applySubtierTemplate({...placed,appliedTemplate:undefined,level:root.level},effective.appliedTemplate??'none');
 if(actor.level!==effective.level||effective.level!==expected.level)return;
 const rows=root.abilities.filter(a=>a.actions===2&&a.action==='action'&&!a.traits.length&&
  /^The [\w -]+ makes a jaws Strike\. If it hits, an ally of their choice can spend a reaction to make a jaws Strike against the same target\. Allies with beaks or similar attacks can use those instead of jaws\.$/.test(a.text));
 for(const row of rows){
  const key=row.slug??row.name.toLowerCase().replace(/\s+/g,'-');
  if(id!==idFor(root.id,key))continue;
  if(dni.entries.some(e=>e.status==='DNI'&&(e.id===root.id||('root' in e&&e.root===root.id&&'ability' in e&&e.ability===row.name))))return;
  const matches=(list:EnemyAbility[]|undefined)=>list?.filter(a=>a.ruleSlug===key&&a.name===row.name)??[];
  const owned=matches(actor.abilities),authored=matches(effective.abilities);
  if(owned.length!==1||authored.length!==1||!equal(owned[0],authored[0])||owned[0].description!==prefix+row.text||owned[0].actions!==2||owned[0].type!=='manual'||owned[0].traits?.length)return;
  return {source:{id,kind:'creature',name:row.name,origin:root.id},ability:owned[0],actions:2};
 }
}
type Selection={actorId:string;targetId:string;weaponId:string;allyId:string;allyWeaponId:string};
function selection(request:ActionRequest):Selection|undefined{
 const c=request.choices;
 if(request.targetIds.length!==1||!c||Object.keys(c).length!==3||typeof c.weaponId!=='string'||typeof c.allyId!=='string'||typeof c.allyWeaponId!=='string')return;
 return {actorId:request.actorId,targetId:request.targetIds[0],weaponId:c.weaponId,allyId:c.allyId,allyWeaponId:c.allyWeaponId};
}
function firstIssue(state:readonly Combatant[],s:Selection,g:StrikeGeometry){
 const a=find(state,s.actorId),t=find(state,s.targetId),w=a?.weapons.find(w=>w.id===s.weaponId);
 if(!a||!t||!w||!jaws(w)||unseenStateFor(t,a)==='undetected'||g.turnOwnerId!==a.id)return 'Missing acting Jaws Strike';
 return strikePilotIssues(state,a.id,t.id,w.id,g,'subordinate',0,false,STRIKE,true).join('; ')||undefined;
}
function allyIssue(state:readonly Combatant[],s:Selection,g:StrikeGeometry){
 const a=find(state,s.actorId),t=find(state,s.targetId),ally=find(state,s.allyId),w=ally?.weapons.find(w=>w.id===s.allyWeaponId);
 if(!a||!t||!ally||a.id===ally.id||a.side!==ally.side||!w||!followupWeapon(w)||ally.defeated||ally.currentHp<=0||unseenStateFor(t,ally)==='undetected')return 'No eligible allied reaction Strike';
 return strikePilotIssues(state,ally.id,t.id,w.id,g,'reaction',0,false,STRIKE,true).join('; ')||undefined;
}
type Saved={kind:'ally-reaction-strike-v1';activity:ReturnType<typeof createActivity>;selection:Selection;child?:{id:string;continuation:Json}};
function resolverFor(actor:Combatant,request:ActionRequest,g:StrikeGeometry){
 const b=bindAllyReactionStrike(actor,request.actionId,g),selected=selection(request);
 if(!b||!selected)return;
 const s:Selection=selected;
 const registry=new RuleRegistry(),effects=new EffectRegistry<Combatant[]>(),windows=createStrikeWindows(g);
 const definition:ActionDefinition={id:b.source.id,source:b.source,automation:'automated',traits:{action:[]},costs:[{id:b.source.id+':actions',resource:'actions',amount:b.actions}],target:{kind:'creature',min:1,max:1},effects:[{id:b.source.id+':sequence',type:EFFECT,data:{}}]};
 registry.registerAction(definition);
 const issue=(state:readonly Combatant[],checkCost:boolean)=>{
  const a=find(state,s.actorId);
  if(!a||!bindAllyReactionStrike(a,b.source.id,g)||combatActionRestrictions(a,{id:b.source.id,traits:[]}).length||checkCost&&!planCombatActionDebit(state,a.id,b.actions))return 'Invalid activity owner or cost';
  return firstIssue(state,s,g)??allyIssue(state,s,g);
 };
 const mutate=(state:Readonly<Combatant[]>,change:StateChange)=>{
  if(change.type==='enemy-activity.debit'){
   if(change.entityId!==s.actorId||!equal(change.source,b.source)||change.data.amount!==b.actions||issue(state,true))throw Error('Invalid activity payment');
   return applyCombatActionDebit(state,planCombatActionDebit(state,s.actorId,b.actions)!);
  }
  return mutateCombatState(state,change,g.regeneration,g);
 };
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,decision?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance;
  if(!parent||saved.kind!=='ally-reaction-strike-v1'||saved.activity.instanceId!==parent.id||saved.activity.plan.id!==EFFECT||!equal(saved.selection,s))throw Error('Invalid ally Strike activity continuation');
  return runSequentialActivity(state,saved,{
   mutate,
   prepare(working,_saved,index){
    if(index===0)return firstIssue(working,s,g)?'interrupt':'ready';
    const hit=find(working,s.actorId)?.lastStrikeHit;
    return hit?.targetId===s.targetId&&hit.weaponId===s.weaponId&&!allyIssue(working,s,g)?'ready':'skip';
   },
   begin(working,_saved,index,id,rng){
    const instance:ActionInstance={id,rootId:parent.rootId,parentId:parent.id,actionId:STRIKE,actorId:index===0?s.actorId:s.allyId,mode:index===0?'subordinate':'reaction'};
    return windows.begin(working,i.action,{instance,targetId:s.targetId,weaponId:index===0?s.weaponId:s.allyWeaponId,activity:{map:index===0?find(working,s.actorId)!.attacksThisTurn:0,deferMap:false,penalty:0,collectDamage:false}},rng);
   },
   resume(working,_saved,_index,_id,continuation,response,rng){return windows.resume(working,i.action,continuation,response,rng);}
  },random,decision);
 }
 const handler:EffectHandler<Combatant[]>={type:EFFECT,validate(state){const message=issue(state,false);return message?[{code:'enemy-activity-unavailable',ruleId:b.source.id,message}]:[];},
  begin(state,i,rng){return run(state,i,{kind:'ally-reaction-strike-v1',selection:s,activity:createActivity({id:EFFECT,mapTiming:'sequential',steps:[{actionId:STRIKE},{actionId:STRIKE,optional:true}]},i.action.context.instance!.id)},rng);},
  resume(state,i,value,decision,rng){return run(state,i,structuredClone(value) as unknown as Saved,rng,decision);}
 };
 effects.register(handler);
 return new ActionResolver(registry,{...effects.ports(mutate),mutate,
  context:(_state,d,q)=>({actorId:q.actorId,actionId:d.id,source:d.source,targetIds:q.targetIds,traits:d.traits,options:[],facts:{}}),
  validate:state=>{const message=issue(state,true);return message?[{code:'enemy-activity-unavailable',ruleId:b.source.id,message}]:[];},
  pay:()=>[{id:request.id+':debit',entityId:s.actorId,type:'enemy-activity.debit',source:b.source,data:{amount:b.actions}}],
  onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),resolve:()=>{throw Error('Expected native activity effects');}
 },COMBAT_RULESET_VERSION);
}
export function routeAllyReactionStrike(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const a=find(snapshot.state,request.actorId),resolver=a&&resolverFor(a,request,g);
 if(!resolver)return {kind:'unsupported' as const,reason:'Unbound allied reaction Strike'};
 if(decision)return {kind:'native' as const,result:resolver.resume(snapshot,decision,snapshot.revision,random)};
 if(!snapshot.pending&&!snapshot.receipts.some(r=>r.request.id===request.id)&&!resolver.availability(snapshot,request).allowed)return {kind:'unsupported' as const,reason:'No legal activity'};
 return {kind:'native' as const,result:resolver.execute(snapshot,request,snapshot.revision,random)};
}
export function chooseAllyReactionStrike(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:StrikeGeometry):ActionRequest|undefined{
 const a=find(snapshot.state,actorId),placed=g.encounter.enemies.find(e=>e.id===a?.sourceEnemyId);
 if(!a||!placed?.compendiumId||a.actionsRemaining<2||a.attacksThisTurn!==0)return;
 for(const ab of a.abilities??[]){
  const actionId=idFor(placed.compendiumId,ab.ruleSlug??ab.name.toLowerCase().replace(/\s+/g,'-'));
  if(!bindAllyReactionStrike(a,actionId,g))continue;
  for(const w of a.weapons.filter(jaws))for(const target of snapshot.state.filter(ordinaryEnemyHostileTarget))for(const ally of snapshot.state.filter(t=>t.id!==a.id&&t.side===a.side&&t.reactionAvailable))for(const follow of ally.weapons.filter(followupWeapon)){
   const request={id,actorId,actionId,targetIds:[target.id],choices:{weaponId:w.id,allyId:ally.id,allyWeaponId:follow.id}};
   if(resolverFor(a,request,g)?.availability(snapshot,request).allowed)return request;
  }
 }
}
