import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile} from '../src/types/pf2e';
import {jumpCells,chooseJumpLanding,longJumpDistance,horizontalLeapDistance,quickJumpAvailable,powerfulLeapBonus,quickJumpAssurance} from '../src/lib/rules/combat/jumping';
const actor={id:'a',side:'pc',x:1,y:1,zFt:0,conditions:[],size:'Medium',speedFt:25,skillRanks:{athletics:4},feats:[{name:'Quick Jump'},{name:'Powerful Leap'}]} as unknown as Combatant;
const enc={gridWidth:10,gridHeight:10} as CombatEncounterData;
const tiles=new Map<string,GridTile>();
assert.equal(quickJumpAvailable(actor),true);
assert.equal(powerfulLeapBonus(actor),5);
assert.equal(horizontalLeapDistance(actor),15);
assert.equal(horizontalLeapDistance({...actor,speedFt:30}),20);
assert.equal(horizontalLeapDistance({...actor,speedFt:10}),0);
assert.equal(longJumpDistance(actor,17,'success'),20);
assert.equal(longJumpDistance(actor,40,'criticalSuccess'),30);
assert.equal(longJumpDistance(actor,9,'failure'),15);
assert.equal(longJumpDistance(actor,1,'criticalFailure'),15);
const cells=jumpCells(actor,'quick_jump',enc,tiles,[actor]);
assert.equal(cells.get('7,1')?.cost,30);
assert.equal(chooseJumpLanding(cells,cells.get('7,1')!,20)?.key,'5,1');
assert.equal(chooseJumpLanding(cells,cells.get('7,1')!,15)?.key,'4,1');
assert.equal(chooseJumpLanding(cells,cells.get('7,1')!,0),undefined);
assert.equal(jumpCells(actor,'leap',enc,tiles,[actor]).has('5,1'),false);
const wall=new Map([['3,1',{x:3,y:1,terrain:'wall'} as GridTile]]);
assert.equal(jumpCells(actor,'quick_jump',enc,wall,[actor]).has('4,1'),false);
const difficult=new Map([['2,1',{x:2,y:1,terrain:'difficult'} as GridTile]]);
assert.equal(jumpCells(actor,'leap',enc,difficult,[actor]).get('4,1')?.cost,15);
assert.equal(jumpCells({...actor,skillRanks:{athletics:0}},'quick_jump',enc,tiles,[actor]).size,0);
assert.equal(jumpCells({...actor,conditions:[{name:'Prone'}]},'leap',enc,tiles,[actor]).size,0);
assert.equal(jumpCells(actor,'leap',enc,tiles,[actor,{...actor,id:'enemy',side:'enemy',x:2}]).has('3,1'),false);
console.log('Horizontal Leap, Quick Jump, Powerful Leap, legal landing and geometry boundaries passed.');

// Fixed check is proficiency-only and never receives a natural-roll adjustment.
const assured={...actor,level:3,feats:[...actor.feats!,{name:'Assurance (Athletics)'}]} as Combatant;
assert.equal(quickJumpAssurance(assured)?.total,17);
assert.equal(quickJumpAssurance(assured)?.degree,'success');
assert.equal(longJumpDistance(assured,quickJumpAssurance(assured)!.total,quickJumpAssurance(assured)!.degree),20);
const novice={...assured,level:1,skillRanks:{athletics:2 as const}};
assert.equal(quickJumpAssurance(novice)?.total,13);
assert.equal(quickJumpAssurance(novice)?.degree,'failure');
assert.equal(longJumpDistance(novice,13,'failure'),10);
assert.equal(quickJumpAssurance({...assured,feats:actor.feats}),undefined);
assert.equal(quickJumpAssurance({...assured,feats:assured.feats!.filter(f=>f.name!=='Quick Jump')}),undefined);
assert.equal(quickJumpAssurance({...assured,skillRanks:{athletics:0}}),undefined);
assert.equal(quickJumpAssurance({...assured,feats:[...actor.feats!,{name:'Assurance (Acrobatics)'}] as Combatant['feats']}),undefined);
console.log('Quick Jump Assurance: fixed result, fallback, and eligibility passed.');

