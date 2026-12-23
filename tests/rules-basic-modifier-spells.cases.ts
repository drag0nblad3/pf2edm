import {combatActionRestrictions} from '../src/lib/rules/integration/combatConditionProjection';
import {spellCastingIssue} from '../src/lib/rules/integration/spellDisruption';
import {validateStrike} from '../src/lib/rules/integration/strikeCheck';
import {compiledSeeUnseen,compiledBitOfLuckAvailable,compiledSoundSuppressed,compiledSpellEventValue,HEALERS_BLESSING_SOURCE,VITALITY_HEALING_INCREMENT} from '../src/lib/rules/effects/compiledEffects';
import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {validateLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import {applyCombatConditionGrants} from '../src/lib/rules/integration/combatConditionGrants';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {tacticalSkillTrainingAllows} from '../src/lib/rules/exploration/skillTrainingFeats';
import assert from 'node:assert/strict';
import type {Combatant,SpellcasterProfile} from '../src/types/pf2e';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {liveCompiledModifiers,tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {heightenSpell,refreshPublishedRanked,refreshCantrip} from '../src/lib/rules/spellcasting/preparation';
import {hero,encounter,tileMap} from './rules-atomic-strike.core-reactions-checkpoints.cases';

for(const [name,rank,tradition,selector,bonus,rounds] of [
 ['Protection',1,'divine','ac',1,10],
 ['Heroism',3,'divine','attack',1,100],
 ['Fleet Step',1,'arcane','land-speed',30,10],
 ['Tailwind',2,'arcane','land-speed',10,4800],
 ['Thicket of Knives',1,'arcane','deception',2,10],
] as const){
 const spell=resolveSpellEntry(name,rank,tradition,5);
 assert.ok(spell.compiledEffect,name);
 assert.equal(spell.manualOnly,false);
 assert.equal(refreshPublishedRanked({...spell,manualOnly:true},5).manualOnly,false);
 assert.equal(refreshPublishedRanked({...spell,manualOnly:true,ruleStatus:'custom'},5).manualOnly,true);
 const sc:SpellcasterProfile={name:'Test',tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]};
 const caster:Combatant={...hero,level:5,spellcasters:[sc],conditions:[],reactionAvailable:false,skills:{...hero.skills,deception:3},skillRanks:{...hero.skillRanks,deception:0},playerAttributes:{...hero.playerAttributes,cha:3} as NonNullable<Combatant['playerAttributes']>};
 const ally:Combatant={...hero,id:'buff-ally',x:1,conditions:[],reactionAvailable:false};
 const target=spell.targetType==='self'?caster:ally;
 const option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option?.usable,name);
 const snap=initialCombatantSnapshot([caster,ally]);
 const request=compiledEffectSpellRequest('buff:'+name,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},target.id);
 const geom={encounter:{...encounter,id:'buff-test'},tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,defensiveWindows:true,outcomeWindows:true};
 const result=executeCompiledEffectSpell(snap,request,snap.revision,geom,{next:()=>0.9},option.spell);
 assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
 const after=result.snapshot.state.find(c=>c.id===target.id)!;
 const paid=result.snapshot.state.find(c=>c.id===caster.id)!;
 assert.equal(paid.actionsRemaining,1);
 assert.equal(paid.spellcasters?.[0].slotsUsed[rank],1);
 assert.equal(liveCompiledModifiers(after,selector)[0]?.value,bonus);
 if(selector==='land-speed')assert.equal(movementAllowanceFt(after,result.snapshot.state,'stride'),caster.speedFt+bonus);
 if(name==='Thicket of Knives'){assert.equal(tacticalSkillTrainingAllows(after,'feint'),true);assert.equal(tacticalSkillTrainingAllows(after,'disarm'),false);assert.equal(resolveCombatSkillCheck(after,'deception',[],'rolled-skill').total,10);}
 if(name==='Protection')for(const save of ['fortitude','reflex','will'])assert.equal(liveCompiledModifiers(after,save)[0]?.value,1);
 if(name==='Heroism')for(const stat of ['perception','athletics','will'])assert.equal(liveCompiledModifiers(after,stat)[0]?.value,1);
 assert.equal(after.compiledEffects?.groups[0].duration.kind,'turns');
 const clock=after.compiledEffects?.groups[0].duration;
 if(clock?.kind!=='turns')throw Error('Wrong duration');
 assert.equal(clock.remaining,rounds);
 let expired=after;for(let i=0;i<rounds;i++)expired=tickLiveCompiledEffects(expired,[caster.id],'start');
 assert.equal(liveCompiledModifiers(expired,selector).length,0);
 if(name==='Thicket of Knives')assert.equal(tacticalSkillTrainingAllows(expired,'feint'),false);
}
const heroism=heightenSpell(resolveSpellEntry('Heroism',3,'divine',5),6);
assert.equal(heroism.compiledEffect?.members[0].kind,'modifier');
if(heroism.compiledEffect?.members[0].kind==='modifier')assert.equal(heroism.compiledEffect.members[0].value,2);
console.log('Basic spell batch: five owned native casts, slot/action debit, active modifiers, speed and expiry');

