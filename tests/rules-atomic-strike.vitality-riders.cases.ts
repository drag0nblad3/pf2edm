import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {ZEALOUS_RUSH} from '../src/lib/rules/integration/vitalityRiders';
import {settleActionStart} from '../src/lib/rules/integration/combatActionDebit';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {classifyImportedFeat,resolveSpellEntry} from '../src/lib/pf2eCompendium';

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

 // Level 8: Cremate Undead, Void Siphon and Martyr.
 const eighth=(...names:string[])=>({...cleric,level:8,feats:names.map(n=>({...feat(n),level:8}))});
 const run=(c:typeof cleric,name:string,target:Combatant,natural:number,extra:Record<string,string>={},actionCost:1|2=2)=>{
  const start=initialCombatantSnapshot([c,target]),option=buildCastOptions(c).find(o=>o.spell.name===name)!;
  const base=compiledEffectSpellRequest('eighth-'+name+':'+natural+JSON.stringify(extra),{actorId:c.id,optionKey:option.key,rank:1,actionCost},target.id);
  const request={...base,choices:{...base.choices,...extra}},preview=previewCompiledEffectSpell(start,request,g);
  if(!preview.allowed)return undefined;
  const result=executeCompiledEffectSpell(start,request,0,g,{next:()=>natural});
  assert.equal(result.status,'completed',JSON.stringify(result).slice(0,400));
  return result.snapshot.state;
 };
 const zombie={...living('cremated',2,'enemy'),traits:['undead','zombie'],voidHealing:true} as Combatant;
 const burning=(state:readonly Combatant[]|undefined)=>state!.find(c=>c.id===zombie.id)!.conditions.find(c=>c.name==='Persistent Damage');
 const cremated=run(eighth('Cremate Undead'),'Heal',zombie,.3);
 assert.ok(cremated!.find(c=>c.id===zombie.id)!.currentHp<20,'Heal damages the undead');
 assert.equal(burning(cremated)?.damageType,'fire');
 assert.equal(burning(cremated)?.damageFormula,'1','persistent fire equal to the rank');
 assert.equal(burning(run(eighth(),'Heal',zombie,.3)),undefined,'needs the feat');
 assert.equal(burning(run({...eighth('Cremate Undead'),level:7},'Heal',zombie,.3)),undefined,'needs level 8');
 const drained=(state:readonly Combatant[]|undefined)=>state!.find(c=>c.id===foe.id)!.conditions.find(c=>c.name==='Drained')?.value;
 assert.equal(drained(run(eighth('Void Siphon'),'Harm',foe as Combatant,0)),1,'a critical failure drains');
 assert.equal(drained(run(eighth('Void Siphon'),'Harm',{...foe,saves:{fortitude:12,reflex:12,will:12}} as Combatant,.3)),undefined,'an ordinary failure does not');
 assert.equal(drained(run(eighth(),'Harm',foe as Combatant,0)),undefined,'needs the feat');
 const martyr={...eighth(),feats:[classifyImportedFeat('Martyr','Class',8)]} as unknown as typeof cleric,hp=(state:readonly Combatant[]|undefined,id:string)=>state!.find(c=>c.id===id)!.currentHp;
 const offered=run(martyr,'Heal',ally as Combatant,.3,{spellshape:'martyr'}),usual=run(martyr,'Heal',ally as Combatant,.3);
 const lost=cleric.currentHp-hp(offered,cleric.id);
 assert.ok(lost>=1&&lost<=8,'1d8 per rank');
 assert.equal(hp(offered,ally.id)-hp(usual,ally.id),lost,'the ally regains what the cleric lost');
 assert.equal(offered!.find(c=>c.id===cleric.id)!.actionsRemaining,usual!.find(c=>c.id===cleric.id)!.actionsRemaining-1,'the shape costs its own action');
 const shielded={...martyr,tempHp:50} as typeof cleric;
 assert.equal(hp(run(shielded,'Heal',ally as Combatant,.3,{spellshape:'martyr'}),cleric.id),cleric.currentHp-lost,'temporary Hit Points do not take the loss');
 assert.equal(run(martyr,'Harm',foe as Combatant,.3,{spellshape:'martyr'}),undefined,'not on a spell that harms');
 assert.equal(run(eighth(),'Heal',ally as Combatant,.3,{spellshape:'martyr'}),undefined,'needs the feat');
 console.log('Level 8 cleric: Cremate Undead, Void Siphon and Martyr settle with their Heal or Harm.');

 // Restorative Channel: a Heal of the healing font given up for a restoring spell at its rank, on a built cleric.
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Cleric',8),selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
 const built=(names:string[])=>({...initializeCombatants([{...sheet,feats:[...sheet.feats.filter(f=>f.category!=='Class'),...names.map(n=>classifyImportedFeat(n,'Class',8))]}],{...g.encounter,terrainTiles:[],enemies:[],pcSpawns:[{x:0,y:0}]} as never,[]).find(c=>c.side==='pc')!,x:0,y:0,heroPoints:0,actionsRemaining:3}) as Combatant;
 const channeler=built(['Restorative Channel']),channel=(c:Combatant)=>buildCastOptions(c).filter(o=>o.slotSpell);
 const fontHeals=(c:Combatant)=>buildCastOptions(c).find(o=>o.preparedPool==='divine-font'&&o.spell.name==='Heal')!.remaining;
 assert.deepEqual(channel(channeler).map(o=>o.spell.name),['Cleanse Affliction','Clear Mind','Sound Body','Sure Footing']);
 assert.ok(channel(channeler).every(o=>o.spell.rank===4&&o.remaining===fontHeals(channeler)),'at the rank of the font');
 assert.deepEqual(channel(built([])),[],'needs the feat');
 const sound=channel(channeler).find(o=>o.spell.name==='Sound Body')!,sick={...ally,x:1,conditions:[{name:'Sickened',value:1,sourceId:'hex',counteractTarget:{kind:'spell',rank:4,dc:20}}]} as unknown as Combatant;
 const clean=compiledEffectSpellRequest('channel',{actorId:channeler.id,optionKey:sound.key,rank:4,actionCost:2,programChoice:'sickened'},sick.id),at={...g,turnOwnerId:channeler.id};
 const before=initialCombatantSnapshot([channeler,sick]),seen=previewCompiledEffectSpell(before,clean,at);
 assert.ok(seen.allowed,JSON.stringify(seen).slice(0,500));
 const cured=executeCompiledEffectSpell(before,clean,0,at,{next:()=>.95});
 assert.equal(cured.status,'completed',JSON.stringify(cured).slice(0,400));
 assert.ok(!cured.snapshot.state.find(c=>c.id===sick.id)!.conditions.some(c=>c.name==='Sickened'),'Sound Body ends the condition');
 const after=cured.snapshot.state.find(c=>c.id===channeler.id)!;
 assert.equal(fontHeals(after),fontHeals(channeler)-1,'one Heal of the font pays');
 const spent=(c:Combatant)=>Object.values(c.spellcasters![0].preparedSlots??{}).flat().filter(x=>x.expended&&!x.font).length;
 assert.equal(spent(after),spent(channeler),'never an ordinary slot');
 console.log('Restorative Channel spends one font Heal for the chosen spell.');

 // Zealous Rush: a reaction right after a divine spell that touched only its caster.
 const rusher=(names:string[],level=8)=>({...built([]),level,reactionAvailable:true,feats:names.map(n=>classifyImportedFeat(n,'Class',8)),spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:26,slotsMax:{1:3},slotsUsed:{},spells:[resolveSpellEntry('Heal',1,'divine',8)]}],speedFt:25,currentHp:20,maxHp:60}) as unknown as Combatant;
 const rush=(c:Combatant,cost:1|2,on:Combatant,x:number,between=(a:Combatant)=>a)=>{
  const wide={...g,encounter:{...g.encounter,terrainTiles:[]},turnOwnerId:c.id},opt=buildCastOptions(c).find(o=>o.spell.name==='Heal')!;
  const start=initialCombatantSnapshot([c,{...ally,x:0,y:1} as unknown as Combatant]),done=executeCompiledEffectSpell(start,compiledEffectSpellRequest('rush-heal',{actorId:c.id,optionKey:opt.key,rank:1,actionCost:cost},on.id),0,wide,{next:()=>.5});
  assert.equal(done.status,'completed',JSON.stringify(done).slice(0,400));
  const state=done.snapshot.state.map(a=>a.id===c.id?between(a):a),moved=dispatchCombatAction(initialCombatantSnapshot([...state]),l4ClassFeatRequest('rush',c.id,ZEALOUS_RUSH,[],{mode:x+',0'}),0,{encounter:wide.encounter,tileMap:wide.tileMap,strike:wide},{next:()=>.5});
  const at=moved.snapshot.state.find(a=>a.id===c.id)!;
  return {x:at.x,reaction:at.reactionAvailable,actions:at.actionsRemaining};
 };
 const zealot=rusher(['Zealous Rush']);
 assert.deepEqual(rush(zealot,1,zealot,2),{x:2,reaction:false,actions:2},'10 feet after a one-action spell');
 assert.equal(rush(zealot,1,zealot,3).x,0,'no farther');
 assert.deepEqual(rush(zealot,2,zealot,5),{x:5,reaction:false,actions:1},'full Speed after two actions');
 assert.equal(rush(zealot,2,{...ally} as unknown as Combatant,2).x,0,'not after healing someone else');
 assert.equal(rush(rusher([]),2,rusher([]),2).x,0,'needs the feat');
 assert.equal(rush(zealot,2,zealot,2,a=>({...a,reactionAvailable:false})).x,0,'needs the reaction');
 assert.equal(rush(zealot,2,zealot,2,a=>settleActionStart(a,true)).x,0,'only right after the spell');
 console.log('Zealous Rush follows a divine spell that affected only its caster.');
}