const fixedCells=jumpCells(assured,'quick_jump',enc,tiles,[assured],true);
assert.equal(fixedCells.get('5,1')?.cost,20);
assert.equal(fixedCells.has('6,1'),false);
assert.equal(jumpCells(novice,'quick_jump',enc,tiles,[novice],true).get('3,1')?.cost,10);
assert.equal(jumpCells(novice,'quick_jump',enc,tiles,[novice],true).has('4,1'),false);
assert.equal(jumpCells(actor,'quick_jump',enc,tiles,[actor],true).size,0);
assert.equal(jumpCells(assured,'leap',enc,tiles,[assured],true).size,0);
assert.equal(jumpCells(assured,'quick_jump',enc,wall,[assured],true).has('4,1'),false);

import {crawlDistance,computeReachableCells} from '../src/lib/rules/combat/reachability';
const crawler={...actor,level:3,conditions:[{name:'Prone'}],feats:[classifyImportedFeat('Nimble Crawl','Skill',2)],skillRanks:{acrobatics:4}} as unknown as Combatant;
assert.equal(crawlDistance(crawler,25),10);
assert.equal(crawlDistance({...crawler,level:7,skillRanks:{acrobatics:6}},25),25);
assert.equal(crawlDistance({...crawler,skillRanks:{acrobatics:2}},25),5);
assert.equal(crawlDistance({...crawler,feats:[classifyImportedFeat('Skitter','General',3)]},25),10);
assert.equal(crawlDistance(crawler,5),0);
assert.equal(crawlDistance({...crawler,feats:[]},25),5);
const crawlCells=computeReachableCells(crawler,enc,tiles,[crawler],'crawl');
assert.equal(crawlCells.get('3,1')?.cost,10);
assert.equal(crawlCells.has('4,1'),false);
assert.equal(computeReachableCells({...crawler,conditions:[]},enc,tiles,[crawler],'crawl').size,0);
assert.equal(computeReachableCells({...crawler,speedFt:5},enc,tiles,[crawler],'crawl').size,0);
console.log('Nimble Crawl and Skitter: rank, speed, Prone and reachable distance passed.');

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {staffAcrobatJumpModifiers,staffAcrobatWaivesHand} from '../src/lib/rules/integration/staffAcrobat';
const staff:import('../src/types/pf2e').WeaponAttack={id:'staff',name:'Staff',group:'club',equipmentSourceId:'equipment:FVjTuBCIefAgloUU',weaponCategory:'simple',handsRequired:1,attackHands:1,isRanged:false,traits:[],reachFt:5,reload:0,potency:0,attackBonus:8,damageDice:1,damageDie:4,damageBonus:2,damageType:'bludgeoning',propertyRunes:[]};
const staffRoot=classifyImportedFeat('Staff Acrobat Dedication','Archetype',2);
const acrobat:Combatant={...actor,level:2,feats:[staffRoot],weapons:[staff],heldWeaponHands:{staff:2},shieldHeld:false};
assert.equal(horizontalLeapDistance(acrobat),15);
assert.equal(longJumpDistance(acrobat,17,'success'),20);
assert.equal(jumpCells(acrobat,'leap',enc,tiles,[acrobat]).get('4,1')?.cost,15);
assert.equal(staffAcrobatJumpModifiers(acrobat)[0]?.value,2);
assert.equal(staffAcrobatWaivesHand(acrobat,'trip'),true);
assert.equal(staffAcrobatWaivesHand(acrobat,'grapple'),false);
for(const wrong of [{...acrobat,heldWeaponHands:{}},{...acrobat,feats:[staffRoot,staffRoot]},{...acrobat,weapons:[{...staff,equipmentSourceId:'equipment:forged'}]},{...acrobat,level:1}]){
 assert.equal(horizontalLeapDistance(wrong),10);
 assert.deepEqual(staffAcrobatJumpModifiers(wrong),[]);
}
const tripkee={...actor,level:5,sourceCharacterId:'tripkee',playerAncestry:'Tripkee',playerHeritage:'Windweb Tripkee',feats:[{...classifyImportedFeat('Fantastic Leaps','Ancestry',5),slot:'Ancestry Feat 5'}]};
assert.equal(horizontalLeapDistance(tripkee),20);
assert.equal(horizontalLeapDistance({...tripkee,level:4}),10);
assert.equal(horizontalLeapDistance({...tripkee,playerAncestry:'Human'}),10);
assert.equal(horizontalLeapDistance({...tripkee,feats:[]}),10);
assert.equal(jumpCells(tripkee,'leap',enc,tiles,[tripkee]).get('5,1')?.cost,20);

