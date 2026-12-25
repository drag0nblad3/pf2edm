// Headless execution of compiled save auras (slice 4.3). The real creature
// stands still; others end or start their turn beside it, or walk up to it,
// through the live turn boundary and movement. When the aura acts, on whom and
// with what result is read again from the source text by regular expressions
// that share nothing with scripts/entry-save-aura.ts.
import {reconcileReachBoundConditions} from '../src/lib/rules/combat/conditionState';
import {activeApproachSource,recoverApproachGrants} from '../src/lib/rules/integration/approachCompulsionLifecycle';
import {applyHostileConditionExpiry,planHostileConditionExpiry} from '../src/lib/rules/integration/hostileConditionExpiry';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {creatureSaveAuras} from '../src/lib/rules/integration/creatureSaveAuras';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {archiveGlossary,type SourceDoc} from './compile-entries';
import {person,type ReactionResult} from './fuzz-reaction-entries';
import {publishedSave,type PublishedSave} from './fuzz-save-entries';

let texts:Readonly<Record<string,string>>|undefined;
type Moment='enter'|'start'|'end';
export interface PublishedAura extends PublishedSave {on:readonly Moment[];once:boolean;recovery:boolean;
 /** What fails to resist stays while inside: rounds it lasts afterwards, by degree. */
 lingers?:readonly [number,number];worse?:string;
 /** Drawn to the creature until it attacks. */
 lured?:boolean}
