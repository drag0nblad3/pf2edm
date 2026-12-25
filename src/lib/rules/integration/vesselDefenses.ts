import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {basicSaveMultiplier,scaleDamage} from '../resolution/damage';
import {runningSpellRank} from '../imports/liveEffectRules';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {resolveRolledEffectSave} from '../combat/statistics';
import {applyCombatDamage} from './combatDamage';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {resolveSpellDC} from './spellChecks';
import {APPARITION_POOL} from '../../animistPractices';
import {ANEMOS,MIRRORS,mirrorCount,withMirrors} from './sustainedGifts';

export const VESSEL_DEFENSE='strike.vessel-defense';
type Geometry=Pick<StrikeGeometry,'turnOwnerId'|'tileMap'>;
/** The DC of the animist's apparition and vessel spells. */
export function vesselSpellDC(actor:Combatant):number{
 const pool=actor.spellcasters?.find(c=>c.name===APPARITION_POOL)??actor.spellcasters?.[0];
 return pool?resolveSpellDC(actor,pool.spellDC,pool.ability).total:actor.classDC??10;
}
/** Chance in order of standing mirrors: the die and the highest roll that finds the caster. */
const finds=[{sides:6,upTo:3},{sides:6,upTo:2},{sides:4,upTo:1}] as const;
const sources:Readonly<Record<string,RuleSource>>={
 [MIRRORS]:{id:MIRRORS,kind:'spell',name:'Trickster’s Mirrors'},
 [ANEMOS]:{id:ANEMOS,kind:'spell',name:'Gift of the Anemos'},
};
const breaks=(d:StateChange['data'])=>({natural:d.natural as number|undefined,dice:d.dice as number[]|undefined});
/** Trickster's Mirrors: whether the attack struck a mirror, and what its shards do.
 * Gift of the Anemos: the winds that buffet a wildly missed Strike. */
export interface VesselDefense {readonly state:Combatant[];readonly changes:readonly StateChange[];readonly events:readonly RuleEvent[];/** A mirror was struck in the caster's place: the attack doesn't hit. */readonly intercepted:boolean}
const untouched=(state:readonly Combatant[]):VesselDefense=>({state:[...state],changes:[],events:[],intercepted:false});

