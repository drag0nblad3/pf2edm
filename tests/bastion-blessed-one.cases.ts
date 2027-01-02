import assert from 'node:assert/strict';
import type {CharacterSheet,Combatant} from '../src/types/pf2e';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {acquireAdvancementFeat,advancementFeatCandidates,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {buildCastOptions} from '../src/lib/spellcasting';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {refocusGain} from '../src/lib/dailyResources';
import {initializeCombatants} from '../src/lib/combatEngine';
import {shieldedStrideActive} from '../src/lib/rules/combat/classFeatPassives';
import {levelSixSaveModifiers} from '../src/lib/rules/combat/levelSixClassFeats';
import {allyShieldBlockFeat} from '../src/lib/rules/combat/spiritShields';
import {DRIVE_BACK} from '../src/lib/rules/integration/ancestryActionIds';
import {acceleratingTouchSpeedBonusFt} from '../src/lib/rules/integration/classFeatsL4CoreRest';
import {executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,withSpellshape} from '../src/lib/rules/integration/compiledSpellRequests';
import {layOnHandsConditions,mercyConditions} from '../src/lib/rules/integration/devotionFeats';
import {blessedConditions} from '../src/lib/rules/integration/spellshapeRiders';
import {act,creature,encounter,geometry,rolls} from './support/castingBoard';

const made=(className:string,level:number,freeArchetypeFeats:string[],dedicationChoices:object={},over:object={})=>buildCharacterSheetFromDraft({...createRecommendedDraft(className,level),name:'Tester',ancestryName:'Human',
 selectedFeats:[],freeArchetypeFeats,dedicationChoices,...over} as never);
const board=(pc:CharacterSheet,over:Partial<Combatant>={}):Combatant=>({...initializeCombatants([{...pc,id:'hero'}],encounter,[]).find(c=>c.side==='pc')!,id:'hero',x:5,y:5,zFt:0,actionsRemaining:3,reactionAvailable:true,heroPoints:0,...over});
const archetype=(name:string,level:number)=>({...classifyImportedFeat(name,'Archetype',level),slot:'Free Archetype '+level});

// The class feats each archetype lists are archetype feats at its own level, for characters with its dedication.
{
 const names=(pc:CharacterSheet)=>{const i=(advancementFeatSlots(pc.className,pc.level,true)??[]).findIndex(s=>s.kind==='free-archetype');return new Set(advancementFeatCandidates(pc,i,undefined,true).map(c=>c.feat.n));};
 const blessed=names(made('Cleric',6,['Blessed One Dedication','Blessed Sacrifice'])),none=names(made('Cleric',6,[]));
 assert.deepEqual(['Mercy','Accelerating Touch'].map(n=>[blessed.has(n),none.has(n)]),[[true,false],[true,false]]);
 const bastion=made('Fighter',8,['Bastion Dedication','Disarming Block','Nimble Shield Hand']);
 assert.ok(names(bastion).has('Drive Back'),JSON.stringify(bastion.feats.map(f=>f.name)));
 const warrior=made('Druid',8,['Bastion Dedication','Everstand Stance','Shielded Stride','Shield Warden']);
 assert.deepEqual(['Everstand Stance','Shielded Stride','Shield Warden'].map(n=>warrior.feats.find(f=>f.name===n)?.category),['Archetype','Archetype','Archetype'],JSON.stringify(warrior.feats.map(f=>f.name)));
}
// They work for another class, and only with the dedication.
{
 const feats=[archetype('Bastion Dedication',2),archetype('Shielded Stride',6),archetype('Reflexive Shield',8),archetype('Shield Warden',8)];
 const guard={...board(made('Ranger',8,[])),feats,shieldHeld:true,shield:{name:'Steel Shield',hardness:5,maxHp:20,currentHp:20,acBonus:2},conditions:[{name:'Shield Raised'}]} as unknown as Combatant,ally={...guard,id:'ally',x:6,feats:[]} as Combatant;
 const has=(c:Combatant)=>[shieldedStrideActive(c),levelSixSaveModifiers(c,'reflex').length>0,allyShieldBlockFeat(c,ally)];
 assert.deepEqual([has(guard),has({...guard,feats:feats.slice(1)})],[[true,true,true],[false,false,false]]);
}
// Mercy: chosen at creation or when levelling up.
const BLESSED=['Blessed One Dedication','Blessed Sacrifice','Mercy','Blessed Spell'];
const healer=(option?:string)=>made('Cleric',8,BLESSED,option?{Mercy:{option}}:{});
{
 assert.deepEqual([healer(),healer('Mercy of the Mind')].map(pc=>pc.feats.find(f=>f.name==='Mercy')?.extra),['Mercy of the Body','Mercy of the Mind']);
 assert.ok(healer().feats.some(f=>f.name==='Blessed Spell'));
 assert.ok(!made('Fighter',8,BLESSED).feats.some(f=>f.name==='Blessed Spell'),'it needs spell slots');
 assert.equal(refocusGain(made('Fighter',2,['Blessed One Dedication']),undefined,0),1,'the archetype can Refocus');
 assert.deepEqual(mercyConditions(board(healer('Mercy of the Mind'))),['Fleeing','Frightened','Stupefied']);
 // Invigorating Mercy, entered by hand: class feat 6, or 8 for a Blessed One, and only with Mercy.
 const keen=made('Cleric',8,['Blessed One Dedication','Blessed Sacrifice','Mercy','Invigorating Mercy'],{Mercy:{option:'Mercy of the Mind'}});
 assert.deepEqual(layOnHandsConditions(board(keen)),['Fleeing','Frightened','Stupefied','Clumsy','Enfeebled']);
 assert.deepEqual(layOnHandsConditions(board(healer('Mercy of the Mind'))),['Fleeing','Frightened','Stupefied']);
 const champion=buildCharacterSheetFromDraft({...createRecommendedDraft('Champion',6),selectedFeats:['Mercy','Invigorating Mercy'],dedicationChoices:{Mercy:{option:'Mercy of the Mind'}}} as never);
 assert.ok(layOnHandsConditions(board(champion)).includes('Clumsy'),JSON.stringify(champion.feats.map(f=>f.name)));
 const lacks=(className:string,feats:string[],name:string)=>!made(className,8,feats).feats.some(f=>f.name===name);
 assert.ok(lacks('Cleric',['Blessed One Dedication','Blessed Sacrifice','Accelerating Touch','Invigorating Mercy'],'Invigorating Mercy'));
 assert.ok(lacks('Druid',['Bastion Dedication','Disarming Block','Everstand Strike'],'Everstand Strike'),'it needs Everstand Stance');
 const pc=made('Cleric',6,['Blessed One Dedication','Blessed Sacrifice']),slotIndex=(advancementFeatSlots(pc.className,6,true)??[]).findIndex(s=>s.kind==='free-archetype');
 const took=acquireAdvancementFeat(pc,{slotIndex,sourceId:lookupCompendiumFeat('Mercy')!.sourceId!,extra:'Mercy of Grace'},true);
 assert.ok(took.ok,JSON.stringify(took));
 assert.deepEqual(mercyConditions(board(took.character)),['Clumsy','Grabbed','Paralyzed']);
 const touch={...board(pc),feats:[...board(pc).feats!,archetype('Accelerating Touch',6)]} as Combatant;
 assert.deepEqual([acceleratingTouchSpeedBonusFt(touch),acceleratingTouchSpeedBonusFt(board(pc))],[10,0]);
}
// A cast: Lay on Hands ends clumsy, which this Mercy alone does not cover.
{
 const me=board(made('Cleric',8,['Blessed One Dedication','Blessed Sacrifice','Mercy','Invigorating Mercy'],{Mercy:{option:'Mercy of the Mind'}}));
 const ally={...board(made('Fighter',8,[])),id:'ally',name:'Ally',x:6,currentHp:20,conditions:[{name:'Clumsy',value:1,sourceId:'foe',applicationId:'hex',counteractTarget:{kind:'spell',rank:2,dc:18}}]} as unknown as Combatant;
 const option=buildCastOptions(me as never).find(o=>o.spell.name==='Lay on Hands')!,plain=compiledEffectSpellRequest('touch',{actorId:'hero',optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:1},['ally']);
 const touch=(caster:Combatant)=>executeCompiledEffectSpell(initialCombatantSnapshot([caster,ally,creature({x:15})]),{...plain,choices:{...plain.choices,devotionFeat:{kind:'mercy',condition:'Clumsy'}}},0,geometry('hero').strike!,rolls(15));
 const done=touch(me),healed=done.snapshot.state.find(c=>c.id==='ally')!;
 assert.equal(done.status,'completed',JSON.stringify((done as {issues?:unknown}).issues));
 assert.deepEqual([healed.conditions.some(c=>c.name==='Clumsy'),healed.currentHp>20],[false,true]);
 assert.notEqual(touch({...me,feats:me.feats!.filter(f=>f.name!=='Invigorating Mercy')}).status,'completed');
}
// Blessed Spell: a slot spell on one ally also tries to end a condition Mercy answers, once per 10 minutes.
{
 const me=board(healer('Mercy of the Mind')),ally={...board(made('Fighter',8,[])),id:'ally',name:'Ally',x:6,currentHp:20,conditions:[{name:'Frightened',value:2,sourceId:'foe',applicationId:'scare',counteractTarget:{kind:'spell',rank:2,dc:18}}]} as unknown as Combatant,foe=creature({x:15});
 const state=[me,ally,foe],option=buildCastOptions(me as never).find(o=>o.spell.name==='Heal'&&o.kind==='prepared')!,g=geometry('hero').strike!;
 assert.ok(option,JSON.stringify(buildCastOptions(me as never).map(o=>[o.spell.name,o.kind])));
 assert.deepEqual([blessedConditions(state,'hero',['ally']),blessedConditions(state,'hero',['hero'])],[['Frightened'],[]]);
 const heal=(s:Combatant[],shape:string,d20:number,targetId='ally',o=option)=>{
  const request=compiledEffectSpellRequest('bless',{actorId:'hero',optionKey:o.key,rank:o.defaultRank??o.spell.rank,actionCost:2},[targetId]);
  return executeCompiledEffectSpell(initialCombatantSnapshot(s),withSpellshape(request,shape as never),0,g,rolls(d20));
 };
 const done=heal(state,'blessed:Frightened',15);
 assert.equal(done.status,'completed',JSON.stringify((done as {issues?:unknown}).issues));
 const after=done.snapshot.state,at=(s:readonly Combatant[],id:string)=>s.find(c=>c.id===id)!;
 assert.deepEqual([at(after,'ally').conditions.some(c=>c.name==='Frightened'),at(after,'ally').currentHp>20,at(after,'hero').actionsRemaining],[false,true,0]);
 const failed=heal(state,'blessed:Frightened',1);
 assert.deepEqual([failed.status,at(failed.snapshot.state,'ally').conditions.some(c=>c.name==='Frightened')],['completed',true]);
 const again=after.map(c=>c.id==='hero'?{...c,actionsRemaining:3}:c.id==='ally'?{...c,conditions:ally.conditions}:c),blocked=(r:ReturnType<typeof heal>)=>r.status!=='completed';
 assert.ok(blocked(heal(again,'blessed:Frightened',15)),'once per 10 minutes');
 assert.ok(blocked(heal(state,'blessed:Stupefied',15))&&blocked(heal(state,'blessed:Blinded',15))&&blocked(heal(state,'blessed:Frightened',15,'hero')));
 const bare=state.map(c=>c.id==='hero'?{...c,feats:c.feats!.filter(f=>f.name!=='Blessed Spell')}:c);
 assert.ok(blocked(heal(bare,'blessed:Frightened',15)));
}
// Drive Back: the Shove is rolled before the attack, costs it 1, and moves the foe afterwards.
{
 const claw={id:'claw',name:'Claw',attackBonus:14,damageDice:1,damageDie:6,damageBonus:4,damageType:'slashing',traits:[],isRanged:false,reachFt:5,reload:0,propertyRunes:[],weaponCategory:'unarmed',group:'brawling'} as never;
 const shield={name:'Steel Shield',hardness:5,maxHp:20,currentHp:20,acBonus:2};
 const guard={...board(made('Fighter',8,['Bastion Dedication','Disarming Block','Nimble Shield Hand','Drive Back'])),shieldHeld:true,shield,conditions:[{name:'Shield Raised'}],actionsRemaining:0,attacksThisTurn:2,x:5,y:5} as unknown as Combatant;
 const ally={...board(made('Wizard',8,[])),id:'ally',name:'Ally',x:5,y:6,reactionAvailable:false} as Combatant,foe=creature({x:6,y:5,level:6,saves:{fortitude:14,reflex:6,will:6},weapons:[claw]});
 assert.ok(guard.feats!.some(f=>f.publishedFeatSourceId===DRIVE_BACK));
 const play=(d20:number[],use=true,me=guard,prey=ally)=>{
  let offered=false;
  const done=act([me,prey,foe],strikeRequest('hit','foe','ally','claw'),{turnOwnerId:'foe',windows:true,d20,answer:choices=>{const c=choices.find(c=>c.id.includes(DRIVE_BACK));offered||=!!c;return use&&c?c.id:null;}});
  const attack=done.snapshot.receipts[0]?.events.filter(e=>e.type==='check.before'&&e.data.kind==='attack'&&e.actorId==='foe').at(-1)?.data;
  return {...done,offered,bonus:Number(attack?.bonus)};
 };
 const held=play([15]),passed=play([15],false),missed=play([2]),prone=play([1]);
 assert.ok(held.offered);
 assert.equal(held.bonus-passed.bonus,-1);
 assert.deepEqual([held.at('foe').x,held.at('hero').reactionAvailable,held.at('hero').attacksThisTurn],[7,false,2]);
 assert.ok(held.lost('ally')>0,'the attack still lands before the foe is moved');
 assert.deepEqual([passed.at('foe').x,passed.at('hero').reactionAvailable],[6,true]);
 assert.deepEqual([missed.at('foe').x,missed.bonus-passed.bonus],[6,0]);
 assert.ok(prone.at('hero').conditions.some(c=>c.name==='Prone'));
 assert.ok(!play([15],true,{...guard,conditions:[]}).offered,'the shield must be raised');
 assert.ok(!play([15],true,{...guard,x:5,y:4}).offered,'the ally must be adjacent');
 assert.ok(!play([15],true,{...guard,reactionAvailable:false}).offered);
}
console.log('Bastion and Blessed One: extra feats, Mercy choices, Blessed Spell and Drive Back passed.');
