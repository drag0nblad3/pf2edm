/** Exact copper accounting and durable purchase identity. The activity log
 * is a bounded presentation history, not a transaction ledger. */
export function merchantCopper(gp:number):number|undefined{
 const cp=Math.round(gp*100);
 return Number.isSafeInteger(cp)&&cp>=0&&Math.abs(gp*100-cp)<0.000001?cp:undefined;
}
export const validMerchantPurchaseId=(id:unknown):id is string=>typeof id==='string'&&id.length>0&&id.length<=256;
export function validMerchantPurchaseIds(value:unknown):value is string[]{
 return Array.isArray(value)&&value.every(validMerchantPurchaseId)&&new Set(value).size===value.length;
}
