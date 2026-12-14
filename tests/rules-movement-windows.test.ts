import assert from 'node:assert/strict';
import { ActionResolver } from '../src/lib/rules/core/actionResolver';
import { RuleRegistry } from '../src/lib/rules/core/ruleRegistry';
import { EffectRegistry } from '../src/lib/rules/core/effectRegistry';
import { SeededRandom } from '../src/lib/rules/core/transactionSupport';
import type { ActionDefinition, ActionRequest, ReactionDecision, StateChange } from '../src/lib/rules/core/contracts';
import type { RuleSnapshot } from '../src/lib/rules/core/transactions';
import { createMovementWindowHandler } from '../src/lib/rules/integration/movementWindows';

type State={x:number;actions:number;hp:number;reaction:boolean;speedFt?:number};
const source={id:'test:stride',kind:'basic',name:'Stride'} as const;
const definition:ActionDefinition={id:source.id,source,traits:{action:[{id:'move'}]},costs:[{id:'action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:'movement',type:'ground.move',data:{}}],automation:'automated'};
const registry=new RuleRegistry();registry.registerAction(definition);
const mutate=(state:Readonly<State>,change:StateChange):State=>{
 switch(change.type){
  case 'pay':return {...state,actions:state.actions-1};
  case 'move':return {...state,x:Number(change.data.x)};
  case 'hazard':return {...state,hp:Math.max(0,state.hp-2)};
  case 'reaction':return {...state,reaction:false,hp:Math.max(0,state.hp-Number(change.data.damage)),...(state.speedFt===undefined?{}:{speedFt:5})};
  default:throw Error('Unknown change');
 }
};
const effects=new EffectRegistry<State>();
effects.register(createMovementWindowHandler<State>({
 path:()=>({points:[0,1,2,3].map(x=>({x,y:0,zFt:0})),cost:15,suppressReactions:false}),
 position:s=>({x:s.x,y:0,zFt:0}),
 canContinue:s=>s.hp>0,
 step:(s,_i,_from,_to,p)=>p.spentFt+5<=(s.speedFt??15)?{spentFt:p.spentFt+5,ruggedUsed:p.ruggedUsed}:null,
 move:(_s,i,_from,to,index)=>[{id:i.occurrenceId+':move:'+index,type:'move',source,entityId:'mover',data:{x:to.x}}],
 enter:(s,i,_from,to,index)=>to.x===1?{status:s.hp<=2?'disrupted':'continue',changes:[{id:i.occurrenceId+':hazard:'+index,type:'hazard',source,entityId:'mover',data:{}}],events:[],trace:[]}:{status:'continue',changes:[],events:[],trace:[]},
 // Fixture provider, not a production Strike implementation. The same reactor
 // threatens two successive squares; the scheduler must offer only once.
 candidates:(s,_a,event)=>s.reaction&&s.x>=1?[{id:event.id+':reaction',eventId:event.id,reactorId:'foe',actionId:'reactive-strike'}]:[],
 beginReaction:(_s,_a,choice,_e,random)=>({status:'finished',changes:[{id:choice.id,type:'reaction',source,entityId:'mover',data:{damage:Math.floor(random.next()*6)+1}}]}),
 resumeReaction:()=>{throw Error('Unexpected nested reaction');},
 mutate,
}));
const resolver=new ActionResolver(registry,{
 context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,targetIds:r.targetIds,source:d.source,traits:d.traits,options:[],facts:{}}),
 validate:s=>s.actions>0?[]:[{code:'no-actions',ruleId:source.id,message:'No actions'}],
 pay:(_s,a)=>[{id:a.context.instance!.id+':pay',type:'pay',source,entityId:'mover',data:{}}],
 mutate,...effects.ports(mutate),
 onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),
 resolve:()=>{throw Error('Use registered effect');},
},'movement-test-v1');
const request:ActionRequest={id:'move-tx',actionId:source.id,actorId:'mover',targetIds:[]};
const initial:RuleSnapshot<State>={revision:0,state:{x:0,actions:3,hp:10,reaction:true},receipts:[]};
const pending=resolver.execute(initial,request,0,new SeededRandom(42));
assert.equal(pending.status,'pending');
if(pending.status!=='pending')throw Error('Expected pending');
assert.deepEqual(pending.snapshot.state,initial.state);
assert.equal(pending.pending.workingState.x,1);
assert.equal(pending.pending.workingState.actions,2);
assert.equal(pending.pending.workingState.hp,8);
const restored=JSON.parse(JSON.stringify(pending.snapshot)) as RuleSnapshot<State>;
const decline:ReactionDecision={id:'decision',transactionId:request.id,windowId:pending.pending.windowId,choiceId:null};
const done=resolver.resume(restored,decline,1,new SeededRandom(999));
assert.equal(done.status,'completed');
assert.deepEqual(done.snapshot.state,{x:3,actions:2,hp:8,reaction:true});
assert.equal(done.snapshot.receipts[0].events.filter(e=>e.type==='movement.leave').length,3);
assert.equal(done.snapshot.receipts[0].events.filter(e=>e.type==='movement.enter').length,3);
assert.equal(resolver.resume(done.snapshot,decline,1,new SeededRandom(1)).status,'replayed');
assert.equal(resolver.resume(restored,{...decline,windowId:'wrong'},1,new SeededRandom(1)).status,'rejected');
const accepted={...decline,id:'accept',choiceId:pending.pending.choices[0].id};
const hit=resolver.resume(restored,accepted,1,new SeededRandom(99));
assert.equal(hit.status,'completed');
assert.equal(hit.snapshot.state.reaction,false);
assert.equal(hit.snapshot.state.actions,2);
assert.equal(hit.snapshot.state.x,3);
assert.ok(hit.snapshot.state.hp<10);
const fragile=resolver.execute({...initial,state:{...initial.state,hp:3}},request,0,new SeededRandom(42));
if(fragile.status!=='pending')throw Error('Expected pending');
const interrupted=resolver.resume(fragile.snapshot,{...accepted,windowId:fragile.pending.windowId,choiceId:fragile.pending.choices[0].id},1,new SeededRandom(99));
assert.equal(interrupted.status,'disrupted');
assert.deepEqual(interrupted.snapshot.state,{x:1,actions:2,hp:0,reaction:false});
assert.equal(interrupted.snapshot.receipts[0].events.filter(e=>e.type==='movement.enter').length,1);
console.log('Movement reaction window integration passed: suspension, JSON restore, decline deduplication, acceptance, interruption and replay.');

