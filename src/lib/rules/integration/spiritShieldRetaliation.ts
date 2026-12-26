import type {Combatant} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {applyCombatDamage} from './combatDamage';
import {strongestSpiritShield,SHIELDS_OF_THE_SPIRIT} from '../combat/spiritShields';
import {oathOfTheSlayerSpellDamage} from '../combat/championOaths';

export const SPIRIT_SHIELD_DAMAGE='strike.spirit-shield-damage';
const source={id:SHIELDS_OF_THE_SPIRIT,kind:'spell' as const,name:'Shields of the Spirit'};
/** An enemy that attacks a creature under spirit shields takes the shields'
 * spirit damage, hit or miss. Planned from the attack's own check settlement. */
function plan(state:readonly Combatant[],attackerId:string,targetId:string,g:Pick<StrikeGeometry,'tileMap'>){
 const attacker=state.find(c=>c.id===attackerId),target=state.find(c=>c.id===targetId);
 if(!attacker||!target||attacker.defeated||attacker.side===target.side)return;
 const shield=strongestSpiritShield(target,state,g.tileMap);
 return shield.dice?{count:shield.dice,extra:oathOfTheSlayerSpellDamage(shield.champion,attacker,SHIELDS_OF_THE_SPIRIT)}:undefined;
}
function deal(state:readonly Combatant[],attackerId:string,dice:readonly number[],extra:number,g:StrikeGeometry){
 return applyCombatDamage([...state],{targetId:attackerId,rawDamage:dice.reduce((n,d)=>n+d,extra),damageType:'spirit',extra:{magical:true,damageSource:{magical:true}}},g.turnOwnerId,()=>{throw Error('Spirit shield damage rolls no more dice');});
}
export function applySpiritShieldDamage(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):Combatant[]{
 const d=change.data;
 if(change.type!==SPIRIT_SHIELD_DAMAGE||typeof d.targetId!=='string'||!Array.isArray(d.dice)||!d.dice.every(n=>Number.isSafeInteger(n)&&Number(n)>=1&&Number(n)<=4))throw Error('Invalid spirit shield receipt');
 const planned=plan(state,change.entityId,d.targetId,g);
 if(!planned||planned.count!==d.dice.length)throw Error('Unbound spirit shield receipt');
 return deal(state,change.entityId,d.dice as number[],planned.extra,g).state;
}
/** Any attack roll (Strike, spell attack, bomb, blast) against a shielded creature. */
export function settleSpiritShieldDamage(state:readonly Combatant[],instance:Pick<ActionInstance,'id'|'rootId'>,attackerId:string,targetId:string,g:StrikeGeometry,random:RandomSource|DieRoller,idSuffix=''){
 const planned=plan(state,attackerId,targetId,g);
 if(!planned)return {state:[...state],changes:[] as StateChange[],events:[] as RuleEvent[]};
 const roll=typeof random==='function'?random:dieRollerFromRandom(random),dice=Array.from({length:planned.count},()=>roll(4));
 const change:StateChange={id:instance.id+':spirit-shield-damage'+idSuffix,type:SPIRIT_SHIELD_DAMAGE,entityId:attackerId,source,data:{targetId,dice}};
 const before=state.find(c=>c.id===attackerId)!.currentHp;
 const next=applySpiritShieldDamage(state,change,g);
 const after=next.find(c=>c.id===attackerId)?.currentHp??before;
 return {state:next,changes:[change],events:[{id:change.id+':damage.after',type:'damage.after' as const,transactionId:instance.rootId,actorId:attackerId,actionId:SHIELDS_OF_THE_SPIRIT,targetIds:[attackerId],data:{amount:dice.reduce((n,x)=>n+x,planned.extra),hpLost:Math.max(0,before-after),damageType:'spirit'}}]};
}
