import type {Combatant} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {isNear} from '../combat/gridGeometry';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {applyCombatDamage} from './combatDamage';
import {defensiveNeedlesDamage} from '../../ancestryCombatPassives';
import {lookupEquipment} from '../../equipmentCompendium';
import {planRetaliationDamage,reviewedRetaliationPotion,retaliationGrant,type RetaliationPacketPlan} from './retaliationPotions';

/** Defensive Needles: adjacent unarmed hits. Becoming Grabbed is not answered yet. */
const NEEDLES='feats:B9IytVeJ1SMSJawB';
export const STRIKE_CONTACT_RETALIATION='strike.contact-retaliation';

/** Ordinary Strike history is the contact authority. Off-turn, redirected,
 * paired and spell contacts need their own authoritative event producers.
 * A successful unarmed hit proves contact, not arbitrary damage or proximity. */
function contactPlans(state:readonly Combatant[],eventId:string,attackerId:string,recipientId:string,weaponId:string,g:StrikeGeometry):ContactPlan[]{
 const now=g.nowSeconds;
 if(!eventId||typeof now!=='number'||!Number.isSafeInteger(now)||now<0||g.turnOwnerId!==attackerId||g.regeneration?.grants.length)return [];
 const attacker=state.find(c=>c.id===attackerId),recipient=state.find(c=>c.id===recipientId);
 if(!attacker||!recipient||attacker.defeated||attacker.mergedFamiliar||recipient.mergedFamiliar||
    attacker.regenerationState||recipient.regenerationState)return [];
 const weapons=attacker.weapons.filter(w=>w.id===weaponId);
 const attempts=(attacker.weaponAttemptsThisTurn??[]).filter(h=>h.id===eventId+':strike.attempt'&&h.turnId===JSON.stringify([g.round,g.turnOwnerId]));
 if(weapons.length!==1||weapons[0].isRanged||attempts.length!==1||attempts[0].weaponId!==weaponId||
    attempts[0].targetId!==recipientId||!['success','criticalSuccess'].includes(attempts[0].outcome))return [];
 const grants=recipient.conditions.flatMap(c=>{
   if(c.name!=='Consumable Effect'||c.value!==1||c.applicationId!=='activation:preventive-dose'||
      !c.sourceId||!reviewedRetaliationPotion(c.sourceId)||typeof c.expiresAtSeconds!=='number'||
      !Number.isSafeInteger(c.expiresAtSeconds)||c.durationRounds!==undefined||c.expiresAt!==undefined||c.expiresOnId!==undefined)return [];
   const grant=retaliationGrant(c.sourceId,recipientId,c.applicationId,c.expiresAtSeconds-60);
   return grant?[grant]:[];
 });
 const event={eventId,originId:attackerId,recipientId,nowSeconds:now};
 const unarmed=weapons[0].traits.some(t=>t.trim().toLowerCase()==='unarmed'),adjacent=isNear(attacker,recipient,5);
 const needles=unarmed&&adjacent&&!recipient.masterCombatantId?defensiveNeedlesDamage(recipient):0;
 return [...planRetaliationDamage(grants,unarmed?{...event,kind:'unarmed-hit'}:{...event,kind:'melee-weapon-hit',adjacent}),
  ...(needles?[{id:JSON.stringify([eventId,recipientId,'needles']),sourceId:NEEDLES,originId:recipientId,targetId:attackerId,formula:String(needles),damageType:'piercing' as const}]:[])];
}
type ContactPlan=Pick<RetaliationPacketPlan,'id'|'sourceId'|'originId'|'targetId'|'formula'>&{damageType:string};
/** The potion, or the feat of a body that hurts to strike. */
const contactSource=(sourceId:string):RuleSource=>sourceId===NEEDLES?{id:NEEDLES,kind:'feat',name:'Defensive Needles'}:{id:sourceId,kind:'item',name:lookupEquipment(sourceId)?.n??''};
function deal(state:readonly Combatant[],plan:ContactPlan,g:StrikeGeometry,roll:DieRoller){
 const amount=rollReviewedFormula(plan.formula,roll);
 const result=applyCombatDamage([...state],{targetId:plan.targetId,rawDamage:amount,damageType:plan.damageType,
   extra:{attackerId:plan.originId,...(plan.sourceId===NEEDLES?{}:{magical:true,damageSource:{magical:true}})}},g.turnOwnerId,roll);
 return {amount,result};
}
export function applyStrikeContactRetaliation(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):Combatant[]{
 const d=change.data;
 if(change.type!==STRIKE_CONTACT_RETALIATION||typeof d.eventId!=='string'||
    typeof d.recipientId!=='string'||typeof d.weaponId!=='string'||d.nowSeconds!==g.nowSeconds||
    !Array.isArray(d.dice)||!d.dice.every(n=>typeof n==='number'&&Number.isSafeInteger(n)))throw Error('Invalid contact retaliation receipt');
 const plan=contactPlans(state,d.eventId,change.entityId,d.recipientId,d.weaponId,g).find(p=>p.id===change.id);
 if(!plan||plan.sourceId!==change.source.id||plan.damageType!==d.damageType||contactSource(plan.sourceId).kind!==change.source.kind||contactSource(plan.sourceId).name!==change.source.name)throw Error('Unbound contact retaliation receipt');
 const tape=[...d.dice] as number[];
 const {amount,result}=deal(state,plan,g,sides=>{const n=tape.shift();if(n===undefined||n<1||n>sides)throw Error('Invalid contact retaliation die');return n;});
 if(tape.length||d.amount!==amount)throw Error('Contact retaliation receipt differs from roll');
 return result.state;
}
export function settleStrikeContactRetaliation(state:readonly Combatant[],instance:ActionInstance,recipientId:string,weaponId:string,g:StrikeGeometry,random:RandomSource){
 const changes:StateChange[]=[],events:RuleEvent[]=[];
 let working=[...state];
 const roll=dieRollerFromRandom(random);
 for(const plan of contactPlans(state,instance.id,instance.actorId,recipientId,weaponId,g)){
   if(!contactPlans(working,instance.id,instance.actorId,recipientId,weaponId,g).some(p=>p.id===plan.id))break;
   const dice:number[]=[];
   const before=working.find(c=>c.id===plan.targetId)!.currentHp;
   const {amount,result}=deal(working,plan,g,sides=>{const n=roll(sides);dice.push(n);return n;});
   const change:StateChange={id:plan.id,type:STRIKE_CONTACT_RETALIATION,entityId:plan.targetId,
    source:contactSource(plan.sourceId),
    data:{eventId:instance.id,recipientId,weaponId,nowSeconds:g.nowSeconds!,damageType:plan.damageType,amount,dice}};
   working=applyStrikeContactRetaliation(working,change,g);
   changes.push(change);
   events.push({id:plan.id+':damage.after',type:'damage.after',transactionId:instance.rootId,actorId:plan.originId,
    actionId:plan.sourceId,targetIds:[plan.targetId],data:{amount:result.damage,hpLost:Math.max(0,before-(working.find(c=>c.id===plan.targetId)?.currentHp??0)),damageType:plan.damageType}});
 }
 return {state:working,changes,events};
}
