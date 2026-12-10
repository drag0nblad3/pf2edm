import assert from 'node:assert/strict';
import {BUILDER_CLASSES,createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {ADDITIONAL_CLASS_OPTIONS} from '../src/data/characterBuilder/additionalClasses';
import {allClassSourceNames,classSourceFacts} from '../src/lib/characterSourceFacts';
import {sourceClassRankFloor} from '../src/lib/sourceClassProgression';
import {getClassWeaponRank} from '../src/lib/pf2eClassProgression';

assert.deepEqual(BUILDER_CLASSES.map(c=>c.name).sort(),allClassSourceNames());
for(const option of ADDITIONAL_CLASS_OPTIONS){
 const source=classSourceFacts(option.name)!;
 assert.equal(option.hpPerLevel,source.hp);
 for(let level=1;level<=8;level++){
  const draft=createRecommendedDraft(option.name,level);
  const sheet=buildCharacterSheetFromDraft(draft);
  assert.equal(sheet.className,option.name);
  assert.equal(sheet.level,level);
  const floor=sourceClassRankFloor(option.name,level)!;
  assert.equal(sheet.saves.fortitude,sheet.attributes.con+level+floor.fortitude);
  assert.equal(sheet.saves.reflex,sheet.attributes.dex+level+floor.reflex);
  assert.equal(sheet.saves.will,sheet.attributes.wis+level+floor.will);
  for(const category of ['simple','martial','advanced','unarmed'] as const)assert.equal(getClassWeaponRank(option.name,level,category,'club'),floor[category]);
 }
}
console.log('Eight additional class construction baselines through level 8');

import {directClassFeatureRecords,classLiteralFeatGrantRecords} from '../src/lib/compendium/directClassFeatureGrants';
import {createLevelAdvancementDraft,stageDirectClassFeatures} from '../src/lib/campaigns/levelAdvancementDraft';
const guardian=buildCharacterSheetFromDraft(createRecommendedDraft('Guardian',1));
for(const id of ['actions:4DYFJ4TUsNkgFBDb','actions:vhO1f7oTD2s3Ncg9','feats:jM72TjJ965jocBV8'])assert.equal(guardian.feats.filter(f=>f.publishedFeatSourceId===id).length,1);
assert.equal(guardian.hasShieldBlock,true);
assert.equal(directClassFeatureRecords('Guardian',1).unresolved.length,0);
assert.ok(directClassFeatureRecords('Exemplar',1).unresolved.includes('Divine Spark and Ikons'));
assert.equal(classLiteralFeatGrantRecords('Guardian',2,'class-features:U9t3cmF4eXFiF7oI'),undefined);
const guardian2={...guardian,level:2};
const draft=createLevelAdvancementDraft(guardian2)!;
const stage=stageDirectClassFeatures(guardian2,{...guardian2,level:3},draft);
assert.ok(stage.ok);
assert.equal(stage.unresolved.length,0);
assert.ok(stage.character.feats.some(f=>f.publishedFeatSourceId==='feats:I0BhPWqYf1bbzEYg'&&f.level===3));
const runesmith=buildCharacterSheetFromDraft(createRecommendedDraft('Runesmith',1));
const runeStage=stageDirectClassFeatures(runesmith,{...runesmith,level:2},createLevelAdvancementDraft(runesmith));
assert.ok(runeStage.ok);
assert.equal(runeStage.unresolved.length,0);
assert.ok(runeStage.character.feats.some(f=>f.publishedFeatSourceId==='feats:xWY5omyIcILNR7y1'&&f.level===2));
