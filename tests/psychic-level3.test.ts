import assert from 'node:assert/strict';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { getClassProgressionProfile, getStandardSlotsForRankAtLevel, getClassWeaponRank } from '../src/lib/pf2eClassProgression';
import { PSYCHIC_MINDS } from '../src/data/characterBuilder/classes';
import { classFeatSlots } from '../src/lib/classFeatSlots';
const profile=getClassProgressionProfile('Psychic');
for(const level of [1,2,3]){
  const draft=createRecommendedDraft('Psychic',level);
  const sheet=buildCharacterSheetFromDraft({...draft,selectedFeats:[],selectedCantrips:['Daze','Shield','Guidance','Light','Needle Darts'],selectedRank1Spells:['Fear','Soothe','Command'],selectedRank2Spells:['Darkness','Invisibility']});
  assert.equal(sheet.className,'Psychic');
  assert.equal(sheet.focusPointsMax,2);
  assert.equal(sheet.focusPointsCurrent,2);
  const caster=sheet.spellcasters[0];
  assert.equal(caster.castingType,'spontaneous');
  assert.equal(caster.tradition,'occult');
  assert.equal(caster.slotsMax[1],level===1?1:2);
  assert.equal(caster.slotsMax[2],level===3?1:undefined);
  assert.equal(caster.slotsMax[1],getStandardSlotsForRankAtLevel(level,1,profile));
  assert.equal(caster.spells.filter(s=>s.isCantrip).length,6);
  assert.ok(caster.spells.filter(s=>s.isCantrip&&s.manualOnly).length>=3);
  assert.equal(classFeatSlots({...draft,selectedFeats:[]}).length,level===1?0:1);
}
for(const [subclassName,mind] of Object.entries(PSYCHIC_MINDS)){
  const draft=createRecommendedDraft('Psychic',3);
  const sheet=buildCharacterSheetFromDraft({...draft,subclassName,selectedFeats:[]});
  const spells=sheet.spellcasters[0].spells;
  for(const name of mind.psi)assert.ok(spells.some(s=>s.name.toLowerCase()===name.toLowerCase()&&s.manualOnly));
  for(const name of mind.ranked.filter(Boolean))assert.ok(spells.some(s=>s.name.toLowerCase()===name.toLowerCase()));
}
assert.equal(getClassWeaponRank('Psychic',1,'simple','club'),2);
assert.equal(getClassWeaponRank('Psychic',1,'martial','sword'),0);
assert.equal(getStandardSlotsForRankAtLevel(1,1,getClassProgressionProfile('Bard')),2);
console.log('Psychic level 1–3 native repertoire, mind grants, slots and focus foundation');

import { buildCastOptions } from '../src/lib/spellcasting';
import { PSYCHIC_SUBCONSCIOUS, type PsychicSubconscious } from '../src/data/characterBuilder/classes';
for(const [name,mind] of Object.entries(PSYCHIC_SUBCONSCIOUS)){
  const draft=createRecommendedDraft('Psychic',3);
  const sheet=buildCharacterSheetFromDraft({...draft,psychicSubconscious:name as PsychicSubconscious,psychicSignatures:{1:'Fear',2:'Darkness'},selectedRank1Spells:['Fear','Soothe'],selectedRank2Spells:['Darkness'],selectedFeats:[]});
  assert.equal(sheet.keyAbility,mind.ability);
  assert.ok(sheet.specials.includes(name));
  assert.ok(sheet.specials.includes(mind.action));
  assert.deepEqual(sheet.spellcasters[0].signatureSpells,['Fear','Darkness']);
  const options=buildCastOptions(sheet);
  assert.ok(options.find(o=>o.spell.name==='Fear')?.ranks.some(r=>r.rank===2));
  for(const psi of PSYCHIC_MINDS['The Distant Grasp'].psi)
    assert.ok(options.some(o=>o.psiAmp&&o.spell.name.toLowerCase()===psi.toLowerCase()+' (amp)'));
}

