import {useState,useRef,type SetStateAction} from 'react';
import type {SessionCommerce} from '../lib/campaigns/sessionCommerce';
/** Publish all commerce fields together. The synchronous ref is the event
 * authority, so repeated clicks cannot spend or refund a stale balance. */
export function useSessionCommerce(initial:()=>SessionCommerce){
 const [state,setState]=useState(initial),current=useRef(state);
 const publish=(next:SessionCommerce)=>{current.current=next;setState(next);};
 const setField=<K extends keyof SessionCommerce>(key:K,value:SetStateAction<SessionCommerce[K]>)=>{
  const old=current.current;
  const next=typeof value==='function'?(value as (before:SessionCommerce[K])=>SessionCommerce[K])(old[key]):value;
  publish({...old,[key]:next});
 };
 return {state,current,publish,setField};
}
