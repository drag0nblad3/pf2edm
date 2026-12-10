import './skill-demoralize-contributions.cases';
import assert from 'node:assert/strict';
import type {ImportedFeat,WeaponGroup,AttributeKey} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/compendium/characterRules';
import {ancestryLoreGrants,ancestryTrainingPlan,ancestryFeatBonusGrants,nativeFamiliarCategory,ancestryFeatWeapons,ownsAncestryFeat,stepDamageDie,verySneakyMaxDistance,ignoresAncestryTerrain,burnItAlchemicalFireBonus} from '../src/lib/ancestryFeatEffects';
const feat=(name:string):ImportedFeat=>({...classifyImportedFeat(name,'Ancestry',1),slot:'Ancestry Feat 1'});
for(const [name,lore,first,second] of [["Dwarven Lore","Dwarf Lore","crafting","religion"],["Elven Lore","Elf Lore","arcana","nature"],["Goblin Lore","Goblin Lore","nature","stealth"],["Halfling Lore","Halfling Lore","acrobatics","stealth"],["Orc Lore","Orc Lore","athletics","survival"],["Catfolk Lore","Catfolk Lore","acrobatics","survival"],["Kobold Lore","Kobold Lore","stealth","thievery"],["Leshy Lore","Leshy Lore","nature","stealth"]] as const){
 const owned=[feat(name)];
 for(const [level,rank] of [[1,2],[3,4],[7,6],[15,8]] as const){
  const grant=ancestryLoreGrants(owned,level,2)[0];
  assert.equal(grant.name,lore);assert.equal(grant.profRank,rank);assert.equal(grant.modifier,level+rank+2);
 }
 const training=ancestryTrainingPlan([first],[],owned);
 assert.ok(training.locked.has(first));assert.ok(training.locked.has(second));assert.equal(training.replacements,1);
 assert.equal(ancestryLoreGrants([{...owned[0],slot:undefined}],1,0).length,0);
}
for(const [name,trait,weapon] of [["Elven Weapon Familiarity","elf","rapier"],["Dwarven Weapon Familiarity","dwarf","warhammer"],["Gnome Weapon Familiarity","gnome","glaive"],["Goblin Weapon Familiarity","goblin","dogslicer"],["Halfling Weapon Familiarity","halfling","shortsword"],["Orc Weapon Familiarity","orc","greataxe"],["Catfolk Weapon Familiarity","catfolk","kama"],["Kobold Weapon Familiarity","kobold","pick"]] as const){
 const owned=[feat(name)];
 const tagged={name:weapon,category:'martial' as const,group:'sword' as WeaponGroup,traits:[trait]};
 assert.equal(nativeFamiliarCategory(tagged,owned),'simple');
 assert.equal(nativeFamiliarCategory({...tagged,category:'advanced'},owned),'martial');
 assert.equal(nativeFamiliarCategory({...tagged,name:'Unrelated',traits:[]},owned),'martial');
 assert.equal(nativeFamiliarCategory(tagged,[]),'martial');
}
const mods:Record<AttributeKey,number>={str:3,dex:4,con:2,int:0,wis:0,cha:0};
for(const [name,die,damageType] of [['Tusks (Orc)',6,'piercing'],['Saber Teeth',6,'piercing'],['Seedpod',4,'bludgeoning']] as const){
 const [attack]=ancestryFeatWeapons([feat(name)],1,mods,2,0);
 assert.ok(attack);assert.equal(attack.damageDie,die);assert.equal(attack.damageType,damageType);assert.equal(attack.handsRequired,0);
 assert.equal(ancestryFeatWeapons([],1,mods,2,0).length,0);
}
const stone=feat("Stonemason's Eye");
const duplicate=ancestryTrainingPlan(['crafting'],[],[stone]);
assert.equal(duplicate.replacements,0);
assert.deepEqual(ancestryFeatBonusGrants([stone],duplicate.fallbackFeats),[{name:'Specialty Crafting',category:'Skill',sourceFeat:"Stonemason's Eye",extra:'Stonemasonry'}]);
const traveler=feat('Well-Met Traveler');
assert.equal(ancestryTrainingPlan(['diplomacy'],[],[traveler]).replacements,1);
assert.equal(ancestryFeatBonusGrants([traveler])[0]?.name,'Hobnobber');
assert.equal(ancestryFeatBonusGrants([{...traveler,slot:undefined}]).length,0);
const goblin={side:'pc' as const,sourceCharacterId:'g',playerAncestry:'Goblin',playerHeritage:'Charhide Goblin',level:1,feats:[feat('Very Sneaky'),feat('Burn It!')]};
assert.equal(ownsAncestryFeat(goblin,'goblin','Very Sneaky'),true);
assert.equal(ownsAncestryFeat({...goblin,side:'enemy'},'goblin','Very Sneaky'),false);
assert.equal(ownsAncestryFeat({...goblin,level:0},'goblin','Very Sneaky'),false);
assert.equal(ownsAncestryFeat({...goblin,masterCombatantId:'owner'},'goblin','Very Sneaky'),false);
assert.equal(verySneakyMaxDistance(goblin,25),15);
assert.equal(verySneakyMaxDistance({...goblin,feats:[]},25),10);
assert.equal(verySneakyMaxDistance(goblin,5),5);
assert.equal(stepDamageDie(12,1),12);assert.equal(stepDamageDie(4,-1),4);
const dwarf={...goblin,playerAncestry:'Dwarf',playerHeritage:'Rock Dwarf',feats:[feat('Rock Runner')]};
assert.equal(ignoresAncestryTerrain(dwarf,{x:0,y:0,terrain:'difficult',ancestryTerrainCause:'stone'}),true);
assert.equal(ignoresAncestryTerrain(dwarf,{x:0,y:0,terrain:'difficult',naturalTerrain:'mountain'}),false);
assert.equal(ignoresAncestryTerrain(dwarf,{x:0,y:0,terrain:'greater_difficult',ancestryTerrainCause:'stone'}),false);
const bomb={damageType:'fire',traits:['alchemical']};
assert.equal(burnItAlchemicalFireBonus(goblin,bomb,8),2);
assert.equal(burnItAlchemicalFireBonus(goblin,bomb),1);
assert.equal(burnItAlchemicalFireBonus(goblin,{...bomb,traits:[]},8),0);
console.log('Ancestry passive cohort: training, Lore, familiarity, natural attacks, ownership and terrain boundaries passed');
