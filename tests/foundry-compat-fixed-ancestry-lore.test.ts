import assert from 'node:assert/strict';
import catalog from '../src/data/compendium/ancestry-fixed-lore-grants.json';
import {classifyImportedFeat} from '../src/lib/compendium/characterRules';
import {ancestryLoreGrants,ancestryTrainingPlan,mergeAncestryLores,ownedFixedAncestryLore} from '../src/lib/ancestryFeatEffects';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {BUILDER_ANCESTRIES} from '../src/data/characterBuilder/ancestries';
import type {SkillKey} from '../src/types/pf2e';

for(const row of catalog.records){
 const feat={...classifyImportedFeat(row.feat,'Ancestry',1),slot:'Ancestry Feat 1'};
 assert.equal(feat.publishedFeatSourceId,row.sourceId,row.feat+' pinned builder identity');
 const owned=ownedFixedAncestryLore([feat],1);
 assert.equal(owned.length,1,row.feat+' fixed grant');
 const skills=row.skills as SkillKey[];
 const training=ancestryTrainingPlan([skills[0]],[],[feat]);
 assert.ok(skills.every(skill=>training.locked.has(skill)),row.feat+' skill training');
 assert.equal(training.replacements,1,row.feat+' duplicate replacement');
 const initial=ancestryLoreGrants([feat],1,2).find(l=>l.name===row.name)!;
 assert.equal(initial.profRank,2,row.feat+' trained Lore');
 const advanced=mergeAncestryLores([initial],[feat],7,2).find(l=>l.name===row.name)!;
 assert.equal(advanced.profRank,row.additional?6:2,row.feat+' correct Lore progression');
 const existing=mergeAncestryLores([{name:row.name,profRank:8,modifier:17}],[feat],7,2);
 assert.equal(existing.length,1);
 assert.equal(existing[0].profRank,8);
 assert.equal(ownedFixedAncestryLore([{...feat,publishedFeatSourceId:undefined}],1).length,0);
 assert.equal(ownedFixedAncestryLore([{...feat,slot:undefined}],1).length,0);
 assert.equal(ownedFixedAncestryLore([{...feat,level:5}],1).length,0);
 assert.equal(ownedFixedAncestryLore([feat,feat],1).length,1);
}
for(const ancestryName of ['Tengu','Android']){
 const ancestry=BUILDER_ANCESTRIES.find(a=>a.name===ancestryName)!;
 assert.ok(ancestry?.heritages.length,ancestryName+' builder availability');
 const row=catalog.records.find(r=>r.feat===ancestryName+' Lore')!;
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName,
   heritageName:ancestry.heritages[0].name,selectedFeats:[row.feat],attachCompanion:false});
 assert.ok(sheet.feats.some(f=>f.publishedFeatSourceId===row.sourceId&&f.slot));
 assert.ok((row.skills as SkillKey[]).every(s=>sheet.skills[s].profRank>=2));
 assert.equal(sheet.lores.find(l=>l.name===row.name)?.profRank,2);
 assert.equal(sheet.feats.some(f=>f.name==='Additional Lore'&&f.extra===row.name&&f.slot===row.feat+' grant'),row.additional);
}
console.log('Fixed ancestry Lore: exact source acquisition, two skills, duplicate replacement, Lore rank and native builder examples passed');

import strikes from '../src/data/compendium/ancestry-fixed-strikes.json';
import {ancestryFeatWeapons} from '../src/lib/ancestryFeatEffects';
const mods={str:2,dex:3,con:1,int:0,wis:0,cha:0};
for(const row of strikes.records){
 const feat={...classifyImportedFeat(row.feat,'Ancestry',1),slot:'Ancestry Feat 1'};
 assert.equal(feat.publishedFeatSourceId,row.sourceId);
 const weapons=ancestryFeatWeapons([feat,feat],1,mods,2,0);
 assert.equal(weapons.length,1,row.feat+' unique natural weapon');
 const attack=weapons[0];
 assert.equal(attack.damageDie,row.strike.die);
 assert.equal(attack.damageType,row.strike.type);
 assert.equal(attack.group,row.strike.group);
 assert.equal(attack.weaponCategory,'unarmed');
 assert.deepEqual(attack.traits,row.strike.traits);
 assert.equal(attack.attackBonus,row.strike.traits.includes('finesse')?6:5);
 assert.equal(attack.damageBonus,2);
 assert.equal(ancestryFeatWeapons([{...feat,publishedFeatSourceId:undefined}],1,mods,2,0).length,0);
}
const kitsune=BUILDER_ANCESTRIES.find(a=>a.name==='Kitsune')!;
assert.ok(kitsune?.heritages.length);
const clawSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Kitsune',
 heritageName:kitsune.heritages[0].name,selectedFeats:['Retractable Claws'],attachCompanion:false});
assert.ok(clawSheet.weapons.some(w=>w.id==='ancestry-feat-J7BtszszVxpETMD7'&&w.damageDie===4&&w.traits.includes('agile')));
console.log('Fixed ancestry natural weapon grants use native character weapon construction');