const hazardKnockout=resolver.execute({...initial,state:{...initial.state,hp:2}},request,0,new SeededRandom(42));
assert.equal(hazardKnockout.status,'disrupted');
assert.deepEqual(hazardKnockout.snapshot.state,{x:1,actions:2,hp:0,reaction:true});
assert.equal(hazardKnockout.snapshot.receipts[0].events.filter(e=>e.type==='movement.enter').length,1);

const slowed=resolver.execute({...initial,state:{...initial.state,speedFt:15}},request,0,new SeededRandom(42));
assert.equal(slowed.status,'pending');
if(slowed.status!=='pending')throw Error('Expected movement reaction');
const afterSlow=resolver.resume(JSON.parse(JSON.stringify(slowed.snapshot)),{...accepted,windowId:slowed.pending.windowId,choiceId:slowed.pending.choices[0].id},1,new SeededRandom(99));
assert.equal(afterSlow.status,'disrupted');
assert.equal(afterSlow.snapshot.state.x,1);
assert.equal(afterSlow.snapshot.state.actions,2);
assert.deepEqual(afterSlow.snapshot.receipts[0].events.filter(e=>e.type==='movement.enter').map(e=>e.data.spentFt),[5]);

// Published Goblin Warrior: trigger is completed move, not a departure or
// intermediate entry, even when Step suppresses hostile movement reactions.
import {instantiateCreature,lookupCreature,publishedCreatureAbilities} from '../src/lib/bestiary';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import type {CombatEncounterData} from '../src/types/pf2e';
const root='pathfinder-monster-core:fLLKuOXwPq1Iq0U4';
const moverPlacement=instantiateCreature({compendiumId:root,id:'scuttle-mover',spawnX:1,spawnY:1});
for(const [reactorRoot,item] of [
 [root,'czwGWW73rkPW7vBg'],
 ['pathfinder-monster-core:sA2dFdRUwiapo69Z','YdD2kpKW2TNfcupL'],
 ['pathfinder-monster-core:Ky5eNRvN71O0tY9l','otqsXx9gjh7rnOpU'],
 ['pathfinder-monster-core:wepiUEi2Lxl8j1BH','VcfZ8SToykQ7MnHU'],
] as const){
// The Pyro's spellcasting offense is still unsupported by the normal importer.
 // Exercise the published reaction on an explicitly authored, source-linked
 // test placement without admitting a nonfunctional enemy to the campaign.
 const ref={compendiumId:reactorRoot,id:'scuttle-reactor',spawnX:3,spawnY:2};
 const pyro=reactorRoot==='pathfinder-monster-core:Ky5eNRvN71O0tY9l';
 const published=lookupCreature(reactorRoot)!;
 if(pyro)assert.throws(()=>instantiateCreature(ref),/no supported combat action/);
 const reactorPlacement=pyro?{...moverPlacement,...ref,name:published.name,level:published.level,
  traits:[...published.traits],maxHp:published.hp,ac:published.ac,speedFt:published.speed,perception:published.perception,
  saves:{...published.saves},skills:{...published.skills},weapons:[],abilities:publishedCreatureAbilities(reactorRoot)}:instantiateCreature(ref);
const encounter={id:'scuttle-fixture',title:'Scuttle',subtitle:'Test',description:'Fixture',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright',terrainTiles:[],pcSpawns:[],enemies:[moverPlacement,reactorPlacement]} satisfies CombatEncounterData;
const actors=initializeCombatants([],encounter,[]);
const mover={...actors.find(c=>c.sourceEnemyId==='scuttle-mover')!,actionsRemaining:3,reactionAvailable:false};
const reactor={...actors.find(c=>c.sourceEnemyId==='scuttle-reactor')!,actionsRemaining:0,reactionAvailable:true,attacksThisTurn:2};
const tileMap=buildTileMap([]),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:mover.id}};
const runScuttle=(x:number,y:number,path:string[],mode:'stride'|'step',available=true)=>dispatchCombatAction(initialCombatantSnapshot([mover,{...reactor,reactionAvailable:available}]),moveRequest('scuttle:'+x+','+y,mover.id,mode,x,y,path),0,geometry,{next:()=>{throw Error('Scuttle movement unexpectedly rolled dice')}});
const offer=runScuttle(2,1,['1,1','2,1'],'step');
assert.ok(offer.snapshot.pending,JSON.stringify(offer.route));
const p=offer.snapshot.pending!;
assert.equal(p.workingState.find(c=>c.id===mover.id)?.x,2);
assert.equal(p.workingState.find(c=>c.id===mover.id)?.actionsRemaining,2);
const choice=p.choices.find(c=>c.reactorId===reactor.id&&c.actionId==='reaction:goblin-scuttle');
assert.ok(choice);
const decide=(choiceId:string|null)=>resumeCombatAction(JSON.parse(JSON.stringify(offer.snapshot)),{id:'scuttle-decision',transactionId:p.request.id,windowId:p.windowId,choiceId},offer.snapshot.revision,geometry,{next:()=>{throw Error('Scuttle reaction rolled dice')}});
const yes=decide(choice.id),no=decide(null);
assert.ok(yes.route.route==='resolver'&&yes.route.result.status==='completed',JSON.stringify(yes.route));
assert.ok(no.route.route==='resolver'&&no.route.result.status==='completed',JSON.stringify(no.route));
const stepped=yes.snapshot.state.find(c=>c.id===reactor.id)!;
assert.equal(stepped.reactionAvailable,false);assert.equal(stepped.actionsRemaining,0);assert.equal(stepped.attacksThisTurn,2);
assert.ok(stepped.x!==reactor.x||stepped.y!==reactor.y);
assert.equal(no.snapshot.state.find(c=>c.id===reactor.id)?.reactionAvailable,true);
assert.equal(yes.snapshot.receipts.at(-1)?.events.filter(e=>e.type==='movement.completed').length,1);
const scuttleChanges=yes.snapshot.receipts.at(-1)?.changes.filter(c=>c.type==='movement.scuttle-step');
assert.equal(scuttleChanges?.length,1);
assert.equal(scuttleChanges?.[0].source.id,reactorRoot+'/item:'+item);
const pass=runScuttle(5,1,['1,1','2,1','3,1','4,1','5,1'],'stride');
assert.ok(!pass.snapshot.pending&&pass.route.route==='resolver'&&pass.route.result.status==='completed',JSON.stringify(pass.route));
const spent=runScuttle(2,1,['1,1','2,1'],'step',false);
assert.ok(!spent.snapshot.pending&&spent.route.route==='resolver'&&spent.route.result.status==='completed',JSON.stringify(spent.route));

}
console.log('All four published Goblin Scuttle reactions use the shared movement-completion window and their own occurrence receipt.');
