import test from 'node:test';
import assert from 'node:assert/strict';
import {newRestClock,takeShortRest} from '../src/lib/restTracking';
import {classifyImportedFeat as classifyTimingFeat} from '../src/lib/pf2eCompendium';
import {repairMinutes,repairAssurance,repairCheck,repairHpDelta} from '../src/lib/rules/exploration/repairFeats';
test('Quick Repair and Crafting Assurance use the correct time, degrees and hardness',()=>{
 const crafter={level:3,skills:{crafting:{profRank:2,modifier:8}},feats:[classifyTimingFeat('Quick Repair','Skill',1),{name:'Assurance (Crafting)'}]} as unknown as Parameters<typeof repairMinutes>[0];
 assert.equal(repairMinutes(crafter),1);
 const master={...crafter,level:7,skills:{...crafter.skills,crafting:{profRank:6 as const,modifier:14}}};
 const legendary={...master,level:15,skills:{...master.skills,crafting:{profRank:8 as const,modifier:25}}};
 assert.equal(repairMinutes(master),.1);
 assert.equal(repairMinutes(legendary),.1);
 assert.equal(repairMinutes({...master,feats:[{name:'Quick Repair'}] as typeof master.feats}),10);
 assert.equal(takeShortRest(newRestClock(),'ranked repair',repairMinutes(master)).totalMinutes,.1);
 assert.equal(repairMinutes({...crafter,feats:[]}),10);
 assert.equal(repairAssurance(crafter),15);
 assert.deepEqual(repairCheck(crafter,14,true),{total:15,degree:'success',rank:2});
 assert.equal(repairCheck(crafter,16,true)?.degree,'failure');
 assert.equal(repairCheck({...crafter,feats:[]},14,true),undefined);
 assert.equal(repairCheck(crafter,14,false,20)?.degree,'criticalSuccess');
 assert.equal(repairHpDelta(2,'success',5),10);
 assert.equal(repairHpDelta(4,'criticalSuccess',5),30);
 assert.equal(repairHpDelta(2,'criticalFailure',5,8),-3);
 assert.equal(Math.abs(repairHpDelta(2,'criticalFailure',5,4)),0);
 const clock=takeShortRest(newRestClock(),'quick repair',1);
 assert.equal(clock.totalMinutes,1);
 assert.equal(clock.shortRestsToday,1);
 assert.equal(takeShortRest(clock,'ordinary').totalMinutes,11);
});


import {repairFailureDegree,combatTinkeringRepairModifiers} from '../src/lib/rules/exploration/repairFeats';
import type {Combatant} from '../src/types/pf2e';
test('Repair outcome owner preserves exact ancestry acquisitions across rest and combat',()=>{
 for(const [name,id] of [['Meticulous Restorer','feats:kw1N7RxV1TYywkuV'],['Intuitive Crafting','feats:XKDFgBEtFdEzCz8X']] as const){
  const feat={...classifyTimingFeat(name,'Ancestry',1),slot:'Ancestry Feat 1'};
  assert.equal(feat.publishedFeatSourceId,id);
  const owner={level:7,feats:[feat]};
  assert.equal(repairFailureDegree(owner,'criticalFailure'),'failure');
  assert.equal(repairFailureDegree(owner,'failure'),'failure');
  assert.equal(repairFailureDegree(owner,'success'),'success');
  assert.equal(repairFailureDegree({...owner,feats:[]},'criticalFailure'),'criticalFailure');
  assert.equal(repairFailureDegree({...owner,feats:[{...feat,sourceLink:undefined,publishedFeatSourceId:'feats:foreign'}]},'criticalFailure'),'criticalFailure');
  const crafter={...owner,skills:{crafting:{profRank:6,modifier:14}}} as unknown as Parameters<typeof repairCheck>[0];
  assert.equal(repairCheck(crafter,30,false,1)?.degree,'failure');
 }
 const feat={...classifyTimingFeat('Tinkering Fingers','Ancestry',1),slot:'Ancestry Feat 1'};
 const actor={side:'pc',sourceCharacterId:'rat',playerAncestry:'Ratfolk',level:7,feats:[feat]} as unknown as Combatant;
 assert.equal(combatTinkeringRepairModifiers(actor,'equipment:vLGDUFrg4yGzpTQX')[0]?.value,1);
 assert.equal(combatTinkeringRepairModifiers(actor,'equipment:aDsdYMPpVc8hOnM5')[0]?.value,1);
 assert.deepEqual(combatTinkeringRepairModifiers(actor,'equipment:foreign'),[]);
 assert.deepEqual(combatTinkeringRepairModifiers({...actor,feats:[]},'equipment:vLGDUFrg4yGzpTQX'),[]);
 assert.deepEqual(combatTinkeringRepairModifiers({...actor,playerAncestry:'Human'},'equipment:vLGDUFrg4yGzpTQX'),[]);
});

test('Crafter Eyepiece scales actual Repair HP only while worn and invested',()=>{
 const item={id:'eyepiece',name:"Crafter's Eyepiece",equipmentSourceId:'equipment:RgNBGpBc9G2yw1C2',quantity:1,carryState:'worn',invested:true} as const;
 const wearer={inventory:[item]} as unknown as Parameters<typeof repairHpDelta>[4];
 assert.equal(repairHpDelta(2,'success',5,0,wearer),20);
 assert.equal(repairHpDelta(6,'criticalSuccess',5,0,wearer),60);
 assert.equal(repairHpDelta(2,'failure',5,0,wearer),0);
 assert.equal(repairHpDelta(2,'success',5,0,{inventory:[{...item,invested:false}]} as unknown as Parameters<typeof repairHpDelta>[4]),10);
});

import {repairPractitionerEligible} from '../src/lib/campaigns/recoveryToolkits';
test('Improvised Crafting allows kitless Repair but pays the additional five minutes',()=>{
 const root=classifyTimingFeat('Swordmaster Dedication','Archetype',6),feat=classifyTimingFeat('Improvised Crafting','Skill',8);
 const crafter={level:8,skills:{crafting:{profRank:4,modifier:14}},feats:[root,feat]} as unknown as import('../src/types/pf2e').CharacterSheet;
 assert.equal(repairPractitionerEligible(crafter),true);
 assert.equal(repairMinutes(crafter,false),15);
 assert.equal(takeShortRest(newRestClock(),'kitless repair',repairMinutes(crafter,false)).totalMinutes,15);
 assert.equal(repairMinutes(crafter,true),10);
 assert.equal(repairPractitionerEligible({...crafter,feats:[feat]}),false);
 const quick={...crafter,feats:[...crafter.feats,classifyTimingFeat('Quick Repair','Skill',1)]};
 assert.equal(repairMinutes(quick,false),6);
 assert.equal(repairMinutes({...quick,skills:{...quick.skills,crafting:{profRank:6,modifier:16}}},false),5.1);
});