const tail=heightenSpell(resolveSpellEntry('Tailwind',1,'arcane',3),2);
assert.equal(tail.compiledEffect?.duration.kind==='origin-start-or-elapsed'&&tail.compiledEffect.duration.seconds,28800);

/** Cantrip inventory rank stays zero; effective rank determines lifetime.
 * Both typed modifiers are part of the same owned effect and expire together. */
for(const [level,rounds] of [[1,10],[3,100]] as const){
 const spell=resolveSpellEntry('Musical Accompaniment',0,'arcane',level);
 assert.equal(spell.rank,0);
 assert.equal(spell.isCantrip,true);
 assert.equal(spell.manualOnly,false);
 const old={...spell,rankProfiles:undefined,compiledEffect:undefined,manualOnly:true};
 assert.equal(refreshCantrip(old,level).manualOnly,false);
 assert.equal(refreshCantrip({...old,ruleStatus:'custom'},level).manualOnly,true);
 assert.equal(spell.compiledEffect?.duration.kind==='origin-start-or-elapsed'&&spell.compiledEffect.duration.rounds,rounds);
 const sc:SpellcasterProfile={name:'Test',tradition:'arcane',castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax:{1:1},slotsUsed:{},spells:[spell]};
 const caster:Combatant={...hero,level,spellcasters:[sc],conditions:[],reactionAvailable:false};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option?.usable);
 const snap=initialCombatantSnapshot([caster]);
 const request=compiledEffectSpellRequest('musical:'+level,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},caster.id);
 const geom={encounter:{...encounter,id:'musical-test'},tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,defensiveWindows:true,outcomeWindows:true};
 const result=executeCompiledEffectSpell(snap,request,snap.revision,geom,{next:()=>0.9},option.spell);
 assert.equal(result.status,'completed',JSON.stringify(result));
 const after=result.snapshot.state[0];
 assert.equal(after.actionsRemaining,1);
 assert.deepEqual(after.spellcasters?.[0].slotsUsed,{});
 assert.equal(liveCompiledModifiers(after,'performance')[0]?.value,1);
 const stealth=liveCompiledModifiers(after,'stealth')[0];
 assert.equal(stealth?.value,-4);
 assert.equal(stealth?.type,'circumstance');
 assert.equal(liveCompiledModifiers(after,'diplomacy').length,0);
 assert.equal(after.compiledEffects?.groups.length,1);
 let expired=after;
 for(let i=0;i<rounds;i++)expired=tickLiveCompiledEffects(expired,[caster.id],'start');
 assert.equal(liveCompiledModifiers(expired,'performance').length,0);
 assert.equal(liveCompiledModifiers(expired,'stealth').length,0);
}

/** Low-level defensive spells share the ordinary cast transaction and typed
 * save modifiers; Guided Introspection consumes its owned application once. */
