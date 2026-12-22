import {runAirborneDefenseCases} from './rules-worn-airborne-defense.cases';
import assert from 'node:assert/strict';
import type {CharacterSheet,Combatant,CombatEncounterData,SaveKey} from '../src/types/pf2e';
import {wornSaves as catalog} from './worn-catalog-view';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {setWornItemRule,expectedWornSaveAcquisitions,expectedEncounterWornSkills} from '../src/lib/rules/imports/wornItemModifiers';
import {initializeCombatants,resolveRolledEffectSave,getEffectiveSave} from '../src/lib/combatEngine';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {wornLandSpeedBonus} from '../src/lib/rules/imports/wornMovement';
import {addInventoryItem,setInventoryItemInvested} from '../src/lib/inventoryState';
import {recordWornForm} from '../src/lib/inventoryPhysicalMutations';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Worn source ownership'});
const keys=['fortitude','reflex','will'] as const;
const encounter={id:'worn-source-ownership',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
const spawn=(sheet:CharacterSheet)=>initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!;
const identity='worn-source-ownership';
function checkpoint(actor:Combatant):EncounterCheckpoint{
 return {version:1,identity,snapshot:initialCombatantSnapshot([actor]),ownerId:actor.id,round:1,sequence:0,presentedReceipts:0,
 lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
}
const decode=(actor:Combatant,sheet:CharacterSheet)=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(actor)),identity,new Map(),expectedWornSaveAcquisitions([sheet]),expectedEncounterWornSkills([sheet])).snapshot.state[0];
type Term=string|{or:Term[]}|{and:Term[]};
const tags=(p:Term):string[]=>typeof p==='string'?[p.replace(/^item:trait:/,'')]:('or'in p?p.or:p.and).flatMap(tags);
const outcomeOptions=new Set(["forced-movement","inflicts:prone","item:magical","inflicts:dazzled","origin:trait:unholy","initial-disease-exposure","origin:trait:fiend","inflicts:confused","inflicts:controlled","inflicts:frightened","inflicts:stupefied"]);
const match=(p:Term,traits:readonly string[]):boolean=>typeof p==='string'?!outcomeOptions.has(p)&&traits.includes(tags(p)[0]):'or'in p?p.or.some(t=>match(t,traits)):p.and.every(t=>match(t,traits));
let contexts=0,foreign=0;
for(const item of catalog.records){
 for(const tier of [0,1,2,3] as const){
  const sheet:CharacterSheet={...base,equipment:[item.name],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:tier,
    saves:{fortitude:base.saves.fortitude+tier,reflex:base.saves.reflex+tier,will:base.saves.will+tier},wornItemRules:[]};
  const equipped=setWornItemRule(sheet,item.id,true);
  const actor=spawn(equipped),unownedSheet={...equipped,equipment:[]},unowned=spawn(unownedSheet);
  const state=actor.wornSaveState!,stamp=actor.wornSaveAcquisition!;
  assert.deepEqual(state.sourceIds,[item.id]);assert.deepEqual(stamp.sourceIds,[item.id]);
  const restored=decode(actor,equipped);
  const allTags=[...new Set(item.saveModifiers.flatMap(m=>(m.predicate as Term[]).flatMap(tags)))].sort();
  assert.ok(allTags.length<=10);
  const traitSets=Array.from({length:2**allTags.length},(_,i)=>allTags.filter((_,j)=>i&(1<<j)));
  const hasSource=(actor:Combatant,save:SaveKey,traits:string[])=>resolveRolledEffectSave(actor,save,10,20,traits).trace.some(t=>t.modifier.source.startsWith(item.id+'/rule:'));
  for(const save of keys)for(const traits of traitSets){
   contexts++;
   const expected=item.saveModifiers.filter(m=>(m.selectors.includes(save)||m.selectors.includes('saving-throw'))&&(m.predicate as Term[]).every(t=>match(t,traits)));
   assert.equal(hasSource(actor,save,traits),expected.length>0);
   assert.equal(hasSource(restored,save,traits),expected.length>0);
   assert.equal(resolveRolledEffectSave(restored,save,10,20,traits).total,resolveRolledEffectSave(actor,save,10,20,traits).total);
   const forged={...unowned,wornSaveState:state};
   assert.equal(hasSource(forged,save,traits),false);
   assert.equal(resolveRolledEffectSave(forged,save,10,20,traits).total,unownedSheet.saves[save]);
   assert.equal(hasSource({...actor,wornSaveAcquisition:undefined},save,traits),false);
   assert.equal(getEffectiveSave({...actor,wornSaveAcquisition:undefined},save),sheet.saves[save]);
   assert.equal(hasSource({...actor,wornSaveAcquisition:{...stamp,revision:'stale'}},save,traits),false);
   assert.equal(hasSource({...actor,wornSaveState:{...state,resilient:((tier+1)%4) as 0|1|2|3}},save,traits),false);
  }
  assert.throws(()=>decode({...unowned,wornSaveState:state},unownedSheet),/Invalid or stale worn save acquisition/);
  assert.throws(()=>decode({...unowned,wornSaveState:state,wornSaveAcquisition:stamp},unownedSheet),/differs from character sheet/);
  assert.throws(()=>decode({...actor,wornSaveAcquisition:{...stamp,revision:'stale'}},equipped),/stale/);
  assert.throws(()=>decode({...actor,sourceCharacterId:'other'},equipped),/stale/);
  const changedTier={...equipped,armorResilient:((tier+1)%4) as 0|1|2|3};
  assert.throws(()=>decode(actor,changedTier),/differs from character sheet/);
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(actor)),identity,new Map()),/authoritative character sheet/);
  const legacy=decode({...actor,wornSaveAcquisition:undefined},equipped);
  assert.equal(getEffectiveSave(legacy,'will'),sheet.saves.will);
  const copy={...unowned,wornSaveState:state,wornSaveAcquisition:undefined};
  const legacyCopied=decode(copy,unownedSheet);
  assert.equal(hasSource(legacyCopied,'will',allTags),false);
  foreign++;
  const valid=checkpoint(actor),trusted=expectedWornSaveAcquisitions([equipped]);
  const withWorking=(working:Combatant)=>({...valid,snapshot:{...valid.snapshot,pending:{workingState:[working]}}});
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(withWorking({...actor,wornSaveAcquisition:undefined})),identity,new Map(),trusted,expectedEncounterWornSkills([equipped])),/changed during pending transaction/);
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(withWorking({...actor,wornSaveState:{...state,sourceIds:[]}})),identity,new Map(),trusted,expectedEncounterWornSkills([equipped])),/Invalid or stale/);
 }
}
assert.equal(foreign,catalog.records.length*4);
console.log('Worn save ownership: '+catalog.records.length+' sources, '+contexts+' selector/trait/rune contexts, '+foreign+' checkpoint acquisition cases passed.');


