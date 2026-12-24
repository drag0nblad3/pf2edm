// A status bonus to a spell's damage, when its one roll deals several types: the
// caster says which type gets it, and every creature hit takes it there once.
import assert from 'node:assert/strict';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {anyBonusType,compiledAreaSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell,previewCompiledEffectSpell,spellBonusTypeOptions,withBonusType} from '../src/lib/rules/integration/atomicSpellEffect';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {addSpellStatusDamage} from '../src/lib/spellEffects';
import {person} from '../scripts/fuzz-reaction-entries';
import type {Combatant,CombatEncounterData,SpellcasterProfile} from '../src/types/pf2e';

export function spellBonusTypeCases(){
 const encounter={id:'types',name:'Types',gridWidth:40,gridHeight:20,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
 const g={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'caster',defensiveWindows:true,outcomeWindows:true,nowSeconds:600} as never;
 const cast=(name:string,rank:number,className:string,foe:Partial<Combatant>,type?:string)=>{
  const spell=resolveSpellEntry(name,rank,'primal',rank*2-1,false)!;
  const caster=person({id:'caster',name:'Seoni',side:'pc',className,level:rank*2-1,x:2,y:10,actionsRemaining:3,freeHands:2,
   spellcasters:[{name:'Test',tradition:'primal',castingType:'spontaneous',ability:'cha',attackBonus:10,spellDC:30,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]} as unknown as SpellcasterProfile]} as Partial<Combatant>);
  const people=[caster,person({id:'foe',name:'Foe',side:'enemy',level:1,x:14,y:10,currentHp:500,maxHp:500,saves:{fortitude:15,reflex:15,will:15},...foe} as Partial<Combatant>)],option=buildCastOptions(caster).find(o=>o.spell.name===name)!,start=initialCombatantSnapshot(people),selection={actorId:'caster',optionKey:option.key,rank,actionCost:Number(spell.actions) as 2};
  const plain=spell.targetType==='aoeBurst'?compiledAreaSpellRequest('cast',selection,{x:14,y:10},people,option.spell,g)!:compiledEffectSpellRequest('cast',selection,'foe'),request=type?withBonusType(plain,type):plain;
  const allowed=previewCompiledEffectSpell(start,request,g,option.spell),options=spellBonusTypeOptions(people,plain,g,option.spell);
  // Every die lands on 9 of 20 or its like: DC 30 against 15 is a failure.
  const lost=allowed.allowed?500-executeCompiledEffectSpell(start,request,0,g,{next:()=>.4},option.spell).snapshot.state.find(c=>c.id==='foe')!.currentHp:undefined;
  return {options,lost,any:previewCompiledEffectSpell(start,anyBonusType(people,plain,g,option.spell),g,option.spell).allowed};
 };
 for(const [name,rank,types] of [['Thunderstrike',3,['electricity','sonic']],['Ice Storm',4,['bludgeoning','cold']]] as const){
  const plain=cast(name,rank,'Druid',{});
  assert.deepEqual(plain.options.types,[],name);assert.ok(plain.lost! >0);
  const asked=cast(name,rank,'Sorcerer',{});
  assert.deepEqual({...asked.options,types:[...asked.options.types].sort()},{amount:rank,types});assert.equal(asked.lost,undefined,name);assert.equal(asked.any,true);
  for(const type of types){
   assert.equal(cast(name,rank,'Sorcerer',{},type).lost,plain.lost!+rank,name+type);
   // It really is damage of that type.
   const immune={immunities:[types.find(t=>t!==type)!]} as Partial<Combatant>;
   assert.equal(cast(name,rank,'Sorcerer',immune,type).lost,cast(name,rank,'Druid',immune).lost!+rank,name+type+' alone');
  }
  assert.equal(cast(name,rank,'Sorcerer',{},'acid').lost,undefined);
 }
 // One status bonus counts: the higher of the chosen type's and Burn It!'s, which is only for fire.
 const goblin={level:9,feats:[{name:'Burn It!',level:1}]} as never,mixed=[{type:'fire',amount:5},{type:'sonic',amount:5}];
 assert.deepEqual(addSpellStatusDamage(mixed,3,goblin,4,'sonic').map(p=>p.amount),[5,8]);
 assert.deepEqual(addSpellStatusDamage(mixed,1,goblin,4,'sonic').map(p=>p.amount),[7,5]);
}