for(const [name,rank,focus,cost] of [['Guided Introspection',1,true,2],['Guided Introspection',4,true,2],['Strength of Mind',3,false,1]] as const){
 const level=rank*2-1,tradition=focus?'divine':'occult';
 const spell=resolveSpellEntry(name,rank,focus?'focus':tradition,level,focus);
 assert.ok(spell.compiledEffect,name);
 assert.equal(spell.isFocus,focus);
 const sc:SpellcasterProfile={name:'Defensive test',tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax:focus?{}:{[rank]:1},slotsUsed:{},spells:focus?[]:[spell]};
 const caster:Combatant={...hero,level,actionsRemaining:3,spellcasters:[sc],focusPointsCurrent:focus?1:0,focusPointsMax:focus?1:0,focusSpells:focus?[spell]:[],conditions:[],reactionAvailable:false};
 const ally:Combatant={...hero,id:'defensive-ally',x:1,conditions:[],compiledEffects:undefined,hasBravery:false,reactionAvailable:false};
 const option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option?.usable,name);
 const snap=initialCombatantSnapshot([caster,ally]);
 const geom={encounter:{...encounter,id:'defensive-buff'},tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,defensiveWindows:true,outcomeWindows:true};
 const request=compiledEffectSpellRequest('defensive:'+name+':'+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:cost},ally.id);
 const result=executeCompiledEffectSpell(snap,request,snap.revision,geom,{next:()=>0.9},option.spell);
 assert.equal(result.status,'completed',JSON.stringify(result));
 const after=result.snapshot.state.find(c=>c.id===ally.id)!,paid=result.snapshot.state.find(c=>c.id===caster.id)!;
 assert.equal(paid.actionsRemaining,3-cost);
 assert.equal(paid.focusPointsCurrent,0);
 assert.equal(paid.spellcasters?.[0].slotsUsed[rank]??0,focus?0:1);
 const fear=focus?(rank>=4?2:1):2;
 assert.equal(stackModifiers(liveCompiledModifiers(after,'will',['fear'])).total,fear);
 assert.equal(liveCompiledModifiers(after,'will',['fire']).filter(m=>m.applicable!==false).length,0);
 assert.equal(liveCompiledModifiers(after,'attack',['fear']).length,0);
 if(focus){
  assert.equal(liveCompiledModifiers(after,'fortitude',['emotion'])[0]?.value,fear);
  assert.equal(liveCompiledModifiers(after,'will',['mental']).filter(m=>m.applicable!==false).length,0);
  const unrelated=applyCombatConditionGrants(after,[{name:'Clumsy',value:2}]);
  assert.equal(unrelated.compiledEffects?.groups.length,1);
  for(const name of ['Frightened','Stupefied'] as const){
   const reduced=applyCombatConditionGrants(after,[{name,value:3}]);
   assert.equal(reduced.conditions.find(c=>c.name===name)?.value,2);
   assert.equal(liveCompiledModifiers(reduced,'will',['fear']).length,0);
   assert.equal(applyCombatConditionGrants(reduced,[{name,value:4}]).conditions.find(c=>c.name===name)?.value,4);
  }
  const confused=applyCombatConditionGrants(after,[{name:'Confused',durationRounds:3}]);
  assert.equal(confused.conditions.find(c=>c.name==='Confused')?.durationRounds,2);
  assert.equal(liveCompiledModifiers(confused,'will',['fear']).length,0);
  const min=applyCombatConditionGrants(after,[{name:'Frightened',value:1}]);
  assert.equal(min.conditions.find(c=>c.name==='Frightened')?.value,1);
 }else{
  assert.equal(liveCompiledModifiers(after,'reflex',['mental'])[0]?.value,1);
  assert.equal(liveCompiledModifiers(after,'will',['emotion']).filter(m=>m.applicable!==false).length,0);
 }
 let expired=after;for(let i=0;i<(focus?10:100);i++)expired=tickLiveCompiledEffects(expired,[caster.id],'start');
 assert.equal(liveCompiledModifiers(expired,'will',['fear']).length,0);
}

// Tempest Cloak reuses typed, trait-scoped saving throw modifiers.
{
 const spell=resolveSpellEntry('Tempest Cloak',3,'primal',5);
 assert.ok(spell.compiledEffect);
 const sc:SpellcasterProfile={name:'Tempest Cloak test',tradition:'primal',castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax:{3:1},slotsUsed:{},spells:[spell]};
 const caster:Combatant={...hero,level:5,actionsRemaining:3,spellcasters:[sc],conditions:[],reactionAvailable:false};
 const ally:Combatant={...hero,id:'tempest-ally',x:1,conditions:[],compiledEffects:undefined,reactionAvailable:false};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option?.usable);
 const snap=initialCombatantSnapshot([caster,ally]);
 const geom={encounter:{...encounter,id:'tempest-cloak'},tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,defensiveWindows:true,outcomeWindows:true};
 const request=compiledEffectSpellRequest('tempest-cloak',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},ally.id);
 const result=executeCompiledEffectSpell(snap,request,snap.revision,geom,{next:()=>.9},option.spell);
 assert.equal(result.status,'completed',JSON.stringify(result));
 const after:Combatant=result.snapshot.state.find((c:Combatant)=>c.id===ally.id)!;
 const paid:Combatant=result.snapshot.state.find((c:Combatant)=>c.id===caster.id)!;
 assert.equal(paid.actionsRemaining,1);
 assert.equal(paid.spellcasters?.[0].slotsUsed[3],1);
 for(const save of ['fortitude','reflex','will']){
  const candidates=liveCompiledModifiers(after,save,['auditory']);
  assert.equal(stackModifiers(candidates).total,2);
  assert.ok(candidates.some(m=>m.type==='circumstance'&&m.value===2&&m.applicable!==false));
  assert.equal(stackModifiers(liveCompiledModifiers(after,save,['sonic'])).total,0);
 }
 assert.equal(liveCompiledModifiers(paid,'will',['auditory']).length,0);
 let expired:Combatant=after;
 for(let i=0;i<10;i++)expired=tickLiveCompiledEffects(expired,[caster.id],'start');
 assert.equal(liveCompiledModifiers(expired,'will',['auditory']).length,0);
}