const wingedKobold={...tripkee,playerAncestry:'Kobold',playerHeritage:'Other',feats:[{...classifyImportedFeat('Winglets','Ancestry',5),slot:'Ancestry Feat 5'}]};
assert.equal(horizontalLeapDistance(wingedKobold),15);
assert.equal(longJumpDistance(wingedKobold,15,'success'),25);
assert.equal(longJumpDistance(wingedKobold,20,'success'),25);
assert.equal(longJumpDistance(wingedKobold,9,'failure'),15);
assert.equal(horizontalLeapDistance({...wingedKobold,feats:[...wingedKobold.feats,{name:'Powerful Leap'} as NonNullable<Combatant['feats']>[number]]}),15);
assert.equal(horizontalLeapDistance({...wingedKobold,level:4}),10);
assert.equal(longJumpDistance({...wingedKobold,playerAncestry:'Human'},15,'success'),15);

import {activateCompiledEffect,emptyCompiledEffects,type CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
{
 const source={id:'spell-effects:movement-clock-fixture',name:'Timed speed',kind:'spell' as const,origin:'test'};
 const def:CompiledEffectDefinition={source,duration:{kind:'origin-start-or-elapsed',seconds:60,rounds:10},members:[{id:source.id+'/rule:0',kind:'modifier',selectors:['land-speed'],type:'status',value:10,predicate:{all:[]},requiresEffectTraits:false}]};
 const mover={...actor,compiledEffects:activateCompiledEffect(emptyCompiledEffects(),def,{id:'carried-speed',originId:'departed-caster',recipientId:actor.id,clock:{kind:'elapsed',nowSeconds:100}})};
 assert.equal(movementAllowanceFt(mover,[mover],'stride',undefined,5,159),35);
 assert.equal(movementAllowanceFt(mover,[mover],'stride',undefined,5,160),25);
 assert.equal(movementAllowanceFt(mover,[mover],'stride'),25);
 assert.equal(horizontalLeapDistance(mover,159),20);
 assert.equal(horizontalLeapDistance(mover,160),15);
 assert.equal(jumpCells(mover,'leap',enc,tiles,[mover],false,159).has('5,1'),true);
 assert.equal(jumpCells(mover,'leap',enc,tiles,[mover],false,160).has('5,1'),false);
 assert.equal(computeReachableCells(mover,enc,tiles,[mover],'stride',undefined,false,undefined,5,159).has('8,1'),true);
 assert.equal(computeReachableCells(mover,enc,tiles,[mover],'stride',undefined,false,undefined,5,160).has('8,1'),false);
}

// Wind Pillow's explicit prerequisite exception is available in preview and
// settlement, without inventing expert Athletics or stacking Powerful Leap.
const pillowRoot={...classifyImportedFeat('Wind Pillow','Ancestry',1),slot:'Ancestry Feat 1'};
const pillow={...actor,sourceCharacterId:'sylph',playerAncestry:'Human',playerHeritage:'Sylph',level:1,skillRanks:{athletics:0 as const},feats:[pillowRoot]};
assert.equal(powerfulLeapBonus(pillow),5);
assert.equal(horizontalLeapDistance(pillow),15);
assert.equal(jumpCells(pillow,'leap',enc,tiles,[pillow]).get('4,1')?.cost,15);
assert.equal(longJumpDistance(pillow,15,'success'),20);
assert.equal(pillow.skillRanks.athletics,0);
assert.equal(powerfulLeapBonus({...pillow,playerHeritage:'Other'}),0);
assert.equal(powerfulLeapBonus({...pillow,feats:[]}),0);
assert.equal(powerfulLeapBonus({...pillow,masterCombatantId:'master'}),0);
assert.equal(powerfulLeapBonus({...pillow,feats:[{...pillowRoot,publishedFeatSourceId:'feats:forged',sourceLink:undefined}]}),0);
