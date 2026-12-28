import assert from 'node:assert/strict';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {resolveExplorationCheck,resolveExplorationAssurance} from '../src/lib/campaignExploration';
import {rollInfiltrationApproach,infiltrationApproachCheck} from '../src/lib/campaigns/infiltrationSkillChecks';
import {ownedPryingTool} from '../src/lib/rules/exploration/pryingTools';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {nodes} from '../src/data/campaigns/starstone/sessionTwoNodes03';
import type {CharacterSheet,ExplorationHotspot} from '../src/types/pf2e';
const template=createStarterRoster(1).find(p=>p.id==='iconic-valeros')??createStarterRoster(1)[0];
const base={...template,source:'iconic',level:3,attributes:{...template.attributes,str:3},skills:{...template.skills,athletics:{profRank:2,modifier:8}},persistentConditions:[],equipment:[],inventory:[],feats:[classifyImportedFeat('Assurance (Athletics)','Skill',1)],currentHp:20} as CharacterSheet;
const scene=nodes['node-s2-alley-chase'];assert.equal(scene.type,'chase');if(scene.type!=='chase')throw Error('Expected chase');
const approach=scene.obstacles.flatMap(o=>o.approaches).find(a=>a.id==='obs-s2-3-pry')!;
assert.ok(approach);assert.equal(approach.checkAction,'force-open-pry');
const tool=(name:string)=>({...base,equipment:[name],inventory:undefined});
const ordinary=tool("Adventurer's Kit"),levered=tool('Crowbar (Levered)');
assert.equal(ownedPryingTool(ordinary)?.sourceId,'equipment:campaign-adventurers-kit');
assert.equal(ownedPryingTool(tool('Crowbar')),undefined);
assert.equal(ownedPryingTool(levered)?.sourceId,'equipment:4kz3vhkKPUuXBpxk');
const check=(pc:CharacterSheet)=>infiltrationApproachCheck(approach,[pc],[pc.id]);
assert.equal(check(base)?.modifier,6);assert.equal(check(tool('Crowbar'))?.modifier,6);assert.equal(check(ordinary)?.modifier,8);assert.equal(check(levered)?.modifier,9);
assert.equal(rollInfiltrationApproach(approach,[base],[base.id],base.id,()=>8)?.degree,'failure');
assert.equal(rollInfiltrationApproach(approach,[ordinary],[ordinary.id],ordinary.id,()=>8)?.degree,'success');
const dropped={...ordinary,inventory:ensureCharacterInventory(ordinary).map(i=>i.equipmentSourceId==='equipment:campaign-adventurers-kit'?{...i,carryState:'dropped' as const}:i)};
assert.equal(check(dropped)?.modifier,6);
const hotspot:ExplorationHotspot={id:'pry',label:'Pry',description:'No easy grip',skill:'athletics',dc:16,checkAction:'force-open-pry',outcomes:{success:'Open',failure:'Closed'}};
assert.equal(resolveExplorationAssurance(hotspot,[base],'auto')?.fixedTotal,15);
assert.equal(resolveExplorationAssurance(hotspot,[levered],'auto')?.fixedTotal,15);
assert.equal(resolveExplorationCheck({...hotspot,checkAction:'climb'},[levered],'auto')?.modifier,8);
console.log('Early campaign prying: actual Session 2 gate, exact owned crowbar, item penalty/bonus, dropped tool and Assurance.');

import {nodes as openingNodes} from '../src/data/campaigns/starstone/sessionOneNodes01';
import {resolveExplorationAttempt} from '../src/lib/campaignExploration';
const urn=Object.values(openingNodes).flatMap(n=>n.type==='exploration'?n.hotspots:[]).find(h=>h.id==='hs-wall-dead-drop')!;
assert.ok(urn);assert.equal(urn.checkAction,'force-open-pry');assert.equal(urn.skill,'athletics');assert.equal(urn.dc,14);
const firstLevel={...base,level:1,skills:{...base.skills,athletics:{profRank:2 as const,modifier:6}}};
const crowbar={...firstLevel,equipment:["Adventurer's Kit"],inventory:undefined};
assert.equal(resolveExplorationCheck(urn,[firstLevel],'auto')?.modifier,4);
const crowbarCheck=resolveExplorationCheck(urn,[crowbar],'auto')!;
assert.equal(crowbarCheck.modifier,6);
assert.equal(resolveExplorationAttempt(urn,crowbarCheck,()=>8)?.succeeded,true);
assert.equal(resolveExplorationAttempt(urn,resolveExplorationCheck(urn,[firstLevel],'auto'),()=>8)?.succeeded,false);
assert.equal(urn.setFlagOnSuccess,'lodge_dead_drop_found');

{
 const kit=tool("Adventurer's Kit");assert.equal(ownedPryingTool(kit)?.sourceId,'equipment:campaign-adventurers-kit');assert.equal(check(kit)?.modifier,8);assert.ok(check(kit)?.label.includes("Adventurer's Kit"));
 assert.equal(check({...kit,equipment:["Adventurer's Kit",'Crowbar (Levered)']})?.modifier,9);
 const droppedKit={...kit,inventory:ensureCharacterInventory(kit).map(i=>({...i,carryState:'dropped' as const}))};assert.equal(check(droppedKit)?.modifier,6);
}

{
 const root=classifyImportedFeat('Pathfinder Agent Dedication','Archetype',2),feat=classifyImportedFeat('Forced Entry','Skill',6);
 const agent={...base,level:6,skills:{...base.skills,athletics:{profRank:4 as const,modifier:13}},feats:[root,feat]};
 const plain={...agent,feats:[feat]};
 assert.equal(resolveExplorationCheck(hotspot,[agent],'auto')?.modifier,13);
 assert.equal(resolveExplorationCheck(hotspot,[plain],'auto')?.modifier,11);
 const h={...hotspot,dc:20,outcomes:{success:'Open',criticalSuccess:'Preserved',failure:'Closed'}};
 assert.equal(resolveExplorationAttempt(h,resolveExplorationCheck(h,[agent],'auto'),()=>7)?.check?.degree,'criticalSuccess');
 assert.equal(resolveExplorationAttempt(h,resolveExplorationCheck(h,[plain],'auto'),()=>9)?.check?.degree,'success');
}
