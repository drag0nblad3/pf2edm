import type {Combatant} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {burningTorchGoblin} from '../../ancestryCombatPassives';
import {activeClassStance} from '../../earlyClassFeatures';
import {ownsMonkFeat} from '../combat/monkFeatRules';
import {roundUseIssue,spendRoundUse} from './abilityResources';
import {applyCombatDamage} from './combatDamage';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';

export const INNER_FIRE='feats:PdQAAKtCW5dS9IYj';
export const INNER_FIRE_CONTACT='strike.inner-fire-contact';
const source={id:INNER_FIRE,kind:'feat',name:'Inner Fire (Monk)'} as const;
const key=(defenderId:string)=>'inner-fire:'+defenderId;
type ContactPlan={attackerId:string;defenderId:string;amount:number};
/** This bounded contact producer is for ordinary on-turn actions, so one
 * use per source/attacker/round is exactly one use per attacking turn.
 * Off-turn and extra-turn contacts need an authoritative turn occurrence. */
export function planInnerFireContact(state:readonly Combatant[],attackerId:string,defenderId:string,g:StrikeGeometry):ContactPlan|undefined{
 const a=state.find(c=>c.id===attackerId),d=state.find(c=>c.id===defenderId);
 if(!a||!d||a.id===d.id||a.defeated||a.currentHp<=0||a.mergedFamiliar||d.defeated||d.currentHp<=0||d.mergedFamiliar||
  g.turnOwnerId!==a.id||!g.encounter.id||!Number.isSafeInteger(g.round)||g.round<1||
  g.regeneration?.grants.length||a.regenerationState||d.regenerationState||
  !ownsMonkFeat(d,'innerFire')||activeClassStance(d)!=='Stoked Flame Stance'||
  roundUseIssue(a,key(d.id),{encounterId:g.encounter.id,round:g.round}))return;
 const wisdom=d.playerAttributes?.wis??0;
 if(!Number.isSafeInteger(wisdom))return;
 return {attackerId:a.id,defenderId:d.id,amount:Math.max(1,wisdom)};
}
/** Caller supplies the proven contact. Record the limit even when IWR
 * absorbs every point; use normal fire damage rather than direct HP math. */
