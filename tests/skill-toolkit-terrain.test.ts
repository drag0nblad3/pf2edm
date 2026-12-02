import assert from 'node:assert/strict';
import { toolkit, repairable } from '../src/lib/skillToolkits';
import { terrainStalkerChoices, terrainStalkerSneak, detectionFor } from '../src/lib/skillStealth';
import type { Combatant, GridTile, ImportedFeat } from '../src/types/pf2e';

assert.deepEqual(toolkit(undefined,'medicine'),{present:undefined,bonus:0});
assert.deepEqual(toolkit([],'repair'),{present:undefined,bonus:0});
assert.deepEqual(toolkit(['Longsword'],'medicine'),{present:false,bonus:0});
assert.deepEqual(toolkit(['Healer’s Toolkit'],'medicine'),{present:true,bonus:0});
assert.deepEqual(toolkit(["Healer's Toolkit (Expanded)"],'medicine'),{present:true,bonus:1});
assert.deepEqual(toolkit(["Expanded Healer's Tools","Healer's Toolkit (Expanded) (×2)"],'medicine'),{present:true,bonus:1});
assert.deepEqual(toolkit(['Superb Repair Kit'],'repair'),{present:true,bonus:1});
assert.deepEqual(toolkit(["Artisan's Toolkit (Sterling)"],'repair'),{present:false,bonus:0});
assert.deepEqual(toolkit(["Artisan's Toolkit (Sterling)"],'craft'),{present:true,bonus:1});
assert.deepEqual(toolkit(["Thieves’ Toolkit (Infiltrator)"],'pick'),{present:true,bonus:1});
assert.equal(repairable(0,20),false);
assert.equal(repairable(1,20),true);
assert.equal(repairable(20,20),false);

const feat=(name:string,extra?:string)=>({name,extra}) as ImportedFeat;
const actor={id:'pc',side:'pc',x:1,y:1,zFt:0,conditions:[{name:'Undetected',vsId:'foe'}],feats:[feat('Terrain Stalker','rubble')],skillRanks:{stealth:2}} as unknown as Combatant;
const foe={id:'foe',side:'enemy',x:5,y:1,zFt:0,conditions:[]} as unknown as Combatant;
const tiles=new Map<string,GridTile>([
 ['1,1',{x:1,y:1,terrain:'difficult',stalkerTerrain:'rubble'}],
 ['2,1',{x:2,y:1,terrain:'difficult',label:'Loose rubble'}],
 ['3,1',{x:3,y:1,terrain:'difficult',stalkerTerrain:'rubble'}],
 ['1,2',{x:1,y:2,terrain:'difficult',stalkerTerrain:'snow'}],
]);
const dest={x:2,y:1,zFt:0};
assert.deepEqual(terrainStalkerChoices(actor),['rubble']);
assert.deepEqual(terrainStalkerChoices({...actor,feats:[feat('Terrain Stalker (Snow)'),feat('Terrain Stalker','underbrush')]}),['snow','underbrush']);
assert.deepEqual(terrainStalkerChoices({...actor,skillRanks:{stealth:0}}),[]);
assert.equal(terrainStalkerSneak(actor,dest,tiles,[actor,foe]),true);
assert.equal(terrainStalkerSneak(actor,{...dest,x:3},tiles,[actor,foe]),false);
assert.equal(terrainStalkerSneak(actor,{x:1,y:2,zFt:0},tiles,[actor,foe]),false);
assert.equal(terrainStalkerSneak(actor,{...dest,zFt:5},tiles,[actor,foe]),false);
assert.equal(terrainStalkerSneak(actor,dest,tiles,[actor,{...foe,x:4}]),false);
assert.equal(terrainStalkerSneak({...actor,conditions:[{name:'Hidden',vsId:'foe'}]},dest,tiles,[actor,foe]),false);
assert.equal(terrainStalkerSneak({...actor,feats:[]},dest,tiles,[actor,foe]),false);
assert.equal(detectionFor([{name:'Unnoticed',vsId:'foe'}],'foe'),'undetected');
console.log('Toolkit and Terrain Stalker regressions passed');
