import assert from 'node:assert/strict';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {nativeArmorCheckProfile,armorSkillCandidates} from '../src/lib/armorCheckRules';
import {sessionSkillModifiers} from '../src/lib/campaigns/challengeChecks';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {initializeCombatants} from '../src/lib/combatEngine';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import type {CharacterSheet,ProficiencyRank} from '../src/types/pf2e';

const feat=classifyImportedFeat('Armored Stealth','Skill',2);
assert.equal(feat.publishedFeatSourceId,'feats:lB9MVGCJr7aJQuIH');
const base=createStarterRoster(1).find(p=>p.id==='iconic-merisiel')!;
const breastplate=lookupEquipmentByName('Breastplate')!;
const chain=lookupEquipmentByName('Chain Mail')!;
assert.ok(breastplate&&!breastplate.t.includes('noisy'));
assert.ok(chain&&chain.t.includes('noisy'));
function sheet(item:typeof breastplate,rank:ProficiencyRank=4,strength=0,armorRank:ProficiencyRank=2):CharacterSheet{
 return {...base,source:'builder',level:rank===8?15:rank===6?7:3,feats:[feat],attributes:{...base.attributes,str:strength},
  skills:{...base.skills,stealth:{profRank:rank,modifier:12}},equipment:[item.n],equipmentSourceIds:{[item.n]:item.id},inventory:undefined,
  sheetDetails:{...base.sheetDetails,proficiencies:{...base.sheetDetails?.proficiencies,armor:{unarmored:2,light:armorRank,medium:armorRank,heavy:armorRank}}}} as CharacterSheet;
}
function value(pc:CharacterSheet,skill:'stealth'|'thievery'='stealth'){
 const profile=nativeArmorCheckProfile(pc);
 assert.ok(profile);
 return armorSkillCandidates(profile,pc.attributes.str,skill).reduce((sum,m)=>sum+m.value,0);
}
const expert=sheet(breastplate);
const profile=nativeArmorCheckProfile(expert)!;
assert.ok(profile.checkPenalty<0&&profile.strength>0);
const original=profile.checkPenalty;
assert.equal(profile.armoredStealthRank,4);
assert.equal(value(expert),Math.min(0,original+1));
assert.equal(value(sheet(breastplate,6)),Math.min(0,original+2));
assert.equal(value(sheet(breastplate,8)),Math.min(0,original+3));
assert.equal(value(expert,'thievery'),original);
assert.equal(value({...expert,feats:[]}),original);
assert.equal(value(sheet(breastplate,2)),original);
assert.equal(value(sheet(breastplate,4,0,0)),original);
assert.equal(value({...expert,feats:[{...feat,sourceLink:undefined,publishedFeatSourceId:'feats:wrong'}]}),original);
assert.equal(value(sheet(breastplate,4,profile.strength)),0);
const noisy=sheet(chain);
const noisyProfile=nativeArmorCheckProfile(noisy)!;
assert.ok(noisyProfile.noisy&&noisyProfile.checkPenalty<0&&noisyProfile.strength>0);
assert.equal(value(noisy),noisyProfile.checkPenalty);
const strong=sheet(chain,4,noisyProfile.strength);
assert.equal(value(strong),0);
assert.equal(value({...strong,feats:[]}),noisyProfile.checkPenalty);
const stowed={...expert,inventory:ensureCharacterInventory(expert).map(i=>i.category==='armor'?{...i,carryState:'stowed' as const}:i)};
assert.equal(nativeArmorCheckProfile(stowed),undefined);
assert.equal(nativeArmorCheckProfile({...expert,source:'pathbuilder'}),undefined);
assert.equal(sessionSkillModifiers(expert,'stealth').find(m=>m.source===breastplate.id+':check-penalty')?.value??0,Math.min(0,original+1));
const encounter={id:'armored-stealth-fixture',title:'Fixture',subtitle:'Fixture',description:'Fixture',severity:'Low' as const,xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright' as const,terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
const actor=initializeCombatants([expert],encounter,[]).find(c=>c.side==='pc'&&!c.masterCombatantId)!;
assert.equal(actor.armorCheck?.armoredStealthRank,4);
const plain={...actor,armorCheck:{...profile,armoredStealthRank:undefined}};
assert.equal(resolveCombatSkillCheck(actor,'stealth',[],'rolled-skill').total-resolveCombatSkillCheck(plain,'stealth',[],'rolled-skill').total,1);


// The same armor contribution reaches an authored Squeeze, not just an
// ordinary combat or exploration Acrobatics check.
import {squeezeEligibility} from '../src/lib/rules/exploration/squeeze';
import {challengeModifier,challengePerceptionModifier} from '../src/lib/campaigns/challengeChecks';
import {explorationSkillModifier} from '../src/lib/rules/exploration/untrainedImprovisation';
{
 const actor={...expert,size:'Medium' as const,currentHp:20,skills:{...expert.skills,acrobatics:{profRank:2 as const,modifier:10}}};
 const passage={distanceFt:15,dc:20,minimumRank:2 as const,largestSqueezableSize:'Medium' as const};
 const result=squeezeEligibility(actor,passage);
 assert.ok(result.ok&&result.requiresCheck);
 assert.equal(result.modifier,challengeModifier(actor,'acrobatics'));
 assert.equal(result.modifier,10+armorSkillCandidates(profile,actor.attributes.str,'acrobatics').reduce((sum,m)=>sum+m.value,0));
 const noArmor={...actor,inventory:ensureCharacterInventory(actor).map(i=>i.category==='armor'?{...i,carryState:'stowed' as const}:i)};
 const unarmored=squeezeEligibility(noArmor,passage);
 assert.ok(unarmored.ok&&unarmored.requiresCheck);
 assert.equal(unarmored.modifier,10);
}
{
 const actor={...base,persistentConditions:[],feats:[],equipment:[],inventory:[],wornItemRules:[],passiveItemBase:'pathbuilder-skill-perception-v1' as const};
 const dose={name:'Consumable Effect' as const,sourceId:'equipment:7Y2yOr4ltpP2tyuL',applicationId:'activation:preventive-dose',value:1,expiresAtSeconds:3600};
 const enhanced={...actor,persistentConditions:[dose]};
 // Sense Motive is not trap or secret-door discovery.
 assert.equal(challengePerceptionModifier(enhanced,'sense-motive'),challengePerceptionModifier(actor,'sense-motive')+1);
 const forged={...enhanced,persistentConditions:[{...dose,sourceId:'equipment:unknown'}]};
 assert.equal(challengePerceptionModifier(forged,'sense-motive'),challengePerceptionModifier(actor,'sense-motive'));
 // Synthetic typed grant exercises the generic stack, without claiming this
 // test-only item modifier belongs to any published condition.
 const candidate={name:'Guidance' as const,sourceId:'fixture:typed-skill',checkModifiers:[{kind:'check' as const,selector:'skill' as const,attribute:'cha' as const,type:'item' as const,value:1}]};
 const diplomacyDose={...dose,sourceId:'equipment:ByaYlK0QmnqEbCE2',expiresAtSeconds:600};
 const stacked={...actor,persistentConditions:[candidate,diplomacyDose]};
 assert.equal(challengeModifier(stacked,'diplomacy'),explorationSkillModifier(actor,'diplomacy')+1);
}

import {ordinaryHazardActor} from '../src/lib/campaigns/sideOfficeHazard';
import {resolveHazardSaveEffect} from '../src/lib/rules/exploration/hazardSaveEffects';
import {newRestClock} from '../src/lib/restTracking';
import type {SavedSessionProgress} from '../src/lib/campaigns/sessionProgress';
const fullPlate=lookupEquipmentByName('Full Plate')!;
assert.ok(fullPlate?.t.includes('bulwark'));
const armored={...sheet(fullPlate),attributes:{...base.attributes,dex:0},saves:{fortitude:0,reflex:2,will:0},currentHp:20,maxHp:20,tempHp:0,companions:[],explorationActivity:'Search' as const};
const progress={partyHp:{[armored.id]:20},partyConditions:{[armored.id]:[]},restClock:newRestClock()} as unknown as SavedSessionProgress;
const projected=ordinaryHazardActor(progress,armored)?.actor;
assert.ok(projected?.armorCheck?.bulwark);
const ordinary=ordinaryHazardActor(progress,{...armored,inventory:ensureCharacterInventory(armored).map(i=>i.category==='armor'?{...i,carryState:'stowed' as const}:i)})?.actor;
assert.ok(ordinary&&!ordinary.armorCheck);
const hazard={sourceId:'hazards:0dg9YrjsDi6Ap3jF',save:'reflex' as const,dc:15,formula:'4',damageType:'bludgeoning',traits:[],magical:false,rows:{criticalSuccess:{multiplier:0 as const},success:{multiplier:.5 as const},failure:{multiplier:1 as const},criticalFailure:{multiplier:2 as const}}};
const hazardRun=(a:typeof projected)=>resolveHazardSaveEffect(hazard,[a!],{recipients:[{actorId:a!.id,coverBonus:0}],allRecipientsAndResponsesAuthorized:true},'bulwark-hazard',()=>11);
assert.equal(hazardRun(projected)?.outcomes[0].degree,'success');
assert.equal(hazardRun(ordinary)?.outcomes[0].degree,'failure');
assert.equal(hazardRun(projected)?.state[0].currentHp,18);
assert.equal(hazardRun(ordinary)?.state[0].currentHp,16);