import {canUnleashPsyche,unleashPsyche,startPsychicTurn,recordPsychicCast,closePsychicWindow,reconcilePsychicUnconscious,psycheDamageBonus} from '../src/lib/rules/integration/psychicPsyche';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';
const encounter:CombatEncounterData={id:'psyche-test',title:'Psychic test',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Psychic',3),selectedFeats:[],selectedRank1Spells:['Force Barrage','Fear']});
const actor=initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!;
assert.ok(actor);
assert.equal(canUnleashPsyche(actor),false);
const opened=startPsychicTurn(recordPsychicCast(actor));
assert.equal(canUnleashPsyche(opened),true);
assert.equal(canUnleashPsyche(closePsychicWindow(opened)),false);
const active=unleashPsyche(opened);
assert.equal(active.psychicPsyche?.activeTurns,2);
assert.equal(canUnleashPsyche(active),false);
const caster=active.spellcasters![0];
const barrage=caster.spells.find(s=>s.name==='Force Barrage')!;
assert.equal(psycheDamageBonus(active,barrage,'spontaneous',caster),2);
assert.equal(psycheDamageBonus(active,barrage,'staff',caster),0);
assert.equal(psycheDamageBonus(active,barrage,'spontaneous',{...caster,name:'Bard'}),0);
const second=startPsychicTurn(active);
assert.equal(second.psychicPsyche?.activeTurns,1);
const recovery=startPsychicTurn(second);
assert.equal(recovery.psychicPsyche?.recoveryTurns,2);
assert.ok(recovery.conditions.some(c=>c.name==='Stupefied'&&c.value===1&&c.durationRounds===2));
assert.equal(psycheDamageBonus(recovery,barrage,'spontaneous',caster),0);
const unconscious=reconcilePsychicUnconscious({...active,conditions:[{name:'Unconscious'}]});
assert.equal(unconscious.psychicPsyche?.activeTurns,0);
assert.equal(unconscious.psychicPsyche?.recoveryTurns,2);

import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
for(const [subclassName,mind] of Object.entries(PSYCHIC_MINDS)){
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Psychic',3),subclassName,selectedFeats:[]});
 const opts=buildCastOptions(sheet);
 assert.equal(opts.filter(o=>o.psiAmp).length,3);
 for(const name of mind.psi){
  const opt=opts.find(o=>o.psiAmp&&o.spell.name===name+' (Amp)')!;
  assert.ok(opt);
  const plan=planCastResources(sheet,{actorId:sheet.id,optionKey:opt.key,rank:opt.spell.rank});
  assert.ok(plan.ok);
  if(plan.ok){assert.equal(plan.resources.focusPointsCurrent,1);assert.equal(plan.resources.spellcasters,undefined);}
  assert.equal(planCastResources({...sheet,focusPointsCurrent:0},{actorId:sheet.id,optionKey:opt.key,rank:opt.spell.rank}).ok,false);
  assert.equal(planCastResources({...sheet,className:'Bard'},{actorId:sheet.id,optionKey:opt.key,rank:opt.spell.rank}).ok,false);
 }
}

import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
const l1=buildCharacterSheetFromDraft({...createRecommendedDraft('Psychic',1),selectedFeats:[]});
const l2=applyPf2eLevelUp({...l1,focusPointsCurrent:0});
const l3=applyPf2eLevelUp(l2);
assert.equal(l2.spellcasters[0].slotsMax[1],2);
assert.equal(l2.spellcasters[0].spells.filter(s=>s.rank===1&&!s.isCantrip).length,3);
assert.equal(l3.spellcasters[0].slotsMax[2],1);
assert.equal(l3.spellcasters[0].spells.filter(s=>s.rank===2&&!s.isCantrip).length,2);
assert.equal(l3.spellcasters[0].signatureSpells?.length,2);
assert.equal(l3.focusPointsCurrent,0);
assert.equal(buildCastOptions(l3).filter(o=>o.psiAmp).length,3);

import {ownedPsycheAction,planPsycheAction,expireRestoreMind,recallsTeachings} from '../src/lib/rules/integration/psychicActions';
import {getEffectiveSave} from '../src/lib/rules/combat/statistics';
const threats={...active,actionsRemaining:3,playerSpecials:['Precise Discipline'],feats:[]};
assert.equal(ownedPsycheAction(threats),'Calculate Threats');
const calculated=planPsycheAction([threats],threats.id,threats.id,'Calculate Threats',new Map());
assert.ok(calculated.ok);
if(calculated.ok){assert.equal(calculated.state[0].actionsRemaining,2);assert.equal(getEffectiveSave(calculated.state[0],'reflex'),getEffectiveSave(threats,'reflex')+2);}
assert.equal(planPsycheAction([threats],threats.id,'other','Calculate Threats',new Map()).ok,false);
assert.equal(planPsycheAction([threats],threats.id,threats.id,'Fade Into Daydreams',new Map()).ok,false);
assert.equal(planPsycheAction([{...threats,psychicPsyche:undefined}],threats.id,threats.id,'Calculate Threats',new Map()).ok,false);
const emotional={...threats,playerSpecials:['Emotional Acceptance'],languages:['Common']};
const ally={...actor,id:'ally',x:emotional.x+1,y:emotional.y,currentHp:1,languages:['Common'],conditions:[]};
const restored=planPsycheAction([emotional,ally],emotional.id,emotional.id,'Restore the Mind',new Map(),ally.id,'heal');
assert.ok(restored.ok);
if(restored.ok){assert.equal(restored.state[1].currentHp,Math.min(ally.maxHp,1+2+2*emotional.level));assert.equal(planPsycheAction(restored.state,emotional.id,emotional.id,'Restore the Mind',new Map(),ally.id,'heal').ok,false);}
const mental=planPsycheAction([emotional,ally],emotional.id,emotional.id,'Restore the Mind',new Map(),ally.id,'mental');
assert.ok(mental.ok);if(mental.ok){assert.ok(mental.state[1].conditions.some(c=>c.name==='Restore the Mind'));assert.ok(!expireRestoreMind([{...mental.state[0],psychicPsyche:undefined},mental.state[1]])[1].conditions.some(c=>c.name==='Restore the Mind'));}
const lore={...emotional,playerSpecials:['Gathered Lore']};
const recalled=planPsycheAction([lore,ally],lore.id,lore.id,'Recall the Teachings',new Map());assert.ok(recalled.ok);if(recalled.ok)assert.ok(recallsTeachings(recalled.state[0],ally));

import {resolveDamagePackets} from '../src/lib/damagePackets';
import {resolveSpellSaveOutcome} from '../src/lib/rules/integration/spellSaveOutcomes';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
const thermal=buildCharacterSheetFromDraft({...createRecommendedDraft('Psychic',3),subclassName:'The Oscillating Wave',selectedFeats:[]});
const thermalOptions=buildCastOptions(thermal).filter(o=>o.spell.name.startsWith('Thermal Stasis'));
assert.equal(thermalOptions.length,2);
assert.equal(thermalOptions[0].spell.manualOnly,false);
assert.equal(thermalOptions[0].spell.conditionApplied,undefined);
assert.equal(thermalOptions[0].spell.publishedSpellSourceId,'spells:dhpXpzt7TCm8TbHM');
assert.equal(thermalOptions[1].spell.manualOnly,false);
assert.equal(thermalOptions[1].spell.publishedSpellSourceId,'spells:dhpXpzt7TCm8TbHM#amp');
const warded={...actor,conditions:[{name:'Thermal Stasis' as const,value:4}]};
assert.equal(resolveDamagePackets(warded,[{amount:8,type:'fire'}]).total,4);
assert.equal(resolveDamagePackets(warded,[{amount:8,type:'cold'}]).total,4);
assert.equal(resolveDamagePackets(warded,[{amount:8,type:'mental'}]).total,8);
const whisper=buildCharacterSheetFromDraft({...createRecommendedDraft('Psychic',3),subclassName:'The Silent Whisper',selectedFeats:[]});
const ampedDaze=buildCastOptions(whisper).find(o=>o.spell.name==='Daze (Amp)')!;
assert.ok(!ampedDaze.spell.manualOnly);
const foe={...ally,id:'daze-target',side:'enemy' as const,currentHp:20,maxHp:20,conditions:[],weaknesses:[],resistances:[],immunities:[]};
const dazed=resolveSpellSaveOutcome(ampedDaze.spell,'failure',[{type:'mental',amount:4}],{casterId:actor.id,casterLevel:3,targetId:foe.id});
const settled=settleSaveOutcome([actor,foe],dazed,{originId:actor.id,targetId:foe.id,turnOwnerId:actor.id,fallbackDamageType:'mental',criticalDamage:false,magical:true},()=>1);
assert.equal(settled.damage,5);
assert.equal(settled.state[1].currentHp,15);
assert.equal(getEffectiveSave(settled.state[1],'will'),getEffectiveSave(foe,'will')-1);

import {mentalBufferResistance,planPsiBurst} from '../src/lib/rules/integration/psychicFeats';
const bufferSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Psychic',3),selectedFeats:['Mental Buffer']});
const bufferActor=initializeCombatants([bufferSheet],encounter,[]).find(c=>c.side==='pc')!;
assert.ok(bufferActor.feats?.some(f=>f.name==='Mental Buffer'&&f.category==='Class'));
assert.equal(mentalBufferResistance(bufferActor),1);
const unleashedBuffer={...bufferActor,psychicPsyche:active.psychicPsyche};
assert.equal(mentalBufferResistance(unleashedBuffer),3);
assert.equal(resolveDamagePackets(unleashedBuffer,[{type:'mental',amount:7}]).total,4);
assert.equal(resolveDamagePackets(unleashedBuffer,[{type:'force',amount:7}]).total,7);
const burstSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Psychic',3),selectedFeats:['Psi Burst']});
const burstActor={...initializeCombatants([burstSheet],encounter,[]).find(c=>c.side==='pc')!,actionsRemaining:3,psychicPsyche:active.psychicPsyche};
import {checkNativePsiBurst} from './player-save-ability.cases';
checkNativePsiBurst(burstActor,foe,encounter);
const burst=planPsiBurst([burstActor,foe],burstActor.id,foe.id,burstActor.id,1,'mental',encounter,new Map());
assert.ok(burst);if(burst){assert.equal(burst.save,'will');assert.equal(burst.dice,2);assert.equal(burst.state[0].actionsRemaining,2);assert.equal(planPsiBurst(burst.state,burstActor.id,foe.id,burstActor.id,1,'bludgeoning',encounter,new Map()),undefined);}
if(burst){
 const spent=burst.state[0];
 assert.equal(spent.abilityResources?.entries[0].key,'feats:ryBj7phZqASQSEjV');
 assert.equal(spent.abilityResources?.entries[0].lastRound,1);
 assert.ok(planPsiBurst(burst.state,burstActor.id,foe.id,burstActor.id,2,'bludgeoning',encounter,new Map()));
 assert.equal(planPsiBurst(burst.state,burstActor.id,foe.id,burstActor.id,2,'mental',{...encounter,id:'other-encounter'},new Map()),undefined);
}
assert.equal(planPsiBurst([{...burstActor,psychicPsyche:undefined},foe],burstActor.id,foe.id,burstActor.id,1,'mental',encounter,new Map()),undefined);
import './psychic-cantrips.cases';
