import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readCommittedCampaign,completeFreeSkillChoices,waitForCommittedCharacter} from './browser-save-reader.mjs';

// Native browser boundary: a selection alone cannot create a restricted
// acquisition. Cancel does not create a fallback sheet. Explicit GM approval
// commits the actual materialized owner and campaign journal together.
const browser=await chromium.launch({headless:true});
const key='wayfinder_chronicle_slots_v1';
const name='Restricted Wizard Browser Pilot';
const url='http://localhost:8765/pf2edm/';
try{
 const context=await browser.newContext({viewport:{width:1280,height:900}});
 await context.addInitScript(()=>localStorage.setItem('wayfinder:dm-mode','1'));
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url,{waitUntil:'networkidle',timeout:60000});
 await page.getByRole('button',{name:'Back up all campaigns & progress'}).waitFor({timeout:30000});
 await page.waitForFunction(readCommittedCampaign,{key},{timeout:20000});
 const readCampaign=()=>page.evaluate(readCommittedCampaign,{key});
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Pathfinder Roster',exact:true}).click();
 await page.getByRole('button',{name:'Build Character',exact:true}).click();
 await page.getByPlaceholder(/e\.g\. Kaelen of Absalom/).fill(name);
 await page.getByRole('button',{name:/^2\. Class/}).click();
 await page.getByText('Class',{exact:true}).locator('..').locator('select').selectOption('Wizard');
 await page.getByLabel('Arcane thesis').selectOption('Spell Substitution');
 await page.getByRole('button',{name:/^1\. Identity/}).click();
 // Extra languages follow the final Int modifier, so pick them after choosing Wizard.
 for(let i=0;i<8;i++){
  const label=page.getByText(/^Languages — \d+\/\d+ extra choices$/);
  if(!await label.count())break;
  const m=(await label.textContent())?.match(/(\d+)\/(\d+)/);
  if(!m||m[1]===m[2])break;
  await page.locator('[data-builder-language][aria-pressed="false"]:enabled').first().click();
 }
 await page.getByRole('button',{name:'3. Skills & Feats',exact:true}).click();
 await completeFreeSkillChoices(page);
 await page.getByRole('button',{name:'4. Gear & Spells',exact:true}).click();
 await page.getByLabel('Confirm reviewed curriculum').selectOption({label:'School of Battle Magic'});
 await page.getByRole('button',{name:'5. Review',exact:true}).click();
 const create=page.getByRole('button',{name:'Create Agent & Add to Lodge',exact:true});
 let reviewText='';
 page.once('dialog',async d=>{reviewText=d.message();await d.dismiss();});
 await create.click();
 await page.getByRole('alert').filter({hasText:'Restricted creation rejected'}).waitFor();
 assert.match(reviewText,/GM review required/);
 assert.equal((await readCampaign()).roster.some(c=>c.name===name),false);
 page.once('dialog',async d=>{reviewText=d.message();await d.accept();});
 await create.click();
 const saved=await waitForCommittedCharacter(page,key,name,errors);
 const sheet=saved.roster.find(c=>c.name===name);
 const approval=saved.restrictedSpellJournal.approvals.find(a=>a.ownerId===sheet.id);
 assert.equal(sheet.source,'builder');
 assert.equal(approval.kind,'curriculum');
 assert.equal(approval.schoolId,sheet.spellcasters[0].curriculum.schoolId);
 assert.equal(approval.ownerId,sheet.spellcasters[0].curriculum.ownerId);
 assert.ok(reviewText.includes(approval.ownerId));
 assert.equal(saved.restrictedSpellJournal.campaignId,saved.id);
 assert.equal(sheet.spellcasters[0].preparedSlots[1].filter(s=>s.curriculum).length,1);
 await page.reload({waitUntil:'networkidle',timeout:60000});
 await page.getByRole('button',{name:'Back up all campaigns & progress'}).waitFor({timeout:30000});
 const restored=await readCampaign();
 assert.deepEqual(restored.restrictedSpellJournal,saved.restrictedSpellJournal);
 assert.deepEqual(restored.roster.find(c=>c.id===sheet.id).spellcasters[0].curriculum,sheet.spellcasters[0].curriculum);
 if(errors.length)throw Error(errors.join('\n'));
 console.log('Browser: restricted selection, canceled review, explicit approval, atomic journal and reload passed.');
}finally{await browser.close();}
