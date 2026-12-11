import assert from 'node:assert/strict';
import { createStarterRoster } from '../src/lib/pathbuilderParser';
import { applyPf2eLevelUp, previewPf2eLevelUp, previewIconicLevelPlan } from '../src/lib/campaignEngine';
import { getIconicPlan, iconicSlots, ICONIC_LEVEL_CAP } from '../src/lib/iconicLevelPlans';
import { canonicalFeatName } from '../src/lib/rulesFilter';
import { lookupCompendiumFeat, lookupCompendiumSpell } from '../src/lib/pf2eRulesCompendium';

const roster = createStarterRoster(1);
assert.equal(roster.length, 14);
// Level-one builds keep the authored exact identity of decorated specials they still list.
const merisiel=roster.find(pc=>pc.id==='iconic-merisiel')!;
if(merisiel.source==='iconic')assert.deepEqual(merisiel.specialSourceIds, {'Sneak Attack (1d6)':'class-features:j1JE61quDxdge4mg','Thief Racket (DEX to Damage)':'class-features:wAh2riuFRzz0edPl'});
else assert.equal(merisiel.creationRecord?.source,'builder');
assert.deepEqual(roster.find(pc=>pc.id==='iconic-kyra')?.specialSourceIds, {'Remastered Divine Font (4× Heal)':'class-features:gblTFUOgolqFS9v4'});
for (const pc of roster) for (const label of Object.keys(pc.specialSourceIds ?? {})) assert.ok(pc.specials.includes(label), pc.name+': '+label);
for (const hero of roster) {
  assert.ok(getIconicPlan(hero), hero.name);
  const before = JSON.stringify(hero);
  const plan = previewIconicLevelPlan(hero);
  assert.equal(plan.length, 19, hero.name);
  assert.equal(JSON.stringify(hero), before, 'forecast must not mutate the hero');
  let pc = { ...hero, equipment: [...hero.equipment, 'Test campaign loot'] };
  for (let level = 2; level <= ICONIC_LEVEL_CAP; level++) {
    const old = pc;
    const preview = previewPf2eLevelUp(old);
    pc = applyPf2eLevelUp(old);
    assert.equal(pc.level, level);
    assert.equal(pc.maxHp, preview.newMaxHp);
    assert.equal(pc.ac, preview.newAc);
    assert.ok(pc.maxHp > old.maxHp);
    assert.ok(pc.equipment.includes('Test campaign loot'));
    assert.ok(old.feats.every(f => pc.feats.some(n => n.id === f.id)));
    const added = pc.feats.slice(old.feats.length);
    const gaps = preview.highlights.filter(h => h.startsWith('Unfilled '));
    // Native automatic class features do not consume elective iconic feat slots.
    assert.equal(added.filter(f => f.category !== 'Feature').length + gaps.length, iconicSlots(pc, level).length, pc.name + ' level ' + level);
    for (const f of added) {
      const source = lookupCompendiumFeat(f.name);
      if (f.category === 'Feature') assert.ok(f.level <= level, f.name);
      else {
        assert.ok(source && source.l <= level, f.name);
        assert.ok(f.publishedFeatSourceId, f.name+' source identity');
        assert.ok(f.slot?.startsWith('Advancement '+level+' '), f.name+' slot ownership');
      }
      assert.ok(!old.feats.some(o => canonicalFeatName(o.name) === canonicalFeatName(f.name)));
    }
    for (const [index, sc] of pc.spellcasters.entries()) {
      const existing = new Set(old.spellcasters[index].spells.map(sp => sp.rank + ':' + sp.name));
      for (const sp of sc.spells.filter(sp => sp.rank > 0 && !existing.has(sp.rank + ':' + sp.name))) {
        const source = lookupCompendiumSpell(sp.name);
        assert.ok(source && source.r <= sp.rank && source.tr.includes(sc.tradition), pc.name + ': ' + sp.name);
      }
    }
    for (const skill of Object.values(pc.skills)) assert.ok(skill.profRank <= (level >= 15 ? 8 : level >= 7 ? 6 : 4));
    pc = JSON.parse(JSON.stringify(pc));
  }
  assert.equal(applyPf2eLevelUp({ ...pc, pendingLevelUp: true }).level, ICONIC_LEVEL_CAP);
  assert.equal(applyPf2eLevelUp({ ...pc, pendingLevelUp: true }).pendingLevelUp, false);
  assert.equal(previewIconicLevelPlan(pc).length, 0);
  assert.equal(getIconicPlan({ ...hero, source: 'builder', iconicPresetId:undefined }), undefined);
}
console.log('All fourteen iconic advancement forecasts exercised through level 20.');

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
const base=roster[0];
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
