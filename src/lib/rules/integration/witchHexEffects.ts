import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import type {Combatant,ConditionInstance,ConditionName} from '../../../types/pf2e';
import {applyCombatHealing} from './combatHealing';
import {isLiving} from '../../spellEffects';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {cannotAct,hasCondition} from '../../combatEngine';
import {canOfferReaction} from '../../playerRules';
import {rollSpellDisruption} from './spellDisruption';
import {combatActionRestrictions} from './combatConditionProjection';
import {creatureDistanceFt} from '../combat/gridGeometry';

export type SustainedHexName='Clinging Ice'|'Stoke the Heart'|'Evil Eye';
export function sustainedHexCondition(name:SustainedHexName,value:number,casterId:string):ConditionInstance{
 return {name,value,refreshValue:'replace',sourceId:casterId,expiresOnId:casterId,expiresAt:'end',durationRounds:2,hexSustainRemaining:10,hexSustainedThisTurn:true};
}
export function lifeBoostCondition(rank:number,casterId:string):ConditionInstance{
 return {name:'Life Boost',value:2*rank,refreshValue:'replace',sourceId:casterId,durationRounds:4,expiresAt:'start'};
}
export function witchConditionValue(actor:Pick<Combatant,'conditions'>,name:ConditionName):number{
 return Math.max(0,...actor.conditions.filter(c=>c.name===name).map(c=>c.value??1));
}
/** This legacy clock is a declared sustain grant, not a list of spell names.
 * The bounded Witch adapter offers only uniquely identifiable source slots. */
function sustainReady(c:ConditionInstance,casterId:string):boolean{
 return c.sourceId===casterId&&c.expiresOnId===casterId&&c.expiresAt==='end'&&
  !c.hexSustainedThisTurn&&(c.hexSustainRemaining??0)>1&&c.durationRounds===1;
}
export function sustainHexChoices(state:readonly Combatant[],casterId:string){
 return state.flatMap(target=>{
  if(target.defeated)return [];
  const ready=target.conditions.filter(c=>sustainReady(c,casterId));
  return ready.filter(c=>ready.filter(k=>k.name===c.name).length===1)
    .map(c=>({targetId:target.id,targetName:target.name,name:c.name}));
 });
}
function refreshSustainedCondition(target:Combatant,casterId:string,name:ConditionName):Combatant{
 const ready=target.conditions.filter(c=>c.name===name&&sustainReady(c,casterId));
 if(ready.length!==1)return target;
 return {...target,conditions:target.conditions.map(k=>k===ready[0]?{...k,durationRounds:2,hexSustainedThisTurn:true}:k)};
}
export function planSustainHex(state:readonly Combatant[],casterId:string,turnOwnerId:string,targetId:string,name:ConditionName):Combatant[]|null{
 const caster=state.find(c=>c.id===casterId);
 if(!caster||turnOwnerId!==casterId||cannotAct(caster)||hasCondition(caster,'Confused')||hasCondition(caster,'Fleeing')||hasCondition(caster,'Raging')||
  combatActionRestrictions(caster,{id:'sustain',traits:['concentrate']}).length||
  !sustainHexChoices(state,casterId).some(c=>c.targetId===targetId&&c.name===name))return null;
 const debit=planCombatActionDebit(state,casterId,1,0,'basic:sustain');
 if(!debit)return null;
 return applyCombatActionDebit(state,debit).map(c=>c.id===targetId?refreshSustainedCondition(c,casterId,name):c);
}
/** Fast healing is an HP recovery effect, not a new cast. One highest value
 * per creature, before the target's start-of-turn duration tick. */
export function applyLifeBoostAtTurnStart(state:Combatant[],ids:readonly string[]):Combatant[]{
 let next=state;
 const healedPools=new Set<string>();
 for(const id of ids){
  const target=next.find(c=>c.id===id);
  if(!target||target.defeated||!isLiving(target))continue;
  const amount=witchConditionValue(target,'Life Boost');
  if(!amount)continue;
  const pool=target.companionKind==='eidolon'?target.masterCombatantId??id:id;
  if(healedPools.has(pool))continue;
  healedPools.add(pool);
  next=applyCombatHealing(next,id,amount).state;
 }
 return next;
}

