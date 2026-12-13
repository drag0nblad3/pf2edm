import type {CharacterSheet,DailyResources,SessionNode} from '../types/pf2e';
import type {RestClock} from '../lib/restTracking';
import {planCampaignSpiritBond,planCampaignSpiritSeverance,spiritBondSceneAllowed,type CampaignSpiritSelection} from '../lib/campaigns/spiritBondActivity';

type Inputs={party:readonly CharacterSheet[];sessionId:string;scene:Pick<SessionNode,'id'|'type'|'location'>;availability:string;clock:RestClock;nowSeconds:()=>number|undefined;blocked:()=>boolean;clockNow:()=>number;advanceClockWithFatigue:(minutes:number,note:string)=>unknown;setPartyDaily:(update:(prev:Record<string,DailyResources>)=>Record<string,DailyResources>)=>void};
export function createSessionSpiritActions(i:Inputs){
 const handleSpiritBond=(ownerId:string,selection:CampaignSpiritSelection)=>{
  if(i.blocked()||i.clockNow()!==i.clock.totalMinutes)return false;
  const plan=planCampaignSpiritBond({party:i.party,ownerId,selection,sessionId:i.sessionId,scene:i.scene,availability:i.availability,clock:i.clock,nowSeconds:i.nowSeconds()});
  if(!plan)return false;
  i.advanceClockWithFatigue(10,plan.note);
  i.setPartyDaily(prev=>({...prev,[ownerId]:{...(prev[ownerId]??i.party.find(p=>p.id===ownerId)?.daily),rivethunSpiritBond:plan.daily.rivethunSpiritBond}}));
  return true;
 };
 const handleSpiritSeverance=(ownerId:string,mode:'voluntary'|'separated')=>{
  if(i.blocked()||!spiritBondSceneAllowed(i.scene,i.availability))return false;
  const owner=i.party.find(p=>p.id===ownerId);
  const next=owner&&planCampaignSpiritSeverance(owner,mode,i.clock,i.nowSeconds());
  if(!next)return false;
  i.setPartyDaily(prev=>{const daily={...(prev[ownerId]??owner?.daily)};delete daily.rivethunSpiritBond;return {...prev,[ownerId]:daily};});
  return true;
 };
 return {handleSpiritBond,handleSpiritSeverance};
}
