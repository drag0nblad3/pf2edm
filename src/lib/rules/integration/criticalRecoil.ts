import type {Combatant,ConditionName,WeaponAttack} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import {compiledContactSaves,compiledCriticalRecoils,compiledCriticalVulnerabilities} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';
import {templateDC} from '../core/creatureTemplate';
import {resolveRolledEffectSave} from '../combat/statistics';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {isNear} from '../combat/gridGeometry';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {applyCombatDamage} from './combatDamage';

/** "Trigger The dragon is critically hit by a melee weapon without reach or an
 * unarmed attack that deals slashing or piercing damage": coral shoots from the
 * wound at the attacker, who attempts a basic save. An enemy always uses it.
 * With `always` it takes no reaction and answers every hit by an adjacent
 * attacker, the one that kills it included. */
export const CRITICAL_RECOIL='strike.critical-recoil';
export const CRITICAL_VULNERABILITY='strike.critical-vulnerability';
export const CONTACT_SAVE='strike.contact-save';
const multipliers={criticalSuccess:0,success:.5,failure:1,criticalFailure:2} as const;
const trait=(w:WeaponAttack,name:string)=>w.traits.some(t=>t.trim().toLowerCase().split(/[\s-]/)[0]===name);
function plan(state:readonly Combatant[],attackerId:string,defenderId:string,weaponId:string){
 const attacker=state.find(c=>c.id===attackerId),defender=state.find(c=>c.id===defenderId),weapon=attacker?.weapons.find(w=>w.id===weaponId);
 const rule=defender?.side==='enemy'?compiledCriticalRecoils.get(defender.monsterSaveRoot?.parentId??''):undefined;
 if(!attacker||!defender||!weapon||!rule||attacker.defeated||attacker.side===defender.side)return;
 const dc=templateDC(defender.effectiveCreatureTemplate??'none',rule.dc),named=defender.abilities?.filter(a=>a.name===rule.name&&(rule.always?a.type==='passive':a.actions==='reaction')).length===1;
 if(rule.always)return named&&isNear(attacker,defender,5)?{attacker,defender,rule,dc}:undefined;
 if(!named||defender.defeated||defender.currentHp<=0||weapon.isRanged||
  !trait(weapon,'unarmed')&&trait(weapon,'reach')||!combatReactionEligible(defender))return;
 return {attacker,defender,rule,dc};
}
function settle(state:readonly Combatant[],ids:{attacker:string;defender:string;weapon:string},turnOwnerId:string,roll:DieRoller){
 const p=plan(state,ids.attacker,ids.defender,ids.weapon);
 if(!p)throw Error('Unbound critical recoil');
 const natural=roll(20),check=resolveRolledEffectSave(p.attacker,p.rule.save,natural,p.dc,[],[],p.defender.traits,{damaging:true});
 const amount=Math.floor(rollReviewedFormula(p.rule.formula,roll)*multipliers[check.degree]),paid=p.rule.always?[...state]:state.map(c=>c.id===p.defender.id?spendCombatReaction(c):c);
 const hurt=amount>0?applyCombatDamage(paid,{targetId:p.attacker.id,rawDamage:amount,damageType:p.rule.type,extra:{attackerId:p.defender.id,...(check.degree==='criticalFailure'&&p.rule.persistent?{persistent:[{...p.rule.persistent}]}:{})}} as Parameters<typeof applyCombatDamage>[1],turnOwnerId,roll):undefined;
 return {...p,natural,check,amount:hurt?.damage??0,state:hurt?.state??paid};
}
export function applyCriticalRecoil(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data;
 if(change.type!==CRITICAL_RECOIL||typeof d.attackerId!=='string'||typeof d.weaponId!=='string'||typeof d.turnOwnerId!=='string'||!Array.isArray(d.dice))throw Error('Invalid critical recoil receipt');
 const tape=[...d.dice] as number[],r=settle(state,{attacker:d.attackerId,defender:change.entityId,weapon:d.weaponId},d.turnOwnerId,sides=>{const n=tape.shift();if(!Number.isSafeInteger(n)||n!<1||n!>sides)throw Error('Invalid critical recoil die');return n!;});
 if(tape.length||r.rule.sourceId!==change.source.id||r.check.degree!==d.degree)throw Error('Critical recoil differs from its receipt');
 return r.state;
}
/** After the hit has settled. `dealt` are the damage types it dealt. */
export function settleCriticalRecoil(state:readonly Combatant[],instance:ActionInstance,defenderId:string,weaponId:string,dealt:readonly string[],critical:boolean,turnOwnerId:string,random:RandomSource){
 const p=plan(state,instance.actorId,defenderId,weaponId);
 if(!p||!critical&&!p.rule.always||!dealt.some(t=>p.rule.trigger.includes(t)))return {state:[...state],changes:[] as StateChange[],events:[] as RuleEvent[]};
 const dice:number[]=[],live=dieRollerFromRandom(random),before=p.attacker.currentHp,r=settle(state,{attacker:instance.actorId,defender:defenderId,weapon:weaponId},turnOwnerId,sides=>{const n=live(sides);dice.push(n);return n;});
 const source={id:p.rule.sourceId,kind:'creature' as const,name:p.rule.name},id=instance.id+':critical-recoil';
 const change:StateChange={id,type:CRITICAL_RECOIL,entityId:defenderId,source,data:{attackerId:instance.actorId,weaponId,turnOwnerId,dice,degree:r.check.degree}};
 const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:id+suffix,type,transactionId:instance.rootId,actorId:defenderId,actionId:source.id,targetIds:[instance.actorId],data});
 return {state:r.state,changes:[change],events:[event(':save','check.degree',{natural:r.natural,dc:r.dc,total:r.check.total,degree:r.check.degree,saveType:p.rule.save}),
  event(':damage','damage.after',{amount:r.amount,hpLost:Math.max(0,before-(r.state.find(c=>c.id===instance.actorId)?.currentHp??0)),damageType:p.rule.type})]};
}
/** A critical hit damages the construct's controls, raising its condition value up to the printed cap. */
function vulnerabilityRule(defender:Combatant|undefined){
 const rule=defender?.side==='enemy'?compiledCriticalVulnerabilities.get(publishedRoot(defender)??''):undefined;
 return rule&&!defender!.defeated&&defender!.currentHp>0&&defender!.abilities?.some(a=>a.name===rule.name&&a.type==='passive')?rule:undefined;
}
export function applyCriticalVulnerability(state:readonly Combatant[],change:StateChange):Combatant[]{
 const defender=state.find(c=>c.id===change.entityId),rule=vulnerabilityRule(defender);
 if(change.type!==CRITICAL_VULNERABILITY||!defender||!rule||change.source.id!==rule.sourceId||change.data.condition!==rule.condition)throw Error('Invalid critical vulnerability receipt');
 const prior=defender.conditions.find(c=>c.name===rule.condition&&c.sourceId===rule.sourceId)?.value??0;
 const next=Math.min(rule.max,prior+rule.value);
 if(change.data.value!==next)throw Error('Critical vulnerability differs from its receipt');
 return settleCombatConditionGrants(state,defender.id,[{name:rule.condition as ConditionName,value:next,sourceId:rule.sourceId}]);
}
export function settleCriticalVulnerability(state:readonly Combatant[],instance:ActionInstance,defenderId:string,critical:boolean){
 if(!critical)return {state:[...state],changes:[] as StateChange[],events:[] as RuleEvent[]};
 const defender=state.find(c=>c.id===defenderId),rule=vulnerabilityRule(defender);
 if(!defender||!rule)return {state:[...state],changes:[] as StateChange[],events:[] as RuleEvent[]};
 const prior=defender.conditions.find(c=>c.name===rule.condition&&c.sourceId===rule.sourceId)?.value??0;
 const next=Math.min(rule.max,prior+rule.value);
 if(next<=prior)return {state:[...state],changes:[] as StateChange[],events:[] as RuleEvent[]};
 const source={id:rule.sourceId,kind:'creature' as const,name:rule.name},id=instance.id+':critical-vulnerability';
 const change:StateChange={id,type:CRITICAL_VULNERABILITY,entityId:defenderId,source,data:{condition:rule.condition,value:next}};
 const event:RuleEvent={id:id+':condition',type:'condition.apply',transactionId:instance.rootId,actorId:instance.actorId,actionId:source.id,targetIds:[defenderId],data:{condition:rule.condition,value:next}};
 return {state:applyCriticalVulnerability(state,change),changes:[change],events:[event]};
}
/** Contact (including an unarmed melee Strike) forces a save or imposes a condition. */
const isLiving=(c:Combatant)=>!c.traits?.some(t=>['undead','construct'].includes(t.toLowerCase()));
function contactRule(actor:Combatant|undefined){
 const rule=actor?.side==='enemy'?compiledContactSaves.get(publishedRoot(actor)??''):undefined;
 return rule&&actor!.abilities?.some(a=>a.name===rule.name&&a.type==='passive')?rule:undefined;
}
export function applyContactSave(state:readonly Combatant[],change:StateChange):Combatant[]{
 const {ownerId,condition,value,degree}=change.data,owner=state.find(c=>c.id===ownerId),target=state.find(c=>c.id===change.entityId),rule=contactRule(owner);
 if(change.type!==CONTACT_SAVE||!owner||!target||!rule||change.source.id!==rule.sourceId||condition!==rule.condition||value!==rule.value)throw Error('Invalid contact save receipt');
 if(degree!=='failure'&&degree!=='criticalFailure')return [...state];
 return settleCombatConditionGrants(state,target.id,[{name:rule.condition as ConditionName,value:rule.value,sourceId:rule.sourceId}]);
}
export function settleContactSave(state:readonly Combatant[],instance:ActionInstance,defenderId:string,weaponId:string,random:RandomSource){
 const attacker=state.find(c=>c.id===instance.actorId),defender=state.find(c=>c.id===defenderId),weapon=attacker?.weapons.find(w=>w.id===weaponId);
 if(!attacker||!defender||!weapon||weapon.isRanged||!trait(weapon,'unarmed')||attacker.side===defender.side)return {state:[...state],changes:[] as StateChange[],events:[] as RuleEvent[]};
 const pairs:[Combatant,Combatant][]=[[defender,attacker],[attacker,defender]];
 let working=[...state];
 const changes:StateChange[]=[],events:RuleEvent[]=[],roll=dieRollerFromRandom(random);
 for(const [owner,victim] of pairs){
  const rule=contactRule(owner);
  if(!rule||victim.defeated||victim.currentHp<=0||(rule.livingOnly&&!isLiving(victim)))continue;
  const dc=templateDC(owner.effectiveCreatureTemplate??'none',rule.dc),natural=roll(20);
  const check=resolveRolledEffectSave(victim,rule.save,natural,dc,[],[],owner.traits,{});
  const source={id:rule.sourceId,kind:'creature' as const,name:rule.name},id=instance.id+':contact-save:'+owner.id;
  const change:StateChange={id,type:CONTACT_SAVE,entityId:victim.id,source,data:{ownerId:owner.id,condition:rule.condition,value:rule.value,degree:check.degree}};
  working=applyContactSave(working,change);
  changes.push(change);
  events.push({id:id+':save',type:'check.degree',transactionId:instance.rootId,actorId:victim.id,actionId:source.id,targetIds:[victim.id],data:{natural,dc,total:check.rollTotal,degree:check.degree,saveType:rule.save}});
 }
 return {state:working,changes,events};
}
