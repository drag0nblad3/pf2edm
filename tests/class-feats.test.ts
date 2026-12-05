import assert from 'node:assert/strict';
import { checkFeatEligibility, featKind, isRepeatableFeat, type CharacterFilterContext } from '../src/lib/rulesFilter';
import { listCompendiumFeats, lookupCompendiumFeat, type CompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';

const ctx: CharacterFilterContext = {
  level: 4, className: 'Fighter', ancestry: 'Human', heritage: 'Versatile Heritage',
  owned: new Set(['power attack']), skills: { athletics: 2, arcana: 4 },
  lores: [{name: 'shipbuilding lore', rank: 2}], attributes: {str: 4},
  hasFocusPool: false, hasSpellSlots: false,
};
const feat = (pre?: string, extra: Partial<CompendiumFeat> = {}): CompendiumFeat => ({
  n: 'Audit fixture', l: 2, c: 'class', a: 'p', t: ['fighter'], d: '', src: 'Test', rm: 1, pre, ...extra,
});
assert.equal(checkFeatEligibility(feat('trained in Athletics and Arcana'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('expert in Athletics and Arcana'), ctx).status, 'blocked');
assert.equal(checkFeatEligibility(feat('expert in Athletics or Arcana'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('expert in Athletics or a special skill'), ctx).status, 'check');
assert.equal(checkFeatEligibility(feat('trained in Building Lore'), ctx).status, 'blocked');
assert.equal(checkFeatEligibility(feat('trained in Shipbuilding Lore'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('trained in Athletics, Arcana'), ctx).status, 'check');
assert.equal(checkFeatEligibility(feat('Vicious Swing'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('Vicious Swing or unknown class feature'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat(undefined,{n:'Vicious Swing'}),ctx).status,'blocked');
assert.equal(checkFeatEligibility(feat(undefined,{t:['rogue']}),ctx).status,'blocked');
assert.equal(checkFeatEligibility(feat(undefined,{l:6}),ctx).status,'blocked');
assert.equal(isRepeatableFeat(feat(undefined,{d:'You may take this feat again.'})),true);

const draft = createRecommendedDraft('Fighter', 2);
const low = buildCharacterSheetFromDraft({...draft, selectedFeats: ['Slam Down', 'Nimble Dodge', 'Vicious Swing']});
assert.equal(low.feats.some(f=>f.name==='Slam Down'), false);
assert.equal(low.feats.some(f=>f.name==='Nimble Dodge'), false);
assert.equal(low.feats.some(f=>f.name==='Bravery'), false);
assert.equal(low.feats.find(f=>f.name==='Vicious Swing')?.level, lookupCompendiumFeat('Vicious Swing')?.l);
const high = buildCharacterSheetFromDraft({...draft, level:4, selectedFeats:['Slam Down']});
assert.equal(high.feats.find(f=>f.name==='Slam Down')?.level,4);
assert.equal(high.feats.find(f=>f.name==='Bravery')?.level,3);
assert.ok(high.feats.some(f=>f.category==='Skill'));

// Inventory declared automation, not proven behavior. Generic custom actions
// and passives need separate behavioral tests before they count as complete.
const counts: Record<string,{total:number,automated:number,resolved:number,custom:number}> = {};
for (const f of listCompendiumFeats(f => f.l <= 4 && featKind(f) === 'class')) {
  const entry = classifyImportedFeat(f.n,'Class',f.l);
  for (const t of f.t.filter(t => t === ctx.className.toLowerCase() || /^[a-z]+$/.test(t))) {
    if (!['alchemist','animist','barbarian','bard','champion','cleric','commander','druid','exemplar','fighter','guardian','gunslinger','inventor','investigator','kineticist','magus','monk','necromancer','oracle','psychic','ranger','rogue','runesmith','sorcerer','summoner','swashbuckler','thaumaturge','witch','wizard'].includes(t)) continue;
    const row = counts[t] ??= {total:0,automated:0,resolved:0,custom:0};
    row.total++; row[entry.ruleStatus]++;
  }
}
assert.ok(counts.fighter?.total > 0);
console.table(counts);
console.log('Class feat eligibility, classification and builder regressions passed.');

import { auditClassFeatSlots, classFeatSlots, subclassFeatGrants } from '../src/lib/classFeatSlots';
const fighter = {...createRecommendedDraft('Fighter',4),selectedFeats:['Vicious Swing','Double Slice','Slam Down']};
assert.deepEqual(classFeatSlots(fighter).map(s=>s.level),[1,2,4]);
const allocation = auditClassFeatSlots(fighter);
assert.equal(allocation.used,3);
assert.equal(allocation.assigned.get(2)?.level,4);
assert.deepEqual(allocation.unmatched,[]);
assert.equal(auditClassFeatSlots({...fighter,level:1}).unmatched.length,2);
const casterDraft = createRecommendedDraft('Wizard',1);
assert.equal(classFeatSlots(casterDraft).length,0);
assert.equal(classFeatSlots({...casterDraft,subclassName:'School of Unified Magical Theory'}).length,1);
assert.equal(classFeatSlots({...casterDraft,ancestryName:'Human',selectedFeats:['Natural Ambition']}).length,1);
assert.equal(classFeatSlots(createRecommendedDraft('Barbarian',1)).length,2);
assert.equal(classFeatSlots(createRecommendedDraft('Kineticist',1)).length,3);
assert.equal(classFeatSlots(createRecommendedDraft('Kineticist',5)).length,6);
assert.deepEqual(subclassFeatGrants('Druid','Animal Order'),['Animal Companion']);
assert.deepEqual(subclassFeatGrants('Bard','Maestro Muse'),['Lingering Composition']);
const druid = buildCharacterSheetFromDraft({...createRecommendedDraft('Druid',1),selectedFeats:[]});
assert.equal(druid.feats.find(f=>f.name==='Animal Companion')?.slot,'Subclass grant');
const cleric = buildCharacterSheetFromDraft({...createRecommendedDraft('Cleric',1),subclassName:'Cloistered Cleric',selectedFeats:[]});
assert.ok(cleric.feats.some(f=>f.name==='Domain Initiate'));
assert.ok(!cleric.feats.some(f=>f.name==='Shield Block'));
assert.equal(isRepeatableFeat(feat(undefined,{d:'You can take this feat up to three times.'})),true);
console.log('Class feat slot and fixed subclass grant regressions passed.');

import { buildCastOptions } from '../src/lib/spellcasting';
for(const [muse,grant] of [['Maestro Muse','Soothe'],['Enigma Muse','Sure Strike'],['Polymath Muse','Phantasmal Minion'],['Warrior Muse','Fear']] as const){
  for(const level of [1,2,3]){
    const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',level),subclassName:muse,selectedFeats:[],selectedRank1Spells:[grant,'Force Barrage','Fear','Soothe','Sure Strike','Phantom Pain'],selectedRank2Spells:['Noise Blast','Dispel Magic','Invisibility'],bardSignatureChoices:{1:grant,2:'Noise Blast'}});
    const sc=pc.spellcasters[0];
    assert.equal(sc.slotsMax[1],level===1?2:3);
    assert.equal(sc.spells.filter(s=>s.rank===1).length,level===1?3:4);
    assert.equal(sc.spells.filter(s=>s.name===grant).length,1);
    assert.equal(pc.focusPointsMax,muse==='Maestro Muse'?2:1);
    const options=buildCastOptions({...pc,focusPointsCurrent:0});
    assert.equal(options.find(o=>o.spell.name==='Courageous Anthem')?.kind,'cantrip');
    assert.equal(options.find(o=>o.spell.name==='Courageous Anthem')?.usable,true);
    assert.equal(options.find(o=>o.spell.name==='Counter Performance')?.usable,false);
    assert.equal(pc.focusSpells.some(s=>s.name==='Lingering Composition'),muse==='Maestro Muse');
    assert.equal(pc.lores.some(l=>l.name==='Bardic Lore'),muse==='Enigma Muse');
    assert.equal(sc.signatureSpells?.includes(grant)??false,level===3);
    if(level===3){
      assert.equal(sc.slotsMax[2],2);
      assert.equal(sc.spells.filter(s=>s.rank===2).length,2);
      assert.ok(options.find(o=>o.spell.name===grant)?.ranks.some(r=>r.rank===2));
    }
  }
}
console.log('Bard muse, composition resource and signature acquisition regressions passed.');

import { clearBardComposition, applyBardCompositionCondition, isBardComposition } from '../src/lib/rules/integration/bardComposition';
import { tickConditionDurations } from '../src/lib/rules/combat/conditionState';
import { combatStatusBonus } from '../src/lib/rules/integration/combatConditionModifiers';
import type { Combatant, ConditionInstance } from '../src/types/pf2e';
const composition:ConditionInstance={name:'Courageous',durationRounds:1};
const allied=applyBardCompositionCondition(applyBardCompositionCondition([],'bard-a',composition),'bard-b',composition);
const ally={id:'ally',conditions:allied} as Combatant;
assert.equal(allied.length,2);
assert.equal(combatStatusBonus(ally,'attack'),1);
assert.equal(combatStatusBonus(ally,'damage'),1);
assert.equal(combatStatusBonus(ally,'save-fear'),1);
assert.equal(tickConditionDurations([ally],['ally'],'end').combatants[0].conditions.length,2);
assert.equal(tickConditionDurations([ally],['bard-a'],'start').combatants[0].conditions[0].sourceId,'bard-b');
assert.equal(clearBardComposition([ally],'bard-a')[0].conditions[0].sourceId,'bard-b');
assert.equal(isBardComposition({name:'Courageous Anthem'}),true);
assert.equal(isBardComposition({name:'Song of Strength',traits:['composition']}),true);
assert.equal(isBardComposition({name:'Soothe',traits:['mental']}),false);
console.log('Bard composition source clocks and typed stacking regressions passed.');

import { lingeringCompositionOutcome, supportsLingeringComposition } from '../src/lib/rules/integration/bardComposition';
assert.deepEqual([lingeringCompositionOutcome(20,10,[1,3],1).rounds,lingeringCompositionOutcome(12,10,[3],1).rounds,lingeringCompositionOutcome(2,1,[3],1).rounds],[4,3,1]);
assert.equal(lingeringCompositionOutcome(2,1,[3],1).refund,true);
assert.equal(lingeringCompositionOutcome(20,10,[1,3],1).refund,false);
const maestro=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',1),subclassName:'Maestro Muse'});
assert.equal(supportsLingeringComposition(buildCastOptions(maestro).find(o=>o.spell.name==='Courageous Anthem')!.spell),true);
assert.equal(supportsLingeringComposition(buildCastOptions(maestro).find(o=>o.spell.name==='Lingering Composition')!.spell),false);

for(const level of [1,2,3]){
  const recommended=buildCharacterSheetFromDraft(createRecommendedDraft('Bard',level));
  assert.equal(recommended.spellcasters[0].spells.filter(s=>s.rank===1).length,level===1?3:4);
}

import { songOfStrengthModifiers } from '../src/lib/rules/combat/statistics';
const strength=applyBardCompositionCondition([],'bard-a',{name:'Song of Strength',durationRounds:1});
assert.deepEqual(songOfStrengthModifiers({conditions:[...strength,...strength]}),[{source:'song-of-strength',type:'status',value:1}]);
assert.equal(songOfStrengthModifiers({conditions:allied}).length,0);
assert.equal(clearBardComposition([{...ally,conditions:[...strength,...allied]}],'bard-a')[0].conditions.length,1);
const warrior=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),subclassName:'Warrior Muse',selectedFeats:['Song of Strength']});
const song=buildCastOptions(warrior).find(o=>o.spell.name==='Song of Strength');
assert.equal(song?.kind,'cantrip');
assert.equal(song?.spell.conditionApplied?.name,'Song of Strength');
assert.equal(supportsLingeringComposition(song!.spell),true);

import { ownsBardFeat, bardSkillForAction, wellVersedModifiers, bardicLoreModifier } from '../src/lib/rules/integration/bardFeatures';
import { getRecallSkillOptions } from '../src/lib/rules/combat/recallKnowledge';
const poly=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),subclassName:'Polymath Muse',selectedFeats:[]});
assert.equal(ownsBardFeat(poly,'Versatile Performance'),true);
assert.equal(bardSkillForAction(poly,'demoralize','intimidation',true),'performance');
assert.equal(bardSkillForAction(poly,'demoralize','intimidation',false),'intimidation');
assert.equal(bardSkillForAction(poly,'feint','deception',true),'deception');
const well=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),selectedFeats:['Well-Versed']});
assert.deepEqual(wellVersedModifiers(well,['auditory','sonic']),[{source:'bard:well-versed',type:'circumstance',value:1}]);
assert.deepEqual(wellVersedModifiers(well,['fear']),[]);
assert.deepEqual(wellVersedModifiers({...well,className:'Fighter'},['auditory']),[]);
const enigma=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',1),subclassName:'Enigma Muse'});
const bardActor={id:enigma.id,side:'pc',className:'Bard',level:1,feats:enigma.feats,lores:enigma.lores,conditions:[],skills:Object.fromEntries(Object.entries(enigma.skills).map(([k,v])=>[k,v.modifier]))} as unknown as Combatant;
const recallTarget={id:'beast',name:'Wolf',subtitle:'Animal',traits:['animal'],recallKnowledgeSkills:['nature']} as Combatant;
assert.equal(bardicLoreModifier(bardActor),enigma.lores.find(l=>l.name==='Bardic Lore')?.modifier);
const bardLoreOption=getRecallSkillOptions(bardActor,recallTarget).find(o=>o.id==='lore:Bardic Lore');
assert.equal(bardLoreOption?.dcAdjustment,0);
assert.equal(bardLoreOption?.modifier,bardicLoreModifier(bardActor));
assert.equal(getRecallSkillOptions({...bardActor,feats:[]},recallTarget).some(o=>o.id==='lore:Bardic Lore'),false);
const versatileCtx={...ctx,className:'Bard',owned:new Set(['versatile performance']),skills:{performance:4 as const,intimidation:0 as const}};
assert.equal(checkFeatEligibility(feat('expert in Intimidation',{c:'skill',t:['skill']}),versatileCtx).status,'ok');
assert.equal(checkFeatEligibility(feat('expert in Intimidation',{c:'class',t:['bard']}),versatileCtx).status,'blocked');

