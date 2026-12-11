import assert from 'node:assert/strict';
import test from 'node:test';
import {createAnimalCompanion,createFamiliar,rescaleCompanionToLevel} from '../src/lib/pf2eCompanions';
import {applyBuilderCompanionArt,builderCompanionArtKeys} from '../src/lib/builderCompanionArt';
import {companionSpriteUri} from '../src/data/companionSpriteMetadata';

test('builder art survives regenerated companion IDs without changing mechanics',()=>{
 const wolf=createAnimalCompanion('Wolf',1,{name:'Wolf'});
 const familiar=createFamiliar(1,18,'Pip');
 const keys=builderCompanionArtKeys([wolf,familiar]);
 const regenerated=[{...wolf,id:'new-wolf'},{...familiar,id:'new-familiar'}];
 const choices={[keys[0]]:companionSpriteUri('comp_med_wolf'),[keys[1]]:companionSpriteUri('comp_lg_dire_wolf')};
 const result=applyBuilderCompanionArt(regenerated,choices);
 assert.deepEqual(result,[{...regenerated[0],portraitUrl:choices[keys[0]],companionSpriteOverride:true},{...regenerated[1],portraitUrl:choices[keys[1]],companionSpriteOverride:true}]);
 assert.deepEqual(applyBuilderCompanionArt(regenerated,{[keys[0]]:'invalid'}),regenerated);
 assert.deepEqual(applyBuilderCompanionArt(regenerated),regenerated);
 assert.notEqual(builderCompanionArtKeys([wolf,wolf])[0],builderCompanionArtKeys([wolf,wolf])[1]);
});

import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';

test('an explicit sprite that matches automatic art stays selected after maturity',()=>{
 const wolf=createAnimalCompanion('Wolf',1,{name:'Fang'});
 const [key]=builderCompanionArtKeys([wolf]);
 const [chosen]=applyBuilderCompanionArt([wolf],{[key]:companionSpriteUri('comp_med_wolf')});
 assert.equal(rescaleCompanionToLevel(chosen,4,52,20,true).portraitUrl,companionSpriteUri('comp_med_wolf'));
 assert.equal(rescaleCompanionToLevel(wolf,4,52,20,true).portraitUrl,companionSpriteUri('comp_lg_dire_wolf'));
});

test('native character creation persists selected appearance without copying rendered image into the draft ledger',()=>{
 const draft=createRecommendedDraft('Fighter',1);
 const selection={ancestry:'human',gender:'female',archetype:'heavy_shield',skinTone:'default'} as const;
 const portraitUrl='data:image/png;base64,c3ByaXRl';
 const sheet=buildCharacterSheetFromDraft({...draft,pcSprite:selection,portraitUrl});
 assert.deepEqual(sheet.pcSprite,selection);
 assert.equal(sheet.portraitUrl,portraitUrl);
 assert.equal(sheet.creationRecord?.builderDraft?.portraitUrl,undefined);
});
