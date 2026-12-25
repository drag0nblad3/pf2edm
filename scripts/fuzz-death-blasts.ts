// Headless execution of compiled death blasts. The real creature lies dead
// among others, and the live action settles what its text says of that. The
// text is read again here by expressions that share nothing with
// scripts/entry-death-blast.ts.
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {deathBlastRequest,pendingDeathBlast} from '../src/lib/rules/integration/deathBlast';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {archiveDocs,type SourceDoc} from './compile-entries';
import {person,type ReactionResult} from './fuzz-reaction-entries';

const names=['criticalFailure','failure','success','criticalSuccess'];
export function publishedDeathBlast(doc:SourceDoc,rootId:string){
 const text=String(doc.system.description?.value).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
 const check=/@Check\[(\w+)\|dc:(\d+)/.exec(text)!,harm=/3-action @UUID\[[^\]]*Harm\]/.test(text);
 // Its own prepared harm: a die for each rank.
 const root=harm?[...archiveDocs(path.join(fileURLToPath(new URL('../',import.meta.url)),'data/pf2e-source'))].find(d=>d.id===rootId):undefined;
 const slots=harm?(root?.items??[] as any[]).filter((i:any)=>i.type==='spellcastingEntry').flatMap((e:any)=>Object.entries(e.system.slots??{}) as [string,any][]).filter(([,s])=>(s.prepared??[]).some((p:any)=>p.id&&(root!.items as any[]).some(i=>i.id.endsWith(p.id)&&i.name==='Harm'))).map(([k])=>parseInt(k.replace(/\D/g,''),10)):[];
 const dice=harm?[[Math.max(...slots),8,0]]:[.../(?:@Damage\[)(.*?)\](?:\||\]| damage|\{)/.exec(text+' ')![1].matchAll(/(\d+)d(\d+)(?:\s*\+\s*(\d+))?/g)].map(m=>[Number(m[1]),Number(m[2]),Number(m[3]??0)]);
 const push=/fails its save is pushed (\d+) feet \(or (\d+) feet on a critical failure\)/.exec(text);
 return {save:check[1] as 'reflex'|'fortitude'|'will',dc:Number(check[2]),harm,dice,feet:harm?30:Number(/distance:(\d+)/.exec(text)![1]),push:push?[Number(push[2]),Number(push[1])]:[0,0]};
}
export function checkDeathBlastEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,expect=publishedDeathBlast(doc,entry.sourceId.split('/item:')[0])):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},root=entry.sourceId.split('/item:')[0],row=lookupCreature(root);
 if(!row)return {...none,gaps:['creature is not in the runtime bestiary']};
 const encounter={id:'death',title:'Death',gridWidth:60,gridHeight:41,ambientLight:'bright',enemies:[] as unknown[],terrainTiles:[],pcSpawns:[],flagEffects:[]} as unknown as CombatEncounterData;
 try{encounter.enemies=[instantiateCreature({compendiumId:root,id:'origin',spawnX:20,spawnY:20})];}catch{return {...none,gaps:['creature cannot be placed']};}
 const [placed]=initializeCombatants([],encounter,[]).filter(c=>c.side==='enemy'),dead={...placed,x:20,y:20,zFt:0,currentHp:0,defeated:true,conditions:[]} as Combatant;
 if(row.abilities.filter(a=>a.name===doc.name).length!==1||!pendingDeathBlast([dead],{encounter}))return {...none,gaps:['no live action plays these mechanics']};
 const width=({large:2,huge:3,gargantuan:4} as Record<string,number>)[String(dead.size).toLowerCase()]??1,edge=20+width-1,reach=expect.feet/5,failures:string[]=[],seen=new Set<number>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials||seen.size<4&&trial<trials*6;trial++){
  const face=(trial*7)%20,fixed:RandomSource={next:()=>(face+0.5)/20},natural=face+1,bonus=expect.dc+[-15,-5,5,15][trial%4]-10-Math.floor(random.next()*3);
  const saves={fortitude:bonus,reflex:bonus,will:bonus} as Combatant['saves'],kind=random.next()<0.2?'undead':random.next()<0.15?'construct':'living';
  const one=(id:string,x:number,y:number,more:object={})=>person({id,name:id,x,y,zFt:0,level:dead.level,currentHp:4000,maxHp:5000,saves,...more} as unknown as Partial<Combatant>);
  const traits=kind==='living'?{}:{traits:[kind]},at=edge+1+Math.floor(random.next()*reach);
  const people=[dead,one('near',at,20,{side:'pc',...traits}),one('friend',20,19-Math.floor(random.next()*reach),{side:'enemy',...traits}),one('far',20,20+width+reach,{side:'pc'}),one('gone',18,22,{side:'pc',defeated:true,currentHp:0})];
  const label=entry.sourceId+' #'+trial+' '+natural+(bonus<0?'':'+')+bonus+' '+kind;
  const tileMap=buildTileMap([]),strike={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'near',nowSeconds:600,defensiveWindows:true,outcomeWindows:true},geometry={encounter,tileMap,strike} as unknown as GroundGeometry;
  const act=(state:readonly Combatant[],id='blast')=>{const r=dispatchCombatAction(initialCombatantSnapshot([...state]),deathBlastRequest(id,dead.id),0,geometry,fixed);return {r,done:r.route.route==='resolver'?r.route.result:undefined};};
  try{
   ran++;
   if(act([{...dead,defeated:false,currentHp:1},...people.slice(1)]).done?.status!=='rejected')throw Error('it acts while alive');
   if(act([{...dead,conditions:[{name:'Unconscious'}]},...people.slice(1)] as Combatant[]).done?.status!=='rejected')throw Error('it acts when only knocked out');
   const {r,done}=act(people);
   if(done?.status!=='completed')throw Error('refused: '+JSON.stringify(done&&'issues' in done?done.issues.map(i=>i.message):done?.status));
   const degree=Math.max(0,Math.min(3,((t:number)=>t>=expect.dc+10?3:t>=expect.dc?2:t<=expect.dc-10?0:1)(natural+bonus)+(natural===20?1:natural===1?-1:0))),die=(s:number)=>Math.floor((face+0.5)/20*s)+1;
   const rolled=expect.dice.reduce((n,[c,s,f])=>n+c*die(s)+f,0),dealt=[rolled*2,rolled,rolled?Math.max(1,Math.floor(rolled/2)):0,0][degree];
   for(const c of r.snapshot.state.filter(c=>c.id!==dead.id)){
    const lost=(c.id==='gone'?0:4000)-c.currentHp,hit=['near','friend'].includes(c.id);
    const wanted=!hit?0:!expect.harm||kind==='living'?dealt:kind==='undead'&&c.side==='enemy'?-rolled:0;
    if(lost!==wanted)throw Error(c.id+' lost '+lost+' HP on '+names[degree]+', published '+wanted);
    const before=people.find(p=>p.id===c.id)!,moved=5*Math.max(Math.abs(c.x-before.x),Math.abs(c.y-before.y)),far=hit&&(kind==='living'||!expect.harm)?expect.push[degree]??0:0;
    if(moved!==far)throw Error(c.id+' moved '+moved+' feet on '+names[degree]+', published '+far);
    const said=done.receipt.events.find(e=>e.type==='check.degree'&&e.targetIds[0]===c.id);
    if(!!said!==(hit&&(!expect.harm||kind==='living'))||said&&(said.data.degree!==names[degree]||said.data.dc!==expect.dc||said.data.saveType!==expect.save))throw Error(c.id+' save '+JSON.stringify(said?.data));
   }
   if(pendingDeathBlast(r.snapshot.state,{encounter})||act(r.snapshot.state,'again').done?.status!=='rejected')throw Error('it happens twice');
   seen.add(degree);accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:failures.length||seen.size===4?[]:['not every degree of success was reached'],failures};
}