import { extendMartialPerformance } from '../src/lib/rules/integration/bardComposition';
const warriorActor={...ally,id:'warrior',side:'pc',level:2,className:'Bard',feats:warrior.feats,conditions:applyBardCompositionCondition([],'warrior',{name:'Courageous',durationRounds:1})} as Combatant;
const warriorAlly={...ally,id:'warrior-ally',side:'pc',conditions:applyBardCompositionCondition(allied,'warrior',{name:'Courageous',durationRounds:1})} as Combatant;
const foe={...ally,id:'enemy',side:'enemy',conditions:[]} as Combatant;
const formation=[warriorActor,warriorAlly,foe];
assert.equal(extendMartialPerformance(formation,'warrior','enemy',0),formation);
assert.equal(extendMartialPerformance(formation,'warrior','warrior-ally',4),formation);
const extended=extendMartialPerformance(formation,'warrior','enemy',4);
assert.equal(extended[0].conditions[0].durationRounds,2);
assert.equal(extended[1].conditions.find(c=>c.sourceId==='warrior')?.durationRounds,2);
assert.equal(extended[1].conditions.find(c=>c.sourceId==='bard-b')?.durationRounds,1);
assert.equal(extendMartialPerformance(extended,'warrior','enemy',4),extended);
const recast=extended.map(c=>c.id==='warrior'?{...c,conditions:applyBardCompositionCondition(c.conditions,'warrior',{name:'Song of Strength',durationRounds:1})}:c);
const cleanRecast=clearBardComposition(recast,'warrior').map(c=>c.id==='warrior'?{...c,conditions:applyBardCompositionCondition(c.conditions,'warrior',{name:'Song of Strength',durationRounds:1})}:c);
assert.equal(extendMartialPerformance(cleanRecast,'warrior','enemy',4)[0].conditions[0].durationRounds,2);

