import type {Combatant} from '../../../types/pf2e';
import type {ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import {canQuickTemper,canSecondWind,elementalRageChoices,recordedDragonRageType,superstitionRageHealing} from '../../playerBarbarianRules';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {ONCE_A_RAGE} from '../combat/levelSixClassFeats';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {rageInstinctText} from './dedicationCombatEffects';
import {applyCombatConditionGrants} from './combatConditionGrants';
import {applyCombatDamage} from './combatDamage';
import {applyCombatHealing} from './combatHealing';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';

/** Rage (Player Core 2). Every way into a rage uses enterRage: the action,
 * Quick-Tempered as initiative is rolled, and the Wounded Rage reaction. */
export const RAGE='class-features:WZUCvxqbigXos1L9',QUICK_TEMPERED='quick-tempered';
export const WOUNDED_RAGE='feats:CLKlavik0540j5bl',WOUNDED_RAGE_WINDOW='wounded-rage',WOUNDED_RAGE_CHANGE='strike.wounded-rage';
type Rager=Pick<Combatant,'conditions'|'level'|'className'|'feats'|'side'>&Partial<Pick<Combatant,'playerSubclass'|'playerSpecials'|'rageTempCooldown'>>;
export interface RageOption {key:string;label:string;mode:NonNullable<Combatant['rageDamageMode']>;type?:string;secondWind?:true}
const WIND='+second-wind';
/** What the player decides as a rage begins: the instinct's kind of damage,
 * and whether to use Second Wind for its temporary Hit Points. */
export function rageOptions(actor:Rager):RageOption[]{
 const instinct=rageInstinctText(actor),elements=elementalRageChoices(actor),dragon=recordedDragonRageType(instinct);
 const kinds:RageOption[]=elements.length?elements.map(type=>({key:'elemental:'+type,label:'Rage: '+type+' damage',mode:'elemental',type})):[
  {key:'normal',label:'Rage: your weapon\'s damage type',mode:'normal'},
  ...(/spirit instinct/i.test(instinct)?[{key:'spirit',label:'Spirit Rage: spirit damage, ghost touch',mode:'spirit' as const}]:[]),
  ...(dragon?[{key:'dragon:'+dragon,label:'Draconic Rage: '+dragon+' damage',mode:'dragon' as const,type:dragon}]:[]),
  ...(/ligneous instinct/i.test(instinct)?[{key:'wooden',label:'Wooden Rage: more damage, Speed 10 feet lower',mode:'wooden' as const}]:[]),
  ...(/decay instinct/i.test(instinct)?[{key:'rotting',label:'Rotting Rage: more damage, as poison; you take damage at the end of each of your turns',mode:'rotting' as const,type:'poison'}]:[]),
 ];
 return kinds.flatMap(o=>canSecondWind(actor)?[{...o,label:o.label+' (no temporary Hit Points)'},{...o,key:o.key+WIND,label:o.label+' (Second Wind: temporary Hit Points, Fatigued afterward)',secondWind:true as const}]:[o]);
}
export function rageIssue(actor:Combatant):string|undefined{
 if(actor.side!=='pc'||actor.masterCombatantId||!(actor.className?.trim().toLowerCase()==='barbarian'||actor.feats?.some(f=>f.name.trim().toLowerCase()==='rage')))return 'You cannot Rage';
 if(actor.defeated||cannotAct(actor))return 'You cannot act';
 if(hasCondition(actor,'Raging'))return 'You are already raging';
 if(hasCondition(actor,'Fatigued'))return 'You are Fatigued';
}
/** A new rage: what could be used once in the last one is ready again, and a trait lent to the animal's attack is gone. */
function freshRage(a:Combatant):Combatant{
 const old=a.sourceScopedEffects?.filter(e=>e.ownerId===a.id&&e.option?.split(':')[0]===ONCE_A_RAGE)??[];
 if(!old.length)return a;
 const lent=old.flatMap(e=>e.option!.split(':')[1]??[]);
 return {...a,sourceScopedEffects:a.sourceScopedEffects!.filter(e=>!old.includes(e)),
  ...(lent.length?{weapons:a.weapons.map(w=>w.bestialRageAttack?{...w,traits:w.traits.filter(t=>!lent.includes(t))}:w)}:{})};
}
export function enterRage(state:readonly Combatant[],actorId:string,key:string|undefined,nowSeconds?:number):{state:Combatant[];detail:string}{
 const actor=state.find(c=>c.id===actorId),option=actor&&rageOptions(actor).find(o=>o.key===key);
 if(!actor||!option||rageIssue(actor))throw Error('Rage unavailable');
 const temporary=(actor.rageTempCooldown??0)>0&&!option.secondWind?0:Math.max(0,actor.level+(actor.conMod??0));
 const healing=superstitionRageHealing(actor,temporary),raging={name:'Raging' as const,durationRounds:10,expiresAt:'start' as const};
 const healed=healing>0?applyCombatHealing([...state],actorId,healing).state:state;
 return {state:healed.map(before=>{
  if(before.id!==actorId)return before;
  const c=freshRage(before);
  const granted=applyCombatConditionGrants(c,[raging],undefined,undefined,false,nowSeconds);
  const next=temporary>0&&temporary>=c.tempHp?{...grantCombatTemporaryHp(granted,temporary,'rage:'+c.id,true,{name:raging.name}),rageTempHp:true}:granted;
  return {...next,rageDamageMode:option.mode,rageDamageType:option.type,rageSecondWind:!!option.secondWind,superstitionHealCooldown:healing>0?100:c.superstitionHealCooldown};
 }),detail:option.label.replace(/ \(.*\)$/,'')+'; '+temporary+' temporary HP.'+(healing?' Superstitious Resilience heals '+healing+' HP.':'')};
}
/** The rages a character sheet can enter as initiative is rolled. */
export function quickTemperedOptions(pc:{className?:string;level:number;feats?:readonly unknown[];subclass?:string;specials?:readonly string[]}){
 if(pc.className?.trim().toLowerCase()!=='barbarian')return [];
 return rageOptions({side:'pc',conditions:[],level:pc.level,className:pc.className,feats:pc.feats as Combatant['feats'],playerSubclass:pc.subclass,playerSpecials:pc.specials&&[...pc.specials]}).map(o=>({id:o.key,label:o.label}));
}
/** Quick-Tempered: Rage as a free action when initiative is rolled, unless
 * Encumbered or in heavy armor. */
export function quickTemperedRage(state:readonly Combatant[],actorId:string,key:string,nowSeconds?:number):{state:Combatant[];detail:string}|undefined{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||actor.className?.trim().toLowerCase()!=='barbarian'||!canQuickTemper(actor.heavyArmor===true&&ownsPublishedFeat(actor,'feats:FGtiEx0yYHu16mN1',['Class'])?false:actor.heavyArmor,actor.conditions)||rageIssue(actor)||!rageOptions(actor).some(o=>o.key===key))return;
 return enterRage(state,actorId,key,nowSeconds);
}
/** Rotting Rage: the flesh decays at the end of each of the barbarian's turns.
 * Nothing reduces or avoids this damage, so it carries no damage type. */
