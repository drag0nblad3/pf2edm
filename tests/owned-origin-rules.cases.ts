import assert from 'node:assert/strict';
import {chosenClassFeatures,originIds} from '../src/lib/rules/imports/ownedOriginRules';
import {ownedCheckModifiers} from '../src/lib/rules/imports/ownedCheckRules';
import {ownedOriginResistances} from '../src/lib/rules/imports/ownedDefenseRules';
import {ownedStrikeDamageModifiers,ownedStrikeFacts} from '../src/lib/rules/imports/ownedStrikeRules';
import {criticalSpecializationActive} from '../src/lib/rules/integration/criticalSpecialization';
import {projectPacketDefenses} from '../src/lib/packetDefenseProjection';
import {resolveCombatPerceptionCheck,resolveCombatPerceptionDC,resolveCombatSkillCheck,resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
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
console.log('Owned origin rules passed.');