import { resolveSpellEntry } from '../src/lib/pf2eCompendium';
import { planCastResources } from '../src/lib/rules/integration/spellCastResources';
const signatureBard=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',3),subclassName:'Enigma Muse',selectedRank1Spells:['Fear','Force Barrage','Phantom Pain'],selectedRank2Spells:['Soothe','Noise Blast'],bardSignatureChoices:{1:'Fear',2:'Soothe'}});
const sootheOption=buildCastOptions(signatureBard).find(o=>o.spell.name==='Soothe')!;
assert.deepEqual(sootheOption.ranks.map(r=>r.rank),[1,2]);
assert.equal(sootheOption.spell.rank,1);
assert.equal(sootheOption.spell.healFormula,resolveSpellEntry('Soothe',1,'occult',3).healFormula);
const highSoothe=planCastResources(signatureBard,{actorId:signatureBard.id,optionKey:sootheOption.key,rank:2});
assert.equal(highSoothe.ok,true);
if(highSoothe.ok){
 assert.equal(highSoothe.spell.healFormula,resolveSpellEntry('Soothe',2,'occult',3).healFormula);
 assert.equal(highSoothe.resources.spellcasters?.[0].slotsUsed[2],1);
 assert.equal(highSoothe.resources.spellcasters?.[0].slotsUsed[1],0);
}
const lowSoothe=planCastResources(signatureBard,{actorId:signatureBard.id,optionKey:sootheOption.key,rank:1});
assert.equal(lowSoothe.ok,true);
if(lowSoothe.ok){
 assert.equal(lowSoothe.resources.spellcasters?.[0].slotsUsed[1],1);
 assert.equal(lowSoothe.resources.spellcasters?.[0].slotsUsed[2],0);
}

