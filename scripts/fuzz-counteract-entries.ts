// Drinks that try to counteract what ails the drinker, really drunk through the
// native transaction. The rank, modifier and conditions are read here from the
// raw text, and the counteract rules are written out a second time.
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {reviewedOrdinaryDoseStock} from '../src/lib/rules/integration/healingConsumableAdmission';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData,ConditionInstance} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

export interface PublishedCounteract {rank:number;modifier:number;conditions:readonly string[];traits:readonly string[]}
export function publishedCounteract(doc:SourceDoc):PublishedCounteract{
 const text=String(doc.system.description.value),number=(p:RegExp)=>Number(p.exec(text)?.[1]??NaN);
 return {rank:number(/(\d)(?:st|nd|rd|th)-rank/),modifier:number(/1d20\+(\d+) #Counteract/i),conditions:[...text.matchAll(/conditionitems\.Item\.(\w+)\]/g)].map(m=>m[1]),traits:[...text.matchAll(/has the (\w+) trait/g)].map(m=>m[1])};
}
const ailments=['Clumsy','Enfeebled','Stupefied','Frightened','Sickened'] as const;
const person=(over:Partial<Combatant>)=>({name:'Fuzz creature',side:'pc',size:'Medium',x:4,y:4,zFt:0,level:4,actionsRemaining:3,currentHp:40,maxHp:40,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:10,reflex:10,will:10},...over}) as Combatant;
/** `expect` differs from the source only in the harness's own tests. */
export function checkCounteractEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,expect=publishedCounteract(doc)):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},stock=reviewedOrdinaryDoseStock(lookupEquipment(entry.sourceId),'dose',3);
 if(!stock)return {...none,gaps:['item has no live stock']};
 const geometry={encounter:{id:'fuzz',name:'Fuzz',gridWidth:9,gridHeight:9,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'owner',defensiveWindows:true,outcomeWindows:true,nowSeconds:6} as unknown as StrikeGeometry;
 const failures:string[]=[];
 let ran=0,accepted=0,removed=0,kept=0;
 for(let trial=0;trial<trials;trial++){
  const other=random.next()<0.4,near=random.next()<0.8,actions=Math.floor(random.next()*3),to=other?'ally':'owner';
  const effects=ailments.filter(()=>random.next()<0.5).map((name,i)=>{const weak=random.next()<0.5;return {name,value:1+Math.floor(random.next()*3),rank:1+Math.floor(random.next()*(weak?3:10)),dc:weak?12+Math.floor(random.next()*10):expect.modifier+8+Math.floor(random.next()*20),emotion:random.next()<0.4,id:'effect-'+i};});
  const conditions=effects.map(e=>({name:e.name,value:e.value,sourceId:'spells:'+e.id,applicationId:e.id,effectTraits:e.emotion?['emotion','mental']:['poison'],counteractTarget:{kind:'spell',rank:e.rank,dc:e.dc}})) as unknown as ConditionInstance[];
  const owner=person({id:'owner',actionsRemaining:actions,freeHands:1,consumables:[stock],heldItemHands:{carry:1},carriedItems:[{id:'carry',name:stock.name,hands:1,drawAllowed:true,consumableId:stock.id}],conditions:other?[]:conditions}),ally=person({id:'ally',x:near?5:7,conditions:other?conditions:[]});
  // A sickened creature can't willingly drink anything.
  const legal=actions>0&&(!other||near)&&!effects.some(e=>e.name==='Sickened'),naturals:number[]=[];
  const label=entry.sourceId+' #'+trial+(other?near?' to ally':' to distant ally':'')+' '+effects.map(e=>e.name+(e.emotion?' (emotion)':'')+' rank '+e.rank+' DC '+e.dc).join(', ');
  try{
   const run=routeNativeHealingConsumable(initialCombatantSnapshot([owner,ally]),'fuzz-'+trial,'owner','dose',geometry,{next:()=>{const n=1+Math.floor(random.next()*20);naturals.push(n);return (n-0.5)/20;}},undefined,to);
   ran++;
   if((run.kind==='native')!==legal)throw Error(legal?'legal use was refused: '+('reason' in run?run.reason:''):'illegal use was allowed');
   if(run.kind!=='native')continue;
   if(run.result.status!=='completed')throw Error('did not settle: '+run.result.status);
   const after=run.result.snapshot.state.find(c=>c.id===to)!,user=run.result.snapshot.state.find(c=>c.id==='owner')!,eligible=effects.filter(e=>expect.conditions.includes(e.name)||e.emotion&&expect.traits.includes('emotion'));
   if(naturals.length!==eligible.length)throw Error('rolled '+naturals.length+' times for '+eligible.length+' effects');
   for(const effect of effects){
    const natural=naturals[eligible.indexOf(effect)],total=natural+expect.modifier,ahead=effect.rank-expect.rank;
    const degree=Math.max(0,Math.min(3,(total>=effect.dc+10?3:total>=effect.dc?2:total>effect.dc-10?1:0)+(natural===20?1:natural===1?-1:0)));
    const gone=natural!==undefined&&(degree===3?ahead<=3:degree===2?ahead<=1:degree===1&&ahead<0),there=after.conditions.find(c=>c.name===effect.name);
    if(gone?!!there:there?.value!==effect.value)throw Error(effect.name+(natural===undefined?' was not to be touched':' after a '+natural+(gone?' should be gone':' should stay')));
    if(gone)removed++;else if(natural!==undefined)kept++;
   }
   if(after.currentHp!==40||after.conditions.length>effects.length)throw Error('something else changed');
   if(user.actionsRemaining!==actions-1||user.consumables![0].usedThisSession!==1||user.heldItemHands?.carry!==undefined)throw Error('cost is wrong');
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:!accepted?['never used']:!removed||!kept?['effects were never both removed and kept']:[],failures};
}
