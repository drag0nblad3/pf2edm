import type {Combatant} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {isNear} from '../combat/gridGeometry';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {applyCombatDamage} from './combatDamage';
import {lookupEquipment} from '../../equipmentCompendium';
import {isUnarmedAttack} from '../combat/borrowedTraining';
import {DEFENSIVE_NEEDLES,needleDamage} from './conditionResponses';
import {planRetaliationDamage,reviewedRetaliationPotion,retaliationGrant} from './retaliationPotions';

export const STRIKE_CONTACT_RETALIATION='strike.contact-retaliation';

interface ContactPlan {id:string;sourceId:string;kind:'item'|'feat';name:string;originId:string;targetId:string;formula?:string;amount?:number;damageType:string}
/** Many published creature Strikes leave the unarmed trait off what is plainly part of the body. */
const BODY_STRIKE=/\b(antlers?|arms?|beaks?|bites?|body|claws?|fangs?|fists?|foot|head ?butt|hoof|hooves|horns?|jaws|legs?|mandibles?|maw|pincers?|pseudopods?|slam|snout|stingers?|tails?|talons?|tendrils?|tentacles?|tongue|trunk|tusks?|wings?)\b/i;
/** Ordinary Strike history is the contact authority. Off-turn, redirected,
 * paired and spell contacts need their own authoritative event producers.
 * A successful unarmed hit proves contact, not arbitrary damage or proximity. */
function contactPlans(state:readonly Combatant[],eventId:string,attackerId:string,recipientId:string,weaponId:string,g:StrikeGeometry):ContactPlan[]{
 const now=g.nowSeconds;
 if(!eventId||typeof now!=='number'||!Number.isSafeInteger(now)||now<0||g.turnOwnerId!==attackerId)return [];
 const attacker=state.find(c=>c.id===attackerId),recipient=state.find(c=>c.id===recipientId);
 if(!attacker||!recipient||attacker.defeated||attacker.mergedFamiliar||recipient.mergedFamiliar)return [];
 const weapons=attacker.weapons.filter(w=>w.id===weaponId);
 const attempts=(attacker.weaponAttemptsThisTurn??[]).filter(h=>h.id===eventId+':strike.attempt'&&h.turnId===JSON.stringify([g.round,g.turnOwnerId]));
 if(weapons.length!==1||weapons[0].isRanged||attempts.length!==1||attempts[0].weaponId!==weaponId||
    attempts[0].targetId!==recipientId||!['success','criticalSuccess'].includes(attempts[0].outcome))return [];
 const adjacent=isNear(attacker,recipient,5),needles=adjacent&&(isUnarmedAttack(weapons[0])||attacker.side==='enemy'&&BODY_STRIKE.test(weapons[0].name))?needleDamage(recipient):0;
 const spines:ContactPlan[]=needles?[{id:JSON.stringify([eventId,recipientId,DEFENSIVE_NEEDLES]),sourceId:DEFENSIVE_NEEDLES,kind:'feat',name:'Defensive Needles',originId:recipientId,targetId:attackerId,amount:needles,damageType:'piercing'}]:[];
 if(g.regeneration?.grants.length||attacker.regenerationState||recipient.regenerationState)return spines;
 const grants=recipient.conditions.flatMap(c=>{
   if(c.name!=='Consumable Effect'||c.value!==1||c.applicationId!=='activation:preventive-dose'||
      !c.sourceId||!reviewedRetaliationPotion(c.sourceId)||typeof c.expiresAtSeconds!=='number'||
      !Number.isSafeInteger(c.expiresAtSeconds)||c.durationRounds!==undefined||c.expiresAt!==undefined||c.expiresOnId!==undefined)return [];
   const grant=retaliationGrant(c.sourceId,recipientId,c.applicationId,c.expiresAtSeconds-60);
   return grant?[grant]:[];
 });
 const event={eventId,originId:attackerId,recipientId,nowSeconds:now};
 return [...spines,...planRetaliationDamage(grants,weapons[0].traits.some(t=>t.trim().toLowerCase()==='unarmed')
  ?{...event,kind:'unarmed-hit'}:{...event,kind:'melee-weapon-hit',adjacent}).map(p=>({id:p.id,sourceId:p.sourceId,kind:'item' as const,name:lookupEquipment(p.sourceId)!.n,originId:p.originId,targetId:p.targetId,formula:p.formula,damageType:p.damageType}))];
}
function deal(state:readonly Combatant[],plan:ContactPlan,g:StrikeGeometry,roll:DieRoller){
 const amount=plan.amount??rollReviewedFormula(plan.formula,roll),magical=plan.kind==='item';
 const result=applyCombatDamage([...state],{targetId:plan.targetId,rawDamage:amount,damageType:plan.damageType,
   extra:{attackerId:plan.originId,magical,damageSource:{magical}}},g.turnOwnerId,roll);
 return {amount,result};
}
export function applyStrikeContactRetaliation(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):Combatant[]{
 const d=change.data;
 if(change.type!==STRIKE_CONTACT_RETALIATION||typeof d.eventId!=='string'||
    typeof d.recipientId!=='string'||typeof d.weaponId!=='string'||d.nowSeconds!==g.nowSeconds||
    !Array.isArray(d.dice)||!d.dice.every(n=>typeof n==='number'&&Number.isSafeInteger(n)))throw Error('Invalid contact retaliation receipt');
 const plan=contactPlans(state,d.eventId,change.entityId,d.recipientId,d.weaponId,g).find(p=>p.id===change.id);
 if(!plan||plan.sourceId!==change.source.id||plan.damageType!==d.damageType||plan.kind!==change.source.kind||plan.name!==change.source.name)throw Error('Unbound contact retaliation receipt');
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
    source:{id:plan.sourceId,kind:plan.kind,name:plan.name},
    data:{eventId:instance.id,recipientId,weaponId,nowSeconds:g.nowSeconds!,damageType:plan.damageType,amount,dice}};
   working=applyStrikeContactRetaliation(working,change,g);
   changes.push(change);
   events.push({id:plan.id+':damage.after',type:'damage.after',transactionId:instance.rootId,actorId:plan.originId,
    actionId:plan.sourceId,targetIds:[plan.targetId],data:{amount:result.damage,hpLost:Math.max(0,before-(working.find(c=>c.id===plan.targetId)?.currentHp??0)),damageType:plan.damageType}});
 }
 return {state:working,changes,events};
}
