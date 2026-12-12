import assert from 'node:assert/strict';
import { createStarterRoster } from '../src/lib/pathbuilderParser';
import { applyPf2eLevelUp, previewPf2eLevelUp, previewIconicLevelPlan } from '../src/lib/campaigns/characterAdvancement';
import { getIconicPlan, iconicSlots, ICONIC_LEVEL_CAP } from '../src/lib/iconicLevelPlans';
import { canonicalFeatName } from '../src/lib/rulesFilter';
import { lookupCompendiumFeat, lookupCompendiumSpell } from '../src/lib/pf2eRulesCompendium';

// Exercise the saved-plan adapter, not every authored plan at every level.
const roster=createStarterRoster(1);
const hero=roster.find(pc=>pc.spellcasters.length>0&&getIconicPlan(pc));
assert.ok(hero,'A saved-plan caster fixture must exist');
const prior={...hero,equipment:[...hero.equipment,'Test campaign loot']};
const before=JSON.stringify(prior);
const preview=previewPf2eLevelUp(prior);
const next=applyPf2eLevelUp(prior);
assert.equal(JSON.stringify(prior),before);
assert.equal(next.level,prior.level+1);
assert.equal(next.maxHp,preview.newMaxHp);
assert.equal(next.ac,preview.newAc);
assert.ok(next.equipment.includes('Test campaign loot'));
assert.ok(prior.feats.every(f=>next.feats.some(n=>n.id===f.id)));
const restored=JSON.parse(JSON.stringify(next)) as typeof next;
assert.ok(getIconicPlan(restored));
const added=next.feats.filter(f=>!prior.feats.some(o=>o.id===f.id));
const gaps=preview.highlights.filter(h=>h.startsWith('Unfilled '));
assert.equal(added.filter(f=>f.category!=='Feature').length+gaps.length,iconicSlots(next,next.level).length);
for(const feat of added){
 assert.ok(!prior.feats.some(f=>canonicalFeatName(f.name)===canonicalFeatName(feat.name)));
 if(feat.category==='Feature')assert.ok(feat.level<=next.level);
 else {
  assert.ok(feat.publishedFeatSourceId);
  const source=lookupCompendiumFeat(feat.name);
  assert.ok(source&&source.l<=next.level);
  assert.ok(feat.slot?.startsWith('Advancement '+next.level+' '));
 }
}
// A single rank-unlock transition exercises the spell-selection contract.
const advanced=applyPf2eLevelUp(restored);
assert.equal(advanced.level,restored.level+1);
for(const [i,sc] of advanced.spellcasters.entries()){
 const existing=new Set((restored.spellcasters[i]?.spells??[]).map(s=>s.rank+':'+s.name));
 for(const sp of sc.spells.filter(s=>s.rank>0&&!existing.has(s.rank+':'+s.name))){
  const source=lookupCompendiumSpell(sp.name);
  assert.ok(source&&source.r<=sp.rank&&source.tr.includes(sc.tradition));
 }
}
const capped={...hero,level:ICONIC_LEVEL_CAP,pendingLevelUp:true};
const unchanged=applyPf2eLevelUp(capped);
assert.equal(unchanged.level,ICONIC_LEVEL_CAP);
assert.equal(unchanged.pendingLevelUp,false);
assert.deepEqual(previewIconicLevelPlan(capped),[]);
assert.equal(getIconicPlan({...hero,source:'builder',iconicPresetId:undefined}),undefined);
console.log('Saved-plan advancement and level-cap smoke passed');

