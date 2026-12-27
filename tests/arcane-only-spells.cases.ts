// Arcane-only spells and the arcane classes' focus spells (scripts/primitive-spell-own-text.mjs), cast and played.
import assert from 'node:assert/strict';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {classStanceState,spellDamageResistance} from '../src/lib/earlyClassFeatures';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {computeReachableCells} from '../src/lib/combatEngine';
import {compiledAreaSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {clearDebrisChoices,clearDebrisRequest} from '../src/lib/rules/integration/clearDebris';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {checkState} from '../src/lib/rules/integration/encounterCheckpointState';
import {resolveCastVariant} from '../src/lib/rules/integration/spellCastVariants';
import {validateStrike} from '../src/lib/rules/integration/strikeCheck';
import {ordinaryEnemyHostileTarget} from '../src/lib/rules/combat/enemyAbilityLimits';
import {attemptedAction,lockBefore} from '../src/lib/rules/spellcasting/forbiddenThought';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
import {person,weapon} from '../scripts/fuzz-reaction-entries';
import type {Combatant,CombatEncounterData,SpellEntry,SpellcasterProfile} from '../src/types/pf2e';

export function arcaneOnlySpellCases(){
 const encounter={id:'arcane',name:'Arcane',gridWidth:24,gridHeight:20,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
 const at=(turnOwnerId='caster',round=1)=>({encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId,defensiveWindows:true,outcomeWindows:true,nowSeconds:600}) as never,ground=(turnOwnerId='caster')=>({encounter,tileMap,strike:at(turnOwnerId)}) as never;
 const caster=(name:string,level:number,over:Partial<Combatant>={})=>{
  const spell=resolveSpellEntry(name,Math.ceil(level/2),'focus',level,true);
  assert.equal(spell.manualOnly,false,name);
  return person({id:'caster',name:'Wizard',side:'pc',level,x:2,y:10,actionsRemaining:3,freeHands:2,heroPoints:0,focusPointsCurrent:2,focusPointsMax:2,focusSpells:[spell],
   spellcasters:[{name:'Test',tradition:'arcane',castingType:'prepared',castingSource:'class',ability:'int',attackBonus:10,spellDC:20,slotsMax:{},slotsUsed:{},spells:[]} as unknown as SpellcasterProfile],...over} as Partial<Combatant>);
 };
 const other=(id:string,x:number,y:number,over:Partial<Combatant>={})=>person({id,name:id,side:'enemy',level:1,x,y,currentHp:100,maxHp:100,ac:20,saves:{fortitude:0,reflex:0,will:0},conditions:[],...over} as Partial<Combatant>);
 const dice=(die:number)=>({next:()=>(die-.5)/20});
 const shaped=(spell:SpellEntry,cost:1|2|3,level:number)=>{const r=resolveCastVariant(spell,cost,level);assert.ok(r.ok,JSON.stringify(r));return r.spell;};
 const play=(people:Combatant[],to:{aim?:{x:number;y:number};ids?:string[]},cost:1|2|3,die=10)=>{
  const me=people[0],option=buildCastOptions(me).find(o=>o.kind==='focus')!,selection={actorId:me.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:cost},start=initialCombatantSnapshot(people);
  const request=to.aim?compiledAreaSpellRequest('cast',selection,to.aim,people,shaped(option.spell,cost,me.level),at()):compiledEffectSpellRequest('cast',selection,to.ids!);
  return request&&executeCompiledEffectSpell(start,request,start.revision,at(),dice(die));
 };
 const of=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id)!;
 const done=(r:ReturnType<typeof play>)=>{assert.equal(r?.status,'completed',JSON.stringify(r&&'issues' in r?r.issues:r?.status));checkState(r!.snapshot.state as Combatant[]);return r!.snapshot;};
 const endTurn=(from:RuleSnapshot<Combatant[]>,who:string,round:number,die=10)=>{const r=executeEndTurn(from,endTurnRequest('t'+who+round,who),{turnOwnerId:who,round,encounterId:encounter.id,encounterStartSeconds:600,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources:[],darknessZones:[]}} as never,from.revision,dice(die));assert.equal(r.status,'completed',JSON.stringify(r));return r.snapshot;};
 const cond=(c:Combatant,name:string)=>c.conditions.find(k=>k.name===name);
 // The natural roll of the target's first save, against DC 20.
 const save=(name:string,level:number,natural:number,foe:Partial<Combatant>={},more:Partial<Combatant>={})=>done(play([caster(name,level,more),other('foe',6,10,foe)],{ids:['foe']},1,natural));

 // Charming Push: worse against the caster alone, harmless to them, or stunned.
 const good={saves:{fortitude:8,reflex:8,will:8}};
 const pushed=save('Charming Push',5,14,good),after=of(pushed.state,'foe');
 assert.equal(after.conditions.filter(c=>String(c.name)==='Charming Push').length,1);
 assert.deepEqual(cond(after,'Charming Push')?.durationRounds,1);
 assert.equal(cond(of(save('Charming Push',5,8,good).state,'foe'),'Charmed')?.durationRounds,1);
 const stunned=of(save('Charming Push',5,1,good).state,'foe');
 assert.equal(cond(stunned,'Stunned')?.value,1);assert.ok(cond(stunned,'Charmed'));
 assert.deepEqual(of(save('Charming Push',5,20,good).state,'foe').conditions,[]);

 const strikes=(state:readonly Combatant[],targetId:string,natural:number)=>{
  const ready=state.map(c=>c.id==='foe'?{...c,x:3,y:10,actionsRemaining:3,weapons:[weapon({})]}:c.id===targetId?{...c,x:targetId==='caster'?2:4,y:10}:c),start=initialCombatantSnapshot(ready as Combatant[]);
  const {route}=dispatchCombatAction(start,strikeRequest('hit','foe',targetId,ready.find(c=>c.id==='foe')!.weapons![0].id),start.revision,ground('foe'),dice(natural));
  assert.equal(route.route,'resolver');return (route as Extract<typeof route,{route:'resolver'}>).result;
 };
 const bystander=other('ally',4,10,{side:'pc',ac:20});
 const total=(r:ReturnType<typeof strikes>)=>{assert.equal(r.status,'completed',JSON.stringify(r).slice(0,900));return JSON.stringify(r).match(/"total":(-?\d+)/)?.[1];};
 const plainFoe=[{...caster('Charming Push',5),ac:20},other('foe',3,10),bystander],marked=plainFoe.map(c=>c.id==='foe'?{...c,conditions:after.conditions}:c);
 const penalty=(who:string)=>Number(total(strikes(plainFoe,who,12)))-Number(total(strikes(marked,who,12)));
 assert.deepEqual([penalty('caster'),penalty('ally')],[1,0],'only attacks on the caster are worse');
 // The board's own legality check and a foe's choice of whom to attack agree.
 const charmed=other('foe',3,10,{conditions:stunned.conditions.filter(k=>k.name==='Charmed'),weapons:[weapon({})],actionsRemaining:3}),near=[plainFoe[0],charmed,bystander];
 const may=(id:string)=>validateStrike(charmed,near.find(c=>c.id===id)!,charmed.weapons[0],near,new Map(),1,true).allowed;
 assert.deepEqual([may('caster'),may('ally')],[false,true]);
 assert.deepEqual(near.filter(c=>ordinaryEnemyHostileTarget(c,charmed)).map(c=>c.id),['ally']);
 const harmless=strikes(plainFoe.map(c=>c.id==='foe'?{...c,conditions:stunned.conditions.filter(k=>k.name==='Charmed')}:c),'caster',12);
 assert.notEqual(harmless.status,'completed','it cannot attack the caster');

 // Appeal to Authority: weaker against the caster's emotion effects; a success is shaken off with a second save.
 for(const [natural,name] of [[1,-2],[8,-1],[14,-1]] as const)assert.match(JSON.stringify(cond(of(save('Appeal to Authority',5,natural,good).state,'foe'),'Appeal to Authority')),new RegExp('"value":'+name));
 const shaken=save('Appeal to Authority',5,14,good);
 assert.equal(cond(of(endTurn(shaken,'foe',1,14).state,'foe'),'Appeal to Authority'),undefined);
 assert.ok(cond(of(endTurn(shaken,'foe',1,3).state,'foe'),'Appeal to Authority'));
 assert.ok(cond(of(endTurn(save('Appeal to Authority',5,8,good),'foe',1,19).state,'foe'),'Appeal to Authority'),'a failure lasts');
 const crowd=['a','b','c','d'].map((id,i)=>other(id,6,8+i));
 assert.equal(done(play([caster('Appeal to Authority',9),...crowd],{ids:crowd.map(c=>c.id)},1,8)).state.filter(c=>cond(c,'Appeal to Authority')).length,4);

 // Debilitating Terror and Unsettling Perspective.
 assert.ok(cond(of(save('Debilitating Terror',9,8).state,'foe'),'Charmed'));
 assert.deepEqual([1,8,14,20].map(n=>{const f=of(save('Unsettling Perspective',9,n,good).state,'foe');return [100-f.currentHp>0,cond(f,'Stunned')?.value];}),[[true,1],[true,undefined],[true,undefined],[false,undefined]]);

 // Invisibility Cloak, Shroud of the Mantis and Hasted Assault.
 for(const name of ['Invisibility Cloak','Shroud of the Mantis'])assert.deepEqual([7,11,15].map(l=>{const c=cond(of(done(play([caster(name,l),other('foe',6,10)],{ids:['caster']},2)).state,'caster'),'Invisible');return [c?.value,c?.durationRounds];}),[[1,10],[1,100],[1,600]]);
 const hasted=cond(of(done(play([caster('Hasted Assault',13),other('foe',6,10)],{ids:['caster']},1)).state,'caster'),'Quickened');
 assert.deepEqual([hasted?.durationRounds,JSON.stringify(hasted).includes('stride')],[10,true]);

 // Conjurer's Countermeasure: adds to Arcane Cascade's own resistance, and outlasts itself while that stance does.
 for(const [level,value] of [[5,5],[11,10]] as const){
  const shield=done(play([caster("Conjurer's Countermeasure",level),other('foe',6,10)],{ids:['caster']},1)).state,me=of(shield,'caster');
  assert.equal(spellDamageResistance(me)-spellDamageResistance({...me,conditions:[]}),value);
  const hurt=(magical:boolean)=>{const start={...me,currentHp:60,maxHp:60},r=applyCombatDamage(shield.map(c=>c.id==='caster'?start:c),{targetId:'caster',rawDamage:20,damageType:'fire',extra:{attackerId:'foe',magical,...(magical?{spell:true}:{strike:true}),nowSeconds:600}},'foe',()=>10);return 60-r.state.find(c=>c.id==='caster')!.currentHp;};
  assert.equal(hurt(true),20-value);assert.equal(hurt(false),20);
  const until=(stance:boolean)=>{let c:Combatant={...me,...(stance?{stanceState:classStanceState('Arcane Cascade')}:{})};for(let i=0;i<3;i++)c=tickConditionDurations([c],['caster'],'end').combatants[0];return c;};
  assert.equal(cond(until(false),"Conjurer's Countermeasure"),undefined);
  const kept=until(true);
  assert.ok(cond(kept,"Conjurer's Countermeasure"));
  assert.equal(cond(tickConditionDurations([{...kept,stanceState:undefined}],['caster'],'end').combatants[0],"Conjurer's Countermeasure"),undefined);
 }

 // Earthworks: wider for each action, slower to cross, cleared a square at a time, in the air from rank 4.
 for(const [level,fliers] of [[1,false],[7,true]] as const)for(const [cost,cells] of [[1,4],[2,12],[3,24]] as const){
  const s=done(play([caster('Earthworks',level),other('foe',6,10)],{aim:{x:8,y:10}},cost)),zone=of(s.state,'caster').temporaryTerrain!;
  assert.deepEqual([zone.length,zone[0].cells.length,zone[0].barriers],[1,cells,{clearedBy:'interact',fliers}]);
  validateCombatTerrainHistory(s.state,s.receipts,encounter);
  if(cost!==3)continue;
  const {x,y}=zone[0].cells[0],near={...of(s.state,'foe'),x:x-1,y,actionsRemaining:3,freeHands:2},ready=initialCombatantSnapshot(s.state.map(c=>c.id==='foe'?near:c));
  const choices=clearDebrisChoices(near,ready.state,ground('foe'));
  assert.ok(choices.some(c=>c.x===x&&c.y===y&&c.label==='Clear barriers'));
  const {route}=dispatchCombatAction(ready,clearDebrisRequest('clear','foe',x,y),ready.revision,ground('foe'),dice(10));
  assert.equal(route.route,'resolver');const cleared=(route as Extract<typeof route,{route:'resolver'}>).result;
  assert.equal(cleared.status,'completed',JSON.stringify(cleared).slice(0,900));
  const left=cleared.snapshot.state as Combatant[];
  assert.equal(of(left,'foe').actionsRemaining,2);
  assert.ok(!clearDebrisChoices({...near,actionsRemaining:2},left,ground('foe')).some(c=>c.x===x&&c.y===y&&c.label==='Clear barriers'));
 }

 // All-Encompassing Hunger: the caster gains only from the life it takes, and nobody it takes is left dying.
 assert.equal(of(save('All-Encompassing Hunger',5,1).state,'caster').tempHp,0);
 const prey={currentHp:2,maxHp:20};
 const eaten=save('All-Encompassing Hunger',5,10,prey).state;
 assert.deepEqual([of(eaten,'foe').currentHp,of(eaten,'foe').defeated],[0,true]);assert.ok(of(eaten,'caster').tempHp>0);
 const victim=other('hero',4,10,{side:'pc',currentHp:5,maxHp:30}),struck=(traits:string[],amount=10)=>of(applyCombatDamage([victim,other('foe',6,10)],{targetId:'hero',rawDamage:amount,damageType:'void',extra:{attackerId:'foe',magical:true,spell:true,damageSource:{magical:true,directEffectTraits:traits},nowSeconds:600}},'foe',()=>10).state,'hero');
 assert.deepEqual([struck(['void']),struck(['void','death']),struck(['void','death'],4)].map(c=>[!!c.defeated,!!cond(c,'Dying')]),[[false,true],[true,false],[false,false]],'the death trait leaves no one dying');

 // Vengeful Glare: the caster's choice of energy, which lingers on whom they already hurt this turn.
 const glare=(type:string,hurt:string|undefined,natural=10)=>{
  const people=[caster('Vengeful Glare',5,hurt?{turnSourceUses:['turn:dealt-damage','turn:dealt-damage:'+hurt]}:{}),other('foe',6,10,{saves:{fortitude:5,reflex:5,will:5}}),other('second',7,10)],me=people[0],option=buildCastOptions(me).find(o=>o.kind==='focus')!,start=initialCombatantSnapshot(people);
  const request=compiledEffectSpellRequest('cast',{actorId:me.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:1,programChoice:type} as never,['foe']);
  return of(done(executeCompiledEffectSpell(start,request,start.revision,at(),dice(natural))).state,'foe');
 };
 for(const type of ['cold','fire'])assert.deepEqual([undefined,'second','foe'].map(h=>{const c=cond(glare(type,h),'Persistent Damage');return c&&[c.damageType,c.damageFormula];}),[undefined,undefined,[type,'3']]);
 assert.deepEqual([1,19].map(n=>cond(glare('fire','foe',n),'Persistent Damage')?.damageFormula),['6','1']);

 // Rend Magic: a hit goes on hurting its target for each spell they cast, and ends with a turn without one.
 const rend={...resolveSpellEntry('Rend Magic',5,'arcane',9,false),id:'rm'};
 const rent=(natural:number)=>{
  const me=person({id:'caster',name:'Wizard',side:'pc',level:9,x:5,y:10,actionsRemaining:3,freeHands:2,heroPoints:0,spellcasters:[{name:'Test',tradition:'arcane',castingType:'spontaneous',castingSource:'class',ability:'int',attackBonus:10,spellDC:20,slotsMax:{5:2},slotsUsed:{},spells:[rend]} as unknown as SpellcasterProfile]} as Partial<Combatant>);
  const start=initialCombatantSnapshot([me,other('foe',6,10,{actionsRemaining:3,currentHp:300,maxHp:300})]),option=buildCastOptions(me)[0];
  return done(executeCompiledEffectSpell(start,compiledEffectSpellRequest('cast',{actorId:me.id,optionKey:option.key,rank:5,actionCost:2},['foe']),start.revision,at(),dice(natural)));
 };
 const held=(s:RuleSnapshot<Combatant[]>)=>cond(of(s.state,'foe'),'Rend Magic')?.castWound;
 assert.deepEqual([2,12,20].map(n=>held(rent(n))),[undefined,{formula:'2d10',type:'force',multiplier:1},{formula:'2d10',type:'force',multiplier:2}]);
 const castBy=(from:RuleSnapshot<Combatant[]>)=>lockBefore(of(from.state,'foe'),attemptedAction({actionId:'spell:any'}),'foe','wound'+from.revision);
 const wounded=(from:RuleSnapshot<Combatant[]>)=>{
  const {route}=dispatchCombatAction(from,castBy(from)!,from.revision,ground('foe'),dice(11));
  assert.equal(route.route,'resolver');const {result}=route as Extract<typeof route,{route:'resolver'}>;
  assert.equal(result.status,'completed',JSON.stringify(result).slice(0,900));return result.snapshot;
 };
 // A creature's own cantrips and save spells count as spells; its other abilities don't.
 assert.deepEqual(['cantrip','innate','prepared','authored'].map(kind=>attemptedAction({actionId:'monster-save:'+kind+':x'})),['cast-a-spell','cast-a-spell','cast-a-spell',undefined]);
 for(const [natural,times] of [[12,1],[20,2]] as const){
  const before=rent(natural),once=wounded(before),lost=of(before.state,'foe').currentHp-of(once.state,'foe').currentHp;
  assert.equal(lost,12*times);assert.equal(castBy(once),undefined,'one spell hurts once');
  assert.equal(lockBefore(of(before.state,'foe'),'stride','foe','x'),undefined);
  // Its spell spent actions, so the next one hurts again.
  const later=initialCombatantSnapshot(once.state.map(c=>c.id==='foe'?{...c,actionsRemaining:1}:c));
  assert.ok(castBy(later));
  assert.deepEqual(held(endTurn(once,'foe',1)),{formula:'2d10',type:'force',multiplier:times},'a turn with a spell keeps it');
  assert.equal(held(endTurn(before,'foe',1)),undefined,'a turn without one ends it');
 }

 // Firework Blast: a failed save calls for a second one, harder after a critical failure.
 const spell={...resolveSpellEntry('Firework Blast',3,'arcane',5,false),id:'fw'};
 const blast=(rolls:readonly number[],fortitude=0)=>{
  const me=person({id:'caster',name:'Wizard',side:'pc',level:5,x:2,y:10,actionsRemaining:3,freeHands:2,heroPoints:0,spellcasters:[{name:'Test',tradition:'arcane',castingType:'spontaneous',castingSource:'class',ability:'int',attackBonus:10,spellDC:20,slotsMax:{3:2},slotsUsed:{},spells:[spell]} as unknown as SpellcasterProfile]} as Partial<Combatant>);
  const people=[me,other('foe',12,10,{saves:{fortitude,reflex:5,will:0}})],option=buildCastOptions(me)[0],start=initialCombatantSnapshot(people);let i=0;
  const request=compiledAreaSpellRequest('cast',{actorId:me.id,optionKey:option.key,rank:3,actionCost:2},{x:12,y:10},people,option.spell,at());
  const r=executeCompiledEffectSpell(start,request!,start.revision,at(),{next:()=>i<4?(i++,.5):((rolls[i++-4]??10)-.5)/20});
  return of(done(r).state,'foe').conditions.map(c=>c.name+':'+c.durationRounds).sort();
 };
 const brief=['Blinded:1','Deafened:1'],long=['Blinded:1','Dazzled:10','Deafened:10'];
 for(const [rolls,left] of [[[16,1],[]],[[12,16],[]],[[12,12],brief],[[12,1],long],[[1,17],[]],[[1,16],brief],[[1,7],long]] as const)assert.deepEqual(blast(rolls,5),left,'Reflex and Fortitude '+rolls);
}
