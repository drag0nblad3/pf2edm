import assert from 'node:assert/strict';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {planPersistentDamageTicks} from '../src/lib/rules/integration/persistentDamage';
import { resolveSpellEntry } from '../src/lib/pf2eCompendium';
import { resolveCastVariant, availableCastCosts } from '../src/lib/rules/integration/spellCastVariants';
import { resolveSpellSaveOutcome, validateSpellSaveOutcomes } from '../src/lib/rules/integration/spellSaveOutcomes';
import {createRecommendedDraft, buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import { encounter } from './integration-early-class-progression.ranks-speed-and-initiative.cases';

// Druid initial order acquisition: source-backed options, no extra class slot,
// fixed companion ownership and separate Voice of Nature selection.
for(const [sub,skill,feat,spells,kind] of [
 ['Animal Order','athletics','Animal Companion',['Heal Animal'],'animal_companion'],
 ['Leaf Order','diplomacy','Leshy Familiar',['Cornucopia'],'familiar'],
 ['Storm Order','acrobatics','Storm Born',['Tempest Surge'],undefined],
 ['Untamed Order','intimidation','Untamed Form',['Untamed Shift','Untamed Form'],undefined],
 ['Flame Order','acrobatics','Fire Lung',['Wildfire'],undefined],
 ['Stone Order','crafting','Steadying Stone',['Crushing Ground'],undefined],
 ['Wave Order','medicine','Shore Step',['Rising Surf'],undefined],
] as const) for(const level of [1,2,3]){
 const d=createRecommendedDraft('Druid',level);
 const pc=buildCharacterSheetFromDraft({...d,subclassName:sub,selectedFeats:[],trainedSkills:[],attachCompanion:false,companionKind:'eidolon',companionMature:true,druidVoiceOfNature:'Widen Spell'});
 assert.ok(pc.skills[skill].profRank>=2,sub+' skill');
 assert.equal(pc.feats.filter(f=>f.name===feat&&f.slot==='Subclass grant').length,1);
 const voice=(p:typeof pc)=>p.feats.filter(f=>f.slot==='Voice of Nature grant').map(f=>f.name);
 assert.deepEqual(voice(pc),['Animal Empathy'],'an unoffered choice falls back to the first option');
 assert.deepEqual(voice(buildCharacterSheetFromDraft({...d,subclassName:sub,selectedFeats:[],druidVoiceOfNature:'Plant Empathy'})),['Plant Empathy']);
 assert.ok(pc.languages.includes('Wildsong'));
 assert.deepEqual(pc.focusSpells.map(s=>s.name),[...spells]);
 assert.ok(pc.focusSpells.every(s=>s.isFocus&&s.rank===Math.ceil(level/2)));
 assert.equal(pc.focusPointsMax,spells.length);
 assert.equal(pc.focusPointsCurrent,spells.length);
 assert.equal(pc.companions?.length??0,kind?1:0);
 if(kind){assert.equal(pc.companions?.[0].kind,kind);assert.ok(!pc.companions?.[0].isMature);}
 assert.equal(pc.spellcasters[0].slotsMax[1],level===1?2:3);
 assert.equal(pc.spellcasters[0].slotsMax[2]??0,level===3?2:0);
}

// Order spells: exact low-rank formulas, save degrees and action variants.
for(const level of [1,2,3]){
 const rank=Math.ceil(level/2);
 const tempest=resolveSpellEntry('Tempest Surge',1,'focus',level,true);
 assert.equal(tempest.damageFormula,rank+'d12');
 assert.equal(tempest.saveType,'reflex');
 assert.equal(validateSpellSaveOutcomes(tempest,level),undefined);
 for(const [degree,amount,clumsy] of [['criticalSuccess',0,false],['success',6,false],['failure',12,true],['criticalFailure',24,true]] as const){
   const result=resolveSpellSaveOutcome(tempest,degree,[{amount:12,type:'electricity'}],{casterId:'druid',targetId:'foe',casterLevel:level});
   assert.equal(result.packets.reduce((n,p)=>n+p.amount,0),amount);
   assert.equal(result.conditions.length,clumsy?1:0);
   if(clumsy){assert.equal(result.conditions[0].name,'Clumsy');assert.equal(result.conditions[0].value,2);assert.equal(result.conditions[0].expiresOnId,'druid');}
 }
 const heal=resolveSpellEntry('Heal Animal',1,'focus',level,true);
 assert.deepEqual(availableCastCosts(heal,level),[1,2]);
 const touch=resolveCastVariant(heal,1,level),ranged=resolveCastVariant(heal,2,level);
 assert.ok(touch.ok&&ranged.ok);
 assert.equal(touch.spell.rangeFt,5);assert.equal(touch.spell.healFormula,rank+'d8');
 assert.equal(ranged.spell.rangeFt,30);assert.equal(ranged.spell.healFormula,rank+'d8+'+rank*8);
 assert.equal(resolveCastVariant(heal,3,level).ok,false);
 // Crushing Ground is now partially executable via its reviewed native program.
 const crushing=resolveSpellEntry('Crushing Ground',1,'focus',level,true);
 assert.equal(crushing.publishedSpellSourceId,'spells:AiWtiVmyasyL42J8');
 assert.equal(crushing.manualOnly,false);
 assert.equal(crushing.damageFormula,2*rank+'d6');
 assert.equal(crushing.damageType,'bludgeoning');
 assert.equal(crushing.saveType,'reflex');
 assert.equal(validateSpellSaveOutcomes(crushing,level),undefined);
 for(const [degree,multiplier,offGuard] of [['criticalSuccess',0,false],['success',.5,false],['failure',1,true],['criticalFailure',2,true]] as const){
  const outcome=crushing.saveOutcomes?.[degree];
  assert.equal(outcome?.damageMultiplier,multiplier);
  assert.equal(outcome?.conditions.some(c=>c.name==='Off-Guard'&&c.durationRounds===1),offGuard);
 }
 assert.match(crushing.description,/Manual adjudication:.*Speed penalty.*Escape-capable immobilization.*additional rank-scaled damage/s);
 for(const n of ['Cornucopia','Untamed Shift','Untamed Form','Wildfire','Rising Surf']){
   const manual=resolveSpellEntry(n,1,'focus',level,true);
   assert.equal(manual.manualOnly,true,n);
   assert.equal(manual.damageFormula,undefined,n);
   assert.equal(manual.healFormula,undefined,n);
 }
}

// Order Explorer uses a real level-2 slot and never grants another order's
// skill or initial focus spell. The Untamed Form feat itself is the exception.
for(const [initial,other,granted,focus,kind] of [
 ['Storm Order','Animal Order','Animal Companion',['Tempest Surge'],'animal_companion'],
 ['Animal Order','Leaf Order','Leshy Familiar',['Heal Animal'],'familiar'],
 ['Leaf Order','Animal Order','Animal Companion',['Cornucopia'],'animal_companion'],
 ['Wave Order','Untamed Order','Untamed Form',['Rising Surf','Untamed Form'],undefined],
 ['Untamed Order','Storm Order','Storm Born',['Untamed Shift','Untamed Form'],undefined],
] as const) for(const level of [2,3]){
 const d=createRecommendedDraft('Druid',level);
 const base={...d,subclassName:initial,selectedFeats:[],trainedSkills:[],attachCompanion:false};
 const original=buildCharacterSheetFromDraft(base);
 const pc=buildCharacterSheetFromDraft({...base,selectedFeats:['Order Explorer'],druidExploredOrder:other});
 assert.ok(pc.feats.some(f=>f.name==='Order Explorer'&&f.slot==='Class Feat 2'));
 assert.ok(pc.feats.some(f=>f.name===granted&&f.slot==='Order Explorer grant'&&f.level===2));
 assert.ok(pc.specials.includes(other));
 assert.deepEqual(pc.skills,original.skills);
 assert.deepEqual(pc.focusSpells.map(s=>s.name),[...focus]);
 assert.equal(pc.focusPointsMax,focus.length);
 if(kind)assert.ok(pc.companions?.some(c=>c.kind===kind));
 assert.equal(pc.companions?.length??0,(original.companions?.length??0)+(kind?1:0));
 const invalid=buildCharacterSheetFromDraft({...base,selectedFeats:['Order Explorer'],druidExploredOrder:initial});
 assert.ok(!invalid.feats.some(f=>f.name==='Order Explorer'));
 const forged=buildCharacterSheetFromDraft({...base,selectedFeats:[granted],druidExploredOrder:other});
 assert.ok(!forged.feats.some(f=>f.name===granted));
 const stale=buildCharacterSheetFromDraft({...base,druidExploredOrder:other});
 assert.deepEqual(stale.focusSpells.map(s=>s.name),original.focusSpells.map(s=>s.name));
}
{
 const d=createRecommendedDraft('Druid',1);
 const pc=buildCharacterSheetFromDraft({...d,subclassName:'Storm Order',selectedFeats:['Order Explorer'],druidExploredOrder:'Animal Order'});
 assert.ok(!pc.feats.some(f=>f.name==='Order Explorer'||f.name==='Animal Companion'));
 assert.equal(pc.companions?.length??0,0);
}

// Poison Resistance: level-scaled resistance competes rather than stacks,
// and its status save bonus requires an explicit poison effect trait.
for(const level of [2,3]){
 const d=createRecommendedDraft('Druid',level);
 const pc=buildCharacterSheetFromDraft({...d,subclassName:'Storm Order',selectedFeats:['Poison Resistance']});
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!;
 assert.ok(actor.feats?.some(f=>f.name==='Poison Resistance'));
 assert.equal(resolveDamagePackets(actor,[{type:'poison',amount:7}]).total,6);
 assert.equal(resolveDamagePackets({...actor,resistances:[{type:'poison',value:3}]},[{type:'poison',amount:7}]).total,4);
 assert.equal(resolveDamagePackets(actor,[{type:'fire',amount:7}]).total,7);
 assert.equal(resolveEffectSave(actor,'fortitude',['poison']).total,resolveEffectSave(actor,'fortitude',[]).total+1);
 assert.equal(resolveEffectSave(actor,'fortitude',['poison'],[{source:'other',type:'status',value:2}]).total,resolveEffectSave(actor,'fortitude',[]).total+2);
 assert.equal(resolveDamagePackets({...actor,feats:[]},[{type:'poison',amount:7}]).total,7);
}
// Flame Order: only persistent fire uses the reduced DC, including a
// properly acquired secondary-order feat; generic recovery is unchanged.
for(const [subclassName,selectedFeats,druidExploredOrder,expected] of [
 ['Flame Order',[],undefined,10],['Storm Order',['Order Explorer'],'Flame Order',10],['Storm Order',[],undefined,15],
] as const){
 const d=createRecommendedDraft('Druid',2);
 const pc=buildCharacterSheetFromDraft({...d,subclassName,selectedFeats:[...selectedFeats],druidExploredOrder});
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!;
 const ticks=planPersistentDamageTicks([{name:'Persistent Damage',damageFormula:'1',damageType:'fire'},{name:'Persistent Damage',damageFormula:'1',damageType:'bleed'}],()=>12,actor);
 assert.equal(ticks[0].recovery.dc,expected);assert.equal(ticks[0].recovery.success,expected===10);
 assert.equal(ticks[1].recovery.dc,15);assert.equal(ticks[1].recovery.success,false);
}

