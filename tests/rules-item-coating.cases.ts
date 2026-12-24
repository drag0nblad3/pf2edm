import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {hero,enemy,sword,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {applyCoatingRequest,applyCoatingIssue,coatingTargets,chooseCoatingTarget} from '../src/lib/rules/integration/itemCoating';
import {reviewedOrdinaryDoseStock} from '../src/lib/rules/integration/healingConsumableAdmission';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {recoverLiveActorTurn} from '../src/lib/rules/combat/conditionState';
import {removePersistentDamageType} from '../src/lib/rules/integration/persistentDamage';
import {isCoatingDose,recordBaneType} from '../src/lib/rules/effects/compiledCoatings';
import {ownedDrinkStack} from '../src/lib/inventoryContainers';
import {hasLegacyDynamicEffects,projectCombatReadState} from '../src/lib/rules/integration/combatReadProjection';
import {projectAffixedWeaponRunes} from '../src/lib/rules/integration/affixedWeaponActivation';
import {actorVerifiedArmorClassBasis,stagedEquipmentArmorClass} from '../src/lib/rules/integration/stagedEquipmentModifiers';
import {persistentElapsedCondition,advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';
import {tickConditionDurations,getEffectiveAC,getEffectiveSave} from '../src/lib/combatEngine';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {matchLootToConsumable} from '../src/data/outfitterCatalog';
import {wornRevision} from '../src/lib/rules/imports/wornCatalog';
import {mutagensOf} from '../src/lib/rules/effects/compiledMutagens';

const POTENCY='equipment:j2CHumvbjmlLQX2i',BURIAL='equipment:M1rX9EahXV9pa0Ui',WOUNDING='equipment:lvGSfPbpAd9lHeX5',BALM='equipment:tspcGx4OrZEv2gQX';
const w={...sword,attackBonus:12,potency:0,striking:0 as const,damageDice:1,propertyRunes:[],traits:[]};
const g={...geometry,strike:{...geometry.strike,nowSeconds:600,defensiveWindows:true,outcomeWindows:true}};
const owner=(id:string,over:Partial<Combatant>={}):Combatant=>{const dose=reviewedOrdinaryDoseStock(lookupEquipment(id),'oil',1)!;
 return {...hero,weapons:[w],consumables:[dose],heldWeaponHands:{},heldItemHands:{jar:1},freeHands:1,conditions:[],
  carriedItems:[{id:'jar',name:dose.name,hands:1,drawAllowed:true,consumableId:dose.id}],...over};};
/** The jar as the request names it. */
const jarOf=(equipmentSourceId:string)=>({id:'oil',equipmentSourceId});
const completed=(x:ReturnType<typeof dispatchCombatAction>)=>x.route.route==='resolver'&&x.route.result.status==='completed';
const coat=(id:string,over:Partial<Combatant>={})=>dispatchCombatAction(initialCombatantSnapshot([owner(id,over),{...enemy,currentHp:200,maxHp:200,ac:20}]),applyCoatingRequest('coat-'+id,'hero',jarOf(id),{ownerId:'hero',weaponId:w.id}),0,g,{next:()=>.5});
const find=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id)!;
/** Strike with the coated weapon once it is back in hand. */
const strike=(id:string,target:Partial<Combatant>,roll:number)=>{
 const coated=coat(id);assert.ok(completed(coated),JSON.stringify(coated.route));
 const state=[{...find(coated.snapshot.state,'hero'),heldWeaponHands:{[w.id]:1},actionsRemaining:3},{...enemy,currentHp:200,maxHp:200,ac:20,...target}];
 assert.equal(hasLegacyDynamicEffects(state),false,'an oil never needs the legacy Strike path');
 const run=dispatchCombatAction(initialCombatantSnapshot(state),strikeRequest('coated-strike','hero','enemy',w.id),0,g,{next:()=>roll});
 assert.ok(completed(run),JSON.stringify(run.route));
 return {run,target:find(run.snapshot.state,'enemy')};
};
const persistent=(c:Combatant)=>c.conditions.filter(k=>k.name==='Persistent Damage').length;

// Wounding and Burial Oil give the rune's persistent damage to the live Strike.
assert.ok(persistent(strike(WOUNDING,{},.7).target),'wounding bleeds');
assert.ok(persistent(strike(BURIAL,{traits:['undead']},.7).target),'vitalizing burns undead');
assert.equal(persistent(strike(BURIAL,{},.7).target),0,'and nothing else');
// Oil of Potency: +1 to hit and a second die.
const bare=dispatchCombatAction(initialCombatantSnapshot([owner(POTENCY,{heldWeaponHands:{[w.id]:1},heldItemHands:{}}),{...enemy,currentHp:200,maxHp:200,ac:20}]),strikeRequest('bare','hero','enemy',w.id),0,g,{next:()=>.7});
assert.ok(completed(bare));
assert.ok(strike(POTENCY,{},.7).target.currentHp<find(bare.snapshot.state,'enemy').currentHp,'a second weapon die');
// Merciful Balm: the finishing blow knocks out rather than kills.
assert.ok(projectAffixedWeaponRunes(coat(BALM).snapshot.state)[0].weapons[0].traits.includes('nonlethal'));

// One minute runs out at the start of the applier's tenth turn afterward.
let live=find(coat(POTENCY).snapshot.state,'hero');
assert.deepEqual([live.actionsRemaining,live.consumables![0].usedThisSession,live.heldItemHands],[hero.actionsRemaining-1,1,{}]);
for(let turn=1;turn<=10;turn++){assert.equal(live.conditions.length,1,'turn '+turn);live=tickConditionDurations([live],['hero'],'start').combatants[0];}
assert.equal(live.conditions.length,0);
assert.equal(projectCombatReadState([live],new Map())[0].weapons[0].attackBonus,12);
// An hour outlasts the encounter and then ends.
const hour=find(coat(BALM).snapshot.state,'hero').conditions[0],since=g.strike.nowSeconds;
assert.ok(hour.expiresAtSeconds===since+3600&&persistentElapsedCondition(hour));
assert.deepEqual(advanceElapsedConditions([hour],since+3600),[]);

// Two hands, the jar in one of them; and only items within reach of allies.
const issue=(over:Partial<Combatant>,ownerId='hero',others:Combatant[]=[])=>applyCoatingIssue([owner(POTENCY,over),...others],'hero','oil',{ownerId,weaponId:w.id},g.strike);
assert.equal(issue({}),undefined);
assert.match(issue({heldWeaponHands:{[w.id]:1}})!,/another free hand/);
assert.match(issue({heldItemHands:{}})!,/Draw the oil/);
assert.match(issue({},enemy.id,[{...enemy,weapons:[w]}])!,/willing/);
const friend:Combatant={...hero,id:'friend',name:'Friend',x:hero.x+1,y:hero.y,weapons:[w],heldWeaponHands:{[w.id]:1},conditions:[]};
assert.equal(issue({},'friend',[friend]),undefined);
assert.match(issue({},'friend',[{...friend,x:hero.x+3}])!,/reach/);
assert.match(issue({weapons:[{...w,potency:1,attackBonus:13,damageDice:2}]})!,/already/);
assert.deepEqual(coatingTargets([owner(POTENCY),friend],'hero','oil',g.strike).map(t=>t.ownerId),['hero','friend']);
// The board always shows the choice, or says why there is none.
let shown:string[]=[];
assert.equal(chooseCoatingTarget([owner(POTENCY),friend],'hero','oil',g.strike,c=>{shown=c.options.map(o=>o.label);},()=>undefined),undefined);
assert.deepEqual(shown,[w.name,'Friend: '+w.name]);
assert.match(chooseCoatingTarget([owner(POTENCY,{heldItemHands:{}})],'hero','oil',g.strike,()=>assert.fail('nothing to choose'),()=>undefined)!,/Draw/);
// A rune the weapon already bears is not doubled.
const etched=projectAffixedWeaponRunes([{...owner(BURIAL),weapons:[{...w,propertyRunes:[{name:'Vitalizing'}]}],conditions:[{name:'Item Coating',sourceId:BURIAL,weaponId:w.id,durationRounds:10}]}])[0];
assert.equal(etched.weapons[0].propertyRunes.length,1);
// A marker naming anything but a published oil grants nothing.
assert.equal(projectAffixedWeaponRunes([{...owner(POTENCY),conditions:[{name:'Item Coating',sourceId:'equipment:unknown',weaponId:w.id}]}])[0].weapons[0].attackBonus,12);

// +1 resilient armor: +1 AC and saves, never beside an equal or better rune.
const armored=(potency:number,resilient:number):Combatant=>owner(POTENCY,{sourceCharacterId:'sheet',level:5,playerAttributes:{str:0,dex:2,con:0,int:0,wis:0,cha:0},ac:21+potency,saves:{fortitude:9+resilient,reflex:9+resilient,will:9+resilient},
 armorClassBasis:{ownerId:'sheet',level:5,rank:2,dexterity:2,armorSource:'equipment:armor',armorItemBonus:2,potency,dexterityCap:3},
 wornSaveState:{resilient,sourceIds:[]},wornSaveAcquisition:{actorId:'hero',characterId:'sheet',revision:wornRevision,resilient,sourceIds:[]}} as unknown as Partial<Combatant>);
const oiled=(a:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([a]),applyCoatingRequest('armor','hero',a.consumables![0],{ownerId:'hero'}),0,g,{next:()=>.5});
for(const [potency,resilient] of [[0,0],[1,0]] as const){
 const run=oiled(armored(potency,resilient));assert.ok(completed(run),JSON.stringify(run.route));
 const a=run.snapshot.state[0];
 assert.equal(getEffectiveAC(a,null,[a],new Map()).ac,22);
 assert.deepEqual((['fortitude','reflex','will'] as const).map(s=>getEffectiveSave(a,s)),[10,10,10]);
 assert.equal(a.weapons[0].attackBonus,projectAffixedWeaponRunes([a])[0].weapons[0].attackBonus,'only the armor changed');
 assert.ok(actorVerifiedArmorClassBasis(a),'the stored armor itself is untouched');
 // Drakeheart's higher item bonus replaces the armor's, potency included.
 const [drakeId,drake]=Object.entries(mutagensOf('drakeheart')).find(([,m])=>m.level===1)!,value=drake.armorBonus!;
 const both={...a,conditions:[...a.conditions,{name:'Consumable Effect' as const,applicationId:'activation:preventive-dose',sourceId:drakeId,value:drake.value,expiresAtSeconds:600}]};
 const composed=stagedEquipmentArmorClass(both,[])!;
 assert.equal(composed.total,Math.max(value,3));
 assert.equal(getEffectiveAC(both,null,[both],new Map()).ac,composed.ac);
}
assert.ok(!completed(oiled(armored(1,1))),'no benefit, so no jar is spent');
assert.ok(!completed(oiled(owner(POTENCY,{armorClassBasis:undefined}))),'armor whose parts are unknown is refused');

// Oils for a body: self only, any willing creature, or worn armor.
const LIFE='equipment:AFFaFaAW3IbbYqkL',MENTAL='equipment:yjo27OfqAW7qcR9O',TRICKY='equipment:MobYbxEL4KgxVi63';
const why=(id:string,ownerId:string,weaponId?:string)=>applyCoatingIssue([{...armored(0,0),...owner(id,{armorClassBasis:armored(0,0).armorClassBasis,playerAttributes:armored(0,0).playerAttributes,ac:21,level:5,sourceCharacterId:'sheet'})},friend],'hero','oil',{ownerId,...(weaponId?{weaponId}:{})},g.strike);
assert.deepEqual([why(LIFE,'hero'),why(MENTAL,'friend'),why(TRICKY,'hero')],[undefined,undefined,undefined]);
assert.match(why(LIFE,'friend')!,/only on the one applying it/);
assert.match(why(TRICKY,'friend')!,/no verified suit of armor/);
assert.match(why(MENTAL,'hero',w.id)!,/does not go on a weapon/);
assert.deepEqual(coatingTargets([owner(MENTAL),friend],'hero','oil',g.strike).map(t=>t.label),[hero.name,'Friend']);
// A hit from a live Strike starts the fast healing.
const slick=dispatchCombatAction(initialCombatantSnapshot([owner(LIFE)]),applyCoatingRequest('life','hero',jarOf(LIFE),{ownerId:'hero'}),0,g,{next:()=>.5});
assert.ok(completed(slick),JSON.stringify(slick.route));
const attacker:Combatant={...hero,id:'striker',x:hero.x+1,y:hero.y,weapons:[w],heldWeaponHands:{[w.id]:1},conditions:[],consumables:[],carriedItems:[]};
const victim={...find(slick.snapshot.state,'hero'),side:'enemy' as const,reactionAvailable:false,ac:10};
const blow=dispatchCombatAction(initialCombatantSnapshot([attacker,victim]),strikeRequest('start-oil','striker','hero',w.id),0,{...g,strike:{...g.strike,turnOwnerId:'striker'}},{next:()=>.6});
assert.ok(completed(blow),JSON.stringify(blow.route));
assert.deepEqual(find(blow.snapshot.state,'hero').conditions.filter(c=>c.name==='Item Coating'),[{name:'Item Coating',sourceId:LIFE,value:3,durationRounds:4,expiresOnId:'hero',expiresAt:'end'}]);

// Rune oils in a live Strike.
const BANE='equipment:F8jLnpBuvzM0nBp4',FUNDAMENTAL='equipment:bVsNvqhfvDKGbRhd',KEEN='equipment:1DHjXJEdJ7GlGSzg',SWIFT='equipment:TZJKwkvJD4NGXCG8',GREATER='equipment:UOt1kd4ccF9sX9bt';
const jar=(id:string,type?:string)=>recordBaneType([reviewedOrdinaryDoseStock(lookupEquipment(id),'oil',1)!],'oil',type??'');
const coated=(id:string,type?:string,weapon=w)=>{
 const run=dispatchCombatAction(initialCombatantSnapshot([owner(id,{consumables:jar(id,type),weapons:[weapon]})]),applyCoatingRequest('rune','hero',jarOf(id),{ownerId:'hero',weaponId:w.id}),0,g,{next:()=>.5});
 assert.ok(completed(run),JSON.stringify(run.route));return {...find(run.snapshot.state,'hero'),heldWeaponHands:{[w.id]:1},actionsRemaining:3};};
const hit=(a:Combatant,target:Partial<Combatant>,rolls:number[],fallback=.7)=>{
 const run=dispatchCombatAction(initialCombatantSnapshot([a,{...enemy,currentHp:200,maxHp:200,ac:20,...target}]),strikeRequest('rune-strike','hero','enemy',w.id),0,g,{next:()=>rolls.shift()??fallback});
 assert.ok(completed(run),JSON.stringify(run.route));return find(run.snapshot.state,'enemy');};
const loss=(id:string,type:string|undefined,target:Partial<Combatant>)=>200-hit(coated(id,type),target,[.6]).currentHp;
const plainLoss=(target:Partial<Combatant>)=>200-hit(owner(BANE,{heldItemHands:{},heldWeaponHands:{[w.id]:1}}),target,[.6]).currentHp;
assert.equal(loss(BANE,'dragon',{traits:['dragon']}),plainLoss({})+5,'1d6 more against its own type');
assert.equal(loss(BANE,'dragon',{traits:['giant']}),plainLoss({}));
assert.equal(loss(BANE,'fungus-and-plant',{traits:['plant']}),plainLoss({})+5);
// Extra damage of the weapon's own type meets a resistance once, not twice.
const slashing={traits:['dragon'],resistances:[{type:w.damageType,value:3}]};
assert.equal(loss(BANE,'dragon',slashing),plainLoss({})+5-3);
// Fundamental Oil turns to the elemental's greatest weakness.
const elemental=(weaknesses:{type:string;value:number}[])=>({traits:['elemental'],weaknesses});
assert.equal(loss(FUNDAMENTAL,undefined,elemental([{type:'cold',value:3},{type:'fire',value:8}])),plainLoss({})+5+8);
assert.equal(loss(FUNDAMENTAL,undefined,elemental([])),plainLoss({})+5);
// A jar of unknown type is refused; the type is recorded once; one bane at a time.
const unlabelled=jar(BANE);
assert.match(applyCoatingIssue([owner(BANE,{consumables:unlabelled})],'hero','oil',{ownerId:'hero',weaponId:w.id},g.strike)!,/creature type/);
assert.equal(recordBaneType(jar(BANE,'dragon'),'oil','ooze')[0].baneType,'dragon');
assert.equal(recordBaneType(unlabelled,'oil','undead')[0].baneType,undefined,'undead is never a bane type');
const twice=dispatchCombatAction(initialCombatantSnapshot([{...coated(BANE,'dragon'),...owner(FUNDAMENTAL),conditions:coated(BANE,'dragon').conditions}]),applyCoatingRequest('second','hero',jarOf(FUNDAMENTAL),{ownerId:'hero',weaponId:w.id}),0,g,{next:()=>.5});
assert.deepEqual(find(twice.snapshot.state,'hero').conditions.map(c=>c.sourceId),[FUNDAMENTAL]);
// Keen: a 19 that hits is a critical hit; a 19 that misses is not.
const nineteen=18.5/20,edge={...w,damageType:'slashing'};
const crit=200-hit(coated(KEEN,undefined,edge),{ac:28},[nineteen]).currentHp,normal=200-hit({...coated(KEEN,undefined,edge),conditions:[]},{ac:28},[nineteen]).currentHp;
assert.equal(crit,2*normal);
assert.equal(hit(coated(KEEN,undefined,edge),{ac:40},[nineteen]).currentHp,200);
assert.match(applyCoatingIssue([owner(KEEN,{weapons:[{...w,damageType:'bludgeoning'}]})],'hero','oil',{ownerId:'hero',weaponId:w.id},g.strike)!,/piercing or slashing/);
// Greater vitalizing: its critical conditions last only as long as its damage.
const burned=hit(coated(GREATER),{traits:['undead'],ac:15},[.99]);
assert.deepEqual(burned.conditions.map(c=>[c.name,c.damageFormula??c.value]).sort(),[['Enfeebled',1],['Persistent Damage','4d6'],['Stupefied',1]]);
assert.deepEqual(removePersistentDamageType(burned.conditions,'vitality'),[]);
assert.deepEqual(hit(coated(GREATER),{ac:15},[.99]).conditions,[],'the living are unaffected');
// Quickstrike: one extra action, and only for that weapon's Strike.
const swift=recoverLiveActorTurn(coated(SWIFT));
assert.ok(swift.quickenedAction&&swift.actionsRemaining===3);
const second={...w,id:'other'},armed={...swift,actionsRemaining:0,weapons:[w,second],heldWeaponHands:{[w.id]:1,other:1}};
const strikeWith=(weaponId:string)=>dispatchCombatAction(initialCombatantSnapshot([armed,{...enemy,currentHp:200,maxHp:200}]),strikeRequest('swift','hero','enemy',weaponId),0,g,{next:()=>.5});
assert.ok(completed(strikeWith(w.id)));
assert.equal(find(strikeWith(w.id).snapshot.state,'hero').quickenedAction,false);
assert.ok(!completed(strikeWith('other')),'not for another weapon');
assert.equal(recoverLiveActorTurn({...coated(SWIFT),heldWeaponHands:{}}).quickenedAction,false,'only while wielding it');

// Shielding Salve against a real Strike: less damage once, then it is gone.
const SHIELDING='equipment:EWujUs3YmlBu2jhm',SKATING='equipment:yUPRtHCpAPx3EBUq',CINDERGRASS='equipment:yYe4drMnjGWtUMb7',FREEDOM='equipment:ZEKmCg8K2hUHbmnT';
const applied=(id:string,over:Partial<Combatant>={},rolls=.5)=>{const run=dispatchCombatAction(initialCombatantSnapshot([owner(id,over)]),applyCoatingRequest('salve','hero',jarOf(id),{ownerId:'hero'}),0,g,{next:()=>rolls});assert.ok(completed(run),JSON.stringify(run.route));return find(run.snapshot.state,'hero');};
const warded=applied(SHIELDING);
const struck=(target:Combatant)=>{const run=dispatchCombatAction(initialCombatantSnapshot([attacker,{...target,side:'enemy',reactionAvailable:false,currentHp:200,maxHp:200,ac:10}]),strikeRequest('ward','striker','hero',w.id),0,{...g,strike:{...g.strike,turnOwnerId:'striker'}},{next:()=>.6});assert.ok(completed(run),JSON.stringify(run.route));return find(run.snapshot.state,'hero');};
const guarded=struck(warded);
assert.equal(guarded.currentHp-struck({...warded,conditions:[]}).currentHp,5);
assert.deepEqual(guarded.conditions,[]);
assert.deepEqual(tickConditionDurations([warded],['hero'],'start').combatants[0].conditions,[],'one round');
// Oil of Skating on a real Stride: 10 feet more, unless the route is rough.
const oiledFeet={...applied(SKATING),x:0,y:0,speedFt:25,actionsRemaining:3};
const lane={...g.encounter,gridWidth:12,gridHeight:1,terrainTiles:[]};
const stride=(x:number,rough?:number)=>{const tiles=new Map(Array.from({length:12},(_,i)=>[i+',0',{x:i,y:0,terrain:i===rough?'difficult':'open',elevationFt:0}]));
 const map=tiles as never;return completed(dispatchCombatAction(initialCombatantSnapshot([oiledFeet]),moveRequest('skate','hero','stride',x,0),0,{encounter:lane,tileMap:map,strike:{...g.strike,encounter:lane,tileMap:map}} as never,{next:()=>.5}));};
assert.deepEqual([stride(7),stride(8),stride(5,2),stride(4,2)],[true,false,false,true]);
// Cindergrass heals by the fire taken in the last minute, up to 10 more.
const poultice=owner(CINDERGRASS,{currentHp:100,maxHp:200});
const scorched=applyCombatDamage([poultice],{targetId:'hero',rawDamage:4,damageType:'fire'},'enemy',()=>1).state[0];
assert.equal(scorched.currentHp,96);
const treat=(a:Combatant)=>{const run=dispatchCombatAction(initialCombatantSnapshot([a]),applyCoatingRequest('salve','hero',a.consumables![0],{ownerId:'hero'}),0,g,{next:()=>.5});return find(run.snapshot.state,'hero').currentHp-a.currentHp;};
assert.equal(treat(scorched)-treat(poultice),4);
let minute=scorched;for(let turn=0;turn<10;turn++)minute=tickConditionDurations([minute],['hero'],'start').combatants[0];
assert.equal(treat(minute),treat(poultice),'older burns no longer count');
const nobody=applyCombatDamage([{...poultice,consumables:[]}],{targetId:'hero',rawDamage:4,damageType:'fire'},'enemy',()=>1).state[0];
assert.deepEqual(nobody.conditions,[],'nothing is tracked without the salve');
// Antiparalysis needs a paralyzed creature, so a jar is never wasted.
assert.match(applyCoatingIssue([owner(FREEDOM)],'hero','oil',{ownerId:'hero'},g.strike)!,/not paralyzed/);

// Ghost Oil: full damage to the incorporeal, none to anything with a body, and
// only on the applier's own melee weapon.
const GHOST='equipment:MIP28AmODXgyF2D2',STATUE='equipment:hWXRen2x3kBxeYlh',SAINTS='equipment:ktRGlgegUBZcr0aJ';
const spirit=strike(GHOST,{traits:['incorporeal','undead']},.7),bodied=strike(GHOST,{traits:['undead']},.7);
assert.ok(spirit.target.currentHp<200,'it harms a ghost');
assert.equal((spirit.run.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='strike.damage')!.data as {damageSource?:{ghostTouch?:boolean}}).damageSource?.ghostTouch,true);
assert.equal(bodied.target.currentHp,200,'it cannot harm a body');
assert.equal(strike(GHOST,{traits:['undead']},.999).target.currentHp,200,'not even on a critical hit');
const comrade={...owner(GHOST),id:'friend',sourceCharacterId:'friend-sheet',x:hero.x+1,consumables:[],heldItemHands:{},carriedItems:[]};
assert.deepEqual(coatingTargets([owner(GHOST),comrade],'hero','oil',g.strike).map(t=>t.ownerId),['hero'],'nobody else\'s weapon');
assert.match(applyCoatingIssue([owner(GHOST,{weapons:[{...w,isRanged:true}]})],'hero','oil',{ownerId:'hero',weaponId:w.id},g.strike)!,/own melee weapon/);
// Statue Skin Salve takes all three actions and resists two damage types.
const stony=(actionsRemaining:number)=>dispatchCombatAction(initialCombatantSnapshot([owner(STATUE,{actionsRemaining})]),applyCoatingRequest('stone','hero',jarOf(STATUE),{ownerId:'hero'}),0,g,{next:()=>.5});
assert.ok(!completed(stony(2)));
const statue=find(stony(3).snapshot.state,'hero');
assert.equal(statue.actionsRemaining,0);
const lost=(damageType:string)=>statue.currentHp-applyCombatDamage([statue],{targetId:'hero',rawDamage:10,damageType},'enemy',()=>1).state[0].currentHp;
assert.deepEqual(['piercing','slashing','bludgeoning'].map(lost),[7,7,10]);
assert.match(chooseCoatingTarget([owner(STATUE,{actionsRemaining:2})],'hero','oil',g as never,()=>assert.fail('no choice'),()=>assert.fail('not applied'))!,/three actions/);
// The one-action activity cannot be used to apply it.
assert.ok(!completed(dispatchCombatAction(initialCombatantSnapshot([owner(STATUE,{actionsRemaining:3})]),{...applyCoatingRequest('cheat','hero',jarOf(STATUE),{ownerId:'hero'}),actionId:'basic:apply-coating'},0,g,{next:()=>.5})));
// Saints' Balm heals 3d8+10 and leaves nothing behind.
const blessed=applied(SAINTS,{currentHp:10,maxHp:200});
assert.deepEqual([blessed.currentHp,blessed.conditions],[10+15+10,[]]);
// Session 2 gives a real jar, also to saves that hold the reward's old name.
for(const name of ['Ghost Oil','Ghost Oil & Vaelen Heirloom Locket']){const jar=matchLootToConsumable(name,'cache')!;assert.ok(isCoatingDose(jar)&&jar.equipmentSourceId===GHOST,name);}

// The shop and loot give the published oil, and it can be carried and drawn.
const bought=matchLootToConsumable('Oil of Potency','test')!;
assert.ok(isCoatingDose(bought)&&bought.equipmentSourceId===POTENCY&&!bought.appliesConditionToSelf);
assert.ok(ownedDrinkStack({consumables:[bought]},{id:'x',name:bought.name,category:'consumable',linkedConsumableId:bought.id,quantity:1,carryState:'stowed',hands:1} as never));
console.log('Oils: live runes, armor, hands, reach, duration and stock');
