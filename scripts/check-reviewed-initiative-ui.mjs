import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readCommittedCampaign} from './browser-save-reader.mjs';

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
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Pathfinder Roster',exact:true}).click();
 await page.getByRole('button',{name:'Build Character',exact:true}).click();
 await page.getByPlaceholder(/e\.g\. Kaelen of Absalom/).fill(name);
 await page.getByText('Starting Level (1–20)',{exact:true}).locator('..').locator('select').selectOption('3');
 // Ancestry extra languages are a required builder choice; pick distinct ones in order.
 for(let i=0;i<8;i++){
  const label=page.getByText(/^Languages — \d+\/\d+ extra choices$/);
  if(!await label.count())break;
  const m=(await label.textContent())?.match(/(\d+)\/(\d+)/);
  if(!m||m[1]===m[2])break;
  await label.locator('..').locator('button').nth(i).click();
 }
 await page.getByRole('button',{name:'3. Skills & Feats',exact:true}).click();
 // Complete the actual builder's required trained skill selections.
 for(const skill of ['acrobatics','medicine','intimidation']){
  const button=page.locator(`[data-builder-skill="${skill}"]`);
  assert.ok(await button.isEnabled());
  if(await button.getAttribute('aria-pressed')!=='true')await button.click();
 }
 await page.getByText('Trained Skills (3 / 3 Free Picks Used)',{exact:true}).waitFor();
 await page.getByLabel(/General Feat 3 — exact reviewed source/).selectOption(documentId);
 await page.getByRole('button',{name:'5. Review',exact:true}).click();
 await page.getByRole('button',{name:'Create Agent & Add to Lodge',exact:true}).click();
 const readCampaign=()=>page.evaluate(readCommittedCampaign,{key});
 // Poll the actual resolved IndexedDB snapshot in Node, rather than treating
 // an asynchronous browser predicate as a synchronous truthy observation.
 let saved;
 const deadline=Date.now()+20000;
 while(Date.now()<deadline){
  const candidate=await readCampaign();
  if(candidate?.roster?.some(c=>c.name===name)){saved=candidate;break;}
  await new Promise(resolve=>setTimeout(resolve,100));
 }
 if(!saved)throw new Error('Builder did not persist character; page errors: '+errors.join('; ')+'\n'+(await page.locator('body').innerText()));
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
