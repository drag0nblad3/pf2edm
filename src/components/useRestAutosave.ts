import {useEffect,useRef,useState} from 'react';
import type {CampaignState,CharacterSheet,SessionModule} from '../types/pf2e';
import {captureRestCheckpoint} from '../lib/campaigns/restCheckpoint';
import {campaignStorage} from '../lib/campaigns/indexedSaveStorage';
import {saveSessionProgress,type SavedSessionProgress} from '../lib/campaigns/sessionProgress';

export function useRestAutosave(campaign:CampaignState,session:SessionModule,party:CharacterSheet[],saved:SavedSessionProgress|null,payload:SavedSessionProgress,paused:boolean){
 const anchor=useRef(saved?.restCheckpoint),entry=useRef(!saved),day=useRef(payload.restClock!.day);
 const [warning,setWarning]=useState('');
 useEffect(()=>{
  if(paused)return;
  try{
   const today=payload.restClock!.day;
   const prepFinished=anchor.current?.kind==='long-rest'&&anchor.current.progress.restClock?.day===today&&anchor.current.progress.currentNodeId===payload.currentNodeId&&!!anchor.current.progress.dailyPrep&&!payload.dailyPrep;
   if(entry.current||today>day.current||prepFinished){
    const next=captureRestCheckpoint(campaign,session,payload,party,entry.current?'entry':'long-rest',campaignStorage);
    saveSessionProgress(campaign.id,session,{...payload,restCheckpoint:next});
    anchor.current=next;entry.current=false;day.current=today;
   }else saveSessionProgress(campaign.id,session,{...payload,restCheckpoint:anchor.current});
   setWarning('');
  }catch(error){setWarning('Expedition autosave failed: '+String(error));}
 });
 return {warning,reset:()=>{anchor.current=undefined;entry.current=true;day.current=payload.restClock!.day;}};
}
