import assert from 'node:assert/strict';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledAreaSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {conditionInteractChoices,conditionInteractRequest} from '../src/lib/rules/integration/conditionInteractRecovery';
import {checkState} from '../src/lib/rules/integration/encounterCheckpointState';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {Combatant} from '../src/types/pf2e';

/** Rank 4 spells that hold, feed their caster, spare a kind or wear away as the target is struck. */
const foe:Combatant={...saveEnemy,currentHp:300,maxHp:300,tempHp:0,resistances:[],weaknesses:[],immunities:[],conditions:[],traits:['humanoid']};
type Tradition='arcane'|'divine'|'primal'|'occult';
function caster(name:string,tradition:Tradition,focus=false):Combatant{
 const spell=resolveSpellEntry(name,4,focus?'focus':tradition,7,focus);
 assert.equal(spell.manualOnly,false,name);
 return {...spellHero,level:7,tempHp:0,actionsRemaining:3,conditions:[],...(focus?{focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell]}:{}),spellcasters:[{...directCaster,tradition,slotsMax:{4:1},slotsUsed:{},spells:focus?[]:[spell]}]};
}
/** Cast at one creature, or as an area laid toward it; every die shows the same. */
function cast(me:Combatant,others:Combatant[],die:number,area=false):Combatant[]{
 const state=[me,...others],option=buildCastOptions(me)[0],choice={actorId:me.id,optionKey:option.key,rank:4,actionCost:2 as const};
 const request=area?compiledAreaSpellRequest('rank4',choice,option.spell.targetType==='emanation'?undefined:{x:others[0].x,y:others[0].y},state,option.spell,spellGeometry)!:compiledEffectSpellRequest('rank4',choice,others[0].id);
 const result=executeCompiledEffectSpell(initialCombatantSnapshot(state),request,0,spellGeometry,{next:()=>die});
 if(result.status!=='completed')throw Error(JSON.stringify(result).slice(0,900));
 const after=result.snapshot.state as Combatant[];
 checkState(after);
 return after;
}
const near=(me:Combatant,over:Partial<Combatant>={}):Combatant=>({...foe,x:me.x+1,y:me.y,...over});
const names=(c:Combatant)=>c.conditions.map(k=>k.name).sort();
{
 // Vampiric Maiden: a target that fails can get free with an Interact, and the caster drinks the void damage.
 const me=caster('Vampiric Maiden','divine'),failed=cast({...me},[near(me,{saves:{fortitude:12,reflex:0,will:0}})],0.05);
 const held=failed[1].conditions.find(k=>k.name==='Immobilized')!;
 assert.ok(held);assert.ok(failed[0].tempHp>0);
 const critical=cast(me,[near(me)],0)[1];
 assert.ok(names(critical).includes('Immobilized'));assert.deepEqual(conditionInteractChoices(critical),[],'a critical failure has to Escape');
 // A creature of the undead is dealt no void damage, so it gives none.
 const undead=cast(me,[near(me,{traits:['undead'],immunities:['void']})],0);
 assert.equal(undead[0].tempHp,0);
 // Every die shows 1: 4 void damage doubled is 8, and resistance 3 leaves 5 to drink.
 assert.equal(cast(me,[near(me)],0)[0].tempHp,8);assert.equal(cast(me,[near(me,{resistances:[{type:'void',value:3}]})],0)[0].tempHp,5);
 const choice=conditionInteractChoices(failed[1])[0];
 if(choice){
  const ready=failed.map(c=>c.id===failed[1].id?{...c,actionsRemaining:3}:c),g={encounter:spellGeometry.encounter,tileMap:spellGeometry.tileMap,strike:{...spellGeometry,turnOwnerId:failed[1].id}};
  const freed=dispatchCombatAction(initialCombatantSnapshot(ready),conditionInteractRequest('free',failed[1].id,choice.applicationId!),0,g,{next:()=>0});
  const c=(freed.snapshot.state as Combatant[])[1];
  assert.equal(c.actionsRemaining,2);assert.ok(!names(c).includes('Immobilized'));
 }else assert.fail('a failure can be ended with an Interact');
}
{
 // Freezing Touch: the target is off-guard only while the ice holds it.
 const me=caster('Freezing Touch','primal'),after=cast(me,[near(me)],0)[1];
 assert.deepEqual(names(after).filter(n=>n!=='Persistent Damage'),['Immobilized','Off-Guard']);
 assert.equal(after.currentHp,300,'the cold is persistent only');
}
{
 // Roar of the Dragon: the dragon beside the caster's enemy is left alone.
 const me=caster('Roar of the Dragon','divine',true),after=cast(me,[near(me),near(me,{id:'dragon',y:me.y+1,traits:['dragon']})],0,true);
 assert.ok(names(after[1]).includes('Frightened'));assert.deepEqual(names(after[2]),[]);
}
{
 // Life-Draining Roots: temporary Hit Points for the living creature, none for the construct.
 const me=caster('Life-Draining Roots','primal'),one=(traits:string[])=>cast(me,[near(me,{traits})],0,true);
 assert.equal(one(['humanoid'])[0].tempHp,1);assert.equal(one(['construct'])[0].tempHp,0);
 assert.ok(one(['construct'])[1].currentHp<300);
}
const cloaked=(name:string)=>{const me=caster(name,'primal');return cast(me,[near(me,{side:'pc',id:'friend',sourceCharacterId:'friend'})],0.5)[1];};
const left=(c:Combatant)=>{const d=c.compiledEffects?.groups[0]?.duration;return d?.kind==='turns'?d.remaining*6:undefined;};
const struck=(c:Combatant,rawDamage:number,damageType:string,extra:object)=>applyCombatDamage([c],{targetId:c.id,rawDamage,damageType,isCrit:false,extra:{packets:[{type:damageType,amount:rawDamage}],nowSeconds:600,damageSource:{magical:false,ghostTouch:false,materials:[]},...extra}},c.id,()=>1).state[0];
{
 // Mountain Resilience: each hit takes a minute, even one the stone stops whole.
 const c=cloaked('Mountain Resilience'),full=left(c)!;
 assert.equal(full,1200);
 const hit=struck(c,3,'slashing',{strike:true});
 assert.equal(hit.currentHp,300);assert.equal(left(hit),full-60);
 assert.equal(left(struck(c,20,'fire',{strike:true})),full,'fire is not one of the three');
 assert.equal(left(struck(c,20,'slashing',{})),full,'not an attack');
 // A published enemy's Strike is of ordinary make unless its stat block says otherwise, so the stone stops it.
 const bite=(id:string)=>{const e=initializeCombatants([],{...spellGeometry.encounter,terrainTiles:[],pcSpawns:[],enemies:[instantiateCreature({compendiumId:id,id:'biter',spawnX:3,spawnY:3})]},[]).find(x=>x.side==='enemy')!;return strikeDamageSource(e,e.weapons.find(w=>w.name==='Jaws')!);};
 const tyrannosaurus=bite('pathfinder-monster-core:tpNP1UooPPHMyZye');
 assert.deepEqual(tyrannosaurus?.materials,[]);assert.equal(struck(c,20,'piercing',{strike:true,damageSource:tyrannosaurus}).currentHp,285);
 assert.equal(bite('pathfinder-monster-core-2:Zh8awPHA7DZxTboc')?.materials,undefined,'a house drake has silver in its teeth');
 assert.equal(struck(c,20,'piercing',{strike:true,damageSource:{materials:['adamantine']}}).currentHp,280);
 // Roots are not adamantine either: 8d6 at their lowest, doubled, is 16, and the stone stops 5.
 const roots=caster('Life-Draining Roots','primal'),after=(c:Combatant)=>cast(roots,[c],0,true)[1].currentHp;
 assert.deepEqual([after({...c,compiledEffects:undefined}),after(c)],[284,289]);
 let worn=c;for(let i=0;i<20;i++)worn=struck(worn,1,'piercing',{strike:true});
 assert.equal(worn.compiledEffects,undefined);
 assert.equal(struck(worn,8,'piercing',{strike:true}).currentHp,292,'the resistance ends with it');
}
{
 // Glass Form: any damage it resists or is weak to wears it, and it can Hide while concealed.
 const c=cloaked('Glass Form'),full=left(c)!;
 assert.equal(full,600);
 assert.equal(left(struck(c,20,'cold',{})),full-60);assert.equal(left(struck(c,20,'fire',{})),full);
 assert.equal(struck(c,20,'sonic',{}).currentHp,275);
 const seen=getTargetVisibilityState({...foe,x:c.x+2,y:c.y},c,spellGeometry.encounter,spellGeometry.tileMap,[],[]);
 assert.equal(seen.state,'concealed');assert.equal(seen.flatCheckDC,5);
}
