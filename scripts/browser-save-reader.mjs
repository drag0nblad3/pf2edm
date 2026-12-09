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

/** Fill only unselected, unlocked skill choices through the actual UI. */
export async function completeFreeSkillChoices(page){
 const label=page.getByText(/^Trained Skills \(\d+ \/ \d+ Free Picks Used\)$/);
 for(let i=0;i<20;i++){
  const m=(await label.textContent())?.match(/(\d+) \/ (\d+)/);
  if(!m)throw Error('Missing free skill budget');
  if(m[1]===m[2])return;
  if(Number(m[1])>Number(m[2]))throw Error('Builder already exceeds free skill budget');
  const option=page.locator('[data-builder-skill][aria-pressed="false"]:enabled').first();
  await option.click();
 }
 throw Error('Free skill choices did not converge');
}
export async function waitForCommittedCharacter(page,key,name,errors=[]){
 const deadline=Date.now()+20000;
 while(Date.now()<deadline){
  const saved=await page.evaluate(readCommittedCampaign,{key});
  if(saved?.roster?.some(c=>c.name===name))return saved;
  await new Promise(resolve=>setTimeout(resolve,100));
 }
 throw Error('Builder did not persist character; page errors: '+errors.join('; ')+'\n'+(await page.locator('body').innerText()));
}
