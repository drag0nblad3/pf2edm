import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readCommittedCampaign,completeFreeSkillChoices,waitForCommittedCharacter} from './browser-save-reader.mjs';

// A cleric's deity and Divine Font and a wizard's school are ordinary class
// choices: a player creates either without DM Mode or an approval prompt, and
// the materialized owner and campaign journal are committed together.
const browser=await chromium.launch({headless:true});
const key='wayfinder_chronicle_slots_v1';
const url='http://localhost:8765/pf2edm/';

// Session 1 on a phone: tapping a landmark and then its provisioner button opens each
// over the map, a purchase debits the purse, and closing leaves the page where it was.
async function checkSessionShop(){
 const context=await browser.newContext({viewport:{width:390,height:844}});
 const page=await context.newPage();
 page.setDefaultTimeout(20000);
 await page.goto(url,{waitUntil:'networkidle',timeout:60000});
 await page.waitForFunction(readCommittedCampaign,{key},{timeout:20000});
 await page.evaluate(key=>new Promise((resolve,reject)=>{
  const open=indexedDB.open('wayfinder-saves-v2');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const tx=open.result.transaction('records','readwrite'),store=tx.objectStore('records'),read=store.get(key);
   read.onsuccess=()=>{
    const saves=JSON.parse(read.result);
    const start=value=>{
     if(!value||typeof value!=='object')return;
     if(Array.isArray(value.activePartyIds))value.activeSessionId='session-01-confirmation-absalom';
     Object.values(value).forEach(start);
    };
    start(saves);
    store.put(JSON.stringify(saves),key);
   };
   tx.oncomplete=()=>{open.result.close();resolve();};
   tx.onerror=()=>reject(tx.error);
  };
 }),key);
 await page.reload({waitUntil:'networkidle',timeout:60000});
 await page.locator('button:enabled',{hasText:'Resume Session 1'}).last().click();
 await page.locator('button:visible',{hasText:'Quartermaster Bra'}).first().click();
 const inView=async(sheet,name)=>{
  await sheet.waitFor();
  const box=await sheet.boundingBox();
  assert.ok(box.y>=0&&box.y+box.height<=845,`${name} opens on screen (${box.y} to ${box.y+box.height})`);
 };
 const scroll=await page.evaluate(()=>window.scrollY);
 const landmark=page.getByRole('dialog',{name:/Quartermaster Bramble/});
 await inView(landmark,'the landmark');
 await landmark.getByRole('button',{name:/Browse Provisioner/}).click();
 const shop=page.getByRole('dialog',{name:'Outfitter shop'});
 await inView(shop,'the shop');
 const purse=shop.getByText(/^Party Purse:/);
 const gold=await purse.textContent();
 await shop.getByRole('button',{name:/^Buy (supply|to vault)$/}).first().click();
 await page.getByRole('status').filter({hasText:/^Bought /}).waitFor();
 assert.notEqual(await purse.textContent(),gold);
 await shop.getByRole('button',{name:'Close'}).click();
 await shop.waitFor({state:'detached'});
 await landmark.getByRole('button',{name:'Close'}).click();
 await landmark.waitFor({state:'detached'});
 assert.equal(await page.evaluate(()=>window.scrollY),scroll,'the page did not move');
 await context.close();
}
try{
 const context=await browser.newContext({viewport:{width:1280,height:900}});
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const dialogs=[];
 page.on('dialog',async d=>{dialogs.push(d.message());await d.dismiss();});
 await page.goto(url,{waitUntil:'networkidle',timeout:60000});
 await page.getByRole('button',{name:'Back up all campaigns & progress'}).waitFor({timeout:30000});
 await page.waitForFunction(readCommittedCampaign,{key},{timeout:20000});
 const readCampaign=()=>page.evaluate(readCommittedCampaign,{key});
 const openBuilder=async(name,className)=>{
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Pathfinder Roster',exact:true}).click();
  await page.getByRole('button',{name:'Build Character',exact:true}).click();
  await page.getByPlaceholder(/e\.g\. Kaelen of Absalom/).fill(name);
  await page.getByRole('button',{name:/^Class/}).click();
  await page.getByRole('combobox',{name:'Class',exact:true}).selectOption(className);
  if(className==='Wizard')await page.getByLabel('Arcane thesis').selectOption('Spell Substitution');
  await page.getByRole('button',{name:/^Skills & Languages/}).click();
  // Extra languages follow the final Int modifier, so pick them after choosing the class.
  for(let i=0;i<8;i++){
   const label=page.getByText(/^Languages — \d+\/\d+ extra choices$/);
   if(!await label.count())break;
   const m=(await label.textContent())?.match(/(\d+)\/(\d+)/);
   if(!m||m[1]===m[2])break;
   await page.locator('[data-builder-language][aria-pressed="false"]:enabled').first().click();
  }
  await completeFreeSkillChoices(page);
  await page.getByRole('button',{name:/^Class/}).click();
 };
 const create=async name=>{
  await page.getByRole('button',{name:'Review',exact:true}).click();
  await page.getByRole('button',{name:'Create Agent & Add to Lodge',exact:true}).click();
  const saved=await waitForCommittedCharacter(page,key,name,errors);
  const sheet=saved.roster.find(c=>c.name===name),approval=saved.restrictedSpellJournal.approvals.find(a=>a.ownerId===sheet.id);
  assert.equal(sheet.source,'builder');
  assert.equal(saved.restrictedSpellJournal.campaignId,saved.id);
  return {saved,sheet,approval};
 };
 await openBuilder('Cleric of Nethys Browser Pilot','Cleric');
 // A cleric cannot be created until a deity is chosen.
 await page.getByRole('button',{name:'Review',exact:true}).click();
 await page.getByRole('button',{name:'Create Agent & Add to Lodge',exact:true}).click();
 await page.getByRole('list',{name:'Still needed on this step'}).filter({hasText:'Choose a deity and Divine Font'}).waitFor();
 assert.equal((await readCampaign()).roster.some(c=>c.name==='Cleric of Nethys Browser Pilot'),false);
 await page.getByRole('button',{name:/Choose deity and Divine Font/}).click();
 await page.getByLabel('Search choose deity and divine font').fill('Nethys');
 await page.getByRole('button',{name:/^Nethys — Heal/}).click();
 const cleric=await create('Cleric of Nethys Browser Pilot');
 assert.equal(cleric.approval.kind,'font');
 assert.equal(cleric.sheet.ancestry,'Human');
 assert.equal(cleric.sheet.spellcasters[0].fontAcquisition.deityId,cleric.approval.deityId);
 assert.equal(cleric.sheet.spellcasters[0].preparedSlots[1].filter(s=>s.font&&s.spellName==='Heal').length,4);

 await openBuilder('School Wizard Browser Pilot','Wizard');
 await page.getByLabel('Choose arcane school curriculum').selectOption({label:'School of Battle Magic'});
 const {saved,sheet,approval}=await create('School Wizard Browser Pilot');
 assert.equal(approval.kind,'curriculum');
 assert.equal(approval.schoolId,sheet.spellcasters[0].curriculum.schoolId);
 assert.equal(approval.ownerId,sheet.spellcasters[0].curriculum.ownerId);
 assert.equal(sheet.spellcasters[0].preparedSlots[1].filter(s=>s.curriculum).length,1);
 assert.deepEqual(dialogs,[],'no approval prompt');
 await page.reload({waitUntil:'networkidle',timeout:60000});
 await page.getByRole('button',{name:'Back up all campaigns & progress'}).waitFor({timeout:30000});
 const restored=await readCampaign();
 assert.deepEqual(restored.restrictedSpellJournal,saved.restrictedSpellJournal);
 assert.deepEqual(restored.roster.find(c=>c.id===sheet.id).spellcasters[0].curriculum,sheet.spellcasters[0].curriculum);
 await checkSessionShop();
 if(errors.length)throw Error(errors.join('\n'));
 console.log('Browser: player-made cleric of Nethys and school wizard, atomic journal and reload, and Session 1 shop passed.');
}finally{await browser.close();}
