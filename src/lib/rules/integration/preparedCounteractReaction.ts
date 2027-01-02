import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import type {CounteredSpell} from './counterspell';
import {publishedPreparedSpellFacts,isDniMonsterAbility} from '../../monsterSpells';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import {ENEMY_SAVE_PREPARED_PREFIX} from './publishedEnemySaveSpells';
import {abilityResourceIssue,spendAbilityResource,type AbilityFrequency} from './abilityResources';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {checkedDie,dieRollerFromRandom,evaluateCheckDegree} from '../resolution/checks';
import {counteract,validCounteractTarget} from '../effects/counteract';
import {combatConditionCandidates} from './combatConditionModifiers';
import {stackModifiers} from '../resolution/modifiers';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';

const root='pathfinder-npc-core:SK7BA4K7ALWtfNBe';
const text="Trigger A creature Casts a Spell with the teleportation trait or as a reaction\nEffect The watchmage expends a spell slot of the same rank or higher as the trigger creature's spell and attempts to counteract the triggering spell (counteract modifier [[/r 1d20+11 #Counteract]]{+11}).";
const source={id:root+'/item:6sz1UfpfaZl4UW3Z',kind:'creature' as const,name:'Counter Escape'};
export const PREPARED_COUNTERACT='reaction:prepared-counteract';
export const PREPARED_COUNTERACT_CHANGE='spell.prepared-counteract';
/** `spell` is what the casting is known by, for a Counterspell against that same spell. */
export type Countercast={rank:number;dc:number;traits:readonly string[];actions:SpellEntry['actions'];spell?:CounteredSpell};
const clock=(g:StrikeGeometry)=>({encounterId:g.encounter.id,round:g.round,nowSeconds:g.nowSeconds});
function options(state:readonly Combatant[],casterId:string,cast:Countercast,g:StrikeGeometry){
 if(!(cast.actions==='reaction'||cast.traits.includes('teleportation'))||!validCounteractTarget({kind:'spell',rank:cast.rank,dc:cast.dc}))return [];
 const caster=state.find(c=>c.id===casterId);
 if(!caster)return [];
 return state.flatMap(a=>{
  const placement=ownedEnemyPlacement(a,g.encounter);
  const ability=a.abilities?.filter(v=>v.name===source.name);
  if(a.side!=='enemy'||caster.side==='enemy'||placement?.compendiumId!==root||a.monsterSaveRoot?.parentId!==root||a.monsterSaveRoot?.actorId!==a.id||a.monsterSaveRoot?.placementId!==placement.id||a.monsterSaveRoot?.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||a.defeated||a.currentHp<=0||!combatReactionEligible(a,{id:PREPARED_COUNTERACT,traits:['arcane']})||
    ability?.length!==1||ability[0].actions!=='reaction'||ability[0].description!=='Published rule (manual unless separately automated): '+text||isDniMonsterAbility(root,ability[0])||
    lookupCreature(root)?.abilities.filter(v=>v.name===source.name&&v.action==='reaction'&&v.text===text).length!==1||
    checkCreatureLine(a,caster,g.tileMap).blocked||getTargetVisibilityState(a,caster,g.encounter,g.tileMap,g.lightSources,g.darknessZones).state==='hidden')return [];
  // Minimum sufficient rank; prefer a slot without an active ordinary cast.
  const slots=publishedPreparedSpellFacts(root).filter(f=>f.rank>=cast.rank&&f.dailyUses&&a.abilities?.some(v=>v.name===f.name))
   .map(f=>({name:f.name,rank:f.rank,key:ENEMY_SAVE_PREPARED_PREFIX+JSON.stringify([placement.id,f.name]),policy:{kind:'scope',scope:'day',limit:f.dailyUses!} as AbilityFrequency,active:a.abilities?.some(v=>v.name===f.name&&v.type==='spell')===true}))
   .filter(f=>!abilityResourceIssue(a.abilityResources,a.id,f.key,f.policy,clock(g))).sort((x,y)=>x.rank-y.rank||Number(x.active)-Number(y.active)||x.name.localeCompare(y.name));
  return slots.length?[{actor:a,slot:slots[0]}]:[];
 });
}
export function preparedCounteractChoices(state:readonly Combatant[],event:RuleEvent,cast:Countercast,g:StrikeGeometry):ReactionChoice[]{
 return options(state,event.actorId,cast,g).map(o=>({id:JSON.stringify([event.id,o.actor.id,PREPARED_COUNTERACT,o.slot.key]),eventId:event.id,reactorId:o.actor.id,actionId:PREPARED_COUNTERACT}));
}
function settlement(state:readonly Combatant[],casterId:string,reactorId:string,cast:Countercast,g:StrikeGeometry,natural:number){
 const selected=options(state,casterId,cast,g).find(o=>o.actor.id===reactorId);
 if(!selected||!Number.isSafeInteger(natural)||natural<1||natural>20)throw Error('Invalid prepared counteract reaction');
 const {actor,slot}=selected,modifier=11+(actor.effectiveCreatureTemplate==='elite'?2:actor.effectiveCreatureTemplate==='weak'?-2:0)+stackModifiers(combatConditionCandidates(actor,'attack-spell','int').filter(m=>m.source!=='baned')).total;
 const total=natural+modifier,degree=evaluateCheckDegree(natural,total,cast.dc);
 const result=counteract(slot.rank,{kind:'spell',rank:cast.rank,dc:cast.dc},degree);
 const paid=spendCombatReaction({...actor,abilityResources:spendAbilityResource(actor.abilityResources,actor.id,slot.key,slot.policy,clock(g))},{id:PREPARED_COUNTERACT,traits:['arcane']});
 return {paid,data:{slotKey:slot.key,natural,total,degree,counteracted:result.counteracted,rank:slot.rank}};
}
export function beginPreparedCounteract(state:readonly Combatant[],choice:ReactionChoice,event:RuleEvent,cast:Countercast,g:StrikeGeometry,random:RandomSource){
 if(!preparedCounteractChoices(state,event,cast,g).some(o=>o.id===choice.id))throw Error('Unbound counteract choice');
 const result=settlement(state,event.actorId,choice.reactorId,cast,g,checkedDie(dieRollerFromRandom(random),20));
 const change:StateChange={id:event.transactionId+':prepared-counteract:'+choice.reactorId,type:PREPARED_COUNTERACT_CHANGE,entityId:choice.reactorId,source,data:result.data};
 const check:RuleEvent={id:change.id+':check',type:'check.after',transactionId:event.transactionId,actorId:choice.reactorId,actionId:PREPARED_COUNTERACT,targetIds:[event.actorId],parentEventId:event.id,data:{kind:'counteract',...result.data,dc:cast.dc}};
 return {status:'finished' as const,changes:[change],events:[check],trace:[],disruptsTrigger:result.data.counteracted};
}
export function applyPreparedCounteractChange(state:readonly Combatant[],change:StateChange,request:ActionRequest,cast:Countercast,g:StrikeGeometry):Combatant[]{
 if(change.type!==PREPARED_COUNTERACT_CHANGE||change.source.id!==source.id||change.id!==request.id+':prepared-counteract:'+change.entityId||typeof change.data.natural!=='number')throw Error('Invalid prepared counteract receipt');
 const replay=settlement(state,request.actorId,change.entityId,cast,g,change.data.natural);
 if(JSON.stringify(candidateData(change.data))!==JSON.stringify(candidateData(replay.data)))throw Error('Prepared counteract evidence mismatch');
 return state.map(a=>a.id===change.entityId?replay.paid:a);
}
const candidateData=(v:StateChange['data'])=>Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)));
