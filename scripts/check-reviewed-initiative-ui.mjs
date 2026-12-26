import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readCommittedCampaign,completeFreeSkillChoices,waitForCommittedCharacter} from './browser-save-reader.mjs';

// Actual browser builder and App persistence callbacks, not a constructed
// character or injected approval. Engine settlement is separately exercised
// by automatic-integration-campaign-authority.test.mjs.
const browser=await chromium.launch({headless:true});
const key='wayfinder_chronicle_slots_v1';
const name='Reviewed Initiative Browser Pilot';
const documentId='feats:2kwXTUjYYhoAGySr';
try{
 const context=await browser.newContext({viewport:{width:1280,height:900}});
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const url='http://localhost:8765/pf2edm/';
 await page.goto(url,{waitUntil:'networkidle',timeout:60000});
 await page.getByRole('button',{name:'Back up all campaigns & progress'}).waitFor({timeout:30000});
 await page.waitForFunction(readCommittedCampaign,{key},{timeout:20000});
 // The reviewed General Feat 3 pilot is a legacy-save creation test, not a
 // tutorial recruit. Use a pre-Session-0 save fixture and leave all acquisition
 // and persistence callbacks under test untouched.
 await page.evaluate(async ({key})=>{
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('wayfinder-saves-v2',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  try {
   await new Promise((resolve,reject)=>{
    const tx=db.transaction('records','readwrite'),os=tx.objectStore('records'),req=os.get(key);
    req.onsuccess=()=>{const store=JSON.parse(req.result);const camp=store.campaigns.find(c=>c.id===store.activeCampaignId);camp.sessions=camp.sessions.filter(s=>s.sessionNumber!==0);os.put(JSON.stringify(store),key);};
    tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error);
   });
  }finally{db.close();}
 },{key});
 await page.reload({waitUntil:'networkidle',timeout:60000});
 await page.getByRole('button',{name:'Back up all campaigns & progress'}).waitFor({timeout:30000});
 await page.waitForFunction(readCommittedCampaign,{key},{timeout:20000});
 assert.ok(!(await page.evaluate(readCommittedCampaign,{key})).sessions.some(s=>s.sessionNumber===0));

 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Pathfinder Roster',exact:true}).click();
 await page.getByRole('button',{name:'Build Character',exact:true}).click();
 await page.getByPlaceholder(/e\.g\. Kaelen of Absalom/).fill(name);
 await page.getByText('Starting Level (1–20)',{exact:true}).locator('..').locator('select').selectOption('3');
 await page.getByRole('button',{name:/^Skills & Languages/}).click();
 // Ancestry extra languages are a required builder choice; pick distinct ones in order.
 for(let i=0;i<8;i++){
  const label=page.getByText(/^Languages — \d+\/\d+ extra choices$/);
  if(!await label.count())break;
  const m=(await label.textContent())?.match(/(\d+)\/(\d+)/);
  if(!m||m[1]===m[2])break;
  await page.locator('[data-builder-language][aria-pressed="false"]:enabled').first().click();
 }
 await completeFreeSkillChoices(page);
 await page.getByRole('button',{name:/^Feats/}).click();
 await page.getByRole('tab',{name:/^General/}).click();
 await page.getByText('Exact reviewed sources',{exact:true}).click();
 await page.getByLabel(/General Feat 3 — exact reviewed source/).selectOption(documentId);
 await page.getByRole('button',{name:'Review',exact:true}).click();
 await page.getByRole('button',{name:'Create Agent & Add to Lodge',exact:true}).click();
 const readCampaign=()=>page.evaluate(readCommittedCampaign,{key});
 const saved=await waitForCommittedCharacter(page,key,name,errors);
 const sheet=saved.roster.find(c=>c.name===name);
 assert.ok(sheet);assert.equal(sheet.source,'builder');assert.equal(sheet.level,3);
 const feat=sheet.feats.find(f=>f.name==='Incredible Initiative');
 assert.ok(feat);assert.equal(feat.slot,'General Feat 3');assert.equal(feat.sourceLink.documentId,documentId);
 const journal=saved.reviewedGeneralAcquisitions.filter(r=>r.characterId===sheet.id);
 assert.equal(journal.length,1);assert.equal(journal[0].campaignId,saved.id);
 assert.equal(journal[0].approvals.length,1);assert.equal(journal[0].approvals[0].ownerId,sheet.id);
 assert.equal(journal[0].approvals[0].documentId,documentId);
 assert.equal(journal[0].approvals[0].selectionKey,feat.sourceLink.selectionKey);
 assert.equal(journal[0].approvals[0].acquisitionId,feat.sourceLink.acquisitionId);
 await page.reload({waitUntil:'networkidle',timeout:60000});
 await page.getByRole('button',{name:'Back up all campaigns & progress'}).waitFor({timeout:30000});
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Pathfinder Roster',exact:true}).click();
 await page.getByText(name,{exact:true}).first().waitFor({timeout:20000});
 const reloaded=await readCampaign();
 assert.deepEqual(reloaded.reviewedGeneralAcquisitions.filter(r=>r.characterId===sheet.id),journal);
 assert.equal(reloaded.roster.find(c=>c.id===sheet.id).feats.find(f=>f.name==='Incredible Initiative').sourceLink.documentId,documentId);
 if(errors.length)throw Error(errors.join('\n'));
 console.log('Browser: actual explicit general-slot creation, roster callback, campaign journal and reload passed.');
}finally{await browser.close();}
