import type {Combatant} from '../src/types/pf2e';
import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledAreaSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';

// Ordinary acquired focus casts; one saving throw per recipient and no damage roll.
for(const [name,rank,level] of [['Ashen Wind',1,1],['Ashen Wind',3,5],['Horrific Visage',3,5],['Horrific Visage',5,9]] as const){
 const ash=name==='Ashen Wind',spell=resolveSpellEntry(name,rank,'focus',level,true);
 const caster={...spellHero,x:0,y:0,level,heroPoints:0,focusPointsCurrent:2,focusPointsMax:2,focusSpells:[spell],conditions:[],spellcasters:[{...directCaster,tradition:ash?'divine' as const:'occult' as const,spellDC:17,slotsMax:{},slotsUsed:{},spells:[]}]};
 const enemy={...saveEnemy,x:ash?5:2,y:0,currentHp:100,maxHp:100,tempHp:0,saves:{fortitude:7,reflex:7,will:7},conditions:[],immunities:[],resistances:[],weaknesses:[]};
 const peer={...enemy,id:'area-condition-peer',x:enemy.x+1};
 const ally={...enemy,id:'area-condition-ally',side:'pc' as const,y:1};
 const outside={...enemy,id:'area-condition-outside',x:9,y:9};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:12,gridHeight:12,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,enemy,peer,ally,outside]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option);assert.equal(option.spell.manualOnly,false);assert.equal(option.spell.damageFormula,undefined);
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
 const request=compiledAreaSpellRequest('area-condition:'+name+':'+rank,selection,ash?{x:enemy.x,y:enemy.y}:undefined,initial.state,option.spell,geometry)!;
 assert.ok(request);assert.deepEqual(request.targetIds,ash?[enemy.id,peer.id,ally.id]:[enemy.id,peer.id]);
 const forged={...request,targetIds:ash?request.targetIds.slice(1):[...request.targetIds,ally.id]};
 assert.equal(previewCompiledEffectSpell(initial,forged,geometry).allowed,false);
 const preview=previewCompiledEffectSpell(initial,request,geometry);assert.ok(preview.allowed,JSON.stringify(preview));
 for(const [natural,degree,index] of [[1,'criticalFailure',0],[5,'failure',1],[10,'success',2],[20,'criticalSuccess',3]] as const){
  let rolls=0;
  const result=executeCompiledEffectSpell(initial,{...request,id:request.id+':'+degree},0,geometry,{next:()=>{rolls++;return (natural-.5)/20;}});
  assert.equal(result.status,'completed',name+': '+JSON.stringify(result));if(result.status!=='completed')throw Error('Missing area condition receipt');
  const origin=result.snapshot.state.find(a=>a.id===caster.id)!;
  assert.equal(origin.actionsRemaining,1);assert.equal(origin.focusPointsCurrent,1);
  assert.equal(rolls,request.targetIds.length,'No damage or additional rolls');
  const expected=(ash||rank<5?[2,1,0,0]:[3,2,1,0])[index],condition=ash?'Sickened':'Frightened';
  for(const id of request.targetIds){
   const actor:Combatant=result.snapshot.state.find(a=>a.id===id)!;
   assert.equal(actor.currentHp,100);
   const applied=actor.conditions.find(c=>c.name===condition);
   assert.equal(applied?.value??0,expected,name+' '+degree);
   if(ash&&expected)assert.equal(applied?.spellDC,17);
   assert.equal(actor.conditions.some(c=>c.name==='Fleeing'),!ash&&rank>=5&&degree==='criticalFailure');
  }
  for(const id of [outside.id,...(!ash?[ally.id]:[])]){
   const actor:Combatant=result.snapshot.state.find(a=>a.id===id)!;
   assert.equal(actor.currentHp,100);assert.deepEqual(actor.conditions,[]);
  }
 }
}
