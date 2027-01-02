import type {Combatant,DegreeOfSuccess,SpellEntry} from '../../../types/pf2e';
import type {Json,RandomSource,ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import type {Countercast} from './preparedCounteractReaction';
import {equalJson} from '../core/predicates';
import {buildCastOptions} from '../spellcasting/castOptions';
import {planCastResources} from './spellCastResources';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {combatConditionCandidates} from './combatConditionModifiers';
import {stackModifiers} from '../resolution/modifiers';
import {checkedDie,dieRollerFromRandom,evaluateCheckDegree,type DieRoller} from '../resolution/checks';
import {counteract} from '../effects/counteract';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {getTargetVisibilityState} from '../combat/visibility';
import type {StrikeGeometry} from './atomicStrike';

/** Counterspell, Player Core: Prepared for the witch and wizard
 * (feats:EpBG4CFMNSZQx7vI), Spontaneous for the sorcerer (feats:deoHKUzpzT7iwWhL).
 * Trigger: a foe Casts a Spell you have prepared, or in your repertoire, and you can see its
 * manifestations. Expend a slot that could cast it,
 * then counteract the triggering spell with your spell attack modifier.
 * Counter Thought, psychic (feats:QKC9iiR4Epj1Lyc7), does the same to any spell
 * with the mental trait, for a slot that could cast some mental spell. */
export type CounteredSpell=Pick<SpellEntry,'name'|'rank'>&Partial<Pick<SpellEntry,'traits'>>;
export const COUNTER_THOUGHT_REACTION='reaction:counter-thought';
export const COUNTERSPELL='feats:EpBG4CFMNSZQx7vI';
export const COUNTERSPELL_REACTION='reaction:counterspell';
export const COUNTERSPELL_CHANGE='strike.counterspell';
export const COUNTERSPELL_SOURCE={kind:'feat' as const,id:COUNTERSPELL,name:'Counterspell'};
const norm=(s:string)=>s.trim().toLowerCase();
const spontaneous=(a:Combatant)=>acquiredClassFeat(a,'sorcerer','counterspell (spontaneous)',1)||acquiredClassFeat(a,'sorcerer','counterspell',1);
const mental=(s:{traits?:readonly string[]})=>!!s.traits?.some(t=>norm(t)==='mental');
const counterThought=(a:Combatant,spell:CounteredSpell)=>mental(spell)&&acquiredClassFeat(a,'psychic','counter thought',1);
const owns=(a:Combatant)=>spontaneous(a)||['wizard','witch'].some(c=>acquiredClassFeat(a,c,'counterspell (prepared)',1)||acquiredClassFeat(a,c,'counterspell',1));

/** The reaction this creature would counter the spell with. */
export const counterReaction=(a:Combatant|undefined)=>a&&!owns(a)?COUNTER_THOUGHT_REACTION:COUNTERSPELL_REACTION;
export interface CounterspellOption {reactorId:string;optionKey:string;rank:number}
/** The slot spent on the same spell; cantrips and bonded recall are not slots.
 * A preparation can do nothing else, so the highest goes. A repertoire slot
 * could cast anything: the lowest that matches the spell's rank, else the highest. */
function counterOption(a:Combatant,spell:CounteredSpell){
 if(!owns(a)){
  if(!counterThought(a,spell))return;
  const slots=buildCastOptions(a).filter(o=>o.kind==='spontaneous'&&o.usable&&mental(o.spell)).flatMap(o=>o.ranks.filter(r=>r.free>0).map(r=>({optionKey:o.key,rank:r.rank}))).sort((x,y)=>x.rank-y.rank);
  return slots.find(r=>r.rank>=spell.rank)??slots.at(-1);
 }
 const options=buildCastOptions(a).filter(o=>o.kind===(spontaneous(a)?'spontaneous':'prepared')&&o.usable&&!o.bondedRecall&&norm(o.spell.name)===norm(spell.name));
 const ranked=options.flatMap(o=>o.ranks.filter(r=>r.free>0).map(r=>({optionKey:o.key,rank:r.rank})));
 ranked.sort((x,y)=>y.rank-x.rank);
 return (spontaneous(a)?ranked.filter(r=>r.rank>=spell.rank).at(-1):undefined)??ranked[0];
}
/** Reactors who could counter this casting, in board order. */
export function counterspellOptions(state:readonly Combatant[],casterId:string,spell:CounteredSpell,g:Pick<StrikeGeometry,'encounter'|'tileMap'|'lightSources'|'darknessZones'>):CounterspellOption[]{
 const caster=state.find(c=>c.id===casterId);
 if(!caster||caster.defeated)return [];
 return state.flatMap(a=>{
  if(a.id===casterId||a.side==='enemy'===(caster.side==='enemy')||a.defeated||a.masterCombatantId||!owns(a)&&!counterThought(a,spell)||!combatReactionEligible(a))return [];
  if(getTargetVisibilityState(a,caster,g.encounter,g.tileMap,g.lightSources,g.darknessZones).state==='hidden')return [];
  const slot=counterOption(a,spell);
  return slot?[{reactorId:a.id,...slot}]:[];
 });
}
export interface CounterspellOutcome {reactorId:string;optionKey:string;rank:number;natural:number;total:number;degree:DegreeOfSuccess;counteracted:boolean}
export const ELABORATE_FLOURISH_PENALTY=-2;
/** Circumstance penalty to Recall Knowledge identification or Counterspell checks against an Elaborate Flourish cast. */
export const elaborateFlourishPenalty=(active:boolean):number=>active?ELABORATE_FLOURISH_PENALTY:0;
/** Expend the slot, pay the reaction and roll the counteract check. */
export function settleCounterspell(state:readonly Combatant[],option:CounterspellOption,spell:CounteredSpell,dc:number,roll:DieRoller,elaborateFlourish=false):{state:Combatant[];outcome:CounterspellOutcome}{
 const a=state.find(c=>c.id===option.reactorId);
 if(!a||!owns(a)&&!counterThought(a,spell))throw Error('Counterspell reactor unavailable');
 const slot=counterOption(a,spell);
 if(!slot||slot.optionKey!==option.optionKey||slot.rank!==option.rank)throw Error('Counterspell preparation changed');
 const plan=planCastResources(a,{actorId:a.id,optionKey:option.optionKey,rank:option.rank});
 if(!plan.ok||!plan.resources.spellcasters)throw Error('Counterspell slot unavailable');
 const sc=plan.resources.spellcasters[plan.option.casterIndex];
 if(!sc||!Number.isSafeInteger(sc.attackBonus)||!Number.isSafeInteger(dc)||!Number.isSafeInteger(spell.rank))throw Error('Counterspell statistic unavailable');
 const penalty=elaborateFlourish?[{source:'feats:pCVegyXxNibF4ulp',type:'circumstance' as const,value:ELABORATE_FLOURISH_PENALTY}]:[];
 const modifier=sc.attackBonus+stackModifiers([...combatConditionCandidates(a,'attack-spell',sc.ability).filter(m=>m.source!=='baned'),...penalty]).total;
 const natural=checkedDie(roll,20),total=natural+modifier,degree=evaluateCheckDegree(natural,total,dc);
 const result=counteract(option.rank,{kind:'spell',rank:spell.rank,dc},degree);
 const paid=spendCombatReaction({...a,spellcasters:plan.resources.spellcasters});
 return {state:state.map(c=>c.id===a.id?paid:c),outcome:{...option,natural,total,degree,counteracted:result.counteracted}};
}
const DEGREES:Record<DegreeOfSuccess,string>={criticalSuccess:'critical success',success:'success',failure:'failure',criticalFailure:'critical failure'};
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
/** What a hero may answer a creature's casting with, in the window every cast opens once it is paid for. */
export function counterspellChoices(state:readonly Combatant[],event:RuleEvent,cast:Countercast,g:StrikeGeometry):ReactionChoice[]{
 if(!cast.spell||g.defensiveWindows!==true||state.find(c=>c.id===event.actorId)?.side!=='enemy')return [];
 return counterspellOptions(state,event.actorId,cast.spell,g).map(({reactorId,rank})=>{
  const actionId=counterReaction(state.find(c=>c.id===reactorId));
  return {id:JSON.stringify([event.id,reactorId,actionId,rank]),eventId:event.id,reactorId,actionId};
 });
}
/** How it went, for the combat log. A good check may still fall short of the spell's rank. */
export const counterspellSummary=(spell:CounteredSpell,o:CounterspellOutcome)=>spell.name+': rolled '+o.total+', '+DEGREES[o.degree]+(o.counteracted?'. The spell is lost.':o.degree==='success'||o.degree==='criticalSuccess'?', but a rank '+o.rank+' slot is too weak to stop it.':'. The spell goes ahead.');
export const isCounterspell=(actionId:string)=>actionId===COUNTERSPELL_REACTION||actionId===COUNTER_THOUGHT_REACTION;
/** A casting nobody can be asked about would take the reaction away unseen. */
export const counterspellUnasked=(state:readonly Combatant[],casterId:string,spell:CounteredSpell,g:StrikeGeometry)=>g.defensiveWindows!==true&&counterspellOptions(state,casterId,spell,g).length>0;
export function beginCounterspell(state:readonly Combatant[],choice:ReactionChoice,event:RuleEvent,cast:Countercast,g:StrikeGeometry,random:RandomSource){
 const option=counterspellOptions(state,event.actorId,cast.spell!,g).find(o=>o.reactorId===choice.reactorId);
 if(!option||!counterspellChoices(state,event,cast,g).some(o=>o.id===choice.id))throw Error('Unbound Counterspell choice');
 const {outcome}=settleCounterspell(state,option,cast.spell!,cast.dc,dieRollerFromRandom(random)),{natural,total,degree,counteracted}=outcome;
 const change:StateChange={id:event.transactionId+':counterspell:'+choice.reactorId,entityId:choice.reactorId,type:COUNTERSPELL_CHANGE,source:COUNTERSPELL_SOURCE,data:{spell:json(cast.spell),dc:cast.dc,outcome:json(outcome)}};
 const check:RuleEvent={id:change.id+':check',type:'check.after',transactionId:event.transactionId,actorId:choice.reactorId,actionId:choice.actionId,targetIds:[event.actorId],parentEventId:event.id,data:{kind:'counteract',natural,total,dc:cast.dc,degree,counteracted,summary:counterspellSummary(cast.spell!,outcome)}};
 return {status:'finished' as const,changes:[change],events:[check],trace:[],disruptsTrigger:counteracted};
}
/** Settle a recorded Counterspell: the slot, the reaction and the check are worked out again from its die. */
export function applyCounterspellChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const spell=change.data.spell as unknown as CounteredSpell,dc=change.data.dc,o=change.data.outcome as unknown as CounterspellOutcome;
 if(change.type!==COUNTERSPELL_CHANGE||change.source.id!==COUNTERSPELL_SOURCE.id||!spell||typeof dc!=='number'||!o||o.reactorId!==change.entityId||typeof o.natural!=='number')throw Error('Invalid counterspell receipt');
 const replay=settleCounterspell(state,{reactorId:o.reactorId,optionKey:o.optionKey,rank:o.rank},spell,dc,()=>o.natural);
 if(!equalJson(json(replay.outcome),change.data.outcome!))throw Error('Counterspell evidence mismatch');
 return replay.state;
}
