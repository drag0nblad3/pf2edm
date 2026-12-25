import {expectedEidolonArmor} from '../src/lib/rules/imports/eidolonEquipment';
import assert from 'node:assert/strict';
import {wornStatistics as catalog} from './worn-catalog-view';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {EIDOLON_PRESETS} from '../src/lib/pf2eCompanions';
import {initializeCombatants,resolveCombatSkillCheck,resolveCombatPerceptionCheck} from '../src/lib/combatEngine';
import {expectedEncounterWornSkills,expectedSharedEidolonSkills,expectedWornSaveAcquisitions,sharedEidolonSkillIssue,setWornItemRule} from '../src/lib/rules/imports/wornItemModifiers';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
const encounter={id:'shared-skills',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
const selectors=['perception','athletics','acrobatics','intimidation'] as const;
const relevant=catalog.records.filter(i=>i.invested&&i.modifiers.some(m=>selectors.some(k=>k===m.selector)));
assert.ok(relevant.length>10);
function checkpoint(state:Combatant[]):EncounterCheckpoint{
 return {version:1,identity:'shared-skills',snapshot:initialCombatantSnapshot(state),ownerId:state[0].id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
}
for(const preset of EIDOLON_PRESETS){
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',3),subclassName:preset.subtype,attachCompanion:true,companionKind:'eidolon'});
 const comp=base.companions!.find(c=>c.kind==='eidolon')!,id='comb-comp-'+comp.id;
 // The eidolon shares its summoner's proficiencies and uses its own attributes.
 const bare=initializeCombatants([{...base,equipment:[],wornItemRules:[]}],encounter,[]).find(c=>c.id===id)!;
 for(const item of relevant){
  const sheet=setWornItemRule({...base,passiveItemBase:'pathbuilder-skill-perception-v1',equipment:[item.name],wornItemRules:[]},item.id,true);
  const expected=expectedSharedEidolonSkills([sheet]);
  assert.ok(expected.has(id));
  const actors=initializeCombatants([sheet],encounter,[]);
  const actor=actors.find(c=>c.id===id)!;
  assert.equal(sharedEidolonSkillIssue(actor,expected),undefined);
  const restored=decodeEncounterCheckpoint(JSON.stringify(checkpoint(actors)),'shared-skills',new Map(),expectedWornSaveAcquisitions([sheet]),expectedEncounterWornSkills([sheet]),undefined,expectedEidolonArmor([sheet])).snapshot.state.find(c=>c.id===id)!;
  for(const k of selectors){
   const baseValue=k==='perception'?comp.perception:bare.skills![k]!;
   const included=Math.max(0,...item.modifiers.filter(m=>m.selector===k&&!('actions' in m&&m.actions)&&!('auditory' in m&&m.auditory)&&!('visual' in m&&m.visual)&&!('target' in m&&m.target)&&!('targetTraitsAny' in m&&m.targetTraitsAny)).map(m=>m.value));
   assert.equal(actor.wornSkillState!.included[k],included);
   assert.equal(k==='perception'?actor.perception:actor.skills[k],baseValue+included);
   for(const tier of [1,2,3]){
    const extra=[{source:'test:item',type:'item' as const,value:tier},{source:'test:status',type:'status' as const,value:1}];
    const check=k==='perception'?resolveCombatPerceptionCheck(restored,{},extra):resolveCombatSkillCheck(restored,k,extra);
    assert.equal(check.total,baseValue+Math.max(tier,included)+1);
   }
  }
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(actors.map(c=>c.id===id?{...c,wornSkillState:undefined}:c))),'shared-skills',new Map(),expectedWornSaveAcquisitions([sheet]),expectedEncounterWornSkills([sheet]),undefined,expectedEidolonArmor([sheet])),/Missing expected linked skill acquisition/);
  const removed={...sheet,equipment:[]};
  assert.equal(expectedSharedEidolonSkills([removed]).has(id),false);
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(actors)),'shared-skills',new Map(),expectedWornSaveAcquisitions([removed]),expectedEncounterWornSkills([removed]),undefined,expectedEidolonArmor([sheet])),/differs from character sheet/);
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(actors)),'shared-skills',new Map(),expectedWornSaveAcquisitions([sheet]),undefined,undefined,expectedEidolonArmor([sheet])),/authoritative character sheet/);
  assert.ok(sharedEidolonSkillIssue({...actor,masterCombatantId:'wrong'},expected));
  assert.ok(sharedEidolonSkillIssue({...actor,wornSkillState:{...actor.wornSkillState!,included:{...actor.wornSkillState!.included,perception:99}}},expected));
  for(const invalid of [{...sheet,passiveItemBase:undefined},{...sheet,className:'Wizard'},{...sheet,wornItemRules:[{sourceId:item.id,invested:false}]},{...sheet,companions:[{...comp,eidolonArmorBase:undefined}]},{...sheet,companions:[{...comp,perception:comp.perception+1}]}]){
   assert.equal(expectedSharedEidolonSkills([invalid]).has(id),false);
  }
  assert.equal(expectedSharedEidolonSkills([sheet,{...sheet,id:'foreign'}]).has(id),false);
 }
}
console.log('Shared skill and Perception: '+relevant.length+' invested catalog sources across five native presets, typed stacking and checkpoint authority passed.');
