import type {Combatant} from '../../../types/pf2e';
import type {CombatCarriedItem} from '../../combatCarriedItems';
import {canConcentrateWhileRaging} from '../../playerRules';
import {cannotAct} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';

/** The published activation of every affixed talisman is concentrate, free or not. */
const traits=['concentrate','magical'];
export const canActivateAffixed=(actor:Combatant)=>actor.side==='pc'&&!actor.masterCombatantId&&!actor.mergedFamiliar&&!actor.defeated&&!cannotAct(actor)&&
 canConcentrateWhileRaging(actor,traits,'activate-talisman')&&!combatActionRestrictions(actor,{id:'activate-talisman',traits}).length;
/** The one unspent talisman behind the attachment to this item. */
export function unspentAffixed(actor:Combatant,links:readonly CombatCarriedItem[]){
 const link=links[0];
 if(links.length!==1||!link.consumableId||link.drawAllowed||actor.heldItemHands?.[link.id]||
    actor.reservedDose===link.consumableId||actor.gearLoans?.some(l=>l.item===link.id))return;
 const stocks=(actor.consumables??[]).filter(c=>c.id===link.consumableId),stock=stocks[0];
 if(stocks.length!==1||stock.category!=='talisman'||stock.name!==link.name||!stock.equipmentSourceId||stock.equipmentSourceId!==link.affixedSourceId||
    !Number.isSafeInteger(stock.quantity)||!Number.isSafeInteger(stock.usedThisSession)||stock.usedThisSession<0||stock.quantity-stock.usedThisSession!==1||
    stock.infused||stock.quickAlchemyExpiry)return;
 return {stock,link};
}
