// Headless execution of a creature's compiled AC reactions (slice 3.2). The
// published creature is attacked in the live engine. The AC it ends up with is
// compared with its printed AC, and the degree is worked out again from the die.
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,shieldRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {matchesPredicate} from '../src/lib/rules/core/predicates';
import {triggerOptions as o} from '../src/lib/rules/core/triggerOptions.mjs';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {person,placementGap,weapon,type ReactionResult} from './fuzz-reaction-entries';

/** Player Core degrees: beat or miss by 10, then the natural 20 or 1 step. */
export const degreeOf=(natural:number,total:number,ac:number)=>{
 const base=total>=ac+10?3:total>=ac?2:total<=ac-10?0:1;
 return ['criticalFailure','failure','success','criticalSuccess'][Math.max(0,Math.min(3,base+(natural===20?1:natural===1?-1:0)))];
};
/** `expect` differs from the entry only in the harness's own tests. */
export function checkDefenseEntry(entry:CompiledEntry,random:RandomSource,trials=120,expect:CompiledEntry=entry):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},root=/^(.+)\/item:/.exec(entry.sourceId)?.[1];
 if(!root)return {...none,gaps:['no headless harness for an AC reaction outside a stat block']};
 const published=lookupCreature(root),gap=placementGap(root);
 if(!published||gap)return {...none,gaps:[gap??'creature is not in the runtime bestiary']};
 const action=expect.actions[0],[effect]=action.effects,{selector,type,value}=effect.data;
 if(action.effects.length!==1||selector!=='ac'||type!=='circumstance'||expect.resources.length)return {...none,gaps:['no headless harness for this AC reaction']};
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[instantiateCreature({compendiumId:root,id:'reactor',spawnX:1,spawnY:1})],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
 const owner=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,tileMap:GroundGeometry['tileMap']=new Map();
 const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'attacker',defensiveWindows:true,outcomeWindows:true}} as GroundGeometry;
 const failures:string[]=[],seen=new Set<string>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n);
  const ranged=roll(2)===1,hidden=roll(5)===0,available=roll(6)!==0,accept=roll(4)!==0;
  const defender={...owner,x:1,y:1,zFt:0,currentHp:999,maxHp:999,reactionAvailable:available} as Combatant;
  const attacker=person({id:'attacker',side:'pc',x:ranged?6:2,y:1,ac:30,conditions:hidden?[{name:'Hidden'}]:[],
   weapons:[weapon({id:'arm',attackBonus:published.ac-(roll(2)?10:3),...(ranged?{name:'Shortbow',group:'bow',attackAttribute:'dex',damageType:'piercing',isRanged:true,rangeIncrementFt:60,loaded:true,handsRequired:2,attackHands:2}:{})})]});
  const id='defend-'+trial,label=entry.sourceId+' #'+trial+(ranged?' ranged':' melee')+(hidden?' unseen':'')+(available?'':' spent')+(accept?' accept':' decline');
  try{
   let run=dispatchCombatAction(initialCombatantSnapshot([attacker,defender]),strikeRequest(id,'attacker',defender.id,'arm'),0,geometry,random),offered=false;
   for(let i=0;run.snapshot.pending;i++){
    if(i>20)throw Error('reaction windows never close');
    const pending=run.snapshot.pending,choice=pending.choices.find(c=>c.reactorId===defender.id&&c.actionId===entry.actions[0].id);
    if(choice&&offered)throw Error('offered twice for one attack');
    offered||=!!choice;
    const saved=JSON.parse(JSON.stringify(run.snapshot)) as typeof run.snapshot;
    run=resumeCombatAction(saved,{id:id+':'+i,transactionId:id,windowId:pending.windowId,choiceId:choice&&accept?choice.id:null},saved.revision,geometry,random);
   }
   if(run.route.route!=='resolver'||run.route.result.status!=='completed')throw Error('did not settle: '+JSON.stringify('result' in run.route&&'issues' in run.route.result?run.route.result.issues:run.route.route));
   ran++;
   const after=run.snapshot.state.find(c=>c.id===defender.id)!,check=run.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='strike.check')?.data,took=offered&&accept;
   const matched=expect.triggers.some(t=>['check.before','check.degree'].includes(t.event)&&matchesPredicate(t.predicate,{source:action.source,actionId:action.id,actorId:'attacker',targetIds:[defender.id],traits:{},options:[o.attack,o.targetsSelf,o.unencumbered,o.hit,...(hidden?[]:[o.seen])],facts:{}}));
   // The target of an unseen attacker is off-guard.
   const base=published.ac-(hidden?2:0),natural=Number(check?.nat),total=Number(check?.total),before=check?degreeOf(natural,total,base):'none';
   // A creature reacts only to a hit its bonus would turn or soften.
   const useful=/success/i.test(before)&&degreeOf(natural,total,base+Number(value))!==before,expected=available&&matched&&useful;
   if(offered!==expected)throw Error(expected?'published trigger was not offered':matched&&available?'offered although it changes nothing':'offered without its published trigger');
   if(after.reactionAvailable!==(available&&!took))throw Error('reaction debit is wrong');
   // An attack that misses its concealment check never compares with AC.
   if(check){
    const ac=Number(check.ac),wanted=base+(took?Number(value):0);
    if(ac!==wanted)throw Error('AC is '+ac+', not '+wanted);
    if(check.degree!==degreeOf(natural,total,ac))throw Error('degree is '+String(check.degree)+' for '+total+' against '+ac);
   }
   const stepAfter=effect.data.stepAfter===true;
   if(stepAfter){
    const dist=Math.max(Math.abs(after.x-1),Math.abs(after.y-1));
    if(took&&after.currentHp>0&&dist!==1)throw Error('did not Step after the attack resolved (at '+after.x+','+after.y+')');
    if(!took&&dist!==0)throw Error('Stepped without taking the reaction');
   }
   if(matched&&available&&before!=='none'&&!useful)seen.add('no difference');
   if(offered)seen.add(before);
   if(took)accepted++;
   if(hidden)seen.add('unseen attacker');
   if(!available)seen.add('spent reaction');
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const gaps=[...(accepted?[]:['reaction never accepted']),...['unseen attacker','spent reaction','no difference','success','criticalSuccess'].filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k)];
 return {trials:ran,accepted,disrupted:0,gaps,failures};
}

