import assert from 'node:assert/strict';
import {acquireNativeEidolon,EIDOLON_PRESETS} from '../src/lib/pf2eCompanions';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {projectEidolonArmor} from '../src/lib/rules/imports/eidolonEquipment';
import {parsePathbuilderJson} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CharacterSheet,CombatEncounterData} from '../src/types/pf2e';
const encounter:CombatEncounterData={id:'eidolon-armor',title:'Armor',subtitle:'Fixture',description:'Linked equipment',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
for(const preset of EIDOLON_PRESETS)for(const level of [1,2,3,4,5,10,11,20]){
 const owner=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',level),subclassName:preset.subtype,companionSubtype:preset.subtype,attachCompanion:true,companionKind:'eidolon'});
 const comp=owner.companions!.find(c=>c.kind==='eidolon')!;
 assert.ok(comp.eidolonArmorBase);
 assert.equal(owner.armorPotency,level>=5?1:0);
 const included=comp.eidolonArmorBase.includedPotency;
 for(const tier of [0,1,2,3]){
  const sheet={...owner,armorPotency:tier};
  const expected=comp.ac-included+tier;
  assert.equal(projectEidolonArmor(sheet,comp),expected);
  const restored=JSON.parse(JSON.stringify(sheet)) as CharacterSheet;
  const actor=initializeCombatants([restored],encounter,[]).find(c=>c.id==='comb-comp-'+comp.id)!;
  assert.equal(actor.ac,expected);
  assert.deepEqual(actor.saves,comp.saves);
  assert.equal(restored.companions![0].ac,comp.ac);
  assert.equal(initializeCombatants([restored],encounter,[]).find(c=>c.id===actor.id)!.ac,expected);
 }
 assert.equal(projectEidolonArmor({...owner,armorPotency:undefined},comp),comp.ac);
 assert.equal(projectEidolonArmor({...owner,armorPotency:9},comp),comp.ac);
 assert.equal(projectEidolonArmor({...owner,className:'Wizard',armorPotency:3},comp),comp.ac);
 assert.equal(projectEidolonArmor({...owner,companions:[comp,{...comp,id:'duplicate'}],armorPotency:3},comp),comp.ac);
 for(const stale of [{...comp,eidolonArmorBase:undefined},{...comp,ac:comp.ac+1},{...comp,eidolonArmorBase:{version:'native-eidolon-ac-v1' as const,includedPotency:3 as const}}]){
  assert.equal(projectEidolonArmor({...owner,companions:[stale],armorPotency:3},stale),stale.ac);
 }
}
const base={name:'Fixture',class:'Summoner',level:5,ancestry:'Human',abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},proficiencies:{perception:4},weapons:[],armor:[{name:"Explorer's Clothing",prof:'unarmored',worn:true,pot:1,res:''}]};
const parse=(raw:Record<string,unknown>)=>parsePathbuilderJson({build:raw},undefined,undefined,{auditEquipmentWealth:false});
const known=parse({...base,pets:[{type:'Eidolon',animal:'Beast Eidolon'}]});
assert.equal(known.armorPotency,1);
assert.ok(known.companions![0].eidolonArmorBase);
const fallback=parse(base);
assert.equal(fallback.companions![0].eidolonArmorBase,undefined);
console.log('Shared armor potency: five presets, eight levels, four rune tiers, encounter projection, stale and unknown bases, import fallback passed.');
