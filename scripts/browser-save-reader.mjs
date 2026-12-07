/** Read the actual durable database, not the application's write cache. */
export async function readCommittedCampaign({key,name}){
 const db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open('wayfinder-saves-v2',1);
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
 try{
  const raw=await new Promise((resolve,reject)=>{
   const tx=db.transaction('records','readonly'),request=tx.objectStore('records').get(key);
   tx.oncomplete=()=>resolve(request.result);
   tx.onabort=tx.onerror=()=>reject(tx.error);
  });
  const store=JSON.parse(raw??'null'),campaign=store?.campaigns?.find(c=>c.id===store.activeCampaignId);
  return name?!!campaign?.roster?.some(c=>c.name===name):campaign;
 }finally{db.close();}
}