for(const [name,rank,focus,cost] of [['Blur',2,false,2],['Athletic Rush',1,true,1]] as const){
 const tradition=focus?'divine':'occult',level=rank*2-1;
 const spell=resolveSpellEntry(name,rank,focus?'focus':tradition,level,focus);
 assert.ok(spell.compiledEffect,name);
 const sc:SpellcasterProfile={name:'Test',tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax:focus?{}:{[rank]:1},slotsUsed:{},spells:focus?[]:[spell]};
 const caster:Combatant={...hero,level,spellcasters:[sc],focusPointsCurrent:focus?1:0,focusPointsMax:focus?1:0,focusSpells:focus?[spell]:[],conditions:[],reactionAvailable:false};
 const ally:Combatant={...hero,id:'blur-ally',x:1,conditions:[],reactionAvailable:false};
 const target=focus?caster:ally;
 const option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option?.usable,name);
 const snap=initialCombatantSnapshot([caster,ally]);
 const geom={encounter:{...encounter,id:'blur-rush-test'},tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,defensiveWindows:true,outcomeWindows:true};
 const req=compiledEffectSpellRequest('buff:'+name,{actorId:caster.id,optionKey:option.key,rank,actionCost:cost},target.id);
 const result=executeCompiledEffectSpell(snap,req,snap.revision,geom,{next:()=>0.9},option.spell);
 assert.equal(result.status,'completed',JSON.stringify(result));
 const paid=result.snapshot.state.find(c=>c.id===caster.id)!,after=result.snapshot.state.find(c=>c.id===target.id)!;
 assert.equal(paid.actionsRemaining,3-cost);
 assert.equal(paid.focusPointsCurrent,0);
 assert.equal(paid.spellcasters?.[0].slotsUsed[rank]??0,focus?0:1);
 assert.ok(after.compiledEffects);
 assert.equal(validateLiveCompiledEffects(after.compiledEffects!,after.id,new Set([caster.id,ally.id])),undefined);
 const observer={...hero,id:'observer',side:'enemy' as const,x:2,conditions:[]};
 const visible=(a:Combatant,shelter=false,ambientLight:'bright'|'dim'='bright')=>getTargetVisibilityState(observer,a,{...encounter,ambientLight},tileMap,[],[],false,shelter);
 if(focus){
  assert.equal(movementAllowanceFt(after,result.snapshot.state,'stride'),caster.speedFt+10);
  assert.equal(liveCompiledModifiers(after,'athletics')[0]?.value,2);
  assert.equal(after.x,caster.x); // optional embedded movement not chosen
 }else{
  assert.equal(visible(after).state,'concealed');
  assert.equal(visible(after).flatCheckDC,5);
  assert.equal(visible(after,true).state,'observed');
  assert.equal(visible(after,true,'dim').state,'concealed');
  assert.equal(visible({...after,conditions:[{name:'Concealed'}]},true).state,'concealed');
  assert.equal(visible({...after,conditions:[{name:'Hidden'}]}).state,'hidden');
 }
 let expired=after;
 for(let i=0;i<(focus?1:10);i++)expired=tickLiveCompiledEffects(expired,[caster.id],'start');
 if(focus){assert.equal(liveCompiledModifiers(expired,'athletics').length,0);assert.equal(movementAllowanceFt(expired,[expired,ally],'stride'),caster.speedFt);}
 else assert.equal(visible(expired).state,'observed');
}

