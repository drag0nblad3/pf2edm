import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {RandomSource,ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {strikeRangeIncrement,weaponReady,canOfferReaction} from '../../playerRules';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {compiledAllyCheckBonuses} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {isNear} from '../combat/gridGeometry';
import {dieRollerFromRandom} from '../resolution/checks';
import {planAttackAid} from './preparedAid';

/** Reactions that Aid an ally's attack just before it is rolled, with no
 * preparation. Fake Out (Guns & Gears gunslinger 2) brandishes a loaded
 * firearm or crossbow at a target in its first range increment; compiled
 * ally-check-bonus reactions (Quick Lesson) grant a flat bonus to an ally's attack. */
export const ATTACK_AID='strike.attack-aid';
export const ATTACK_AID_WINDOW='attack-aid';
export const FAKE_OUT='feats:Stydu9VtrhQZFZxt';
export const ALLY_CHECK_BONUS='reaction:ally-check-bonus';
const reaction={id:FAKE_OUT,traits:['gunslinger','visual']};

function allyBonusRule(aider:Combatant|undefined){
 const rule=aider?.side==='enemy'?compiledAllyCheckBonuses.get(publishedRoot(aider)??''):undefined;
 return rule&&aider!.abilities?.some(a=>a.name===rule.name&&a.actions==='reaction')?rule:undefined;
}
function brandished(aider:Combatant,target:Combatant,w:WeaponAttack){
 const range=strikeRangeIncrement(aider,w);
 return w.isRanged&&['firearm','crossbow'].includes(w.group)&&!w.jammed&&(w.reload===0||w.loaded!==false)&&weaponReady(aider,w)&&
  range!==undefined&&isNear(aider,target,range);
}
export function attackAidChoices(state:readonly Combatant[],e:RuleEvent):ReactionChoice[]{
 if(e.data.window!==ATTACK_AID_WINDOW)return [];
 const attacker=state.find(c=>c.id===e.actorId),target=state.find(c=>c.id===e.targetIds[0]);
 if(!attacker||!target)return [];
 const fakeOut=hasCondition(target,'Blinded')?[]:state.filter(r=>r.id!==attacker.id&&r.side===attacker.side&&r.side!==target.side&&!r.defeated&&r.currentHp>0&&ownsPublishedFeat(r,FAKE_OUT)&&
   canOfferReaction(r)&&!cannotAct(r)&&!hasCondition(r,'Confused')&&combatReactionEligible(r,reaction))
  .flatMap(r=>r.weapons.filter(w=>brandished(r,target,w)).map(w=>({id:JSON.stringify([e.id,r.id,FAKE_OUT,w.id]),eventId:e.id,reactorId:r.id,actionId:FAKE_OUT})));
 const lessons=hasCondition(attacker,'Deafened')?[]:state.flatMap(r=>{
  const rule=allyBonusRule(r);
  if(!rule||r.id===attacker.id||r.side!==attacker.side||r.side===target.side||r.defeated||r.currentHp<=0||cannotAct(r)||hasCondition(r,'Confused')||hasCondition(r,'Blinded')||!combatReactionEligible(r))return [];
  return [{id:JSON.stringify([e.id,r.id,ALLY_CHECK_BONUS,rule.sourceId]),eventId:e.id,reactorId:r.id,actionId:ALLY_CHECK_BONUS}];
 });
 return [...fakeOut,...lessons];
}
export function settleAttackAid(state:readonly Combatant[],choice:ReactionChoice,e:RuleEvent,random:RandomSource):{change:StateChange;event:RuleEvent}{
 const aider=state.find(c=>c.id===choice.reactorId)!,helped=state.find(c=>c.id===e.actorId)!;
 if(choice.actionId===ALLY_CHECK_BONUS){
  const rule=allyBonusRule(aider);
  if(!rule)throw Error('Unbound ally check bonus reaction');
  return {change:{id:choice.id+':aid',type:ATTACK_AID,entityId:aider.id,source:{id:rule.sourceId,kind:'creature',name:rule.name},data:{eventId:e.id,value:rule.bonus}},
   event:{id:choice.id+':check',type:'check.after',transactionId:e.transactionId,actorId:aider.id,actionId:ALLY_CHECK_BONUS,targetIds:[helped.id],...(e.instance?{instance:e.instance}:{}),
    data:{kind:'aid',value:rule.bonus,label:rule.name+' ↺'}}};
 }
 const weaponId=(JSON.parse(choice.id) as string[])[3];
 const weapon=aider.weapons.find(w=>w.id===weaponId)!,hurt=aider.conditions.some(c=>c.name==='Fake Out'&&c.vsId===e.targetIds[0]&&c.weaponId===weaponId);
 const aid=planAttackAid(state,aider,helped,weapon,hurt?[{source:'Fake Out',type:'circumstance',value:1}]:[],()=>dieRollerFromRandom(random)(20));
 return {change:{id:choice.id+':aid',type:ATTACK_AID,entityId:aider.id,source:{id:FAKE_OUT,kind:'feat',name:'Fake Out'},data:{eventId:e.id,value:aid.value}},
  event:{id:choice.id+':check',type:'check.after',transactionId:e.transactionId,actorId:aider.id,actionId:'basic:aid',targetIds:[helped.id],...(e.instance?{instance:e.instance}:{}),
   data:{kind:'aid',degree:aid.degree,value:aid.value,natural:aid.natural,detail:aid.detail,label:'Fake Out · Aid ↺'}}};
}
export function applyAttackAid(state:readonly Combatant[],change:StateChange):Combatant[]{
 const aider=state.find(c=>c.id===change.entityId),value=change.data.value;
 const rule=allyBonusRule(aider);
 if(rule&&change.source.id===rule.sourceId&&value===rule.bonus)return state.map(c=>c.id===aider!.id?spendCombatReaction(c):c);
 if(!aider||change.source.id!==FAKE_OUT||typeof value!=='number'||value<-1||value>4)throw Error('Invalid Aid receipt');
 return state.map(c=>c.id===aider.id?spendCombatReaction(c,reaction):c);
}
/** A hit with a firearm or crossbow is remembered until the shooter's next turn, for Fake Out's bonus. */
export const fakeOutMark=(attacker:Combatant,targetId:string,w:WeaponAttack)=>w.isRanged&&['firearm','crossbow'].includes(w.group)&&ownsPublishedFeat(attacker,FAKE_OUT)?
 {name:'Fake Out' as const,vsId:targetId,weaponId:w.id,sourceId:attacker.id,durationRounds:1,expiresOnId:attacker.id,expiresAt:'start' as const}:undefined;
