import {useEffect,useState} from 'react';
import type {CombatEncounterData} from '../types/pf2e';
import type {CombatantSnapshot} from '../lib/rules/integration/basicCombatState';
import {projectBattlefieldTiles} from '../lib/rules/integration/battlefieldObjects';
import {settleReviewedAuraBoundary,withAuraTurnEnds} from '../lib/rules/integration/reviewedAuraBoundary';
import type {ReviewedAuraAuthority} from '../lib/rules/integration/reviewedAuraEffects';

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** The board's reviewed aura authority. Every committed snapshot and every
 * new round re-settles membership from live positions and the encounter
 * clock, so moving into or out of an aura (by any action), a Sustain left out
 * and expiry are
 * applied before the next check reads the aura clock. Not used with native
 * regeneration, which accepts only recorded publications. */
export function useBoardReviewedAuras(encounter:CombatEncounterData,snapshot:CombatantSnapshot,publish:(next:CombatantSnapshot)=>void,nowSeconds:number|undefined,enabled:boolean,report:(message:string)=>void,restored?:ReviewedAuraAuthority){
 const [authority,setAuthority]=useState<ReviewedAuraAuthority>(()=>restored??{groups:[],applications:[],nowSeconds});
 useEffect(()=>{
  if(!enabled||nowSeconds===undefined||snapshot.pending||!authority.applications.length&&authority.nowSeconds===nowSeconds)return;
  try{
   const tiles=projectBattlefieldTiles(encounter,snapshot.receipts,snapshot.state);
   const advance=authority.nowSeconds===undefined||nowSeconds>authority.nowSeconds;
   const settled=settleReviewedAuraBoundary(snapshot.state,encounter,tiles,withAuraTurnEnds(authority,snapshot.receipts),advance?{kind:'time',nowSeconds}:undefined);
   if(!same(settled.actors.map(a=>a.compiledEffects),snapshot.state.map(a=>a.compiledEffects)))publish({...snapshot,state:settled.actors});
   if(!same(settled.authority,authority))setAuthority(settled.authority);
  }catch(e){report('Aura not settled: '+(e instanceof Error?e.message:String(e)));}
 },[enabled,encounter,snapshot,nowSeconds,authority]);
 return {reviewedAuras:authority,setReviewedAuras:setAuthority};
}