/** Source-owned event values use ordinary paid spell casts, not check modifiers. */
for(const [name,rank] of [["Healer's Blessing",1],["Healer's Blessing",3],['Veil of Confidence',1]] as const){
 const veil=name==='Veil of Confidence',level=2*rank-1;
 const spell=resolveSpellEntry(name,rank,'focus',level,true);
 assert.ok(spell.compiledEffect,name);
 const heal=resolveSpellEntry('Heal',1,'divine',level);
 const sc:SpellcasterProfile={name:'Test',tradition:'divine',castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax:{1:2},slotsUsed:{},spells:[heal]};
 const caster:Combatant={...hero,level,spellcasters:[sc],focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],conditions:veil?[{name:'Frightened',value:2}]:[],reactionAvailable:false};
 const ally:Combatant={...hero,id:'blessing-ally',x:1,currentHp:10,maxHp:100,traits:['human'],saves:{fortitude:5,reflex:5,will:5},conditions:[],reactionAvailable:false};
 const target=veil?caster:ally;
 const geom={encounter:{...encounter,id:'focus-event-buff'},tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,defensiveWindows:true,outcomeWindows:true};
 const option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option?.usable,name);
 const snap=initialCombatantSnapshot([caster,ally]);
 const request=compiledEffectSpellRequest('focus-event:'+name+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:1},target.id);
 if(!veil){
  const undead=initialCombatantSnapshot([caster,{...ally,traits:['undead'],voidHealing:true}]);
  const rejected=executeCompiledEffectSpell(undead,request,0,geom,{next:()=>0.5},option.spell);
  assert.equal(rejected.snapshot.revision,0);
 }
 const result=executeCompiledEffectSpell(snap,request,0,geom,{next:()=>0.5},option.spell);
 assert.equal(result.status,'completed',JSON.stringify(result));
 const paid=result.snapshot.state.find(c=>c.id===caster.id)!,after=result.snapshot.state.find(c=>c.id===target.id)!;
 assert.equal(paid.actionsRemaining,2);assert.equal(paid.focusPointsCurrent,0);
 assert.ok(after.compiledEffects);
 assert.equal(validateLiveCompiledEffects(after.compiledEffects!,after.id,new Set([caster.id,ally.id])),undefined);
 let expired=after;for(let i=0;i<10;i++)expired=tickLiveCompiledEffects(expired,[caster.id],'start');
 if(veil){
  assert.equal(after.conditions.find(c=>c.name==='Frightened')?.value,1);
  assert.equal(applyCombatConditionGrants(after,[{name:'Frightened',value:3,sourceId:'fear:test'}]).conditions.find(c=>c.sourceId==='fear:test')?.value,2);
  assert.equal(applyCombatConditionGrants({...after,conditions:[]},[{name:'Frightened',value:1}]).conditions.length,0);
  assert.equal(applyCombatConditionGrants({...expired,conditions:[]},[{name:'Frightened',value:2}]).conditions[0]?.value,2);
 }else{
  assert.equal(compiledSpellEventValue(after.compiledEffects,after.id,HEALERS_BLESSING_SOURCE,VITALITY_HEALING_INCREMENT),2*rank);
  assert.equal(compiledSpellEventValue(expired.compiledEffects,expired.id,HEALERS_BLESSING_SOURCE,VITALITY_HEALING_INCREMENT),0);
  assert.equal(applyCombatHealing([paid,after],after.id,3).restored,3); // nonspell healing excluded
  const healOption=buildCastOptions(paid).find(o=>o.spell.name==='Heal')!;
  assert.ok(healOption);
  const healSnap=initialCombatantSnapshot([paid,after]);
  const healReq=compiledEffectSpellRequest('blessed-heal:'+rank,{actorId:paid.id,optionKey:healOption.key,rank:1,actionCost:1},after.id);
  // Heal preflights both physiology branches; a complete creature has saves.
  // The living recipient must select healing without rolling the dormant save.
  let healRolls=0;
  const actual=executeCompiledEffectSpell(healSnap,healReq,0,geom,{next:()=>{healRolls++;return 0.01;}},healOption.spell);
  assert.equal(actual.status,'completed',JSON.stringify(actual));
  assert.equal(healRolls,1,'Only the healing die is consumed');
  assert.equal(actual.snapshot.state.find(c=>c.id===paid.id)?.actionsRemaining,1);
  assert.equal(actual.snapshot.state.find(c=>c.id===after.id)?.currentHp,11+2*rank);
  assert.equal(actual.snapshot.state.find(c=>c.id===paid.id)?.spellcasters?.[0].slotsUsed[1],1);
 }
}

