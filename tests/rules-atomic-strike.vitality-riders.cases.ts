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

 // Divine Castigation: a holy cleric's Heal damages an unholy (living) fiend, as spirit damage.
 const holy={...cleric,traits:['human','humanoid','holy'],feats:[{...feat('Divine Castigation'),level:1}]};
 const fiend={...living('castigated-fiend',2,'enemy'),traits:['fiend','unholy']};
 const castAt=(c:typeof holy,target:typeof fiend,extra:Record<string,boolean>)=>{
  const initial=initialCombatantSnapshot([c,target]),option=buildCastOptions(c).find(o=>o.spell.name==='Heal')!;
  const base=compiledEffectSpellRequest('castigation:'+JSON.stringify(extra),{actorId:c.id,optionKey:option.key,rank:1,actionCost:2},target.id);
  const request={...base,choices:{...base.choices,...extra}};
  return {initial,request,preview:previewCompiledEffectSpell(initial,request,g)};
 };
 assert.equal(castAt(holy,fiend,{}).preview.allowed,false,'Heal cannot target a living fiend normally');
 const smite=castAt(holy,fiend,{castigation:true});
 assert.ok(smite.preview.allowed,JSON.stringify(smite.preview));
 const done=executeCompiledEffectSpell(smite.initial,smite.request,0,g,{next:()=>.3});
 assert.equal(done.status,'completed',JSON.stringify(done).slice(0,400));
 assert.ok(done.snapshot.state[1].currentHp<20,'the fiend takes damage');
 assert.ok(done.snapshot.receipts.at(-1)!.events.some(e=>e.type==='damage.after'&&e.data.damageType==='spirit'),'as spirit damage');
 assert.equal(castAt({...holy,feats:[]},fiend,{castigation:true}).preview.allowed,false,'requires the feat');
 assert.equal(castAt({...holy,traits:['human','humanoid']},fiend,{castigation:true}).preview.allowed,false,'requires a sanctification');
 console.log('Divine Castigation: sanctified Heal damages the opposing trait with spirit damage.');
}