import { rollSecretCheck } from '../src/lib/pf2eRules';
import { planLoremasterEtude } from '../src/lib/rules/integration/bardReactions';
const etudeSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),subclassName:'Enigma Muse',selectedFeats:["Loremaster's Etude"]});
const etudeActor={...bardActor,id:'etude',className:'Bard',side:'pc',level:2,focusSpells:etudeSheet.focusSpells,focusPointsCurrent:etudeSheet.focusPointsCurrent,feats:etudeSheet.feats,reactionAvailable:true,defeated:false,x:0,y:0,zFt:0,weapons:[]} as Combatant;
const etudePlan=planLoremasterEtude(etudeActor,etudeActor,[etudeActor],new Map());
assert.equal(etudePlan?.resources.focusPointsCurrent,(etudeActor.focusPointsCurrent??0)-1);
assert.ok(planLoremasterEtude({...etudeActor,reactionAvailable:false},etudeActor,[etudeActor],new Map()));
assert.equal(etudePlan?.spell.actions,'free');
assert.equal(planLoremasterEtude({...etudeActor,compositionUsedThisTurn:true},etudeActor,[etudeActor],new Map()),undefined);
const fortuneDice=[3,17];
assert.equal(rollSecretCheck(5,20,true,()=>fortuneDice.shift()!).natural,17);
assert.equal(fortuneDice.length,0);