for(const [name,rank] of [['Silence',2],['Silence',3],['Infernal Supervision',2],['Infernal Supervision',4],['Infernal Supervision',6]] as const){
 const level=rank*2-1,silence=name==='Silence',spell=resolveSpellEntry(name,rank,'occult',level);
 assert.ok(spell.compiledEffect,name);
 const sc:SpellcasterProfile={name:'Test',tradition:'occult',castingType:'spontaneous',ability:'cha',attackBonus:10,spellDC:20,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]};
 const caster:Combatant={...hero,level,spellcasters:[sc],conditions:[],reactionAvailable:false};
 const ally:Combatant={...hero,id:'silent-ally',x:1,conditions:[],reactionAvailable:false};
 const target=silence?ally:caster;
 const option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option?.usable);
 const snap=initialCombatantSnapshot([caster,ally]);
 const geom={encounter:{...encounter,id:'occult-buff'},tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,defensiveWindows:true,outcomeWindows:true};
 const req=compiledEffectSpellRequest('occult-buff:'+name+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},target.id);
 const cast=executeCompiledEffectSpell(snap,req,0,geom,{next:()=>0.5},option.spell);
 assert.equal(cast.status,'completed',JSON.stringify(cast));
 const paid=cast.snapshot.state.find(c=>c.id===caster.id)!,after=cast.snapshot.state.find(c=>c.id===target.id)!;
 assert.equal(paid.actionsRemaining,1);assert.equal(paid.spellcasters?.[0].slotsUsed[rank],1);
 assert.ok(after.compiledEffects);
 assert.equal(validateLiveCompiledEffects(after.compiledEffects!,after.id,new Set([caster.id,ally.id])),undefined);
 if(silence){
  assert.equal(compiledSoundSuppressed(after),true);
  assert.equal(compiledSoundSuppressed(paid),false);
  assert.ok(combatActionRestrictions(after,{id:'demoralize',traits:['auditory','mental']}).length);
  assert.equal(combatActionRestrictions(after,{id:'stride',traits:['move']}).length,0);
  assert.ok(spellCastingIssue(after,{id:'normal',traits:['manipulate']}));
  assert.equal(spellCastingIssue(after,{id:'quiet',traits:['subtle','manipulate']}),undefined);
  assert.ok(spellCastingIssue(after,{id:'sonic',traits:['subtle'],damageType:'sonic'}));
  assert.equal(validateStrike({...after,actionsRemaining:3},paid,{...hero.weapons[0],damageType:'sonic'},[{...after,actionsRemaining:3},paid],tileMap,1,true).allowed,false);
  let expired=after;for(let i=0;i<10;i++)expired=tickLiveCompiledEffects(expired,[caster.id],'start');
  assert.equal(compiledSoundSuppressed(expired),false);
  assert.equal(spellCastingIssue(expired,{id:'normal',traits:['manipulate']}),undefined);
 }else{
  assert.equal(liveCompiledModifiers(after,'deception')[0]?.value,1);
  assert.equal(liveCompiledModifiers(after,'intimidation')[0]?.value,1);
  assert.equal(liveCompiledModifiers(after,'athletics').length,0);
  assert.equal(spell.compiledEffect?.duration.kind==='origin-start-or-elapsed'&&spell.compiledEffect.duration.seconds,rank>=6?28800:rank>=4?3600:600);
 }
}
assert.equal(resolveSpellEntry('Silence',4,'occult',7).manualOnly,true);

