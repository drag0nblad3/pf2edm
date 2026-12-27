import {freeForImpulses} from '../effects/createdArmor';
import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RandomSource,ReactionDecision,StateChange,RuleEvent} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {sameRequest} from '../core/transactions';
import {RuleRegistry} from '../core/ruleRegistry';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';
import {isDniFeat} from '../../compendium/contentDni';
import {knownKineticElements} from '../../playerRules';
import {isLiving,receivesVoidHealing} from '../../spellEffects';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {applyCombatHealing} from './combatHealing';
import {persistentRecoveryDC,removePersistentDamageType,persistentDamageType} from './persistentDamage';
import {OCEANS_BALM,grantOceansBalm,oceansBalmHealingImmune} from './kineticistHealingEffects';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {actionDisruption} from '../effects/conditionChecks';
import {createCastReactionStart} from './spellCastReaction';
import {rootManipulateReactionIssue} from './manipulateReactionDriver';
import {mutate as combatMutate} from './basicCombatState';
import {nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import type {StrikeGeometry} from './atomicStrike';

function balmSource(){
 const row=lookupCompendiumFeat("Ocean's Balm");
 return row?.sourceId&&row.l===1&&row.a==='1'&&['impulse','water','healing','vitality','manipulate'].every(t=>row.t.includes(t))&&!isDniFeat(row.n,row.sourceId)?row:undefined;
}
export function isOceansBalmFeat(feat:ImportedFeat){
 const row=balmSource();return !!row&&feat.category==='Class'&&feat.publishedFeatSourceId===row.sourceId;
}
export function oceansBalmReaches(a:Combatant,t:Combatant,tiles:StrikeGeometry['tileMap']){
 return t.side===a.side&&!t.defeated&&!t.mergedFamiliar&&isLiving(t)&&!receivesVoidHealing(t)&&!t.immunities?.includes('healing')&&
  (a.id===t.id||withinCreatureReach(a,t,5)&&!checkCreatureLine(a,t,tiles,5,true).blocked);
}
export function routeOceansBalm(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,targetId:string,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const row=balmSource(),origin=snapshot.state.find(c=>c.id===actorId),now=g.nowSeconds;
 const unsupported=(reason:string)=>({kind:'unsupported' as const,reason});
 if(!row||!origin||now===undefined||!Number.isSafeInteger(now)||now<0)return unsupported('Ocean’s Balm requires source and encounter time');
 const source={id:OCEANS_BALM,kind:'feat' as const,name:row.n,origin:row.sourceId};
 const request:ActionRequest={id,actorId,actionId:OCEANS_BALM,targetIds:[targetId]};
 const traits=['concentrate','manipulate','impulse','kineticist','primal','healing','vitality','water'];
 const definition:ActionDefinition={id:source.id,source,automation:'automated',traits:{action:traits.map(id=>({id})),effect:traits.map(id=>({id}))},costs:[{id:source.id+':action',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[{id:source.id+':heal',type:'impulse.heal',data:{}}]};
 const geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 const issue=(state:readonly Combatant[],paid=false):string|undefined=>{
  const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
  if(!a||!t||a.side!=='pc'||a.className!=='Kineticist'||a.masterCombatantId||a.id!==g.turnOwnerId||!a.kineticAuraActive||!freeForImpulses(a)||a.feats?.filter(isOceansBalmFeat).length!==1||
   !knownKineticElements([a.playerSubclass??'',...(a.playerSpecials??[])]).includes('water')||combatActionRestrictions(a,{id:OCEANS_BALM,traits}).length||
   !paid&&!planCombatActionDebit(state,a.id,1)||!oceansBalmReaches(a,t,g.tileMap))return 'Ocean’s Balm needs an active water gate, free hand and willing living touch recipient';
  return nativeRegenerationIssue(state,g.encounter.id,g.regeneration)??(!paid?rootManipulateReactionIssue(state,a,geometry):undefined);
 };
 const settle=(state:readonly Combatant[],dice:readonly number[])=>{
  const why=issue(state,true);if(why)throw Error(why);
  const a=state.find(c=>c.id===actorId)!,t=state.find(c=>c.id===targetId)!;
  const heal=!oceansBalmHealingImmune(t,now),count=heal?1+Math.floor((a.level-1)/2):0;
  const fire=t.conditions.some(c=>c.name==='Persistent Damage'&&persistentDamageType(c)==='fire');
  if(dice.length!==count+Number(fire)||dice.some((n,i)=>!Number.isSafeInteger(n)||n<1||n>(i<count?8:20)))throw Error('Invalid balm dice');
  const amount=dice.slice(0,count).reduce((sum,n)=>sum+n,0);
  const result=applyCombatHealing([...state],targetId,amount,{magical:true,healingPolarity:'vitality',nowSeconds:now});
  const recovered=fire&&dice[count]>=persistentRecoveryDC(t,'fire',true);
  const next=result.state.map(c=>c.id===t.id?grantOceansBalm({...c,conditions:recovered?removePersistentDamageType(c.conditions,'fire'):c.conditions},a,now,heal):c);
  return {state:next,amount,restored:result.restored,recovered};
 };
 const apply=(state:Readonly<Combatant[]>,change:StateChange):Combatant[]=>{
  if(change.type==='impulse.balm-debit'){
   if(change.entityId!==actorId||change.source.id!==OCEANS_BALM||issue(state))throw Error('Invalid balm debit');
   return applyCombatActionDebit(state,planCombatActionDebit(state,actorId,1)!);
  }
  if(change.type==='impulse.balm'){
   if(change.entityId!==targetId||change.source.id!==OCEANS_BALM||!Array.isArray(change.data.dice))throw Error('Invalid balm receipt');
   const result=settle(state,change.data.dice as number[]);
   if(change.data.amount!==result.amount||change.data.restored!==result.restored||change.data.recovered!==result.recovered)throw Error('Balm outcome differs');
   return result.state;
  }
  return combatMutate(state,change,g.regeneration,g);
 };
 const start=createCastReactionStart(geometry,request,true,false,apply,(state,rng)=>{
  const a=state.find(c=>c.id===actorId)!;
  const required=actionDisruption(projectCombatConditions(a),{id:OCEANS_BALM,traits,castsSpell:false});
  if(!required)return {status:'continue',changes:[],events:[],trace:[]};
  const check=resolveFlatCheck(required.dc,dieRollerFromRandom(rng));
  return {status:check.success?'continue':'disrupted',changes:[],events:[],trace:[]};
 });
 const registry=new RuleRegistry();registry.registerAction(definition);
 const issues=(s:readonly Combatant[])=>{const why=issue(s);return why?[{code:'balm-unavailable',ruleId:OCEANS_BALM,message:why,source}]:[];};
 const ports:ResolverPorts<Combatant[]>={
  context:(_s,d,q)=>({actorId:q.actorId,targetIds:q.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{}}),
  validate:issues,effectSupport:issues,
  pay:()=>[{id:id+':debit',entityId:actorId,type:'impulse.balm-debit',source,data:{}}],
  onStart:(state,action,_event,rng)=>start.open(state,action,rng),
  resumeStart:(state,action,value,response,rng)=>start.resume(state,action,value,response,rng),
  mutate:apply,
  resolve:(state,_action,rng)=>{
   const a=state.find(c=>c.id===actorId)!,t=state.find(c=>c.id===targetId)!,roll=dieRollerFromRandom(rng);
   const dice=oceansBalmHealingImmune(t,now)?[]:Array.from({length:1+Math.floor((a.level-1)/2)},()=>roll(8));
   if(t.conditions.some(c=>c.name==='Persistent Damage'&&persistentDamageType(c)==='fire'))dice.push(roll(20));
   const result=settle(state,dice);
   const data={dice,amount:result.amount,restored:result.restored,recovered:result.recovered};
   const event:RuleEvent={id:id+':healed',type:'effect.outcome',transactionId:id,actorId,actionId:OCEANS_BALM,targetIds:[targetId],data:{kind:'healing',amount:result.amount,restored:result.restored,persistentFireRecovered:result.recovered}};
   return {changes:[{id:id+':balm',entityId:targetId,type:'impulse.balm',source,data}],events:[event],trace:[]};
  }
 };
 const resolver=new ActionResolver(registry,ports,COMBAT_RULESET_VERSION);
 if(decision){
  const original=snapshot.pending?.request??snapshot.receipts.find(r=>r.request.id===decision.transactionId)?.request;
  if(!original||!sameRequest(original,request))return unsupported('Ocean’s Balm request changed');
  return {kind:'native' as const,result:resolver.resume(snapshot,decision,snapshot.revision,random)};
 }
 if(!snapshot.pending&&!snapshot.receipts.some(r=>r.request.id===id)){
  const preview=resolver.availability(snapshot,request);if(!preview.allowed)return unsupported(preview.issues.map(i=>i.message).join('; '));
 }
 return {kind:'native' as const,result:resolver.execute(snapshot,request,snapshot.revision,random)};
}