import { overtureForSkill, overtureAidDegree } from '../src/lib/rules/integration/bardComposition';
const overtureCaster={...warriorActor,conditions:applyBardCompositionCondition([],'warrior',{name:'Uplifting Overture',durationRounds:1,aidSkill:'athletics',affectedIds:['warrior-ally']})};
assert.ok(overtureForSkill(overtureCaster,'warrior-ally','athletics'));
assert.equal(overtureForSkill(overtureCaster,'warrior-ally','deception'),undefined);
assert.equal(overtureForSkill(overtureCaster,'enemy','athletics'),undefined);
assert.equal(overtureForSkill(overtureCaster,'warrior-ally'),undefined);
assert.equal(overtureAidDegree('failure',2),'success');
assert.equal(overtureAidDegree('criticalFailure',2),'criticalFailure');
assert.equal(overtureAidDegree('criticalFailure',8),'criticalSuccess');
assert.equal(extendMartialPerformance([overtureCaster,foe],'warrior','enemy',4)[0].conditions[0].durationRounds,1);
const overtureMaestro=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),subclassName:'Maestro Muse',selectedFeats:['Uplifting Overture']});
assert.equal(buildCastOptions(overtureMaestro).find(o=>o.spell.name==='Uplifting Overture')?.kind,'cantrip');

