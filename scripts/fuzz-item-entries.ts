// Headless execution of compiled item uses (slice 3.2). A real owner drinks or
// administers the published item through the native transaction. Every expected
// debit and amount comes from the compiled entry, never from engine output.
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {reviewedOrdinaryDoseStock} from '../src/lib/rules/integration/healingConsumableAdmission';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import {recordResistance} from '../src/lib/rules/integration/timedConsumableEffects';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import type {CompiledEntry,EffectDefinition,RandomSource,StateChange} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {entryTable,linkedEffect,liveTable,pinnedTable} from './fuzz-dose-grants';
import type {ReactionResult} from './fuzz-reaction-entries';

/** Lowest and highest total of a dice formula such as 2d8+5. */
function range(formula:string):[number,number]{
 const match=/^(\d+)d(\d+)(?:\+(\d+))?$/.exec(formula);
 if(!match)throw Error('No oracle for '+formula);
 const [count,sides,bonus]=[Number(match[1]),Number(match[2]),Number(match[3]??0)];
 return [count+bonus,count*sides+bonus];
}
const person=(over:Partial<Combatant>)=>({name:'Fuzz creature',side:'pc',size:'Medium',x:0,y:0,zFt:0,level:4,actionsRemaining:3,currentHp:100,maxHp:300,tempHp:0,
 conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,
 saves:{fortitude:10,reflex:10,will:10},...over}) as Combatant;

/** Whether a dose's own damage field restates the activity it lends. */
const lends=(timed:EffectDefinition|undefined,stated:{kind?:string;formula?:string;type?:string})=>stated.kind==='damage'&&(timed?.data.grants as readonly {activity?:{damage:readonly {formula:string;type:string}[]}}[]|undefined)?.some(g=>g.activity?.damage.length===1&&g.activity.damage[0].formula===stated.formula&&g.activity.damage[0].type===stated.type);
/** `expect` differs from the entry only in the harness's own tests. */
export function checkItemEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,expect:CompiledEntry=entry,effects:readonly SourceDoc[]=[]):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 const action=expect.actions.find(a=>a.automation==='automated')!,heal=action.effects.find(e=>e.type==='item.heal'),timed=action.effects.find(e=>e.type==='item.timed-effect');
 if(action.effects.some(e=>e!==heal&&e!==timed)||!['drinker','void-healed-creature'].includes(action.target.kind))return {...none,gaps:['effects have no headless harness']};
 const stock=reviewedOrdinaryDoseStock(lookupEquipment(entry.sourceId),'dose',2);
 if(!stock)return {...none,gaps:['item has no live stock']};
 // The amount must also be the one in the pinned document's own damage field,
 // or in its only healing roll when it has no such field.
 const stated=doc.system.damage??(heal?{kind:'healing',formula:/@Damage\[\((\S+)\)\[healing\]\]/.exec(String(doc.system.description.value))?.[1]}:undefined);
 if(heal?stated.kind!=='healing'||stated.formula!==heal.data.formula:stated&&!lends(timed,stated))return {...none,failures:[entry.sourceId+': healing differs from the source field']};
 // The pinned effect item states the timed benefit a second time.
 const effect=timed&&linkedEffect(doc,effects),granted=timed?entryTable(timed.data,effects):undefined;
 if(timed){
  if(!effect&&/equipment-effects/.test(String(doc.system.description.value)))return {...none,gaps:['no pinned effect item to compare with']};
  const pinned=pinnedTable(doc,effect,effects);
  if(JSON.stringify(pinned)!==JSON.stringify(granted))return {...none,failures:[entry.sourceId+': text grants '+JSON.stringify(granted)+(effect?', effect item ':', prose ')+JSON.stringify(pinned)]};
 }
 const [low,high]=heal?range(String(heal.data.formula)):[0,0],cost=action.costs.find(c=>c.resource==='actions')?.amount??0,uses=action.costs.find(c=>c.resource===entry.resources[0].id)?.amount??0;
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:9,gridHeight:9,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
 const geometry={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'owner',defensiveWindows:true,outcomeWindows:true,nowSeconds:6} as unknown as StrikeGeometry;
 const failures:string[]=[],gaps=new Set<string>();
 const voidOnly=action.target.kind==='void-healed-creature';
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const used=Math.floor(random.next()*3),held=random.next()<0.85,actions=Math.floor(random.next()*4),other=random.next()<0.5,near=random.next()<0.8;
  const missing=random.next()<0.3?Math.max(0,low-1):high+50,to=other?'ally':'owner',id='fuzz-'+trial;
  // Undead by trait, living with void healing, or an ordinary living creature.
  const nature=voidOnly?Math.floor(random.next()*3):2;
  const hurt={currentHp:300-missing,...(nature===0?{traits:['undead']}:nature===1?{voidHealing:true}:{})};
  const owner=person({id:'owner',x:4,y:4,actionsRemaining:actions,freeHands:held?1:2,consumables:[{...stock,usedThisSession:used}],heldItemHands:held?{carry:1}:{},
   carriedItems:[{id:'carry',name:stock.name,hands:1,drawAllowed:true,consumableId:stock.id}],...(other?{}:hurt)});
  const ally=person({id:'ally',x:near?5:7,y:4,...(other?hurt:{})});
  const legal=used+uses<=2&&held&&actions>=cost&&(!other||near)&&(!voidOnly||nature<2);
  const label=entry.sourceId+' #'+trial+' used '+used+(held?'':' not held')+' actions '+actions+(other?near?' to ally':' to distant ally':'')+(voidOnly?[' undead',' void healing',' living'][nature]:'');
  try{
   const run=routeNativeHealingConsumable(initialCombatantSnapshot([owner,ally]),id,'owner','dose',geometry,random,undefined,to);
   ran++;
   if((run.kind==='native')!==legal)throw Error(legal?'legal use was refused: '+('reason' in run?run.reason:''):'illegal use was allowed');
   if(run.kind!=='native')continue;
   if(run.result.status!=='completed')throw Error('did not settle: '+run.result.status);
   const after=(who:string)=>run.result.snapshot.state.find(c=>c.id===who)!,before=other?ally:owner;
   const change=(run.result.snapshot.receipts.at(-1)!.changes as readonly StateChange[]).find(c=>c.type===(heal?'consumable.heal':'consumable.effect'));
   const amount=Number(change?.data.amount),gained=after(to).currentHp-before.currentHp;
   if(!(amount>=low&&amount<=high))throw Error('healed '+amount+', published '+low+'–'+high);
   if(gained!==Math.min(amount,missing))throw Error('Hit Points rose by '+gained+' after healing '+amount);
   if(granted){
    const now=liveTable(after(to).conditions,entry.sourceId,6);
    if(JSON.stringify(now)!==JSON.stringify(granted))throw Error('live grant is '+JSON.stringify(now)+', published '+JSON.stringify(granted));
   }
   if(after(to).tempHp!==(granted?.['temporary HP each turn']??0))throw Error('temporary Hit Points are wrong');
   if(after(other?'owner':'ally').conditions.length)throw Error('someone else gained the benefit');
   if(after(other?'owner':'ally').currentHp!==(other?owner:ally).currentHp)throw Error('someone else was healed');
   if(after('owner').actionsRemaining!==actions-cost)throw Error('action cost is wrong');
   if(after('owner').consumables![0].usedThisSession!==used+uses||after('owner').consumables![0].quantity!==2)throw Error('exactly one copy was not spent');
   if(after('owner').heldItemHands?.carry!==undefined)throw Error('the spent copy is still held');
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 if(!accepted)gaps.add('never used');
 return {trials:ran,accepted,disrupted:0,gaps:[...gaps],failures};
}