import {resolveWornItemModifier,projectWornSkillState} from '../src/lib/rules/imports/wornItemModifiers';
import {resolveCombatSkillCheck,resolveCombatPerceptionCheck,resolveCombatPerceptionDC,maneuverDefenseDC} from '../src/lib/rules/combat/statistics';
import {explorationSkillModifier} from '../src/lib/rules/exploration/untrainedImprovisation';
const scoped=[
 ['equipment:3R13WDcHOnc5pzfm','Aerial Cloak','athletics','leap'],
 ['equipment:3R13WDcHOnc5pzfm','Aerial Cloak','acrobatics','balance'],
 ['equipment:3R13WDcHOnc5pzfm','Aerial Cloak','acrobatics','maneuver-in-flight'],
 ['equipment:Epc1e1Q9M9bcwOR0','Dancing Scarf','performance','perform:dance'],
 ['equipment:MKupH1T018JubYJW','Persona Mask','performance','perform:singing'],
 ['equipment:R1NuaPMcEP4rHBhU','Bracelet of Buoyancy','athletics','swim'],
 ['equipment:UaOrOGrjcXgSeBvr','Razmiri Mask','deception','feint'],
 ['equipment:UaOrOGrjcXgSeBvr','Razmiri Mask','deception','lie'],
 ['equipment:Oudcra1CGDmUq0BH','Unmemorable Mantle','deception','impersonate'],
 ['equipment:ZEqAx8jEc6zhX3V1',"Tracker's Goggles",'survival','track'],
 ["equipment:CFIAFefybUC27v9I","Grippy Gloves","athletics","climb"],
 ["equipment:CFIAFefybUC27v9I","Grippy Gloves","athletics","grapple"],
 ["equipment:CFIAFefybUC27v9I","Grippy Gloves","athletics","reposition"],
 ["equipment:oC4ZMEdBJ3ia4ALm","Cloak of Repute","diplomacy","make-an-impression"],
 ["equipment:fvtbXlaadwtnTLnL","Coral Aspect","athletics","swim"],
 ["equipment:wRZGJohTF0FFJBrq","Diver's Gloves (Lesser)","athletics","swim"],
] as const;
for(const [id,name,skill,action] of scoped){
 const sheet:CharacterSheet={...base,equipment:[name],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
 const active=setWornItemRule(sheet,id,true),stat=sheet.skills[skill].modifier;
 assert.equal(resolveWornItemModifier(active,skill,stat).total,stat);
 assert.equal(resolveWornItemModifier(active,skill,stat,[],{action}).total,stat+1);
 assert.equal(resolveWornItemModifier(active,skill,stat,[{source:'higher',type:'item',value:2}],{action}).total,stat+2);
 assert.equal(projectWornSkillState(active)?.included[skill],0);
 assert.equal(explorationSkillModifier(active,skill,action),explorationSkillModifier(sheet,skill,action)+1);
 const actor=spawn(active),plain=spawn(sheet);
 assert.equal(resolveCombatSkillCheck(actor,skill,[],'rolled-skill',action).total,resolveCombatSkillCheck(plain,skill,[],'rolled-skill',action).total+1);
 assert.equal(resolveCombatSkillCheck(actor,skill).total,resolveCombatSkillCheck(plain,skill).total);
 const restored=decode(actor,active);
 assert.equal(resolveCombatSkillCheck(restored,skill,[],'rolled-skill',action).total,resolveCombatSkillCheck(actor,skill,[],'rolled-skill',action).total);
 assert.equal(resolveCombatSkillCheck(spawn(setWornItemRule(active,id,false)),skill,[],'rolled-skill',action).total,resolveCombatSkillCheck(plain,skill,[],'rolled-skill',action).total);
}
{
 const sheet:CharacterSheet={...base,equipment:['Earplugs'],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
 const active=setWornItemRule(sheet,'equipment:ksNUlyRHFUSK9xmz',true),actor=spawn(active),plain=spawn(sheet);
 assert.equal(resolveCombatPerceptionCheck(actor,{requiresHearing:true}).total,resolveCombatPerceptionCheck(plain,{requiresHearing:true}).total-2);
 assert.equal(resolveCombatPerceptionCheck(actor,{requiresVision:true}).total,resolveCombatPerceptionCheck(plain,{requiresVision:true}).total);
 assert.equal(resolveCombatPerceptionDC(actor).dc,resolveCombatPerceptionDC(plain).dc);
 assert.equal(resolveRolledEffectSave(actor,'will',10,20,['auditory']).total,resolveRolledEffectSave(plain,'will',10,20,['auditory']).total+2);
 assert.equal(resolveRolledEffectSave(actor,'will',10,20,['mental']).total,resolveRolledEffectSave(plain,'will',10,20,['mental']).total);
}
console.log('Seven common worn source profiles: exact action/sense, ownership, no passive leakage, stacking and checkpoint restore');

{
 const sheet:CharacterSheet={...base,equipment:['Earplugs (PFS Guide)'],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
 const actor=spawn(setWornItemRule(sheet,'equipment:iYiA6CMR1N2E2Ny2',true)),plain=spawn(sheet);
 assert.equal(resolveCombatPerceptionCheck(actor,{requiresHearing:true}).total,resolveCombatPerceptionCheck(plain,{requiresHearing:true}).total-2);
 assert.equal(resolveCombatPerceptionCheck(actor,{requiresVision:true}).total,resolveCombatPerceptionCheck(plain,{requiresVision:true}).total);
 assert.equal(resolveRolledEffectSave(actor,'will',10,20,['auditory']).total,resolveRolledEffectSave(plain,'will',10,20,['auditory']).total+1);
}
{
 const sheet:CharacterSheet={...base,equipment:['Gas Mask of Clean Air'],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
 const active=setWornItemRule(sheet,'equipment:cRmTTrgGzaACo7R3',true),actor=spawn(active),plain=spawn(sheet);
 for(const traits of [['olfactory'],['inhaled','poison'],['inhaled','disease']]){
  assert.equal(resolveRolledEffectSave(actor,'fortitude',10,20,traits).total,resolveRolledEffectSave(plain,'fortitude',10,20,traits).total+1);
 }
 for(const traits of [[],['inhaled'],['poison'],['disease'],['contact','poison']]){
  assert.equal(resolveRolledEffectSave(actor,'fortitude',10,20,traits).total,resolveRolledEffectSave(plain,'fortitude',10,20,traits).total);
 }
 assert.equal(getEffectiveSave(actor,'fortitude'),getEffectiveSave(plain,'fortitude'));
 assert.equal(resolveRolledEffectSave(decode(actor,active),'fortitude',10,20,['inhaled','poison']).total,resolveRolledEffectSave(actor,'fortitude',10,20,['inhaled','poison']).total);
}
console.log('Additional low-level worn check and save scopes exercised');

{
 const make=(name:string,id:string)=>{const sheet:CharacterSheet={...base,equipment:[name],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};const active=setWornItemRule(sheet,id,true);return {actor:spawn(active),plain:spawn(sheet),active};};
 const boots=make('Boots of the Dead','equipment:VaBeln7Uy8wHiQVW');
 const greaves=make('Golden Greaves','equipment:jroRwrcUuYg9m1YU');
 const pendant=make('Name Pendant','equipment:K1sodTXiNV4NumOS');
 for(const save of keys){
  const roll=(actor:Combatant,movement?:{forcedMovement?:boolean;inflictsProne?:boolean})=>resolveRolledEffectSave(actor,save,10,20,[],[],undefined,{movement}).total;
  assert.equal(roll(boots.actor,{forcedMovement:true}),roll(boots.plain)+1);
  assert.equal(roll(boots.actor,{inflictsProne:true}),roll(boots.plain));
  assert.equal(roll(greaves.actor,{forcedMovement:true,inflictsProne:true}),roll(greaves.plain));
  assert.equal(resolveRolledEffectSave(boots.actor,save,10,20,['forced-movement']).total,roll(boots.plain));
  const mental=(actor:Combatant,magical?:boolean,traits:string[]=['mental'])=>resolveRolledEffectSave(actor,save,10,20,traits,[],undefined,{magical}).total;
  assert.equal(mental(pendant.actor,true),mental(pendant.plain,true)+1);
  assert.equal(mental(pendant.actor,false),mental(pendant.plain,false));
  assert.equal(mental(pendant.actor,undefined,['mental','magical']),mental(pendant.plain));
  assert.equal(mental(pendant.actor,true,['fear']),mental(pendant.plain,true,['fear']));
  assert.equal(mental(decode(pendant.actor,pendant.active),true),mental(pendant.actor,true));
 }
 for(const action of ['shove','reposition'] as const){
  assert.equal(maneuverDefenseDC(boots.actor,'fortitude',action),maneuverDefenseDC(boots.plain,'fortitude',action)+1);
  assert.equal(maneuverDefenseDC(greaves.actor,'fortitude',action),maneuverDefenseDC(greaves.plain,'fortitude',action)+1);
 }
 assert.equal(maneuverDefenseDC(boots.actor,'reflex','trip'),maneuverDefenseDC(boots.plain,'reflex','trip'));
 assert.equal(maneuverDefenseDC(greaves.actor,'reflex','trip'),maneuverDefenseDC(greaves.plain,'reflex','trip')+1);
 assert.equal(maneuverDefenseDC(greaves.actor,'reflex','disarm'),maneuverDefenseDC(greaves.plain,'reflex','disarm'));
 assert.equal(getEffectiveSave(boots.actor,'fortitude'),getEffectiveSave(boots.plain,'fortitude'));
 assert.equal(getEffectiveSave(greaves.actor,'reflex'),getEffectiveSave(greaves.plain,'reflex'));
}
console.log('Outcome-specific worn defenses: forced movement, Prone DC and magical mental effect scope');

import {movementSaveContext} from '../src/lib/rules/integration/deadweightMutagenRules';
{
 const sheet:CharacterSheet={...base,equipment:['Sun Goggles'],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
 const active=setWornItemRule(sheet,'equipment:kK0ClM2NkZYKVs2Z',true),actor=spawn(active),plain=spawn(sheet);
 const movement=movementSaveContext({failure:{conditions:[{name:'Dazzled'}]},success:{conditions:[]}});
 assert.equal(resolveRolledEffectSave(actor,'reflex',10,20,[],[],undefined,{movement}).total,resolveRolledEffectSave(plain,'reflex',10,20,[],[],undefined,{movement}).total+1);
 assert.equal(resolveRolledEffectSave(decode(actor,active),'reflex',10,20,[],[],undefined,{movement}).total,resolveRolledEffectSave(actor,'reflex',10,20,[],[],undefined,{movement}).total);
 for(const unrelated of [movementSaveContext({failure:{conditions:[{name:'Blinded'}]}}),movementSaveContext({failure:{conditions:[{name:'Prone'}]}})]){
  assert.equal(resolveRolledEffectSave(actor,'reflex',10,20,[],[],undefined,{movement:unrelated}).total,resolveRolledEffectSave(plain,'reflex',10,20).total);
 }
 assert.equal(resolveRolledEffectSave(actor,'reflex',10,20,['inflicts:dazzled']).total,resolveRolledEffectSave(plain,'reflex',10,20).total);
}
{
 const sheet:CharacterSheet={...base,equipment:['Everair Mask (Lesser)'],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
 const actor=spawn(setWornItemRule(sheet,'equipment:cw3onzGfq0Ori5Mn',true)),plain=spawn(sheet);
 assert.equal(resolveRolledEffectSave(actor,'fortitude',10,20,['inhaled','poison']).total,resolveRolledEffectSave(plain,'fortitude',10,20,['inhaled','poison']).total+1);
 for(const traits of [['inhaled'],['poison'],['inhaled','disease']])assert.equal(resolveRolledEffectSave(actor,'fortitude',10,20,traits).total,resolveRolledEffectSave(plain,'fortitude',10,20,traits).total);
 assert.equal(resolveRolledEffectSave(actor,'will',10,20,['inhaled','poison']).total,resolveRolledEffectSave(plain,'will',10,20,['inhaled','poison']).total);
}
console.log('Sun Goggles and Everair Mask: explicit condition-outcome and inhaled poison defense scopes');

// Level 3–5 source-pinned contextual equipment. A source never changes the
// unscoped skill/DC or a check of another sense.
{
 const checks=[["equipment:XlmoKh60WMF9ou3J","Signifer's Mask","deception","lie",1],["equipment:XlmoKh60WMF9ou3J","Signifer's Mask","intimidation","coerce",1],["equipment:RF12ziGVG9YKGaqU","Secret-Keeper's Mask (Blackfingers)","deception","lie",1],["equipment:gScuJzOR6B0D5sHV","Secret-Keeper's Mask (Reaper of Reputation)","deception","lie",1],["equipment:lrqWKtJrjb55iHtw","Deravon's Helm","intimidation","demoralize",1],["equipment:OX71iN2SXMWMeI5R","Secret-Keeper's Mask (Gray Master)","deception","lie",1],["equipment:iS7hAQMAaThHYE8g","Bort's Blessing","diplomacy","make-an-impression",1],["equipment:o8l0mvCHAnQUfD6o","Shawl of Seasons","diplomacy","make-an-impression",2],["equipment:pASszbK2LjpNUJY1","Conundrum Spectacles","arcana","decipher-writing",1],["equipment:pASszbK2LjpNUJY1","Conundrum Spectacles","occultism","decipher-writing",1],["equipment:pASszbK2LjpNUJY1","Conundrum Spectacles","religion","decipher-writing",1],["equipment:pASszbK2LjpNUJY1","Conundrum Spectacles","society","decipher-writing",1],["equipment:0T7JuFupBTfDBiHv","Boots of Free Running (Lesser)","acrobatics","balance",1],["equipment:0T7JuFupBTfDBiHv","Boots of Free Running (Lesser)","athletics","high-jump",1],["equipment:0T7JuFupBTfDBiHv","Boots of Free Running (Lesser)","athletics","long-jump",1],["equipment:4qr2tS58bBYxQvAz","Aeon Stone (Repairing)","crafting","craft",1],["equipment:upwbVWWYP6QED8wC","Aeon Stone (Formulating)","crafting","craft",1],["equipment:um6HjOHNXNux6WQu","Emperor's Peak Quartz Bracelet","survival","subsist",1],["equipment:um6HjOHNXNux6WQu","Emperor's Peak Quartz Bracelet","survival","sense-direction",1],["equipment:vcq8mSC6518uTTAi","Magical Medal (Gorilla's Might)","athletics","climb",1],["equipment:vcq8mSC6518uTTAi","Magical Medal (Gorilla's Might)","athletics","force-open",1],["equipment:vcq8mSC6518uTTAi","Magical Medal (Gorilla's Might)","athletics","high-jump",1],["equipment:vcq8mSC6518uTTAi","Magical Medal (Gorilla's Might)","athletics","long-jump",1]] as const;
 for(const [id,name,skill,action,value] of checks){
  const sheet:CharacterSheet={...base,equipment:[name],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
  const active=setWornItemRule(sheet,id,true),actor=spawn(active),plain=spawn(sheet);
  assert.equal(resolveCombatSkillCheck(actor,skill,[],'rolled-skill',action).total,resolveCombatSkillCheck(plain,skill,[],'rolled-skill',action).total+value);
  assert.equal(resolveCombatSkillCheck(actor,skill).total,resolveCombatSkillCheck(plain,skill).total);
  assert.equal(explorationSkillModifier(active,skill,action),explorationSkillModifier(sheet,skill,action)+value);
  if(id==='equipment:0T7JuFupBTfDBiHv'){
   const wrong=skill==='athletics'?'climb':'tumble-through';
   assert.equal(resolveCombatSkillCheck(actor,skill,[],'rolled-skill',wrong).total,resolveCombatSkillCheck(plain,skill,[],'rolled-skill',wrong).total);
  }
 }
 const sights=[["equipment:85lwgBrZh0cB3PX4","Day Goggles",-2],["equipment:K7VHhUamFz3kTnm5","Obsidian Goggles",1],["equipment:YafmTpwzMsKiAg5b","Mirror Goggles (Lesser)",1],["equipment:obtuYCjovpcVaaHQ","Shining Hackle",1]] as const;
 for(const [id,name,value] of sights){
  const sheet:CharacterSheet={...base,equipment:[name],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
  const active=setWornItemRule(sheet,id,true),actor=spawn(active),plain=spawn(sheet);
  assert.equal(resolveCombatPerceptionCheck(actor,{requiresVision:true}).total,resolveCombatPerceptionCheck(plain,{requiresVision:true}).total+value);
  assert.equal(resolveCombatPerceptionCheck(actor,{requiresHearing:true}).total,resolveCombatPerceptionCheck(plain,{requiresHearing:true}).total);
  assert.equal(resolveCombatPerceptionCheck(actor,{initiative:true,requiresVision:true}).total,resolveCombatPerceptionCheck(plain,{initiative:true,requiresVision:true}).total);
  assert.equal(resolveCombatPerceptionDC(actor).dc,resolveCombatPerceptionDC(plain).dc);
 }
}

// Day goggles require both traits; the check penalty is separate from the save bonus.
{
 const sheet:CharacterSheet={...base,equipment:['Day Goggles'],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
 const actor=spawn(setWornItemRule(sheet,'equipment:85lwgBrZh0cB3PX4',true)),plain=spawn(sheet);
 assert.equal(resolveRolledEffectSave(actor,'reflex',10,20,['visual','light']).total,resolveRolledEffectSave(plain,'reflex',10,20,['visual','light']).total+1);
 for(const traits of [['visual'],['light'],[]])assert.equal(resolveRolledEffectSave(actor,'reflex',10,20,traits).total,resolveRolledEffectSave(plain,'reflex',10,20,traits).total);
}

 // Helmet origin is a separate trusted input, never a caller-supplied effect tag.
 {
  const sheet:CharacterSheet={...base,equipment:['Cassisian Helmet'],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
  const active=setWornItemRule(sheet,'equipment:YBKhjWqFuvgkArba',true),actor=spawn(active),plain=spawn(sheet);
  for(const save of keys){
   const total=(a:Combatant,traits:string[],origin?:string[])=>resolveRolledEffectSave(a,save,10,20,traits,[],origin).total;
   assert.equal(total(actor,[],['unholy']),total(plain,[],['unholy'])+1);
   assert.equal(total(actor,['unholy']),total(plain,['unholy'])+1);
   assert.equal(total(actor,['unholy'],['unholy']),total(plain,['unholy'],['unholy'])+1);
   assert.equal(total(actor,['origin:trait:unholy']),total(plain,['origin:trait:unholy']));
   assert.equal(total(actor,[],['holy']),total(plain,[],['holy']));
   assert.equal(total(decode(actor,active),[],['unholy']),total(actor,[],['unholy']));
  }
 }

runAirborneDefenseCases(base,keys,spawn,decode);

import {wornPerceptionDefense} from '../src/lib/rules/imports/wornItemModifiers';
import {resolveCombatHide} from '../src/lib/rules/integration/combatHide';
{
 const id='equipment:RSxLBjGTCADULQV3';
 const sheet:CharacterSheet={...base,equipment:['Motion-Seeking Lenses'],passiveItemBase:'pathbuilder-skill-perception-v1',wornItemRules:[]};
 const equipped=setWornItemRule(sheet,id,true),plain=spawn(sheet),wearer=spawn(equipped);
 assert.equal(resolveCombatPerceptionDC(wearer).dc,resolveCombatPerceptionDC(plain).dc);
 assert.equal(resolveCombatPerceptionCheck(wearer).total,resolveCombatPerceptionCheck(plain).total);
 for(const action of ['hide','sneak'] as const){
  const defense=wornPerceptionDefense(wearer,action);
  assert.equal(defense.candidates.find(m=>m.source===id+'/rule:0')?.value,1);
  assert.equal(defense.suppressSneakCover,action==='sneak');
  assert.equal(wornPerceptionDefense(plain,action).candidates.length,0);
  assert.equal(wornPerceptionDefense(plain,action).suppressSneakCover,false);
  assert.equal(resolveCombatPerceptionDC(wearer,undefined,defense.candidates).dc,resolveCombatPerceptionDC(plain).dc+1);
 }
 const hider={...plain,id:'lens-hider',side:'enemy' as const};
 const hide=(observer:Combatant)=>resolveCombatHide([hider,observer],hider,()=>({cover:2,concealed:false}),10).checks[0];
 assert.equal(hide(wearer).dc,hide(plain).dc+1);
 assert.equal(hide(wearer).modifier,hide(plain).modifier);
 assert.equal(wornPerceptionDefense(decode(wearer,equipped),'sneak').suppressSneakCover,true);
 assert.equal(wornPerceptionDefense(spawn(setWornItemRule(equipped,id,false)),'sneak').suppressSneakCover,false);
}

// A cursed item on the Do Not Implement list changes no roll, even on a saved
// sheet that already lists it as invested.
{
 const sheet:CharacterSheet={...base,equipment:['Gaffe Glasses'],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
 const wearer=spawn({...sheet,wornItemRules:[{sourceId:'equipment:KSkIKaKM3n75BpUL',invested:true}]}),plain=spawn(sheet);
 assert.equal(resolveCombatSkillCheck(wearer,'diplomacy').total,resolveCombatSkillCheck(plain,'diplomacy').total);
}

// Target-scoped Stealth bonuses must use the actual observer rather than a global flag.
{
 const id='equipment:OXZHwDQVxDXxEYTv';
 const sheet:CharacterSheet={...base,equipment:['Token of Salt and Earth'],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
 const equipped=setWornItemRule(sheet,id,true),wearer=spawn(equipped),plain=spawn(sheet);
 const unholy={...plain,id:'token-unholy',side:'enemy' as const,traits:['unholy']};
 const holy={...unholy,id:'token-holy',traits:['holy']};
 const unknown={...unholy,id:'token-unknown',traits:[]};
 const check=(a:Combatant,o:Combatant)=>resolveCombatHide([a,o],a,()=>({cover:2,concealed:false}),10).checks[0].modifier;
 assert.equal(check(wearer,unholy),check(plain,unholy)+1);
 assert.equal(check(wearer,holy),check(plain,holy));
 assert.equal(check(wearer,unknown),check(plain,unknown));
 assert.equal(check(decode(wearer,equipped),unholy),check(wearer,unholy));
 assert.equal(check(spawn(setWornItemRule(equipped,id,false)),unholy),check(plain,unholy));
 const sneak=(a:Combatant,traits:string[])=>resolveCombatSkillCheck(a,'stealth',[],'rolled-skill','sneak',{traits}).total;
 assert.equal(sneak(wearer,['unholy']),sneak(plain,['unholy'])+1);
 assert.equal(sneak(wearer,['holy']),sneak(plain,['holy']));
 assert.equal(resolveCombatSkillCheck(wearer,'stealth').total,resolveCombatSkillCheck(plain,'stealth').total);
 assert.equal(resolveCombatSkillCheck(wearer,'stealth',[],'rolled-skill','hide').total,resolveCombatSkillCheck(plain,'stealth',[],'rolled-skill','hide').total);
}
{
 const sheet:CharacterSheet={...base,equipment:['Unmemorable Mantle'],passiveItemBase:'pathbuilder-skill-perception-v1',wornItemRules:[]};
 const wearer=spawn(setWornItemRule(sheet,'equipment:Oudcra1CGDmUq0BH',true)),plain=spawn(sheet);
 // No assertion of being in character exists for ordinary Lie; leave it unchanged.
 assert.equal(resolveCombatSkillCheck(wearer,'deception',[],'rolled-skill','lie').total,resolveCombatSkillCheck(plain,'deception',[],'rolled-skill','lie').total);
}

// Worn AC and Speed items, from the sheet through a saved fight and back.
{
 const ids={bands:'equipment:8mhSUxEvNuXDP8Ki',boots:'equipment:ecqz1iUGtyQEkZwy',ring:'equipment:GpuzMoZYehYvZ50E'};
 const unarmored:CharacterSheet={...base,level:14,ac:10+base.attributes.dex+14+2,inventory:[],equipment:['Bands of Force (Greater)','Boots of Bounding','Ring of Climbing'],wornItemRules:[],
  passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorPotency:0,armorResilient:0,
  sheetDetails:{...base.sheetDetails,proficiencies:{...base.sheetDetails?.proficiencies,armor:{unarmored:2,light:2,medium:2,heavy:2}}}};
 const equipped=Object.values(ids).reduce((pc,id)=>setWornItemRule(pc,id,true),unarmored);
 const ac=(a:Combatant)=>getEffectiveAC(a,null,[a],new Map()).ac,plain=spawn(unarmored),wearer=spawn(equipped);
 assert.ok(plain.armorClassBasis,'the unarmored basis is known');
 for(const actor of [wearer,decode(wearer,equipped)]){
  assert.equal(ac(actor),ac(plain)+2);
  assert.equal(movementAllowanceFt(actor,[actor],'stride'),movementAllowanceFt(plain,[plain],'stride')+5);
  assert.equal(movementAllowanceFt(actor,[actor],'climb'),Math.floor((plain.speedFt+5)/2));
 }
 assert.equal(wornLandSpeedBonus(equipped),5);
 assert.equal(wornLandSpeedBonus(unarmored),0);
 // Without its investment, or claimed by a sheet that does not own it, nothing changes.
 const idle=spawn({...equipped,wornItemRules:equipped.wornItemRules!.map(r=>({...r,invested:false}))});
 assert.equal(ac(idle),ac(plain));
 assert.equal(movementAllowanceFt(idle,[idle],'stride'),plain.speedFt);
 assert.throws(()=>decode(wearer,unarmored),/differs from character sheet/);
}

// A Charm of Resistance resists the one energy its owner recorded, and nothing before that.
{
 const done=(r:{ok:true;sheet:CharacterSheet}|{ok:false;reason:string})=>{assert.ok(r.ok,r.ok?'':r.reason);return r.sheet;};
 const bought=done(addInventoryItem({...base,level:6,wornItemRules:[]},{name:'Charm of Resistance',equipmentSourceId:'equipment:EkZVXMdtqTTgahiJ'}));
 const id=bought.inventory!.find(i=>i.equipmentSourceId==='equipment:EkZVXMdtqTTgahiJ')!.id;
 const worn=done(setInventoryItemInvested(bought,id,true)),fire=done(recordWornForm(worn,id,'fire'));
 const taken=(pc:CharacterSheet,type:string)=>resolveDamagePackets(spawn(pc),[{type,amount:20}]).total;
 assert.deepEqual([taken(worn,'fire'),taken(fire,'fire'),taken(fire,'cold')],[20,15,20]);
 assert.equal(taken(done(setInventoryItemInvested(fire,id,false)),'fire'),20);
 assert.equal(recordWornForm(fire,id,'cold').ok,false);
 assert.equal(recordWornForm(worn,id,'force').ok,false);
 assert.equal(taken({...worn,inventory:worn.inventory!.map(i=>i.id===id?{...i,madeFor:'force'}:i)},'force'),20);
}
