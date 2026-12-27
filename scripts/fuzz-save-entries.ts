// Headless execution of compiled save activities (slice 3.3). The real creature
// uses its own ability on real recipients through the native route. Every
// expectation is read again from the source document, by a reader that shares
// nothing with scripts/extract-prose-ir.mjs. One die value is fixed per trial,
// so each roll, and with it the exact damage and recharge, is known beforehand.
import {settleRetch} from '../src/lib/rules/integration/conditionRecoveryActions';
import {planExpelWater,waterInLungs,drowningGrant} from '../src/lib/rules/integration/waterInLungs';
import {reconcileAquaticBreath,settleAquaticBreathTurn} from '../src/lib/rules/integration/aquaticBreath';
import {combatActionRestrictions} from '../src/lib/rules/integration/combatConditionProjection';
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {bindPublishedMonsterSave,PUBLISHED_MONSTER_SAVE_PREFIX} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {monsterHold,reviewedGrabWeapon} from '../src/lib/rules/integration/monsterGrab';
import {advanceCombatTerrain,temporaryTerrainMovementKeys,terrainConcealmentZones,validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {reviewedSaveAbilityRequest} from '../src/lib/rules/integration/reviewedSaveAbility';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {person,type ReactionResult} from './fuzz-reaction-entries';

type Wait={rounds:number}|{sides:number}|{per:'round'|'day';times:number};
type Packets=readonly {dice:readonly (readonly [number,number])[];flat:number;type:string}[];
export interface PublishedSave {
 /** What a failure adds for creatures with this trait. */
 /** What a failure does lasts until an Escape against this DC. */
 escapeDC?:number;
 /** Water in the lungs of whoever cannot breathe it. */
 drowns?:true;
 sacred?:{trait:string;conditions:Readonly<Record<string,string>>};
 save:'fortitude'|'reflex'|'will';dc:number;shape?:string;feet:number;range?:number;
 /** One list of damage, or one for each action a troop may spend. */
 damage:readonly Packets[];
 /** Critical failure, failure, success, critical success. */
 degrees:readonly {half:number;conditions:Readonly<Record<string,string>>;persistent:readonly string[];moved?:number}[];
 wait?:Wait;immuneSeconds?:number;
 /** The degrees after which the creature is immune. */
 immuneAfter:readonly number[];
 enemiesOnly:boolean;
 /** Printed limits on who is affected, and the kind of creature spared. */
 living:boolean;grounded:boolean;spares?:string;
 /** The size of the area once a troop has two segments left. */
 smallerFeet?:number;
 /** Only creatures it is holding, and whether being restrained counts too. */
 held?:'grabbed'|'either';
 /** What stays in the area, for so many rounds or until it is ready again. */
 stays?:{hides:boolean;rounds?:number};
 /** Its venom or disease, for whoever fails. That one's course has its own check. */
 exposes?:string;/** Whatever the save's result. */exposesAll?:true;
}
const names=['Drained','Doomed','Frightened','Slowed','Stunned','Clumsy','Enfeebled','Sickened','Stupefied','Dazzled','Blinded','Deafened','Fatigued','Fleeing','Prone','Off-Guard','Immobilized','Confused','Paralyzed'];
const spans=/for (\d+) (round|minute)|until the start of (?!the target|the creature)the [\w -]+['’]s next turn/;
const lasting=(text:string)=>{const m=spans.exec(text);return !m?undefined:m[1]?Number(m[1])*(m[2]==='minute'?10:1):1;};
/** "Frightened 3 and fleeing for 1 round": fear fades by itself, so the time is the other's. */
const fades=/^frightened \d and [a-z]+ for /i;
/** Name to "value/rounds". A condition lasts for the first time named after it. */
const conditionsIn=(text:string,rounds?:number)=>Object.fromEntries(names.flatMap(n=>{const m=new RegExp('\\b'+n+'\\b(?: (\\d))?','i').exec(text);return m?[[n,(m[1]??'')+'/'+(rounds??(fades.test(text.slice(m.index))?undefined:lasting(text.slice(m.index)))??'')]]:[];}));
/** Feet moved, away from the creature or (negative) toward it. */
const movedIn=(text:string)=>{const m=/\b(push|pull)ed (?:back )?(\d+) feet/.exec(text);return m?Number(m[2])*(m[1]==='push'?1:-1):undefined;};
/** What the document's own markup says. */
/** A breath printed once for each tradition: Foundry's own default, in one sentence. */
function chosenTradition(doc:SourceDoc):string{
 const all=String(doc.system.description?.value),pick=(doc.system.rules as {key?:unknown;selection?:unknown}[]|undefined)?.find(r=>r.key==='RollOption')?.selection;
 if(!all.includes('is linked to one of the traditions of magic')||typeof pick!=='string')return all;
 const row=all.slice(all.toLowerCase().indexOf('<strong>'+pick+'</strong>')).split('</li>')[0],grab=(k:string)=>new RegExp('@'+k+'\\[(?:[^\\[\\]]|\\[[^\\]]*\\])*\\]').exec(row)![0];
 return '<p>Each creature in a '+grab('Template')+' takes '+grab('Damage')+' damage ('+grab('Check')+' save).</p>'+all.split('</p>').find(l=>l.includes("can't use"))+'</p>';
}
export function publishedSave(doc:SourceDoc):PublishedSave{
 const html=chosenTradition(doc).replace(/@UUID\[[^\]]*\.([A-Za-z-]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name);
 // Without the check's own tags, which repeat condition names.
 const words=(raw:string)=>raw.replace(/@Check\[[^\]]*\]/g,'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
 const text=html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
 const check=/@Check\[(?:type:)?(fortitude|reflex|will)([^\]]*)\]/.exec(text),dc=/dc:(\d+)/.exec(check?.[2]??''),basic=/\|basic\b/.test(check?.[2]??'');
 if(!check||!dc)throw Error('No published save');
 const drawn=/@Template\[(?:type:)?(\w+)\|distance:(\d+)/.exec(text),around=/(?:[Cc]reatures|[Ee]ach (?:enemy|creature)) within (\d+) feet/.exec(text);
 // Whoever is in its grip: one of them, or each of them.
 const squeezes=/Glossary\.Constrict\]/.test(text),needs=/Requirements (?:The|An?) [\w '’-]+? has (?:an?|at least one)? ?(?:living )?(?:creature )?Grabbed( or Restrained)?/.exec(text),held=squeezes||needs?.[1]?'either':needs?'grabbed':undefined;
 const template=squeezes||held&&/each of them/.test(text)?['','grip','0']:/swarm['’]s (?:space|area)|in its space, dealing/.test(text)?['','space','0']:drawn??(/at each enemy adjacent to the troop/.test(text)?['','emanation','5']:around?['','emanation',around[1]]:null);
 const packetsIn=(raw:string)=>[...raw.matchAll(/([\dd+ ]+)\)?\[([a-z, ]+)\]/g)].map(m=>({formula:m[1].replace(/ /g,''),types:m[2].split(',')}));
 // Bleed is persistent whether or not the text repeats it.
 const lingers=(p:{types:string[]})=>p.types.includes('persistent')||p.types.includes('bleed');
 const atOnce=(raw:string):Packets=>packetsIn(raw).filter(p=>!lingers(p)).map(p=>{const terms=p.formula.split('+');
  return {dice:terms.filter(t=>t.includes('d')).map(t=>t.split('d').map(Number) as [number,number]),flat:terms.filter(t=>!t.includes('d')).reduce((n,t)=>n+Number(t),0),type:p.types[0]};});
 // A troop's lines: a number of actions, then that many actions' damage.
 const costs=[...html.matchAll(/<p><span class="action-glyph">(\d)<\/span> (@Damage.*?)<\/p>/g)];
 if(costs.some((c,i)=>Number(c[1])!==i+1))throw Error('Action costs out of order');
 const damage=costs.length?costs.map(c=>atOnce(c[2])):[atOnce(text)];
 const persistent=packetsIn(text).filter(lingers).map(p=>p.formula+' '+p.types.find(t=>t!=='persistent'));
 const labels=['Critical Failure','Failure','Success','Critical Success'];
 const section=(label:string)=>new RegExp('<strong>'+label+'</strong>([\\s\\S]*?)(?=<strong>|$)').exec(html)?.[1];
 let degrees:PublishedSave['degrees'];
 if(section('Failure')!==undefined)degrees=labels.map(label=>{const failed=words(section('Failure')!),plain=words(section(label)??section(label.replace('Critical ','').replace(/^./,c=>c.toUpperCase()))!),s=/^ ?As failure, but for 1 minute/.test(plain)?failed.replace('1 round','1 minute'):plain,half=/half damage/.test(s)?1:/full damage/.test(s)?2:/double damage/.test(s)?4:0;return {half,conditions:conditionsIn(s),persistent:half?persistent.map(p=>p+['',' x0.5','','',' x2'][half]):[],...(movedIn(s)?{moved:movedIn(s)}:{})};});
 else{
  // The sentence about failing, or "must succeed ... or".
  const said=words(html).replace(/ become (\w+) for (\d+ rounds?)\. Creatures that critically fail become (\w+) for \2 instead\./,' become $1 ($3 on a critical failure) for $2.').split(/(?<=\.) /).find(s=>/\bfails?\b|^On a (?:critical )?failure/.test(s)||/must (?:each )?succeed|unless they succeed|to attempt a +save or become/.test(s))?.replace(/; those who critically succeed .*/,'')??'',onlyCritical=/critically fails?|^On a critical failure/.test(said);
  const worse=/\(([^()]*) on a critical failure\)/.exec(said)?.[1],plain=worse===undefined?said:said.replace(/\([^()]*critical failure\)/,'');
  const failure=conditionsIn(plain),far=movedIn(plain),farther=/^(?:or )?(\d+) feet$/.exec(worse??''),longer=worse===undefined?undefined:/^(?:or )?(\d+) (round|minute)s?$/.exec(worse);
  const critical=longer?Object.fromEntries(Object.entries(failure).map(([n,v])=>[n,v.split('/')[0]+'/'+Number(longer[1])*(longer[2]==='minute'?10:1)])):
   worse===undefined||farther?failure:(more=>Object.keys(more).some(n=>n in failure)?{...failure,...more}:more)(conditionsIn(worse,lasting(worse)??lasting(plain)));
  // Said of those who fail, or else part of the damage that the save halves.
  const onFailure=/persistent|bleed/.test(said),lingering=onFailure?persistent:[],scaled=(times:string)=>onFailure?[]:persistent.map(p=>p+times);
  const push=(feet:number|undefined)=>feet?{moved:feet}:{};
  degrees=[{half:basic?4:0,conditions:critical,persistent:[...lingering,...scaled(' x2')],...push(farther?Math.sign(far!)*Number(farther[1]):far)},
   {half:basic?2:0,conditions:onlyCritical?{}:failure,persistent:[...onlyCritical?[]:lingering,...scaled('')],...push(onlyCritical?undefined:far)},
   {half:basic?1:0,conditions:{},persistent:scaled(' x0.5')},{half:0,conditions:{},persistent:[]}];
 }
 const web=/the target becomes (\w+ \d) and can.t reduce its \w+ condition until it Escapes \(DC (\d+)\)/.exec(text);
 if(web)for(const d of degrees.slice(0,2))d.conditions={...d.conditions,...conditionsIn(web[1])};
 const kind=/(Holy|Unholy) creatures that fail this save are also (\w+ \d)/.exec(text);
 if(kind)for(const d of degrees.slice(0,2))d.conditions={};
 const again=/again for (\d+) (round|minute|hour)s?\b/.exec(text),die=/1d(\d+) #Recharge/.exec(text),lengths={round:1,minute:10,hour:600} as Record<string,number>;
 const max=doc.system.frequency?.max??({once:1,twice:2} as Record<string,number>)[/Frequency (once|twice) per/.exec(text)?.[1]??'']??1;
 const per=({PT1M:'minute',PT10M:'10 minutes',PT1H:'hour'} as Record<string,string>)[doc.system.frequency?.per]??doc.system.frequency?.per??/Frequency (?:once|twice) per (round|day|minute|10 minutes|hour)/.exec(text)?.[1];
 const wait:Wait|undefined=die?{sides:Number(die[1])}:again?{rounds:Number(again[1])*lengths[again[2]]}:per==='round'||per==='day'?{per,times:max}:per?{rounds:per==='10 minutes'?100:lengths[per]}:undefined;
 const immune=/temporarily immune[^.]*? for (\d+) (minute|hour)/.exec(text),range=/(?:within|up to|range of) (\d+) feet/.exec(text);
 // Read where it stands: under one degree, after a named result, or for all.
 const under=labels.findIndex(l=>/temporarily immune/.test(section(l)??'')),immuneAfter=!immune?[]:under>=0?[under]:/critically succeed are temporarily immune/.test(text)?[3]:/On a success, a creature is temporarily immune/.test(text)?[2,3]:[0,1,2,3];
 const smoke=/(?:smoke remains|fills with black smoke) for (\d+) (round|minute)/.exec(text),during=/#Recharge[^,.]*, during which/.test(text);
 const stays=smoke&&/has the effects of mist/i.test(text)?{hides:true,rounds:Number(smoke[1])*lengths[smoke[2]]}:during?{hides:/conceal/i.test(text)}:undefined;
 const beside=/save\)?,? (?:and is exposed to|plus) ([^.]+)\./.exec(text)?.[1];
 const exposes=beside??/save or become \w+ and exposed to ([^.]+)\./.exec(text)?.[1]??/fails? (?:its|their|the|this)(?: Reflex)? save (?:is|are|also takes [^.]*? and is) (?:also )?exposed to ([^.]+)\./.exec(text)?.[1];
 const small=/segments, this area decreases to a @Template\[(?:type:)?\w+\|distance:(\d+)/.exec(text),spared=/\b[Nn]on-([a-z]+)\b(?= creature| within| in)/.exec(text);
 return {save:check[1] as PublishedSave['save'],dc:Number(dc[1]),...(template?{shape:template[1]}:{}),feet:Number(template?.[2]??0),...(range?{range:Number(range[1])}:held||/an adjacent creature/.test(text)?{range:5}:{}),damage,degrees,
  ...(wait?{wait}:{}),...(immune?{immuneSeconds:Number(immune[1])*(immune[2]==='hour'?3600:60)}:{}),immuneAfter,enemiesOnly:/\b(?:each enemy|enemies|enemy creatures)\b/i.test(text),
  living:/\bliving creature/.test(text),grounded:/\bcreatures? on the ground\b/.test(text),...(spared?{spares:spared[1]}:{}),...(small?{smallerFeet:Number(small[1])}:{}),...(held?{held}:{}),...(stays?{stays}:{}),...(kind?{sacred:{trait:kind[1].toLowerCase(),conditions:conditionsIn(kind[2])}}:{}),...(web?{escapeDC:Number(web[2])}:{}),...(/fill the lungs of (?:a creature|all creatures)\b[^.]*can.t breathe water/.test(text)?{drowns:true as const}:{}),...(exposes?{exposes}:{}),...(beside?{exposesAll:true as const}:{})};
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
 try{encounter.enemies=['origin','twin'].map(id=>instantiateCreature({compendiumId:root,id,spawnX:1,spawnY:20}));}catch{return {...none,gaps:['creature cannot be placed']};}
 const [placed,twin]=initializeCombatants([],encounter,[]).filter(c=>c.side==='enemy'),tileMap=buildTileMap([]);
 const origin={...placed,x:1,y:20,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],reactionAvailable:false} as Combatant;
 const at=(round:number,nowSeconds:number)=>({encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId:origin.id,nowSeconds,defensiveWindows:true,outcomeWindows:true}) as unknown as Parameters<typeof bindPublishedMonsterSave>[2];
 const limb=origin.weapons.find(w=>reviewedGrabWeapon(origin,w));
 const id=PUBLISHED_MONSTER_SAVE_PREFIX+root+'/'+(own[0]?.slug??doc.name.trim().toLowerCase().replace(/[\s_]+/g,'-'));
 const paid=(n:number)=>n>1?id+'@'+n:id;
 if(own.length!==1||expect.held&&!limb||expect.damage.some((_,i)=>!bindPublishedMonsterSave(origin,paid(i+1),at(1,600))))return {...none,gaps:['no live action plays these mechanics']};
 const traits:string[]=doc.system.traits?.value??[],least=Number(doc.system.actions.value),width=({large:2,huge:3,gargantuan:4} as Record<string,number>)[String(origin.size).toLowerCase()]??1;
 const edge=origin.x+width-1,burst=expect.shape==='burst',space=expect.shape==='space',grip=expect.shape==='grip',area=!!expect.shape,
  // Cones and lines leave from the middle of a large creature's side.
  row0=20+Math.floor(width/2),visual=area&&traits.includes('visual'),failures:string[]=[],seen=new Set<number>();
 // Creatures the text, or the effect's own sense, leaves out.
 const misses=[...(expect.drowns?['breathes water','needs no air','already drowning']:[]),...(visual?['blind']:[]),...(area&&traits.includes('auditory')?['deaf']:[]),...(expect.living?['undead','construct']:[]),...(expect.grounded?['flying']:[]),...(expect.spares?['kin']:[]),...(expect.held?['free','held by another']:[]),...(expect.held==='grabbed'?['restrained']:[])],kinTrait=!!expect.spares&&!!row.traits.includes(expect.spares);
 let ran=0,accepted=0;
 // Past the usual count only until every degree was seen, whatever the seed.
 for(let trial=0;trial<trials||seen.size<4&&trial<trials*6;trial++){
  const face=(trial*7)%20,fixed:RandomSource={next:()=>(face+0.5)/20},rolled=(sides:number)=>Math.floor((face+0.5)/20*sides)+1,natural=face+1;
  const wanted=trial%4,bonus=expect.dc+[-15,-5,5,15][wanted]-10-Math.floor(random.next()*3),higher=random.next()<0.3,miss=misses.length&&random.next()<0.3?misses[Math.floor(random.next()*misses.length)]:undefined,actions=1+Math.floor(random.next()*3);
  const weak=random.next()<0.3?(random.next()<0.5?'holy':'unholy'):undefined;
  // A troop may spend more; every cost is the same ability.
  const spend=expect.damage.length>1?1+trial%expect.damage.length:1,cost=least+spend-1;
  // Exactly at the lower threshold it still has three segments.
  const hurt=expect.smallerFeet?trial%3:0,hp=[origin.maxHp,Math.ceil(origin.maxHp/3),Math.ceil(origin.maxHp/3)-1][hurt],squares=(hurt===2?expect.smallerFeet!:expect.feet)/5;
  const far=expect.held?1:space?-Math.floor(random.next()*width):burst||!area?Math.max(1,Math.min(expect.range!/5,burst?squares+3:8)):1+Math.floor(random.next()*squares),late=random.next()<0.2&&!expect.held&&(space||expect.range!==undefined&&(burst||!area));
  const label=entry.sourceId+' #'+trial+' '+natural+(bonus<0?'':'+')+bonus;
  const x=edge+(late?space?1:expect.range!/5+(burst?squares:0)+1:far);
  const saves={fortitude:-50,reflex:-50,will:-50,[expect.save]:bonus} as Combatant['saves'];
  const kin=miss==='kin'&&!kinTrait?{...twin,x,y:row0,currentHp:5000,maxHp:5000}:undefined;
  // The hold its own Grab would leave.
  const hold=expect.held?[monsterHold(origin,limb!,miss==='restrained'||miss===undefined&&expect.held==='either'&&trial%5===4?'Restrained':'Grabbed')].map(c=>miss==='held by another'?{...c,sourceId:'ally',expiresOnId:'ally'}:c).filter(()=>miss!=='free'):[];
  const target=kin?{...kin,saves}:person({id:'target',name:'Target',side:'pc',x,y:row0,level:higher?origin.level+1:origin.level,currentHp:5000,maxHp:5000,saves,
   ...(weak?{weaknesses:[{type:weak,value:5}]}:{}),...(miss==='blind'||miss==='deaf'||miss==='flying'?{conditions:[{name:{blind:'Blinded',deaf:'Deafened',flying:'Flying'}[miss]}]}:{}),
   ...(hold.length?{conditions:hold}:{}),
   ...(expect.drowns?{aquaticBreathing:miss==='breathes water'?'water':miss==='needs no air'?'none':'air',playerAttributes:{con:3},...(miss==='already drowning'?{conditions:[drowningGrant('other','other',20,[],1)]}:{})}:{}),
   ...(miss==='undead'||miss==='construct'?{traits:[miss]}:miss==='kin'&&kinTrait?{traits:[expect.spares!]}:{})} as unknown as Partial<Combatant>);
  // Every other target has the trait that a failure adds something for, and some of those cannot be frightened.
  const sacred=!!expect.sacred&&trial%2===0,brave=sacred&&trial%8>=6;
  if(sacred)Object.assign(target,{traits:[...target.traits??[],expect.sacred!.trait],...(brave?{immunities:['fear']}:{})});
  // An ally of the creature beside the target, and a foe past the far edge.
  const ally=person({id:'ally',name:'Ally',side:'enemy',x,y:burst?row0-1:row0+1,level:origin.level,currentHp:5000,maxHp:5000,saves});
  const outside=person({id:'outside',name:'Outside',side:'pc',x:Math.min(69,(burst?x+squares+2:edge+(area?squares:expect.range!/5)+2)+(expect.degrees.some(d=>d.moved)?4:0)),y:row0,currentHp:5000,maxHp:5000,saves});
  const people=[{...origin,currentHp:hp,actionsRemaining:actions},target,...(late?[]:[ally]),outside];
  const request=(n:string,times:number)=>reviewedSaveAbilityRequest(n,origin.id,paid(times),!area?{kind:'direct',targetId:'target'}:space||grip||expect.shape==='emanation'?{kind:'area'}:{kind:'area',aim:{x,y:row0}});
  const use=(state:readonly Combatant[],round:number,now:number,n='use-'+trial,times=spend)=>{const r=routeNativeDamageRequest(initialCombatantSnapshot([...state]),request(n,times),at(round,now),fixed);
   return r?.route.kind==='native'&&r.route.result.status==='completed'?r.route.result:undefined;};
  try{
   ran++;
   const run=use(people,1,600);
   // Nobody it can affect may be left, and then it is not used at all.
   if(miss&&!run)continue;
   if(!!run!==(actions>=cost&&!late))throw Error(run?'an illegal use was allowed':'a legal use was refused');
   if(!run)continue;
   const state=run.snapshot.state,after=(who:string)=>state.find(c=>c.id===who)!,events=run.receipt.events;
   if(after(origin.id).actionsRemaining!==actions-cost)throw Error('action cost is wrong');
   const saved=(who:string)=>events.find(e=>e.type==='check.degree'&&e.targetIds[0]===who&&e.data.saveType===expect.save)?.data.degree;
   if(saved('outside')||after('outside').currentHp!==5000)throw Error('it reached a creature outside its area');
   if(['emanation','burst'].includes(expect.shape??'')&&(burst||squares>1&&far<squares)&&!!saved('ally')!==!expect.enemiesOnly)throw Error(saved('ally')?'it hit an ally':'it spared an ally');
   if(miss){if(saved(target.id)||after(target.id).currentHp!==5000||after(target.id).conditions.length>1)throw Error('it affected a creature it leaves out: '+miss);continue;}
   const degree=Math.min(3,degreeOf(natural,natural+bonus,expect.dc)+(traits.includes('incapacitation')&&higher?1:0));
   if(saved('target')!==degreeNames[degree])throw Error('save degree '+saved('target')+', by the rules '+degreeNames[degree]);
   seen.add(degree);
   const now=after('target'),base=expect.degrees[degree],table=sacred&&!brave&&degree<2?{...base,conditions:{...base.conditions,...expect.sacred!.conditions}}:base,amounts=expect.damage[spend-1].map(p=>p.flat+p.dice.reduce((n,[count,sides])=>n+count*rolled(sides),0));
   const total=amounts.reduce((n,a)=>n+a,0),dealt=table.half===1?Math.max(1,Math.floor(total/2)):total*table.half/2,extra=weak&&traits.includes(weak)&&dealt>0?5:0;
   // What the venom itself did is no part of this save.
   const carrier=now.conditions.find(c=>c.affliction),own=now.conditions.filter(c=>!c.afflictionGrant&&(!carrier||c.sourceId!==carrier.sourceId)),sick=events.filter(x=>x.type==='damage.after'&&x.actionId===carrier?.affliction?.sourceItemId).reduce((n,x)=>n+Number(x.data.hpLost),0);
   if(!!carrier!==(!!expect.exposes&&(degree<2||!!expect.exposesAll))||carrier&&lookupCreature(root)?.abilities.find(a=>a.name.toLowerCase()===expect.exposes)?.action!=='passive')throw Error(degreeNames[degree]+(carrier?' exposed it to '+carrier.affliction!.sourceItemId:' did not expose it to '+expect.exposes));
   const hpLost=5000-now.currentHp-sick;
   if(!table.conditions.Drained&&dealt+extra!==hpLost)throw Error(degreeNames[degree]+' cost '+hpLost+' HP, published '+dealt+(extra?' plus weakness':''));
   const got=Object.fromEntries(names.flatMap(n=>{const c=own.find(k=>k.name===n);return c?[[n,(c.value??'')+'/'+(c.durationRounds??'')]]:[];}));
   if(show(Object.entries(got).sort())!==show(Object.entries(table.conditions).sort()))throw Error(degreeNames[degree]+' gave '+show(got)+', published '+show(table.conditions));
   if(expect.escapeDC&&degree<2){
    const stuck=own.find(c=>c.name==='Immobilized')!,retch=(c:Combatant)=>settleRetch(c,20);
    if(stuck.spellDC!==expect.escapeDC||!stuck.escapeBound||retch({...now,saves:{fortitude:90,reflex:0,will:0}} as Combatant)!==null)throw Error('Escape DC '+stuck.spellDC+', or it can already Retch');
    if(retch({...now,saves:{fortitude:90,reflex:0,will:0},conditions:now.conditions.filter(c=>c!==stuck)} as Combatant)?.remaining!==0)throw Error('free of the web, it cannot Retch');
   }
   const water=own.find(c=>c.name==='Drowning');
   if(!!water!==(!!expect.drowns&&degree<2))throw Error(degreeNames[degree]+(water?' filled its lungs':' left its lungs clear'));
   if(water){
    const air=now.aquaticBreath?.remaining,out=now.conditions.some(c=>c.name==='Unconscious');
    if(water.spellDC!==expect.dc||out!==(degree===0)||air!==(degree?8:0))throw Error(degreeNames[degree]+' left it '+air+' rounds of air'+(out?', unconscious':''));
    if(degree){
     const mine=state.map(c=>c.id==='target'?{...c,actionsRemaining:2}:c),me=mine.find(c=>c.id==='target')!,breathe=(c:Combatant)=>reconcileAquaticBreath(c,tileMap);
     for(const [id,kind] of [['stride','move'],['strike','attack'],['demoralize','mental'],['reaction','']])if(!combatActionRestrictions(me,{id,traits:[kind]}).length)throw Error('drowning, it may still '+id);
     const higherBy=traits.includes('incapacitation')&&higher?1:0;
     for(const roll of [2,10,19]){
      const said=planExpelWater(mine,'target','target',roll,breathe),out=Math.min(3,degreeOf(roll,roll+bonus,expect.dc)+higherBy),one=said?.state.find(c=>c.id==='target');
      if(said?.degree!==degreeNames[out]||one?.actionsRemaining!==1||!one.conditions.some(c=>c.name==='Drowning')!==(out>=2)||!one.aquaticBreath!==(out>=2))throw Error('a '+roll+' to expel the water gave '+said?.degree);
     }
    }
    const still=settleAquaticBreathTurn(now,tileMap,sides=>Math.min(sides,natural)),next=degreeOf(natural,natural+bonus,20);
    if(degree?still.actor.aquaticBreath?.remaining!==7:next>=2?!!waterInLungs(still.actor)||still.actor.conditions.some(c=>c.name==='Unconscious'):!waterInLungs(still.actor)||still.actor.defeated!==(next===0))throw Error('its turn ended wrongly while drowning');
   }
   const burning=now.conditions.filter(c=>c.name==='Persistent Damage').map(c=>c.damageFormula+' '+c.damageType+(c.persistentMultiplier?' x'+c.persistentMultiplier:''));
   if(show(burning)!==show(table.persistent))throw Error(degreeNames[degree]+' left persistent '+show(burning)+', published '+show(table.persistent));
   const from=Math.abs(now.x-x),across=Math.abs(now.y-row0),went=5*(Math.max(from,across)+Math.floor(Math.min(from,across)/2)),toward=now.x<x;
   if(space?went:went!==Math.abs(table.moved??0)&&!(table.moved!<0&&now.x===edge+1)||went&&toward!==table.moved!<0)throw Error(degreeNames[degree]+' moved it '+went+(toward?' closer':'')+' feet, published '+(table.moved??0));
   // The area afterwards, seen the way sight and movement see it.
   const stands=(from:readonly Combatant[])=>({hidden:terrainConcealmentZones(from).flatMap(z=>z.concealCells??[]),slow:[...temporaryTerrainMovementKeys(from,encounter,tileMap)??[]]});
   const left=stands(state),spot=x+','+row0,beyond=after('outside').x+','+after('outside').y,filled=expect.stays?.hides?left.hidden:left.slow;
   if(left[expect.stays?.hides?'slow':'hidden'].length||!!expect.stays!==filled.includes(spot)||filled.includes(beyond))throw Error('what stays in the area is '+show(left));
   if(expect.stays){
    const rounds=expect.stays.rounds??rolled((expect.wait as {sides:number}).sides);
    // A saved fight accepts it as left by this very use.
    validateCombatTerrainHistory(state,run.snapshot.receipts,encounter);
    let later=[...state];
    for(let n=1;n<=rounds;n++){
     if(!stands(later)[expect.stays.hides?'hidden':'slow'].length)throw Error('the area cleared after '+(n-1)+' rounds, published '+rounds);
     later=advanceCombatTerrain(later,encounter,[{kind:'turn',actorId:origin.id,boundary:'end'},{kind:'turn',actorId:origin.id,boundary:'start'}]);
    }
    if(stands(later)[expect.stays.hides?'hidden':'slow'].length)throw Error('the area outlasted '+rounds+' rounds');
   }
   // The next use: refused until it is ready again, then allowed.
   const again=(round:number,seconds:number,keep=true,from=state)=>use(from.map(c=>c.id===origin.id?{...c,actionsRemaining:3,conditions:[],...(keep?{}:{abilityResources:undefined})}:c.id==='target'?{...c,x,y:row0,conditions:hold}:{...c,conditions:[]}),round,seconds,'again-'+trial+'-'+round+'-'+seconds+'-'+from.find(c=>c.id===origin.id)!.abilityResources?.entries[0]?.uses.length,spend%expect.damage.length+1);
   const w=expect.wait;
   if(w&&'per' in w){
    // As many more uses as the text allows, at the same moment.
    let last=run;
    for(let n=1;n<w.times;n++){const more=again(1,600,true,last.snapshot.state);if(!more)throw Error('it was used '+n+' times, published '+w.times);last=more;}
    if(again(1,600,true,last.snapshot.state))throw Error('it was used more than '+w.times+' times');
    if(w.per==='day'&&(again(1,600+86399,true,last.snapshot.state)||!again(1,600+86400,true,last.snapshot.state)))throw Error('it does not come back after a day');
   }
   const ready=!w?1:'per' in w?w.per==='round'?2:undefined:1+('sides' in w?rolled(w.sides):w.rounds);
   if(ready!==undefined){
    if(ready>1&&again(ready-1,606))throw Error('it was ready before round '+ready);
    if(!again(ready,606))throw Error('it was not ready in round '+ready);
   }
   if(expect.immuneSeconds!==undefined){
    const tried=(seconds:number)=>again(1,seconds,false)?.receipt.events.some(e=>e.type==='check.degree'&&e.targetIds[0]==='target');
    if(tried(600+expect.immuneSeconds-1)!==!expect.immuneAfter.includes(degree))throw Error(expect.immuneAfter.includes(degree)?'the target was not temporarily immune':'the target became immune');
    if(tried(600+expect.immuneSeconds)!==true)throw Error('the immunity outlasted '+expect.immuneSeconds+' seconds');
   }
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:failures.length||seen.size===4?[]:['not every degree of success was reached'],failures};
}
