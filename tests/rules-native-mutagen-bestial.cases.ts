import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem,WeaponAttack} from '../src/types/pf2e';
import {hero,enemy,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {getEffectiveAttackBonus,resolveCombatSkillCheck,resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {getClassWeaponRank,getWeaponSpecializationBonus} from '../src/lib/pf2eClassProgression';
import {canApplyBestialMutagen,reconcileMutagenWeapons,verifiedMutagenWeapon} from '../src/lib/rules/integration/mutagenWeapons';
import {dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {weaponReady} from '../src/lib/playerEquipmentRules';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
const conditionOnly={conditions:[]} as unknown as Combatant;
assert.equal(reconcileMutagenWeapons(conditionOnly),conditionOnly);
for(const [id,level,bonus,seconds,dice,clawDie,jawsDie] of [
 ['IQK9N2mEOyAj3iWU',1,1,60,1,4,6],['VISk5uLPVIvNWovB',3,2,600,2,6,8],
 ['gDheph8YteBtnyKp',11,3,3600,3,8,10],['nS75vsM3x5jxlUqn',17,4,3600,4,8,10]
] as const){
 const source=lookupEquipment('equipment:'+id)!;
 const item:ConsumableItem={id:'bestial-dose',name:source.n,equipmentSourceId:source.id,category:'elixir',quantity:1,usedThisSession:0};
 const rank=getClassWeaponRank('Fighter',level,'unarmed','brawling',undefined),spec=getWeaponSpecializationBonus('Fighter',level,rank),potency=2,str=3;
 const fist:WeaponAttack={id:'ordinary-unarmed',name:'Ordinary fist',group:'brawling',weaponCategory:'unarmed',attackAttribute:'str',attackBonus:str+level+rank+potency,potency,striking:3,damageDice:4,damageDie:4,damageBonus:str+spec,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:['unarmed','agile','finesse']};
 const owner:Combatant={...hero,level,className:'Fighter',size:'Medium',playerAttributes:{str,dex:2,con:1,int:0,wis:0,cha:0},skills:{athletics:6,acrobatics:6,stealth:6},saves:{fortitude:5,reflex:5,will:5},feats:[],conditions:[],weapons:[fist],consumables:[item],heldWeaponHands:{},heldItemHands:{dose:1},carriedItems:[{id:'dose',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1};
 const g={...defensiveGeometry.strike!,turnOwnerId:owner.id,nowSeconds:120};
 assert.equal(canApplyBestialMutagen(owner),true);
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'bestial:'+id,owner.id,item.id,g,{next:()=>{throw Error('Uncontested mutagen rolled');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Bestial activation failed: '+id);
 const after=result.result.snapshot.state[0],claw=after.weapons[1],jaws=after.weapons[2];
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(after.weapons.length,3);
 assert.equal(claw.damageDice,dice);assert.equal(jaws.damageDice,dice);
 assert.equal(claw.damageDie,clawDie);assert.equal(jaws.damageDie,jawsDie);
 assert.equal(claw.striking,0);assert.equal(jaws.striking,0);
 assert.equal(weaponReady(after,claw),true);
 assert.equal(getEffectiveAttackBonus(after,fist,null,0).bonus,getEffectiveAttackBonus(owner,fist,null,0).bonus+Math.max(0,bonus-potency));
 assert.equal(getEffectiveAttackBonus(after,jaws,null,0).bonus,str+level+rank+Math.max(bonus,potency));
 assert.equal(resolveCombatSkillCheck(after,'athletics').total,resolveCombatSkillCheck(owner,'athletics').total+bonus);
 for(const sk of ['acrobatics','stealth'] as const)assert.equal(resolveCombatSkillCheck(after,sk).total,resolveCombatSkillCheck(owner,sk).total-2);
 assert.equal(resolveEffectSave(after,'reflex').total,resolveEffectSave(owner,'reflex').total-2);
 const unit=rank>=8?4:rank>=6?3:rank>=4?2:0;
 assert.equal(jaws.damageBonus,str+(bonus===4?Math.max(spec,spec>0?2*unit:unit):spec));
 const strike=planStrikeDamage(after,enemy,jaws,[after,enemy],1,false,false,false,undefined,()=>1);
 assert.equal(strike.baseDmg,dice+jaws.damageBonus);
 assert.equal(reconcileMutagenWeapons(after),after);
 assert.equal(verifiedMutagenWeapon(after,jaws),true);
 assert.equal(verifiedMutagenWeapon(after,{...jaws,damageBonus:jaws.damageBonus+100}),false);
 const foe:Combatant={...enemy,x:after.x+1,y:after.y,zFt:after.zFt,size:'Medium',currentHp:100,maxHp:100,ac:str+level+rank+Math.max(bonus,potency)+10,reactionAvailable:false,hasCritSpecialization:false};
 const snapshot=initialCombatantSnapshot([after,foe]);
 const hit=dispatchCombatAction(snapshot,strikeRequest('bestial-strike:'+id,after.id,foe.id,jaws.id),snapshot.revision,{...defensiveGeometry,strike:g},{next:()=>0.5});
 assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed',JSON.stringify(hit.route));
 assert.equal(hit.snapshot.state.find(c=>c.id===after.id)?.actionsRemaining,1);
 assert.ok(hit.snapshot.state.find(c=>c.id===foe.id)!.currentHp<100);
 const expired=advanceCombatOwnedEffects(after,{kind:'time',nowSeconds:120+seconds});
 assert.deepEqual(expired.weapons,[fist]);
 assert.equal(weaponReady(expired,jaws),false);
 assert.equal(resolveEffectSave(expired,'reflex').total,resolveEffectSave(owner,'reflex').total);
 assert.equal(canApplyBestialMutagen({...owner,weapons:[{...fist,potency:undefined}]}),false);
}
console.log('Bestial: four source tiers, fixed claw/jaws, typed unarmed bonus, specialization, drawbacks, expiry and unverified-source rejection');
import {geometry as turnGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {revivifyingMutagenRequest} from '../src/lib/rules/integration/revivifyingMutagen';
import {activeReviewedMutagens} from '../src/lib/rules/integration/reviewedMutagenLifecycle';
{
 const source=lookupEquipment('equipment:IQK9N2mEOyAj3iWU')!;
 const item:ConsumableItem={id:'bestial-dose',name:source.n,equipmentSourceId:source.id,category:'elixir',quantity:1,usedThisSession:0};
 const rank=getClassWeaponRank('Alchemist',5,'unarmed','brawling',undefined),str=3;
 const fist:WeaponAttack={id:'ordinary-unarmed',name:'Ordinary fist',group:'brawling',weaponCategory:'unarmed',attackAttribute:'str',attackBonus:str+5+rank+2,potency:2,striking:3,damageDice:4,damageDie:4,damageBonus:str+getWeaponSpecializationBonus('Alchemist',5,rank),damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:['unarmed','agile','finesse']};
 const feat={id:'feats:2rJP5TqvfazNeNmY',name:'Revivifying Mutagen',level:2,category:'Class'} as unknown as NonNullable<Combatant['feats']>[number];
 const owner:Combatant={...hero,level:5,className:'Alchemist',size:'Medium',playerAttributes:{str,dex:2,con:1,int:0,wis:0,cha:0},skills:{athletics:6,acrobatics:6,stealth:6},saves:{fortitude:5,reflex:5,will:5},currentHp:10,maxHp:60,feats:[feat],conditions:[],weapons:[fist],consumables:[item],heldWeaponHands:{},heldItemHands:{dose:1},carriedItems:[{id:'dose',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1};
 const g={...defensiveGeometry.strike!,turnOwnerId:owner.id,nowSeconds:120};
 const applied=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'bestial:revivify',owner.id,item.id,g,{next:()=>{throw Error('Uncontested mutagen rolled');}});
 if(applied.kind!=='native'||applied.result.status!=='completed')throw Error('Mutagen activation failed '+JSON.stringify(applied).slice(0,600));
 const mutated=applied.result.snapshot.state[0];
 assert.equal(activeReviewedMutagens(mutated.conditions).length,1);
 const fixture={...turnGeometry,strike:{...turnGeometry.strike!,turnOwnerId:owner.id,nowSeconds:120}};
 const rolls=[0.99,0.0];let k=0;
 const revived=dispatchCombatAction(initialCombatantSnapshot([mutated]),revivifyingMutagenRequest('revivify',owner.id),0,fixture,{next:()=>rolls[k++%rolls.length]});
 assert.ok(revived.route.route==='resolver'&&revived.route.result.status==='completed',JSON.stringify(revived.route));
 const after=revived.snapshot.state[0];
 assert.equal(after.currentHp,10+6+1,'level 5 = 2d6 healing, rolled 6 and 1');
 assert.equal(after.actionsRemaining,mutated.actionsRemaining-1);
 assert.equal(activeReviewedMutagens(after.conditions).length,0,'the mutagen duration ends');
 const again=dispatchCombatAction(initialCombatantSnapshot([after]),revivifyingMutagenRequest('revivify-2',owner.id),0,fixture,{next:()=>0.5});
 assert.equal(again.snapshot.revision,0,'no active mutagen: refused');
 const noFeat=dispatchCombatAction(initialCombatantSnapshot([{...mutated,feats:[]}]),revivifyingMutagenRequest('revivify-3',owner.id),0,fixture,{next:()=>0.5});
 assert.equal(noFeat.snapshot.revision,0,'without the feat: refused');
 const forged=dispatchCombatAction(initialCombatantSnapshot([{...mutated,feats:[{...feat,publishedFeatSourceId:'feats:wrong'}]}]),revivifyingMutagenRequest('revivify-forged',owner.id),0,fixture,{next:()=>.5});
 assert.equal(forged.snapshot.revision,0,'wrong source: refused');
 const other=dispatchCombatAction(initialCombatantSnapshot([{...mutated,className:'Fighter'}]),revivifyingMutagenRequest('revivify-wrong-class',owner.id),0,fixture,{next:()=>.5});
 assert.equal(other.snapshot.revision,0,'ungranted other-class feat: refused');
 const grabbed=dispatchCombatAction(initialCombatantSnapshot([{...mutated,conditions:[...mutated.conditions,{name:'Grabbed'}]}]),revivifyingMutagenRequest('revivify-grabbed',owner.id),0,fixture,{next:()=>0});
 assert.equal(grabbed.snapshot.state[0].currentHp,12,'two d6 of 1; concentrate is not manipulate');
 assert.equal(activeReviewedMutagens(grabbed.snapshot.state[0].conditions).length,0);


}
console.log('Revivifying Mutagen: heals 1d6 per 2 levels, ends the mutagen, refused without a mutagen or the feat');
// Regurgitate Mutagen: 1d6 acid per 2 levels, basic Reflex vs class DC, Sickened on failure, the mutagen ends.
import {regurgitateMutagenRequest} from '../src/lib/rules/integration/revivifyingMutagen';
import {enemy as plainEnemy} from './rules-atomic-strike.core-reactions-checkpoints.cases';
{
 const source=lookupEquipment('equipment:IQK9N2mEOyAj3iWU')!;
 const item:ConsumableItem={id:'bestial-dose',name:source.n,equipmentSourceId:source.id,category:'elixir',quantity:1,usedThisSession:0};
 const rank=getClassWeaponRank('Alchemist',6,'unarmed','brawling',undefined);
 const regFist:WeaponAttack={id:'ordinary-unarmed',name:'Ordinary fist',group:'brawling',weaponCategory:'unarmed',attackAttribute:'str',attackBonus:2+6+rank,potency:0,striking:0,damageDice:1,damageDie:4,damageBonus:2,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:['unarmed','agile','finesse']} as WeaponAttack;
 const feat={id:'feats:0M7kfn0ifdwWioOQ',name:'Regurgitate Mutagen',level:4,category:'Class'} as unknown as NonNullable<Combatant['feats']>[number];
 const owner:Combatant={...hero,level:6,className:'Alchemist',size:'Medium',classDC:30,playerAttributes:{str:2,dex:2,con:1,int:4,wis:0,cha:0},saves:{fortitude:5,reflex:5,will:5},currentHp:60,maxHp:60,feats:[feat],conditions:[],consumables:[item],weapons:[regFist],heldWeaponHands:{},heldItemHands:{dose:1},carriedItems:[{id:'dose',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1} as Combatant;
 const g={...defensiveGeometry.strike!,turnOwnerId:owner.id,nowSeconds:120};
 const applied=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'bestial:regurgitate',owner.id,item.id,g,{next:()=>{throw Error('Uncontested mutagen rolled');}});
 if(applied.kind!=='native'||applied.result.status!=='completed')throw Error('Mutagen activation failed '+JSON.stringify(applied).slice(0,600));
 const mutated=applied.result.snapshot.state[0];
 const foe={...plainEnemy,id:'foe',x:3,y:0,currentHp:200,maxHp:200,saves:{fortitude:0,reflex:0,will:0},conditions:[]} as Combatant;
 const fixture={...turnGeometry,strike:{...turnGeometry.strike!,turnOwnerId:owner.id,nowSeconds:120}};
 // Three d6 then a d20 of 1 (critical failure: 2 + 0 vs DC 30).
 const rolls=[0.99,0.99,0.99,0.0];let k=0;
 const spat=dispatchCombatAction(initialCombatantSnapshot([mutated,foe]),regurgitateMutagenRequest('regurgitate',owner.id,'foe'),0,fixture,{next:()=>rolls[k++%rolls.length]});
 assert.ok(spat.route.route==='resolver'&&spat.route.result.status==='completed',JSON.stringify(spat.route).slice(0,900));
 const [me,target]=[spat.snapshot.state.find(c=>c.id===owner.id)!,spat.snapshot.state.find(c=>c.id==='foe')!];
 assert.equal(activeReviewedMutagens(me.conditions).length,0,'the mutagen ends');
 assert.equal(me.actionsRemaining,mutated.actionsRemaining-1);
 const sick=target.conditions.find(c=>c.name==='Sickened');
 assert.ok(target.currentHp<200,'acid damage dealt');
 assert.ok(sick&&(sick.value===1||sick.value===2),'Sickened after a failed save '+JSON.stringify(target.conditions));
 assert.equal(sick!.spellDC,30,'recovery DC is the class DC');
 const far=dispatchCombatAction(initialCombatantSnapshot([mutated,{...foe,x:7}]),regurgitateMutagenRequest('regurgitate-far',owner.id,'foe'),0,fixture,{next:()=>0.5});
 assert.equal(far.snapshot.revision,0,'beyond 30 feet: refused');
 const plain=dispatchCombatAction(initialCombatantSnapshot([owner,foe]),regurgitateMutagenRequest('regurgitate-none',owner.id,'foe'),0,fixture,{next:()=>0.5});
 assert.equal(plain.snapshot.revision,0,'no mutagen: refused');
}
console.log('Regurgitate Mutagen: class-DC basic Reflex acid, Sickened with class-DC recovery, ends the mutagen');
{
 // Mutagenist field benefit: the field never blocks drinking; it adds temp HP once per minute.
 const {mutagenistTempHp,MUTAGENIST_TEMP_HP}=await import('../src/lib/rules/integration/healingConsumableAdmission');
 const source=lookupEquipment('equipment:IQK9N2mEOyAj3iWU')!;
 const item:ConsumableItem={id:'field-dose',name:source.n,equipmentSourceId:source.id,category:'elixir',quantity:1,usedThisSession:0};
 const fist:WeaponAttack={id:'ordinary-unarmed',name:'Ordinary fist',group:'brawling',weaponCategory:'unarmed',attackAttribute:'str',attackBonus:7,potency:0,striking:0,damageDice:1,damageDie:4,damageBonus:1,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:['unarmed','agile','finesse']};
 const owner:Combatant={...hero,level:4,className:'Alchemist',playerSubclass:'Mutagenist',size:'Medium',tempHp:0,playerAttributes:{str:1,dex:2,con:1,int:4,wis:0,cha:0},skills:{athletics:6,acrobatics:6,stealth:6},saves:{fortitude:5,reflex:5,will:5},feats:[],conditions:[],weapons:[fist],consumables:[item],heldWeaponHands:{},heldItemHands:{dose:1},carriedItems:[{id:'dose',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1};
 const g={...defensiveGeometry.strike!,turnOwnerId:owner.id,nowSeconds:120};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'mutagenist-drink',owner.id,item.id,g,{next:()=>{throw Error('Uncontested mutagen rolled');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Mutagenist drink refused: '+JSON.stringify(result));
 const after=result.result.snapshot.state[0];
 assert.equal(after.weapons.length,3,'the mutagen itself applies');
 assert.equal(after.tempHp,6,'Int 4 + half level 2');
 assert.ok(after.conditions.some(c=>c.name===MUTAGENIST_TEMP_HP&&c.expiresAtSeconds===180));
 assert.equal(mutagenistTempHp(after,150),0,'no second grant within 1 minute');
 assert.equal(mutagenistTempHp(after,180),6,'available again after 1 minute');
 assert.equal(mutagenistTempHp({...owner,playerSubclass:'Bomber'},120),0,'other fields gain nothing');
 console.log('Mutagenist: drinks mutagens normally and gains Int + half level temporary HP once per minute');
}
{
 // Invigorating Elixir: additive on a healing elixir; drinkable while sickened;
 // counteracts one effect imposing the imbiber's chosen condition.
 const {INVIGORATING_ELIXIR,counteractDoseChoices,invigoratingImmune}=await import('../src/lib/rules/integration/conditionCounteractDose');
 const {availableAdditives,additiveKind}=await import('../src/lib/rules/integration/alchemistActions');
 const {alchemicalItemByName}=await import('../src/lib/alchemistClass');
 const medicine=alchemicalItemByName('Elixir of Life (Minor)')!;
 const dose:ConsumableItem={...medicine,id:'invig-dose',quantity:1,usedThisSession:0,infused:true,alchemicalCreatorId:'alch',additive:INVIGORATING_ELIXIR};
 assert.equal(additiveKind(dose),'healing-elixir');
 const feat={id:'invig',name:'Invigorating Elixir',category:'Class' as const,level:4,actions:'passive' as const,summary:'',ruleStatus:'resolved' as const};
 const alchemist:Combatant={...hero,sourceCharacterId:'alch',className:'Alchemist',level:4,classDC:21,currentHp:5,maxHp:40,feats:[feat],
  consumables:[dose],heldItemHands:{'invig-held':1},carriedItems:[{id:'invig-held',name:dose.name,hands:1,drawAllowed:true,consumableId:dose.id,preparedDoseQuantity:1}],
  conditions:[{name:'Sickened',value:1,sourceId:'poison-cloud',applicationId:'a1',counteractTarget:{kind:'nonspell',level:1,dc:12}},
   {name:'Enfeebled',value:1,sourceId:'curse',applicationId:'a2',counteractTarget:{kind:'nonspell',level:1,dc:12}}]};
 assert.deepEqual(availableAdditives(alchemist,'healing-elixir').map(x=>x.sourceId),[INVIGORATING_ELIXIR]);
 assert.deepEqual(counteractDoseChoices(dose,alchemist,[alchemist]).sort(),['Enfeebled','Sickened']);
 const g={...defensiveGeometry.strike!,turnOwnerId:alchemist.id,nowSeconds:120};
 const drink=(choice?:string)=>routeNativeHealingConsumable(initialCombatantSnapshot([alchemist]),'invig-'+(choice??'none'),alchemist.id,dose.id,g,{next:()=>0.9},undefined,alchemist.id,undefined,choice);
 const r=drink('Enfeebled');
 if(r.kind!=='native'||r.result.status!=='completed')throw Error('Invigorating drink refused while sickened: '+JSON.stringify(r));
 const after=r.result.snapshot.state[0];
 assert.ok(after.currentHp>5,'healed');
 assert.ok(!after.conditions.some(c=>c.name==='Enfeebled'),'chosen condition counteracted (rank 2, +11 vs DC 12)');
 assert.ok(after.conditions.some(c=>c.name==='Sickened'),'only the chosen condition');
 assert.equal(invigoratingImmune(after,719),true);assert.equal(invigoratingImmune(after,720),false);
 assert.deepEqual(counteractDoseChoices(dose,after,[after],121),[],'immunity applies to every creator dose');
 const curses={...alchemist,conditions:alchemist.conditions.map(c=>c.name==='Enfeebled'?{...c,effectTraits:['curse']}:c)};
 assert.deepEqual(counteractDoseChoices(dose,curses,[curses],120),['Sickened'],'curses and diseases cannot be counteracted by this additive');
 const multi:Combatant={...alchemist,conditions:[...alchemist.conditions,{name:'Enfeebled',value:2,sourceId:'other-effect',applicationId:'a3',counteractTarget:{kind:'nonspell',level:1,dc:12}}]};
 const effectChoices=counteractDoseChoices(dose,multi,[multi],120);
 const selected=effectChoices.find(k=>k.includes('other-effect'));assert.ok(selected,'multiple distinct same-condition effects are explicit choices');
 const selectedUse=routeNativeHealingConsumable(initialCombatantSnapshot([multi]),'invig-specific',multi.id,dose.id,g,{next:()=>0.9},undefined,multi.id,undefined,selected);
 assert.ok(selectedUse.kind==='native'&&selectedUse.result.status==='completed');
 assert.ok(selectedUse.result.snapshot.state[0].conditions.some(c=>c.sourceId==='curse'));
 assert.ok(!selectedUse.result.snapshot.state[0].conditions.some(c=>c.sourceId==='other-effect'));


 assert.equal(drink('Frightened').kind,'unsupported','not one of the listed conditions');
 const plain=routeNativeHealingConsumable(initialCombatantSnapshot([{...alchemist,consumables:[{...dose,additive:undefined}]}]),'plain-sick',alchemist.id,dose.id,g,{next:()=>0.9});
 assert.equal(plain.kind,'unsupported','a plain elixir cannot be drunk while sickened');
 // Healing Bomb: thrown 20 feet, it also heals the living creatures beside its target.
 const {HEALING_BOMB_ADDITIVE}=await import('../src/lib/rules/integration/alchemistActions');
 const bomber:Combatant={...alchemist,conditions:[],feats:[{...feat,name:'Healing Bomb'}],consumables:[{...dose,additive:HEALING_BOMB_ADDITIVE}]};
 assert.deepEqual(availableAdditives(bomber,'healing-elixir',medicine.name).map(x=>x.sourceId),[HEALING_BOMB_ADDITIVE]);
 assert.deepEqual(availableAdditives(bomber,'healing-elixir','Soothing Tonic (Minor)'),[],'only an elixir of life');
 const at=(id:string,dx:number,over:Partial<Combatant>={})=>({...bomber,id,sourceCharacterId:id,x:bomber.x+dx,consumables:[],carriedItems:[],heldItemHands:{},...over});
 const far=at('bomb-target',4),beside=at('bomb-beside',5,{side:'enemy'}),dead=at('bomb-undead',3,{traits:['undead'],voidHealing:true}),away=at('bomb-away',7);
 const lob=(actor:Combatant,target:string)=>routeNativeHealingConsumable(initialCombatantSnapshot([actor,far,beside,dead,away]),'lob-'+target,actor.id,dose.id,{...g,encounter:{...g.encounter,gridWidth:30}},{next:()=>0.9},undefined,target);
 const lobbed=lob(bomber,far.id);
 if(lobbed.kind!=='native'||lobbed.result.status!=='completed')throw Error('Healing Bomb refused: '+JSON.stringify(lobbed));
 const hpOf=(id:string)=>lobbed.result.snapshot.state.find(c=>c.id===id)!.currentHp;
 const dice=Number(/^(\d+)d/.exec(medicine.healFormula!)![1]);
 assert.ok(hpOf(far.id)>5);assert.deepEqual([hpOf(beside.id),hpOf(dead.id),hpOf(away.id)],[5+dice,5,5]);
 assert.equal(lob(bomber,away.id).kind,'unsupported','beyond 20 feet');
 const hostile=routeNativeHealingConsumable(initialCombatantSnapshot([bomber,{...far,side:'enemy'},beside,dead,away]),'lob-enemy',bomber.id,dose.id,{...g,encounter:{...g.encounter,gridWidth:30}},{next:()=>0.9},undefined,far.id);
 assert.ok(hostile.kind==='native'&&hostile.result.status==='completed','Healing Bomb may target any creature');
 const invalid=lob({...bomber,feats:[]},far.id);assert.equal(invalid.kind,'unsupported','creator must actually own Healing Bomb');
 assert.equal(lob({...bomber,consumables:[{...dose,additive:undefined}]},far.id).kind,'unsupported','a plain elixir is not thrown');
 console.log('Invigorating Elixir: drink while sickened, counteract the chosen condition');
}