import {advancementFeatCandidates,validateAdvancementFeat} from '../src/lib/advancementFeatChoices';
import type {CompendiumFeat} from '../src/lib/pf2eRulesCompendium';
const fixtureFeat=(n:string,c:string,t:string[],pre?:string,extra:Partial<CompendiumFeat>={}):CompendiumFeat=>({
 n,c,t,pre,sourceId:'feats:'+n,l:1,a:'p',d:'A simple effect.',src:'Player Core',rm:1,...extra
});
const skillFeats=[
 fixtureFeat('Acrobatics choice','skill',['general','skill'],'trained in Acrobatics'),
 fixtureFeat('Athletics choice','skill',['general','skill'],'trained in Athletics'),
 fixtureFeat('Deception choice','skill',['general','skill'],'trained in Deception'),
 fixtureFeat('Assurance','skill',['general','skill'],undefined),
 fixtureFeat('Uncommon choice','skill',['general','skill'],'trained in Acrobatics',{ra:'uncommon'}),
 fixtureFeat('Later choice','skill',['general','skill'],'trained in Acrobatics',{l:4}),
];
const base=hero;
const skills={...base.skills,acrobatics:{modifier:5,profRank:2 as const},athletics:{modifier:5,profRank:2 as const},deception:{modifier:5,profRank:2 as const}};
const swash={...base,className:'Swashbuckler',subclass:'Fencer',level:3,feats:[],specials:[],skills};
const choices=advancementFeatCandidates(swash,0,skillFeats);
assert.deepEqual(choices.map(c=>c.feat.n),['Acrobatics choice','Deception choice','Uncommon choice']);
assert.equal(validateAdvancementFeat(swash,0,'feats:Deception choice',skillFeats).ok,true);
assert.equal(validateAdvancementFeat(swash,0,'feats:Athletics choice',skillFeats).ok,false);
assert.equal(validateAdvancementFeat(swash,0,'feats:Uncommon choice',skillFeats).ok,false);
const fighter={...swash,className:'Fighter',level:2};
assert.equal(validateAdvancementFeat(fighter,1,'feats:Assurance',skillFeats).ok,false);
assert.equal(validateAdvancementFeat(fighter,1,'feats:Athletics choice',skillFeats).ok,true);
assert.equal(validateAdvancementFeat(fighter,1,'feats:Athletics choice',[...skillFeats,skillFeats[1]]).ok,false);
const classPool=[fixtureFeat('Class choice','class',['fighter']),fixtureFeat('Other class','class',['wizard']),fixtureFeat('General choice','general',['general'])];
assert.equal(validateAdvancementFeat(fighter,0,'feats:Class choice',classPool).ok,true);
assert.equal(validateAdvancementFeat(fighter,0,'feats:Other class',classPool).ok,false);
assert.equal(validateAdvancementFeat(fighter,0,'feats:General choice',classPool).ok,false);

import {settleAdvancementFeatChoices,advancementSlotLabel} from '../src/lib/advancementFeatChoices';
import {listCompendiumFeats} from '../src/lib/pf2eRulesCompendium';
// Use real compact source identities, rather than accepting a caller-provided pool.
const realStage={...fighter,level:3,feats:[],specials:[],maxHp:30,currentHp:20};
const realGeneral=advancementFeatCandidates(realStage,0,listCompendiumFeats()).find(c=>c.status==='eligible'&&c.feat.n==='Toughness');
assert.ok(realGeneral?.feat.sourceId,'Toughness must retain its published identity');
const realPick={slotIndex:0,sourceId:realGeneral!.feat.sourceId!};
const initial=JSON.stringify(realStage);
const settled=settleAdvancementFeatChoices(realStage,[realPick]);
assert.equal(settled.ok,true);
if(settled.ok){
 assert.equal(settled.acquired.length,1);
 assert.equal(settled.acquired[0].publishedFeatSourceId,realPick.sourceId);
 assert.equal(settled.acquired[0].slot,advancementSlotLabel(3,0,{kind:'general'}));
 assert.equal(settled.character.maxHp,33);
 assert.equal(settled.character.currentHp,23);
 assert.equal(settleAdvancementFeatChoices(settled.character,[realPick]).ok,false);
}
assert.equal(JSON.stringify(realStage),initial);
assert.equal(settleAdvancementFeatChoices(realStage,[]).ok,false);
assert.equal(settleAdvancementFeatChoices(realStage,[{slotIndex:1,sourceId:realPick.sourceId}]).ok,false);
assert.equal(settleAdvancementFeatChoices(realStage,[{slotIndex:0,sourceId:'feats:forged'}]).ok,false);
const noSlots={...realStage,className:'Wizard',level:2};
assert.equal(settleAdvancementFeatChoices(noSlots,[]).ok,false);
const wrongSlot={...realStage,level:2};
assert.equal(settleAdvancementFeatChoices(wrongSlot,[realPick,realPick]).ok,false);
