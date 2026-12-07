import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {areaSaveSpellRequest,directSaveSpellRequest,executeDirectSaveSpell,canRouteDirectSaveSpell,previewDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium';
import type {Combatant,CombatEncounterData,SpellcasterProfile} from '../src/types/pf2e';
import type {ActionRequest,StateChange,RuleEvent} from '../src/lib/rules/core/contracts';
import type {ExecutionResult} from '../src/lib/rules/core/resolverContracts';

// Independent expected dice scaling; imported-style explicit prepared slot
// fixtures exercise the same board ownership, geometry, payment and outcome
// settlement used by the live route. Fixed save modifiers make all degrees
// reachable at each rank; not a test of high-level character progression.
const cases:[{name:string;id:string;sides:number;count:(rank:number)=>number;secondPacket?:{type:string;count:(rank:number)=>number};targetX:number;baseRank:number;tradition:'arcane'|'primal';emanation?:boolean;burst?:boolean;direct?:boolean;conditionOnly?:boolean;wideCone?:boolean;persistent?:Partial<Record<string,readonly {formula:string;type:string}[]>>;persistentAtRank?:(rank:number,degree:string)=>readonly {formula:string;type:string}[];save?:'fortitude'|'reflex'|'will';conditions?:Partial<Record<string,readonly {name:string;value?:number;durationRounds?:number}[]>>},...{name:string;id:string;sides:number;count:(rank:number)=>number;secondPacket?:{type:string;count:(rank:number)=>number};targetX:number;baseRank:number;tradition:'arcane'|'primal';emanation?:boolean;burst?:boolean;direct?:boolean;conditionOnly?:boolean;wideCone?:boolean;persistent?:Partial<Record<string,readonly {formula:string;type:string}[]>>;persistentAtRank?:(rank:number,degree:string)=>readonly {formula:string;type:string}[];save?:'fortitude'|'reflex'|'will';conditions?:Partial<Record<string,readonly {name:string;value?:number;durationRounds?:number}[]>>}[]]=[
 {name:'Fireball',id:'spells:sxQZ6yqTn0czJxVd',sides:6,count:(rank:number)=>rank*2,targetX:7,baseRank:3,tradition:'arcane'},
 {name:'Lightning Bolt',id:'spells:9AAkVUCwF6WVNNY2',sides:12,count:(rank:number)=>rank+1,targetX:2,baseRank:3,tradition:'arcane'},
 {name:'Breathe Fire',id:'spells:y6rAdMK6EFlV6U0t',sides:6,count:rank=>rank*2,targetX:2,baseRank:1,tradition:'arcane'},
 {name:'Animal Allies',id:'spells:Aap7nGpC7neTWm78',sides:4,count:rank=>rank*3,targetX:2,baseRank:1,tradition:'primal',emanation:true},
 {name:'Acidic Burst',id:'spells:rnNGALRtsjspFTws',sides:6,count:rank=>rank*2,targetX:2,baseRank:1,tradition:'arcane',emanation:true},
 {name:'Gravity Wave',id:'spells:alG1y2mnNZGRywad',sides:4,count:rank=>rank*2,targetX:2,baseRank:3,tradition:'arcane',save:'fortitude',conditions:{failure:[{name:'Prone'}],criticalFailure:[{name:'Prone'}]}},
 {name:'Noise Blast',id:'spells:wzLkNU3AAqOSKFPR',sides:10,count:rank=>rank,targetX:6,baseRank:2,tradition:'arcane',burst:true,save:'fortitude',conditions:{failure:[{name:'Deafened',durationRounds:1}],criticalFailure:[{name:'Deafened',durationRounds:10},{name:'Stunned',value:1}]}},
 {name:'Agonizing Despair',id:'spells:nplNt08TvokZUxtR',sides:6,count:rank=>rank*2-2,targetX:2,baseRank:3,tradition:'arcane',direct:true,save:'will',conditions:{success:[{name:'Frightened',value:1}],failure:[{name:'Frightened',value:2}],criticalFailure:[{name:'Frightened',value:3}]}},
 {name:'Enfeeble',id:'spells:J7Y7tl0bbdz7TcCc',sides:6,count:()=>0,targetX:2,baseRank:1,tradition:'arcane',direct:true,conditionOnly:true,save:'fortitude',conditions:{success:[{name:'Enfeebled',value:1,durationRounds:1}],failure:[{name:'Enfeebled',value:2,durationRounds:10}],criticalFailure:[{name:'Enfeebled',value:3,durationRounds:10}]}},
 {name:'Stupefy',id:'spells:CQb8HtQ1BPeZmu9h',sides:6,count:()=>0,targetX:2,baseRank:2,tradition:'arcane',direct:true,conditionOnly:true,save:'will',conditions:{success:[{name:'Stupefied',value:1,durationRounds:1}],failure:[{name:'Stupefied',value:2,durationRounds:10}],criticalFailure:[{name:'Stupefied',value:3,durationRounds:10}]}},
 {name:'Glass Sand',id:'spells:dgMauNKWeRIu8pMN',sides:6,count:rank=>rank*2-2,targetX:2,baseRank:3,tradition:'arcane',wideCone:true,persistent:{failure:[{formula:'1',type:'bleed'}],criticalFailure:[{formula:'2',type:'bleed'}]}},
 {name:'Ignite Fireworks',id:'spells:3GXU3ugrwLv0P7AH',sides:8,count:rank=>1+Math.floor((rank-2)/2),secondPacket:{type:'sonic',count:rank=>1+Math.floor((rank-2)/2)},targetX:6,baseRank:2,tradition:'arcane',burst:true,conditions:{success:[{name:'Dazzled',durationRounds:1}],failure:[{name:'Dazzled',durationRounds:3}],criticalFailure:[{name:'Dazzled',durationRounds:10}]},persistentAtRank:(rank,degree)=>degree==='criticalFailure'?[{formula:(1+Math.floor((rank-2)/2))+'d4',type:'fire'}]:[]},
 {name:'Bone Spray',id:'spells:S708JF3E0kuhuRzG',sides:10,count:rank=>rank,targetX:2,baseRank:2,tradition:'arcane',persistentAtRank:(rank,degree)=>degree==='criticalSuccess'?[]:[{formula:String(degree==='criticalFailure'?2*(rank-1):degree==='failure'?rank-1:Math.max(1,Math.floor((rank-1)/2))),type:'bleed'}]},
 {name:'Vomit Swarm',id:'spells:cB17yFc9456Pyfec',sides:8,count:rank=>rank,targetX:2,baseRank:2,tradition:'arcane',conditions:{failure:[{name:'Sickened',value:1}],criticalFailure:[{name:'Sickened',value:1}]}}
];
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name==='Wolf');assert.ok(wolf);
// This is an explicit prepared-slot fixture, not a class acquisition test.
// A recommended Wizard can own a Familiar feat even with attachCompanion off;
// isolate the four intended actors rather than silently ignoring area recipients.
const sheet={...buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',5),attachCompanion:false}),companions:[]};
let journeys=0;
for(const test of cases)for(let rank=test.baseRank;rank<=10;rank++){
 const level=2*rank-1,base=resolveSpellEntry(test.name,test.baseRank,test.tradition,level);
 const profile:SpellcasterProfile={name:'Reviewed prepared fixture',tradition:test.tradition,castingType:'prepared',ability:'int',attackBonus:7,spellDC:17,slotsMax:{[rank]:1},slotsUsed:{},spells:[base],preparedSlots:{[rank]:[{spellName:base.name,expended:false}]}};
 const encounter:CombatEncounterData={id:test.name+':'+rank,title:'Heightened native save',subtitle:'Regression',description:'Prepared spell profile and exact recipient geometry',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[
  instantiateCreature({compendiumId:wolf.id,id:'target',spawnX:test.targetX,spawnY:1}),
  instantiateCreature({compendiumId:wolf.id,id:'peer',spawnX:test.emanation?1:test.targetX+1,spawnY:test.emanation?2:1}),
  instantiateCreature({compendiumId:wolf.id,id:'outside',spawnX:test.wideCone?0:9,spawnY:test.wideCone?10:9})]};
 const actors=initializeCombatants([sheet],encounter,[]).map(a=>a.side==='pc'?{...a,level,spellcasters:[profile],conditions:[],feats:[],actionsRemaining:3}:{...a,currentHp:1000,maxHp:1000,tempHp:0,saves:{...a.saves,reflex:7,fortitude:7,will:7},conditions:[],reactionAvailable:false});
 assert.equal(actors.length,4,`${test.name} rank ${rank}: fixture participant count`);
 const expectedIds=actors.filter(a=>a.side==='enemy'&&(test.direct?['target']:['target','peer']).includes(a.sourceEnemyId??'')).map(a=>a.id).sort();
 assert.equal(expectedIds.length,test.direct?1:2);
 const caster=actors.find(a=>a.side==='pc')!;const option=buildCastOptions(caster).find(o=>o.spell.name===test.name&&o.defaultRank===rank&&o.kind==='prepared')!;
 assert.ok(option?.usable);assert.equal(reviewedAtomicDirectSaveSource(option.spell,level),test.id);
 assert.equal(option.spell.damageFormula,test.conditionOnly?undefined:test.count(rank)+'d'+test.sides);
 const selection={actorId:caster.id,optionKey:option.key,rank,actionCost:2 as const};
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id};
 const request:ActionRequest|undefined=test.direct?directSaveSpellRequest('heightened:'+test.id+':'+rank,selection,expectedIds[0]):areaSaveSpellRequest('heightened:'+test.id+':'+rank,selection,test.emanation?undefined:test.targetX===7||test.burst?{x:test.targetX,y:1}:{x:4,y:1},actors,option.spell,g);
 assert.ok(request,`${test.name} rank ${rank}: missing area plan`);
 assert.deepEqual([...request.targetIds].sort(),expectedIds,`${test.name} rank ${rank}: exact area recipients; actors=${JSON.stringify(actors.map(a=>({id:a.id,x:a.x,y:a.y,size:a.size})))}`);
 assert.ok(!request.targetIds.includes(caster.id));
 assert.equal(previewDirectSaveSpell(initialCombatantSnapshot(actors),{...request,targetIds:request.targetIds.slice(1)},g).allowed,false,'Missing area recipient must reject');
 if(test.emanation){assert.equal(request.choices?.aimX,undefined);assert.equal(areaSaveSpellRequest('invalid-aim',selection,{x:1,y:1},actors,option.spell,g),undefined);const forged={...request,targetIds:[...request.targetIds,caster.id]};assert.equal(previewDirectSaveSpell(initialCombatantSnapshot(actors),forged,g).allowed,false);}
 const initial=initialCombatantSnapshot(actors);
 assert.equal(canRouteDirectSaveSpell(initial,request,g,option.spell),true,JSON.stringify(previewDirectSaveSpell(initial,request,g)));
 const diceCount=test.count(rank)+(test.secondPacket?.count(rank)??0),dieValue=test.secondPacket?4:3;
 if(test.secondPacket)assert.deepEqual(option.spell.damageComponents,[{formula:test.count(rank)+'d'+test.sides,type:'fire'},{formula:test.secondPacket.count(rank)+'d'+test.sides,type:test.secondPacket.type}]);
 const raw=diceCount*dieValue;
 for(const [natural,degree,multiplier] of [[1,'criticalFailure',2],[5,'failure',1],[10,'success',.5],[20,'criticalSuccess',0]] as const){
  let draws=0;
  const tx:ActionRequest={...request,id:request.id+':'+natural};
  const result:ExecutionResult<Combatant[]>=executeDirectSaveSpell(initial,tx,0,g,{next:()=>{draws++;return draws===1||draws===diceCount+2?(natural-.5)/20:(dieValue-.5)/test.sides;}});
  assert.equal(result.status,'completed',JSON.stringify(result));
  if(result.status!=='completed')throw Error('Missing heightened receipt');
  const targetIds:readonly string[]=request.targetIds;
  targetIds.forEach((id:string):void=>{
   assert.equal(result.snapshot.state.find((a:Combatant):boolean=>a.id===id)?.currentHp,1000-Math.floor(raw*multiplier));
   assert.equal(result.receipt.events.find((e:RuleEvent):boolean=>e.type==='check.degree'&&e.targetIds.includes(id))?.data.degree,degree);
   const target=result.snapshot.state.find(a=>a.id===id)!;
   for(const c of test.conditions?.[degree]??[]){const actual=target.conditions.find(x=>x.name===c.name);assert.ok(actual,`${test.name} ${rank} ${degree}: ${c.name}`);assert.equal(actual.value,c.value);assert.equal(actual.durationRounds,c.durationRounds);if(c.name==='Sickened')assert.equal(actual.spellDC,profile.spellDC);if(c.durationRounds!==undefined){assert.equal(actual.expiresOnId,caster.id);assert.equal(actual.expiresAt,'start');}}
   for(const c of Object.values(test.conditions??{}).flatMap(cs=>cs??[]))if(!(test.conditions?.[degree]??[]).some(x=>x.name===c.name))assert.ok(!target.conditions.some(x=>x.name===c.name));
   assert.deepEqual(target.conditions.filter(c=>c.name==='Persistent Damage').map(c=>({formula:c.damageFormula,type:c.damageType})),test.persistentAtRank?.(rank,degree)??test.persistent?.[degree]??[]);
  });
  const casterAfter:Combatant=result.snapshot.state.find(a=>a.id===caster.id)!;
  assert.equal(casterAfter.actionsRemaining,1);assert.equal(casterAfter.spellcasters?.[0].preparedSlots?.[rank][0].expended,true);
  const changes:readonly StateChange[]=result.receipt.changes.filter((c:StateChange):boolean=>c.type==='spell.save-outcome');assert.equal(changes.length,expectedIds.length);
  assert.ok(changes.every((c:StateChange):boolean=>c.source.id===test.id));if(changes.length>1)assert.deepEqual(changes[0].data.basePackets,changes[1].data.basePackets);
  assert.equal(draws,request.targetIds.length+diceCount);
  assert.equal(result.snapshot.state.find(a=>a.side==='enemy'&&!request.targetIds.includes(a.id))?.currentHp,1000);
  assert.equal(executeDirectSaveSpell(result.snapshot,tx,0,g,{next:()=>{throw Error('Heightened replay consumed die');}}).status,'replayed');
  journeys++;
 }
}
assert.equal(journeys,500);
console.log('500 heightened production gateway journeys across 125 rank profiles, all degrees, shared dice, exact geometry, prepared slot debit and replay');
