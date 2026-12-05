import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 const url=process.env.ATLAS_URL??'http://127.0.0.1:8765/pf2edm/creature-browser/';
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes(' matches · '));
 assert.match(await page.locator('#revision').textContent(),/Deployed repository revision: [0-9a-f]{12}/);
 const sessions=await page.locator('#session option').evaluateAll(opts=>opts.filter(o=>o.value.includes(':')).map(o=>o.value));
 assert.ok(sessions.length>=1);
 await page.selectOption('#session',sessions.find(s=>s.endsWith(':1'))??sessions[0]);
 await page.waitForFunction(()=>document.querySelectorAll('#cards .card').length>0);
 assert.ok((await page.locator('#cards .card').first().textContent()).includes('Session '));
 await page.selectOption('#art','yes');
 await page.waitForFunction(()=>document.querySelector('#cards img')?.naturalWidth>0);
 await page.locator('#cards .card').first().click();
 await page.locator('#detail[open]').waitFor();
 assert.match(await page.locator('#detailBody').textContent(),/Session usage/);
 await page.locator('#close').click();
 const refreshed=page.waitForResponse(r=>r.url().includes('/creature-browser/catalog.json')&&r.ok());
 await page.locator('#refresh').click();await refreshed;
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes(' matches · '));
 assert.deepEqual(errors,[]);
 console.log('Pages creature atlas smoke passed');
}finally{await browser.close();}
