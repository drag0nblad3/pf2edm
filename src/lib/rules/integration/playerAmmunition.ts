import {readyAmmunition,shootReadyAmmunition} from '../effects/compiledAmmunition';
import {spendItemUse} from '../resolution/itemUses';
import {lookupEquipment,lookupEquipmentSourceMechanics} from '../../equipmentCompendium';
import type {CombatEncounterData,Combatant,ConsumableItem,WeaponAttack} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';

/** Player ammunition is a per-campaign variant (CampaignVariantRules.ammunitionTracking).
 * When the encounter does not opt in, every check reports sufficient ammunition
 * and nothing is spent. When it opts in, a ranged Strike with a weapon whose
 * pinned source names an ammunition base type (Foundry `system.ammo.baseType`)
 * needs a carried stack of that ammunition (`system.baseItem`) and spends
 * `system.expend` pieces from it. Enemy ammunition stays unlimited. */
export const PLAYER_AMMUNITION_CHANGE='strike.ammunition';

export interface AmmunitionDemand {baseType:string;expend:number}

export function ammunitionTracked(encounter:Pick<CombatEncounterData,'ammunitionTracking'>|undefined):boolean{
 return encounter?.ammunitionTracking===true;
}

/** Exact published ammunition demand of a weapon; undefined for weapons that use none. */
export function weaponAmmunitionDemand(w:Pick<WeaponAttack,'isRanged'|'equipmentSourceId'>):AmmunitionDemand|undefined{
 if(!w.isRanged||!w.equipmentSourceId)return;
 const system=lookupEquipmentSourceMechanics(w.equipmentSourceId)?.system;
 const ammo=system?.ammo as {baseType?:unknown;builtIn?:unknown}|null|undefined;
 if(!ammo||ammo.builtIn===true||typeof ammo.baseType!=='string'||!ammo.baseType)return;
 const expend=system!.expend;
 return {baseType:ammo.baseType,expend:Number.isSafeInteger(expend)&&(expend as number)>0?expend as number:1};
}

/** Published ammunition base item of an exact consumable stack. */
export function ammunitionBaseItem(item:Pick<ConsumableItem,'equipmentSourceId'>):string|undefined{
 const source=item.equipmentSourceId?lookupEquipment(item.equipmentSourceId):undefined;
 return source?.type==='ammo'&&source.baseItem?source.baseItem:undefined;
}

const remaining=(c:ConsumableItem)=>c.quantity-c.usedThisSession;

export function ammunitionStack(actor:Pick<Combatant,'consumables'>,demand:AmmunitionDemand):ConsumableItem|undefined{
 return actor.consumables?.find(c=>ammunitionBaseItem(c)===demand.baseType&&Number.isSafeInteger(c.usedThisSession)&&remaining(c)>=demand.expend);
}

/** Remaining pieces for the weapon, or undefined when it is not tracked. */
export function playerAmmunitionRemaining(actor:Pick<Combatant,'side'|'consumables'>,w:WeaponAttack,tracking:boolean):number|undefined{
 const demand=tracking&&actor.side==='pc'?weaponAmmunitionDemand(w):undefined;
 if(!demand)return;
 return (actor.consumables??[]).filter(c=>ammunitionBaseItem(c)===demand.baseType).reduce((n,c)=>n+Math.max(0,remaining(c)),0);
}

export function playerAmmunitionIssue(actor:Pick<Combatant,'side'|'consumables'|'conditions'>,w:WeaponAttack,tracking:boolean):string|undefined{
 if(readyAmmunition(actor,w.id))return;
 const demand=tracking&&actor.side==='pc'?weaponAmmunitionDemand(w):undefined;
 if(!demand||ammunitionStack(actor,demand))return;
 const name=lookupEquipment(w.equipmentSourceId!)?.n??w.name;
 return 'No '+demand.baseType.replace(/-/g,' ')+' left for '+name;
}

/** Change payload for one Strike, or undefined when nothing is spent. An
 * activated special piece is always spent, tracked or not, in place of one
 * ordinary piece. */
export function playerAmmunitionReceipt(actor:Combatant,w:WeaponAttack,tracking:boolean):StateChange['data']|undefined{
 const ready=readyAmmunition(actor,w.id);
 if(ready)return {weaponId:w.id,itemId:ready.item.id,quantity:1};
 const demand=tracking&&actor.side==='pc'?weaponAmmunitionDemand(w):undefined;
 if(!demand)return;
 const stack=ammunitionStack(actor,demand);
 if(!stack)throw Error(playerAmmunitionIssue(actor,w,tracking));
 return {weaponId:w.id,itemId:stack.id,quantity:demand.expend};
}

export function applyPlayerAmmunitionChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,actor=state.find(c=>c.id===change.entityId);
 if(!actor||actor.side!=='pc'||change.source.id!=='basic:strike'||Object.keys(d).length!==3||typeof d.weaponId!=='string'||typeof d.itemId!=='string'||!Number.isSafeInteger(d.quantity))throw Error('Invalid ammunition expenditure');
 const w=actor.weapons.find(x=>x.id===d.weaponId),demand=w&&weaponAmmunitionDemand(w);
 if(w&&readyAmmunition(actor,w.id)){
  if(d.quantity!==1)throw Error('Unbound ammunition expenditure');
  return state.map(c=>c.id===actor.id?shootReadyAmmunition(actor,w.id,String(d.itemId),change.id.replace(/:strike\.ammunition$/,'')):c);
 }
 const stock=actor.consumables?.filter(c=>c.id===d.itemId)??[];
 if(!demand||demand.expend!==d.quantity||stock.length!==1||ammunitionBaseItem(stock[0])!==demand.baseType||remaining(stock[0])<demand.expend)throw Error('Unbound ammunition expenditure');
 return state.map(c=>c.id===actor.id?spendItemUse(c,stock[0].id,demand.expend):c);
}
