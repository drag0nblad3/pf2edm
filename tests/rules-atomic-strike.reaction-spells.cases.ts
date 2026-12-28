import {applyRingBell,ringBellChange} from '../src/lib/rules/integration/implementAdept';
import {resolveSpellAttackRoll,resolveSpellDC} from '../src/lib/rules/integration/spellChecks';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {thaumaturgeLanternLights} from '../src/lib/rules/integration/thaumaturge';
import {canLeadExpert,followerCircumstance} from '../src/lib/rules/exploration/lowLevelSkillFeats';
import {TOME_ADEPT,chaliceAmounts,tomeInsight} from '../src/lib/rules/integration/implementAdept';
import {resolveCombatSkillCheck,statusBonus} from '../src/lib/rules/combat/statistics';
import {auraSaveModifiers} from '../src/lib/rules/integration/commanderBannerAura';
import {projectStrikeState} from '../src/lib/rules/integration/combatReadProjection';
import {turnStartTriggerOpen,withTurnStartTriggers} from '../src/lib/rules/integration/turnStartTriggers';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {monsterHunterCandidates} from '../src/lib/rules/integration/monsterHunter';
import {IMPLEMENT_ADEPT_PARENT,IMPLEMENTS_INTERRUPTION,adeptSources} from '../src/lib/rules/integration/implementAdept';
import {IMPLEMENT_HAND_ID} from '../src/lib/rules/integration/thaumaturge';
import {reactionStrikeDisrupts,reactiveStrikeCandidates} from '../src/lib/rules/integration/legacyReactiveStrike';
import {STRIKE,resolvePilotStrike} from '../src/lib/rules/integration/atomicStrike';
import assert from 'node:assert/strict';
import type {Combatant,SpellEntry,SpellcasterProfile} from '../src/types/pf2e';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {applyCombatDamage,resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamage';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {checkState} from '../src/lib/rules/integration/encounterCheckpointState';
import {tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {endTurnRequest,executeEndTurn,resumeEndTurn,type NativeTurnGeometry} from '../src/lib/rules/integration/nativeTurnBoundary';
import {reactionSpellResult} from '../src/lib/rules/integration/reactionSpells';
import {person} from '../scripts/fuzz-reaction-entries';
import {blocker,hero,defensiveGeometry,enemy,sword} from './rules-atomic-strike.core-reactions-checkpoints.cases';

/** Spells cast as a reaction to damage: who is asked, what they may choose, and what the resistance meets. */
const encounter={...defensiveGeometry.encounter,id:'field',enemies:[],pcSpawns:[]},geometry={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,outcomeWindows:true,nowSeconds:0}};
const slots=(spells:SpellEntry[],slotsMax:Record<number,number>):SpellcasterProfile[]=>[{name:'Primal',tradition:'primal',castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax,slotsUsed:{},spells} as unknown as SpellcasterProfile];
const victim:Combatant={...hero,currentHp:200,maxHp:200,resistances:[],conditions:[]};
const caster=(id:string,over:Partial<Combatant>):Combatant=>person({id,name:id,sourceCharacterId:id,side:'pc',level:7,x:2,y:1,reactionAvailable:true,playerAttributes:{str:4,dex:0,con:0,int:0,wis:4,cha:0},...over});
const focused=(id:string,name:string)=>caster(id,{x:victim.x,y:victim.y,focusPointsCurrent:1,focusPointsMax:1,spellcasters:slots([],{}),focusSpells:[resolveSpellEntry(name,4,'focus',7,true)]});
type Dice={next:()=>number};
const strike=(state:Combatant[],by:Partial<Combatant['weapons'][number]>={},dice:Dice={next:()=>.5})=>{
 const foe:Combatant={...enemy,x:1,y:0,sourceEnemyId:'fixture',abilities:[],saves:{fortitude:10,reflex:10,will:10},weapons:[{...sword,attackBonus:19,...by}]};
 let snapshot=dispatchCombatAction(initialCombatantSnapshot([foe,...state]),strikeRequest('hit',foe.id,state[0].id,sword.id),0,geometry,dice).snapshot;
 const asked:{who:string;labels:string[]}[]=[];
 return {
  /** Answers every prompt; `pick` names the choice by its label or declines. */
  play(pick:(who:string,labels:string[])=>string|undefined){
   for(let ui=pendingCombatPrompt(snapshot);ui;ui=pendingCombatPrompt(snapshot)){
    assert.ok(asked.length<12,'prompts never end');
    const labels=ui.choices.map(c=>c.label),label=pick(ui.reactorName,labels);
    asked.push({who:ui.reactorName,labels});
    const answered=resumeCombatAction(JSON.parse(JSON.stringify(snapshot)),combatPromptDecision(ui,ui.choices.find(c=>c.label===label)?.id??null),snapshot.revision,geometry,dice);
    snapshot=answered.snapshot;
   }
   const state=snapshot.state as Combatant[],receipt=snapshot.receipts.at(-1)!;
   assert.equal(receipt.status,'completed');checkState(state);
   return {state,asked,receipt,get:(id:string)=>state.find(c=>c.id===id)!};
  }
 };
};
const spells=(labels:string[])=>labels.filter(l=>l.includes(' ↺ — ')&&l.includes('resistance'));
const lost=(c:Combatant)=>c.maxHp-c.currentHp;

const hidebound=(rank=2)=>resolveSpellEntry('Hidebound',rank,'primal',7);
{
 // Two casters guard one ally. Each is asked in turn; the second only while theirs is better.
 const weak=caster('weak',{spellcasters:slots([hidebound()],{2:1})}),same={...weak,id:'same',name:'same',sourceCharacterId:'same'},strong={...weak,id:'strong',name:'strong',sourceCharacterId:'strong',spellcasters:slots([hidebound(4)],{4:1})};
 const plain=strike([victim,weak]).play(()=>undefined);
 assert.equal(spells(plain.asked.flatMap(a=>a.labels)).length,1);
 assert.match(spells(plain.asked.flatMap(a=>a.labels))[0],/Hidebound ↺ — .+ gains resistance 5 to physical damage until the target’s next turn \(a rank 2 slot; \d+ damage is coming\)/);
 assert.equal(plain.get('weak').reactionAvailable,true);assert.deepEqual(plain.get('weak').spellcasters![0].slotsUsed,{});
 const first=(_:string,labels:string[])=>spells(labels)[0];
 const twice=strike([victim,weak,same]).play(first);
 assert.equal(twice.asked.filter(a=>spells(a.labels).length).length,1,'a second one as strong adds nothing');
 assert.equal(twice.get('same').reactionAvailable,true);
 const both=strike([victim,weak,strong]).play(first);
 assert.deepEqual(both.asked.filter(a=>spells(a.labels).length).map(a=>a.who),['weak','strong']);
 assert.equal(lost(plain.get(victim.id))-lost(twice.get(victim.id)),5);
 assert.equal(lost(plain.get(victim.id))-lost(both.get(victim.id)),8,'resistances of one kind do not add up');
 // It lasts for later hits, not past the target's next turn, and spares adamantine.
 const hit=(c:Combatant,materials:string[]=[])=>c.currentHp-applyCombatDamage([c],{targetId:c.id,rawDamage:30,damageType:'piercing',isCrit:false,extra:{strike:true,packets:[{type:'piercing',amount:30}],nowSeconds:7,damageSource:{magical:false,ghostTouch:false,materials}}} as never,undefined,()=>1).state[0].currentHp;
 const guarded=both.get(victim.id);
 assert.deepEqual([hit(guarded),hit(guarded,['adamantine']),hit(tickLiveCompiledEffects(guarded,[victim.id],'start'))],[22,30,30]);
 // Not for an enemy, not from behind too great a distance, not without a reaction.
 for(const none of [{...weak,x:19},{...weak,reactionAvailable:false},{...weak,side:'enemy' as const}])assert.deepEqual(spells(strike([victim,none]).play(()=>undefined).asked.flatMap(a=>a.labels)),[]);
 // A miss sets nothing off.
 assert.deepEqual(strike([victim,weak],{attackBonus:-20},{next:()=>.2}).play(()=>undefined).asked.filter(a=>spells(a.labels).length),[]);
}
{
 // A signature spell offers each slot that protects better than a lower one, and pays the one picked.
 const me=caster('sorcerer',{spellcasters:slots([hidebound()],{2:1,3:1,4:1}).map(b=>({...b,signatureSpells:['Hidebound']}))});
 const run=strike([victim,me]).play((_,labels)=>spells(labels).find(l=>l.includes('rank 4')));
 assert.deepEqual(spells(run.asked.flatMap(a=>a.labels)).map(l=>/resistance (\d+).+rank (\d)/.exec(l)!.slice(1).join('@')),['5@2','8@4']);
 assert.deepEqual(run.get('sorcerer').spellcasters![0].slotsUsed,{4:1});
}
{
 // The one protected can still raise a shield against what is left.
 const guarded:Combatant={...blocker,currentHp:200,maxHp:200},me=caster('druid',{spellcasters:slots([hidebound()],{2:1})});
 const pick=(cast:boolean)=>(_:string,labels:string[])=>cast&&spells(labels)[0]||labels.find(l=>/^Shield Block/.test(l));
 const alone=strike([guarded,me]).play(pick(false)),both=strike([guarded,me]).play(pick(true));
 for(const run of [alone,both])assert.equal(run.get(guarded.id).reactionAvailable,false,JSON.stringify(run.asked));
 assert.equal(both.get('druid').reactionAvailable,false);
 assert.equal(lost(alone.get(guarded.id))-lost(both.get(guarded.id)),5);
}
{
 // A caster holding still in a grab can lose the spell; the slot and the reaction are spent all the same.
 const held=caster('held',{spellcasters:slots([hidebound()],{2:1}),conditions:[{name:'Grabbed'}] as Combatant['conditions']});
 const run=strike([victim,held],{},{next:()=>.12}).play((_,labels)=>spells(labels)[0]),change=run.receipt.changes.find(c=>c.type==='strike.reaction-spell')!;
 assert.equal(change.data.success,false);assert.match(reactionSpellResult(change),/lost: a flat check of 3/);
 assert.equal(run.get(victim.id).compiledEffects?.damageDefenses?.length??0,0);
 assert.equal(run.get('held').reactionAvailable,false);assert.deepEqual(run.get('held').spellcasters![0].slotsUsed,{2:1});
}
{
 // Energy Absorption asks which energy. One hit of two kinds gives two choices, and only the picked one is met.
 const me=focused('absorber','Energy Absorption'),mixed={damageComponents:[{type:'slashing' as const,formula:'1d8'},{type:'fire' as const,formula:'4d8'},{type:'cold' as const,formula:'1d4'}]};
 const plain=strike([me],mixed).play(()=>undefined);
 assert.equal(spells(plain.asked.flatMap(a=>a.labels)).length,2,JSON.stringify([plain.asked,plain.receipt.changes.map(c=>c.data.packets)]));
 for(const [type,stopped] of [['fire',15],['cold',6]] as const){
  const run=strike([me],mixed).play((_,labels)=>spells(labels).find(l=>l.includes('to '+type)));
  assert.equal(lost(plain.get(me.id))-lost(run.get(me.id)),stopped);assert.equal(run.get(me.id).focusPointsCurrent,0);
 }
 assert.deepEqual(spells(strike([me]).play(()=>undefined).asked.flatMap(a=>a.labels)),[],'a sword alone is no energy');
 // Enduring Might adds Strength. Resistance to all damage counts once for a hit of several kinds (Spring 2026 errata).
 const might=focused('mighty','Enduring Might'),bare=strike([might],mixed).play(()=>undefined),braced=strike([might],mixed).play((_,labels)=>spells(labels)[0]);
 assert.match(spells(bare.asked.flatMap(a=>a.labels))[0],/resistance 12 to all damage/);
 assert.equal(lost(bare.get(might.id))-lost(braced.get(might.id)),12);
}
{
 // The burn the same hit leaves is part of its damage: Flame Barrier and Enduring Might meet it each turn, Energy Absorption only the first damage.
 for(const [name,type,value] of [['Flame Barrier','fire',15],['Enduring Might','all',12],['Energy Absorption','fire',0]] as const){
  const me=person({id:'burnt',side:'pc',currentHp:100,maxHp:100});
  const burnt=applyCombatDamage([me],{targetId:me.id,rawDamage:20,damageType:'fire',isCrit:false,extra:{packets:[{type:'fire',amount:20}],persistent:[{formula:'2d6',type:'fire'}],reactionResistances:[{type,value:value||15,...(value?{}:{initialOnly:true as const})}]}} as never,undefined,()=>1).state[0];
  assert.equal(lost(burnt),20-(value||15),name);checkState([burnt]);
  const burn=burnt.conditions.find(c=>c.name==='Persistent Damage')!;
  assert.equal(burn.persistentResistance??0,value,name);
  assert.equal(resolveCombatDamageMitigation([burnt],burnt,{targetId:me.id,rawDamage:20,damageType:'fire',isCrit:false,extra:{packets:[{type:'fire',amount:20}],persistentRecovery:[burn]}} as never).total,20-value,name);
 }
}
{
 // A burn from earlier hurts at the end of a turn: Flame Barrier and Enduring Might may answer it, Energy Absorption only first damage.
 for(const [name,asks] of [['Flame Barrier',true],['Enduring Might',true],['Energy Absorption',false]] as const){
  const me:Combatant={...focused('burning',name),currentHp:100,maxHp:100,conditions:[{name:'Persistent Damage',damageFormula:'4d6',damageType:'fire'}] as Combatant['conditions']};
  const g={...geometry.strike,turnOwnerId:me.id,encounterId:'field',sizeGeometry:geometry} as unknown as NativeTurnGeometry,dice={next:()=>.4};
  const end=(cast:boolean)=>{
   let snapshot=executeEndTurn(initialCombatantSnapshot([me]),endTurnRequest('end',me.id),g,0,dice).snapshot,offered=0;
   for(let ui=pendingCombatPrompt(snapshot);ui;ui=pendingCombatPrompt(snapshot)){
    const choice=ui.choices.find(c=>spells([c.label]).length);if(choice)offered++;
    snapshot=resumeEndTurn(JSON.parse(JSON.stringify(snapshot)),combatPromptDecision(ui,cast&&choice?.id||null),g,snapshot.revision,dice).snapshot;
   }
   assert.equal(snapshot.receipts.at(-1)?.status,'completed');checkState(snapshot.state as Combatant[]);
   return {offered,lost:lost(snapshot.state[0]),events:snapshot.receipts.at(-1)!.events};
  };
  const bare=end(false),braced=end(true);
  assert.equal(bare.lost,12,name);assert.deepEqual([bare.offered,braced.offered],asks?[1,1]:[0,0],name);
  assert.equal(braced.lost,asks?0:12,name);
  assert.equal(braced.events.filter(e=>e.data.kind==='reaction-spell').length,asks?1:0);
 }
}
{
 // Warping Pull takes an ally, never its caster, to the free square its caster picks nearer to them.
 const pull=resolveSpellEntry('Warping Pull',3,'arcane',7),ally:Combatant={...victim,x:7,y:1},mage=caster('mage',{x:2,y:1,spellcasters:slots([{...pull}],{3:1}).map(b=>({...b,tradition:'arcane' as const}))});
 const moves=(labels:string[])=>labels.filter(l=>/teleports? up to/.test(l));
 const hit=(state:Combatant[],pick:(who:string,labels:string[])=>string|undefined)=>{
  const foe:Combatant={...enemy,x:state[0].x+1,y:0,sourceEnemyId:'fixture',abilities:[],weapons:[{...sword,attackBonus:19}]},dice={next:()=>.5};
  let snapshot=dispatchCombatAction(initialCombatantSnapshot([foe,...state]),strikeRequest('hit',foe.id,state[0].id,sword.id),0,geometry,dice).snapshot;
  const asked:string[]=[];
  for(let ui=pendingCombatPrompt(snapshot);ui;ui=pendingCombatPrompt(snapshot)){
   const labels=ui.choices.map(c=>c.label),label=pick(ui.reactorName,labels);asked.push(...labels);
   assert.equal(ui.choices.filter(c=>c.square).length,moves(labels).length,'each square can be picked on the map');
   snapshot=resumeCombatAction(JSON.parse(JSON.stringify(snapshot)),combatPromptDecision(ui,ui.choices.find(c=>c.label===label)?.id??null),snapshot.revision,geometry,dice).snapshot;
  }
  assert.equal(snapshot.receipts.at(-1)?.status,'completed');checkState(snapshot.state as Combatant[]);
  return {asked,get:(id:string)=>(snapshot.state as Combatant[]).find(c=>c.id===id)!};
 };
 const stay=hit([ally,mage],()=>undefined),near=hit([ally,mage],(_,labels)=>moves(labels).find(l=>l.endsWith('to square 6, 2')));
 assert.ok(moves(stay.asked).length>1);assert.deepEqual([stay.get(ally.id).x,stay.get(ally.id).y],[7,1]);
 assert.deepEqual([near.get(ally.id).x,near.get(ally.id).y,near.get('mage').reactionAvailable],[5,1,false]);
 assert.equal(lost(stay.get(ally.id))-lost(near.get(ally.id)),5);
 assert.deepEqual(moves(hit([{...mage,ac:5},{...ally,x:12}],()=>undefined).asked),[],'the caster is no ally of theirs');
 // Rapid Retreat takes its caster out of reach, with resistance equal to their level.
 const runner=focused('runner','Rapid Retreat'),taken=hit([{...runner,x:7,y:1,ac:5,currentHp:200,maxHp:200}],()=>undefined),away=hit([{...runner,x:7,y:1,ac:5,currentHp:200,maxHp:200}],(_,labels)=>moves(labels)[0]);
 assert.equal(lost(taken.get('runner'))-lost(away.get('runner')),7);
 assert.notDeepEqual([away.get('runner').x,away.get('runner').y],[7,1]);assert.equal(away.get('runner').focusPointsCurrent,0);
}

{
 // Amulet's Abeyance: the exploited enemy's damage to the thaumaturge or an ally within 15 feet meets resistance 2 + level.
 const feature=(id:string,name:string,extra?:string)=>({id,publishedFeatSourceId:id,name,category:'Feature' as const,level:7,actions:'passive' as const,summary:name,ruleStatus:'resolved' as const,...(extra?{extra}:{})});
 const adept=(kind:'amulet'|'bell'|'weapon',label:string)=>[feature(IMPLEMENT_ADEPT_PARENT,'Implement Adept',label),feature(adeptSources[kind],'Adept Benefit ('+label+')')];
 const holder=(kind:'amulet'|'bell',over:Partial<Combatant>={})=>caster('holder',{className:'Thaumaturge',level:6,classDC:24,thaumaturgeImplement:kind,heldWeaponHands:{[IMPLEMENT_HAND_ID]:1},exploitedVulnerability:{targetId:enemy.id,mode:'personal',type:'personal antithesis',amount:5},x:2,y:1,...over} as Partial<Combatant>);
 const say=(who:RegExp)=>(_:string,labels:string[])=>labels.find(l=>who.test(l)),amulet=/^Amulet's Abeyance/,bell=/^Ring Bell/;
 const mixed={damageComponents:[{type:'slashing' as const,formula:'1d8'},{type:'fire' as const,formula:'4d8'}]};
 const bare=strike([victim,holder('amulet')],mixed).play(()=>undefined),kept=strike([victim,holder('amulet')],mixed).play(say(amulet));
 assert.match(kept.asked.flatMap(a=>a.labels).find(l=>amulet.test(l))!,/gains resistance 8 to all damage/);
 assert.equal(lost(bare.get(victim.id))-lost(kept.get(victim.id)),8);
 assert.deepEqual([kept.get('holder').reactionAvailable,bare.get('holder').reactionAvailable],[false,true]);
 const asks=(state:Combatant[],re:RegExp)=>strike(state,mixed).play(()=>undefined).asked.flatMap(a=>a.labels).some(l=>re.test(l));
 for(const over of [{exploitedVulnerability:undefined},{exploitedVulnerability:{targetId:'other',mode:'personal',type:'x',amount:5}},{heldWeaponHands:{}},{reactionAvailable:false},{x:7},{thaumaturgeImplement:'mirror'}] as Partial<Combatant>[])
  assert.equal(asks([victim,holder('amulet',over)],amulet),false,JSON.stringify(over));
 // An adept keeps resistance 5 to one type of it until their next turn.
 const wise=holder('amulet',{level:7,feats:adept('amulet','Amulet')}),named=strike([victim,wise],mixed).play(say(/then 5 to fire/));
 const burn=(state:readonly Combatant[],type:string)=>20-(resolveCombatDamageMitigation(state,state.find(c=>c.id===victim.id)!,{targetId:victim.id,rawDamage:20,damageType:type}).total);
 assert.deepEqual([burn(named.state,'fire'),burn(named.state,'cold'),burn(kept.state,'fire')],[5,0,0]);
 // Ring Bell: the enemy saves before its Strike is rolled, so what it suffers counts at once.
 const hit=(state:Combatant[],pick:(who:string,labels:string[])=>string|undefined,next=.5)=>strike(state,{attackBonus:19},{next:()=>next}).play(pick);
 const rung=hit([victim,holder('bell',{classDC:40})],say(/^Ring Bell — clumsy/)),struck=rung.get(enemy.id);
 assert.deepEqual(struck.conditions.filter(c=>c.name==='Clumsy').map(c=>[c.value,c.durationRounds,c.expiresOnId,c.expiresAt]),[[2,1,'holder','end']]);
 assert.equal(rung.get('holder').reactionAvailable,false);
 const total=(run:ReturnType<typeof hit>)=>lost(run.get(victim.id));
 const weakened=hit([victim,holder('bell',{classDC:40})],say(/^Ring Bell — enfeebled/));
 assert.ok(total(weakened)<total(hit([victim,holder('bell',{classDC:40})],()=>undefined)),'enfeebled weakens the Strike that set it off');
 assert.equal(hit([victim,holder('bell',{classDC:1})],say(bell)).get(enemy.id).conditions.length,0,'a success does nothing');
 const long=hit([victim,holder('bell',{level:7,classDC:40,feats:adept('bell','Bell')})],say(/clumsy/)).get(enemy.id);
 assert.equal(long.conditions.find(c=>c.name==='Clumsy')?.durationRounds,3);
 for(const over of [{exploitedVulnerability:undefined},{x:8},{reactionAvailable:false}] as Partial<Combatant>[])assert.equal(asks([victim,holder('bell',over)],bell),false,JSON.stringify(over));
 // The thaumaturge's own bell is no dodge, and a target without a reaction does not dodge either.
 const self=(pick:(who:string,labels:string[])=>string|undefined,ac:number)=>lost(strike([{...holder('bell',{classDC:1,x:0,y:0}),ac}],{attackBonus:9}).play(pick).get('holder'));
 assert.ok(self(say(bell),20)>0&&self(()=>undefined,20)>0,'the bell adds nothing to AC');
 assert.ok(lost(strike([{...victim,ac:20,reactionAvailable:false},holder('bell',{classDC:1})],{attackBonus:9}).play(say(bell)).get(victim.id))>0);
 // Implement's Interruption: the weapon implement answers what the exploited enemy does in its reach.
 const blade={...sword,id:'implement',name:'Shortsword',attackBonus:10,isRanged:false,traits:['agile','finesse','versatile S'],group:'sword' as const},lash=(over:Partial<Combatant>={},weapon:Partial<typeof blade>={})=>({...holder('bell',over),weapons:[{...blade,...weapon}],thaumaturgeImplement:'weapon',thaumaturgeImplementWeaponId:'implement',heldWeaponHands:{implement:1}}) as Combatant;
 const foe={...enemy,x:1,y:0} as Combatant,seen=(c:Combatant,phase:'manipulate'|'departure'|'ranged'='manipulate')=>reactiveStrikeCandidates(foe,foe,[foe,c],phase,()=>true).map(r=>r.actionId);
 assert.deepEqual([seen(lash()),seen(lash(),'departure'),seen(lash(),'ranged')],[[IMPLEMENTS_INTERRUPTION],[IMPLEMENTS_INTERRUPTION],[]]);
 assert.deepEqual([seen(lash({x:4})),seen(lash({x:3},{isRanged:true})),seen(lash({x:5},{isRanged:true})),seen(lash({exploitedVulnerability:undefined}))],[[],[IMPLEMENTS_INTERRUPTION],[],[]]);
 assert.ok(reactionStrikeDisrupts(IMPLEMENTS_INTERRUPTION,'move')&&reactionStrikeDisrupts(IMPLEMENTS_INTERRUPTION,'manipulate'));
 const graze=(feats:Combatant['feats'],id:string)=>{
  const c=lash({level:7,feats}),target={...foe,ac:22,currentHp:100,maxHp:100,weaknesses:[],resistances:[],immunities:[]} as Combatant;
  const done=resolvePilotStrike([c,target],{id:JSON.stringify(['e',c.id,'implement',target.id,id]),rootId:'r',actorId:c.id,actionId:STRIKE,mode:'reaction'},target.id,'implement',{...geometry.strike,turnOwnerId:target.id,defensiveWindows:false,outcomeWindows:false},{next:()=>.4});
  return 100-done.state.find(a=>a.id===target.id)!.currentHp;
 };
 assert.ok(graze(adept('weapon','Weapon'),IMPLEMENTS_INTERRUPTION)>0,'an adept grazes on a failure');
 assert.deepEqual([graze([],IMPLEMENTS_INTERRUPTION),graze(adept('weapon','Weapon'),'reaction:reactive-strike')],[0,0]);
 // Chalice adept: blood shed to a foe's critical hit, or to persistent bleeding, makes the next drink worth more to that creature.
 const implement=(kind:string,label:string,feats=true,over:Partial<Combatant>={})=>({...holder('bell',{level:7,playerAttributes:{str:0,dex:0,con:0,int:0,wis:0,cha:4},...over}),thaumaturgeImplement:kind,feats:feats?[feature(IMPLEMENT_ADEPT_PARENT,'Implement Adept',label),feature(adeptSources[kind as 'bell'],'Adept Benefit ('+label+')')]:[]}) as Combatant;
 const foeOf={...enemy,x:1,y:0} as Combatant,wound=(state:Combatant[],over:{isCrit?:boolean;damageType?:string;extra?:object}={})=>applyCombatDamage(state,{targetId:victim.id,rawDamage:20,damageType:'slashing',isCrit:true,extra:{attackerId:foeOf.id,strike:true,physicalAttack:true},...over} as never,foeOf.id,()=>1).state;
 const cup=implement('chalice','Chalice'),worth=(state:readonly Combatant[],id=victim.id)=>{const {sipTempHp,drainHeal}=chaliceAmounts(state.find(c=>c.id==='holder')!,id);return [sipTempHp,drainHeal];};
 assert.deepEqual(worth(wound([victim,cup,foeOf])),[14,35]);
 assert.deepEqual([worth([victim,cup]),worth(wound([victim,cup,foeOf]),'holder'),worth(wound([victim,cup,foeOf],{isCrit:false})),worth(wound([victim,cup,foeOf],{damageType:'fire'})),worth(wound([victim,implement('chalice','Chalice',false),foeOf])),worth(wound([victim,{...cup,x:9,y:9},foeOf]))],Array.from({length:6},()=>[7,21]));
 assert.deepEqual(worth(applyCombatDamage([{...victim,conditions:[{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d4'}]},cup],{targetId:victim.id,rawDamage:3,damageType:'bleed',extra:{persistentRecovery:[{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d4'}]}} as never,victim.id,()=>1).state),[14,35]);
 // Regalia: +1 to three social skills, +2 for an adept who is a master of the skill; the aura helps saves and, for an adept, damage.
 const crown=(feats:boolean,over:Partial<Combatant>={})=>implement('regalia','Regalia',feats,{skills:{diplomacy:10,arcana:10},skillRanks:{diplomacy:6,arcana:6},...over} as Partial<Combatant>),skill=(c:Combatant,key:'diplomacy'|'arcana')=>resolveCombatSkillCheck(c,key).total;
 assert.deepEqual([skill(crown(false),'diplomacy'),skill(crown(true),'diplomacy'),skill(crown(true,{skillRanks:{diplomacy:4}}),'diplomacy'),skill(crown(true),'arcana')],[11,12,11,10]);
 const view={...geometry.strike,encounter:{...encounter,ambientLight:'bright' as const}},near={...victim,x:3,y:1};
 const help=(bearer:Combatant,traits:string[],who:Combatant=near)=>auraSaveModifiers([who,bearer],who,'will',traits,view as never).filter(m=>m.source==='Regalia aura').length;
 assert.deepEqual([help(crown(false),['fear','mental']),help(crown(false),['mental']),help(crown(true),['mental']),help(crown(true),['fire']),help(crown(true),['mental'],{...near,x:7,y:7})],[1,0,1,0,0]);
 const extra=(bearer:Combatant)=>statusBonus(projectStrikeState([near,bearer],geometry.tileMap)[0],'damage');
 assert.deepEqual([extra(crown(false)),extra(crown(true)),extra(crown(true,{level:11})),extra(crown(true,{x:9,y:9}))],[0,2,3,0]);
 // Tome adept: a free check as the turn begins, and a success helps the next attack against that creature.
 const reader=withTurnStartTriggers(implement('tome','Tome'),2,[foeOf]);
 assert.ok(turnStartTriggerOpen(reader,TOME_ADEPT,'holder')&&!turnStartTriggerOpen(withTurnStartTriggers(implement('tome','Tome',false),2,[foeOf]),TOME_ADEPT,'holder'));
 const g={...geometry,strike:{...geometry.strike,turnOwnerId:'holder'}},look=dispatchCombatAction(initialCombatantSnapshot([reader,foeOf]),l4ClassFeatRequest('tome','holder',TOME_ADEPT,[foeOf.id]),0,g,{next:()=>.5}).snapshot.state[0];
 assert.deepEqual([look.combatAssessmentOffer?.targetId,look.actionsRemaining,turnStartTriggerOpen(look,TOME_ADEPT,'holder')],[foeOf.id,reader.actionsRemaining,false]);
 assert.deepEqual(monsterHunterCandidates(tomeInsight(look,foeOf.id),'Monster Hunter',foeOf.id).map(m=>[m.type,m.value]),[['circumstance',1]]);
 // On the older enemy turn the same receipt weakens the spell itself: its DC and its attack.
 {
  const bearer=holder('bell',{classDC:60}),[,stunned]=applyRingBell([bearer,{...enemy,saves:{fortitude:0,reflex:0,will:0}} as Combatant],ringBellChange('bell',bearer,enemy.id,'Stupefied',2,enemy.id));
  const bolt=resolveSpellEntry('Telekinetic Projectile',1,'arcane',7),roll=(c:Combatant)=>resolveSpellAttackRoll(c,victim,bolt,10,10,20,{onOwnTurn:true}).rollTotal;
  assert.deepEqual([resolveSpellDC(stunned,20).total,roll(enemy)-roll(stunned)],[18,2]);
 }
 // A worn implement comes to hand in place of the held one for its own reaction, for whoever owns both.
 const ownsBoth=(held:'amulet'|'bell',worn:'amulet'|'bell',ids:string[],over:Partial<Combatant>={})=>holder(held,{thaumaturgeFirstImplement:held,secondImplement:{kind:worn},classDC:40,feats:ids.map(id=>({...feature(id,id),level:5})),...over} as Partial<Combatant>);
 const amuletIds=['class-features:Z8WpDAdAXyefLB7Q','class-features:PoclGJ7BCEyIuqJe','class-features:ALcWRnRjvuPKu4nV'],bellIds=['class-features:Z8WpDAdAXyefLB7Q','class-features:DK1LCE5pd0YCY11c','class-features:M0UnQTqofeg1npcl'];
 const shifted=strike([victim,ownsBoth('bell','amulet',amuletIds)],mixed).play(say(amulet));
 assert.deepEqual([shifted.get('holder').thaumaturgeImplement,shifted.get('holder').reactionAvailable,lost(bare.get(victim.id))-lost(shifted.get(victim.id))],['amulet',false,8]);
 const pealed=hit([victim,ownsBoth('amulet','bell',bellIds)],say(/^Ring Bell — clumsy/));
 assert.deepEqual([pealed.get('holder').thaumaturgeImplement,pealed.get(enemy.id).conditions.some(c=>c.name==='Clumsy')],['bell',true]);
 assert.equal(asks([victim,ownsBoth('bell','amulet',[])],amulet),false);
 // An adept's lantern shows the invisible within 30 feet to everyone, still concealed.
 const lamp=(feats:boolean,over:Partial<Combatant>={})=>implement('lantern','Lantern',feats,{lanternLit:true,...over} as Partial<Combatant>),ghost={...foeOf,x:4,y:1,conditions:[{name:'Invisible' as const,value:1,sourceId:foeOf.id,applicationId:'veil'}]} as Combatant;
 const sight=(bearer:Combatant,who:Combatant=victim)=>getTargetVisibilityState(who,ghost,{...encounter,ambientLight:'bright'},geometry.tileMap,thaumaturgeLanternLights([bearer]),[]).state;
 assert.deepEqual([sight(lamp(true)),sight(lamp(false)),sight(lamp(true,{lanternLit:false})),sight(lamp(true),{...victim,conditions:[{name:'Blinded'}]}),sight(lamp(true,{x:14,y:1}))],['concealed','hidden','hidden','hidden','hidden']);
 // Follow the Expert behind a regalia: training is enough, and an adept leads better at every rank.
 const lead=(feats:boolean,rank:number)=>followerCircumstance(victim,rank,implement('regalia','Regalia',feats));
 assert.deepEqual([[2,4,6,8].map(r=>lead(false,r)),[2,4,6,8].map(r=>lead(true,r)),[2,4].map(r=>followerCircumstance(victim,r,victim))],[[1,2,3,4],[2,3,4,4],[0,2]]);
 assert.deepEqual([canLeadExpert(implement('regalia','Regalia',false),2),canLeadExpert(implement('regalia','Regalia',false),0),canLeadExpert(victim,2)],[true,false,false]);
 console.log("Implements: Amulet's Abeyance, Ring Bell and Implement's Interruption, chalice, regalia and tome, with their adept benefits.");
}
