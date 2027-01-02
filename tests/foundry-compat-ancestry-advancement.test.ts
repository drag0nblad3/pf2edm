import assert from 'node:assert/strict';
import {higherAncestryBonusGrants,higherAncestryBonusRecords} from '../src/lib/higherAncestryBonusGrants';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {acquireAdvancementFeat,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {heritageAthleticsDegree} from '../src/lib/ancestryHeritageRules';
import {canAttemptSkillAction} from '../src/lib/rules/exploration/skillActionAccess';
const roots=[...new Set(higherAncestryBonusGrants.map(r=>r.feat))];
for(const name of roots){
 const rows=higherAncestryBonusGrants.filter(r=>r.feat===name);
 const root={...classifyImportedFeat(name,'Ancestry',5),slot:'Advancement 5 ancestry'};
 assert.equal(root.publishedFeatSourceId,rows[0].sourceId);
 const children=higherAncestryBonusRecords([root],5,'');
 assert.deepEqual(children.map(f=>f.publishedFeatSourceId),rows.map(r=>r.grantId));
 assert.ok(children.every(f=>f.level===5&&f.slot===name+' grant'));
 assert.equal(higherAncestryBonusRecords([root],4,'').length,0);
 assert.equal(higherAncestryBonusRecords([{...root,level:1}],5,'').length,0);
 assert.equal(higherAncestryBonusRecords([{...root,publishedFeatSourceId:undefined}],5,'').length,0);
 assert.equal(higherAncestryBonusRecords([root,...children],5,'').length,0);
}
const gecko={...classifyImportedFeat("Gecko's Grip",'Ancestry',5),slot:'Advancement 5 ancestry'};
assert.equal(higherAncestryBonusRecords([gecko],5,'Cliffscale Lizardfolk').length,0);
const climber={side:'pc' as const,sourceCharacterId:'gecko',playerAncestry:'Lizardfolk',playerHeritage:'Wetlander Lizardfolk',level:5,feats:[gecko]};
assert.equal(heritageAthleticsDegree(climber,'climb','success'),'criticalSuccess');
assert.equal(heritageAthleticsDegree({...climber,level:4},'climb','success'),'success');
assert.equal(heritageAthleticsDegree({...climber,side:'enemy'},'climb','success'),'success');
assert.equal(heritageAthleticsDegree(climber,'swim','success'),'success');
const staged={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Human',heritageName:'Versatile Human',attachCompanion:false}),level:5};
const index=advancementFeatSlots(staged.className,5)!.findIndex(s=>s.kind==='ancestry');
assert.ok(index>=0);
const result=acquireAdvancementFeat(staged,{slotIndex:index,sourceId:'feats:KcbSxOPYC5CUqbZQ'});
assert.ok(result.ok,result.ok?'':result.reason);
if(result.ok){
 const child=result.character.feats.find(f=>f.name==='Untrained Improvisation');
 assert.ok(child);
 assert.equal(child.level,5);
 assert.equal(child.slot,'Clever Improviser grant');
 assert.equal(result.character.feats.filter(f=>f.slot===result.record.slot).length,1);
 assert.equal(canAttemptSkillAction(result.character,0,2),true);
 assert.equal(canAttemptSkillAction(result.character,0,4),false);
}
console.log('Level-five ancestry child grants: acquisition level, exact ownership, duplicate suppression and normal advancement passed');

import {innateSpellIssue,ancestryFeatInnateCasters,rankedAncestryGrants,rankedAncestryInnateCasters} from '../src/lib/ancestryFeatMagic';
import {lookupCompendiumSpell} from '../src/lib/pf2eRulesCompendium';
import {isDniCompendiumSpell} from '../src/lib/compendium/contentDni';
import {recordedInnateResource} from '../src/lib/characterSheetPresentation';
import {dailyListChoices,validAncestryPreparationChoices} from '../src/lib/ancestryPreparedChoices';
import {advanceCharacterSpellcasting} from '../src/lib/campaigns/characterSpellAdvancement';
import {getClassProgressionProfile} from '../src/lib/pf2eClassProgression';
import type {CharacterSheet} from '../src/types/pf2e';
import {buildCastOptions,innateResourceKey} from '../src/lib/rules/spellcasting/castOptions';
const mask={...classifyImportedFeat("Orc Warmask","Ancestry",1),slot:"Ancestry Feat 1"};
for(const row of rankedAncestryGrants){
 const level=lookupCompendiumFeat(row.feat)!.l,root={...classifyImportedFeat(row.feat,'Ancestry',level),slot:'Ancestry Feat '+level};
 assert.equal(root.publishedFeatSourceId,row.sourceId,row.feat);
 const [pool]=rankedAncestryInnateCasters(row.tradition==="warmask"?[mask,root]:[root],level,2,2,undefined,"the-land");
 assert.ok(pool,row.feat);
 assert.equal(pool.tradition,row.tradition==="warmask"?"primal":row.tradition);
 assert.equal(pool.spellDC,14+level);
 // A spell on the do-not-implement list is never granted; alternatives share one use, and the rest have their own.
 const rows=[row,...row.or??[],...row.and??[]].filter(o=>!isDniCompendiumSpell(lookupCompendiumSpell(o.spell)!)),ranked=pool.spells.filter(s=>!s.isCantrip);
 assert.deepEqual(ranked.map(s=>s.publishedSpellSourceId),rows.map(o=>o.spellId),row.feat);
 assert.deepEqual(ranked.map(s=>s.innateUsesPerDay),rows.map(o=>o.uses??1),row.feat);
 if(!row.later)assert.deepEqual(ranked.map(s=>s.rank),rows.map(o=>row.halfLevel?Math.ceil(level/2):Math.max(o.rank??0,lookupCompendiumSpell(o.spell)!.r)),row.feat);
 assert.deepEqual(pool.spells.filter(s=>s.isCantrip).map(s=>s.name),row.cantrip?[row.cantrip]:[],row.feat);
 assert.equal(!!pool.sharedDailyUse,!!row.or&&ranked.length>1,row.feat);
 if(level>1)assert.equal(rankedAncestryInnateCasters([root],level-1,2,2).length,0);
 assert.equal(rankedAncestryInnateCasters([{...root,publishedFeatSourceId:undefined}],level,2,2).length,0);
}
// Level 5 innate spells, taken at level-up: one use for the whole choice, a daily choice, and one picked with the feat.
{
 const learn=(ancestryName:string,heritageName:string,sourceId:string,extra?:string,first?:string,cantrip?:string,level=5)=>{
  const built=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName,heritageName,attachCompanion:false});
  const feats=[...built.feats.filter(f=>f.category!=='Ancestry'),...(first?[{...classifyImportedFeat(first,'Ancestry',1),slot:'Ancestry 1'}]:[])];
  const pc={...built,level,feats,spellcasters:[...built.spellcasters,...ancestryFeatInnateCasters(feats,ancestryName,heritageName,first&&cantrip?{[first]:cantrip}:undefined,undefined,level,built.attributes.cha,2)]};
  const got=acquireAdvancementFeat(pc,{slotIndex:advancementFeatSlots(pc.className,level)!.findIndex(s=>s.kind==='ancestry'),sourceId,...(extra?{extra}:{})});
  assert.ok(got.ok,sourceId+': '+(got.ok?'':got.reason));
  const sheet=got.ok?got.character:pc,index=sheet.spellcasters.findIndex(s=>s.name===(got.ok?got.record.name:'')+' (Innate)');
  assert.ok(index>=0,sourceId+' grants a pool');
  return {sheet,index,pool:sheet.spellcasters[index],options:(daily:CharacterSheet['daily'])=>buildCastOptions({...sheet,daily:{...sheet.daily,...daily}}).filter(o=>o.casterIndex===index)};
 };
 const dancer=learn('Faun','Fey-Touched Faun','feats:Ps0iehj8rZnbJxOt');
 assert.deepEqual(dancer.options({}).map(o=>[o.spell.name,o.spell.rank,o.usable]),[['Charm',3,true],['Command',3,true],['Sanctuary',3,true]]);
 const spent={innateUsed:{[dancer.options({})[1].key]:1}};
 assert.ok(dancer.options(spent).every(o=>!o.usable),'one cast uses up all three');
 assert.deepEqual(recordedInnateResource({...dancer.sheet,daily:spent},dancer.index,dancer.pool.spells[0].id),{state:'recorded',capacity:1,used:1,available:0});
 // Heightened with its owner, not frozen at the level it was taken.
 const older=(sheet:CharacterSheet,index:number,to:number)=>{
  let pc=sheet;
  for(let level=sheet.level+1;level<=to;level++)pc={...pc,level,spellcasters:advanceCharacterSpellcasting(pc,level,getClassProgressionProfile(pc.className),undefined,pc.attributes,{str:0,dex:0,con:0,int:0,wis:0,cha:0},0,[]).updatedSpellcasters};
  return pc.spellcasters[index].spells.map(s=>s.rank);
 };
 assert.deepEqual([6,7,9].map(l=>older(dancer.sheet,dancer.index,l)[0]),[3,4,5]);
 const flyer=learn('Yaksha','Weeping Yaksha','feats:xlPT1vT8pkgV3iCp');
 assert.deepEqual([8,9].map(l=>older(flyer.sheet,flyer.index,l)),[[1,1],[3,3]]);
 const naga=learn('Nagaji','Hooded Nagaji','feats:V4W2hTr5lm5vS8Dq',undefined,'Nagaji Spell Familiarity','Daze'),id='feats:V4W2hTr5lm5vS8Dq';
 assert.ok(naga.options({}).every(o=>!o.usable),'nothing until it is chosen for the day');
 assert.deepEqual(dailyListChoices(naga.sheet).find(r=>r.sourceId===id)?.options,['Charm','Fleet Step','Heal']);
 const today=validAncestryPreparationChoices(naga.sheet,{[id]:'Heal'});
 assert.deepEqual(naga.options({ancestryPreparationChoices:today}).filter(o=>o.usable).map(o=>o.spell.name),['Heal']);
 assert.deepEqual(validAncestryPreparationChoices(naga.sheet,{[id]:'Fireball'}),{});
 const fox=learn('Kitsune','Celestial Envoy Kitsune','feats:RP7TlsqNuge0dltp',undefined,'Kitsune Spell Familiarity','Daze');
 assert.deepEqual(fox.pool.spells.map(s=>s.name),['Bane','Sanctuary'],'Illusory Object is not implemented');
 const picked=learn('Kashrishi','Athamasi','feats:ko399VJY2VsKE7iM','Fear','Open Mind','Daze');
 assert.deepEqual([picked.pool.tradition,...picked.pool.spells.map(s=>[s.name,s.rank,s.innateUsesPerDay])],['occult',['Fear',1,1]]);
 assert.equal(learn('Centaur','Budding Speaker Centaur','feats:gVCP5lZEWviHMGdV','Fleet Step').pool.tradition,'primal');
 assert.equal(learn('Human','Nephilim','feats:n3CbbtK4fgBznIMf','Bless').pool.spells[0].name,'Bless');
 // Level 9: several spells, each with its own daily uses, at the printed rank.
 const two=learn('Gnome','Chameleon Gnome','feats:WUVNZoIZvr9XFv2x',undefined,'First World Magic','Ignition',9),both=two.options({});
 assert.deepEqual(both.map(o=>[o.spell.name,o.spell.rank,o.usable]),[['Invisibility',2,true],['Revealing Light',2,true]]);
 assert.deepEqual(two.options({innateUsed:{[both[0].key]:1}}).map(o=>o.usable),[false,true],'each has its own use');
 const priest=learn('Human','Nephilim','feats:esKk5XrnlqRayDPG','Clear Mind + Humanoid Form','Musetouched',undefined,9);
 assert.deepEqual(priest.options({}).map(o=>[o.spell.name,o.spell.rank,o.remaining]),[['Clear Mind',2,1],['Humanoid Form',2,1]]);
 const elf=learn('Elf','Woodland Elf','feats:KgiYiDz1lWoBMRlF','Entangling Flora (primal)','Wildborn Magic','Ignition',9);
 assert.deepEqual([elf.pool.tradition,...elf.pool.spells.map(s=>[s.name,s.rank])],['primal',['Entangling Flora',2]]);
 assert.throws(()=>learn('Elf','Woodland Elf','feats:KgiYiDz1lWoBMRlF','Blur (arcane)','Wildborn Magic','Ignition',9),/./,'only the tradition of an earlier elf spell');
 const visionary=learn('Kashrishi','Athamasi','feats:kIIcgcc5SWFkyiBj','Fear','Unlock Secret','Bless',9);
 assert.deepEqual(visionary.pool.spells.map(s=>[s.name,s.rank]),[['Fear',3]]);
 // Whom the feat lets them target.
 const pinch=rankedAncestryInnateCasters([{...classifyImportedFeat('Pinch Time','Ancestry',9),slot:'Ancestry Feat 9'}],9,2,2)[0],haste=pinch.spells[0].publishedSpellSourceId,me={id:'me',name:'Me'},ally={id:'ally',name:'Ally',traits:['elf']};
 assert.equal(innateSpellIssue(pinch,haste,'me',[me]),undefined);
 assert.match(innateSpellIssue(pinch,haste,'me',[ally])??'',/only yourself/);
 const share=rankedAncestryInnateCasters([{...classifyImportedFeat('Share Thoughts','Ancestry',1),slot:'Ancestry Feat 1'}],1,2,2)[0],link=share.spells[0].publishedSpellSourceId;
 assert.equal(innateSpellIssue(share,link,'me',[ally]),undefined);
 assert.ok(innateSpellIssue(share,link,'me',[{id:'foe',name:'Foe',traits:['goblin']}]));
 const night=rankedAncestryInnateCasters([{...classifyImportedFeat('Night Magic','Ancestry',9),slot:'Ancestry Feat 9'}],9,2,2)[0];
 assert.ok(innateSpellIssue(night,night.spells[0].publishedSpellSourceId,'me',[],'bear'));
 assert.equal(innateSpellIssue(night,night.spells[0].publishedSpellSourceId,'me',[],'canine'),undefined);
 const wild=learn('Elf','Woodland Elf','feats:3NZSRyoulnzsi3sn',undefined,'Wildborn Magic','Ignition');
 assert.deepEqual(wild.options({}).map(o=>[o.spell.name,o.usable]),[['Light',true],['Vitality Lash',true],['Tangle Vine',true]]);
}
const android={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Android',heritageName:'Artisan Android',attachCompanion:false}),level:5};
const androidSlot=advancementFeatSlots(android.className,5)!.findIndex(s=>s.kind==='ancestry');
const targeting=acquireAdvancementFeat(android,{slotIndex:androidSlot,sourceId:'feats:ThqMksZRxNB18ivs'});
assert.ok(targeting.ok,targeting.ok?'':targeting.reason);
if(targeting.ok){
 const pc=targeting.character;
 const index=pc.spellcasters.findIndex(sc=>sc.name==='Advanced Targeting System (Innate)');
 assert.ok(index>=0);
 const spell=pc.spellcasters[index].spells[0];
 const key=innateResourceKey(index,spell.id);
 const option=buildCastOptions(pc).find(o=>o.key===key);
 assert.ok(option?.usable);
 assert.equal(option.remaining,1);
 const exhausted=buildCastOptions({...pc,daily:{...pc.daily,innateUsed:{[key]:1}}}).find(o=>o.key===key);
 assert.equal(exhausted?.remaining,0);
 assert.equal(exhausted?.usable,false);
}
console.log('Ranked ancestry innate acquisition and daily resource admission passed');

import {projectOwnedAncestryVision} from '../src/lib/ancestryFeatSlots';
const eye={...classifyImportedFeat('Nightvision Adaptation','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(projectOwnedAncestryVision('Android','Artisan Android',[eye],1,'normal'),'darkvision');
assert.equal(projectOwnedAncestryVision('Android','Artisan Android',[{...eye,publishedFeatSourceId:undefined,sourceLink:undefined}],1,'normal'),'normal');
assert.equal(projectOwnedAncestryVision('Human','Versatile Human',[eye],1,'normal'),'normal');
const gloom={...classifyImportedFeat('Gloomseer','Ancestry',1),slot:'Ancestry Feat 1'};
const dark={...classifyImportedFeat('Darkseer','Ancestry',5),slot:'Ancestry Feat 5'};
assert.equal(projectOwnedAncestryVision('Human','Versatile Human',[gloom,dark],4,'normal'),'low-light');
assert.equal(projectOwnedAncestryVision('Human','Versatile Human',[gloom,dark],5,'normal'),'darkvision');
assert.equal(projectOwnedAncestryVision('Human','Versatile Human',[dark],5,'normal'),'normal');

for(const [feat,at7,at11] of [['Labyrinthine Echoes',2,2],['Fey Disguise',2,4]] as const){
 const root={...classifyImportedFeat(feat,'Ancestry',5),slot:'Ancestry Feat 5'};
 assert.equal(rankedAncestryInnateCasters([root],7,2,2)[0]?.spells[0].rank,at7,feat);
 assert.equal(rankedAncestryInnateCasters([root],11,2,2)[0]?.spells[0].rank,at11,feat);
}

const tinker={...classifyImportedFeat('Cunning Tinker','Ancestry',5),slot:'Ancestry Feat 5'};
for(const [level,rank] of [[5,1],[6,1],[7,2],[9,2],[10,3],[13,4]] as const){
 assert.equal(rankedAncestryInnateCasters([tinker],level,2,2)[0]?.spells[0].rank,rank,'Cunning Tinker heightening');
}

import {ancestryFeatWeapons} from '../src/lib/ancestryFeatEffects';
import type {Combatant} from '../src/types/pf2e';
import {criticalSpecializationActive} from '../src/lib/rules/integration/criticalSpecialization';
const rangedMods={str:2,dex:3,con:1,int:0,wis:0,cha:0};
import {ancestryCriticalPersistent,ancestryStrikeSuppressesSpecialization} from '../src/lib/ancestryRangedStrikes';
import {rangedStrikeLimitFt} from '../src/lib/rules/combat/weaponRange';
import {criticalSpecializationSupported} from '../src/lib/rules/integration/criticalSpecialization';
for(const [name,ancestry,heritage,level,range,type] of [
 ['Energy Beam','Automaton','Mage Automaton',1,20,'fire'],
 ['Venom Spit','Nagaji','Hooded Nagaji',5,10,'poison'],
] as const){
 const root={...classifyImportedFeat(name,'Ancestry',level),slot:'Ancestry Feat '+level};
 const [weapon]=ancestryFeatWeapons([root],level,rangedMods,2,0,false,ancestry,heritage);
 assert.ok(weapon,name);
 assert.equal(weapon.damageDie,4);
 assert.equal(weapon.damageBonus,0);
 assert.equal(weapon.attackAttribute,'dex');
 assert.equal(weapon.rangeIncrementFt,range);
 assert.equal(rangedStrikeLimitFt(weapon,range),range*6);
 const actor={id:'ranged',sourceCharacterId:'ranged',side:'pc',playerAncestry:ancestry,playerHeritage:heritage,level,feats:[root],weapons:[weapon],hasCritSpecialization:true} as unknown as Combatant;
 assert.deepEqual(ancestryCriticalPersistent(actor,weapon,3),{formula:'3',type});
 assert.equal(ancestryCriticalPersistent({...actor,feats:[]},weapon,3),undefined);
 assert.equal(ancestryCriticalPersistent(actor,{...weapon,id:'unrelated'},3),undefined);
 assert.equal(ancestryStrikeSuppressesSpecialization(actor,weapon),true);
 assert.equal(criticalSpecializationActive(actor,weapon),false);
 assert.equal(criticalSpecializationSupported(actor,weapon),true);
 assert.equal(ancestryFeatWeapons([root],level,rangedMods,2,0,false,'Human','Versatile Human').length,0);
}
const sparkRoot={...classifyImportedFeat("Sprite's Spark",'Ancestry',1),slot:'Ancestry Feat 1'};
for(const [heritage,type] of [['Dijiang','spirit'],['Draxie Sprite','mental'],['Melixie Sprite','poison'],['Nyktera Sprite','sonic'],['Veredram Sprite','piercing'],['Firefly Sprite','fire']] as const){
 const [weapon]=ancestryFeatWeapons([sparkRoot],1,rangedMods,2,0,false,'Sprite',heritage);
 assert.equal(weapon.damageType,type);
 assert.equal(weapon.group,'sling');
 assert.equal(rangedStrikeLimitFt(weapon,20),20);
}
const foxRoot={...classifyImportedFeat('Foxfire','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(ancestryFeatWeapons([foxRoot],1,rangedMods,2,0,false,'Kitsune','Earthly Wilds Kitsune').length,0);
for(const type of ['fire','electricity'] as const){
 const [weapon]=ancestryFeatWeapons([foxRoot],1,rangedMods,2,0,false,'Kitsune','Earthly Wilds Kitsune',{foxfireDamage:type});
 assert.equal(weapon.damageType,type);
 assert.ok(weapon.traits.includes('magical'));
 assert.equal(rangedStrikeLimitFt(weapon,20),20);
}
assert.equal(ancestryFeatWeapons([foxRoot],1,rangedMods,2,0,false,'Kitsune','Frozen Wind Kitsune')[0]?.damageType,'cold');

import {heritageNaturalWeapons} from '../src/lib/ancestryNaturalWeapons';
import {ancestryTargetDamage,ancestryMeleeCriticalPersistent} from '../src/lib/ancestryCombatPassives';
import {reviewedFoxfire} from '../src/lib/ancestryRangedStrikes';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import {strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import type {CombatEncounterData} from '../src/types/pf2e';
const sourceFeat=(name:string,level=1)=>({...classifyImportedFeat(name,'Ancestry',level),slot:'Ancestry Feat '+level});
const ancestryActor=(ancestry:string,heritage:string,feat:string,level=1)=>({id:'ancestry',sourceCharacterId:'ancestry',side:'pc',playerAncestry:ancestry,playerHeritage:heritage,level,feats:[sourceFeat(feat,level)],conditions:[],weapons:[]} as unknown as Combatant);
const foxActor=ancestryActor('Kitsune','Earthly Wilds Kitsune','Foxfire');
foxActor.versatileChoices={foxfireDamage:'fire'};
foxActor.weapons=ancestryFeatWeapons(foxActor.feats!,1,rangedMods,2,0,false,'Kitsune','Earthly Wilds Kitsune',foxActor.versatileChoices);
const foxWeapon=foxActor.weapons[0];
assert.equal(reviewedFoxfire(foxActor,foxWeapon),true);
assert.equal(strikeWeaponTraitIssue(foxActor,foxWeapon,{enemies:[]} as unknown as CombatEncounterData),undefined);
assert.deepEqual(strikeDamageSource(foxActor,foxWeapon),{magical:true,ghostTouch:false,materials:[]});
assert.equal(reviewedFoxfire({...foxActor,feats:[]},foxWeapon),false);
assert.equal(strikeDamageSource(foxActor,foxWeapon,{mixed:true}),undefined);
const dwarf=ancestryActor('Dwarf','Rock Dwarf','Mountain Strategy');
const elf=ancestryActor('Elf','Cavern Elf','Demonbane Warrior');
assert.equal(ancestryTargetDamage(dwarf,{traits:['giant']},2)[0]?.value,2);
assert.equal(ancestryTargetDamage(dwarf,{traits:['giant','orc']},2).length,1);
assert.equal(ancestryTargetDamage(dwarf,{traits:['dragon']},2).length,0);
assert.equal(ancestryTargetDamage({...dwarf,feats:[]},{traits:['giant']},2).length,0);
assert.equal(ancestryTargetDamage(elf,{traits:['demon']},3)[0]?.value,3);
assert.equal(ancestryTargetDamage(elf,{traits:['fiend']},3).length,0);
const fang=sourceFeat('Fang Sharpener');
const [razor]=heritageNaturalWeapons('Goblin','Razortooth Goblin',1,rangedMods,2,0,true,[fang]);
assert.equal(razor.damageDie,8);assert.equal(razor.attackAttribute,'str');
assert.equal(razor.damageBonus,rangedMods.str);assert.equal(razor.traits.includes('finesse'),false);
const [iron]=ancestryFeatWeapons([fang],1,rangedMods,2,0,false,'Goblin','Irongut Goblin');
assert.equal(iron.damageDie,4);
for(const [heritage,weapon] of [['Razortooth Goblin',razor],['Irongut Goblin',iron]] as const){
 const owner=ancestryActor('Goblin',heritage,'Fang Sharpener');
 assert.deepEqual(ancestryMeleeCriticalPersistent(owner,weapon,2,true),[{type:'bleed',formula:'2',category:'persistent'}]);
 assert.equal(ancestryMeleeCriticalPersistent(owner,{...weapon,id:'unrelated'},2,true).length,0);
}
const orc=ancestryActor('Orc','Rainfall Orc','Bloody Blows',5);
assert.deepEqual(ancestryMeleeCriticalPersistent(orc,razor,2,true),[{type:'bleed',formula:'1d4',category:'persistent'}]);
assert.equal(ancestryMeleeCriticalPersistent(orc,razor,2,false).length,0);
assert.equal(ancestryMeleeCriticalPersistent(orc,{...razor,traits:[]},2,true).length,0);

const aquaticEye={...classifyImportedFeat('Aquatic Eyes','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(projectOwnedAncestryVision('Human','Undine',[aquaticEye],1,'normal'),'low-light');
assert.equal(projectOwnedAncestryVision('Human','Undine',[aquaticEye],5,'low-light'),'low-light');
assert.equal(projectOwnedAncestryVision('Human','Undine',[aquaticEye,{...aquaticEye,id:aquaticEye.id+'-second',slot:'Ancestry Feat 5',level:5}],5,'low-light'),'darkvision');
assert.equal(projectOwnedAncestryVision('Human','Undine',[aquaticEye,aquaticEye],5,'low-light'),'low-light');

import {fixedAncestryWeaponCritical as followupCritical} from '../src/lib/ancestryWeaponFamiliarity';
import {lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import type {WeaponAttack} from '../src/types/pf2e';
for(const [name,parent,weaponName] of [["Azarketi Weapon Aptitude","Azarketi Weapon Familiarity","Trident"],["Conrasu Weapon Understanding","Conrasu Weapon Familiarity","Glaive"],["Ghoran Weapon Practice","Ghoran Weapon Familiarity","Glaive"],["Genie Weapon Flourish","Genie Weapon Familiarity","Falchion"],["Vanara Weapon Trickery","Vanara Weapon Familiarity","Bo Staff"],["Vishkanya Weapon Arts","Vishkanya Weapon Familiarity","Kukri"]] as const){
 const root={...classifyImportedFeat(name,'Ancestry',5),slot:'Ancestry Feat 5'};
 const base={...classifyImportedFeat(parent,'Ancestry',1),slot:'Ancestry Feat 1'};
 const source=lookupEquipmentByName(weaponName)!;
 const weapon={name:source.n,equipmentSourceId:source.id,group:source.group,weaponCategory:source.category} as WeaponAttack;
 const actor={side:'pc',level:5,feats:[base,root]} as Combatant;
 assert.equal(followupCritical(actor,weapon),true,name);
 assert.equal(followupCritical({...actor,level:4},weapon),false,name);
 assert.equal(followupCritical({...actor,feats:[base]},weapon),false,name);
 assert.equal(followupCritical({...actor,feats:[base,{...root,publishedFeatSourceId:undefined,sourceLink:undefined}]},weapon),false,name);
 assert.equal(followupCritical(actor,{...weapon,equipmentSourceId:'forged'}),false,name);
}

 // The existing builder familiarity path must not confer unrelated critical specialization.
for(const [name,weaponName] of [['Gnome Weapon Familiarity','Kukri'],['Elven Weapon Familiarity','Rapier'],['Dwarven Weapon Familiarity','Battle Axe'],['Kobold Weapon Familiarity','Greatpick'],['Goblin Weapon Familiarity','Dogslicer'],['Duskwalker Weapon Familiarity','Bo Staff'],['Catfolk Weapon Familiarity','Scimitar']] as const){
 const root=sourceFeat(name),source=lookupEquipmentByName(weaponName)!;
 const weapon={name:source.n,equipmentSourceId:source.id,group:source.group,weaponCategory:source.category} as WeaponAttack;
 const actor={side:'pc',level:5,feats:[root]} as Combatant;
 assert.equal(followupCritical(actor,weapon),true,name);
 assert.equal(followupCritical({...actor,feats:[{...root,sourceLink:undefined,publishedFeatSourceId:undefined}]},weapon),false,name);
 const mace=lookupEquipmentByName('Mace')!;
 assert.equal(followupCritical(actor,{name:mace.n,equipmentSourceId:mace.id,group:mace.group,weaponCategory:mace.category} as WeaponAttack),false,name);
}

import {advancementFeatCandidates} from '../src/lib/advancementFeatChoices';
import {chosenAncestryResistances} from '../src/lib/ancestryCombatPassives';
for(const [ancestry,heritage,sourceId,options] of [
 ['Human','Nephilim','feats:8CSewrCVEmL8sjnk',['acid','cold','electricity','fire','sonic']],
 ['Automaton','Mage Automaton','feats:xoB4RDYkdAALt0U4',['cold','electricity','sonic']],
] as const){
 const staged={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:ancestry,heritageName:heritage,attachCompanion:false}),level:5};
 const slotIndex=advancementFeatSlots(staged.className,5)!.findIndex(s=>s.kind==='ancestry');
 const candidate=advancementFeatCandidates(staged,slotIndex).find(c=>c.feat.sourceId===sourceId);
 assert.equal(candidate?.status,'choice-required');
 assert.deepEqual(candidate?.parameterChoices?.options,[...options]);
 assert.equal(acquireAdvancementFeat(staged,{slotIndex,sourceId}).ok,false);
 assert.equal(acquireAdvancementFeat(staged,{slotIndex,sourceId,extra:'physical'}).ok,false);
 for(const extra of options){
  const result=acquireAdvancementFeat(staged,{slotIndex,sourceId,extra});
  assert.ok(result.ok,result.ok?'':result.reason);
  if(result.ok){
   assert.equal(result.record.extra,extra);
   assert.deepEqual(chosenAncestryResistances(result.character),[{type:extra,value:5}]);
   assert.equal(acquireAdvancementFeat(result.character,{slotIndex,sourceId,extra}).ok,false);
  }
 }
}

import {resolveDamagePackets} from '../src/lib/damagePackets';
import {hardenedChassisResistance} from '../src/lib/ancestryCombatPassives';
const chassisSheet={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Automaton',heritageName:'Mage Automaton',attachCompanion:false}),level:5};
const chassisSlot=advancementFeatSlots(chassisSheet.className,5)!.findIndex(s=>s.kind==='ancestry');
const chassisSource='feats:MKVwxBdeUicZ7daZ';
const chassisCandidate=advancementFeatCandidates(chassisSheet,chassisSlot).find(c=>c.feat.sourceId===chassisSource);
assert.equal(chassisCandidate?.status,'choice-required');
assert.deepEqual(chassisCandidate?.parameterChoices?.options,['bludgeoning','piercing','slashing']);
assert.equal(acquireAdvancementFeat(chassisSheet,{slotIndex:chassisSlot,sourceId:chassisSource}).ok,false);
assert.equal(acquireAdvancementFeat(chassisSheet,{slotIndex:chassisSlot,sourceId:chassisSource,extra:'fire'}).ok,false);
for(const type of ['bludgeoning','piercing','slashing']){
 const got=acquireAdvancementFeat(chassisSheet,{slotIndex:chassisSlot,sourceId:chassisSource,extra:type});
 assert.ok(got.ok,got.ok?'':got.reason);
 if(!got.ok)continue;
 const a={side:'pc',id:'chassis',sourceCharacterId:'chassis',playerAncestry:'Automaton',playerHeritage:'Mage Automaton',level:5,feats:got.character.feats,conditions:[],resistances:[],weaknesses:[],immunities:[]} as unknown as Combatant;
 const packets=[{type,amount:10},{type:'fire',amount:4}];
 assert.deepEqual(hardenedChassisResistance(a),{type,value:3});
 assert.deepEqual(chosenAncestryResistances(got.character),[]);
 assert.equal(resolveDamagePackets(a,packets,undefined,{materials:[]}).total,11);
 assert.equal(resolveDamagePackets(a,packets,undefined,{materials:['cold-iron']}).total,11);
 assert.equal(resolveDamagePackets(a,packets,undefined,{materials:['adamantine']}).total,14);
 assert.equal(resolveDamagePackets(a,packets).total,14);
 assert.equal(resolveDamagePackets({...a,resistances:[{type,value:2}]},packets,undefined,{materials:['adamantine']}).total,12);
 assert.equal(resolveDamagePackets({...a,resistances:[{type,value:2}]},packets,undefined,{materials:[]}).total,11);
 assert.equal(resolveDamagePackets({...a,feats:[]},packets,undefined,{materials:[]}).total,14);
 assert.equal(resolveDamagePackets({...a,level:4},packets,undefined,{materials:[]}).total,14);
 assert.equal(resolveDamagePackets(a,[{type:'fire',amount:10}],undefined,{materials:[]}).total,10);
 assert.equal(resolveDamagePackets(a,packets,{mode:'personal',type:'untyped',amount:2},{materials:['adamantine']}).total,16);
}

import {ownedCrownOfBone,projectDraconicNaturalUpgrade} from '../src/lib/ancestryNaturalWeapons';
import {concussiveAdmissionTraits,bindStrikePhysicalDefense} from '../src/lib/rules/integration/strikePhysicalDefense';
const crownRoot=sourceFeat('Crown of Bone');
assert.equal(crownRoot.publishedFeatSourceId,'feats:pC9sGxKBOGWQLOuw');
const [plainHorns]=heritageNaturalWeapons('Sarangay','Other',1,rangedMods,2,0);
const [boneHorns]=heritageNaturalWeapons('Sarangay','Other',1,rangedMods,2,0,false,[crownRoot]);
assert.equal(plainHorns.damageDie,6);
assert.deepEqual(boneHorns,{...plainHorns,damageDie:8,traits:[...plainHorns.traits,'concussive']});
const crownActor={...ancestryActor('Sarangay','Other','Crown of Bone'),weapons:[boneHorns]};
assert.equal(ownedCrownOfBone(crownActor,boneHorns),true);
assert.equal(ownedCrownOfBone({...crownActor,feats:[]},boneHorns),false);
assert.equal(concussiveAdmissionTraits(crownActor,boneHorns).includes('concussive'),false);
assert.equal(concussiveAdmissionTraits({...crownActor,feats:[]},boneHorns).includes('concussive'),true);
assert.equal(bindStrikePhysicalDefense(crownActor,boneHorns,[],undefined,'ordinary','basic:strike')?.physicalDefenseAlternative,'bludgeoning');
const draconicParent=sourceFeat('Draconic Aspect'),deadlyRoot=sourceFeat('Deadly Aspect',5),tenaciousRoot=sourceFeat('Tenacious Jaws',5);
assert.equal(deadlyRoot.publishedFeatSourceId,'feats:7EbfPEq1Hd2s2wAh');
assert.equal(tenaciousRoot.publishedFeatSourceId,'feats:1KtlTS3dWcqRWwb8');
for(const pick of ['Claw','Jaws','Tail']){
 const [base]=ancestryFeatWeapons([draconicParent],5,rangedMods,2,0,false,'Human','Dragonblood',{draconicAspect:pick});
 const [enhanced]=ancestryFeatWeapons([draconicParent,deadlyRoot,tenaciousRoot],5,rangedMods,2,0,false,'Human','Dragonblood',{draconicAspect:pick});
 assert.ok(base&&enhanced,pick);
 assert.deepEqual(enhanced,{...base,traits:[...base.traits,'deadly d8',...(pick==='Jaws'?['grapple']:[])]},pick);
 assert.deepEqual(projectDraconicNaturalUpgrade(base,'Dragonblood',[deadlyRoot,tenaciousRoot],5,pick),base);
 assert.deepEqual(projectDraconicNaturalUpgrade(base,'Dragonblood',[draconicParent,deadlyRoot,tenaciousRoot],4,pick),base);
 const unrelated={...base,id:'unrelated-natural-strike'};
 assert.deepEqual(projectDraconicNaturalUpgrade(unrelated,'Dragonblood',[draconicParent,deadlyRoot,tenaciousRoot],5,pick),unrelated);
}
const dragonAspectSheet={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Human',heritageName:'Dragonblood',selectedFeats:['Draconic Aspect'],versatileChoices:{draconicAspect:'Jaws'},attachCompanion:false}),level:5};
const dragonAspectSlot=advancementFeatSlots(dragonAspectSheet.className,5)!.findIndex(s=>s.kind==='ancestry');
const deadlyAcquisition=acquireAdvancementFeat(dragonAspectSheet,{slotIndex:dragonAspectSlot,sourceId:'feats:7EbfPEq1Hd2s2wAh'});
assert.ok(deadlyAcquisition.ok,deadlyAcquisition.ok?'':deadlyAcquisition.reason);
if(deadlyAcquisition.ok)assert.ok(deadlyAcquisition.character.weapons.find(w=>w.id==='ancestry-feat-draconic-aspect-jaws')?.traits.includes('deadly d8'));
const merfolk={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Merfolk',heritageName:'Reef Merfolk',attachCompanion:false}),level:5};
const tailSlot=advancementFeatSlots(merfolk.className,5)!.findIndex(s=>s.kind==='ancestry');
const tail=acquireAdvancementFeat(merfolk,{slotIndex:tailSlot,sourceId:'feats:aSS0d0elPm9hDP7d'});
assert.ok(tail.ok,tail.ok?'':tail.reason);
if(tail.ok)assert.equal(tail.character.speedFt,merfolk.speedFt+10);

import {advanceAdditionalLores} from '../src/lib/rules/exploration/skillTrainingFeats';
const skeletonPast={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Skeleton',heritageName:'Sturdy Skeleton',attachCompanion:false}),level:5};
const pastSlot=advancementFeatSlots(skeletonPast.className,5)!.findIndex(s=>s.kind==='ancestry');
const pastSource='feats:Z30nSkai5UmZCyKu';
const untrainedSkill=(Object.keys(skeletonPast.skills) as (keyof typeof skeletonPast.skills)[]).find(s=>skeletonPast.skills[s].profRank===0)!;
assert.ok(untrainedSkill);
const pastCandidate=advancementFeatCandidates(skeletonPast,pastSlot).find(c=>c.feat.sourceId===pastSource);
assert.equal(pastCandidate?.status,'choice-required');
assert.equal(pastCandidate?.parameterChoices?.allowNewLore,true);
for(const extra of [undefined,'sailing',untrainedSkill+' | lore',untrainedSkill+' | acrobatics']){
 assert.equal(acquireAdvancementFeat(skeletonPast,{slotIndex:pastSlot,sourceId:pastSource,extra}).ok,false);
}
const past=acquireAdvancementFeat(skeletonPast,{slotIndex:pastSlot,sourceId:pastSource,extra:untrainedSkill+' | Sailing Lore'});
assert.ok(past.ok,past.ok?'':past.reason);
if(past.ok){
 assert.equal(past.character.skills[untrainedSkill].profRank,2);
 assert.equal(past.character.skills[untrainedSkill].modifier,skeletonPast.skills[untrainedSkill].modifier+7);
 assert.equal(past.character.feats.filter(f=>f.slot==='Past Life grant'&&f.publishedFeatSourceId==='feats:BocFD2KV0qgUC76x').length,1);
 assert.equal(past.character.lores.find(l=>l.name==='Sailing Lore')?.profRank,4);
 assert.equal(advanceAdditionalLores(past.character,7,0).find(l=>l.name==='Sailing Lore')?.profRank,6);
 assert.equal(acquireAdvancementFeat(past.character,{slotIndex:pastSlot,sourceId:pastSource,extra:untrainedSkill+' | Warfare Lore'}).ok,false);
}

import {ancestralParagonSource,adoptedAncestrySource,adoptedFeatAccess} from '../src/lib/generalAncestryAccess';
const paragonOptions=(pc:Parameters<typeof advancementParameterOptions>[0])=>advancementParameterOptions(pc,lookupCompendiumFeat('Ancestral Paragon')!)?.options??[];
import {checkFeatEligibility,contextFromCharacter} from '../src/lib/rulesFilter';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
const goblinParagon={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Goblin',heritageName:'Razortooth Goblin',selectedFeats:[],attachCompanion:false}),level:3};
const generalSlot=advancementFeatSlots('Fighter',3)!.findIndex(s=>s.kind==='general');
assert.ok(paragonOptions(goblinParagon).includes('Goblin Song'));
const paragon=acquireAdvancementFeat(goblinParagon,{slotIndex:generalSlot,sourceId:ancestralParagonSource,extra:'Goblin Song'});
assert.ok(paragon.ok,paragon.ok?'':paragon.reason);
if(paragon.ok){
 const granted=paragon.character.feats.find(f=>f.publishedFeatSourceId==='feats:QZb0Utg0WFPf2Qg0');
 assert.equal(granted?.slot,'Ancestral Paragon grant');
 assert.equal(granted?.level,3);
 assert.equal(paragon.character.feats.filter(f=>f.slot===paragon.record.slot).length,1);
 assert.deepEqual(paragonOptions(paragon.character),[]);
}
assert.equal(acquireAdvancementFeat(goblinParagon,{slotIndex:generalSlot,sourceId:ancestralParagonSource,extra:'Catfolk Dance'}).ok,false);
const humanAdopt={...staged,level:3};
const adoption=acquireAdvancementFeat(humanAdopt,{slotIndex:generalSlot,sourceId:adoptedAncestrySource,extra:'Goblin'});
assert.ok(adoption.ok,adoption.ok?'':adoption.reason);
if(adoption.ok){
 assert.equal(adoptedFeatAccess(adoption.character.feats,3,'feats:QZb0Utg0WFPf2Qg0',['goblin']),true);
 assert.equal(adoptedFeatAccess(adoption.character.feats,3,'feats:UwH0sGIthv8kiPUt',['goblin']),false);
 const song=lookupCompendiumFeat('Goblin Song')!;
 assert.equal(checkFeatEligibility(song,contextFromCharacter(adoption.character),{slotLevel:1}).status,'ok');
 assert.equal(checkFeatEligibility(song,contextFromCharacter(humanAdopt),{slotLevel:1}).status,'blocked');
}

import {mergeAncestryLores as mergeInsightLores} from '../src/lib/ancestryAcquisition';
const insightRoot=sourceFeat('Ancestral Insight');
assert.equal(insightRoot.publishedFeatSourceId,'feats:n7JXquVGxQOfrCsf');
assert.deepEqual(mergeInsightLores([],[insightRoot],1,2),[
 {name:'Alghollthu Lore',profRank:2,modifier:5},
 {name:'Azlanti Lore',profRank:2,modifier:5},
]);
assert.equal(mergeInsightLores([],[insightRoot],5,2).every(l=>l.profRank===2),true);
assert.deepEqual(mergeInsightLores([],[{...insightRoot,slot:undefined}],1,2),[]);
assert.equal(mergeInsightLores([{name:'Azlanti Lore',profRank:4,modifier:11}],[insightRoot],5,2).find(l=>l.name==='Azlanti Lore')?.profRank,4);

import {advancementParameterOptions,validateAdvancementParameter,applyAdvancementParameter} from '../src/lib/advancementFeatParameters';
const learnSource=lookupCompendiumFeat('Learn by Watching')!;
const learner={...staged,ancestry:'Awakened Animal',heritage:'Other',feats:[],skills:{...staged.skills,medicine:{modifier:0,profRank:0 as const}}};
assert.deepEqual(advancementParameterOptions(learner,learnSource)?.options,['crafting','medicine','performance']);
assert.equal(validateAdvancementParameter(learner,learnSource,'stealth').ok,false);
assert.equal(validateAdvancementParameter(learner,learnSource,undefined).ok,false);
assert.equal(validateAdvancementParameter(learner,learnSource,'medicine').ok,true);
const learnRoot={...classifyImportedFeat('Learn by Watching','Ancestry',5),slot:'Ancestry Feat 5',extra:'medicine'};
const acquiredLearner=applyAdvancementParameter({...learner,feats:[learnRoot]},learnSource,learnRoot);
assert.equal(acquiredLearner?.skills.medicine.profRank,2);
assert.equal(acquiredLearner?.skills.medicine.modifier,learner.level+2);
assert.equal(applyAdvancementParameter({...learner,ancestry:'Human',feats:[learnRoot]},learnSource,learnRoot),undefined);

for(const [name,ancestry,heritage,skill] of [['Vandal','Goblin','Other','thievery'],['Transposable Compliance','Fleshwarp','Other','medicine'],["Shoki's Argument",'Human','Duskwalker','diplomacy']] as const){
 const source=lookupCompendiumFeat(name);assert.ok(source);
 const pc={...staged,ancestry,heritage,skills:{...staged.skills,[skill]:{profRank:0 as const,modifier:0},stealth:{profRank:0 as const,modifier:0}}};
 assert.deepEqual(advancementParameterOptions(pc,source)?.options,[skill],name);
 const record={...classifyImportedFeat(name,'Ancestry',5,skill),slot:'Ancestry Feat 5'};
 const trained=applyAdvancementParameter({...pc,feats:[...pc.feats,record]},source,record);
 assert.equal(trained?.skills[skill].profRank,2,name);
 assert.equal(trained?.skills[skill].modifier,7,name);
 const already={...pc,skills:{...pc.skills,[skill]:{profRank:2 as const,modifier:7}}};
 assert.ok(advancementParameterOptions(already,source)?.options.includes('stealth'),name);
 assert.ok(!advancementParameterOptions(already,source)?.options.includes(skill),name);
 const replacement={...record,extra:'stealth'};
 assert.equal(applyAdvancementParameter({...already,feats:[...already.feats,replacement]},source,replacement)?.skills.stealth.profRank,2,name);
}
