// Headless execution of compiled save activities (slice 3.3). The real creature
// uses its own ability on real recipients through the native route. Every
// expectation is read again from the source document, by a reader that shares
// nothing with scripts/extract-prose-ir.mjs. One die value is fixed per trial,
// so each roll, and with it the exact damage and recharge, is known beforehand.
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {bindPublishedMonsterSave,PUBLISHED_MONSTER_SAVE_PREFIX} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {reviewedSaveAbilityRequest} from '../src/lib/rules/integration/reviewedSaveAbility';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {person,type ReactionResult} from './fuzz-reaction-entries';

type Wait={rounds:number}|{sides:number}|{per:'round'|'day'};
export interface PublishedSave {
 save:'fortitude'|'reflex'|'will';dc:number;shape?:string;feet:number;range?:number;
 damage:readonly {dice:readonly (readonly [number,number])[];flat:number;type:string}[];
 /** Critical failure, failure, success, critical success. */
 degrees:readonly {half:number;conditions:Readonly<Record<string,string>>;persistent:readonly string[]}[];
 wait?:Wait;immuneSeconds?:number;enemiesOnly:boolean;
}
const names=['Drained','Doomed','Frightened','Slowed','Stunned','Clumsy','Enfeebled','Sickened','Stupefied','Dazzled','Blinded','Deafened','Fatigued','Fleeing','Prone','Off-Guard','Immobilized','Confused','Paralyzed'];
const lasting=(text:string)=>{const m=/for (\d+) (round|minute)/.exec(text);return m?Number(m[1])*(m[2]==='minute'?10:1):undefined;};
/** Name to "value/rounds". */
const conditionsIn=(text:string,rounds=lasting(text))=>Object.fromEntries(names.flatMap(n=>{const m=new RegExp('\\b'+n+'\\b(?: (\\d))?','i').exec(text);return m?[[n,(m[1]??'')+'/'+(rounds??'')]]:[];}));
/** What the document's own markup says. */
export function publishedSave(doc:SourceDoc):PublishedSave{
 const html=String(doc.system.description?.value).replace(/@UUID\[[^\]]*\.([A-Za-z-]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name);
 // Without the check's own tags, which repeat condition names.
 const words=(raw:string)=>raw.replace(/@Check\[[^\]]*\]/g,'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
 const text=html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
 const check=/@Check\[(?:type:)?(fortitude|reflex|will)([^\]]*)\]/.exec(text),dc=/dc:(\d+)/.exec(check?.[2]??''),basic=/\|basic\b/.test(check?.[2]??'');
 if(!check||!dc)throw Error('No published save');
 const template=/@Template\[(?:type:)?(\w+)\|distance:(\d+)/.exec(text);
 const packets=[...text.matchAll(/([\dd+ ]+)\)?\[([a-z, ]+)\]/g)].map(m=>({formula:m[1].replace(/ /g,''),types:m[2].split(',')}));
 const damage=packets.filter(p=>!p.types.includes('persistent')).map(p=>{const terms=p.formula.split('+');
  return {dice:terms.filter(t=>t.includes('d')).map(t=>t.split('d').map(Number) as [number,number]),flat:terms.filter(t=>!t.includes('d')).reduce((n,t)=>n+Number(t),0),type:p.types[0]};});
 const persistent=packets.filter(p=>p.types.includes('persistent')).map(p=>p.formula+' '+p.types.find(t=>t!=='persistent'));
 const labels=['Critical Failure','Failure','Success','Critical Success'];
 const section=(label:string)=>new RegExp('<strong>'+label+'</strong>([\\s\\S]*?)(?=<strong>|$)').exec(html)?.[1];
 let degrees:PublishedSave['degrees'];
 if(section('Failure')!==undefined)degrees=labels.map(label=>{const s=words(section(label)!);return {half:/half damage/.test(s)?1:/full damage/.test(s)?2:/double damage/.test(s)?4:0,conditions:conditionsIn(s),persistent:[]};});
 else{
  // The sentence about failing, or "must succeed ... or".
  const said=words(html).split(/(?<=\.) /).find(s=>/\bfails?\b/.test(s)||/must (?:each )?succeed/.test(s))??'',onlyCritical=/critically fails?/.test(said);
  const worse=/\(([^()]*) on a critical failure\)/.exec(said)?.[1],plain=worse===undefined?said:said.replace(/\([^()]*critical failure\)/,'');
  const failure=conditionsIn(plain),longer=worse===undefined?undefined:/^(?:or )?(\d+) (round|minute)s?$/.exec(worse);
  const critical=longer?Object.fromEntries(Object.entries(failure).map(([n,v])=>[n,v.split('/')[0]+'/'+Number(longer[1])*(longer[2]==='minute'?10:1)])):
   worse===undefined?failure:(more=>Object.keys(more).some(n=>n in failure)?{...failure,...more}:more)(conditionsIn(worse,lasting(worse)??lasting(plain)));
  const lingering=/persistent/.test(said)?persistent:[];
  degrees=[{half:basic?4:0,conditions:critical,persistent:lingering},{half:basic?2:0,conditions:onlyCritical?{}:failure,persistent:onlyCritical?[]:lingering},{half:basic?1:0,conditions:{},persistent:[]},{half:0,conditions:{},persistent:[]}];
 }
 const die=/1d(\d+) #Recharge/.exec(text),fixed=/again for (\d+) (round|minute)s?\b/.exec(text),per=/Frequency once per (round|day|minute|10 minutes)/.exec(text)?.[1]??({round:'round',day:'day',PT1M:'minute',PT10M:'10 minutes'} as Record<string,string>)[doc.system.frequency?.per];
 const wait:Wait|undefined=die?{sides:Number(die[1])}:fixed?{rounds:Number(fixed[1])*(fixed[2]==='minute'?10:1)}:per==='round'||per==='day'?{per}:per?{rounds:per==='minute'?10:100}:undefined;
 const immune=/temporarily immune[^.]*? for (\d+) (minute|hour)/.exec(text),range=/(?:within|up to|range of) (\d+) feet/.exec(text);
 return {save:check[1] as PublishedSave['save'],dc:Number(dc[1]),...(template?{shape:template[1]}:{}),feet:Number(template?.[2]??0),...(range?{range:Number(range[1])}:{}),damage,degrees,
  ...(wait?{wait}:{}),...(immune?{immuneSeconds:Number(immune[1])*(immune[2]==='hour'?3600:60)}:{}),enemiesOnly:/\b(?:each enemy|enemies)\b/i.test(text)};
}
/** The save's degree by the core rules. */
const degreeOf=(natural:number,total:number,dc:number)=>Math.max(0,Math.min(3,(total>=dc+10?3:total>=dc?2:total<=dc-10?0:1)+(natural===20?1:natural===1?-1:0)));
const degreeNames=['criticalFailure','failure','success','criticalSuccess'];
const show=(v:unknown)=>JSON.stringify(v);

