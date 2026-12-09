import {campaignStorage} from './indexedSaveStorage';

/** Shared durable campaign challenge checkpoint. */
export function readChallengeCheckpoint<T>(key:string|undefined,valid:(value:T)=>boolean):T|null {
 if(!key)return null;
 try{
  const raw=campaignStorage.getItem(key);
  if(!raw)return null;
  const value=JSON.parse(raw) as T;
  return value&&valid(value)?value:null;
 }catch{return null;}
}
export function saveChallengeCheckpoint<T>(key:string|undefined,value:T):void {
 if(!key)return;
 try{campaignStorage.setItem(key,JSON.stringify(value));}
 catch{/* campaign storage publishes durable write failures globally */}
}
