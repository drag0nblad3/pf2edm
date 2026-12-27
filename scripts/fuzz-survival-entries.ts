// Headless execution of compiled survival reactions (slice 3.2). A real owner
// is struck in the live engine across Hit Points, temporary Hit Points, wounds
// and spent uses. The death rules below are read from Player Core, not from the
// engine's own vitality code.
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {mayChooseSurvival} from '../src/lib/rules/effects/survivalReaction';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {matchesPredicate} from '../src/lib/rules/core/predicates';
import {selfWoundedFact,triggerOptions as o} from '../src/lib/rules/core/triggerOptions.mjs';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {person,placementGap,weapon,type ReactionResult} from './fuzz-reaction-entries';

const REACTION='reaction:orc-ferocity';
const feat=(id:string,name:string,level:number,category:string)=>({id,publishedFeatSourceId:id,name,level,category,slot:category+' Feat '+level,summary:name,ruleStatus:'automated'});
/** Sheets that legally own each ability, prerequisites included. */
const sheets:Readonly<Record<string,object>>={
 'feats:PlhPpdwIV0rIAJ8K':{playerAncestry:'Orc',playerHeritage:'Hold-Scarred Orc',feats:[feat('feats:PlhPpdwIV0rIAJ8K','Orc Ferocity',1,'Ancestry')]},
 'feats:P10KdjTbRcgXG0JM':{playerAncestry:'Human',playerHeritage:'Versatile Human',feats:[feat('feats:U9mK9TXbGriGeMOW','Wild Mimic Dedication',2,'Archetype'),feat('feats:P10KdjTbRcgXG0JM','Ferocity Mimicry',4,'Archetype')]},
};
const value=(c:Combatant,name:string)=>c.conditions.find(x=>x.name===name)?.value??0;
const has=(c:Combatant,name:string)=>c.conditions.some(x=>x.name===name);

