import assert from 'node:assert/strict';
import type { Combatant, WeaponAttack } from '../src/types/pf2e';
import { resolveContextualFeatCheck } from '../src/lib/rules/imports/runtimeModifiers';
import { inheritedEffectSaveModifiers } from '../src/lib/rules/imports/inheritedCheckEffects';
import { resolveEffectSave,getEffectiveSave } from '../src/lib/combatEngine';
const pc={id:'hero',side:'pc',saves:{fortitude:7,reflex:6,will:5},conditions:[],feats:[]} as unknown as Combatant;
// The production acquisition boundary preserves source ID. Renaming an owned
 // feat is harmless; matching its display name alone is not ownership.
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';
import { getEffectiveAC,getEffectiveAttackBonus } from '../src/lib/rules/combat/statistics';
import { RuleRegistry } from '../src/lib/rules/core/ruleRegistry';
import ownedCatalog from '../src/data/compendium/runtime-owned-statistic-rules.json';
import { collectFeatModifiers,ownedAttackTargetOffGuard } from '../src/lib/rules/imports/runtimeModifiers';
const ownedWell=classifyImportedFeat('Well-Versed','Class',1);
const ownedDread=classifyImportedFeat('Dread Striker','Class',4);
const ownedRage=classifyImportedFeat('Barbarian Dedication','Archetype',2);
const waxed=classifyImportedFeat('Waxed Feathers','Ancestry',1);
assert.equal(ownedWell.publishedFeatSourceId,'feats:iX5HEqRImhKzfPR2');
assert.equal(ownedDread.publishedFeatSourceId,'feats:9SYnbjFgyucjhN5e');
assert.equal(ownedRage.publishedFeatSourceId,'feats:WVU0c8rgcpGSRqSi');
assert.equal(waxed.publishedFeatSourceId,'feats:BRGdj5leyVFRHEUM');
const ownedActor={...pc,level:5,feats:[{...ownedWell,name:'Renamed owned feat'},waxed]} as Combatant;
assert.equal(resolveEffectSave(ownedActor,'will',['auditory','sonic']).total,6);
assert.equal(resolveEffectSave(ownedActor,'will',['water']).total,6);
assert.equal(resolveEffectSave(ownedActor,'will',['fire']).total,5);
assert.equal(getEffectiveSave(ownedActor,'will'),5);
assert.equal(resolveEffectSave({...ownedActor,feats:[{...ownedWell,publishedFeatSourceId:undefined}]},'will',['sonic']).total,5);
assert.equal(resolveEffectSave({...ownedActor,feats:[{...ownedWell,publishedFeatSourceId:'feats:bogus'}]},'will',['sonic']).total,5);
assert.equal(resolveEffectSave({...ownedActor,feats:[ownedWell,{...ownedWell,id:'second-grant'}]},'will',['sonic']).total,6);
assert.equal(inheritedEffectSaveModifiers({...ownedActor,feats:[ownedWell,{...ownedWell,id:'second-grant'}]},'will',['sonic']).candidates.length,1);
assert.equal(resolveEffectSave(ownedActor,'will',['sonic','water'],[{source:'larger',type:'circumstance',value:2},{source:'status',type:'status',value:1}]).total,8);

const basicWeapon={id:'test-sword',name:'Sword',attackBonus:10,damageDice:1,damageDie:8,damageBonus:0,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as unknown as WeaponAttack;
const fighter={...ownedActor,name:'Attacker',className:'Rogue',x:0,y:0,zFt:0,weapons:[basicWeapon],attacksThisTurn:0,ac:15,conditions:[],feats:[ownedDread]} as Combatant;
const frightened={...fighter,id:'foe',name:'Foe',side:'enemy' as const,className:undefined,x:1,feats:[],conditions:[{name:'Frightened' as const,value:1}]};
const bare={...fighter,feats:[]};
const acAgainst=(attacker:Combatant,target:Combatant)=>getEffectiveAC(target,attacker,[attacker,target],new Map(),{ranged:false});
assert.equal(acAgainst(fighter,frightened).isOffGuard,true);
assert.equal(acAgainst(fighter,frightened).ac,acAgainst(bare,frightened).ac-2);
assert.equal(acAgainst(fighter,{...frightened,conditions:[]}).isOffGuard,false);
assert.equal(acAgainst({...fighter,feats:[{...ownedDread,publishedFeatSourceId:undefined}]},frightened).isOffGuard,false);
assert.equal(acAgainst({...fighter,feats:[ownedDread,{...ownedDread,id:'duplicate'}]},frightened).ac,acAgainst(fighter,frightened).ac);
assert.equal(ownedAttackTargetOffGuard(fighter,fighter.id,new Set(['frightened'])),false);
const rage={...fighter,className:'Fighter',feats:[ownedRage],conditions:[{name:'Raging' as const}]};
assert.equal(getEffectiveAC(rage,null,[rage],new Map()).ac,14);
assert.equal(getEffectiveAC({...rage,conditions:[]},null,[rage],new Map()).ac,15);
assert.equal(getEffectiveAC({...rage,feats:[]},null,[rage],new Map()).ac,15);
assert.equal(getEffectiveAC({...rage,feats:[ownedRage,{...ownedRage,id:'duplicate'}]},null,[rage],new Map()).ac,14);
const aid={...fighter,feats:[classifyImportedFeat('Reliable Squire','Class',2)]};
assert.equal(getEffectiveAttackBonus(aid,basicWeapon,frightened).bonus,getEffectiveAttackBonus(bare,basicWeapon,frightened).bonus);
assert.equal(resolveContextualFeatCheck(aid,'aid','attack',7).total,9);

const source={id:'test:source',kind:'feat' as const,name:'Test'};
const element={id:'test:occurrence',type:'FlatModifier',source,data:{selector:'will',type:'circumstance',value:1}};
const context={actorId:'hero',targetIds:[],actionId:'stat:will',source,traits:{},options:[],facts:{}};
const collected=new RuleRegistry().collect([element,element],context);
assert.equal(collected.modifiers.length,1);
assert.equal(collected.issues[0].code,'duplicate-element');
const direct=collectFeatModifiers({id:'hero',feats:[ownedDread,ownedDread]},{
 selector:'ac',baseIncludesFeatModifiers:false,options:new Map([['target:condition:frightened','target:condition:frightened']]),
 activeOptions:['target:condition:frightened'],requireCompendiumId:true,ephemeralTargetId:'foe'
},ownedCatalog);
assert.equal(direct.modifiers.length,1);
assert.equal(direct.modifiers[0].value,-2);
assert.equal(direct.issues.length,0);
console.log('Owned production statistic elements: source acquisition, predicates, duplicates, stacking, AC, save and attack scope passed.');