import {applyLiveCompiledEffect} from '../src/lib/rules/integration/liveCompiledEffects';
import {createDamageWindows,NativeDamageWindow} from '../src/lib/rules/integration/nativeDamageWindows';
import {resolveNativeSaveResponses,applyNativeSaveResponses,saveResponseData} from '../src/lib/rules/integration/nativeSaveResponses';
{
 const spell=resolveSpellEntry('Bit of Luck',1,'focus',1,true);
 assert.ok(spell.compiledEffect);
 const sc:SpellcasterProfile={name:'Test',tradition:'divine',castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax:{},slotsUsed:{},spells:[]};
 const caster:Combatant={...hero,heroPoints:0,level:1,spellcasters:[sc],focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],conditions:[],reactionAvailable:false};
 const ally:Combatant={...hero,id:'lucky-ally',x:1,heroPoints:1,conditions:[],reactionAvailable:false};
 const other:Combatant={...ally,id:'other-ally',x:2};
 const geom={encounter:{...encounter,id:'luck-test'},tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,nowSeconds:120,defensiveWindows:true,outcomeWindows:true};
 const opt=buildCastOptions(caster).find(o=>o.spell.name==='Bit of Luck')!;
 const initial=initialCombatantSnapshot([caster,ally,other]);
 const req=compiledEffectSpellRequest('bit-luck',{actorId:caster.id,optionKey:opt.key,rank:1,actionCost:2},ally.id);
 const cast=executeCompiledEffectSpell(initial,req,0,geom,{next:()=>0.5},opt.spell);
 assert.equal(cast.status,'completed',JSON.stringify(cast));
 const paid=cast.snapshot.state[0],blessed=cast.snapshot.state[1];
 assert.equal(paid.focusPointsCurrent,0);assert.equal(paid.actionsRemaining,1);
 assert.ok(compiledBitOfLuckAvailable(blessed));
 assert.deepEqual(blessed.sourceScopedEffects?.[0]?.duration,{kind:'elapsed',expiresAtSeconds:86520});
 const app={id:'second',originId:caster.id,recipientId:ally.id,encounterId:geom.encounter.id,turnOwnerId:caster.id,nowSeconds:120};
 assert.throws(()=>applyLiveCompiledEffect(cast.snapshot.state,spell.compiledEffect!,app),/nonimmune/);
 const replacement=applyLiveCompiledEffect(cast.snapshot.state,spell.compiledEffect!,{...app,recipientId:other.id});
 assert.equal(compiledBitOfLuckAvailable(replacement[1]),false);
 assert.equal(compiledBitOfLuckAvailable(replacement[2]),true);
 assert.deepEqual(replacement[1].sourceScopedEffects,blessed.sourceScopedEffects);
 const saveRequest={id:'lucky-save',actorId:caster.id,actionId:'test:save',targetIds:[ally.id]};
 const context={save:'will' as const,traits:[],magical:true};
 const resolve=(_a:Combatant,natural:number)=>({natural,rollTotal:natural,dc:10,degree:natural>=10?'success' as const:'failure' as const});
 let offered:NativeDamageWindow|undefined;
 try{resolveNativeSaveResponses(blessed,context,resolve,()=>{throw Error('Rolled before choosing');},createDamageWindows(saveRequest,[]),true);}
 catch(e){if(e instanceof NativeDamageWindow)offered=e;else throw e;}
 assert.ok(offered);assert.equal(offered.choice.actionId,'fortune:bit-of-luck');
 const chosen=createDamageWindows(saveRequest,[{windowId:offered.event.id,choiceId:offered.choice.id}]);
 let dice=[3,17];
 const result=resolveNativeSaveResponses(blessed,context,resolve,()=>dice.shift()!,chosen,true);
 chosen.finish();assert.equal(dice.length,0);assert.equal(result.natural,17);assert.equal(result.bitOfLuckSpent,true);assert.equal(result.heroPointSpent,false);
 const spent=applyNativeSaveResponses(cast.snapshot.state,ally.id,context,saveResponseData(result),true)[1];
 assert.equal(compiledBitOfLuckAvailable(spent),false);assert.equal(spent.heroPoints,1);
 assert.deepEqual(spent.sourceScopedEffects,blessed.sourceScopedEffects);
 assert.throws(()=>applyNativeSaveResponses([paid,spent],ally.id,context,saveResponseData(result),true),/no longer available/);
 const noHero={...blessed,heroPoints:0};
 const declined=createDamageWindows(saveRequest,[{windowId:offered.event.id,choiceId:null}]);
 const normal=resolveNativeSaveResponses(noHero,context,resolve,()=>3,declined,true);
 declined.finish();assert.equal(normal.natural,3);assert.equal(normal.bitOfLuckSpent,undefined);
 assert.equal(compiledBitOfLuckAvailable(noHero),true);
}

