import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import type {Combatant} from '../src/types/pf2e';
import {directClassFeatureRecords} from '../src/lib/compendium/directClassFeatureGrants';
import {taggedClassChoiceOptions,validTaggedConstructionChoices} from '../src/lib/taggedClassChoices';
import {BREAKTHROUGH_INNOVATION,REVOLUTIONARY_INNOVATION,constructChoiceOptions,acquiredConstructRevolution,createPrototypeConstruct,constructCombatFacts,constructFlySpeed} from '../src/lib/rules/integration/constructCompanion';
import {OFFENSIVE_BOOST,acquiredOffensiveBoost,offensiveBoostRider} from '../src/lib/rules/integration/inventorOffensiveBoost';
import {innovationArmorResistances,innovationArmorModifiers,innovationArmorSpellDefense} from '../src/lib/rules/integration/inventorArmorInnovation';
import {innovationWeaponTraits,innovationWeaponDieStep,innovationWeaponMaterialGrants,projectWeaponInnovation,weaponModificationChoices,BLUNT_SHOT} from '../src/lib/rules/integration/inventorInnovation';
import {nativeArmorCheckProfile} from '../src/lib/armorCheckRules';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {reviewedFlySpeed,movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {actor} from './inventor-innovation.weapon-armor.cases';
const boost={sourceId:OFFENSIVE_BOOST,flag:'offensiveBoostDamage',value:'Ignition (fire)'};
const breakPick=(value:string)=>({sourceId:BREAKTHROUGH_INNOVATION,flag:'breakthroughModification',value});
const revolutionPick=(value:string)=>({sourceId:REVOLUTIONARY_INNOVATION,flag:'revolutionaryModification',value});
function initial(label:string){
 const draft=createRecommendedDraft('Inventor',1);
 const picks=draft.taggedClassChoices!.map(c=>c.flag==='innovation'?{...c,value:label}:c);
 return {picks,sheet:buildCharacterSheetFromDraft({...draft,primaryWeaponId:'longsword',taggedClassChoices:picks})};
}
{
 const option=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:accelerated-mobility')!;
 const {picks,sheet}=initial(option.label),p=sheet.companions!.find(c=>c.constructPrototype)!;
 for(const [label,choice] of [['Flight Chassis','flight-chassis'],['Resistant Coating','resistant-coating']] as const){
  const selected=[...picks,breakPick('Durable Construction'),boost,revolutionPick(label)];
  assert.ok(validTaggedConstructionChoices('Inventor',15,selected));
  const feats=directClassFeatureRecords('Inventor',15,selected).records;
  const comp=createPrototypeConstruct(p.id,p.name,15,option.choice,0,'durable-construction',true,choice);
  const owner={...sheet,level:15,feats,companions:[comp]};
  assert.equal(acquiredConstructRevolution(owner),choice);
  const live={...actor,...constructCombatFacts(owner,comp),id:'comb-comp-'+comp.id,level:15,masterCombatantId:'comb-pc-'+owner.id,companionKind:'minion',currentHp:comp.maxHp,maxHp:comp.maxHp,conditions:[],weapons:comp.weapons,speedFt:comp.speedFt} as Combatant;
  assert.equal(constructFlySpeed(live),choice==='flight-chassis'?25:undefined);
  assert.equal(reviewedFlySpeed(live),choice==='flight-chassis'?25:undefined);
  assert.equal(movementAllowanceFt(live,[live],'stride'),40);
  assert.equal(resolveDamagePackets(live,[{amount:12,type:'slashing'}],undefined,{materials:[]}).total,choice==='resistant-coating'?7:12);
  assert.equal(resolveDamagePackets(live,[{amount:12,type:'slashing'}],undefined,{materials:['adamantine']}).total,12);
  assert.equal(resolveDamagePackets(live,[{amount:12,type:'fire'}],undefined,{materials:['adamantine']}).total,choice==='resistant-coating'?7:12);
  const origin={...actor,id:'comb-pc-'+owner.id,level:15,feats,conditions:[],currentHp:100,defeated:false} as Combatant;
  assert.equal(offensiveBoostRider(live,live.weapons[0],[origin,live])?.data.type,'fire');
 }
}
{
 const choice=taggedClassChoiceOptions('Inventor',1).find(o=>o.flag==='innovation')!.options.find(o=>o.includes('Power Suit')&&o.includes('Harmonic Oscillator'))!;
 const {picks,sheet}=initial(choice);
 const feats=directClassFeatureRecords('Inventor',15,[...picks,breakPick('Dense Plating'),boost,revolutionPick('Incredible Resistance')]).records;
 const a={...actor,id:'comb-pc-'+sheet.id,level:15,feats,weaponInnovation:undefined,armorCheck:nativeArmorCheckProfile(sheet),conditions:[],currentHp:100,defeated:false} as Combatant;
 assert.ok(innovationArmorResistances(a).some(r=>r.type==='slashing'&&r.value===15));
 assert.deepEqual(innovationArmorResistances({...a,armorCheck:undefined}),[]);
 assert.equal(acquiredOffensiveBoost(a),'fire');
 const weapon=sheet.weapons.find(w=>!w.isRanged)!;
 const armed={...a,weapons:sheet.weapons,daily:{inventorBoostWeaponId:weapon.id}};
 assert.equal(offensiveBoostRider(armed,weapon,[armed])?.data.count,1);
 assert.equal(offensiveBoostRider({...armed,daily:{}},weapon,[armed]),undefined);
 const speedChoice=taggedClassChoiceOptions('Inventor',1).find(o=>o.flag==='innovation')!.options.find(o=>o.includes('Power Suit')&&o.includes('Speed Boosters'))!;
 const speed=initial(speedChoice),speedFeats=directClassFeatureRecords('Inventor',7,[...speed.picks,breakPick('Hyper Boosters')]).records;
 const fast={...a,level:7,feats:speedFeats,armorCheck:nativeArmorCheckProfile(speed.sheet),skillRanks:{crafting:8 as const}};
 assert.equal(innovationArmorModifiers(fast,'land-speed',false)[0]?.value,10);
 assert.equal(innovationArmorModifiers(fast,'land-speed',true)[0]?.value,30);
}
{
 const choice=taggedClassChoiceOptions('Inventor',1).find(o=>o.flag==='innovation')!.options.find(o=>o.includes('Entangling Form'))!;
 const {picks,sheet}=initial(choice),binding=projectWeaponInnovation(sheet)!;
 const base=sheet.weapons.find(w=>w.id===binding.weaponId)!;
 const feats=directClassFeatureRecords('Inventor',15,[...picks,breakPick('Manifold Alloy'),boost,revolutionPick('Deadly Strike')]).records;
 const owner={...sheet,level:15,feats};
 const upgraded=innovationWeaponTraits(owner,base);
 assert.ok(upgraded.traits.includes('Deadly d8'));
 const a={...actor,id:'comb-pc-'+sheet.id,level:15,feats,weapons:[upgraded],weaponInnovation:binding,heldWeaponHands:{[base.id]:1},currentHp:100,defeated:false,conditions:[]} as Combatant;
 assert.deepEqual(innovationWeaponMaterialGrants(a,upgraded),['cold-iron','silver']);
 assert.equal(offensiveBoostRider(a,upgraded,[a])?.data.type,'fire');
 assert.deepEqual(innovationWeaponMaterialGrants({...a,heldWeaponHands:{}},upgraded),[]);
 const dieFeats=directClassFeatureRecords('Inventor',15,[...picks,breakPick('Manifold Alloy'),boost,revolutionPick('Enhanced Damage')]).records;
 assert.equal(innovationWeaponDieStep({...a,feats:dieFeats},upgraded)[0]?.mode,'upgrade');
}

/** Later slots may select unused initial or breakthrough modifications.
 * Resistances retain their independent source identity and do not turn
 * Enhanced Resistance into an unselected multi-resistance upgrade. */
{
 const choice=taggedClassChoiceOptions('Inventor',1).find(o=>o.flag==='innovation')!.options.find(o=>o.includes('Power Suit')&&o.includes('Harmonic Oscillator'))!;
 const {picks,sheet}=initial(choice);
 const at15=(b:string,r:string)=>[...picks,breakPick(b),boost,revolutionPick(r)];
 const live=(b:string,r:string):Combatant=>({...actor,id:'comb-pc-'+sheet.id,level:15,feats:directClassFeatureRecords('Inventor',15,at15(b,r)).records,weaponInnovation:undefined,armorCheck:nativeArmorCheckProfile(sheet),conditions:[],currentHp:100,defeated:false});
 assert.ok(validTaggedConstructionChoices('Inventor',15,at15('Enhanced Resistance','Metallic Reactance')));
 const a=live('Enhanced Resistance','Metallic Reactance');
 assert.deepEqual(innovationArmorResistances(a,true),[
  {type:'force',value:20},{type:'sonic',value:20},{type:'acid',value:12},{type:'electricity',value:12}
 ]);
 assert.deepEqual(innovationArmorResistances({...a,armorCheck:undefined},true),[]);
 assert.ok(validTaggedConstructionChoices('Inventor',15,at15('Metallic Reactance','Antimagic Plating')));
 const armored=live('Metallic Reactance','Antimagic Plating');
 assert.equal(innovationArmorSpellDefense(armored,true)[0]?.value,1);
 assert.deepEqual(innovationArmorSpellDefense(armored,false),[]);
 assert.ok(!validTaggedConstructionChoices('Inventor',15,at15('Metallic Reactance','Enhanced Resistance')));
 for(const [label,expected] of [['Harmonic Oscillator',[20,20,12,12]],['Metallic Reactance',[12,12,20,20]]] as const){
  const selected='Enhanced Resistance — '+label;
  assert.ok(validTaggedConstructionChoices('Inventor',15,at15('Metallic Reactance',selected)));
  const double=live('Metallic Reactance',selected);
  assert.deepEqual(innovationArmorResistances(double,true).map(r=>r.value),expected);
  const feature=double.feats!.find(f=>f.publishedFeatSourceId==='class-features:T3742fu7oIM3W6Gz')!;
  assert.ok(feature.extra);
  const forged={...double,feats:double.feats!.map(f=>f.id===feature.id?{...f,extra:'class-features:5Xj38QeMKcFdrzqH'}:f)};
  assert.deepEqual(innovationArmorResistances(forged,true).map(r=>r.value),[12,12,12,12]);
  const missing={...double,feats:double.feats!.map(f=>f.id===feature.id?{...f,extra:undefined}:f)};
  assert.deepEqual(innovationArmorResistances(missing,true).map(r=>r.value),[12,12,12,12]);
 }
 assert.ok(!validTaggedConstructionChoices('Inventor',15,at15('Metallic Reactance','Metallic Reactance')));
 assert.ok(!validTaggedConstructionChoices('Inventor',15,at15('Metallic Reactance','Subtle Dampeners')));
 const fast=live('Speed Boosters','Hyper Boosters');
 assert.equal(innovationArmorModifiers(fast,'land-speed',true)[0]?.value,20);
 assert.equal(innovationArmorModifiers(fast,'land-speed',false)[0]?.value,10);
}
/** Rebuilding the same physical weapon must not repeatedly enlarge its
 * deadly die or reach. */
{
 const choice=taggedClassChoiceOptions('Inventor',1).find(o=>o.flag==='innovation')!.options.find(o=>o.includes('Entangling Form'))!;
 const {picks,sheet}=initial(choice),binding=projectWeaponInnovation(sheet)!;
 const base=sheet.weapons.find(w=>w.id===binding.weaponId)!;
 for(const label of ['Deadly Strike','Extensible Weapon']){
  const owner={...sheet,level:15,feats:directClassFeatureRecords('Inventor',15,[...picks,breakPick('Manifold Alloy'),boost,revolutionPick(label)]).records};
  const first=innovationWeaponTraits(owner,base),second=innovationWeaponTraits(owner,first);
  assert.deepEqual(second,first);
  if(label==='Deadly Strike')assert.ok(first.traits.includes('Deadly d8'));
  else assert.equal(first.reachFt,10);
 }
}

/** Prior modifications can occupy later slots without replacing the original
 * physical weapon or granting their effects to another copy. */
{
 const choices=taggedClassChoiceOptions('Inventor',1).find(o=>o.flag==='innovation')!.options;
 const choice=choices.find(o=>o.includes('Dynamic Weighting, versatile B'))!;
 const {picks,sheet}=initial(choice),binding=projectWeaponInnovation(sheet)!;
 assert.ok(binding);
 const base=sheet.weapons.find(w=>w.id===binding.weaponId)!;
 for(const [label,traits] of [['Entangling Form',['Disarm','Grapple','Trip']],['Aerodynamic Construction',['Sweep','Versatile S']]] as const){
  const selected=[...picks,breakPick(label),boost,revolutionPick('Manifold Alloy')];
  assert.ok(validTaggedConstructionChoices('Inventor',15,selected));
  const feats=directClassFeatureRecords('Inventor',15,selected).records,owner={...sheet,level:15,feats};
  const projected=innovationWeaponTraits(owner,base);
  for(const t of traits)assert.ok(projected.traits.includes(t));
  assert.deepEqual(innovationWeaponTraits(owner,projected),projected);
  const other={...base,id:'other-copy'};
  assert.equal(innovationWeaponTraits(owner,other),other);
  const a:Combatant={...actor,level:15,feats,weapons:[projected,other],weaponInnovation:binding,heldWeaponHands:{[base.id]:1}};
  assert.deepEqual(innovationWeaponMaterialGrants(a,projected),['cold-iron','silver']);
  assert.deepEqual(innovationWeaponMaterialGrants(a,other),[]);
  assert.ok(!validTaggedConstructionChoices('Inventor',15,[...picks,breakPick(label),boost,revolutionPick(label)]));
 }
}

// Pinned ranged breakthrough and revolutionary choices reuse the weapon
// projection consumed by ordinary Strike and Ranged Trip. No repeat growth.
{
 const draft=createRecommendedDraft('Inventor',1);
 const label=weaponModificationChoices.find(m=>m.id===BLUNT_SHOT)!.label;
 const picks=draft.taggedClassChoices!.map(c=>c.flag==='innovation'?{...c,value:label}:c);
 for(const primaryWeaponId of ['shortbow','longbow']){
  const sheet=buildCharacterSheetFromDraft({...draft,primaryWeaponId,secondaryWeaponId:'mace',taggedClassChoices:picks});
  const binding=projectWeaponInnovation(sheet);assert.ok(binding);
  const base=sheet.weapons.find(w=>w.id===binding.weaponId)!;
  const range=base.rangeIncrementFt!;assert.ok(range>0);
  const breakthrough=[...picks,breakPick('Advanced Rangefinder')];
  assert.ok(validTaggedConstructionChoices('Inventor',7,breakthrough));
  const seven={...sheet,level:7,feats:directClassFeatureRecords('Inventor',7,breakthrough).records};
  const scoped=innovationWeaponTraits(seven,base);
  assert.equal(scoped.rangeIncrementFt,range+20);
  assert.ok(scoped.traits.includes('Backstabber'));
  assert.deepEqual(innovationWeaponTraits(seven,scoped),scoped);
  const selected=[...breakthrough,boost,revolutionPick('Omnirange Stabilizers')];
  assert.ok(validTaggedConstructionChoices('Inventor',15,selected));
  const fifteen={...sheet,level:15,feats:directClassFeatureRecords('Inventor',15,selected).records};
  const upgraded=innovationWeaponTraits(fifteen,base);
  const volley=base.traits.some(t=>/^volley(?:\s|-|$)/i.test(t));
  assert.equal(volley,primaryWeaponId==='longbow');
  assert.equal(upgraded.rangeIncrementFt,range+20+(volley?0:Math.max(50,range)));
  assert.ok(!upgraded.traits.some(t=>/^volley(?:\s|-|$)/i.test(t)));
  assert.deepEqual(innovationWeaponTraits(fifteen,upgraded),upgraded);
  const other={...base,id:'another-weapon'};
  assert.equal(innovationWeaponTraits(fifteen,other),other);
  assert.equal(innovationWeaponTraits({...fifteen,feats:sheet.feats},base).rangeIncrementFt,range);
  assert.ok(!validTaggedConstructionChoices('Inventor',15,[...breakthrough,boost,revolutionPick('Advanced Rangefinder')]));
 }
 const melee=initial(weaponModificationChoices.find(m=>m.name==='Entangling Form')!.label);
 assert.ok(!validTaggedConstructionChoices('Inventor',7,[...melee.picks,breakPick('Advanced Rangefinder')]));
 assert.ok(!validTaggedConstructionChoices('Inventor',15,[...melee.picks,breakPick('Manifold Alloy'),boost,revolutionPick('Omnirange Stabilizers')]));
}
