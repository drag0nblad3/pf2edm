import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root=new URL('../src/data/',import.meta.url);
const catalog=JSON.parse(readFileSync(new URL('compendium/equipment.json',root),'utf8'));
const cases=[
  {
    "f": "sessionTwoNodes03.ts",
    "id": "hs-s2-rear-breach",
    "name": "Aeon Stone (Western Star)",
    "gp": 150,
    "eid": "equipment:V5kv7e1r2qV2k3lf"
  },
  {
    "f": "sessionThreeNodes02.ts",
    "id": "hs-s3-arch-frequency",
    "name": "Staff of Air",
    "gp": 60,
    "eid": "equipment:8TEundYBdonchDj1"
  },
  {
    "f": "sessionFourNodes01.ts",
    "id": "hs-s4-trail-mud",
    "name": "Lifting Belt",
    "gp": 80,
    "eid": "equipment:g2oaOGSpttfH1q6W"
  },
  {
    "f": "sessionFiveNodes03.ts",
    "id": "hs-s5-reckon-ward",
    "name": "Wand of Legerdemain (1st-rank)",
    "gp": 100,
    "eid": "equipment:z2QXO8vl0VsXaI1E"
  },
  {
    "f": "sessionSixNodes01.ts",
    "id": "hs-s6-wreck-patch",
    "name": "Armor Potency (+1)",
    "gp": 160,
    "eid": "equipment:Ro3g2JpJXrKXVyEr"
  },
  {
    "f": "sessionSevenNodes01.ts",
    "id": "hs-s7-trapped-diver",
    "name": "Staff of Protection",
    "gp": 230,
    "eid": "equipment:4O00N0HoPz5ywNyz"
  },
  {
    "f": "sessionEightNodes01.ts",
    "id": "hs-s8-corin-currents",
    "name": "Resilient",
    "gp": 340,
    "eid": "equipment:eSjQgsl3pYkirOwk"
  },
  {
    "f": "sessionNineNodes02.ts",
    "id": "hs-s9-mod-baffles",
    "name": "Staff of Illumination",
    "gp": 425,
    "eid": "equipment:8No84rsBOCVCkXJK"
  }
];
test('optional Starstone treasure is linked to exact published equipment and prices',()=>{
 for(const {f,id,name,gp,eid} of cases){
  const source=readFileSync(new URL('campaigns/starstone/'+f,root),'utf8');
  const start=source.indexOf("id: '"+id+"'"); assert.ok(start>=0,id);
  const block=source.slice(start,source.indexOf('outcomes: {',start));
  assert.ok(block.includes('lootFound: {'),id);
  assert.ok(block.includes("equipmentSourceId: '"+eid+"'"),id);
  assert.ok(block.includes('gpValue: '+gp+','),id);
  const record=catalog.find(e=>e.id===eid);assert.ok(record,eid);assert.equal(record.n,name);assert.equal(record.priceGp,gp);
 }
});

test('noncombat customs route retains the rune, scroll and actual currency',()=>{
 const source=readFileSync(new URL('campaigns/starstone/sessionFiveNodes02.ts',root),'utf8');
 const start=source.indexOf("id: 'hs-s5-walkin-crate'");
 const block=source.slice(start,source.indexOf('outcomes: {',start));
 assert.ok(block.includes("equipmentSourceId: 'equipment:Ro3g2JpJXrKXVyEr'"));
 assert.ok(block.includes('goldFoundGp: 35'));
 assert.ok(block.includes('additionalLootFound:') && block.includes('Scroll of Water Breathing'));
});
test('the rescued scout bow is a published ranged weapon',()=>{
 const source=readFileSync(new URL('campaigns/starstone/sessionFourNodes01.ts',root),'utf8');
 const record=catalog.find(e=>e.id==='equipment:RapaDb10oJZOjujo');
 assert.equal(record.n,"Hunter's Bow"); assert.equal(record.priceGp,60); assert.equal(record.type,'weapon');
 assert.ok(source.includes("equipmentSourceId: 'equipment:RapaDb10oJZOjujo'"));
});
