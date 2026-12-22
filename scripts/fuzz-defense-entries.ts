// Headless execution of a creature's compiled AC reactions (slice 3.2). The
// published creature is attacked in the live engine. The AC it ends up with is
// compared with its printed AC, and the degree is worked out again from the die.
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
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
   const matched=expect.triggers.some(t=>t.event==='check.before'&&matchesPredicate(t.predicate,{source:action.source,actionId:action.id,actorId:'attacker',targetIds:[defender.id],traits:{},options:[o.attack,o.targetsSelf,...(hidden?[]:[o.seen])],facts:{}}));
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
