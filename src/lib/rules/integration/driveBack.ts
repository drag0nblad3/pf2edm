import type {Combatant} from '../../../types/pf2e';
import type {RandomSource,ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import {canOfferReaction} from '../../playerRules';
import {equipmentUsable} from '../resolution/equipmentDurability';
import {cannotAct,hasCondition,unseenStateFor} from '../combat/conditionState';
import {isNear} from '../combat/gridGeometry';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import type {StrikeGeometry} from './atomicStrike';
import {ATTACK_AID_WINDOW} from './attackAid';
import {DRIVE_BACK} from './ancestryActionIds';
import {combatReactionEligible} from './combatReactionDebit';
import {applyOrdinaryAthleticsChange,maneuverAtOnce,ordinaryAthleticsDefinitions} from './ordinaryAthleticsActions';

/** Drive Back (Bastion 8): a Shove with the raised shield against a foe in reach who Strikes an ally beside you.
 * It is rolled before the attack, which takes -1 if it succeeds, and it moves the foe once the attack is rolled. */
export const DRIVE_BACK_SHOVE='strike.drive-back';
const source={id:DRIVE_BACK,kind:'feat' as const,name:'Drive Back'};
const reaction={id:DRIVE_BACK,traits:['archetype','attack']};
/** `rolls` replays the same Shove after the attack. */
export type DriveBack={reactorId:string;rolls:number[];held:boolean};
const ownTurn=(g:StrikeGeometry,id:string):StrikeGeometry=>({...g,turnOwnerId:id});
/** Attacks made on your own turn do not count against a reaction. */
const withAttacks=(state:readonly Combatant[],id:string,attacksThisTurn:number)=>state.map(c=>c.id===id?{...c,attacksThisTurn}:c);
const shove=(state:readonly Combatant[],reactorId:string,foeId:string,g:StrikeGeometry,random:RandomSource)=>
 maneuverAtOnce(withAttacks(state,reactorId,0),reactorId,foeId,'shove',DRIVE_BACK,ownTurn(g,reactorId),random);
export function driveBackChoices(state:readonly Combatant[],e:RuleEvent,g:StrikeGeometry):ReactionChoice[]{
 const foe=state.find(c=>c.id===e.actorId),ally=state.find(c=>c.id===e.targetIds[0]);
 if(e.data.window!==ATTACK_AID_WINDOW||!foe||!ally||foe.side===ally.side)return [];
 return state.filter(r=>r.id!==ally.id&&r.side===ally.side&&!r.defeated&&r.currentHp>0&&ownsPublishedFeat(r,DRIVE_BACK,['Archetype'])&&isNear(r,ally,5)&&
   r.shieldHeld===true&&!!r.shield&&equipmentUsable(r.shield)&&hasCondition(r,'Shield Raised')&&canOfferReaction(r)&&!cannotAct(r)&&!hasCondition(r,'Confused')&&
   unseenStateFor(foe,r)!=='undetected'&&combatReactionEligible(r,reaction)&&!!shove(state,r.id,foe.id,g,{next:()=>0}))
  .map(r=>({id:JSON.stringify([e.id,r.id,DRIVE_BACK]),eventId:e.id,reactorId:r.id,actionId:DRIVE_BACK}));
}
export function settleDriveBack(state:readonly Combatant[],choice:ReactionChoice,e:RuleEvent,g:StrikeGeometry,random:RandomSource):{status:'finished';changes:StateChange[];events:RuleEvent[];trace:readonly []}{
 const rolls:number[]=[],done=shove(state,choice.reactorId,e.actorId,g,{next:()=>{const n=random.next();rolls.push(n);return n;}})?.roll();
 if(!done)throw Error('Drive Back is unavailable');
 const {natural,total,dc,degree}=done.data,held=degree==='success'||degree==='criticalSuccess',foe=state.find(c=>c.id===e.actorId)!;
 return {status:'finished',changes:[
   {id:choice.id+':spend',type:'strike.reaction',entityId:choice.reactorId,source,data:{}},
   {id:choice.id+':shove',type:DRIVE_BACK_SHOVE,entityId:choice.reactorId,source,data:{eventId:e.id,rolls,held}}],
  events:[{...e,id:choice.id+':check',type:'check.after',actorId:choice.reactorId,actionId:DRIVE_BACK,targetIds:[foe.id],
   data:{kind:'class-feat',label:'Drive Back',natural,total,dc,degree,detail:'Shove '+total+' vs DC '+dc+(held?': '+foe.name+' takes -1 on this attack and is pushed back after it.':degree==='criticalFailure'?': it fails badly and knocks the defender prone.':': '+foe.name+' holds its ground.')}}],trace:[]};
}
/** The reaction's receipt, for the attack it answered. */
export function driveBackFrom(changes:readonly StateChange[],eventId:string):DriveBack|undefined{
 const c=changes.find(c=>c.type===DRIVE_BACK_SHOVE&&c.data.eventId===eventId);
 return c&&{reactorId:c.entityId,rolls:c.data.rolls as number[],held:c.data.held===true};
}
/** The Shove's outcome, once the attack has been rolled. */
export function driveBackPush(id:string,state:readonly Combatant[],foeId:string,d:DriveBack,g:StrikeGeometry,random:RandomSource):StateChange|undefined{
 const tape=[...d.rolls],done=shove(state,d.reactorId,foeId,g,{next:()=>tape.shift()??random.next()})?.roll();
 return done&&{id:id+':drive-back',type:DRIVE_BACK_SHOVE,entityId:d.reactorId,source,data:{shove:done.data}};
}
export function applyDriveBack(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),data=change.data.shove;
 if(change.source.id!==DRIVE_BACK||!actor)throw Error('Invalid Drive Back');
 // The reaction's own receipt changes nothing; the attack reads it.
 if(data===undefined)return [...state];
 if(!g)throw Error('Drive Back needs the board');
 const settled=applyOrdinaryAthleticsChange(withAttacks(state,actor.id,0),{...change,source:ordinaryAthleticsDefinitions.find(d=>d.id==='basic:shove')!.source,data:data as StateChange['data']},ownTurn(g,actor.id));
 return withAttacks(settled,actor.id,actor.attacksThisTurn);
}
