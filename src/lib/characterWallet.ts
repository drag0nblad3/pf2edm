import type { CharacterSheet } from '../types/pf2e';
import { addInventoryItem, type AddInventoryItemInput, type InventoryMutationResult } from './inventoryState';
import { equipmentUnitPrice, resolveEquipmentReference } from './equipmentCompendium';

export const COIN_VALUES = {pp:1000,gp:100,sp:10,cp:1} as const;
type Coin = keyof typeof COIN_VALUES;
type Wallet = Record<Coin,number>;
/** Missing/partial balances are not zero funds. */
export function readRecordedWallet(value:unknown):Wallet|undefined {
  if(!value||typeof value!=='object'||Array.isArray(value))return;
  const raw=value as Record<string,unknown>;
  const result={} as Wallet;
  for(const coin of Object.keys(COIN_VALUES) as Coin[]){
    const n=raw[coin];
    if(typeof n!=='number'||!Number.isSafeInteger(n)||n<0)return;
    result[coin]=n;
  }
  const total=walletCopper(result);
  return total===undefined?undefined:result;
}
export function walletCopper(wallet:Wallet):number|undefined{
  const total=Object.entries(COIN_VALUES).reduce((n,[coin,value])=>n+wallet[coin as Coin]*value,0);
  return Number.isSafeInteger(total)&&total>=0?total:undefined;
}
export function copperToWallet(copper:number):Wallet {
  if(!Number.isSafeInteger(copper)||copper<0)throw Error('Invalid currency amount');
  const result={} as Wallet;
  for(const coin of Object.keys(COIN_VALUES) as Coin[]){
    result[coin]=Math.floor(copper/COIN_VALUES[coin]);
    copper%=COIN_VALUES[coin];
  }
  return result;
}
/** A direct recorded purchase: require an exact source and whole price lot;
 * do not touch party treasury or silently mint money. */
export function purchaseInventoryItem(pc:CharacterSheet,input:AddInventoryItemInput):InventoryMutationResult {
  const wallet=readRecordedWallet(pc.sheetDetails?.currency);
  if(!wallet)return {ok:false,reason:'Personal currency is not fully recorded.'};
  const source=resolveEquipmentReference(input.equipmentSourceId,[]);
  if(!source)return {ok:false,reason:'Select an exact priced compendium item before purchasing.'};
  const quantity=input.quantity??1,unit=equipmentUnitPrice(source);
  if(unit===undefined||!Number.isSafeInteger(quantity)||quantity<1||!Number.isSafeInteger(source.pricePer)||source.pricePer<1||quantity%source.pricePer!==0)return {ok:false,reason:'Price or sale quantity is not supported; use the complete price lot.'};
  const rawCost=unit*quantity*100,cost=Math.round(rawCost);
  if(!Number.isSafeInteger(cost)||Math.abs(cost-rawCost)>0.000001)return {ok:false,reason:'Price cannot be represented in whole copper pieces.'};
  const balance=walletCopper(wallet)!;
  if(balance<cost)return {ok:false,reason:'Insufficient personal funds.'};
  const result=addInventoryItem(pc,input);
  if(!result.ok)return result;
  return {ok:true,sheet:{...result.sheet,sheetDetails:{...result.sheet.sheetDetails,currency:copperToWallet(balance-cost)}}};
}
