import type {Combatant} from '../../../types/pf2e';
import type {RuleEvent,StateChange} from '../core/contracts';
import {templateDC} from '../core/creatureTemplate';
import {degreeLabel,rollFormula} from '../../pf2eRules';
import {compiledSpellAnswers,type SpellAnswer} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';
import {resolveRolledEffectSave} from '../combat/statistics';
import {removeCompiledEffect} from '../effects/compiledEffects';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {applyCombatDamage} from './combatDamage';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {expireCombatTemporaryHp,grantCombatTemporaryHp} from './combatTemporaryHp';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {applySavePenalties} from './savePenalties';

/** "Trigger The dweomercat is targeted by a spell or is within the area of a
 * spell as it's cast": before the spell does anything it gains what belongs to
 * the tradition of the spell. An enemy always spends its reaction on it. */
export const SPELL_ANSWER='creature.spell-answer';
const multipliers={criticalSuccess:0,success:.5,failure:1,criticalFailure:2} as const;
export type SpellTradition='arcane'|'divine'|'occult'|'primal';
const tradition=(v:unknown):v is SpellTradition=>v==='arcane'||v==='divine'||v==='occult'||v==='primal';
interface Clock {readonly encounter:{readonly id:string};readonly turnOwnerId:string;readonly nowSeconds?:number}
function ruleOf(c:Combatant|undefined,casterId:string):SpellAnswer|undefined{
 const rule=c&&compiledSpellAnswers.get(publishedRoot(c)??'');
 return rule&&c!.id!==casterId&&!c!.defeated&&c!.currentHp>0&&c!.abilities?.filter(a=>a.name===rule.name&&a.actions==='reaction').length===1&&combatReactionEligible(c!)?rule:undefined;
}
/** The effect of an earlier use is over as soon as it uses this again. */
function ended(c:Combatant,rule:SpellAnswer):Combatant{
 const groups=c.compiledEffects?.groups.filter(g=>g.sourceId===rule.sourceId)??[];
 const effects=groups.reduce((s,g)=>removeCompiledEffect(s!,g.id,c.id).state,c.compiledEffects);
 return expireCombatTemporaryHp({...c,conditions:c.conditions.filter(k=>k.applicationId!==rule.sourceId),...(groups.length?{compiledEffects:effects?.groups.length?effects:undefined}:{})},rule.sourceId);
}
function settle(state:readonly Combatant[],id:string,casterId:string,kind:SpellTradition,actorId:string,g:Clock,roll:DieRoller){
 const own=state.find(c=>c.id===actorId),caster=state.find(c=>c.id===casterId),rule=ruleOf(own,casterId);
 if(!own||!caster||!rule)throw Error('Unbound answer to a spell');
 const paid=state.map(c=>c.id===actorId?ended(spendCombatReaction(c),rule):c),rounds=rule.rounds;
 if(kind==='arcane'){
  const dc=templateDC(own.effectiveCreatureTemplate??'none',rule.arcane.dc),natural=roll(20),check=resolveRolledEffectSave(caster,rule.arcane.save,natural,dc,[],[],['arcane','force'],{damaging:true});
  const amount=Math.floor(rollFormula(rule.arcane.formula,roll).total*multipliers[check.degree]);
  const hurt=amount>0?applyCombatDamage(paid,{targetId:casterId,rawDamage:amount,damageType:rule.arcane.type,extra:{attackerId:actorId,magical:true,damageSource:{magical:true,ghostTouch:false,directEffectTraits:['arcane']},...(g.nowSeconds!==undefined?{nowSeconds:g.nowSeconds}:{})}},g.turnOwnerId,roll):undefined;
  return {rule,state:hurt?.state??paid,save:{natural,dc,total:check.rollTotal,degree:check.degree,saveType:rule.arcane.save},damage:hurt?.damage??0,gains:(hurt?.damage??0)+' '+rule.arcane.type+' damage to '+caster.name+' ('+degreeLabel(check.degree)+')'};
 }
 if(kind==='occult')return {rule,gains:'Invisible until it does something hostile',state:settleCombatConditionGrants(paid,actorId,[{name:'Invisible',value:1,sourceId:actorId,applicationId:rule.sourceId,durationRounds:rounds,expiresOnId:actorId,expiresAt:'start'}],undefined,false,g.nowSeconds)};
 if(kind==='primal')return {rule,gains:rule.primal+' temporary HP',state:paid.map(c=>c.id===actorId?grantCombatTemporaryHp(c,rule.primal,rule.sourceId,undefined,undefined,undefined,{kind:'turns',actorId,boundary:'start',remaining:rounds}):c)};
 return {rule,gains:'+'+rule.divine+' to skill checks',state:applySavePenalties(paid,[{kind:'modifier',selector:'skill checks',type:'status',value:rule.divine,until:{rounds}}],{id:rule.sourceId,kind:'creature',name:rule.name,origin:publishedRoot(own)!},{id,originId:actorId,recipientId:actorId,encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,...(g.nowSeconds!==undefined?{nowSeconds:g.nowSeconds}:{})})};
}
/** Whether a spell made it invisible. A new cast at it is refused earlier, as at anyone hidden. */
export const vanishedAtSpell=(c:Combatant):boolean=>{const rule=compiledSpellAnswers.get(publishedRoot(c)??'');return !!rule&&c.conditions.some(k=>k.name==='Invisible'&&k.applicationId===rule.sourceId);};
/** What the creatures a spell is about to reach do first, one after another. */
export function answerSpell(state:readonly Combatant[],cast:{id:string;casterId:string;tradition:unknown;targetIds:readonly string[]},g:Clock,roll:DieRoller):{changes:StateChange[];events:RuleEvent[]}{
 const changes:StateChange[]=[],events:RuleEvent[]=[];
 let working=[...state];
 if(tradition(cast.tradition))for(const targetId of cast.targetIds){
  const rule=ruleOf(working.find(c=>c.id===targetId),cast.casterId);
  if(!rule||working.find(c=>c.id===cast.casterId)?.defeated)continue;
  const id=cast.id+':spell-answer:'+targetId,dice:{sides:number;value:number}[]=[],r=settle(working,id,cast.casterId,cast.tradition,targetId,g,sides=>{const value=roll(sides);dice.push({sides,value});return value;});
  working=r.state;
  changes.push({id,type:SPELL_ANSWER,entityId:targetId,source:{id:rule.sourceId,kind:'creature',name:rule.name},data:{casterId:cast.casterId,tradition:cast.tradition,gains:r.gains,dice}});
  const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:id+suffix,type,transactionId:cast.id,actorId:targetId,actionId:rule.sourceId,targetIds:[cast.casterId],data});
  if('save' in r&&r.save)events.push(event(':save','check.degree',{...r.save,label:rule.name}),event(':damage','damage.after',{amount:r.damage,damageType:rule.arcane.type,label:rule.name}));
 }
 return {changes,events};
}
export function applySpellAnswer(state:readonly Combatant[],change:StateChange,g:Clock):Combatant[]{
 const {casterId,tradition:kind,dice,gains}=change.data;
 if(change.type!==SPELL_ANSWER||typeof casterId!=='string'||!tradition(kind)||!Array.isArray(dice))throw Error('Invalid answer to a spell');
 const tape=[...dice] as {sides:number;value:number}[],r=settle(state,change.id,casterId,kind,change.entityId,g,sides=>{const d=tape.shift();if(d?.sides!==sides)throw Error('Missing die of an answer to a spell');return checkedDie(()=>d.value,sides);});
 if(tape.length||r.rule.sourceId!==change.source.id||r.gains!==gains)throw Error('Answer to a spell differs from its receipt');
 return r.state;
}
