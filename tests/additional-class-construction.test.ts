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