export function settleRottingRage(state:Combatant[],endingIds:ReadonlySet<string>):Combatant[]{
 return state.reduce((next,c)=>{
  if(!endingIds.has(c.id)||c.defeated||c.rageDamageMode!=='rotting'||!hasCondition(c,'Raging')||rageIssue({...c,conditions:[]}))return next;
  const amount=c.level>=15?10:c.level>=7?5:1;
  return applyCombatDamage(next,{targetId:c.id,rawDamage:amount,damageType:'untyped',isCrit:false},c.id,()=>1,undefined,true).state;
 },state);
}
/** Wounded Rage (feats:CLKlavik0540j5bl): a reaction to taking damage. Offered
 * after a Strike's damage; other sources of damage do not open the window. */
const reaction={id:WOUNDED_RAGE,traits:['barbarian'],reaction:true};
export function woundedRageChoices(state:readonly Combatant[],e:RuleEvent):ReactionChoice[]{
 const actor=state.find(c=>c.id===e.targetIds[0]);
 if(e.type!=='damage.after'||e.data.window!==WOUNDED_RAGE_WINDOW||!(Number(e.data.amount)>0)||!actor||actor.currentHp<=0||rageIssue(actor)||
  !acquiredClassFeat(actor,'barbarian','wounded rage',4)||!combatReactionEligible(actor,reaction))return [];
 return rageOptions(actor).map(o=>({id:JSON.stringify([e.id,actor.id,WOUNDED_RAGE,o.key]),eventId:e.id,reactorId:actor.id,actionId:WOUNDED_RAGE}));
}
export const woundedRageLabel=(actor:Combatant|undefined,choiceId:string)=>{
 const key=(JSON.parse(choiceId) as string[])[3];
 return 'Wounded Rage: '+(actor&&rageOptions(actor).find(o=>o.key===key)?.label.replace(/^Rage: /,'')||'Rage');
};
export function woundedRageChange(choice:ReactionChoice):StateChange{
 return {id:choice.id+':rage',type:WOUNDED_RAGE_CHANGE,entityId:choice.reactorId,source:{id:WOUNDED_RAGE,kind:'feat',name:'Wounded Rage'},data:{option:(JSON.parse(choice.id) as string[])[3]}};
}
export function applyWoundedRage(state:readonly Combatant[],change:StateChange,nowSeconds?:number):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId);
 if(!actor||typeof change.data.option!=='string'||!acquiredClassFeat(actor,'barbarian','wounded rage',4))throw Error('Wounded Rage unavailable');
 return enterRage(state.map(c=>c.id===actor.id?spendCombatReaction(c,reaction):c),actor.id,change.data.option,nowSeconds).state;
}
