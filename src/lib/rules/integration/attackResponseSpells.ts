import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {attackResponseSpellOf,type AttackResponseData} from '../../compendium/reactionSpells';
import {buildCastOptions} from '../spellcasting/castOptions';
import {planCastResources} from './spellCastResources';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {rollSpellDisruption,spellActionTraits,spellCastingIssue} from './spellDisruption';
import {resolveSpellDC,resolveSpellSave} from './spellChecks';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine,getStrikeVisibilityState} from '../combat/visibility';
import {combatLightsForState} from './wispAbilities';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {explicitConditionImmunity} from './creatureImmunity';
import {noteCast} from './recentCasts';

export const BEFORE_ATTACK_RESPONSE='before-attack-spell';
export const AFTER_ATTACK_RESPONSE='after-attack-spell';
export const ATTACK_RESPONSE_CAST='strike.attack-response-spell';
const prefix='reaction:attack-response:';
type ResponseKind=AttackResponseData['kind'];
const pendingKind=(e:RuleEvent):ResponseKind|undefined=>e.data.window===BEFORE_ATTACK_RESPONSE&&e.type==='check.before'?'before-ranged-attack':e.data.window===AFTER_ATTACK_RESPONSE&&e.type==='damage.after'?'after-blood-damage':undefined;
const canBleed=(c:Combatant)=>!explicitConditionImmunity(c,{name:'Persistent Damage',damageType:'bleed',damageFormula:'1'});
function offers(state:readonly Combatant[],e:RuleEvent,g:StrikeGeometry){
 const kind=pendingKind(e),attacker=state.find(c=>c.id===e.actorId),victim=state.find(c=>c.id===e.targetIds[0]),weapon=attacker?.weapons.find(w=>w.id===e.data.weaponId);
 if(!kind||!attacker||!victim||!weapon||attacker.defeated||!g.defensiveWindows||kind==='before-ranged-attack'&&!weapon.isRanged||kind==='after-blood-damage'&&(!(Number(e.data.amount)>0)||e.data.bloodDamage!==true||!canBleed(victim)))return [];
 return state.flatMap(caster=>{
  if(caster.side!=='pc'||caster.defeated||caster.currentHp<=0||caster.side===attacker.side||kind==='after-blood-damage'&&caster.id!==victim.id||!combatReactionEligible(caster))return [];
  return buildCastOptions(caster).flatMap(o=>{
   const source=attackResponseSpellOf(o.spell.publishedSpellSourceId),data=source?.data;
   if(!source||!data||kind!==data.kind||!o.usable||o.spell.actions!=='reaction'||creatureDistanceFt(caster,attacker)>data.rangeFt||checkCreatureLine(caster,attacker,g.tileMap,data.rangeFt).blocked||kind==='before-ranged-attack'&&getStrikeVisibilityState(caster,attacker,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones,false,false,g.nowSeconds).flatCheckDC>0)return [];
   const ranks=o.kind==='prepared'||o.kind==='spontaneous'?o.ranks.filter(r=>r.free>0).map(r=>r.rank):[o.defaultRank??o.spell.rank];
   return ranks.flatMap(rank=>{
    const plan=planCastResources(caster,{actorId:caster.id,optionKey:o.key,rank}),stat=caster.spellcasters?.[o.casterIndex];
    if(!stat||!data.ranks.some(r=>r.rank===rank)||!plan.ok||spellCastingIssue(caster,plan.spell,g.tileMap)||!combatReactionEligible(caster,{id:source.action.source.id,traits:spellActionTraits(plan.spell)}))return [];
    const actionId=prefix+JSON.stringify([source.action.source.id,o.key,rank]);
    return [{caster,attacker,weapon,source,data,plan,stat,rank,actionId}];
   });
  });
 });
}
export function attackResponseChoices(state:readonly Combatant[],e:RuleEvent,g:StrikeGeometry):ReactionChoice[]{
 return offers(state,e,g).map(o=>({id:JSON.stringify([e.id,o.caster.id,o.actionId]),eventId:e.id,reactorId:o.caster.id,actionId:o.actionId}));
}
export function attackResponseLabel(actionId:string){
 if(!actionId.startsWith(prefix))return;
 try{const [id,,rank]=JSON.parse(actionId.slice(prefix.length)),spell=attackResponseSpellOf(id);return spell&&spell.action.source.name+' (rank '+rank+') — reaction';}catch{return;}
}
function settle(state:readonly Combatant[],e:RuleEvent,reactorId:string,actionId:string,disruption:number,natural:number,g:StrikeGeometry){
 const o=offers(state,e,g).find(o=>o.caster.id===reactorId&&o.actionId===actionId);
 if(!o||![disruption,natural].every(v=>Number.isSafeInteger(v)&&v>=1&&v<=20))throw Error('Attack-response spell is not available');
 const {caster,attacker,weapon,source,data,plan,stat,rank}=o,traits=spellActionTraits(plan.spell),cast=rollSpellDisruption(caster,plan.spell,()=>disruption);
 let next=noteCast(state.map(c=>c.id===caster.id?{...spendCombatReaction(c,{id:source.action.source.id,traits}),...plan.resources}:c),caster.id);
 const dc=resolveSpellDC(caster,stat.spellDC,stat.ability,[],true).total;
 const degree=cast.success?resolveSpellSave(caster,attacker,plan.spell,'will',natural,dc).degree:undefined;
 if(!degree||degree==='criticalSuccess')return {state:next,source:source.action.source,degree,dc};
 const owned={sourceId:caster.id,applicationId:e.id+':'+caster.id+':'+source.action.source.id};
 if(data.kind==='before-ranged-attack'){
  const grants:ConditionInstance[]=[{name:'Off-Guard',...owned,durationRounds:1,expiresOnId:attacker.id,expiresAt:'start'}];
  if(degree!=='success')grants.push({name:'Reactive Attack Penalty',...owned,value:degree==='failure'?data.failurePenalty:data.criticalPenalty,weaponId:weapon.id,durationRounds:1,expiresOnId:attacker.id,expiresAt:'start'});
  next=settleCombatConditionGrants(next,attacker.id,grants);
 }else{
  const row=data.ranks.find(r=>r.rank===rank)!;
  if(canBleed(attacker)){
   next=settleCombatConditionGrants(next,attacker.id,[{name:'Persistent Damage',...owned,damageFormula:row.formula,damageType:'bleed',...(degree==='success'?{persistentMultiplier:.5 as const}:degree==='criticalFailure'?{persistentMultiplier:2 as const}:{})}]);
   if(degree!=='success'&&next.find(c=>c.id===attacker.id)?.conditions.some(c=>c.name==='Persistent Damage'&&c.applicationId===owned.applicationId)){
    next=settleCombatConditionGrants(next,attacker.id,['piercing','slashing'].map(type=>({name:'Persistent Damage Weakness',sourceId:caster.id,applicationId:owned.applicationId+':'+type,grantsWeakness:{type,value:data.weakness},expiresWithCondition:{name:'Persistent Damage',damageType:'bleed',...owned}})));
   }
  }
 }
 return {state:next,source:source.action.source,degree,dc};
}
export function attackResponseChange(state:readonly Combatant[],choice:ReactionChoice,e:RuleEvent,roll:(sides:number)=>number,g:StrikeGeometry):StateChange{
 const disruption=roll(20),natural=roll(20),r=settle(state,e,choice.reactorId,choice.actionId,disruption,natural,g);
 return {id:choice.id+':cast',type:ATTACK_RESPONSE_CAST,entityId:choice.reactorId,source:r.source,data:{event:JSON.parse(JSON.stringify(e)),actionId:choice.actionId,disruption,natural,degree:r.degree??'disrupted',dc:r.dc}};
}
export function applyAttackResponseChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry){
 const {event,actionId,disruption,natural,degree,dc}=change.data,e=event as unknown as RuleEvent;
 if(change.type!==ATTACK_RESPONSE_CAST||typeof actionId!=='string'||!e||change.id!==JSON.stringify([e.id,change.entityId,actionId])+':cast'||typeof disruption!=='number'||typeof natural!=='number')throw Error('Invalid attack-response receipt');
 const r=settle(state,e,change.entityId,actionId,disruption,natural,g);
 if(r.source.id!==change.source.id||(r.degree??'disrupted')!==degree||r.dc!==dc)throw Error('Attack response evidence mismatch');
 return r.state;
}
export function attackResponseModifiers(a:Combatant,weaponId:string,ranged:boolean){
 return ranged?a.conditions.filter(c=>c.name==='Reactive Attack Penalty'&&c.weaponId===weaponId).map(c=>({source:'Reaction spell',type:'status' as const,value:-(c.value??0)})):[];
}
