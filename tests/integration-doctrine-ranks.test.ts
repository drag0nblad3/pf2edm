import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {getReviewedEarlyClericRanks,getClassWeaponRank} from '../src/lib/pf2eClassProgression';
import {ARMOR_CATALOG,createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';
const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const archive=loadArchive(root);
const raw=(file:string,id:string)=>{
 const pack=archive.manifest.packs.flatMap((p:any)=>p.source?.files??[]).find((f:any)=>f.file===file);
 const bytes=fs.readFileSync(root+file);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),pack.sha256);
 const row=bytes.toString('utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line)).find(r=>r.id===id);
 assert.ok(row,id);return row;
};
const cleric=raw('classes-001.jsonl','classes:EizrWvUPMS67Pahd');
assert.deepEqual(cleric.system.defenses,{heavy:0,light:0,medium:0,unarmored:1});
assert.equal(cleric.system.savingThrows.fortitude,1);
assert.equal(cleric.system.attacks.martial,0);
const feature=(id:string)=>raw('class-features-001.jsonl','class-features:'+id).system.subfeatures?.proficiencies;
assert.deepEqual(feature('xxkszluN9icAiTO4'),{fortitude:{rank:2},light:{rank:1},medium:{rank:1}});
assert.deepEqual(feature('D34mPo29r1J3DPaX'),{martial:{rank:1}});
assert.deepEqual(feature('sa7BWfnyCswAvBVa'),{fortitude:{rank:2}});
assert.equal(cleric.system.items['6j8f7'].level,1);
assert.equal(cleric.system.items['Awo2e'].level,3);
const encounter:CombatEncounterData={id:'doctrine-ranks',title:'Doctrine',subtitle:'Fixture',description:'Native proficiency projection',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
for(const level of [1,2,3,4,5,6,7,8])for(const subclassName of ['Warpriest','Cloistered Cleric','Not a Warpriest','']){
 const war=subclassName==='Warpriest',cloister=subclassName==='Cloistered Cleric';
 const fort=war||(cloister&&level>=3)?4:2;
 const martial=war?(level>=7?4:level>=3?2:0):0;
 const simple=war&&level>=7?4:2;
 const spell=cloister&&level>=7?4:2;
 const ranks=getReviewedEarlyClericRanks('Cleric',level,subclassName)!;
 assert.equal(ranks.fortitude,fort);assert.equal(ranks.martial,martial);assert.equal(ranks.spell,spell);
 assert.equal(getClassWeaponRank('Cleric',level,'martial','sword',undefined,subclassName),martial);
 assert.equal(getClassWeaponRank('Cleric',level,'advanced','sword',undefined,subclassName),0);
 assert.equal(getClassWeaponRank('Cleric',level,'simple','knife',undefined,subclassName),simple);
 for(const armor of ARMOR_CATALOG){
  const expectedRank=armor.category==='unarmored'||(war&&(armor.category==='light'||armor.category==='medium'))?2:0;
  assert.equal(ranks.armor[armor.category],expectedRank);
  const draft={...createRecommendedDraft('Cleric',level),subclassName,armorId:armor.id,primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none',selectedFeats:[]};
  const sheet=buildCharacterSheetFromDraft(draft);
  assert.equal(sheet.saves.fortitude,sheet.attributes.con+level+fort);
  assert.equal(sheet.ac,10+Math.min(sheet.attributes.dex,armor.dexCap)+armor.acBonus+(expectedRank?level+expectedRank:0));
  const sword=sheet.weapons.find(w=>w.id==='wpn-b-longsword');
  assert.ok(sword,'Stable weapon ID must survive potency and striking display prefixes');
  assert.equal(sword.attackBonus,sheet.attributes.str+(martial?level+martial:0));
  const actor=initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!;
  assert.equal(actor.saves.fortitude,sheet.saves.fortitude);
  assert.equal(actor.ac,sheet.ac);
 }
}
assert.equal(getReviewedEarlyClericRanks('Cleric',9,'Warpriest'),undefined);
assert.equal(getReviewedEarlyClericRanks('Wizard',3,'Warpriest'),undefined);
console.log('Pinned Cleric base and doctrine ranks across levels 1–8, armor categories, martial attacks and encounter projection passed.');
