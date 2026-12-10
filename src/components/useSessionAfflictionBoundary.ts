import {useEffect,useRef,useState,type Dispatch,type SetStateAction} from 'react';
import type {CampaignState,CharacterSheet,ConditionInstance} from '../types/pf2e';
import type {RestClock} from '../lib/restTracking';
import {campaignElapsedSeconds} from '../lib/campaigns/campaignElapsedTime';
import {campaignAfflictionDue,planCampaignAfflictionAdvance} from '../lib/campaigns/campaignAfflictions';

type Hp=Record<string,number>;
type Conditions=Record<string,ConditionInstance[]>;
/** Resolve due stages only after the session's game clock and recovery state
 * have committed. Pause autosave and scene interaction until both vitality
 * and conditions have been published. No rolls in render or state updaters. */
export function useSessionAfflictionBoundary(campaign:CampaignState,sessionId:string,party:CharacterSheet[],clock:RestClock,hp:Hp,conditions:Conditions,setHp:Dispatch<SetStateAction<Hp>>,setConditions:Dispatch<SetStateAction<Conditions>>,paused:boolean){
 const active={sessionId,clock};
 const now=campaignElapsedSeconds(campaign,active);
 const pending=!paused&&now!==undefined&&campaignAfflictionDue(conditions,now);
 const [error,setError]=useState('');
 const processed=useRef<{now:number;conditions:Conditions}|undefined>(undefined);
 useEffect(()=>{
  if(!pending||now===undefined||error)return;
  if(processed.current?.now===now&&processed.current.conditions===conditions)return;
  processed.current={now,conditions};
  try{
   const plan=planCampaignAfflictionAdvance(campaign,active,0,party,hp,conditions,sides=>1+Math.floor(Math.random()*sides));
   if(!plan||!plan.settled)throw Error('Due disease stage did not settle');
   setHp(plan.hp);setConditions(plan.conditions);
  }catch(e){setError(e instanceof Error?e.message:String(e));}
 },[pending,now,conditions,hp,campaign,sessionId,clock,party,setHp,setConditions,error]);
 return {pending,error};
}
