import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readCommittedCampaign,completeFreeSkillChoices,waitForCommittedCharacter} from './browser-save-reader.mjs';

// A cleric's deity and Divine Font and a wizard's school are ordinary class
// choices: a player creates either without DM Mode or an approval prompt, and
// the materialized owner and campaign journal are committed together.
const browser=await chromium.launch({headless:true});
const key='wayfinder_chronicle_slots_v1';
const url='http://localhost:8765/pf2edm/';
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
 if(errors.length)throw Error(errors.join('\n'));
 console.log('Browser: player-made cleric of Nethys and school wizard, atomic journal and reload passed.');
}finally{await browser.close();}
