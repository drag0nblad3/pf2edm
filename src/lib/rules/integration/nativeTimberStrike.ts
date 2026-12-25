import {settleJinxedAttack} from './jinxedAttack';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RandomSource,ReactionDecision,StateChange,RuleEvent} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {RuleRegistry} from '../core/ruleRegistry';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {getEffectiveAttackBonus,getEffectiveAC,hasCondition,removeCondition} from '../../combatEngine';
import {consumeGuidance} from '../../playerRules';
import {validateStrike,rollStrikeCheck} from './strikeCheck';
import {planStrikeDamage} from './strikeDamage';
import {recordWeaponAttempt,weaponTurnId,countsAsWeaponStrike} from './weaponHistory';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {dieRollerFromRandom} from '../resolution/checks';
import {nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {timberTrees,damageTimberTree,type TimberTree} from './timberSentinelStock';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import type {StrikeGeometry} from './atomicStrike';

export const TIMBER_STRIKE='basic:strike-protector-tree';
export type TimberStrikeChoice={kind:'timber-strike';treeId:string;weaponId:string};
/** An object is not an initiative actor and cannot acquire creature effects.
 * This read-only projection supplies the existing attack/damage calculations
 * with location and AC; it is never inserted into a combat snapshot. */
function treeTarget(owner:Combatant,tree:TimberTree):Combatant{
 return {id:tree.id,name:tree.strike?.name??'Protector Tree',side:owner.side,level:0,vision:owner.vision,x:tree.x,y:tree.y,zFt:tree.zFt,maxHp:tree.maxHp,currentHp:tree.hp,tempHp:0,ac:tree.strike?.dc??10,speedFt:0,perception:0,initiative:0,saves:{fortitude:0,reflex:0,will:0},skills:{},weapons:[],hasReactiveStrike:false,hasShieldBlock:false,hasNimbleDodge:false,hasChampionsReaction:false,hasBattleMedicine:false,hasGangUp:false,hasCatFall:false,hasBravery:false,battleMedicineUsedOn:[],sneakAttackDice:0,actionsRemaining:0,reactionAvailable:false,attacksThisTurn:0,conditions:[],heroPoints:0,tokenColor:'#45804b',subtitle:'Object',defeated:false,size:'Medium',traits:tree.strike?['plant']:['object'],immunities:tree.strike?[]:['precision','mental','bleed','poison','disease','void','vitality','nonlethal']};
}
function supportsWeapon(w:WeaponAttack){
 return !w.isRanged&&!w.reload&&!w.attackEffects?.length&&!w.traits.some(t=>/^(nonlethal|combination|scatter|splash|bomb|thrown)(?:$|[- ])/i.test(t))&&
 !w.damageComponents?.some(d=>d.category==='persistent')&&!w.critPersistentDamage;
}
function bind(state:readonly Combatant[],actorId:string,choice:TimberStrikeChoice,g:StrikeGeometry,paid=false){
 const actor=state.find(a=>a.id===actorId),entry=timberTrees(state).find(t=>t.tree.id===choice.treeId&&!t.ordinary);
 const weapon=actor?.weapons.find(w=>w.id===choice.weaponId);
 if(!actor||!entry||!weapon||actor.side===entry.owner.side||actor.masterCombatantId||actor.mergedFamiliar||actor.defeated||actor.id!==g.turnOwnerId||!supportsWeapon(weapon)||actor.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))||actor.chargeStrike||
 entry.row.duration.kind!=='turns'||entry.row.duration.elapsedExpiresAtSeconds!==undefined&&g.nowSeconds!==undefined&&g.nowSeconds>=entry.row.duration.elapsedExpiresAtSeconds)return;
 const target=treeTarget(entry.owner,entry.tree);
 if(!paid&&!validateStrike(actor,target,weapon,state,g.tileMap,1,true,0,undefined,g.nowSeconds).allowed)return;
 return {actor,entry,weapon,target};
}
export function timberStrikeChoices(state:readonly Combatant[],actor:Combatant,g:StrikeGeometry):TimberStrikeChoice[]{
 return timberTrees(state).flatMap(t=>actor.weapons.flatMap(w=>{
  const choice:TimberStrikeChoice={kind:'timber-strike',treeId:t.tree.id,weaponId:w.id};
  return bind(state,actor.id,choice,g)?[choice]:[];
 }));
}
export function routeTimberStrike(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,choice:TimberStrikeChoice,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const unsupported=(reason:string)=>({kind:'unsupported' as const,reason});
 if(decision)return unsupported('Tree Strikes do not offer optional reaction windows');
 const source={id:TIMBER_STRIKE,kind:'basic' as const,name:'Strike a tree'};
 const request:ActionRequest={id,actorId,actionId:TIMBER_STRIKE,targetIds:[],choices:{treeId:choice.treeId,weaponId:choice.weaponId}};
 const definition:ActionDefinition={id:source.id,source,automation:'automated',traits:{action:[{id:'attack'}]},costs:[{id:source.id+':action',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:source.id+':hit',type:'tree.strike',data:{}}]};
 const issue=(state:readonly Combatant[])=>nativeRegenerationIssue(state,g.encounter.id,g.regeneration)??(!bind(state,actorId,choice,g)?'Tree or melee weapon is unavailable, out of reach, or action cannot be paid':undefined);
 const settle=(state:readonly Combatant[],dice:readonly number[])=>{
  const b=bind(state,actorId,choice,g,true);if(!b)throw Error('Tree Strike source changed');
  const {actor,weapon,target}=b;let cursor=0;
  const die=(sides:number)=>{const n=dice[cursor++];if(!Number.isSafeInteger(n)||n<1||n>sides)throw Error('Invalid tree Strike dice');return n;};
  const map=Math.max(0,actor.attacksThisTurn-1),turnId=weaponTurnId(actor,g.turnOwnerId,g.round);
  const bonus=getEffectiveAttackBonus(actor,weapon,target,map,{tileMap:g.tileMap,combatants:state,includeGuidance:true,weaponHistoryTurnId:turnId}).bonus;
  const ac=getEffectiveAC(target,actor,[...state],g.tileMap,{ranged:false}).ac;
  const check=rollStrikeCheck(actor,target.id,weapon,bonus,ac,die);
  const hit=check.degree==='success'||check.degree==='criticalSuccess';
  let amount=0;
  if(hit){
   const damage=planStrikeDamage(actor,target,weapon,state,g.round,check.degree==='criticalSuccess',false,false,{mapOverride:map,weaponHistoryTurnId:turnId,tileMap:g.tileMap},die);
   const immune=new Set(target.immunities);
   amount=(immune.has(weapon.damageType)?0:Math.max(1,damage.baseDmg+damage.runeBonus)-Math.min(Math.max(1,damage.baseDmg+damage.runeBonus),damage.precisionDmg))+damage.extraPackets.reduce((sum,p)=>sum+(immune.has(p.type)?0:Math.max(0,p.amount-(p.precision??0))),0);
  }
  const next=state.map(c=>c.id===actorId?{...c,conditions:consumeGuidance(removeCondition(removeCondition(removeCondition(c.conditions,'Sure Strike'),'Aided'),'Taking Cover').filter(k=>k.name!=='Hidden'&&k.name!=='Undetected')),aidBonus:undefined,
   lastWeaponStrikeRound:countsAsWeaponStrike(weapon)?g.round:c.lastWeaponStrikeRound,
   ...(turnId?{weaponAttemptsThisTurn:recordWeaponAttempt(c,{id:id+':attempt',turnId,weaponId:weapon.id,targetId:target.id,outcome:check.degree})}:{}),
   targetsAttackedThisTurn:[...new Set([...(c.targetsAttackedThisTurn??[]),target.id])]}:c);
  const settled=settleJinxedAttack(next,actor,check.degree,check.mode==='lower',id,die,g.turnOwnerId).state;
  if(cursor!==dice.length)throw Error('Unused tree Strike dice');
  return {state:amount>0?damageTimberTree(settled,target.id,amount):settled,amount,degree:check.degree,natural:check.natural,total:check.total,ac};
 };
 const registry=new RuleRegistry();registry.registerAction(definition);
 const issues=(s:readonly Combatant[])=>{const why=issue(s);return why?[{code:'tree-strike-unavailable',ruleId:source.id,message:why,source}]:[];};
 const apply=(state:Readonly<Combatant[]>,change:StateChange):Combatant[]=>{
  if(change.entityId!==actorId||change.source.id!==source.id)throw Error('Invalid tree Strike change');
  if(change.type==='tree.strike-debit'){
   if(issue(state))throw Error('Invalid tree Strike debit');
   return applyCombatActionDebit(state,planCombatActionDebit(state,actorId,1,1,'strike')!);
  }
  if(change.type!=='tree.strike'||!Array.isArray(change.data.dice))throw Error('Invalid tree Strike receipt');
  const result=settle(state,change.data.dice as number[]);
  if(result.amount!==change.data.amount||result.degree!==change.data.degree)throw Error('Tree Strike outcome differs');
  return result.state;
 };
 const ports:ResolverPorts<Combatant[]>={context:(_s,d,q)=>({actorId:q.actorId,targetIds:q.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{}}),validate:issues,effectSupport:issues,
  pay:()=>[{id:id+':debit',entityId:actorId,type:'tree.strike-debit',source,data:{}}],
  onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),mutate:apply,
  resolve:(state,_action,rng)=>{
   const b=bind(state,actorId,choice,g,true);if(!b)throw Error('Tree Strike source changed');
   const roll=dieRollerFromRandom(rng),dice:number[]=[];
   // Record the exact check and damage rolls; settle validates and replays them.
   const map=Math.max(0,b.actor.attacksThisTurn-1),turnId=weaponTurnId(b.actor,g.turnOwnerId,g.round);
   const die=(sides:number)=>{const n=roll(sides);dice.push(n);return n;};
   const bonus=getEffectiveAttackBonus(b.actor,b.weapon,b.target,map,{tileMap:g.tileMap,combatants:state,includeGuidance:true,weaponHistoryTurnId:turnId}).bonus;
   const ac=getEffectiveAC(b.target,b.actor,[...state],g.tileMap,{ranged:false}).ac;
   const check=rollStrikeCheck(b.actor,b.target.id,b.weapon,bonus,ac,die);
   if(check.degree==='success'||check.degree==='criticalSuccess')planStrikeDamage(b.actor,b.target,b.weapon,state,g.round,check.degree==='criticalSuccess',false,false,{mapOverride:map,weaponHistoryTurnId:turnId,tileMap:g.tileMap},die);
   else settleJinxedAttack(state,b.actor,check.degree,check.mode==='lower',id,die,g.turnOwnerId);
   const result=settle(state,dice);
   const change:StateChange={id:id+':strike',entityId:actorId,type:'tree.strike',source,data:{dice,amount:result.amount,degree:result.degree}};
   const event:RuleEvent={id:id+':tree-damage',type:'effect.outcome',transactionId:id,actorId,actionId:source.id,targetIds:[],data:{kind:'object-strike',treeId:choice.treeId,amount:result.amount,degree:result.degree}};
   return {changes:[change],events:[event],trace:[]};
  }};
 const resolver=new ActionResolver(registry,ports,COMBAT_RULESET_VERSION);
 if(!snapshot.pending&&!snapshot.receipts.some(r=>r.request.id===id)){const p=resolver.availability(snapshot,request);if(!p.allowed)return unsupported(p.issues.map(i=>i.message).join('; '));}
 return {kind:'native' as const,result:resolver.execute(snapshot,request,snapshot.revision,random)};
}
