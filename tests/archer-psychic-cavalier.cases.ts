import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {acquireAdvancementFeat,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {buildCastOptions} from '../src/lib/spellcasting';
import {findDedication} from '../src/data/archetypes/dedications';
import {PSYCHIC_MINDS} from '../src/data/characterBuilder/classes';
import {createdPsiOptions,standardPsiChoices} from '../src/lib/rules/spellcasting/archetypePsychic';
import {dispatchCombatAction,equipmentRequest,initialCombatantSnapshot,moveRequest,quickShotRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {strikeVariantRequest} from '../src/lib/rules/integration/strikeVariants';
import {staggeringFireRequest} from '../src/lib/rules/integration/staggeringFire';
import {CROSSBOW_TERROR} from '../src/lib/rules/integration/gunslingerReloadDemoralize';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {auraSaveModifiers} from '../src/lib/rules/integration/commanderBannerAura';
import {mountedOrders} from '../src/lib/rules/integration/minionCommand';
import {mountRequest} from '../src/lib/rules/integration/mountAction';
import {hurtByFall} from '../src/lib/rules/integration/auraStanceTerrain';
import {ownedCriticalSpecialization} from '../src/lib/rules/imports/ownedStrikeRules';
import {getConditionValue,hasCondition} from '../src/lib/rules/combat/conditionState';
import {conditionInteractChoices} from '../src/lib/rules/integration/conditionInteractRecovery';
import {meleeReachFt} from '../src/lib/rules/combat/sizeEffects';
import {act,cast,creature,endTurn,geometry,hero as built,rolls} from './support/castingBoard';
import {hero,sword} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const feat=(name:string,level:number)=>({...classifyImportedFeat(name,'Archetype',level),slot:'Free Archetype '+level});
const refused=(state:Combatant[],r:Parameters<typeof act>[1],turn:string)=>{
 const done=dispatchCombatAction(initialCombatantSnapshot(state),r,0,geometry(turn),rolls(12)) as {route:{route:string;result?:{status:string}}};
 assert.ok(done.route.route!=='resolver'||done.route.result?.status!=='completed',r.actionId+' should be refused');
};

// Archer: every feat with a real bow or crossbow.
{
 const arm=(name:string,extra:Partial<WeaponAttack>):WeaponAttack=>{const item=lookupEquipmentByName(name)!;return {...sword,attackBonus:18,id:name.toLowerCase(),name,equipmentSourceId:item.id,group:item.group,weaponCategory:item.category,isRanged:true,loaded:true,handsRequired:2,attackHands:2,traits:[...item.t],damageDie:8,damageType:'piercing',...extra} as WeaponAttack;};
 const bow=arm('Shortbow',{rangeIncrement:60,reload:0} as never),crossbow=arm('Crossbow',{rangeIncrement:120,reload:1} as never);
 const archer={...hero,className:'Ranger',classDC:26,level:8,x:5,y:5,skills:{intimidation:18},skillRanks:{intimidation:4},attackProfRank:4,weaponProfRank:4,heldWeaponHands:{crossbow:2},freeHands:0,shieldHeld:false,languages:['common'],actionsRemaining:3,weapons:[crossbow,bow],
  feats:[feat('Archer Dedication',2),feat('Quick Shot',4),feat('Crossbow Terror',6),feat('Staggering Fire',6),feat("Archer's Aim",8)]} as Combatant;
 const foe=creature({languages:['common'],saves:{fortitude:6,reflex:6,will:10}});
 assert.deepEqual([bow,crossbow].map(w=>[ownedCriticalSpecialization(archer,w),ownedCriticalSpecialization({...archer,feats:[]},w)]),[[true,false],[true,false]]);
 const shot=act([archer,foe],strikeRequest('s','hero','foe','crossbow'),{d20:12}),empty=shot.state.find(c=>c.id==='hero')!;
 assert.ok(shot.lost('foe')>0&&empty.weapons[0].loaded===false);
 // The archer's critical specialization: a critical hit pins a foe beside a wall, until Athletics pulls the bolt free.
 const walled=(x:number)=>{const g=geometry('hero'),tiles=new Map([...g.tileMap,[x+',5',{x,y:5,terrain:'wall' as const}] as const]);return {...g,tileMap:tiles,strike:{...g.strike!,tileMap:tiles}};};
 const pin=(x:number,d20=18)=>dispatchCombatAction(initialCombatantSnapshot([archer,foe]),strikeRequest('pin','hero','foe','crossbow'),0,walled(x),rolls(d20)).snapshot.state.find(c=>c.id==='foe')!;
 assert.deepEqual([hasCondition(pin(10),'Immobilized'),hasCondition(pin(12),'Immobilized'),hasCondition(pin(10,3),'Immobilized')],[true,false,false]);
 assert.deepEqual(conditionInteractChoices(pin(10)).map(c=>c.name),['Immobilized']);
 const reload=(id:string)=>equipmentRequest(id,'hero',CROSSBOW_TERROR as never,{kind:'weapon',weaponId:'crossbow',diversionTargetId:'foe'});
 // Will DC 20 against +18: a 2 on the die fails at 20 only without the +2 that follows a crossbow hit.
 const scared=act(shot.state,reload('t'),{d20:10});
 assert.ok(getConditionValue(scared.at('foe'),'Frightened')>=1&&scared.me.weapons[0].loaded===true);
 assert.equal(scared.me.actionsRemaining,1);
 const atZero=(hit:boolean,d20:number)=>getConditionValue(act([{...archer,skills:{intimidation:5},weapons:[{...crossbow,loaded:false},bow],turnSourceUses:hit?[CROSSBOW_TERROR]:[]} as Combatant,foe],reload('b'+hit+d20),{d20}).at('foe'),'Frightened')>0;
 assert.deepEqual([atZero(false,13),atZero(true,13),atZero(false,15)],[false,true,true],'+2 after a crossbow hit');
 refused([{...archer,feats:[archer.feats![0]],weapons:[{...crossbow,loaded:false},bow]},foe],reload('no'),'hero');
 refused([archer,foe],reload('full'),'hero');
 const held={...archer,heldWeaponHands:{shortbow:2},weapons:[bow,crossbow]} as Combatant;
 const slowed=act([held,foe],staggeringFireRequest('f','hero','foe','shortbow'),{d20:5});
 assert.equal(slowed.at('foe').conditions.find(c=>c.name==='Staggering Fire')?.value,5);
 const aimed=act([held,foe],strikeVariantRequest('a','hero','feats:egmb8p3ZIYtx5aQN','foe','shortbow'),{d20:12});
 assert.ok(aimed.lost('foe')>0);assert.equal(aimed.me.actionsRemaining,1);
 const drawn=act([{...archer,heldWeaponHands:{},freeHands:2,weapons:[bow,crossbow]} as Combatant,foe],quickShotRequest('q','hero','foe','shortbow'),{d20:12});
 assert.ok(drawn.lost('foe')>0);assert.equal(drawn.me.actionsRemaining,2);
}

// Psychic: the dedication's cantrip belongs to the chosen mind, and Psi Development adds another with amps.
{
 const TAKEN=['Psychic Dedication','Basic Thoughtform','Psi Development'];
 const draft=(feats:string[],choices:object)=>({...createRecommendedDraft('Rogue',8),name:'Seer',ancestryName:'Human',ancestryFreeBoosts:['dex','cha'],backgroundFixedBoost:'dex',backgroundFreeBoost:'cha',freeBoostsLvl1:['con','dex','cha','wis'],freeArchetypeFeats:feats,dedicationChoices:choices}) as never;
 for(const o of findDedication('Psychic Dedication')!.option!.choices){
  const mind=o.name as keyof typeof PSYCHIC_MINDS;
  assert.deepEqual([...o.cantrips!],standardPsiChoices(mind,1).map(s=>s.name),mind);
  const names=buildCastOptions(buildCharacterSheetFromDraft(draft(TAKEN,{'Psychic Dedication':{option:mind}}))).filter(c=>c.psiAmp).map(c=>c.spell.name);
  assert.ok(names.length>=2,mind+': '+names);
 }
 const wave={'Psychic Dedication':{option:'The Oscillating Wave',cantrips:['Ignition']}};
 const alone=buildCharacterSheetFromDraft(draft(['Psychic Dedication'],wave));
 assert.deepEqual([alone.spellcasters[0].spells.map(s=>s.name),alone.focusPointsMax,buildCastOptions(alone).some(o=>o.psiAmp)],[['Ignition'],0,false]);
 const sheet=buildCharacterSheetFromDraft(draft(TAKEN,{...wave,'Psi Development':{option:'Thermal Stasis'}}));
 assert.deepEqual([sheet.spellcasters[0].spells.map(s=>s.name),sheet.focusPointsMax],[['Ignition','Thermal Stasis'],1]);
 assert.deepEqual(createdPsiOptions(sheet),['Frostbite','Thermal Stasis']);
 // In a fight: the amp spends the Focus Point and hits harder than the cantrip.
 const caster=built('Rogue',8,draft(TAKEN,{...wave,'Psi Development':{option:'Frostbite'}}) as never),foe=creature({x:8});
 const plain=cast([caster,foe],'Frostbite (Psi)',['foe'],{d20:5}),amped=cast([caster,foe],'Frostbite (Amp)',['foe'],{d20:5});
 assert.ok(plain.lost('foe')>0&&amped.lost('foe')>plain.lost('foe'));
 assert.deepEqual([plain.me.focusPointsCurrent,amped.me.focusPointsCurrent],[1,0]);
 // The same choice on reaching level 6.
 const six=buildCharacterSheetFromDraft({...(draft(['Psychic Dedication','Basic Thoughtform'],wave) as object),...{level:6}} as never);
 const late={...six,level:6},feat6=lookupCompendiumFeat('Psi Development')!,slotIndex=(advancementFeatSlots(late.className,6,true)??[]).findIndex(s=>s.kind==='free-archetype');
 const took=acquireAdvancementFeat(late,{slotIndex,sourceId:feat6.sourceId!,extra:'Frostbite'},true);
 assert.ok(took.ok,JSON.stringify(took).slice(0,300));
 assert.deepEqual([took.character.spellcasters[0].spells.map(s=>s.name),took.character.focusPointsMax],[['Ignition','Frostbite'],1]);
}

// Cavalier: orders, reach, banner and a soft landing.
{
 const all=['Born in the Saddle',"Cavalier's Banner","Cavalier's Charge",'Cushion Landing','Mounting Leap','Quick Mount','Reckless Riding Lunge'].map(n=>feat(n,4));
 const rider={...hero,level:8,x:5,y:5,size:'Medium',skills:{nature:16,athletics:12},skillRanks:{nature:4},weapons:[{...sword,weaponCategory:'martial'}],heldWeaponHands:{sword:1},actionsRemaining:3,reactionAvailable:true,currentHp:80,maxHp:80,tempHp:0,
  feats:[feat('Cavalier Dedication',2),...all,feat('Vaulting Gallop',6),feat('Dashing Pickup',6)]} as Combatant;
 const horse={...creature({id:'horse',name:'Horse',side:'pc',x:5,y:5,size:'Large',speedFt:40,maxHp:60,currentHp:60,actionsRemaining:0,reactionAvailable:false}),companionKind:'animal_companion',isMount:true,masterCombatantId:'hero'} as Combatant;
 const up=[{...rider,mountedOnId:'horse',mountedWidth:2},{...horse,mountedRiderId:'hero'}] as Combatant[];
 assert.deepEqual(mountedOrders(up[0],up[1]).map(o=>o[1]),['Charge','Vaulting Gallop']);
 // Vaulting Gallop: two Strides, over a foe that would block the way and without a reaction from it.
 const order=(id:string,actionId:string)=>({id,actionId,actorId:'hero',targetIds:['horse']});
 const walls=Array.from({length:24},(_,y)=>creature({id:'w'+y,x:8,y,size:'Medium',hasReactiveStrike:false} as never));
 const go=(state:Combatant[],id:string)=>dispatchCombatAction(initialCombatantSnapshot(state),moveRequest(id,'horse','stride',10,5),0,geometry('hero'),rolls(12)).snapshot.state.find(c=>c.id==='horse')!.x;
 const vault=act([...up,...walls],order('v','feats:km8ZBNKIlvnJexgc'));
 assert.deepEqual([vault.me.actionsRemaining,vault.at('horse').actionsRemaining],[1,2]);
 const plainOrder=act([...up,...walls],{id:'c',actionId:'basic:command-minion',actorId:'hero',targetIds:['horse']});
 assert.deepEqual([go(vault.state,'over'),go(plainOrder.state,'blocked')],[10,5]);
 assert.equal(endTurn(vault.state,'hero').find(c=>c.id==='horse')!.barrelsThroughIds,undefined);
 // Dashing Pickup: the mount comes, and getting on costs nothing more.
 const apart=[rider,{...horse,x:12}] as Combatant[];
 assert.deepEqual(mountedOrders(apart[0],apart[1]).map(o=>[o[1],o[2]]),[['Dashing Pickup',1],['Dashing Pickup, 2 Strides',2],['Dashing Pickup, 4 Strides',3]]);
 const called=act(apart,order('p','feats:nV29YjbLgRfEPXMR:3'));
 assert.deepEqual([called.me.actionsRemaining,called.at('horse').actionsRemaining],[0,4]);
 const beside=act(called.state,moveRequest('come','horse','stride',6,5),{turnOwnerId:'hero'});
 const on=act(beside.state,mountRequest('on','hero','horse',false));
 assert.deepEqual([on.me.mountedOnId,on.me.actionsRemaining,on.at('horse').actionsRemaining],['horse',0,3]);
 const off=act([{...on.me,actionsRemaining:1},on.at('horse')],mountRequest('off','hero','horse',true));
 assert.equal(off.me.actionsRemaining,0,'only the first Mount is free');
 refused([{...rider,feats:[rider.feats![0]]},apart[1]],order('x','feats:nV29YjbLgRfEPXMR'),'hero');
 // Reckless Riding Lunge: 5 more feet of reach until the end of the turn, from the saddle only.
 const lunge=act(up,l4ClassFeatRequest('l','hero','feats:ks47UekSCM8gek6M'));
 assert.deepEqual([meleeReachFt(up[0],up[0].weapons[0]),meleeReachFt(lunge.me,lunge.me.weapons[0])],[5,10]);
 const over=endTurn(lunge.state,'hero').find(c=>c.id==='hero')!;
 assert.equal(meleeReachFt(over,over.weapons[0]),5);
 refused([rider,horse],l4ClassFeatRequest('l2','hero','feats:ks47UekSCM8gek6M'),'hero');
 // Cavalier's Banner: Will against fear within 30 feet of the mount.
 const friend=creature({id:'friend',side:'pc',x:9,y:5}),far=creature({id:'far',side:'pc',x:20,y:5}),g=geometry('hero').strike!;
 const banner=(c:Combatant,traits:string[],save:'will'|'reflex'='will')=>auraSaveModifiers([...up,friend,far],c,save,traits,g).filter(m=>m.source==="Cavalier's Banner").length;
 assert.deepEqual([banner(friend,['fear']),banner(up[0],['fear']),banner(far,['fear']),banner(friend,['mental']),banner(friend,['fear'],'reflex')],[1,1,0,0,0]);
 // Cushion Landing: a 30-foot fall hurts like 15 feet, both of them, and nobody is prone.
 const falling=[{...rider,x:5,y:5},{...horse,x:8,y:5}] as Combatant[],landed=hurtByFall(falling,'hero',30,'hero'),me=landed.find(c=>c.id==='hero')!,mount=landed.find(c=>c.id==='horse')!;
 assert.deepEqual([me.mountedOnId,me.currentHp,mount.currentHp,me.reactionAvailable,hasCondition(me,'Prone')],['horse',73,53,false,false]);
 const hard=hurtByFall([{...falling[0],reactionAvailable:false},falling[1]],'hero',30,'hero').find(c=>c.id==='hero')!;
 assert.deepEqual([hard.currentHp,hasCondition(hard,'Prone')],[65,true]);
}
console.log('Archer, Psychic and Cavalier through level 8 passed.');
