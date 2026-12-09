import {SLOT_KEY,LEGACY_KEY,SESSION_PROGRESS_PREFIX,matchingStorageKeys} from './storageKeys';

/** Durable campaign/session/checkpoint storage. React and existing validators
 * see a synchronous hydrated snapshot. IndexedDB transactions are the durable
 * authority; writes in the same turn are coalesced and acknowledged on commit. */
export const SAVE_DATABASE='wayfinder-saves-v2';
export const SAVE_RECORDS='records';
const initializedKey='@initialized';
const ruleCacheKey='wayfinder_resolved_rules_cache_v1';
const managed=(key:string)=>key===SLOT_KEY||key===LEGACY_KEY||key===ruleCacheKey||key.startsWith(SESSION_PROGRESS_PREFIX);
type Changes=Map<string,string|null>;
let db:IDBDatabase|undefined,ready=false,locked=false;
let values=new Map<string,string>(),dirty:Changes=new Map();
let running:Promise<void>|undefined,opening:Promise<void>|undefined,scheduled=false;
let warning='';
const listeners=new Set<(message:string)=>void>();
function warn(error?:unknown){
 warning=error===undefined?'':'Save not committed: '+(error instanceof Error||error instanceof DOMException?error.name+': '+error.message:String(error))+'. Export a device backup before closing.';
 for(const listener of listeners)listener(warning);
}
export function subscribeSaveWarning(listener:(message:string)=>void){
 listeners.add(listener);listener(warning);return ()=>{listeners.delete(listener);};
}
function openDatabase():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(SAVE_DATABASE,1);
  let blocked=false;
  request.onupgradeneeded=()=>request.result.createObjectStore(SAVE_RECORDS);
  request.onerror=()=>reject(request.error??Error('Cannot open save database'));
  request.onblocked=()=>{blocked=true;reject(Error('Save database upgrade blocked by another tab'));};
  request.onsuccess=()=>{if(blocked)request.result.close();else resolve(request.result);};
 });
}
function readAll(database:IDBDatabase):Promise<Map<string,string>>{
 return new Promise((resolve,reject)=>{
  const tx=database.transaction(SAVE_RECORDS,'readonly'),rows=new Map<string,string>();
  const cursor=tx.objectStore(SAVE_RECORDS).openCursor();
  cursor.onsuccess=()=>{const row=cursor.result;if(row){if(typeof row.key!=='string'||typeof row.value!=='string'){tx.abort();return;}rows.set(row.key,row.value);row.continue();}};
  tx.oncomplete=()=>resolve(rows);
  tx.onabort=tx.onerror=()=>reject(tx.error??Error('Cannot read save database'));
 });
}
function commit(database:IDBDatabase,changes:Changes):Promise<void>{
 return new Promise((resolve,reject)=>{
  const tx=database.transaction(SAVE_RECORDS,'readwrite');
  tx.oncomplete=()=>resolve();
  tx.onabort=tx.onerror=()=>reject(tx.error??Error('Save transaction aborted'));
  const store=tx.objectStore(SAVE_RECORDS);
  try{for(const [key,value] of changes)value===null?store.delete(key):store.put(value,key);}
  catch(error){try{tx.abort();}catch{/* already aborted */}reject(error);}
 });
}
async function initialize(){
 const database=await openDatabase();
 try{
  const rows=await readAll(database);
  if(!rows.has(initializedKey)){
   // One-time best-effort import; never delete old saves before durable commit.
   const imported:Changes=new Map([[initializedKey,'1']]);
   try{const legacy=new Map<string,string>();
    for(const key of matchingStorageKeys(localStorage,managed)){
     const value=localStorage.getItem(key);if(value!==null&&!rows.has(key))legacy.set(key,value);
    }
    for(const [key,value] of legacy)imported.set(key,value);
   }catch{/* inaccessible legacy saves remain untouched */}
   await commit(database,imported);
   for(const [key,value] of imported)if(value!==null)rows.set(key,value);
   try{for(const key of imported.keys())if(managed(key))localStorage.removeItem(key);}catch{/* copy is already durable */}
  }
  // Challenge views used localStorage even after the first migration. Recover
  // only a checkpoint for the parent's currently active node; stale replays
  // must not overwrite a newer IndexedDB checkpoint.
  const challengeMigration='@challenge-storage-v1';
  if(!rows.has(challengeMigration)){
   const imported:Changes=new Map([[challengeMigration,'1']]);
   const obsolete:string[]=[];
   try{
    for(const key of matchingStorageKeys(localStorage,k=>k.startsWith(SESSION_PROGRESS_PREFIX)&&/:(influence|chase|infil):[^:]+$/.test(k))){
     const match=key.match(/^(.*):(influence|chase|infil):([^:]+)$/);
     if(!match)continue;
     obsolete.push(key);
     const raw=rows.get(match[1]);
     try{
      if(raw&&JSON.parse(raw).currentNodeId===match[3]&&!rows.has(key)){
       const value=localStorage.getItem(key);
       if(value!==null){JSON.parse(value);imported.set(key,value);}
      }
     }catch{/* malformed or orphaned checkpoint */}
    }
   }catch{/* unavailable legacy storage */}
   await commit(database,imported);
   for(const [key,value] of imported)if(value!==null)rows.set(key,value);
   try{for(const key of obsolete)localStorage.removeItem(key);}catch{/* durable copy already exists */}
  }
  values=new Map([...rows].filter(([key])=>managed(key)));
  db=database;ready=true;
  database.onversionchange=()=>{database.close();warn(Error('Save database changed in another tab; reload before continuing'));};
 }catch(error){database.close();throw error;}
}
export function initializeCampaignStorage():Promise<void>{
 if(!opening)opening=initialize();
 return opening;
}
function requireReady(){if(!ready||!db)throw Error('Save storage is not initialized');}
function queue(){
 if(scheduled||running||locked)return;
 scheduled=true;
 queueMicrotask(()=>{scheduled=false;void flushCampaignStorage().catch(()=>{/* visible warning; retain dirty data */});});
}
function set(key:string,value:string|null){
 requireReady();
 if(locked)throw Error('Save restore is in progress');
 if(!managed(key))throw Error('Unmanaged save key: '+key);
 if(value===null){if(!values.has(key))return;values.delete(key);}
 else {if(values.get(key)===value)return;values.set(key,value);}
 dirty.set(key,value);queue();
}
function snapshotStorage(map:Map<string,string>,write:(key:string,value:string|null)=>void):Storage{
 return {
  get length(){return map.size;},
  key(index){return [...map.keys()][index]??null;},
  getItem(key){return map.get(key)??null;},
  setItem(key,value){write(String(key),String(value));},
  removeItem(key){write(String(key),null);},
  clear(){for(const key of [...map.keys()])write(key,null);}
 };
}
export const campaignStorage:Storage={
 get length(){requireReady();return values.size;},
 key(index){requireReady();return [...values.keys()][index]??null;},
 getItem(key){requireReady();return values.get(key)??null;},
 setItem(key,value){set(String(key),String(value));},
 removeItem(key){set(String(key),null);},
 clear(){requireReady();for(const key of [...values.keys()])set(key,null);}
};
async function drain(){
 while(dirty.size){
  const batch=dirty;dirty=new Map();
  try{await commit(db!,batch);}
  catch(error){
   // A later write to the same key wins over the failed older batch.
   for(const [key,value] of batch)if(!dirty.has(key))dirty.set(key,value);
   warn(error);throw error;
  }
 }
 warn();
}
export async function flushCampaignStorage():Promise<void>{
 requireReady();
 if(locked)throw Error('Save restore is in progress');
 if(!running&&dirty.size)running=drain().finally(()=>{running=undefined;});
 await running;
 if(dirty.size)await flushCampaignStorage();
}
/** Backup replacement is one durable transaction. Do not publish the draft or
 * clear the live snapshot if validation, serialization or the commit fails. */
export async function replaceCampaignStorage(edit:(draft:Storage)=>void):Promise<void>{
 await flushCampaignStorage();
 if(locked||running||dirty.size)throw Error('Save storage is busy; retry restore');
 locked=true;
 try{
  const draft=new Map(values),changes:Changes=new Map();
  edit(snapshotStorage(draft,(key,value)=>{
   if(!managed(key))throw Error('Unmanaged save key: '+key);
   if(value===null)draft.delete(key);else draft.set(key,value);
   changes.set(key,value);
  }));
  if(changes.size)await commit(db!,changes);
  values=draft;warn();
 }catch(error){warn(error);throw error;}
 finally{locked=false;}
}