import { beginHymn, sustainHymn, hymnSustainTarget, startHymnTurn } from '../src/lib/rules/integration/bardHymn';
const hymnSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',3),selectedFeats:['Hymn of Healing']});
assert.equal(buildCastOptions(hymnSheet).find(o=>o.spell.name==='Hymn of Healing')?.spell.rank,2);
const hymnCaster={...warriorActor,id:'singer',conditions:[],currentHp:15,maxHp:20,tempHp:0,defeated:false} as Combatant;
const hymnTarget={...warriorAlly,conditions:[],currentHp:5,maxHp:20,tempHp:0,defeated:false} as Combatant;
const hymnStart=beginHymn([hymnCaster,hymnTarget],'singer',hymnTarget.id,2);
assert.equal(hymnStart[1].currentHp,5);
assert.equal(hymnStart[1].tempHp,4);
assert.equal(hymnSustainTarget(hymnStart,'singer'),undefined);
const recipientTurn=startHymnTurn(hymnStart,[hymnTarget.id]);
assert.equal(recipientTurn[1].currentHp,9);
const nextSingerTurn=startHymnTurn(recipientTurn,['singer']);
assert.equal(nextSingerTurn[1].tempHp,0);
assert.ok(hymnSustainTarget(nextSingerTurn,'singer'));
const sustained=sustainHymn(nextSingerTurn,'singer');
assert.equal(sustained[1].tempHp,4);
assert.equal(hymnSustainTarget(sustained,'singer'),undefined);
assert.equal(clearBardComposition(sustained,'singer')[1].tempHp,0);
const priorPool=beginHymn([hymnCaster,{...hymnTarget,tempHp:8,rageTempHp:true}],'singer',hymnTarget.id,1);
assert.equal(priorPool[1].tempHp,8);
assert.equal(priorPool[1].rageTempHp,true);
assert.equal(clearBardComposition(priorPool,'singer')[1].tempHp,8);
const undeadHymn=beginHymn([hymnCaster,{...hymnTarget,voidHealing:true}],'singer',hymnTarget.id,1);
assert.equal(undeadHymn[1].conditions.length,0);

import { counterPerformanceModes, planCounterPerformance, betterCounterResult } from '../src/lib/rules/integration/bardReactions';
assert.deepEqual(counterPerformanceModes(['mental','sonic']),[]);
assert.deepEqual(counterPerformanceModes(['Auditory','visual']),['auditory','visual']);
const counterActor={...etudeActor,focusSpells:maestro.focusSpells,focusPointsCurrent:1,conditions:[]};
const counterPlan=planCounterPerformance(counterActor,[counterActor],[counterActor],new Map(),'auditory');
assert.equal(counterPlan?.resources.focusPointsCurrent,0);
assert.deepEqual(counterPlan?.recipientIds,[counterActor.id]);
assert.equal(planCounterPerformance({...counterActor,focusPointsCurrent:0},[counterActor],[counterActor],new Map(),'auditory'),undefined);
const saved={degree:'failure' as const,rollTotal:12,natural:5};
assert.equal(betterCounterResult(saved,{natural:14,total:21},(nat,total)=>evaluateDegreeOfSuccess(nat,total,20)).degree,'success');
assert.equal(betterCounterResult({...saved,degree:'success' as const},{natural:1,total:11},(nat,total)=>evaluateDegreeOfSuccess(nat,total,20)).degree,'success');