/** `expect` differs from the entry only in the harness's own tests. */
export function checkSurvivalEntry(entry:CompiledEntry,random:RandomSource,trials=120,expect:CompiledEntry=entry):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},sheet=sheets[entry.sourceId];
 const owner=sheet&&person({id:'comb-pc-survivor',sourceCharacterId:'survivor',side:'pc',ac:12,...sheet});
 if(!owner||!mayChooseSurvival({...owner,reactionAvailable:true}))return {...none,gaps:['owner is not granted the live action']};
 const action=expect.actions[0],[survive]=action.effects,[pool]=expect.resources;
 if(action.effects.length!==1||expect.triggers.length!==1||pool?.recovery.kind!=='daily-preparations'||expect.resources.length!==1)return {...none,gaps:['no headless harness for this survival shape']};
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:8,gridHeight:8,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap:GroundGeometry['tileMap']=new Map();
 const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'foe',defensiveWindows:true,outcomeWindows:true}} as GroundGeometry;
 const failures:string[]=[],refused=new Set<string>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n);
  const maxHp=roll(4)?40:5,hp=1+roll(Math.min(maxHp,9)),temp=roll(3)?0:1+roll(5),wounded=roll(5),spent=roll(5)===0,available=roll(6)!==0,accept=roll(4)!==0;
  // Wounded 4 is not reachable in play, so it folds into the unwounded case.
  const wounds=wounded%4;
  const survivor={...owner,x:1,y:0,maxHp,currentHp:hp,tempHp:temp,reactionAvailable:available,conditions:wounds?[{name:'Wounded',value:wounds}]:[],
   ...(spent?{daily:{classFeatureDailyUses:Array<string>(pool.max).fill(pool.id)}}:{})} as Combatant;
  const foe=person({id:'foe',side:'enemy',weapons:[weapon({id:'maul',damageDie:12,damageBonus:3})]});
  const id='survive-'+trial,label=entry.sourceId+' #'+trial+' '+[hp+'/'+maxHp+' HP',temp&&temp+' temporary',wounds&&'Wounded '+wounds,spent&&'used today',!available&&'no reaction',accept?'accept':'decline'].filter(Boolean).join(', ');
  try{
   let run=dispatchCombatAction(initialCombatantSnapshot([foe,survivor]),strikeRequest(id,'foe',survivor.id,'maul'),0,geometry,random),offered=false;
   for(let i=0;run.snapshot.pending;i++){
    if(i>20)throw Error('reaction windows never close');
    const pending=run.snapshot.pending,choice=pending.choices.find(c=>c.reactorId===survivor.id&&c.actionId===REACTION);
    if(choice&&offered)throw Error('offered twice for one hit');
    offered||=!!choice;
    const saved=JSON.parse(JSON.stringify(run.snapshot)) as typeof run.snapshot;
    run=resumeCombatAction(saved,{id:id+':'+i,transactionId:id,windowId:pending.windowId,choiceId:choice&&accept?choice.id:null},saved.revision,geometry,random);
   }
   if(run.route.route!=='resolver'||run.route.result.status!=='completed')throw Error('did not settle');
   ran++;
   const receipt=run.snapshot.receipts.at(-1)!,after=run.snapshot.state.find(c=>c.id===survivor.id)!;
   const check=receipt.changes.find(c=>c.type==='strike.check'),critical=check?.data.degree==='criticalSuccess',hit=critical||check?.data.degree==='success';
   const damage=hit?Number(receipt.changes.find(c=>c.type==='strike.damage')?.data.amount):0;
   if(!Number.isSafeInteger(damage))throw Error('no damage receipt for a hit');
   const toZero=hit&&damage>=hp+temp,massive=damage>=2*maxHp,dying=(critical?2:1)+wounds,killed=massive||dying>=4;
   const options=[o.targetsSelf,...(toZero?[o.toZero]:[]),...(killed?[]:[o.survivable])];
   const triggered=hit&&matchesPredicate(expect.triggers[0].predicate,{source:action.source,actionId:action.id,actorId:survivor.id,targetIds:[survivor.id],traits:{},options,facts:{}});
   const expected=triggered&&available&&!spent,took=offered&&accept;
   if(offered!==expected)throw Error((expected?'published trigger was not offered':'offered without its published trigger')+' for '+damage+' damage');
   if(toZero&&killed)refused.add('death');
   if(triggered&&spent)refused.add('daily use');
   if(triggered&&!available)refused.add('reaction');
   // An unconscious creature cannot act, so falling ends its reaction too.
   if((took||!toZero)&&after.reactionAvailable!==(available&&!took))throw Error('reaction debit is wrong');
   const uses=(after.daily?.classFeatureDailyUses??[]).filter(k=>k===pool.id).length;
   if(uses!==(spent?pool.max:0)+(took?1:0))throw Error('daily use debit is wrong');
   if(took){
    accepted++;
    if(after.currentHp!==survive.data.hitPoints||after.tempHp!==0)throw Error('left at '+after.currentHp+' Hit Points');
    if(value(after,'Wounded')!==wounds+Number(survive.data.wounded))throw Error('Wounded is '+value(after,'Wounded'));
    if(has(after,'Dying')||has(after,'Unconscious')||after.defeated)throw Error('knocked out anyway');
   }else{
    if(after.currentHp!==Math.max(0,hp-Math.max(0,damage-temp)))throw Error('Hit Points do not follow the damage');
    if(value(after,'Wounded')!==wounds&&!toZero)throw Error('Wounded changed without the reaction');
    if(toZero&&!killed&&value(after,'Dying')!==dying)throw Error('Dying is '+value(after,'Dying')+', not '+dying);
   }
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const gaps=[...(accepted?[]:['reaction never accepted']),...['death','daily use','reaction'].filter(k=>!refused.has(k)).map(k=>'refusal not exercised: '+k)];
 return {trials:ran,accepted,disrupted:0,gaps,failures};
}

/** A creature's own survival reaction. The game always uses it, so there is no
 * window: whether it fired is read from the result. */
