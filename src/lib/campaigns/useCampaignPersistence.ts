import {useCallback,useEffect,useState,type ChangeEvent,type SetStateAction} from 'react';
import {calculateCampaigns} from '../characterStatistics';
import {buildDeviceBackup,parseDeviceBackup,restoreDeviceBackup,type CampaignSlotStore} from '../deviceBackup';
import {rebaseSavedAssets} from '../assetPaths';
import {downloadTextFile} from '../handoffPacket';
import {loadCampaignStore,persistCampaignStore,sanitizeAndMigrateSlot} from './campaignStore';
import {campaignStorage,flushCampaignStorage,replaceCampaignStorage,subscribeSaveWarning} from './indexedSaveStorage';

export function useCampaignPersistence(onRestored:()=>void){
 const [store,publish]=useState<CampaignSlotStore>(()=>loadCampaignStore(campaignStorage));
 // Every change to any campaign passes here, so no feature can leave a hero's totals behind their sheet.
 const setStore=useCallback((update:SetStateAction<CampaignSlotStore>)=>publish(prev=>calculateCampaigns(typeof update==='function'?update(prev):update,prev)),[]);
 const [storageWarning,setStorageWarning]=useState('');
 const [backupNotice,setBackupNotice]=useState('');
 useEffect(()=>subscribeSaveWarning(setStorageWarning),[]);
 useEffect(()=>{
  try{
   persistCampaignStore(store,campaignStorage);
   void flushCampaignStorage().catch(error=>setStorageWarning('Save not committed: '+String(error)+'. Export a device backup before closing.'));
  }catch(error){setStorageWarning('Save not committed: '+String(error)+'. Export a device backup before closing.');}
 },[store]);
 const exportDevice=()=>{
  try{downloadTextFile('wayfinder-device-backup.json',buildDeviceBackup(store,campaignStorage),'application/json');setBackupNotice('Complete device backup downloaded.');}
  catch(error){setBackupNotice(error instanceof Error?error.message:'Backup failed.');}
 };
 const importDevice=async(event:ChangeEvent<HTMLInputElement>)=>{
  const file=event.target.files?.[0];event.target.value='';
  if(!file)return;
  try{
   const backup=parseDeviceBackup(await file.text());
   if(!window.confirm(`Restore ${backup.store.campaigns.length} campaigns and their saved expedition progress? This replaces all current slots. Export a backup first if needed.`))return;
   const migrated={...backup.store,campaigns:backup.store.campaigns.map((c,i)=>sanitizeAndMigrateSlot(c,i,true,campaignStorage))};
   await replaceCampaignStorage(draft=>restoreDeviceBackup({...backup,store:migrated,progress:rebaseSavedAssets(backup.progress)},draft));
   setStore(migrated);onRestored();setBackupNotice('Device backup restored.');
  }catch(error){setBackupNotice(error instanceof Error?error.message:'Restore failed.');}
 };
 return {store,setStore,storageWarning,backupNotice,exportDevice,importDevice};
}
