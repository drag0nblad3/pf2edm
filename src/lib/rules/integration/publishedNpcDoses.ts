import type {Combatant,ConsumableItem} from '../../../types/pf2e';
import type {CombatCarriedItem} from '../../combatCarriedItems';
import {lookupEquipment} from '../../equipmentCompendium';
import {reviewedOrdinaryDoseStock} from './healingConsumableAdmission';

import {smokeBallRadius,smokeBallStock} from './terrainConsumableSources';

/** Source inventory acquisition; use ordinary draw/drink, not an NPC healing
 * executor. Only published consumables with a reviewed ordinary activation
 * are materialized. Other stock remains a source reference. */
const inventories:Readonly<Record<string,readonly {occurrence:string;equipment:string;quantity:number}[]>>={
 'pathfinder-npc-core:GPRL88DEmTVn0jkY':[{occurrence:'5eqQKMGiluoibxdL',equipment:'equipment:TZUskLT7yvP7N2co',quantity:1},{occurrence:'8xNtzpM2aJf16OCx',equipment:'equipment:MoBlVd36uD9xVvZC',quantity:1}],
};
export function publishedNpcDoses(actor:Pick<Combatant,'id'|'side'|'recallCreatureId'|'sourceEnemyId'>):{consumables:ConsumableItem[];carriedItems:CombatCarriedItem[]}|undefined{
 if(actor.side!=='enemy'||!actor.sourceEnemyId||!actor.recallCreatureId)return;
 const rows=inventories[actor.recallCreatureId];if(!rows)return;
 const consumables=rows.flatMap(r=>{const dose=reviewedOrdinaryDoseStock(lookupEquipment(r.equipment),actor.id+':npc-dose:'+r.occurrence,r.quantity)??smokeBallStock(lookupEquipment(r.equipment),actor.id+':npc-dose:'+r.occurrence,r.quantity);return dose?[dose]:[];});
 return consumables.length?{consumables,carriedItems:consumables.map(i=>({id:i.id+':carry',name:i.name,hands:smokeBallRadius(i.equipmentSourceId)?2:1,drawAllowed:true,consumableId:i.id,equipmentSourceId:i.equipmentSourceId}))}:undefined;
}
export function publishedNpcDoseStockValid(actor:Combatant):boolean{
 const inventory=publishedNpcDoses(actor);
 return !!inventory&&JSON.stringify(actor.carriedItems)===JSON.stringify(inventory.carriedItems)&&actor.consumables?.length===inventory.consumables.length&&inventory.consumables.every(expected=>{
  const current=actor.consumables!.find(c=>c.id===expected.id);
  return !!current&&Number.isSafeInteger(current.usedThisSession)&&current.usedThisSession>=0&&current.usedThisSession<=expected.quantity&&JSON.stringify({...current,usedThisSession:0})===JSON.stringify(expected);
 });
}
export function chooseNpcHealingDose(actor:Combatant){
 if(!publishedNpcDoseStockValid(actor)||actor.currentHp<=0||actor.maxHp-actor.currentHp<15||actor.conditions.some(c=>['Sickened','Restrained','Confused','Fleeing','Controlled'].includes(c.name)))return;
 return actor.consumables?.find(c=>c.quantity>c.usedThisSession&&c.healFormula);
}

/** These source-owned consumables share actual hands with the NPC's weapon. */
export function npcPocketGrip(a:Combatant){
 if(a.side!=='enemy'||a.recallCreatureId!=='pathfinder-npc-core:GPRL88DEmTVn0jkY'||!a.sourceEnemyId)return;
 const fork=a.weapons.find(w=>w.id==='V7BqhsWunwtvpiN8'||w.name==="Filcher's Fork");
 if(fork)return {[fork.id]:1};
}

export const NPC_POCKET_ROUND='pathfinder-npc-core:GPRL88DEmTVn0jkY:hidden-pockets';
export function npcPocketDraw(a:Combatant,id:unknown){return typeof id==='string'&&publishedNpcDoseStockValid(a)&&a.carriedItems?.some(i=>i.id===id)===true;}
