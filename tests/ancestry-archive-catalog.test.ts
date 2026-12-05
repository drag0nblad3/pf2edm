import assert from 'node:assert/strict';
import {ARCHIVE_ANCESTRIES,ARCHIVE_HERITAGES,archiveAncestry} from '../src/data/characterBuilder/ancestryArchive';
import {BUILDER_ANCESTRIES} from '../src/data/characterBuilder/ancestries';
import {ancestryStartingLanguages,ancestryLanguagePlan,resolveAncestryVision,matchesAncestryFeat} from '../src/lib/ancestryFeatSlots';
import {defaultAncestrySize} from '../src/lib/rules/combat/gridGeometry';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
assert.equal(BUILDER_ANCESTRIES.length,ARCHIVE_ANCESTRIES.length);
assert.equal(BUILDER_ANCESTRIES[0].name,'Human');
assert.equal(BUILDER_ANCESTRIES[0].heritages[0].name,'Versatile Human');
for(const source of ARCHIVE_ANCESTRIES){
 const builder=BUILDER_ANCESTRIES.find(x=>x.sourceId===source.id)!;
 assert.ok(builder);assert.equal(builder.hp,source.hp);assert.equal(builder.speedFt,source.speedFt);assert.equal(builder.freeBoosts,source.freeBoosts);assert.deepEqual(builder.fixedBoosts,source.fixedBoosts);assert.equal(builder.flaw,source.flaw);
 assert.equal(defaultAncestrySize(source.name),source.size);assert.equal(resolveAncestryVision(source.name,''),source.vision);assert.deepEqual(ancestryStartingLanguages(source.name),source.languages);
 for(const h of ARCHIVE_HERITAGES.filter(h=>h.ancestry===source.name||h.ancestry===null))assert.ok(builder.heritages.some(x=>x.sourceId===h.id),source.name+' / '+h.name);
 for(const h of builder.heritages.filter(h=>h.sourceId)){const raw=ARCHIVE_HERITAGES.find(x=>x.id===h.sourceId)!;assert.ok(raw.ancestry===null||raw.ancestry===source.name);}
 assert.equal(new Set(builder.heritages.map(h=>h.name)).size,builder.heritages.length);
 const picks=(['str','dex','con','int','wis','cha'] as const).filter(k=>!source.fixedBoosts.includes(k)).slice(0,source.freeBoosts);
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:source.name,heritageName:builder.heritages[0].name,ancestryFreeBoosts:picks,selectedFeats:[]});
 assert.equal(sheet.ancestry,source.name);assert.equal(sheet.size,source.size);assert.equal(sheet.heritage,builder.heritages[0].name);assert.ok(Number.isFinite(sheet.maxHp));assert.ok(sheet.languages.includes(source.languages[0]));
}
assert.equal(archiveAncestry('Gnoll')?.name,'Kholo');assert.equal(defaultAncestrySize('Jotunborn'),'Large');assert.equal(defaultAncestrySize('Dragonet'),'Tiny');assert.equal(defaultAncestrySize('Kashrishi'),'Small');
assert.ok(ancestryLanguagePlan('Tengu','',2).options.length>0);
assert.equal(matchesAncestryFeat(['dragonblood'],'Tengu','Dragonblood'),true);
assert.equal(matchesAncestryFeat(['elf'],'Tengu','Cavern Elf'),false);
console.log('All archive ancestry base projections and builder probes passed');
