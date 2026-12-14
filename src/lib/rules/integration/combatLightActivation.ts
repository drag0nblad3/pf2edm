import type {Combatant} from '../../../types/pf2e';
import {hasAlchemicalSciences,formulaFamily} from '../../alchemistClass';
import {heldConsumableLink,releaseHeldConsumable,quickHealingDoseLink} from '../../combatCarriedItems';
import {consumableLightProfile} from './consumableLightDefinitions';
import {illuminationCondition,lightHandCount} from './illumination';
import {isReviewedTemporaryTincture} from './tinctureStock';
import {cannotAct} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {availableHands} from '../../playerEquipmentRules';
/** Convert one held, reviewed transient light tool into the existing held
 * illumination condition. The consumed stock expires normally; the active
 * light has its own published clock and continues to occupy a hand. */
export function planCombatLightActivation(state:Combatant[],actorId:string,turnOwnerId:string,itemId:string,round:number,now:number|undefined):{ok:true;state:Combatant[];detail:string}|{ok:false;reason:string}{
 const fail=(reason:string)=>({ok:false as const,reason});
 const actor=state.find(c=>c.id===actorId);
 if(!actor||actorId!==turnOwnerId||actor.masterCombatantId||actor.side!=='pc'||cannotAct(actor)||!hasAlchemicalSciences(actor)||combatActionRestrictions(actor,{id:'activate-light-tool',traits:['manipulate']}).length)return fail('Light activation unavailable');
 const matches=actor.consumables?.filter(i=>i.id===itemId)??[],item=matches[0];
 if(matches.length!==1||!item||!isReviewedTemporaryTincture(item)||item.category!=='other'||item.usedThisSession!==0||item.quickAlchemyRound!==round||item.itemLevel===undefined||item.itemLevel>actor.level||item.alchemicalCreatorId!==actor.sourceCharacterId||!actor.formulaBook?.some(f=>formulaFamily(f).toLowerCase()===formulaFamily(item.name).toLowerCase()))return fail('No valid temporary light tool');
 const source=item.equipmentSourceId,p=consumableLightProfile(source),link=heldConsumableLink(actor,item);
 if(!p||!source||p.ignition!=='strike'||!link||JSON.stringify(link)!==JSON.stringify(quickHealingDoseLink(item))||lightHandCount(actor.conditions)||typeof now!=='number'||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(now+p.seconds))return fail('Requires a held light tool and a trusted game clock');
 const debit=planCombatActionDebit(state,actorId,1);
 if(!debit)return fail('Insufficient actions');
 const condition=illuminationCondition({sourceId:source,ownerId:actor.id,brightRadiusFt:p.bright,dimRadiusFt:p.dim,magical:p.magical,heldHands:1},JSON.stringify([actor.id,item.id,0]),now+p.seconds);
 const next=applyCombatActionDebit(state,debit).map(c=>{
  if(c.id!==actorId)return c;
  const released=releaseHeldConsumable(c,item);
  const lit={...released,conditions:[...released.conditions,condition],consumables:(released.consumables??[]).map(i=>i.id===item.id?{...i,usedThisSession:1}:i)};
  return {...lit,freeHands:availableHands(lit)};
 });
 return {ok:true,state:next,detail:'Activated '+item.name+'; the light lasts its published duration.'};
}