/** A potion made against one type of damage. It works only once its type is
 * recorded, resists that type alone, and ends when the printed time is up. */
export function checkResistancePotion(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,expect:{value?:number;seconds?:number}={}):ReactionResult{
 const out={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},stock=reviewedOrdinaryDoseStock(lookupEquipment(entry.sourceId),'dose',1),text=String(doc.system.description.value);
 if(!stock)return {...out,gaps:['item has no live stock']};
 const said=/grants (\d+) resistance against a single damage type for (\d+) hour/.exec(text),listed=/defend against ([a-z, ]+) damage/.exec(text)?.[1].split(/, or |, /)??[],value=expect.value??Number(said?.[1]),seconds=expect.seconds??Number(said?.[2])*3600,all=['acid','cold','electricity','fire','sonic','poison','slashing'],seen=new Set<string>();
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:9,gridHeight:9,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
 const geometry={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'owner',defensiveWindows:true,outcomeWindows:true,nowSeconds:6} as unknown as StrikeGeometry;
 for(let trial=0;trial<trials;trial++){
  const type=[...all,undefined][trial%(all.length+1)],legal=!!type&&listed.includes(type),label=entry.sourceId+' #'+trial+' '+(type??'unrecorded')+': ';
  try{
   out.trials++;
   const dose={...stock,...(type?{resists:type}:{})},owner=person({id:'owner',currentHp:300,actionsRemaining:3,freeHands:1,consumables:[dose],heldItemHands:{carry:1},carriedItems:[{id:'carry',name:stock.name,hands:1,drawAllowed:true,consumableId:stock.id}]});
   const recorded=type?recordResistance([stock],stock.id,type)[0].resists:undefined;
   if(recorded!==(legal?type:undefined)||type&&legal&&recordResistance([dose],stock.id,'acid')[0].resists!==type)throw Error('records '+recorded);
   const run=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'drink-'+trial,'owner','dose',geometry,random);
   const done=run.kind==='native'&&run.result.status==='completed'?run.result.snapshot.state[0]:undefined;
   if(!!done!==legal)throw Error(legal?'was refused':'was allowed');
   seen.add(type??'unrecorded');
   if(!done)continue;
   if(done.actionsRemaining!==2||done.consumables![0].usedThisSession!==1)throw Error('was not used up for one action');
   for(const hit of all){
    const raw=value+1+Math.floor(random.next()*20),lost=300-applyCombatDamage([done],{targetId:'owner',rawDamage:raw,damageType:hit},'owner',()=>1).state[0].currentHp,want=raw-(hit===type?value:0);
    if(lost!==want)throw Error(raw+' '+hit+' dealt '+lost+', published '+want);
   }
   const left=done.conditions.find(c=>c.sourceId===entry.sourceId)?.expiresAtSeconds;
   if(left!==6+seconds)throw Error('lasts '+(Number(left)-6)+' seconds, published '+seconds);
   out.accepted++;
  }catch(error){out.failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 if(!out.failures.length)out.gaps=[...listed,'poison','unrecorded'].filter(t=>!seen.has(t)).map(t=>'not exercised: '+t);
 return out;
}