import { evaluateDegreeOfSuccess } from '../src/lib/pf2eRules';

const multiDraft={...createRecommendedDraft('Bard',2),subclassName:'Warrior Muse',selectedFeats:['Multifarious Muse'],bardAdditionalMuse:'Maestro Muse',selectedRank1Spells:['Force Barrage','Phantom Pain','Sure Strike']};
const multi=buildCharacterSheetFromDraft(multiDraft);
assert.ok(multi.feats.some(f=>f.name==='Lingering Composition'&&f.slot==='Multifarious Muse grant'));
assert.ok(multi.specials.includes('Maestro Muse'));
assert.ok(multi.focusSpells.some(s=>s.name==='Lingering Composition'));
assert.equal(multi.focusPointsMax,2);
assert.ok(multi.spellcasters[0].spells.some(s=>s.name==='Fear'));
assert.ok(!multi.spellcasters[0].spells.some(s=>s.name==='Soothe'));
const multiEnigma=buildCharacterSheetFromDraft({...multiDraft,bardAdditionalMuse:'Enigma Muse'});
assert.ok(multiEnigma.lores.some(l=>l.name==='Bardic Lore'));
assert.ok(multiEnigma.feats.some(f=>f.name==='Bardic Lore'));
const invalidMulti=buildCharacterSheetFromDraft({...multiDraft,selectedFeats:[]});
assert.ok(!invalidMulti.specials.includes('Maestro Muse'));
assert.ok(!invalidMulti.focusSpells.some(s=>s.name==='Lingering Composition'));

import { recordPolymathLearned, preparePolymathSpell, projectPolymathSpell } from '../src/lib/rules/spellcasting/bardPolymath';
const polyDaily=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',3),subclassName:'Polymath Muse',selectedFeats:['Esoteric Polymath'],selectedRank1Spells:['Fear','Soothe','Sure Strike'],selectedRank2Spells:['Noise Blast','Dispel Magic'],bardSignatureChoices:{1:'Fear',2:'Noise Blast'}});
const polySc=polyDaily.spellcasters[0];
const extraSignature=preparePolymathSpell(polyDaily,polySc,'Soothe',1);
assert.deepEqual(extraSignature.signatureSpells,polySc.signatureSpells);
assert.ok(projectPolymathSpell(polyDaily,extraSignature).signatureSpells?.includes('Soothe'));
const extraBook=recordPolymathLearned(polyDaily,polySc,'Invisibility');
const preparedBook=preparePolymathSpell(polyDaily,extraBook,'Invisibility',2);
const bookActor={...polyDaily,spellcasters:[preparedBook]};
const bookOption=buildCastOptions(bookActor).find(o=>o.spell.name==='Invisibility');
assert.equal(bookOption?.kind,'spontaneous');
assert.deepEqual(bookOption?.ranks.map(r=>r.rank),[2]);
assert.equal(preparedBook.spells.some(s=>s.name==='Invisibility'),false);
assert.equal(buildCastOptions({...bookActor,feats:[]}).some(o=>o.spell.name==='Invisibility'),false);
assert.equal(buildCastOptions({...bookActor,spellcasters:[preparePolymathSpell(polyDaily,preparedBook,'',0)]}).some(o=>o.spell.name==='Invisibility'),false);
if(bookOption){
 const cast=planCastResources(bookActor,{actorId:bookActor.id,optionKey:bookOption.key,rank:2});
 assert.equal(cast.ok,true);
 if(cast.ok)assert.equal(cast.resources.spellcasters?.[0].slotsUsed[2],1);
}
