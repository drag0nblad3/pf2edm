import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';

// Cleric Heal/Harm riders settle in the same native cast transaction.
{
 const feat=(name:string)=>({id:name,name,level:2,category:'Class'}) as unknown as NonNullable<Combatant['feats']>[number];
 const heal=resolveSpellEntry('Heal',1,'divine',1),harm=resolveSpellEntry('Harm',1,'divine',1);
 const cleric={...spellHero,level:2,heroPoints:0,className:'Cleric',x:0,y:0,feats:[feat('Communal Healing'),feat('Sap Life')],
  spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:19,slotsMax:{1:3},slotsUsed:{},spells:[heal,harm]}],currentHp:20,maxHp:50,saves:{fortitude:0,reflex:0,will:0}};
 const living=(id:string,x:number,side:'pc'|'enemy')=>({...saveEnemy,id,side,x,y:0,currentHp:20,maxHp:50,tempHp:0,traits:['humanoid'],resistances:[],weaknesses:[],immunities:[],conditions:[]});
 const ally=living('heal-ally',2,'pc'),other=living('heal-other',3,'pc'),far=living('heal-far',9,'pc'),foe=living('harm-foe',2,'enemy');
 const g={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:12,gridHeight:6},turnOwnerId:cleric.id};
 const cast=(c:typeof cleric,name:string,target:string,extra:Record<string,string>={},natural=.3)=>{
  const initial=initialCombatantSnapshot([c,ally,other,far,foe]),option=buildCastOptions(c).find(o=>o.spell.name===name)!;
  const base=compiledEffectSpellRequest('rider-'+name+':'+target,{actorId:c.id,optionKey:option.key,rank:1,actionCost:2},target);
  const request={...base,choices:{...base.choices,...extra}};
  const preview=previewCompiledEffectSpell(initial,request,g);
  if(!preview.allowed)return {allowed:false as const,preview};
  const done=executeCompiledEffectSpell(initial,request,0,g,{next:()=>natural});
  assert.equal(done.status,'completed',JSON.stringify(done).slice(0,500));
  return {allowed:true as const,hp:(id:string)=>done.snapshot.state.find(a=>a.id===id)!.currentHp};
 };
 const communal=cast(cleric,'Heal',ally.id,{communalHealingId:other.id});
 assert.ok(communal.allowed,JSON.stringify(communal));
 assert.ok(communal.hp(ally.id)>20,'Heal restores its target');
 assert.equal(communal.hp(other.id),21,'Communal Healing: another creature regains HP equal to the rank');
 assert.equal(cast(cleric,'Heal',ally.id,{communalHealingId:ally.id}).allowed,false,'must be another creature');
 assert.equal(cast(cleric,'Heal',ally.id,{communalHealingId:far.id}).allowed,false,'within the Heal range');
 assert.equal(cast(cleric,'Heal',ally.id,{communalHealingId:foe.id}).allowed,false,'willing creature only');
 assert.equal(cast({...cleric,feats:[]},'Heal',ally.id,{communalHealingId:other.id}).allowed,false,'requires the feat');
 const plain=cast(cleric,'Heal',ally.id);
 assert.ok(plain.allowed);assert.equal(plain.hp(other.id),20);
 const sapped=cast(cleric,'Harm',foe.id,{},.3);
 assert.ok(sapped.allowed);
 assert.ok(sapped.hp(foe.id)<20,'Harm damaged the living foe');
 assert.equal(sapped.hp(cleric.id),21,'Sap Life: the cleric regains HP equal to the rank');
 const resisted=cast(cleric,'Harm',foe.id,{},.99);
 assert.ok(resisted.allowed);
 if(resisted.hp(foe.id)===20)assert.equal(resisted.hp(cleric.id),20,'no damage, no Sap Life');
 const unsapped=cast({...cleric,feats:[]},'Harm',foe.id);
 assert.ok(unsapped.allowed);assert.equal(unsapped.hp(cleric.id),20);
 console.log('Cleric riders: Communal Healing second recipient and Sap Life self-healing on native Heal/Harm.');
}