export function checkCreatureSurvival(entry:CompiledEntry,random:RandomSource,trials=120,expect:CompiledEntry=entry):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},root=entry.sourceId.split('/item:')[0];
 const gap=placementGap(root);
 if(gap)return {...none,gaps:[gap]};
 const action=expect.actions[0],[survive]=action.effects;
 if(action.effects.length!==1||expect.triggers.length!==1||expect.resources.length)return {...none,gaps:['no headless harness for this survival shape']};
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[instantiateCreature({compendiumId:root,id:'survivor',spawnX:2,spawnY:2})],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
 const owner=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,tileMap:GroundGeometry['tileMap']=new Map();
 const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'foe',defensiveWindows:true,outcomeWindows:true}} as GroundGeometry;
 const failures:string[]=[],refused=new Set<string>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n);
  const maxHp=roll(4)?owner.maxHp:5,hp=1+roll(Math.min(maxHp,9)),wounds=roll(5)%4,available=roll(6)!==0;
  const survivor={...owner,x:2,y:2,zFt:0,maxHp,currentHp:hp,tempHp:0,reactionAvailable:available,conditions:wounds?[{name:'Wounded',value:wounds}]:[]} as Combatant;
  const foe=person({id:'foe',side:'pc',x:1,y:2,weapons:[weapon({id:'maul',attackBonus:owner.ac-8,damageDie:12,damageBonus:3})]});
  const id='survive-'+trial,label=entry.sourceId+' #'+trial+' '+[hp+'/'+maxHp+' HP',wounds&&'Wounded '+wounds,!available&&'no reaction'].filter(Boolean).join(', ');
  try{
   let run=dispatchCombatAction(initialCombatantSnapshot([foe,survivor]),strikeRequest(id,'foe',survivor.id,'maul'),0,geometry,random);
   for(let i=0;run.snapshot.pending;i++){
    if(i>20)throw Error('windows never close');
    run=resumeCombatAction(run.snapshot,{id:id+':'+i,transactionId:id,windowId:run.snapshot.pending.windowId,choiceId:null},run.snapshot.revision,geometry,random);
   }
   if(run.route.route!=='resolver'||run.route.result.status!=='completed')throw Error('did not settle: '+JSON.stringify('result' in run.route&&'issues' in run.route.result?run.route.result.issues:run.route.route));
   ran++;
   const receipt=run.snapshot.receipts.at(-1)!,after=run.snapshot.state.find(c=>c.id===survivor.id)!;
   const degree=receipt.changes.find(c=>c.type==='strike.check')?.data.degree,hit=degree==='success'||degree==='criticalSuccess';
   const damage=hit?Number(receipt.changes.find(c=>c.type==='strike.damage')?.data.amount):0;
   if(!Number.isSafeInteger(damage))throw Error('no damage receipt for a hit');
   const toZero=damage>=hp,massive=damage>=2*maxHp;
   const triggered=hit&&matchesPredicate(expect.triggers[0].predicate,{source:action.source,actionId:action.id,actorId:survivor.id,targetIds:[survivor.id],traits:{},
    options:[o.targetsSelf,...(toZero?[o.toZero]:[]),...(massive?[]:[o.survivable])],facts:{[selfWoundedFact]:wounds}});
   const took=toZero&&after.currentHp>0;
   if(took!==(triggered&&available))throw Error(took?'survived without its published trigger':'published trigger did not fire for '+damage+' damage');
   if(took){
    accepted++;
    if(after.currentHp!==survive.data.hitPoints)throw Error('left at '+after.currentHp+' Hit Points');
    if(value(after,'Wounded')!==wounds+Number(survive.data.wounded))throw Error('Wounded is '+value(after,'Wounded'));
    if(after.reactionAvailable||after.defeated)throw Error(after.defeated?'defeated anyway':'reaction was not spent');
   }else{
    if(after.currentHp!==Math.max(0,hp-damage))throw Error('Hit Points do not follow the damage');
    if(!toZero&&(after.reactionAvailable!==available||value(after,'Wounded')!==wounds))throw Error('changed without the reaction');
   }
   if(toZero&&massive)refused.add('massive damage');
   if(toZero&&!massive&&wounds===3)refused.add('Wounded 3');
   if(toZero&&!massive&&!available)refused.add('reaction');
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const gaps=[...(accepted?[]:['reaction never accepted']),...['massive damage','Wounded 3','reaction'].filter(k=>!refused.has(k)).map(k=>'refusal not exercised: '+k)];
 return {trials:ran,accepted,disrupted:0,gaps,failures};
}
