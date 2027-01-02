import {ignoresAncestryTerrain} from '../src/lib/ancestryFeatEffects';
import assert from 'node:assert/strict';
import {chosenClassFeatures,originIds} from '../src/lib/rules/imports/ownedOriginRules';
import {ownedCheckModifiers} from '../src/lib/rules/imports/ownedCheckRules';
import {ownedOriginResistances} from '../src/lib/rules/imports/ownedDefenseRules';
import {ownedStrikeDamageModifiers,ownedStrikeFacts} from '../src/lib/rules/imports/ownedStrikeRules';
import {criticalSpecializationActive} from '../src/lib/rules/integration/criticalSpecialization';
import {projectPacketDefenses} from '../src/lib/packetDefenseProjection';
import {resolveCombatPerceptionCheck,resolveCombatPerceptionDC,resolveCombatSkillCheck,resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import {ownedRuleSpeed} from '../src/lib/rules/imports/ownedSpeedRules';
import {ownedSkillDegree} from '../src/lib/rules/imports/ownedCheckRules';
import {heritageChoice} from '../src/lib/heritageChoices';
import {resolveVersatileChoices} from '../src/lib/versatileHeritageChoices';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {ancestryCreationChoices,ancestryCreationNext,ancestryLevelUpNext,applyAncestryLevelUp} from '../src/lib/ancestryLevelUp';
import {calculateStatistics} from '../src/lib/characterStatistics';
import {heritageCantripOptions,characterAncestryResistances,realignCantrip,realignedCantrip} from '../src/lib/ancestryHeritageRules';
import {multilingualAllowance} from '../src/lib/ancestryFeatSlots';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {skilledHumanAdvance} from '../src/lib/campaigns/levelAdvancementDraft';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';

const feat=(id:string,name:string,level:number)=>({id,publishedFeatSourceId:id,name,level,actions:'passive' as const});
const pc=(o:Record<string,unknown>)=>({id:'pc',sourceCharacterId:'pc',name:'Hero',side:'pc',className:'Fighter',level:5,feats:[],conditions:[],weapons:[],traits:[],
 skills:{athletics:10,diplomacy:10},skillRanks:{athletics:4,diplomacy:4},perception:5,saves:{fortitude:10,reflex:10,will:10},playerAttributes:{con:3},...o}) as unknown as Combatant;
const weapon=(o:Partial<WeaponAttack>)=>({id:'w',name:'Longsword',group:'Sword',weaponCategory:'martial',traits:[],damageDie:8,damageDice:1,damageType:'slashing',isRanged:false,...o}) as WeaponAttack;

// an ancestry feature nobody lists as a feat plays, and only for that ancestry.
{
 const shoony=pc({playerAncestry:'Shoony',playerHeritage:'Paddler Shoony'}),human=pc({playerAncestry:'Human',playerHeritage:'Skilled Human'});
 const save=(c:Combatant,trait:string)=>resolveRolledEffectSave(c,'fortitude',5,20,[trait]).degree;
 assert.deepEqual([save(shoony,'olfactory'),save(shoony,'fire'),save(human,'olfactory')],['success','failure','failure']);
 const android=pc({playerAncestry:'Android',playerHeritage:'Warrior Android'});
 assert.equal(resolveCombatSkillCheck(android,'diplomacy').total,9);
 assert.equal(resolveCombatSkillCheck(android,'athletics').total,10);
 assert.equal(ownedStrikeFacts(pc({playerAncestry:'Sprite',playerHeritage:'Pixie'}),weapon({})).magical,true);
 assert.deepEqual(projectPacketDefenses(pc({playerAncestry:'Poppet',playerHeritage:'Stuffed Poppet',level:9})).weaknesses,[{type:'fire',value:3}]);
}
// Observant Halfling raises the Perception DC and not the check.
{
 const halfling=pc({playerAncestry:'Halfling',playerHeritage:'Observant Halfling'});
 assert.deepEqual([resolveCombatPerceptionDC(halfling).dc,resolveCombatPerceptionCheck(halfling).total],[16,5]);
}
// a heritage's bonus against some creatures, and a heritage another feat gives.
{
 const drake=pc({playerAncestry:'Dragonet',playerHeritage:'House Drake'}),jaws=weapon({name:'Jaws',weaponCategory:'unarmed',traits:['unarmed'],group:'Brawling' as WeaponAttack['group']});
 const more=(w:WeaponAttack,traits:string[])=>ownedStrikeDamageModifiers(drake,w,traits).reduce((n,m)=>n+m.value,0);
 assert.deepEqual([more(jaws,['fiend']),more(jaws,['fey']),more(weapon({}),['fiend'])],[1,0,0]);
 assert.deepEqual(ownedStrikeFacts(drake,jaws).materials,['silver']);
}
// class options come from the sheet's own labels, with what they grant.
{
 assert.deepEqual(chosenClassFeatures({id:'x',className:'Barbarian',level:9,playerSubclass:'Dragon Instinct (Cinder)'}),['class-features:VDot7CDcXElxmkkz']);
 assert.deepEqual(chosenClassFeatures({id:'x',className:'Barbarian',level:9,playerSubclass:'No Such Instinct'}),[]);
 assert.ok(originIds({id:'x',className:'Cleric',level:7,playerSubclass:'Warpriest'}).includes('class-features:Zp81uTBItG1xlH4O'));
 assert.ok(!originIds({id:'x',className:'Cleric',level:6,playerSubclass:'Warpriest'}).includes('class-features:Zp81uTBItG1xlH4O'));
}
// Raging Resistance: from level 9, only while raging, of the instinct's types.
{
 const barbarian=(playerSubclass:string,level=9,raging=true)=>pc({className:'Barbarian',level,playerSubclass,conditions:raging?[{name:'Raging'}]:[]});
 const types=(c:Combatant)=>projectPacketDefenses(c).resistances.map(r=>r.type+' '+r.value).sort();
 assert.deepEqual(types(barbarian('Animal Instinct')),['piercing 6','slashing 6']);
 assert.deepEqual(types(barbarian('Animal Instinct',8)),[]);
 assert.deepEqual(types(barbarian('Animal Instinct',9,false)),[]);
 assert.deepEqual(types(barbarian('Dragon Instinct (Cinder)')),['fire 6','piercing 6']);
 assert.deepEqual(types(barbarian('Dragon Instinct')),[],'a dragon nobody chose is never guessed');
 assert.deepEqual(types(barbarian('Elemental Instinct (water, cold)')),['bludgeoning 6','cold 6']);
 assert.deepEqual(ownedOriginResistances(barbarian('Spirit Instinct'),['undead'],['cold']),[{type:'cold',value:6}]);
 assert.deepEqual(ownedOriginResistances(barbarian('Spirit Instinct'),['human'],['cold']),[]);
}
// critical specialization from any feat whose rule names this weapon and rank.
{
 const lion=(feats:unknown[])=>pc({level:8,feats}),scythe=weapon({name:'Lion Scythe'});
 const active=(c:Combatant,w:WeaponAttack)=>criticalSpecializationActive(c,w);
 const fury=lion([feat('feats:d81PT3w97SkyAiXQ',"Lion's Fury",8)]);
 assert.deepEqual([active(fury,scythe),active(fury,weapon({})),active(lion([]),scythe)],[true,false,false]);
 const aquatic=lion([feat('feats:49u5KaKLi0v1WkEh','Aquatic Elf Warrior',1)]);
 assert.equal(active(aquatic,weapon({name:'Trident',group:'Spear' as WeaponAttack['group']})),false,'its printed text gives none');
 const priest=(level:number,deity:string)=>pc({className:'Cleric',level,playerSubclass:'Warpriest',playerSpecials:['Deity: '+deity]});
 assert.deepEqual([active(priest(7,'Iomedae'),weapon({})),active(priest(6,'Iomedae'),weapon({})),active(priest(7,'Sarenrae'),weapon({}))],[true,false,false]);
}
// an undead creature is a known fact when its traits are; a trait nobody stated is not.
{
 const mind=pc({feats:[feat('feats:0Bm4WMi9u0EOHbkp','Resilient Mind',2)]});
 const bonus=(originTraits?:string[])=>ownedCheckModifiers(mind,{kind:'save',statistic:'will',effectTraits:['mental'],originTraits}).map(m=>m.value);
 assert.deepEqual([bonus(['undead']),bonus(['fey']),bonus()],[[2],[1],[]]);
}
// initiative: Battlefield Surveyor with Perception only, Ant Kholo with Deception only.
{
 const rolls=(c:Combatant)=>(['perception','deception'] as const).map(statistic=>ownedCheckModifiers(c,{kind:statistic==='perception'?'perception':'skill',statistic,initiative:true}).reduce((n,m)=>n+m.value,0));
 assert.deepEqual([rolls(pc({level:7})),rolls(pc({level:6})),rolls(pc({playerAncestry:'Kholo',playerHeritage:'Ant Kholo'}))],[[2,0],[0,0],[0,1]]);
}
// the answer to a heritage's choice, built through the character builder, plays; no answer plays nothing.
{
 const build=(ancestryName:string,heritageName:string,answer?:string,more:Record<string,unknown>={})=>{
  const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),ancestryName,heritageName,versatileChoices:answer?{heritage:answer}:undefined,attachCompanion:false,...more});
  return {sheet,actor:pc({level:5,feats:sheet.feats,playerAncestry:sheet.ancestry,playerHeritage:sheet.heritage,speedFt:sheet.speedFt,
   versatileChoices:resolveVersatileChoices(sheet.heritage,sheet.feats,sheet.versatileChoices).choices})};
 };
 const defenses=(c:Combatant)=>{const d=projectPacketDefenses(c);return [...d.resistances.map(r=>'-'+r.type+r.value),...d.weaknesses.map(r=>'+'+r.type+r.value)];};
 assert.deepEqual([defenses(build('Kobold','Elementheart Kobold','sonic').actor),defenses(build('Kobold','Elementheart Kobold').actor),defenses(build('Kobold','Elementheart Kobold','void').actor)],[['-sonic2'],[],[]]);
 assert.deepEqual(defenses(build('Fetchling','Deep Fetchling','void').actor),['-void2']);
 assert.deepEqual(defenses(build('Poppet','Tsukumogami Poppet','cold').actor),['+cold1']);
 assert.deepEqual(defenses(build('Poppet','Tsukumogami Poppet','fire').actor),['+fire1']);
 const climber=build('Gnome','Kijimuna Gnome','climb'),swimmer=build('Gnome','Kijimuna Gnome','swim');
 assert.deepEqual([climber,swimmer].map(({sheet,actor})=>[sheet.feats.some(f=>f.name==='Combat Climber'),ownedSkillDegree(actor,'athletics','climb','success'),ownedRuleSpeed(actor,'swim')]),[[true,'criticalSuccess',undefined],[false,'success',15]]);
 const whale=build('Awakened Animal','Swimming Animal','aquatic'),seal=build('Awakened Animal','Swimming Animal','water-dwelling');
 assert.deepEqual([whale,seal].map(({sheet,actor})=>[sheet.speedFt,sheet.ancestryTraits!.includes('aquatic'),ownedRuleSpeed(actor,'swim')]),[[5,true,30],[20,false,20]]);
 const attacks=(answer?:string)=>build('Skeleton','Monstrous Skeleton',answer).sheet.weapons.filter(w=>w.id.startsWith('ancestry-heritage-')).map(w=>[w.name,w.damageDie,w.damageType].join(' '));
 assert.deepEqual([attacks('horn'),attacks()],[['Horn 6 piercing'],[]]);
 const granted=(a:string,h:string,answer?:string)=>build(a,h,answer).sheet.feats.filter(f=>f.slot==='Heritage grant').map(f=>f.name+' '+f.category);
 assert.deepEqual(granted('Tanuki','Steadfast Tanuki','Teakettle Form'),['Teakettle Form Ancestry']);
 assert.deepEqual(granted('Vishkanya','Old-Blood Vishkanya','Streetwise'),['Streetwise Feature']);
 assert.deepEqual([granted('Kashrishi','Nascent','Puncturing Horn'),granted('Kashrishi','Nascent','Tough Skin'),granted('Kashrishi','Nascent')],[['Puncturing Horn Ancestry'],[],[]]);
 assert.equal(heritageChoice('Human','Versatile Human'),undefined);
 // a skill: expert at level 5 for Ancient Ash, trained for Waning Moon Sarangay and only from its list.
 const rank=(a:string,h:string,heritageSkillChoice:string,skill=heritageSkillChoice,level=5)=>build(a,h,undefined,{heritageSkillChoice,trainedSkills:[],level}).sheet.skills[skill as 'arcana'].profRank;
 assert.deepEqual([rank('Ghoran','Ancient Ash','arcana'),rank('Ghoran','Ancient Ash','arcana','arcana',4),rank('Sarangay','Waning Moon Sarangay','performance'),rank('Sarangay','Waning Moon Sarangay','arcana')],[4,2,2,0]);
 const ash=build('Ghoran','Ancient Ash',undefined,{heritageSkillChoice:'arcana',trainedSkills:[],level:4}).sheet;
 assert.equal(skilledHumanAdvance(ash,5),'arcana');
}
// the builder asks an ancestry feat's choice one part at a time, and the answers complete the character.
{
 const cases:[string,string,string|undefined,string,string,string[]][]=[
  ['Clan Lore','feats:AJHMnoK9Xp1DTj4g',undefined,'Dwarf','Fighter',[]],['Dualborn','feats:mmYAiK3x0UMcgiNv','Suli','Human','Fighter',['fire','air']],
  ['Samsaran Weapon Memory','feats:5dOAR7OypjgUTz07',undefined,'Samsaran','Fighter',[]],['Free Heart','feats:hTdf9tpuImptkZLM',undefined,'Elf','Fighter',[]],
  ['Native Waters','feats:AAYN41WtyMZaLV1N','Undine','Human','Fighter',['salt']],['Natural Mutagen','feats:UBAARc8Zo3Gzfhul',undefined,'Yaoguai','Fighter',[]],
  ['Adapted Cantrip','feats:X9tKWtQrAcmn26Nv',undefined,'Human','Wizard',['divine','Guidance']],['Adapted Cantrip','feats:X9tKWtQrAcmn26Nv',undefined,'Human','Sorcerer',['divine','Guidance']],
 ];
 for(const [name,id,heritageName,ancestryName,className,wanted] of cases){
  const base={...createRecommendedDraft(className,1),ancestryName,selectedFeats:[name],attachCompanion:false,...(heritageName?{heritageName}:{})};
  let sheet=buildCharacterSheetFromDraft(base);
  const before=sheet,open=()=>resolveVersatileChoices('',sheet.feats,sheet.versatileChoices).issues.length;
  assert.equal(open()>0||name==='Dualborn',true,name+' waits for an answer');
  const answers:string[]=[];
  for(let next;(next=ancestryCreationNext(sheet,id,answers));){
   assert.ok(next.length,name);
   answers.push(wanted[answers.length]??next[0]);
   sheet=buildCharacterSheetFromDraft({...base,versatileChoices:ancestryCreationChoices(sheet,id,answers)});
  }
  assert.ok(answers.length&&!open(),name);
  if(name==='Adapted Cantrip'){
   const cantrips=(s:typeof sheet)=>s.spellcasters.find(c=>c.castingSource==='class')!.spells.filter(x=>x.isCantrip).map(x=>x.name);
   assert.ok(cantrips(sheet).includes('Guidance'));
   // A repertoire gives up the named cantrip; a prepared caster only gains one.
   assert.deepEqual([answers.length,cantrips(sheet).length-cantrips(before).length],className==='Sorcerer'?[3,0]:[2,1]);
   if(className==='Sorcerer')assert.ok(!cantrips(sheet).includes(answers[2]));
  }
 }
}

