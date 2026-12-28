// Headless execution of compiled reaction Strikes (slice 3.2). A real owner of
// the ability answers real board actions through the shared resolver, and every
// expected offer, debit and disruption is read from the compiled entry.
import {ownedStrikeSaveRider} from '../src/lib/rules/integration/strikeSaveRider';
import {weaponReady} from '../src/lib/playerRules';
import {publishedAffliction} from '../src/lib/rules/imports/publishedAfflictions';
import {hasSupportedCombatAction,instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {compiledReactions,hasActionGrant} from '../src/lib/rules/imports/actionGrants';
import {dispatchCombatAction,equipmentRequest,initialCombatantSnapshot,moveRequest,resumeCombatAction,standRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {strikePilotIssues} from '../src/lib/rules/integration/atomicStrike';
import {matchesPredicate} from '../src/lib/rules/core/predicates';
import {triggerOptions as o} from '../src/lib/rules/core/triggerOptions.mjs';
import type {ActionRequest,CompiledEntry,RandomSource,RuleEventType,StateChange} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData,EnemyStatblock,WeaponAttack} from '../src/types/pf2e';

/** One way to make each published trigger happen. A Step never triggers
 * reactions to movement, so it is always a negative case. A stationary move
 * triggers when it is over, so nothing is left to disrupt. */
const scenarios={
 departure:{event:'movement.leave',trait:'move',options:[o.voluntaryMove]},
 step:{event:'movement.leave',trait:'move',options:[]},
 stationary:{event:'action.completed',trait:'move',options:[o.voluntaryMove,o.stationary]},
 manipulate:{event:'action.started',trait:'manipulate',options:[]},
 ranged:{event:'check.before',trait:'attack',options:[o.attack,o.ranged]},
} as const satisfies Record<string,{event:RuleEventType;trait:string;options:readonly string[]}>;
type Scenario=keyof typeof scenarios;
const scenarioNames=Object.keys(scenarios) as Scenario[];

export const weapon=(over:Partial<WeaponAttack>):WeaponAttack=>({id:'fuzz-weapon',name:'Fuzz weapon',group:'brawling',weaponCategory:'simple',attackBonus:10,
 attackAttribute:'str',damageDice:1,damageDie:6,damageBonus:2,damageType:'bludgeoning',propertyRunes:[],traits:[],isRanged:false,reachFt:5,reload:0,handsRequired:1,attackHands:1,...over});
export const person=(over:Partial<Combatant>)=>({name:'Fuzz creature',size:'Medium',x:0,y:0,zFt:0,level:4,actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,
 conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,
 saves:{fortitude:10,reflex:10,will:10},...over}) as Combatant;

/** Why the game cannot place this creature, if it cannot. */
export const placementGap=(root:string):string|undefined=>{
 const c=lookupCreature(root);
 return !c?'creature is not in the runtime bestiary':hasSupportedCombatAction(c)?undefined:'creature has no supported combat action';
};
/** The attack a restricted reaction must use, checked separately. */
const onlyWeapon=(entry:CompiledEntry)=>entry.actions[0].effects.find(e=>e.type==='reaction.melee-strike')?.data.weapon;
/** The mechanics alone, without a weapon restriction, so equal abilities of different sources compare equal. */
export function mechanics(entry:CompiledEntry):string{
 const local=(id:string)=>id.startsWith(entry.sourceId)?id.slice(entry.sourceId.length):id;
 return JSON.stringify({triggers:entry.triggers.map(t=>[t.event,t.activation,t.predicate]),
  actions:entry.actions.map(a=>[a.costs.map(c=>[local(c.resource),c.amount]),a.target,a.effects.map(e=>[local(e.id),e.type,{...e.data,weapon:undefined},e.when&&[local(e.when.effectId),e.when.outcomes]])])});
}
export interface Owner {readonly actor:Combatant;readonly encounter:CombatEncounterData;readonly actionId:string}
/** A combatant whose own sheet or stat block grants the live action that plays
 * this entry, or why there is none. Nothing is granted for the test's sake. */
export function reactionOwner(entry:CompiledEntry,runtime:readonly CompiledEntry[]):Owner|{gap:string}{
 const plays=compiledReactions.filter(r=>{const live=runtime.find(e=>e.sourceId===r.entryId);return live&&mechanics(live)===mechanics(entry);});
 if(!plays.length)return {gap:'no live action plays these mechanics'};
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:70,gridHeight:70,ambientLight:'bright',enemies:[] as EnemyStatblock[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
 let actor:Combatant|undefined;
 const root=/^(.+)\/item:/.exec(entry.sourceId)?.[1];
 if(root){
  const gap=placementGap(root);
  if(gap)return {gap};
  encounter.enemies.push(instantiateCreature({compendiumId:root,id:'reactor',spawnX:30,spawnY:30}));
  actor=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy');
 }else{
  const name=entry.actions[0].source.name;
  actor=person({id:'reactor',side:'pc',weapons:[weapon({})],className:entry.sourceKind==='feat'?'Wizard':'Fighter',
   feats:entry.sourceKind==='feat'?[{id:entry.sourceId,publishedFeatSourceId:entry.sourceId,name,level:1,type:'class',description:''}] as unknown as Combatant['feats']:[]});
 }
 const play=actor&&plays.find(r=>hasActionGrant(actor,r.actionId));
 if(!actor||!play)return {gap:'owner is not granted the live action'};
 return {actor,encounter,actionId:play.actionId};
}

export interface ReactionResult {
 readonly trials:number;readonly accepted:number;readonly disrupted:number;
 readonly gaps:readonly string[];readonly failures:readonly string[];
}
/** Squares along one side of a creature's space. */
const footprint=(size?:string)=>({Large:2,Huge:3,Gargantuan:4})[size??'']??1;
const pick=<T>(random:RandomSource,list:readonly T[]):T=>list[Math.floor(random.next()*list.length)];

/** `expect` differs from the entry only in the harness's own tests, to prove
 * that a wrong expectation is caught. */
export function checkReactionEntry(entry:CompiledEntry,runtime:readonly CompiledEntry[],random:RandomSource,trials=96,expect:CompiledEntry=entry):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 const action=expect.actions[0],strike=action.effects.find(e=>e.type==='reaction.melee-strike'),disrupt=action.effects.find(e=>e.type==='action.disrupt');
 const foreign=action.effects.find(e=>e!==strike&&e!==disrupt);
 if(!strike||foreign)return {...none,gaps:['no headless harness for '+(foreign?.type??'an action without a Strike')]};
 const owner=reactionOwner(entry,runtime);
 if('gap' in owner)return {...none,gaps:[owner.gap]};
 const limit=onlyWeapon(expect),root=/^(.+)\/item:/.exec(entry.sourceId)?.[1];
 if(limit!==undefined&&!owner.actor.weapons.some(w=>!w.isRanged&&w.name.toLowerCase()===limit))return {...none,gaps:['the only allowed attack is missing from the runtime bestiary']};
 // Without a ready melee attack there is no reach to place anyone in.
 if(!owner.actor.weapons.some(w=>!w.isRanged&&weaponReady(owner.actor,w)))return {...none,gaps:['creature has no ready melee Strike']};
 const gaps=new Set<string>(),failures:string[]=[],reached=new Set<string>();
 const tileMap:GroundGeometry['tileMap']=new Map(),geometry={encounter:owner.encounter,tileMap,strike:{encounter:owner.encounter,tileMap,lightSources:[],darknessZones:[],round:1,nowSeconds:6,turnOwnerId:'mover',defensiveWindows:true,outcomeWindows:true}} as GroundGeometry;
 let accepted=0,disrupted=0,ran=0;
 // Trials go on past the budget until every published trigger was answered and
 // a disruption was seen, so coverage does not depend on the seed.
 const covered=()=>expect.triggers.every(t=>reached.has(t.event))&&(!disrupt||disrupted>0);
 for(let trial=0;trial<trials||trial<trials*4&&!covered()&&!failures.length&&!gaps.size;trial++){
  const name=scenarioNames[trial%scenarioNames.length],scenario=scenarios[name];
  // Every other round of scenarios is a clear chance to react and disrupt, so
  // coverage does not depend on the seed.
  const clear=Math.floor(trial/scenarioNames.length)%2===0;
  const accept=random.next()<0.75||clear,available=random.next()<0.85||clear,prey=random.next()<0.6||clear,near=random.next()<0.75||clear;
  const [dx,dy]=pick(random,[[1,0],[-1,0],[0,1],[0,-1]]),attacks=Math.floor(random.next()*3);
  const only=onlyWeapon(expect),melee=owner.actor.weapons.filter(w=>!w.isRanged&&weaponReady(owner.actor,w)&&(only===undefined||w.name.toLowerCase()===only)),reach=Math.max(...melee.map(w=>w.reachFt??5))/5;
  const distance=near?1+Math.floor(random.next()*reach):reach+2;
  const far=(d:number)=>d>0?footprint(owner.actor.size)-1+distance:d*distance,at={x:30+far(dx),y:30+far(dy)},to={x:at.x+dx,y:at.y+dy};
  // The reactor uses its best attack among the weapons that reach.
  const reaching=melee.filter(w=>!near||(w.reachFt??5)/5>=distance),best=Math.max(...reaching.map(w=>w.attackBonus));
  const reactor={...owner.actor,x:30,y:30,zFt:0,currentHp:999,maxHp:999,reactionAvailable:available,/* Extra reactions have their own check. */...(available?{}:{sourceScopedEffects:[]}),actionsRemaining:0,attacksThisTurn:attacks,...(prey?{huntedPreyId:'mover'}:{})} as Combatant;
  const held=weapon({id:'gear',name:'Dagger',group:'knife',damageType:'piercing'}),bow=weapon({id:'gear',name:'Shortbow',group:'bow',attackAttribute:'dex',damageType:'piercing',isRanged:true,rangeIncrementFt:60,reload:1,loaded:true,handsRequired:2,attackHands:2});
  const mover=person({id:'mover',side:reactor.side==='enemy'?'pc':'enemy',...at,ac:best+(clear||random.next()<0.5?0:10),
   ...(name==='manipulate'?{weapons:[held],heldWeaponHands:{},shieldHeld:false,freeHands:2}:name==='ranged'?{weapons:[bow]}:name==='stationary'?{conditions:[{name:'Prone'}]}:{})});
  const id='fuzz-'+trial;
  const request:ActionRequest=name==='manipulate'?equipmentRequest(id,'mover','basic:draw',{kind:'weapon',weaponId:'gear'}):name==='ranged'?strikeRequest(id,'mover',reactor.id,'gear'):name==='stationary'?standRequest(id,'mover')
   :moveRequest(id,'mover',name==='step'?'step':'stride',to.x,to.y,[at.x+','+at.y,to.x+','+to.y]);
  const label=entry.sourceId+' '+name+' #'+trial+(near?' in reach':' out of reach')+(prey?' prey':'')+(available?'':' spent')+(accept?' accept':' decline');
  const options=[...scenario.options,...(near?[o.inReach]:[]),...(prey?[o.prey]:[])];
  const expected=available&&name!=='step'&&expect.triggers.some(t=>t.event===scenario.event&&matchesPredicate(t.predicate,
   {source:action.source,actionId:action.id,actorId:'mover',targetIds:[],traits:{action:[{id:scenario.trait}]},options,facts:{}}));
  // A Strike the native engine cannot run yet is a gap, never a pass.
  const blocked=!near?[]:reaching.filter(w=>w.attackBonus===best).flatMap(w=>strikePilotIssues([{...reactor,reactionAvailable:true},mover],reactor.id,'mover',w.id,geometry.strike!,'reaction',0));
  if(blocked.length){gaps.add('owner Strike not native: '+blocked[0]);continue;}
  try{
   let run=dispatchCombatAction(initialCombatantSnapshot([reactor,mover]),request,0,geometry,random),offered=false,took=false;
   for(let i=0;run.snapshot.pending;i++){
    if(i>20)throw Error('reaction windows never close');
    const pending=run.snapshot.pending,choice=pending.choices.find(c=>c.reactorId===reactor.id&&c.actionId===owner.actionId);
    if(choice&&took)throw Error('offered again after the reaction was spent');
    offered||=!!choice;took||=!!choice&&accept;
    // A saved game must resume the same way.
    const saved=JSON.parse(JSON.stringify(run.snapshot)) as typeof run.snapshot;
    run=resumeCombatAction(saved,{id:id+':'+i,transactionId:id,windowId:pending.windowId,choiceId:choice&&accept?choice.id:null},saved.revision,geometry,random);
   }
   if(run.route.route!=='resolver'||!['completed','disrupted'].includes(run.route.result.status))throw Error('did not settle: '+JSON.stringify('result' in run.route&&'issues' in run.route.result?run.route.result.issues:run.route.route));
   ran++;
   if(offered!==expected)throw Error(expected?'published trigger was not offered':'offered without its published trigger');
   const receipt=run.snapshot.receipts.at(-1)!,after=(who:string)=>run.snapshot.state.find(c=>c.id===who)!;
   const r=after(reactor.id),m=after('mover');
   const mine=(type:string)=>(receipt.changes as readonly StateChange[]).filter(c=>c.type===type&&(c.entityId===reactor.id||c.data.attackerId===reactor.id));
   const checks=mine('strike.check');
   if(r.reactionAvailable!==(available&&!took))throw Error('reaction debit is wrong');
   if(r.actionsRemaining!==0||r.attacksThisTurn!==attacks)throw Error('the reaction changed actions or multiple attack penalty');
   if(m.actionsRemaining!==2)throw Error('the triggering action was not paid exactly once');
   if(checks.length!==(took?1:0))throw Error('expected '+(took?1:0)+' reaction Strike checks, saw '+checks.length);
   if(took&&strike.data.multipleAttackPenalty==='ignored'&&receipt.events.some(e=>e.type==='check.before'&&e.actorId===reactor.id&&e.data.map!==0))throw Error('multiple attack penalty applied');
   if(took&&only!==undefined&&String(checks[0].data.weaponName).toLowerCase()!==only)throw Error('struck with '+String(checks[0].data.weaponName));
   const degree=checks[0]?.data.degree,hit=degree==='success'||degree==='criticalSuccess';
   // Whatever the attack carries on an ordinary hit, it carries on a reaction hit.
   const struck=took&&hit?reactor.weapons.find(w=>w.id===checks[0].data.weaponId):undefined,venom=root&&publishedAffliction(root)?.source;
   if((!!struck&&!!venom&&'strikeId' in venom&&venom.strikeId===struck.id)!==(mine('strike.affliction-exposure').length===1))throw Error('the attack\'s poison or disease did not follow the hit');
   const rider=struck&&ownedStrikeSaveRider(reactor,struck),due=!!rider&&(rider.on!=='critical'||degree==='criticalSuccess')&&!m.defeated;
   if(due!==(mine('strike.save-rider').length===1))throw Error('the attack\'s saving throw did not follow the hit');
   if((m.currentHp<mover.currentHp)!==hit)throw Error('damage does not follow the degree '+String(degree));
   const stops=took&&!!disrupt&&!!disrupt.when?.outcomes.includes(String(degree))&&name!=='stationary'&&['move','manipulate'].includes(scenario.trait)&&
    (disrupt.data.triggerTrait===undefined||disrupt.data.triggerTrait===scenario.trait);
   const finished=name==='manipulate'?!!m.heldWeaponHands?.gear:name==='ranged'?m.weapons[0].loaded===false:name==='stationary'?!m.conditions.some(c=>c.name==='Prone'):m.x===to.x&&m.y===to.y;
   // Critical specialization can knock the mover prone, ending a Stride or
   // undoing a Stand.
   const felled=took&&(name==='departure'||name==='stationary')&&!stops&&m.conditions.some(c=>c.name==='Prone');
   // So can what the hit brings: a hold ends a Stride and may spoil a manipulate action,
   // and a confused creature no longer does what it had in mind.
   const hindered=took&&!stops&&m.conditions.some(c=>(({departure:['Grabbed','Immobilized','Confused'],manipulate:['Grabbed'],ranged:['Confused']} as Record<string,string[]>)[name]??[]).includes(c.name));
   if(!felled&&!hindered&&finished===stops)throw Error(stops?'critical hit did not disrupt the trigger':'the triggering action did not finish');
   if(took){accepted++;reached.add(scenario.event);}
   if(stops)disrupted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 // A Strike the engine cannot run already explains everything it did not reach.
 if(gaps.size)return {trials:ran,accepted,disrupted,gaps:[...gaps].sort(),failures};
 // Credit needs every published trigger to have really been answered.
 for(const t of expect.triggers)if(!reached.has(t.event))gaps.add('trigger not executed natively: '+t.event);
 if(accepted&&disrupt&&!disrupted)gaps.add('disruption never rolled');
 return {trials:ran,accepted,disrupted,gaps:[...gaps].sort(),failures};
}