export function publishedAura(doc:SourceDoc):PublishedAura{
 texts??=archiveGlossary(path.join(fileURLToPath(new URL('../',import.meta.url)),'data/pf2e-source'));
 const html=String(doc.system.description?.value).replace(/@Localize\[([\w.]+)\]/g,(all,key)=>texts![key]??all)
  // A label names the condition where the link gives only an ID.
  .replace(/@UUID\[[^\]]*\.\w{16}\]\{([^}]*)\}/g,'$1').replace(/unaffected by the presence/g,'unaffected');
 const text=html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim(),rest=text.replace(/^\d+ feet\.? */,'');
 const once=/^@Damage\[(?:[^[\]]|\[[^\]]*\])*\](?: damage)?,? \(?@Check\[[^\]]*\](?: save)?\)?\.?$/.test(rest);
 const bare=rest.replace(/@UUID\[[^\]]*\.([A-Za-z-]+)\](?:\{([^}]*)\})?/g,(_,n,label)=>label??n),lured=/must succeed .* save or become Fascinated .*compelled to move toward it/.test(bare),stays=/is encumbered while it remains in the area/.test(rest)?Number(/persists for (\d+) rounds after leaving/.exec(rest)?.[1]):undefined;
 const on:Moment[]=lured&&/creature within the emanation must/.test(rest)?['enter','start']:once?['enter','start']:[...(/\benter(?:s|ing)\b|moves into/.test(rest)?['enter' as const]:[]),...(/\b(?:start|begin)(?:s|ning|ing)? (?:its|their) turn|the start of their turn/.test(rest)?['start' as const]:[]),...(/\bends its turn (?:in|within)/.test(rest)?['end' as const]:[])];
 // The two halves of "slowed for one round, and critically, paralyzed for one".
 const said=html.replace(/, and if it critically fails, it is (.+?) for 1 round\./,' (or $1 for 1 round on a critical failure).').replace(/\(plus (.+?) as long as it['’]s sickened on a critical failure\)/,'(plus $1 on a critical failure)')
  .replace(/becoming (.+?) on a failure\./,'or become $1 if it fails.').replace(/\[\[\/gmr 1d4 #rounds\]\]\{1d4 rounds\}/,'9 rounds').replace(/ in awe(?= for)/,'').replace(/,? and is then temporarily immune/,'. It is then temporarily immune').replace(/(@UUID\[[^\]]*\]) until the end of its next turn(?=\.)/,'$1 for 1 round').replace(/On a failed save, (?:the target is|it also becomes)/,'If it fails, it is').replace(/ or suffer an effect described in the nymph queen['’]s entry/,'')
  .replace(/save or take .*? damage and be (.+?) \(double damage and (.+?) on a critical failure\)/,(all,a,b)=>all+'<strong>Failure</strong> full damage and '+a+' <strong>Critical Failure</strong> double damage and '+b+' <strong>Success</strong> unaffected <strong>Critical Success</strong> unaffected')
  .replace(/\b(?:1 day)\b/,'24 hours');
 const read=publishedSave({...doc,system:{...doc.system,frequency:undefined,description:{value:said}}});
 const degrees=read.degrees.map((d,i)=>i===0&&/\(plus /.test(said)?{...d,conditions:{...read.degrees[1].conditions,...d.conditions}}:d);
 if(lured)for(const i of [0,1])degrees[i]={...degrees[i],conditions:{Fascinated:'/','Off-Guard':'/'}};
 if(stays!==undefined)for(const i of [0,1])degrees[i]={...degrees[i],conditions:{Encumbered:'/'}};
 const immune=/temporarily immune[^.]*? for (\d+) (minute|hour|day)/.exec(text);
 const seconds=immune?Number(immune[1])*{minute:60,hour:3600,day:86400}[immune[2] as 'minute'|'hour'|'day']:once?6:undefined;
 // Every result, a success or a critical success: whichever the words before name.
 const clause=immune?text.slice(0,immune.index).split(/(?<=\.) /).at(-1)!:'',after=/critically succeeds|^Critical Success/.test(clause)?[3]:/succe(?:eds|ssful)|On a success|successfully/.test(clause)&&!/must succeed/.test(clause)?[2,3]:[0,1,2,3];
 const spared=/\bnon-?(?!grothlut creature,)([a-z]+)\b/.exec(rest.replace(/grothlut usually.*$/,''))?.[1];
 const {immuneSeconds:_s,immuneAfter:_a,spares:_k,...kept}=read;
 return {...(lured?{lured}:{}),...(stays===undefined?{}:{lingers:[stays,0] as const,worse:/already encumbered, it is (\w+) while/.exec(bare)?.[1]}),...kept,degrees,feet:Number(/^(\d+) feet/.exec(text)![1]),on,once,recovery:/recovers from being sickened/.test(text),immuneAfter:after,...(seconds?{immuneSeconds:seconds}:{}),...(spared?{spares:spared}:{}),
  enemiesOnly:/\b(?:an|any|each) (?:enemy|opponent|foe)\b|\b(?:enemies|opponents|foes) (?:that|who)\b/i.test(rest),living:/\bliving creature/i.test(text)};
}
const names=['criticalFailure','failure','success','criticalSuccess'],show=(v:unknown)=>JSON.stringify(v);
const degreeOf=(natural:number,total:number,dc:number)=>Math.max(0,Math.min(3,(total>=dc+10?3:total>=dc?2:total<=dc-10?0:1)+(natural===20?1:natural===1?-1:0)));

export function checkAuraEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,expect:PublishedAura=publishedAura(doc)):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},root=entry.sourceId.split('/item:')[0],row=lookupCreature(root);
 if(!row)return {...none,gaps:['creature is not in the runtime bestiary']};
 const encounter={id:'aura',title:'Aura',gridWidth:90,gridHeight:41,ambientLight:'bright',enemies:[] as unknown[],terrainTiles:[],pcSpawns:[],flagEffects:[]} as unknown as CombatEncounterData;
 try{encounter.enemies=[instantiateCreature({compendiumId:root,id:'origin',spawnX:1,spawnY:20})];}catch{return {...none,gaps:['creature cannot be placed']};}
 const [placed]=initializeCombatants([],encounter,[]).filter(c=>c.side==='enemy'),tileMap=buildTileMap([]);
 const own=row.abilities.filter(a=>a.name===doc.name);
 if(own.length!==1||!creatureSaveAuras(placed,{encounter}).some(a=>a.aura.id===entry.sourceId))return {...none,gaps:['no live action plays these mechanics']};
 // Its other abilities have their own checks.
 const origin={...placed,x:1,y:20,zFt:0,conditions:[],reactionAvailable:false,abilities:placed.abilities!.filter(a=>a.name===doc.name)} as Combatant;
 const traits:string[]=doc.system.traits?.value??[],width=({large:2,huge:3,gargantuan:4} as Record<string,number>)[String(origin.size).toLowerCase()]??1,edge=origin.x+width-1,squares=expect.feet/5,row0=20;
 const misses=[...(traits.includes('visual')?['blind']:[]),...(traits.includes('auditory')?['deaf']:[]),...(expect.living?['undead']:[]),...(expect.spares&&!row.name.toLowerCase().includes(expect.spares)?['kin']:[]),'far'],failures:string[]=[],seen=new Set<number>();
 const entryOnly=show(expect.on)===show(['enter']),moments:Moment[]=entryOnly?['enter','start','end']:['enter','start','end'];
 let ran=0,accepted=0;
 for(let trial=0;trial<trials||seen.size<4&&trial<trials*6;trial++){
  const face=(trial*7)%20,fixed:RandomSource={next:()=>(face+0.5)/20},rolled=(sides:number)=>Math.floor((face+0.5)/20*sides)+1,natural=face+1;
  const bonus=expect.dc+[-15,-5,5,15][trial%4]-10-Math.floor(random.next()*3),miss=random.next()<0.2?misses[Math.floor(random.next()*misses.length)]:undefined;
  const moment=random.next()<0.7?expect.on[Math.floor(random.next()*expect.on.length)]:moments[Math.floor(random.next()*3)],higher=random.next()<0.3,friend=random.next()<0.25;
  const label=entry.sourceId+' #'+trial+' '+moment+' '+natural+(bonus<0?'':'+')+bonus+(miss?' '+miss:'')+(friend?' ally':'');
  const inside=edge+1+Math.floor(random.next()*squares),x=miss==='far'?edge+squares+1+Number(moment==='enter'):inside,saves={fortitude:-50,reflex:-50,will:-50,[expect.save]:bonus} as Combatant['saves'];
  const walks=moment==='enter',target=person({id:'target',name:'Target',side:friend?'enemy':'pc',x:walks?edge+squares+1+Number(miss==='far'):x,y:row0,zFt:0,level:higher?origin.level+1:origin.level,currentHp:5000,maxHp:5000,saves,actionsRemaining:3,
   ...(miss==='blind'||miss==='deaf'?{conditions:[{name:miss==='blind'?'Blinded':'Deafened'}]}:{}),...(miss==='undead'?{traits:['undead']}:miss==='kin'?{traits:[expect.spares!]}:{})} as unknown as Partial<Combatant>);
  // Someone out of reach, whose turn comes before the target's.
  const ally=person({id:'ally',name:'Ally',side:'enemy',x:88,y:row0,zFt:0,currentHp:5000,maxHp:5000,saves});
  const people=moment==='end'?[target,origin,ally]:[origin,ally,target];
  const strike=(owner:string,now:number)=>({encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:owner,nowSeconds:now});
  const pass=(state:readonly Combatant[],owner:string,start=600)=>{
   const snapshot=initialCombatantSnapshot([...state]),r=executeEndTurn(snapshot,endTurnRequest('end-'+trial,owner),{turnOwnerId:owner,round:1,encounterId:encounter.id,encounterStartSeconds:start,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources:[],darknessZones:[]}},0,fixed);
   if(r.status!=='completed')throw Error('the turn did not end: '+show(r.status==='rejected'?r.issues.map(i=>i.message):r.status));
   return {state:r.snapshot.state,events:r.receipt.events,changes:r.receipt.changes};
  };
  const walk=(state:readonly Combatant[],now=600)=>{
   const a=state.find(c=>c.id==='target')!,to=a.x-1,snapshot=initialCombatantSnapshot([...state]);
   const geometry={encounter,tileMap,nowSeconds:now,strike:strike('target',now),movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:'target'}} as unknown as GroundGeometry;
   const r=dispatchCombatAction(snapshot,moveRequest('walk-'+trial,'target','stride',to,row0,[a.x+','+row0,to+','+row0]),0,geometry,fixed),done=r.route.route==='resolver'?r.route.result:undefined;
   if(!done||done.status!=='completed'&&done.status!=='disrupted')throw Error('the walk was refused: '+show(done?.status==='rejected'?done.issues.map(i=>i.message):r.route));
   return {state:r.snapshot.state,events:done.receipt!.events,changes:done.receipt!.changes};
  };
  const go=(state:readonly Combatant[],now=600)=>walks?walk(state,now):pass(state,moment==='end'?'target':'ally',now);
  const saved=(events:ReturnType<typeof go>['events'],who='target')=>events.find(e=>e.type==='check.degree'&&e.targetIds[0]===who&&e.data.aura===entry.sourceId);
  try{
   ran++;
   const run=go(people),hit=saved(run.events),after=run.state.find(c=>c.id==='target')!,meets=!miss&&!(friend&&expect.enemiesOnly)&&(expect.on.includes(moment)||entryOnly&&!friend);
   if(saved(run.events,'ally'))throw Error('it acted out of its reach');
   if(!!hit!==meets)throw Error(hit?'it acted when its text does not':'it did not act');
   if(!hit){if(after.currentHp!==5000)throw Error('it hurt a creature it does not reach');continue;}
   const degree=Math.min(3,degreeOf(natural,natural+bonus,expect.dc)+(traits.includes('incapacitation')&&higher?1:0));
   if(hit.data.degree!==names[degree]||hit.data.dc!==expect.dc)throw Error('save degree '+hit.data.degree+' against '+hit.data.dc+', by the rules '+names[degree]);
   seen.add(degree);
   const table=expect.degrees[degree],total=expect.damage[0].reduce((n,p)=>n+p.flat+p.dice.reduce((m,[count,sides])=>m+count*rolled(sides),0),0),dealt=table.half===1&&total?Math.max(1,Math.floor(total/2)):total*table.half/2;
   if(!table.conditions.Drained&&5000-after.currentHp!==dealt)throw Error(names[degree]+' cost '+(5000-after.currentHp)+' HP, published '+dealt);
   // Stunned is spent as the turn begins, so there only the event shows it. On
   // its own turn it first takes the actions left.
   const wanted=Object.entries(table.conditions).filter(([n])=>!(n==='Stunned'&&moment!=='end')).map(([n,v])=>[n,v==='/9'?'/'+rolled(4):v]).sort();
   const got=after.conditions.filter(c=>!(c.name==='Stunned'&&moment!=='end')).map(c=>[c.name,(c.value??'')+'/'+(c.durationRounds??'')]).sort();
   if(show(got)!==show(wanted))throw Error(names[degree]+' gave '+show(got)+', published '+show(wanted));
   const stunned=Number(table.conditions.Stunned?.split('/')[0]??0);
   if(walks&&stunned&&(after.conditions.find(c=>c.name==='Stunned')?.value??0)+2-after.actionsRemaining!==stunned)throw Error('Stunned left it '+after.actionsRemaining+' actions');
   if(table.conditions.Stunned&&moment==='start'&&!String(hit.data.gained).includes('Stunned'))throw Error('it did not stun');
   const start=walks?target.x-1:target.x,moved=5*Math.max(Math.abs(after.x-start),Math.abs(after.y-row0)),far=Math.abs(table.moved??0);
   if(moved!==far&&!(far&&after.x===edge+1)||moved&&after.x<start!==table.moved!<0)throw Error(names[degree]+' moved it '+moved+' feet, published '+(table.moved??0));
   if(expect.lingers&&degree<2){
    const at=(c:Combatant,feet:number)=>reconcileReachBoundConditions([origin,{...c,x:edge+feet/5}]).find(c=>c.id==='target')!.conditions.map(c=>c.name+'/'+(c.durationRounds??'')).join(),rounds=expect.lingers[degree];
    if(at(after,expect.feet)!=='Encumbered/'||at(after,expect.feet+5)!==(rounds?'Encumbered/'+rounds:''))throw Error('inside '+at(after,expect.feet)+', outside '+at(after,expect.feet+5));
    const laden=saved(go([origin,{...target,conditions:[{name:'Encumbered'}]},...run.state.filter(c=>!['target',origin.id].includes(c.id))] as Combatant[],600).events)?.data;
    if(laden&&!String(laden.gained).includes(expect.worse!))throw Error('an encumbered creature is not '+expect.worse+': '+laden.gained);
   }
   if(expect.lured&&degree<2){
    const ended=planHostileConditionExpiry([origin,after],'attack',origin.id,['target'],{id:'x',kind:'creature',name:'x'}).reduce<Combatant[]>((s,c)=>applyHostileConditionExpiry(s,c),[origin,after]).find(c=>c.id==='target')!;
    if(ended.conditions.length||recoverApproachGrants([origin,after],'target',()=>20,()=>{throw Error('it may save again');}).find(c=>c.id==='target')!.conditions.length!==2)throw Error('its attack leaves '+show(ended.conditions.map(c=>c.name)));
    if(!activeApproachSource([origin,{...after,actionsRemaining:3,x:edge+4}],'target'))throw Error('it need not come closer');
   }
   // The next meeting, just before and just after any immunity ends.
   const again=(seconds:number)=>!!saved(go(run.state.map(c=>c.id==='target'?{...after,x:target.x,y:target.y,actionsRemaining:3,conditions:[]}:c),seconds).events);
   if(!(entryOnly&&!walks)){
    const immune=expect.immuneSeconds!==undefined&&expect.immuneAfter.includes(degree),until=600+(expect.immuneSeconds??0);
    if(immune&&(again(until-1)||!again(until)))throw Error('its immunity does not last '+expect.immuneSeconds+' seconds');
    if(!immune&&!again(606))throw Error('the target became immune');
   }else if(again(600+(expect.immuneSeconds??0)))throw Error('a creature that stayed met it twice');
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:failures.length||seen.size===4?[]:['not every degree of success was reached'],failures};
}