// Heritages and level 5 feats that change the sheet itself, at creation.
{
 const make=(className:string,level:number,ancestryName:string,heritageName:string,selectedFeats:string[]=[],versatileChoices?:Record<string,unknown>,more:object={})=>
  buildCharacterSheetFromDraft({...createRecommendedDraft(className,level),ancestryName,heritageName,selectedFeats,versatileChoices,attachCompanion:false,...more} as Parameters<typeof buildCharacterSheetFromDraft>[0]);
 const warden=(heritage?:string)=>make('Wizard',1,'Human','Warden Human (BB)',[],heritage?{heritage}:undefined),plain=warden();
 assert.equal(warden('hp').maxHp-plain.maxHp,4);
 assert.equal(warden('fortitude').saves.fortitude-plain.saves.fortitude,2);
 assert.deepEqual([plain,warden('armor')].map(s=>s.sheetDetails!.proficiencies!.armor!.medium),[0,2]);
 assert.equal(calculateStatistics(warden('hp'))!.maxHp,warden('hp').maxHp);
 const gifts=(className:string)=>make(className,1,'Human','Ambitious Human').feats.filter(f=>f.slot==='Heritage grant').map(f=>f.name);
 assert.deepEqual([gifts('Barbarian'),gifts('Bard'),gifts('Monk'),gifts('Fighter')],[['Fleet','Raging Intimidation'],['Fleet','Well-Versed'],['Fleet','Toughness'],['Fleet']]);
 assert.equal(make('Fighter',1,'Human','Ambitious Human').speedFt,30);
 // Its Cantrip Expansion fills a level 1 repertoire with seven cantrips instead of five.
 const cantripsOf=(heritage:string)=>{const names=heritageCantripOptions('arcane').map(x=>x.n).slice(0,9);return make('Sorcerer',1,'Human',heritage,[],undefined,{selectedCantrips:names}).spellcasters.find(c=>c.castingSource==='class')!.spells.filter(x=>x.isCantrip).length;};
 assert.deepEqual([cantripsOf('Ambitious Human'),cantripsOf('Skilled Human')],[7,5]);

 const chosen=(lamashtuHeritage?:string)=>make('Fighter',5,'Goblin','Snow Goblin',['Goblin Lore','Chosen of Lamashtu'],lamashtuHeritage?{lamashtuHeritage}:undefined),alone=chosen();
 assert.equal(chosen('Unbreakable Goblin').maxHp-alone.maxHp,4);
 assert.ok(chosen('Razortooth Goblin').weapons.some(w=>w.name==='Jaws')&&!alone.weapons.some(w=>w.name==='Jaws'));
 assert.ok(chosen('Dokkaebi Goblin').spellcasters.some(c=>c.spells.some(s=>s.name==='Figment')));
 assert.deepEqual(characterAncestryResistances(chosen('Charhide Goblin')).map(r=>r.type).sort(),['cold','fire']);
 assert.ok(resolveVersatileChoices('Snow Goblin',alone.feats,{lamashtuHeritage:'Snow Goblin'}).issues.length,'not the heritage it already has');

 const adaptable=make('Fighter',5,'Halfling','Gutsy Halfling',['Halfling Lore','Cultural Adaptability'],{culturalFeat:{ancestry:'Dwarf',feat:'Dwarven Lore'}});
 assert.ok(adaptable.feats.some(f=>f.name==='Adopted Ancestry'&&f.extra==='Dwarf')&&adaptable.lores.some(l=>l.name==='Dwarf Lore')&&adaptable.skills.religion.profRank>=2);
 const adept=make('Wizard',5,'Human','Skilled Human',['Adapted Cantrip','Adaptive Adept'],{adaptedCantrip:{tradition:'divine',spell:'Divine Lance'},adaptiveAdept:'Bless'});
 assert.equal(adept.spellcasters.find(c=>c.castingSource==='class')!.spells.find(s=>s.name==='Bless')?.tradition,'arcane');
 const tattoo=make('Fighter',5,'Human','Skilled Human',['Arcane Tattoos','Ornate Tattoo'],undefined,{ancestryMagicChoices:{'Arcane Tattoos':'Shield','Ornate Tattoo':'Force Barrage'}});
 assert.equal(tattoo.spellcasters.find(c=>c.name==='Ornate Tattoo (Innate)')?.spells[0].innateUsesPerDay,1);
 assert.equal(multilingualAllowance([{...classifyImportedFeat('Multilingual','Skill',2),slot:'Skill Feat 2'}],2,2,'Nomadic Halfling'),3);
}
// The same feats when picked at level-up.
{
 const take=(className:string,ancestryName:string,heritageName:string,first:string[],name:string,wanted:string[],vc?:Record<string,unknown>)=>{
  const pc=buildCharacterSheetFromDraft({...createRecommendedDraft(className,5),ancestryName,heritageName,selectedFeats:first,versatileChoices:vc,attachCompanion:false} as Parameters<typeof buildCharacterSheetFromDraft>[0]);
  const feat=lookupCompendiumFeat(name)!,record={...classifyImportedFeat(name,'Ancestry',5),slot:'Ancestry Feat 5'},answers:string[]=[];
  for(let next;(next=ancestryLevelUpNext(pc,feat,answers));){assert.ok(next.length,name+' '+answers.join());const want=wanted[answers.length];assert.ok(!want||next.includes(want),name+': '+want);answers.push(want??next[0]);}
  const after=applyAncestryLevelUp({...pc,feats:[...pc.feats,record]},feat,record,answers);
  assert.ok(after,name);
  return {pc,after:after!,answers};
 };
 const toothy=take('Fighter','Goblin','Snow Goblin',['Goblin Lore'],'Chosen of Lamashtu',['Razortooth Goblin']);
 assert.equal(toothy.after.weapons.length-toothy.pc.weapons.length,1);
 assert.equal(calculateStatistics(take('Fighter','Goblin','Snow Goblin',['Goblin Lore'],'Chosen of Lamashtu',['Unbreakable Goblin']).after)!.maxHp!-calculateStatistics(toothy.pc)!.maxHp!,4);
 const cultured=take('Fighter','Halfling','Gutsy Halfling',['Halfling Lore'],'Cultural Adaptability',['Orc','Orc Lore']);
 assert.ok(cultured.after.lores.some(l=>l.name==='Orc Lore')&&cultured.after.feats.some(f=>f.name==='Orc Lore'&&f.category==='Ancestry'));
 const spelled=take('Wizard','Human','Skilled Human',['Adapted Cantrip'],'Adaptive Adept',['Bless'],{adaptedCantrip:{tradition:'divine',spell:'Divine Lance'}});
 assert.ok(spelled.after.spellcasters.some(c=>c.castingSource==='class'&&c.spells.some(s=>s.name==='Bless')));
 const inked=take('Fighter','Human','Skilled Human',['Arcane Tattoos'],'Ornate Tattoo',['Force Barrage']);
 assert.ok(inked.after.spellcasters.some(c=>c.name==='Ornate Tattoo (Innate)'));
 const acid=take('Fighter','Kobold','Dragonscaled Kobold',['Kobold Lore'],"Benefactor's Strike",[]);
 assert.ok(acid.after.versatileChoices?.koboldBreathBenefactor?.damageType);
}
// A Fey-Touched Gnome changes the cantrip once a day.
{
 const gnome=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),ancestryName:'Gnome',heritageName:'Fey-Touched Gnome',heritageMagic:{cantrip:'Ignition'},attachCompanion:false}),fey=realignedCantrip(gnome)!;
 assert.ok(fey.current==='Ignition'&&fey.options.includes('Frostbite')&&!fey.options.includes('Fireball'));
 const caster=gnome.spellcasters[fey.casterIndex],changed=realignCantrip(caster,'Frostbite',gnome.level);
 assert.deepEqual([changed.spells.map(s=>s.name),changed.spells[0].tradition,realignCantrip(caster,'Fireball',3)===caster],[['Frostbite'],caster.spells[0].tradition,true]);
 assert.equal(realignedCantrip({...gnome,heritage:'Umbral Gnome'}),undefined);
}
// Heritages that give a terrain skill feat: two terrains are printed, one is chosen.
{
 const gift=(ancestryName:string,heritageName:string,heritage?:string)=>buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName,heritageName,selectedFeats:[],attachCompanion:false,...(heritage?{versatileChoices:{heritage}}:{})});
 const terrain=(sheet:ReturnType<typeof gift>)=>sheet.feats.filter(f=>f.name.startsWith('Terrain')).map(f=>[f.name,f.category,f.publishedFeatSourceId]);
 assert.deepEqual(terrain(gift('Orc','Deep Orc')),[['Terrain Expertise (underground)','Skill','feats:4tTkRyOQ0VuRBac3']]);
 assert.deepEqual(terrain(gift('Minotaur','Stalker Minotaur')),[['Terrain Stalker (rubble)','Skill','feats:beyw5bdA5hkQbmaG']]);
 const roaming=gift('Minotaur','Roaming Minotaur','mountain');
 assert.deepEqual(terrain(roaming),[['Terrain Expertise (mountain)','Skill','feats:4tTkRyOQ0VuRBac3']]);
 const walker={side:'pc',sourceCharacterId:'a',playerAncestry:'Minotaur',playerHeritage:'Roaming Minotaur',level:1,feats:roaming.feats} as unknown as Parameters<typeof ignoresAncestryTerrain>[0];
 const on=(naturalTerrain:string|undefined,ancestryTerrainCause='stone',actor=walker)=>ignoresAncestryTerrain(actor,{x:0,y:0,terrain:'difficult',naturalTerrain,ancestryTerrainCause} as never);
 assert.deepEqual([on('mountain'),on('forest'),on(undefined),on('mountain','snow'),on('mountain','stone',{...walker,playerHeritage:'Stalker Minotaur'})],[true,false,false,false,false]);
}
console.log('Owned origin rules passed.');