function deal(state:readonly Combatant[],plan:ContactPlan,g:StrikeGeometry,roll:DieRoller){
 const current=planInnerFireContact(state,plan.attackerId,plan.defenderId,g);
 if(!current||current.amount!==plan.amount)throw Error('Unavailable Inner Fire contact');
 const debited=state.map(a=>a.id===plan.attackerId?spendRoundUse(a,key(plan.defenderId),{encounterId:g.encounter.id,round:g.round}):a);
 return applyCombatDamage(debited,{targetId:plan.attackerId,rawDamage:plan.amount,damageType:'fire',extra:{attackerId:plan.defenderId}},g.turnOwnerId,roll);
}
export function recordInnerFireContact(state:readonly Combatant[],plan:ContactPlan,g:StrikeGeometry,roll:DieRoller){
 const dice:number[]=[];
 const result=deal(state,plan,g,sides=>{const n=roll(sides);dice.push(n);return n;});
 return {result,dice};
}
export function replayInnerFireContact(state:readonly Combatant[],plan:ContactPlan,g:StrikeGeometry,dice:unknown){
 if(!Array.isArray(dice))throw Error('Invalid Inner Fire dice');
 const tape=[...dice];
 const result=deal(state,plan,g,sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid Inner Fire recovery die');return n;});
 if(tape.length)throw Error('Unused Inner Fire recovery dice');
 return result.state;
}
function strikePlan(state:readonly Combatant[],attackerId:string,defenderId:string,weaponId:string,eventId:string,g:StrikeGeometry){
 const a=state.find(c=>c.id===attackerId),w=a?.weapons.filter(w=>w.id===weaponId);
 if(!a||w?.length!==1||w[0].isRanged||!w[0].traits.some(t=>t.trim().toLowerCase()==='unarmed')||
  !a.weaponAttemptsThisTurn?.some(h=>h.id===eventId+':strike.attempt'&&h.turnId===JSON.stringify([g.round,g.turnOwnerId])&&h.weaponId===weaponId&&h.targetId===defenderId&&['success','criticalSuccess'].includes(h.outcome)))return;
 return planInnerFireContact(state,attackerId,defenderId,g);
}
export function applyInnerFireStrike(state:readonly Combatant[],change:StateChange,g:StrikeGeometry){
 const d=change.data;
 if(change.type!==INNER_FIRE_CONTACT||change.source.id!==INNER_FIRE||change.source.kind!=='feat'||typeof d.defenderId!=='string'||typeof d.weaponId!=='string'||typeof d.eventId!=='string'||change.id!==d.eventId+':inner-fire')throw Error('Invalid Inner Fire receipt');
 const plan=strikePlan(state,change.entityId,d.defenderId,d.weaponId,d.eventId,g);
 if(!plan||d.amount!==plan.amount)throw Error('Unbound Inner Fire hit');
 return replayInnerFireContact(state,plan,g,d.dice);
}
export function settleInnerFireStrike(state:readonly Combatant[],instance:ActionInstance,defenderId:string,weaponId:string,g:StrikeGeometry,random:RandomSource){
 const plan=instance.mode==='ordinary'&&instance.actionId==='basic:strike'?strikePlan(state,instance.actorId,defenderId,weaponId,instance.id,g):undefined;
 const changes:StateChange[]=[],events:RuleEvent[]=[];
 if(!plan)return {state:[...state],changes,events};
 const {result,dice}=recordInnerFireContact(state,plan,g,dieRollerFromRandom(random));
 const id=instance.id+':inner-fire';
 changes.push({id,type:INNER_FIRE_CONTACT,source,entityId:plan.attackerId,data:{defenderId,weaponId,eventId:instance.id,amount:plan.amount,dice}});
 events.push({id:id+':damage.after',type:'damage.after',transactionId:instance.rootId,actorId:plan.defenderId,actionId:INNER_FIRE,targetIds:[plan.attackerId],data:{amount:result.damage,hpLost:result.hpDamage,damageType:'fire'}});
 return {state:result.state,changes,events};
}

/** Torch Goblin: a creature whose Grab, Knockdown or Push just worked on a burning goblin takes 1d6 fire damage.
 * It used its own body; the check has already been settled in `state`. */
export const TORCH_CONTACT='strike.torch-contact';
const torch={id:'feats:U5FcfRvveTKtgebq',kind:'feat',name:'Torch Goblin'} as const;
const burns=(state:readonly Combatant[],attackerId:string,defenderId:string)=>{
 const a=state.find(c=>c.id===attackerId),d=state.find(c=>c.id===defenderId);
 return !!a&&!!d&&a.side!==d.side&&!a.defeated&&a.currentHp>0&&burningTorchGoblin(d);
};
const burn=(state:readonly Combatant[],attackerId:string,defenderId:string,amount:number,turnOwnerId:string,roll:DieRoller)=>
 applyCombatDamage([...state],{targetId:attackerId,rawDamage:amount,damageType:'fire',extra:{attackerId:defenderId}},turnOwnerId,roll);
export function settleTorchContact(state:readonly Combatant[],instance:Pick<ActionInstance,'id'|'rootId'>,attackerId:string,defenderId:string,degree:unknown,turnOwnerId:string,random:RandomSource):{changes:StateChange[];events:RuleEvent[]}{
 if(degree!=='success'&&degree!=='criticalSuccess'||!burns(state,attackerId,defenderId))return {changes:[],events:[]};
 const roll=dieRollerFromRandom(random),amount=roll(6),dice:number[]=[],id=instance.id+':torch';
 const result=burn(state,attackerId,defenderId,amount,turnOwnerId,sides=>{const n=roll(sides);dice.push(n);return n;});
 return {changes:[{id,type:TORCH_CONTACT,source:torch,entityId:attackerId,data:{defenderId,amount,turnOwnerId,dice}}],
  events:[{id:id+':damage.after',type:'damage.after',transactionId:instance.rootId,actorId:defenderId,actionId:torch.id,targetIds:[attackerId],data:{amount:result.damage,hpLost:result.hpDamage,damageType:'fire',label:torch.name}}]};
}
export function applyTorchContact(state:readonly Combatant[],change:StateChange):Combatant[]{
 const {defenderId,amount,turnOwnerId,dice}=change.data;
 if(change.type!==TORCH_CONTACT||change.source.id!==torch.id||typeof defenderId!=='string'||typeof turnOwnerId!=='string'||typeof amount!=='number'||!Number.isInteger(amount)||amount<1||amount>6||!Array.isArray(dice)||!burns(state,change.entityId,defenderId))throw Error('Invalid Torch Goblin receipt');
 const tape=[...dice],next=burn(state,change.entityId,defenderId,amount,turnOwnerId,sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid Torch Goblin recovery die');return n;}).state;
 if(tape.length)throw Error('Unused Torch Goblin recovery dice');
 return next;
}