function settle(state:readonly Combatant[],change:StateChange,g:Geometry):{state:Combatant[];events:Omit<RuleEvent,'id'|'transactionId'>[]}{
 const d=change.data,target=state.find(c=>c.id===change.entityId),attacker=state.find(c=>c.id===d.attackerId);
 if(change.type!==VESSEL_DEFENSE||!target||!attacker)throw Error('Unbound vessel defense receipt');
 const {natural,dice}=breaks(d),dc=vesselSpellDC(target),sourceId=change.source.id;
 // One line of the combat log each, in the words the player reads.
 const event=(detail:string,degree?:DegreeOfSuccess)=>({type:'check.after' as const,actorId:target.id,actionId:sourceId,targetIds:[attacker.id],data:{kind:'class-feat',label:change.source.name,detail,...(degree?{degree}:{})}});
 if(sourceId===ANEMOS){
  if(!windsReach(attacker,target)||natural===undefined)throw Error('Unbound wind receipt');
  const save=resolveRolledEffectSave(attacker,'reflex',natural,dc,['air'],[],target.traits,{magical:true,originId:target.id,allCombatants:state});
  const kept=save.degree==='success'||save.degree==='criticalSuccess',events=[event(`${attacker.name}: Reflex ${save.rollTotal} vs DC ${dc}${kept?'':', Off-Guard'}`,save.degree)];
  if(kept)return {state:[...state],events};
  // Until the end of the caster's next turn: the one under way doesn't count.
  return {state:settleCombatConditionGrants(state,attacker.id,[{name:'Off-Guard',sourceId:target.id,applicationId:change.id,durationRounds:g.turnOwnerId===target.id?2:1,expiresOnId:target.id,expiresAt:'end'}]),events};
 }
 const count=mirrorCount(target),rank=runningSpellRank(target,MIRRORS);
 if(sourceId!==MIRRORS||!count||count!==d.mirrors||rank===undefined)throw Error('Unbound mirror receipt');
 let next=state.map(c=>c.id===target.id?withMirrors(c,count-1):c);
 const left=count===1?'none left':count-1+' left',events=[event((d.struck?'The attack strikes a mirror instead, and it shatters':'The miss shatters a mirror')+` (${left}).`)];
 if(natural===undefined||!dice)return {state:next,events};
 if(creatureDistanceFt(attacker,target)>5||dice.length!==rank)throw Error('Unbound shard receipt');
 const save=resolveRolledEffectSave(attacker,'will',natural,dc,['illusion','mental'],[],target.traits,{damaging:true,magical:true,originId:target.id,allCombatants:state});
 const amount=scaleDamage(dice.reduce((n,x)=>n+x,0),basicSaveMultiplier(save.degree,attacker,'will'));
 const line=`${attacker.name}: Will ${save.rollTotal} vs DC ${dc}, `;
 if(!amount)return {state:next,events:[...events,event(line+'no damage from the shards',save.degree)]};
 const hurt=applyCombatDamage(next,{targetId:attacker.id,rawDamage:amount,damageType:'mental',extra:{magical:true,spell:true,spellSourceId:MIRRORS,damageSource:{magical:true,directEffectTraits:['illusion','mental']}}},g.turnOwnerId,()=>{throw Error('Mirror shards roll no more dice');});
 next=hurt.state;
 events.push(event(line+hurt.damage+' mental damage from the shards',save.degree));
 return {state:next,events};
}
export const applyVesselDefense=(state:readonly Combatant[],change:StateChange,g:Geometry):Combatant[]=>settle(state,change,g).state;
const windsReach=(attacker:Combatant,target:Combatant)=>attacker.side!==target.side&&!attacker.defeated&&runningSpellRank(target,ANEMOS)!==undefined&&creatureDistanceFt(attacker,target)<=10;

/** Settled as soon as an attack roll against the caster has its result. */
export function settleVesselDefense(state:readonly Combatant[],instance:Pick<ActionInstance,'id'|'rootId'>,attackerId:string,targetId:string,degree:DegreeOfSuccess,g:Geometry,random:RandomSource|DieRoller,strike:boolean):VesselDefense{
 const target=state.find(c=>c.id===targetId),attacker=state.find(c=>c.id===attackerId);
 if(!target?.compiledEffects||!attacker||attackerId===targetId)return untouched(state);
 const roll=typeof random==='function'?random:dieRollerFromRandom(random),run=(sourceId:string,data:StateChange['data'],intercepted:boolean):VesselDefense=>{
  const change:StateChange={id:instance.id+':vessel-defense',type:VESSEL_DEFENSE,entityId:targetId,source:sources[sourceId],data:{attackerId,...data}},settled=settle(state,change,g);
  return {state:settled.state,changes:[change],intercepted,events:settled.events.map((e,i)=>({...e,id:change.id+':'+i,transactionId:instance.rootId}))};
 };
 const mirrors=mirrorCount(target);
 if(mirrors&&degree!=='criticalFailure'){
  const chance=finds[mirrors-1],struck=degree!=='failure'&&roll(chance.sides)>chance.upTo;
  if(degree!=='failure'&&!struck)return untouched(state);
  const near=creatureDistanceFt(attacker,target)<=5;
  return run(MIRRORS,{mirrors,struck,...(near?{natural:roll(20),dice:Array.from({length:runningSpellRank(target,MIRRORS)!},()=>roll(4))}:{})},struck);
 }
 return strike&&degree==='criticalFailure'&&windsReach(attacker,target)?run(ANEMOS,{natural:roll(20)},false):untouched(state);
}
/** A damaging effect over the caster's whole space leaves no mirror standing. */
export const shatterMirrors=(state:Combatant[],targetId:string):Combatant[]=>state.some(c=>c.id===targetId&&mirrorCount(c)>0)?state.map(c=>c.id===targetId?withMirrors(c,0):c):state;