/** A published creature raises its own shield and is attacked. Its shield and
 * AC come from the stat block; damage and shield damage are worked out again
 * by comparing with the same dice against the same creature, not blocking. It
 * is made mindless, so it blocks whenever the rule allows; when a creature
 * wants to is `enemyWantsShieldBlock`, which has its own tests. */
export function checkCreatureBlock(entry:CompiledEntry,random:RandomSource,trials=120,expect:CompiledEntry=entry):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},root=/^(.+)\/item:/.exec(entry.sourceId)![1];
 const published=lookupCreature(root),gap=placementGap(root);
 if(!published||gap)return {...none,gaps:[gap??'creature is not in the runtime bestiary']};
 const action=expect.actions[0],[effect]=action.effects;
 if(action.effects.length!==1||expect.resources.length)return {...none,gaps:['no headless harness for this block']};
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[instantiateCreature({compendiumId:root,id:'reactor',spawnX:1,spawnY:1})],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
 const owner=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,tileMap:GroundGeometry['tileMap']=new Map(),shield=owner.shield;
 if(!shield||owner.shieldHeld!==true)return {...none,gaps:['creature is placed without its shield']};
 const board=(turnOwnerId:string)=>({encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId,defensiveWindows:true,outcomeWindows:true}}) as GroundGeometry;
 const failures:string[]=[],seen=new Set<string>();
 let ran=0,accepted=0;
 const settled=(run:ReturnType<typeof dispatchCombatAction>)=>{if(run.route.route!=='resolver'||run.route.result.status!=='completed')throw Error('did not settle: '+JSON.stringify('result' in run.route&&'issues' in run.route.result?run.route.result.issues:run.route.route));};
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n);
  const ranged=roll(3)===0,fire=roll(4)===0,raised=roll(4)!==0,available=roll(6)!==0,broken=roll(7)===0,accept=roll(4)!==0,big=roll(5)===0;
  const label=entry.sourceId+' #'+trial+[ranged?' ranged':' melee',fire?' fire':'',raised?' raised':'',available?'':' spent',broken?' broken':'',accept?' accept':' decline'].join('');
  try{
   const start={...owner,x:1,y:1,zFt:0,currentHp:999,maxHp:999,reactionAvailable:available,traits:[...owner.traits??[],'mindless'],shield:{...shield,currentHp:broken?shield.brokenThreshold!:shield.maxHp}} as Combatant;
   const attacker=person({id:'attacker',side:'pc',x:ranged?9:1+Math.max(1,owner.spaceSquares??({Large:2,Huge:3,Gargantuan:4} as Record<string,number>)[owner.size??'']??1),y:1,ac:60,
    weapons:[weapon({id:'arm',attackBonus:published.ac-4,damageDice:1,damageDie:8,damageBonus:big?shield.hardness+20:shield.hardness,damageType:fire?'fire':'slashing',...(ranged?{name:'Shortbow',group:'bow',attackAttribute:'dex',isRanged:true,rangeIncrementFt:60,loaded:true,handsRequired:2,attackHands:2}:{})})]});
   let snapshot=initialCombatantSnapshot([attacker,start]);
   if(raised){
    const up=dispatchCombatAction(snapshot,shieldRequest('raise-'+trial,start.id),0,board(start.id),random);
    if(broken){if(up.route.route==='resolver'&&up.route.result.status==='completed')throw Error('raised a broken shield');}
    else{settled(up);snapshot=up.snapshot;}
   }
   const up=raised&&!broken,tape:number[]=[],recorded={next:()=>{const n=random.next();tape.push(n);return n;}};
   const attack=(take:boolean,dice:RandomSource)=>{
    const id='block-'+trial;
    let run=dispatchCombatAction(snapshot,strikeRequest(id,'attacker',start.id,'arm'),snapshot.revision,board('attacker'),dice),offered=false;
    for(let i=0;run.snapshot.pending;i++){
     if(i>20)throw Error('reaction windows never close');
     const pending=run.snapshot.pending,choice=pending.choices.find(c=>c.reactorId===start.id&&c.actionId==='reaction:shield-block');
     if(choice&&offered)throw Error('offered twice for one attack');
     offered||=!!choice;
     const saved=JSON.parse(JSON.stringify(run.snapshot)) as typeof run.snapshot;
     run=resumeCombatAction(saved,{id:id+':'+i,transactionId:id,windowId:pending.windowId,choiceId:choice&&take?choice.id:null},saved.revision,board('attacker'),dice);
    }
    settled(run);
    return {offered,after:run.snapshot.state.find(c=>c.id===start.id)!,check:run.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='strike.check')?.data};
   };
   const plain=attack(false,recorded),same={i:0,next(){return tape[this.i++]??random.next();}},live=attack(accept,same);
   ran++;
   if(live.check?.nat!==plain.check?.nat)throw Error('the two attacks did not share their dice');
   const ac=published.ac+(up?shield.acBonus:0);
   if(plain.check&&plain.check.degree!==degreeOf(Number(plain.check.nat),Number(plain.check.total),ac))throw Error('degree is '+String(plain.check.degree)+' for '+Number(plain.check.total)+' against '+ac);
   const taken=999-plain.after.currentHp,options=[o.attack,o.targetsSelf,...(taken&&!fire?[o.physicalAttack]:[]),...(up?[o.shieldRaised]:[])];
   const expected=available&&taken>0&&expect.triggers.some(t=>t.event==='damage.before'&&matchesPredicate(t.predicate,{source:action.source,actionId:action.id,actorId:'attacker',targetIds:[start.id],traits:{},options,facts:{}}));
   if(live.offered!==expected)throw Error(expected?'published trigger was not offered':'offered without its published trigger');
   const took=live.offered&&accept,lost=999-live.after.currentHp,rest=Math.max(0,taken-(took&&effect.data.prevents==='hardness'?shield.hardness:0));
   if(lost!==rest)throw Error('lost '+lost+' Hit Points, not '+rest);
   if(live.after.reactionAvailable!==(available&&!took))throw Error('reaction debit is wrong');
   const hp=Math.max(0,start.shield!.currentHp-(took?rest:0));
   if(live.after.shield!.currentHp!==hp)throw Error('shield has '+live.after.shield!.currentHp+' Hit Points, not '+hp);
   if(took){accepted++;if(hp<=shield.maxHp/2)seen.add('breaks its shield');}
   for(const [k,v] of Object.entries({ranged,energy:fire,'spent reaction':!available,broken,'lowered shield':!raised}))if(v&&taken)seen.add(k);
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const gaps=[...(accepted?[]:['reaction never accepted']),...['ranged','energy','spent reaction','broken','lowered shield'].filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k)];
 return {trials:ran,accepted,disrupted:0,gaps,failures};
}
