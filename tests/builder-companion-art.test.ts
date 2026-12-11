import assert from 'node:assert/strict';
import test from 'node:test';
import {createAnimalCompanion,createFamiliar} from '../src/lib/pf2eCompanions';
import {applyBuilderCompanionArt,builderCompanionArtKeys} from '../src/lib/builderCompanionArt';
import {companionSpriteUri} from '../src/data/companionSpriteMetadata';

test('builder art survives regenerated companion IDs without changing mechanics',()=>{
 const wolf=createAnimalCompanion('Wolf',1,{name:'Wolf'});
 const familiar=createFamiliar(1,18,'Pip');
 const keys=builderCompanionArtKeys([wolf,familiar]);
 const regenerated=[{...wolf,id:'new-wolf'},{...familiar,id:'new-familiar'}];
 const choices={[keys[0]]:companionSpriteUri('comp_med_wolf'),[keys[1]]:companionSpriteUri('comp_lg_dire_wolf')};
 const result=applyBuilderCompanionArt(regenerated,choices);
 assert.deepEqual(result,[{...regenerated[0],portraitUrl:choices[keys[0]]},{...regenerated[1],portraitUrl:choices[keys[1]]}]);
 assert.deepEqual(applyBuilderCompanionArt(regenerated,{[keys[0]]:'invalid'}),regenerated);
 assert.deepEqual(applyBuilderCompanionArt(regenerated),regenerated);
 assert.notEqual(builderCompanionArtKeys([wolf,wolf])[0],builderCompanionArtKeys([wolf,wolf])[1]);
});
