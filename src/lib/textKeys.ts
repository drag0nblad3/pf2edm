/** Lookup-key normalizers for published names. Catalog scans normalize the same
 * few thousand strings over and over, so pure string normalizers are cached.
 * This module imports nothing, so it is always ready during module cycles. */
const LIMIT=50_000;
export function memoizeText<R>(compute:(value:string)=>R):(value:string)=>R{
 const cache=new Map<string,R>();
 return value=>{
  const known=cache.get(value);
  if(known!==undefined)return known;
  const result=compute(value);
  // Free-form input must not grow the cache without bound.
  if(cache.size>=LIMIT)cache.clear();
  cache.set(value,result);
  return result;
 };
}
/** Trim, lower-case, and unify apostrophes, dashes and whitespace. */
export const rulesNameKey=memoizeText(name=>name
 .trim()
 .toLowerCase()
 .replace(/[’‘`]/g,"'")
 .replace(/[–—]/g,'-')
 .replace(/\s+/g,' '));
/** Equipment labels keep their dashes: trim, lower-case, apostrophes, whitespace. */
export const equipmentNameKey=memoizeText(name=>name.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/\s+/g,' '));
/** Starting-gear labels may carry a trailing count such as "(×3)". */
export const gearLabelKey=memoizeText(label=>label.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/\s*\(×\d+\)\s*$/,''));
