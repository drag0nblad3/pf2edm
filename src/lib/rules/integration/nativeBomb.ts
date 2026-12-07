import type {Combatant,ConsumableItem} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,Json,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import {dieRollerFromRandom} from '../resolution/checks';
import {planBombStrike,planQuickBomber,quickAlchemyItem,quickAlchemyProblem,bombWeaponProfile,combatResearchField,type QuickAlchemyChoice} from './alchemistActions';
import {planCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkLineAndCover,getTargetVisibilityState} from '../../combatEngine';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {phaseFamiliarCandidate} from './witchHexEffects';
import {applyCombatDamage} from './combatDamage';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {reconcileCombatMutation} from './basicCombatState';
import {planBoneArmor} from './ruggedTravel';
import {burnItSpellBonus} from '../../spellEffects';
import {deduceBaseTargetFromRoll,mergeBound,updateCombatantsWithEnemyIntel} from '../../enemyIntel';
import type {StrikeGeometry} from './atomicStrike';

export const THROW_BOMB='basic:throw-bomb', QUICK_BOMBER='feats:xbg1scOIT7RI9Fij';
export type BombChoice={kind:'held';itemId:string}|{kind:'quick';choice:QuickAlchemyChoice};
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
const sourceFor=(c:BombChoice)=>c.kind==='held'?{id:THROW_BOMB,kind:'basic' as const,name:'Throw Bomb'}:{id:QUICK_BOMBER,kind:'feat' as const,name:'Quick Bomber'};
const createdId=(r:ActionRequest)=>'alchemy:'+r.id;
function itemFor(a:Combatant,c:BombChoice,r:ActionRequest,g:StrikeGeometry):ConsumableItem|undefined{
 if(c.kind==='held')return a.consumables?.find(i=>i.id===c.itemId&&i.quantity>i.usedThisSession);
 const made=quickAlchemyItem(a,c.choice,g.round,createdId(r));
 return 'reason' in made?undefined:made.item;
}
function issue(state:readonly Combatant[],r:ActionRequest,c:BombChoice,g:StrikeGeometry){
 const actor=state.find(a=>a.id===r.actorId),target=state.find(a=>a.id===r.targetIds[0]);
 if(r.actionId!==sourceFor(c).id||r.targetIds.length!==1||!actor||actor.side!=='pc'||actor.id!==g.turnOwnerId||actor.masterCombatantId||!target||target.defeated||actor.side===target.side||cannotAct(actor)||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return 'Invalid bomb actor or target';
 if(new Set(state.map(a=>a.id)).size!==state.length||!planCombatActionDebit(state,actor.id,1,1)||combatActionRestrictions(actor,{id:'strike',traits:['attack','manipulate']}).length)return 'Bomb action unavailable';
 if(c.kind==='quick'&&(!actor.feats?.some(f=>f.name.trim().toLowerCase()==='quick bomber')||quickAlchemyProblem(actor,g.turnOwnerId)||actor.consumables?.some(i=>i.id===createdId(r))))return 'Quick Bomber unavailable';
 const item=itemFor(actor,c,r,g);
 if(!item||item.category!=='bomb'||!item.damageFormula||item.autoHit)return 'Unsupported bomb item';
 if(creatureDistanceFt(actor,target)>6*(bombWeaponProfile(actor,item).rangeIncrementFt??20)||checkLineAndCover(actor.x,actor.y,target.x,target.y,g.tileMap).blocked)return 'Bomb target out of reach';
 const visibility=getTargetVisibilityState(actor,target,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
 if(visibility.state==='hidden'||visibility.flatCheckDC)return 'Bomb targeting flat check not migrated';
 if(reactiveStrikeCandidates(actor,actor,state,'manipulate',(a,p)=>!checkLineAndCover(a.x,a.y,p.x,p.y,g.tileMap).blocked).length)return 'Bomb manipulate reaction not migrated';
 if(state.some(a=>a.regenerationState||a.conditions.some(k=>['Bless Aura','Bane Aura','Runic Weapon'].includes(k.name))))return 'Dynamic effect or regeneration authority not available';
 const recipients=state.filter(a=>!a.defeated&&(a.id===target.id||a.id!==actor.id&&combatResearchField(actor)!=='Bomber'&&!!item.splashDamage&&creatureDistanceFt(a,target)<=5));
 if(recipients.some(a=>phaseFamiliarCandidate(state,a.id)))return 'Bomb damage reaction not migrated';
}
function run(state:readonly Combatant[],r:ActionRequest,c:BombChoice,g:StrikeGeometry,random:RandomSource){
 const reason=issue(state,r,c,g);if(reason)throw Error(reason);
 const actor=state.find(a=>a.id===r.actorId)!,target=state.find(a=>a.id===r.targetIds[0])!,item=itemFor(actor,c,r,g)!;
 const selectiveSplash=combatResearchField(actor)==='Bomber';
 const p=c.kind==='held'?planBombStrike([...state],actor.id,g.turnOwnerId,target.id,item.id,random,g.tileMap,{selectiveSplash,extraDamageBonus:burnItSpellBonus(actor,(item.itemLevel??0)/2,[{type:item.damageType??'acid',amount:1}])}):
  planQuickBomber([...state],actor.id,g.turnOwnerId,target.id,c.choice,g.round,random,g.tileMap,{selectiveSplash,damageType:c.choice.mode==='quick-vial'?c.choice.damageType:undefined,stableItemId:createdId(r)});
 if(!p.ok)throw Error((p as {reason:string}).reason);
 const plan=p.plan,roll=dieRollerFromRandom(random);
 let working=p.state;
 const events:RuleEvent[]=[];
 const event=(type:RuleEvent['type'],data:RuleEvent['data'],targetId:string,actorId=actor.id,actionId=r.actionId)=>events.push({id:r.id+':bomb:'+events.length,transactionId:r.id,actorId,actionId,targetIds:[targetId],type,data});
 event('check.degree',{degree:plan.degree,natural:plan.natural,total:plan.total,itemName:item.name},target.id);
 if(target.side==='enemy'){
   const incoming=deduceBaseTargetFromRoll(plan.natural,plan.total,plan.degree,plan.ac-target.ac);
   working=updateCombatantsWithEnemyIntel(working,target.id,intel=>({...intel,baseAc:mergeBound(intel.baseAc,incoming)}));
 }
 for(const d of plan.damage){
   if(phaseFamiliarCandidate(working,d.targetId))throw Error('Damage reaction became eligible');
   const victim=working.find(a=>a.id===d.targetId)!;
   const result=applyCombatDamage(working,{targetId:d.targetId,rawDamage:d.amount,damageType:d.type,isCrit:d.isCrit,extra:{attackerId:actor.id,criticalAttack:d.isCrit,...(d.persistent?{persistent:[d.persistent],persistentOrigin:{sourceId:actor.id,applicationId:r.id}}:{}),...(d.type==='bludgeoning'&&d.amount>0?{boneArmor:planBoneArmor(victim,working,g.tileMap)}:{})}},g.turnOwnerId,roll);
   working=result.state;
   event('damage.after',{amount:result.damage,hpLost:result.hpDamage,damageType:d.type,splash:d.splash,itemName:item.name},d.targetId);
   for(const hit of result.boneArmor?.hits??[])event('damage.after',{amount:hit.amount,hpLost:hit.hpLost,damageType:'piercing'},hit.targetId,d.targetId,'creature:bone-armor');
 }
 if(plan.condition){
   const row=plan.condition;
   working=settleCombatConditionGrants(working,row.targetId,[row.condition],{sourceId:actor.id,applicationId:r.id});
   event('condition.apply',{condition:row.condition.name},row.targetId);
 }
 return {state:reconcileCombatMutation(state,working),events};
}
function resolver(r:ActionRequest,c:BombChoice,g:StrikeGeometry){
 const source=sourceFor(c),registry=new RuleRegistry();
 const def:ActionDefinition={id:source.id,source,automation:'automated',traits:{action:[{id:'attack'},{id:'manipulate'}]},costs:[{id:source.id+':actions',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:source.id+':throw',type:'attack.planned',data:{}}]};
 registry.registerAction(def);
 const issues=(state:readonly Combatant[])=>{const message=issue(state,r,c,g);return message?[{code:'bomb-unavailable',ruleId:r.actionId,message}]:[];};
 const ports:ResolverPorts<Combatant[]>={
  context:(_s,d,q)=>({actorId:q.actorId,targetIds:q.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{}}),
  validate:state=>issues(state),effectSupport:state=>issues(state),
  // The existing bomb planner owns the single action/MAP/item debit atomically
  // with its outcome; the receipt mutation replays that exact plan.
  pay:(_state,a)=>{if(a.costs.length!==1||a.costs[0].amount!==1)throw Error('Unsupported bomb cost');return [];},
  onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),
  resolve(state,_action,random){
   const tape:number[]=[];
   const result=run(state,r,c,g,{next:()=>{const v=random.next();tape.push(v);return v;}});
   const change:StateChange={id:r.id+':throw',entityId:r.actorId,type:'attack.planned',source,data:{choice:json(c),tape}};
   return {changes:[change],events:result.events,trace:[]};
  },
  mutate(state,change){
   if(change.type!=='attack.planned'||change.id!==r.id+':throw'||change.entityId!==r.actorId)throw Error('Invalid bomb receipt');
   const tape=[...(change.data.tape as number[])];
   const result=run(state,r,c,g,{next:()=>{const v=tape.shift();if(v===undefined)throw Error('Bomb dice missing');return v;}});
   if(tape.length)throw Error('Unused bomb dice');
   return result.state;
  }
 };
 return new ActionResolver(registry,ports);
}
export function routeNativeBomb(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,targetId:string,c:BombChoice,g:StrikeGeometry,random:RandomSource){
 const r:ActionRequest={id,actorId,targetIds:[targetId],actionId:sourceFor(c).id,choices:{bomb:json(c)}};
 const native=resolver(r,c,g),preview=native.availability(snapshot,r);
 if(!preview.allowed)return {kind:'unsupported' as const,reason:preview.issues.map(i=>i.message).join('; ')};
 return {kind:'native' as const,result:native.execute(snapshot,r,snapshot.revision,random)};
}