/** `expect` differs from the document only in the harness's own tests. */
export function checkSaveEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,expect:PublishedSave=publishedSave(doc)):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},root=entry.sourceId.split('/item:')[0];
 const row=lookupCreature(root),own=row?.abilities.filter(a=>a.name===doc.name)??[];
 if(!row)return {...none,gaps:['creature is not in the runtime bestiary']};
 const encounter={id:'save',title:'Save',gridWidth:70,gridHeight:41,ambientLight:'bright',enemies:[] as unknown[],terrainTiles:[],pcSpawns:[],flagEffects:[]} as unknown as CombatEncounterData;
 try{encounter.enemies=[instantiateCreature({compendiumId:root,id:'origin',spawnX:1,spawnY:20})];}catch{return {...none,gaps:['creature cannot be placed']};}
 const placed=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,tileMap=buildTileMap([]);
 const origin={...placed,x:1,y:20,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],reactionAvailable:false} as Combatant;
 const at=(round:number,nowSeconds:number)=>({encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId:origin.id,nowSeconds,defensiveWindows:true,outcomeWindows:true}) as unknown as Parameters<typeof bindPublishedMonsterSave>[2];
 const id=PUBLISHED_MONSTER_SAVE_PREFIX+root+'/'+(own[0]?.slug??doc.name.trim().toLowerCase().replace(/[\s_]+/g,'-'));
 if(own.length!==1||!bindPublishedMonsterSave(origin,id,at(1,600)))return {...none,gaps:['no live action plays these mechanics']};
 const traits:string[]=doc.system.traits?.value??[],cost=Number(doc.system.actions.value),width=({large:2,huge:3,gargantuan:4} as Record<string,number>)[String(origin.size).toLowerCase()]??1;
 const edge=origin.x+width-1,squares=expect.feet/5,burst=expect.shape==='burst',
  // Cones and lines leave from the middle of a large creature's side.
  row0=20+Math.floor(width/2),visual=!!expect.shape&&traits.includes('visual'),failures:string[]=[],seen=new Set<number>();
 let ran=0,accepted=0;
 // Past the usual count only until every degree was seen, whatever the seed.
 for(let trial=0;trial<trials||seen.size<4&&trial<trials*6;trial++){
  const face=(trial*7)%20,fixed:RandomSource={next:()=>(face+0.5)/20},rolled=(sides:number)=>Math.floor((face+0.5)/20*sides)+1,natural=face+1;
  const wanted=trial%4,bonus=expect.dc+[-15,-5,5,15][wanted]-10-Math.floor(random.next()*3),higher=random.next()<0.3,blind=visual&&random.next()<0.25,actions=1+Math.floor(random.next()*3);
  const weak=random.next()<0.3?(random.next()<0.5?'holy':'unholy'):undefined;
  const far=burst||!expect.shape?Math.max(1,Math.min(expect.range!/5,burst?squares+3:8)):1+Math.floor(random.next()*squares),late=random.next()<0.2&&expect.range!==undefined;
  const label=entry.sourceId+' #'+trial+' '+natural+(bonus<0?'':'+')+bonus;
  const x=edge+(late?expect.range!/5+1:far);
  const saves={fortitude:-50,reflex:-50,will:-50,[expect.save]:bonus} as Combatant['saves'];
  const target=person({id:'target',name:'Target',side:'pc',x,y:row0,level:higher?origin.level+1:origin.level,currentHp:5000,maxHp:5000,saves,
   ...(weak?{weaknesses:[{type:weak,value:5}]}:{}),...(blind?{conditions:[{name:'Blinded'}]}:{})} as Partial<Combatant>);
  // An ally of the creature beside the target, and a foe past the far edge.
  const ally=person({id:'ally',name:'Ally',side:'enemy',x,y:burst?row0-1:row0+1,level:origin.level,currentHp:5000,maxHp:5000,saves});
  const outside=person({id:'outside',name:'Outside',side:'pc',x:Math.min(69,burst?x+squares+2:edge+(expect.shape?squares:expect.range!/5)+2),y:row0,currentHp:5000,maxHp:5000,saves});
  const people=[{...origin,actionsRemaining:actions},target,...(late?[]:[ally]),outside];
  const request=(n:string)=>reviewedSaveAbilityRequest(n,origin.id,id,!expect.shape?{kind:'direct',targetId:'target'}:expect.shape==='emanation'?{kind:'area'}:{kind:'area',aim:{x,y:row0}});
  const use=(state:readonly Combatant[],round:number,now:number,n='use-'+trial)=>{const r=routeNativeDamageRequest(initialCombatantSnapshot([...state]),request(n),at(round,now),fixed);
   return r?.route.kind==='native'&&r.route.result.status==='completed'?r.route.result:undefined;};
  try{
   ran++;
   const run=use(people,1,600);
   // Nobody it can affect may be left, and then it is not used at all.
   if(blind&&!run)continue;
   if(!!run!==(actions>=cost&&!late))throw Error(run?'an illegal use was allowed':'a legal use was refused');
   if(!run)continue;
   const state=run.snapshot.state,after=(who:string)=>state.find(c=>c.id===who)!,events=run.receipt.events;
   if(after(origin.id).actionsRemaining!==actions-cost)throw Error('action cost is wrong');
   const saved=(who:string)=>events.find(e=>e.type==='check.degree'&&e.targetIds[0]===who&&e.data.saveType===expect.save)?.data.degree;
   if(saved('outside')||after('outside').currentHp!==5000)throw Error('it reached a creature outside its area');
   if(['emanation','burst'].includes(expect.shape??'')&&(burst||far<squares)&&!!saved('ally')!==!expect.enemiesOnly)throw Error(saved('ally')?'it hit an ally':'it spared an ally');
   if(blind){if(saved('target')||after('target').currentHp!==5000)throw Error('a creature that cannot see was affected');continue;}
   const degree=Math.min(3,degreeOf(natural,natural+bonus,expect.dc)+(traits.includes('incapacitation')&&higher?1:0));
   if(saved('target')!==degreeNames[degree])throw Error('save degree '+saved('target')+', by the rules '+degreeNames[degree]);
   seen.add(degree);
   const now=after('target'),table=expect.degrees[degree],amounts=expect.damage.map(p=>p.flat+p.dice.reduce((n,[count,sides])=>n+count*rolled(sides),0));
   const total=amounts.reduce((n,a)=>n+a,0),dealt=table.half===1?[amounts.reduce((n,a)=>n+Math.floor(a/2),0),Math.floor(total/2)]:[total*table.half/2],extra=weak&&traits.includes(weak)&&dealt[0]>0?5:0;
   const hpLost=5000-now.currentHp;
   if(!table.conditions.Drained&&!dealt.some(d=>d+extra===hpLost))throw Error(degreeNames[degree]+' cost '+hpLost+' HP, published '+dealt.join(' or ')+(extra?' plus weakness':''));
   const got=Object.fromEntries(names.flatMap(n=>{const c=now.conditions.find(k=>k.name===n);return c?[[n,(c.value??'')+'/'+(c.durationRounds??'')]]:[];}));
   if(show(Object.entries(got).sort())!==show(Object.entries(table.conditions).sort()))throw Error(degreeNames[degree]+' gave '+show(got)+', published '+show(table.conditions));
   const burning=now.conditions.filter(c=>c.name==='Persistent Damage').map(c=>c.damageFormula+' '+c.damageType);
   if(show(burning)!==show(table.persistent))throw Error(degreeNames[degree]+' left persistent '+show(burning)+', published '+show(table.persistent));
   // The next use: refused until it is ready again, then allowed.
   const again=(round:number,seconds:number,keep=true)=>use(state.map(c=>c.id===origin.id?{...c,actionsRemaining:3,conditions:[],...(keep?{}:{abilityResources:undefined})}:c),round,seconds,'again-'+trial+'-'+round+'-'+seconds);
   const w=expect.wait,ready=!w?1:'per' in w?w.per==='round'?2:undefined:1+('sides' in w?rolled(w.sides):w.rounds);
   if(ready===undefined){if(again(1,600+86399)||!again(1,600+86400))throw Error('it is not limited to once per day');}
   else{
    if(ready>1&&again(ready-1,606))throw Error('it was ready before round '+ready);
    if(!again(ready,606))throw Error('it was not ready in round '+ready);
   }
   if(expect.immuneSeconds!==undefined){
    const tried=(seconds:number)=>again(1,seconds,false)?.receipt.events.some(e=>e.type==='check.degree'&&e.targetIds[0]==='target');
    if(tried(600+expect.immuneSeconds-1)!==false)throw Error('the target was not temporarily immune');
    if(tried(600+expect.immuneSeconds)!==true)throw Error('the immunity outlasted '+expect.immuneSeconds+' seconds');
   }
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:failures.length||seen.size===4?[]:['not every degree of success was reached'],failures};
}
