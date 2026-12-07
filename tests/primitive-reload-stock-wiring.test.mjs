import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from '../scripts/audit-content-fidelity.mjs';
import {classifyReloadStock,probeReloadStock} from '../scripts/primitive-reload-stock-wiring.mjs';
const archive=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const manifest=JSON.parse(readFileSync(new URL('../data/pf2e-source/manifest.json',import.meta.url),'utf8'));
const roots=readSourcePacks(archive,manifest,['pathfinder-monster-core']);
for(const [id,weaponId,ammoId] of [
 ['2k0JX3RFTVRf0KS2','ib3hNOxGFodAt0fV','WL2UAhD3FFsA1ymO'],
 ['63gNd2JNUDcAjYzo','2vwlAmF93myITMjw','lAj5MLMgEuc6F4ov']
]){
 const root=roots.find(r=>r.sourceId===id);assert.ok(root);
 const strike=root.items.find(i=>i.sourceId===weaponId);assert.ok(strike);
 const row=classifyReloadStock(root,strike);
 assert.equal(row.stage,'stock-binding-candidate',JSON.stringify(row));
 assert.equal(row.ammoId,root.id+'/item:'+ammoId);assert.equal(row.quantity,20);
 assert.equal(row.productionActivated,false);assert.equal(row.initialReadiness,'held');assert.deepEqual(probeReloadStock(row),{fixtureUses:20,exhaustionRejected:true,foreignEncounterRejected:true});
 const edited=structuredClone(root),ammo=edited.items.find(i=>i.sourceId===ammoId);
 ammo.system.quantity=0;assert.equal(classifyReloadStock(edited,strike).reason,'nonordinary-ammunition-stock');
 ammo.system.quantity=20;edited.items.push({...ammo,sourceId:'duplicate',id:edited.id+'/item:duplicate'});
 assert.equal(classifyReloadStock(edited,strike).reason,'ambiguous-or-missing-ammunition');
 const mismatch=structuredClone(root);mismatch.items.find(i=>i.id===row.weaponId).system.range++;
 assert.equal(classifyReloadStock(mismatch,strike).reason,'carried-weapon-mechanical-mismatch');
 assert.deepEqual(classifyReloadStock(mismatch,strike).mismatches,['range-increment']);
 mismatch.items.find(i=>i.id===row.weaponId).system.equipped.handsHeld=0;
 assert.deepEqual(classifyReloadStock(mismatch,strike).mismatches,['held-hands','range-increment']);
 const shared=structuredClone(root);const other=shared.items.find(i=>i.id===row.weaponId);
 shared.items.push({...other,id:shared.id+'/item:other',sourceId:'other',name:'Other weapon'});
 assert.equal(classifyReloadStock(shared,strike).reason,'shared-ammunition-or-strike-selection');
 const stowed=structuredClone(root),stowedWeapon=stowed.items.find(i=>i.id===row.weaponId);
 stowedWeapon.system.equipped.carryType='worn';stowedWeapon.system.equipped.handsHeld=0;
 const worn=classifyReloadStock(stowed,strike);assert.equal(worn.stage,'stock-binding-candidate');assert.equal(worn.initialReadiness,'requires-draw');assert.equal(worn.requiredHands,1);assert.equal(worn.productionActivated,false);assert.ok(worn.remainingOwners.includes('draw-and-stow-action-owner'));assert.equal(probeReloadStock(worn).fixtureUses,20);
 stowedWeapon.system.range++;assert.equal(classifyReloadStock(stowed,strike).reason,'carried-weapon-mechanical-mismatch');
 const forged={...strike,id:strike.id+'-forged'};assert.equal(classifyReloadStock(root,forged).reason,'invalid-source-identity');
 const tampered=structuredClone(strike);tampered.system.bonus.value++;assert.equal(classifyReloadStock(root,tampered).reason,'invalid-source-identity');
}
console.log('Pinned crossbow and sling stock candidate and native finite ledger regressions passed');
