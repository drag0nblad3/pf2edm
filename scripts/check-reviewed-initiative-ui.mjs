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
// Opens the Arena on a phone after changing roster heroes by name, such as a Perception high enough to act first.
// Only an imported sheet's total stands as stated; the app works out a premade hero's Perception itself.
async function phoneArena(heroes){
 const context=await browser.newContext({viewport:{width:360,height:640}});
 const page=await context.newPage();
 page.setDefaultTimeout(20000);
 await page.goto('http://localhost:8765/pf2edm/',{waitUntil:'networkidle',timeout:60000});
 await waitForCommittedCharacter(page,key,Object.keys(heroes)[0]);
 await page.evaluate(({key,heroes})=>new Promise((resolve,reject)=>{
  const open=indexedDB.open('wayfinder-saves-v2');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const tx=open.result.transaction('records','readwrite'),store=tx.objectStore('records'),read=store.get(key);
   read.onsuccess=()=>{
    const saves=JSON.parse(read.result);
    for(const campaign of saves.campaigns)for(const hero of campaign.roster)if(heroes[hero.name])Object.assign(hero,heroes[hero.name],{source:'import'});
    store.put(JSON.stringify(saves),key);
   };
   tx.oncomplete=()=>{open.result.close();resolve();};
   tx.onabort=tx.onerror=()=>reject(tx.error);
  };
 }),{key,heroes});
 await page.reload({waitUntil:'networkidle',timeout:60000});
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Arena'}).click();
 return {context,page,deck:page.locator('.combat-dock-pane')};
}
// A spell search one caster typed once hid the next caster's spells, and both casters' feats.
async function checkFiltersStayWithTheirCharacter(){
 const {context,page,deck}=await phoneArena({Kyra:{perception:90},Ezren:{perception:60}});
 const search=deck.getByPlaceholder('Search spells');
 await deck.getByText('Kyra').first().waitFor();
 await deck.getByRole('button',{name:'Spells',exact:true}).click();
 await search.fill('no such spell');
 await deck.getByText('No spells match these filters.').waitFor();
 await deck.getByRole('button',{name:/End Turn/i}).click();
 await deck.getByText('Ezren').first().waitFor();
 await deck.getByRole('button',{name:'Spells',exact:true}).click();
 assert.equal(await search.inputValue(),'','the next caster starts with their own empty search');
 assert.equal(await deck.getByText('No spells match these filters.').count(),0,"the next caster's spells are listed");
 await page.reload({waitUntil:'networkidle',timeout:60000});
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Roster'}).click();
 const hero=name=>page.getByText(name,{exact:true}).first(),sheetSearch=page.getByPlaceholder('Search spells');
 await hero('Kyra').click();
 await page.getByRole('button',{name:/^Spellcasting/}).click();
 await sheetSearch.fill('heal');
 await hero('Ezren').click();
 assert.equal(await sheetSearch.inputValue(),'','another sheet does not take over the search');
 await hero('Kyra').click();
 assert.equal(await sheetSearch.inputValue(),'heal','the first sheet keeps its own search');
 await context.close();
}
// A kineticist's turn on a phone: the tabs stay in view and the Spells list, impulses included,
// can be scrolled to its end. Elemental Blast is set there, then its target is picked on the map.
async function checkPhoneDeckScroll(){
 const {context,page,deck}=await phoneArena({Valeros:{className:'Kineticist',subclass:'Single Gate: Wood',specials:['Wood Gate'],perception:60}});
 await deck.getByRole('button',{name:'Spells',exact:true}).click();
 // The aura is kept up while exploring, so the fight opens with it and nobody spends an action.
 await deck.getByRole('button',{name:'Dismiss',exact:true}).waitFor();
 assert.equal(await deck.getByRole('button',{name:/^Channel/}).count(),0,'the kinetic aura is already up');
 const last=deck.getByRole('button',{name:'2◆',exact:true});
 const onScreen=locator=>locator.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit===e||e.contains(hit);});
 await last.waitFor();
 // Scroll by wheel, as a thumb would; scrollIntoView also moves clipped boxes nobody can scroll.
 const box=await deck.boundingBox();
 await page.mouse.move(box.x+box.width/2,box.y+box.height*.8);
 for(let i=0;i<20&&!await onScreen(last);i++){await page.mouse.wheel(0,40);await page.waitForTimeout(100);}
 assert.ok(await onScreen(last),'the Elemental Blast buttons can be scrolled to');
 assert.ok(await onScreen(deck.getByRole('button',{name:'Strike',exact:true})),'the tabs stay in view');
 await last.click();
 await page.getByText('Elemental Blast · Choose target').waitFor();
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 assert.ok(await last.isEnabled(),'cancelling the aim spends nothing');
 await context.close();
}
try{
 const context=await browser.newContext({viewport:{width:1280,height:900}});
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const url='http://localhost:8765/pf2edm/';
 await page.goto(url,{waitUntil:'networkidle',timeout:60000});
 await page.getByRole('navigation',{name:'Grand Lodge Campaign Sections'}).waitFor({timeout:30000});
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
 await page.getByRole('navigation',{name:'Grand Lodge Campaign Sections'}).waitFor({timeout:30000});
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
 await page.getByRole('navigation',{name:'Grand Lodge Campaign Sections'}).waitFor({timeout:30000});
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Pathfinder Roster',exact:true}).click();
 await page.getByText(name,{exact:true}).first().waitFor({timeout:20000});
 const reloaded=await readCampaign();
 assert.deepEqual(reloaded.reviewedGeneralAcquisitions.filter(r=>r.characterId===sheet.id),journal);
 assert.equal(reloaded.roster.find(c=>c.id===sheet.id).feats.find(f=>f.name==='Incredible Initiative').sourceLink.documentId,documentId);
 if(errors.length)throw Error(errors.join('\n'));
 await checkPhoneDeckScroll();
 await checkFiltersStayWithTheirCharacter();
 console.log('Browser: actual explicit general-slot creation, roster callback, campaign journal and reload passed; phone combat deck scrolls; filters stay with their character.');
}finally{await browser.close();}
