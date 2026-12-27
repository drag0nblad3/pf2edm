// Salves and salts that ease a condition: used on a hurt creature through the
// native transaction. Every number is read here from the raw text and the pinned
// effect item, apart from the compiler.
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {reviewedOrdinaryDoseStock} from '../src/lib/rules/integration/healingConsumableAdmission';
import {recoveryTreatmentModifiers} from '../src/lib/rules/integration/externalRemedyDefinitions';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import type {CompiledEntry,RandomSource,StateChange} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {linkedEffect} from './fuzz-dose-grants';
import type {ReactionResult} from './fuzz-reaction-entries';

export interface PublishedTreatment {condition:'Frightened'|'Sickened';others:boolean;needed:boolean;reduce:number;immuneHours:number;save:boolean;bonus:number;hours:number}
type Raw={key:string;slug?:string;mode?:string;value?:unknown;predicate?:string[]};
export function publishedTreatment(doc:SourceDoc,effects:readonly SourceDoc[]):PublishedTreatment{
 const text=String(doc.system.description.value).replace(/@UUID\[[^\]]*Item\.(\w+)\](?:\{[^}]*\})?/g,'$1').replace(/<[^>]*>/g,' '),number=(p:RegExp)=>Number(p.exec(text)?.[1]??0),lower=text.toLowerCase();
 const effect=linkedEffect(doc,effects),slug=doc.name.toLowerCase().replace(/[^a-z]+/g,'-').replace(/-$/,''),rules=(effect?.system.rules??[]) as Raw[];
 const bonus=Math.max(0,...rules.filter(r=>r.key==='FlatModifier'&&r.predicate?.includes('action:retch')||r.key==='AdjustModifier'&&r.predicate?.some(p=>p.endsWith(':'+slug))).map(r=>Number(r.value)));
 if(effect&&(number(/\+(\d) item bonus/)!==bonus||effect.system.duration.unit!=='hours'))throw Error('text and effect item disagree');
 return {condition:lower.includes('frightened')?'Frightened':'Sickened',others:/within (?:your )?reach/.test(lower),needed:/when you have the|applying it to your skin or that of a sickened creature/.test(lower),
  reduce:number(/(?:condition|value) by (\d)/),immuneHours:number(/temporarily immune[^.]* for (\d) hour/),save:lower.includes('action:retch'),bonus,hours:effect?Number(effect.system.duration.value):0};
}
const now=6,person=(over:Partial<Combatant>)=>({name:'Fuzz creature',side:'pc',size:'Medium',x:4,y:4,zFt:0,level:4,actionsRemaining:3,currentHp:40,maxHp:40,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:10,reflex:10,will:10},...over}) as Combatant;
/** `expect` differs from the source only in the harness's own tests. */
export function checkTreatmentEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,effects:readonly SourceDoc[]=[],expect=publishedTreatment(doc,effects)):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},stock=reviewedOrdinaryDoseStock(lookupEquipment(entry.sourceId),'salve',3);
 if(!stock)return {...none,gaps:['item has no live stock']};
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:9,gridHeight:9,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
 const geometry={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'owner',defensiveWindows:true,outcomeWindows:true,nowSeconds:now} as unknown as StrikeGeometry;
 const failures:string[]=[],degrees=new Set<number>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const other=random.next()<0.5,near=random.next()<0.8,value=Math.floor(random.next()*5),wrong=random.next()<0.1,actions=Math.floor(random.next()*3),dc=14+Math.floor(random.next()*14),to=other?'ally':'owner';
  const has=wrong?(expect.condition==='Sickened'?'Frightened':'Sickened'):expect.condition,ill={conditions:value?[{name:has,value,sourceId:'fuzz-source',...(has==='Sickened'?{spellDC:dc}:{})}]:[]} as Partial<Combatant>;
  const owner=person({id:'owner',actionsRemaining:actions,freeHands:1,consumables:[stock],heldItemHands:{carry:1},carriedItems:[{id:'carry',name:stock.name,hands:1,drawAllowed:true,consumableId:stock.id}],...(other?{}:ill)}),ally=person({id:'ally',x:near?5:7,...(other?ill:{})});
  const present=value>0&&!wrong,legal=actions>0&&(!other||expect.others&&near)&&(!expect.needed||present),label=entry.sourceId+' #'+trial+(other?near?' on ally':' on distant ally':'')+' '+has+' '+value;
  const use=(state:Combatant[],id:string)=>routeNativeHealingConsumable(initialCombatantSnapshot(state),id,'owner','salve',geometry,random,undefined,to);
  try{
   const run=use([owner,ally],'fuzz-'+trial);
   ran++;
   if((run.kind==='native')!==legal)throw Error(legal?'legal use was refused: '+('reason' in run?run.reason:''):'illegal use was allowed');
   if(run.kind!=='native')continue;
   if(run.result.status!=='completed')throw Error('did not settle: '+run.result.status);
   const state=run.result.snapshot.state,after=state.find(c=>c.id===to)!,left=after.conditions.find(c=>c.name===has)?.value??0;
   const dice=(run.result.snapshot.receipts.at(-1)!.changes as readonly StateChange[]).find(c=>c.type==='consumable.effect')?.data.dice as number[];
   let eased=present?expect.reduce:0;
   if(expect.save){
    // Being sickened also worsens the save against it.
    const natural=dice[0],total=natural+10-value+expect.bonus,degree=Math.max(0,Math.min(3,(total>=dc+10?3:total>=dc?2:total>dc-10?1:0)+(natural===20?1:natural===1?-1:0)));
    degrees.add(degree);eased=Math.max(0,degree-1);
   }else if(dice.length)throw Error('rolled for a certain result');
   if(left!==Math.max(0,value-eased))throw Error(has+' went from '+value+' to '+left+', published '+Math.max(0,value-eased));
   const user=state.find(c=>c.id==='owner')!;
   if(user.actionsRemaining!==actions-1||user.consumables![0].usedThisSession!==1||user.heldItemHands?.carry!==undefined)throw Error('cost is wrong');
   const later=(seconds:number)=>({...after,conditions:advanceElapsedConditions(after.conditions,seconds)}),bonus=(seconds:number)=>Math.max(0,...recoveryTreatmentModifiers(later(seconds),'Sickened').map(m=>m.value));
   const end=now+expect.hours*3600;
   if(bonus(now)!==expect.bonus||expect.bonus&&(bonus(end-1)!==expect.bonus||bonus(end)))throw Error('the later bonus is '+bonus(now)+', published '+expect.bonus);
   const again=person({...owner,conditions:[]}),immune=(c:Combatant)=>use(other?[again,c]:[person({...owner,...c,actionsRemaining:1,heldItemHands:{carry:1},freeHands:1,consumables:[stock]})],'again-'+trial).kind!=='native';
   if(expect.immuneHours){
    const until=now+expect.immuneHours*3600;
    if(actions>0&&!immune(later(now) as Combatant)||advanceElapsedConditions(after.conditions,until-1).every(c=>c.sourceId!==entry.sourceId)||advanceElapsedConditions(after.conditions,until).some(c=>c.sourceId===entry.sourceId))throw Error('immunity is wrong');
   }else if(!expect.hours&&after.conditions.some(c=>c.sourceId===entry.sourceId))throw Error('something lasting was left behind');
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:!accepted?['never used']:expect.save&&degrees.size<3?['too few save results were seen']:[],failures};
}