function freeHexCaster(state:readonly Combatant[],casterId:string,turnOwnerId:string,name:string){
 const caster=state.find(c=>c.id===casterId);
 if(!caster||casterId!==turnOwnerId||caster.hexCastThisTurn||(caster.focusPointsCurrent??0)<1||
  cannotAct(caster)||hasCondition(caster,'Confused')||hasCondition(caster,'Fleeing'))return;
 const spell=caster.focusSpells?.find(s=>s.isFocus&&!s.isCantrip&&s.actions==='free'&&s.name.replace(/[’']/g,'').toLowerCase()===name);
 if(!spell||combatActionRestrictions(caster,{id:spell.id,traits:spell.traits??[]}).length||
  hasCondition(caster,'Raging')&&spell.traits?.includes('concentrate'))return;
 return {caster,spell};
}
export function planFreeWitchHex(state:readonly Combatant[],casterId:string,turnOwnerId:string,kind:'puppet'|'cackle',targetId:string,name:ConditionName|undefined,natural:number){
 const found=freeHexCaster(state,casterId,turnOwnerId,kind==='puppet'?'patrons puppet':'cackle');
 if(!found||!Number.isInteger(natural)||natural<1||natural>20)return null;
 const {caster,spell}=found;
 const target=state.find(c=>c.id===targetId);
 if(!target||target.defeated)return null;
 if(kind==='puppet'){
  if(!caster.witchPuppetWindow||target.masterCombatantId!==casterId||target.companionKind!=='familiar'||target.commandedThisTurn||cannotAct(target))return null;
 }else if(!name||!sustainHexChoices(state,casterId).some(c=>c.targetId===targetId&&c.name===name))return null;
 const disrupted=!rollSpellDisruption(caster,spell,()=>natural).success;
 const next=state.map(c=>{
  if(c.id===casterId)c={...c,focusPointsCurrent:(caster.focusPointsCurrent??0)-1,hexCastThisTurn:true,witchPuppetWindow:false};
  if(disrupted||c.id!==targetId)return c;
  if(kind==='puppet')return {...c,actionsRemaining:2,commandedThisTurn:true};
  return name?refreshSustainedCondition(c,casterId,name):c;
 });
 return {state:next,disrupted};
}

/** The reaction belongs to the witch, not the familiar. Its resistance is
 * applied to the triggering damage only, via the shared damage resolver. */
export function phaseFamiliarCandidate(state:readonly Combatant[],targetId:string){
 const familiar=state.find(c=>c.id===targetId);
 if(!familiar||familiar.defeated||familiar.companionKind!=='familiar')return;
 const caster=state.find(c=>c.id===familiar.masterCombatantId);
 if(!caster||!canOfferReaction(caster)||cannotAct(caster)||caster.hexCastThisTurn||(caster.focusPointsCurrent??0)<1||creatureDistanceFt(caster,familiar)>60)return;
 const spell=caster.focusSpells?.find(s=>s.name.toLowerCase()==='phase familiar'&&s.isFocus&&!s.isCantrip&&s.actions==='reaction');
 if(!spell||!combatReactionEligible(caster,{id:spell.id,traits:spell.traits??['manipulate']}))return;
 return {caster,spell,resistance:5+2*(Math.max(1,Math.ceil(caster.level/2))-1)};
}
export function planPhaseFamiliar(state:Combatant[],targetId:string,reactorId:string,natural:number){
 const candidate=phaseFamiliarCandidate(state,targetId);
 if(!candidate||candidate.caster.id!==reactorId||!Number.isInteger(natural)||natural<1||natural>20)return null;
 const disrupted=!rollSpellDisruption(candidate.caster,candidate.spell,()=>natural).success;
 return {state:state.map(c=>c.id===reactorId?{...spendCombatReaction(c),focusPointsCurrent:(c.focusPointsCurrent??0)-1,hexCastThisTurn:true}:c),resistance:disrupted?0:candidate.resistance,disrupted};
}

/** Evil Eye prevents Sickened from dropping below 1 only while a source
 * can actually see the recipient. The caller supplies authoritative vision. */
export function evilEyeSickenedFloor(state:readonly Combatant[],targetId:string,canSee:(caster:Combatant,target:Combatant)=>boolean):number{
 const target=state.find(c=>c.id===targetId);
 if(!target)return 0;
 return Number(target.conditions.some(k=>k.name==='Evil Eye'&&k.sourceId&&state.some(c=>c.id===k.sourceId&&!c.defeated&&!hasCondition(c,'Blinded')&&!hasCondition(c,'Unconscious')&&canSee(c,target))));
}
