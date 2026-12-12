import assert from 'node:assert/strict';
import {classifyImportedFeat} from '../src/lib/compendium/characterRules';
import {ancestryFeatInnateCasters,ancestryFeatCantripOptions} from '../src/lib/ancestryFeatMagic';
const casters=(feats:Parameters<typeof ancestryFeatInnateCasters>[0],choices:Parameters<typeof ancestryFeatInnateCasters>[3],level=1)=>ancestryFeatInnateCasters(feats,'','',choices,undefined,level,2,2);
import {multiTraditionAncestryCantrips} from '../src/lib/ancestryFeatMagic';
import {heritageInnateCaster,resolveHeritageMagic} from '../src/lib/ancestryHeritageRules';
for(const row of multiTraditionAncestryCantrips){
 const level=row.feat==='No Hands, No Problem'?5:1;
 const feat={...classifyImportedFeat(row.feat,'Ancestry',level),slot:'Ancestry Feat '+level};
 assert.equal(feat.publishedFeatSourceId,row.sourceId);
 const options=ancestryFeatCantripOptions(row.feat,'','');
 assert.ok(row.traditions.every(tr=>options.some(s=>s.tradition===tr)));
 assert.equal(casters([feat],undefined,level).length,0);
 assert.equal(casters([feat],{[row.feat]:'invalid'},level).length,0);
 for(const tr of row.traditions){
  const choice=options.find(s=>s.tradition===tr)!;
  const profile=casters([feat],{[row.feat]:choice.n},level)[0];
  assert.equal(profile.tradition,tr);
  assert.equal(profile.spells[0].name,choice.spellName);
  assert.equal(casters([{...feat,slot:undefined}],{[row.feat]:choice.n},level).length,0);
 }
}
assert.ok(ancestryFeatCantripOptions('Gremlin Cantrips','','').every(s=>s.dm?.some(d=>d.t!=='healing')));
const feyCantrips={...classifyImportedFeat('Fey Cantrips','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(feyCantrips.publishedFeatSourceId,'feats:gozOYxLVx7PQvOSj');
const feyCaster=(heritage:string)=>ancestryFeatInnateCasters([feyCantrips,feyCantrips],'Sprite',heritage,undefined,undefined,1,2,2);
assert.deepEqual(feyCaster('Pixie Sprite')[0].spells.map(s=>s.name),['Figment','Light']);
assert.deepEqual(feyCaster('Kirakor Sprite')[0].spells.map(s=>s.name),['Figment','Light','Detect Magic']);
assert.deepEqual(feyCaster('Draxie Sprite')[0].spells.map(s=>s.name),['Figment','Light','Prestidigitation']);
assert.equal(feyCaster('Gandharva')[0].tradition,'divine');
assert.equal(feyCaster('Pixie Sprite').length,1);
assert.deepEqual(heritageInnateCaster('Fetchling','Bright Fetchling',undefined,1,2,2)?.spells.map(s=>s.name),['Light','Shield']);
assert.equal(resolveHeritageMagic('Yaksha','Respite of Loam and Leaf',undefined).complete,false);
assert.equal(heritageInnateCaster('Yaksha','Respite of Loam and Leaf',{cantrip:'Guidance'},1,2,2)?.spells[0].name,'Guidance');
assert.equal(heritageInnateCaster('Elf','Bright Fetchling',undefined,1,2,2),undefined);
console.log('Multi-tradition choices, damaging-only cantrips and simultaneous ancestry/heritage spell grants passed');