import {resolveDamagePackets as resolveBatchDamagePackets} from '../src/lib/damagePackets';
for(const [name,rank,tradition,focus,cost] of [
 ['Soothing Words',1,'divine',true,1],['Soothing Words',5,'divine',true,1],
 ['Magic Hide',1,'primal',true,1],['Embrace the Pit',3,'divine',true,1],['Embrace the Pit',5,'divine',true,1],
 ['See the Unseen',2,'occult',false,2],['See the Unseen',5,'divine',false,2]
] as const){
 const level=rank*2-1,spell=resolveSpellEntry(name,rank,focus?'focus':tradition,level,focus);
 // Embrace the Pit grants only resistances, so the primitive spell program plays it.
 assert.equal(!!spell.compiledEffect,name!=='Embrace the Pit',name);
 const sc:SpellcasterProfile={name:'Test',tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax:focus?{}:{[rank]:1},slotsUsed:{},spells:focus?[]:[spell]};
 const caster:Combatant={...hero,level,spellcasters:[sc],focusPointsCurrent:focus?1:0,focusPointsMax:focus?1:0,focusSpells:focus?[spell]:[],conditions:[],reactionAvailable:false};
 const animal=name==='Magic Hide';
 const ally:Combatant={...hero,id:'expanded-ally',x:caster.x+1,y:caster.y,conditions:[],reactionAvailable:false,...(animal?{companionKind:'animal_companion' as const,masterCombatantId:caster.id}:{})};
 const target=name==='Soothing Words'||animal?ally:caster;
 const geom={encounter:{...encounter,id:'expanded-defensive-batch'},tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,nowSeconds:100,defensiveWindows:true,outcomeWindows:true};
 const opt=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(opt,name);
 const req=compiledEffectSpellRequest('expanded:'+name+rank,{actorId:caster.id,optionKey:opt.key,rank,actionCost:cost},target.id);
 if(animal){
  const wrong=initialCombatantSnapshot([caster,{...ally,masterCombatantId:'other'}]);
  assert.notEqual(executeCompiledEffectSpell(wrong,req,0,geom,{next:()=>.5},opt.spell).status,'completed');
 }
 const initial=initialCombatantSnapshot([caster,ally]);
 const cast=executeCompiledEffectSpell(initial,req,0,geom,{next:()=>.5},opt.spell);
 assert.equal(cast.status,'completed',name+': '+JSON.stringify(cast));
 const paid=cast.snapshot.state[0],after=cast.snapshot.state.find(c=>c.id===target.id)!;
 assert.equal(paid.actionsRemaining,3-cost);
 if(focus)assert.equal(paid.focusPointsCurrent,0);else assert.equal(paid.spellcasters?.[0].slotsUsed[rank],1);
 assert.equal(validateLiveCompiledEffects(after.compiledEffects!,after.id,new Set([caster.id,ally.id])),undefined);
 if(name==='Soothing Words'){
  assert.equal(stackModifiers(liveCompiledModifiers(after,'will',[])).total,rank>=5?2:1);
  assert.equal(stackModifiers(liveCompiledModifiers(after,'will',['emotion'])).total,rank>=5?3:2);
  assert.equal(liveCompiledModifiers(after,'fortitude',['emotion']).length,0);
 }else if(animal){
  assert.equal(stackModifiers(liveCompiledModifiers(after,'ac')).total,1);
 }else if(name==='Embrace the Pit'){
  const defensive={...after,resistances:[],immunities:[],weaknesses:[]};
  assert.equal(resolveBatchDamagePackets(defensive,[{type:'fire',amount:20}]).total,rank===5?10:15);
  assert.equal(resolveBatchDamagePackets(defensive,[{type:'poison',amount:20}]).total,rank===5?10:15);
  assert.equal(resolveBatchDamagePackets(defensive,[{type:'slashing',amount:20}],undefined,{materials:['silver']}).total,20);
  assert.equal(resolveBatchDamagePackets(defensive,[{type:'slashing',amount:20}],undefined,{materials:[]}).total,rank===5?17:19);
 }else{
  assert.equal(compiledSeeUnseen(after),true);
  assert.equal(spell.compiledEffect?.duration.kind==='origin-start-or-elapsed'&&spell.compiledEffect.duration.seconds,rank>=5?28800:600);
 }
 const rounds=spell.compiledEffect?.duration.kind==='origin-start-or-elapsed'?spell.compiledEffect.duration.rounds:10;
 let expired=after;for(let i=0;i<rounds;i++)expired=tickLiveCompiledEffects(expired,[caster.id],'start');
 assert.equal(expired.compiledEffects,undefined,name);
}
