// Headless execution of compiled snares (slice 2.2). A crafter sets one on the
// board, a creature walks into it, and everything that follows is compared with
// a second reading of the pinned text that shares nothing with the compiler.
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {compiledSnareStock} from '../src/lib/rules/effects/compiledSnares';
import {disarmSnareRequest,SET_SNARE,SET_SNARE_FAST,snareSetAction,validateSnareHistory} from '../src/lib/rules/integration/snares';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {person,type ReactionResult} from './fuzz-reaction-entries';

const degrees=['Critical Success','Success','Failure','Critical Failure'] as const;
const names=['Sickened','Off-Guard','Clumsy','Dazzled','Blinded','Stunned','Confused','Prone','Deafened','Immobilized'];
interface Degree {times:number;conditions:Record<string,string>;persistent:string[];speed?:string;escape?:number}
export interface PublishedSnare {save:'fortitude'|'reflex'|'will';dc:number;feet:number;next:boolean;small:boolean;dice:[number,number][];type?:string;degrees:Degree[]}
/** What the pinned text says, in table form. */
export function publishedSnare(doc:SourceDoc):PublishedSnare|undefined{
 const text=String(doc.system.description.value).replace(/@UUID\[[^\]]*\.(?:Effect: )?([^\].]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).replace(/[–−]/g,'-');
 const check=/@Check\[(fortitude|reflex|will)([^\]]*)\]/.exec(text),dc=/dc:(\d+)/.exec(check?.[2]??'');
 if(!check||!dc)return;
 const basic=/\|basic/.test(check[2]),intro=text.split('<strong>')[0],area=/@Template\[emanation\|distance:(\d+)/.exec(text);
 const rolls=(s:string,persistent:boolean)=>[...s.matchAll(/@Damage\[((?:[^[\]]|\[[^\]]*\])*)\]/g)].flatMap(m=>[...m[1].matchAll(/(\w+)\[([^\]]*)\]/g)]).filter(m=>/persistent|bleed/.test(m[2])===persistent);
 const base=rolls(intro,false);
 // A trip snare's only damage is in its own critical failure.
 const late=base.length?[]:rolls(text,false),used=base.length?base:late;
 const lasting=(s:string)=>{const m=/^[^.,]*?(?:for (?:(\d+) (round|minute)s?)|until the (start|end) of (?:its|their) next turn|until it (?:successfully )?(?:\[\[|Escapes))/.exec(s);
  return !m?'':m[3]?m[3]:m[1]?String(Number(m[1])*(m[2]==='minute'?10:1)):'escape';};
 const list=degrees.map((name,i):Degree=>{
  const block=new RegExp('<strong>'+name+'</strong>(.*?)</p>','s').exec(text)?.[1]??'';
  const failing=i===3?/On a critical failure,(.*?)<\/p>/s.exec(text)?.[1]??'':'',said=(block+failing).replace(/@Check\[[^\]]*\]/g,'');
  const conditions=Object.fromEntries(names.flatMap(n=>{const m=new RegExp('\\b'+n+'\\b(?: (\\d))?','i').exec(said);return m?[[n,(m[1]??'')+'/'+lasting(said.slice(m.index))]]:[];}));
  const speed=/-(\d+)[- ]f(?:oo|ee)t/.exec(said)?.[1];
  return {times:basic?[0,.5,1,2][i]:/half damage/.test(said)?.5:/full damage/.test(said)?1:/double damage/.test(said)||false?2:late.length&&rolls(said,false).length?1:0,
   conditions,persistent:rolls(said,true).map(m=>m[1]+' '+(m[2].split(',').find(t=>t!=='persistent')??'')),
   ...(speed?{speed:speed+' '+/-foot (status|circumstance) penalty/.exec(text)?.[1]}:{}),...(speed||conditions.Immobilized?{escape:Number(/dc=(\d+)/.exec(text)?.[1])}:{})};
 });
 return {save:check[1] as PublishedSnare['save'],dc:Number(dc[1]),feet:Number(area?.[1]??0),next:/moves adjacent to it/.test(text),small:/Medium or smaller creature/.test(text),
  dice:used.map(m=>{const d=/^(\d+)d(\d+)$/.exec(m[1])!;return [Number(d[1]),Number(d[2])];}),type:used[0]?.[2],degrees:list};
}
const feats=['Quick Snares','Snarecrafter Dedication','Snare Genius','Lightning Snares'];
const why=(route:ReturnType<typeof dispatchCombatAction>['route'])=>JSON.stringify(route.route==='resolver'?route.result.status==='rejected'?route.result.issues.map(i=>i.message):route.result.status:route).slice(0,200);
const away=(c:{x:number;y:number},p:{x:number;y:number})=>{const a=Math.abs(c.x-p.x),b=Math.abs(c.y-p.y);return 5*(Math.max(a,b)+Math.floor(Math.min(a,b)/2));};

/** `expect` differs from the pinned text only in the harness's own tests. */
export function checkSnareEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,expect?:PublishedSnare):ReactionResult{
 const pinned=expect??publishedSnare(doc),stock=compiledSnareStock(lookupEquipment(entry.sourceId),'snare',1);
 const result={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 if(!pinned)return {...result,gaps:['no headless harness for this snare shape']};
 if(!stock)return {...result,gaps:['item has no live stock']};
 const seen=new Set<string>(),need=['refused: no feat','refused: spent','refused: far','refused: occupied','refused: actions','refused: off turn','disarmed','tiny','flying','higher DC',...degrees,...(pinned.feet?['bystander','out of area']:[]),...(pinned.small?['too large']:[])];
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),pick=<T,>(...list:T[])=>list[roll(list.length)];
  const encounter={id:'fuzz',name:'Fuzz',gridWidth:16,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap:GroundGeometry['tileMap']=new Map();
  const geometry=(turnOwnerId:string)=>({encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId,nowSeconds:0},movementConsequences:{turnOwnerId,encounterLevel:4}}) as unknown as GroundGeometry;
  // Mostly a legal attempt; each refusal is tried on its own.
  const wrong=roll(4)?'':pick('no feat','spent','far','occupied','actions','off turn'),feat=pick(...feats),fast=feat==='Lightning Snares',classDC=pick(10,60);
  const at={x:8,y:5},crafter=person({id:'crafter',side:'pc',x:2,y:5,level:10,classDC,feats:wrong==='no feat'?[]:[{level:1,name:feat}],actionsRemaining:wrong==='actions'?(fast?0:2):3,consumables:[{...stock,usedThisSession:wrong==='spent'?1:0}]} as unknown as Partial<Combatant>);
  crafter.x=wrong==='far'?6:7;
  const size=pick<NonNullable<Combatant['size']>>('Small','Medium','Medium','Large','Tiny'),flies=roll(8)===0,bonus=pick(pinned.dc-30,pinned.dc-20,pinned.dc-11,pinned.dc-2,pinned.dc+5);
  const saves={fortitude:bonus,reflex:bonus,will:bonus};
  const foe=person({id:'foe',side:'enemy',size,x:12,y:5,saves,speedFt:40,...(flies?{alternateSpeeds:{fly:40}}:{})});
  // One creature close by and one farther off show who an area reaches.
  const near=person({id:'near',side:'enemy',x:9,y:7,saves}),far=person({id:'distant',side:'pc',x:8,y:11,saves}),block=person({id:'block',side:'pc',x:8,y:5});
  const label=entry.sourceId+' #'+trial+' '+[wrong,feat,size,flies&&'flying','save '+bonus].filter(Boolean).join(', ');
  try{
   result.trials++;
   const start=[crafter,foe,near,far,...(wrong==='occupied'?[block]:[])];
   const request={id:'set-'+trial,actorId:'crafter',actionId:snareSetAction(crafter)??SET_SNARE,targetIds:[],choices:{itemId:'snare',...at}};
   if(wrong!=='no feat'&&(request.actionId===SET_SNARE_FAST)!==fast)throw Error('sets with the wrong action');
   const set=dispatchCombatAction(initialCombatantSnapshot(start),request,0,geometry(wrong==='off turn'?'foe':'crafter'),random);
   const done=set.route.route==='resolver'&&set.route.result.status==='completed';
   if(done===!!wrong)throw Error(wrong?'was allowed: '+wrong:'was refused: '+why(set.route));
   if(wrong){if(JSON.stringify(set.snapshot.state)!==JSON.stringify(start))throw Error('a refused attempt changed something');seen.add('refused: '+wrong);continue;}
   let snapshot=JSON.parse(JSON.stringify(set.snapshot)) as typeof set.snapshot;
   const owner=snapshot.state.find(c=>c.id==='crafter')!,placed=owner.snares?.[0];
   if(!placed||owner.snares!.length!==1||placed.x!==at.x||placed.y!==at.y||owner.actionsRemaining!==(fast?2:0)||owner.consumables![0].usedThisSession!==1)throw Error('was not set for its published cost');
   const dc=feat==='Snarecrafter Dedication'?Math.max(pinned.dc,classDC):pinned.dc;
   if(placed.dc!==dc)throw Error('has DC '+placed.dc+', published '+dc);
   if(dc!==pinned.dc)seen.add('higher DC');
   validateSnareHistory(snapshot.state,snapshot.receipts);
   if(fast&&roll(4)===0){
    const off=dispatchCombatAction(snapshot,disarmSnareRequest('off-'+trial,'crafter',placed.id),snapshot.revision,geometry('crafter'),random);
    if(off.route.route!=='resolver'||off.route.result.status!=='completed'||off.snapshot.state.some(c=>c.snares)||off.snapshot.state[0].actionsRemaining!==1)throw Error('its maker could not disarm it');
    seen.add('disarmed');continue;
   }
   const rank=['Tiny','Small','Medium','Large'].indexOf(size),springs=rank>0&&!flies&&!(pinned.small&&rank>2),stop=pinned.next?9:8;
   const path=[12,11,10,9,8].filter(x=>x>=stop).map(x=>x+',5');
   const before=snapshot.state,walk=dispatchCombatAction(snapshot,moveRequest('walk-'+trial,'foe',flies?'fly':'stride',stop,5,path),snapshot.revision,geometry('foe'),random);
   // A creature that falls, is stunned or is held where it sprang the snare stops there.
   const ended=walk.route.route==='resolver'?walk.route.result.status:'',stopped=walk.snapshot.state.find(c=>c.id==='foe')!,halted=stopped.actionsRemaining<2||stopped.conditions.some(c=>['Prone','Stunned','Immobilized'].includes(c.name));
   if(ended!=='completed'&&!(ended==='disrupted'&&springs&&halted))throw Error('the walk was refused: '+why(walk.route));
   snapshot=walk.snapshot;
   const receipt=snapshot.receipts.at(-1)!,sprung=receipt.changes.filter(c=>c.type==='snare.sprung');
   if(sprung.length!==(springs?1:0)||!!snapshot.state.find(c=>c.id==='crafter')!.snares!==!springs)throw Error(springs?'did not spring':'sprang on a creature it cannot catch');
   if(!springs){seen.add(rank===0?'tiny':flies?'flying':'too large');continue;}
   validateSnareHistory(snapshot.state,snapshot.receipts);
   result.accepted++;
   const dice=(sprung[0].data.dice as unknown as {sides:number;value:number}[]).slice(),damage=pinned.dice.flatMap(([n,sides])=>Array.from({length:n},()=>{const d=dice.shift();if(d?.sides!==sides)throw Error('rolled the wrong damage dice');return d.value;})).reduce((a,b)=>a+b,0);
   const moved=snapshot.state.find(c=>c.id==='foe')!;
   for(const was of before){
    const now=snapshot.state.find(c=>c.id===was.id)!,inside=pinned.feet?away(was.id==='foe'?moved:was,at)<=pinned.feet:was.id==='foe';
    if(was.id==='near')seen.add(inside?'bystander':'out of area');if(was.id==='distant'&&!inside)seen.add('out of area');
    if(!inside){if(now.currentHp!==was.currentHp||now.conditions.length!==was.conditions.length)throw Error('reached '+was.id);continue;}
    const d20=dice.shift();
    if(d20?.sides!==20)throw Error(was.id+' did not save');
    const total=d20.value+was.saves[pinned.save],step=total>=dc+10?0:total>=dc?1:total<=dc-10?3:2,degree=Math.max(0,Math.min(3,step-(d20.value===20?1:0)+(d20.value===1?1:0))),say=pinned.degrees[degree];
    if(was.id==='foe')seen.add(degrees[degree]);
    const lost=say.times?Math.max(1,Math.floor(damage*say.times)):0,who=was.id+' ('+degrees[degree]+') ';
    if(was.currentHp-now.currentHp!==lost)throw Error(who+'lost '+(was.currentHp-now.currentHp)+' Hit Points, published '+lost);
    const persistent=now.conditions.filter(c=>c.name==='Persistent Damage').map(c=>c.damageFormula+' '+c.damageType).sort().join();
    if(persistent!==[...say.persistent].sort().join())throw Error(who+'has persistent damage '+persistent);
    const slow=now.conditions.find(c=>c.name==='Escape-bound Speed Penalty');
    if((slow?-slow.conditionSpeedPenaltyFt!+' '+(slow.speedPenaltyType??'circumstance'):undefined)!==say.speed||slow&&(slow.durationRounds!==10||slow.spellDC!==say.escape))throw Error(who+'has Speed penalty '+JSON.stringify(slow));
    for(const name of names){
     const has=now.conditions.find(c=>c.name===name),[value,lasts]=(say.conditions[name]??'').split('/');
     // Stunned on its own turn takes the two actions it has left first.
     if(name==='Stunned'&&was.id==='foe'){if((has?.value??0)+2-now.actionsRemaining!==Number(value||0))throw Error(who+'is Stunned '+(has?.value??0)+' with '+now.actionsRemaining+' actions');continue;}
     if(!!has!==(say.conditions[name]!==undefined))throw Error(who+(has?'has ':'lacks ')+name);
     if(!has)continue;
     if(value&&has.value!==Number(value))throw Error(who+name+' is '+has.value);
     // On its own turn, "its next turn" is a turn later. Dazzled follows Blinded.
     const own=was.id==='foe',rounds=lasts==='end'?(own?2:1):lasts==='start'?1:lasts==='escape'||!lasts?undefined:Number(lasts)+(name==='Dazzled'&&say.conditions.Blinded?1:0);
     if((has.durationRounds!==rounds||(lasts==='end'||lasts==='start'?has.expiresOnId!==was.id||has.expiresAt!==lasts:rounds!==undefined&&(has.expiresOnId!=='crafter'||has.expiresAt!=='start'))))throw Error(who+name+' lasts '+JSON.stringify(has));
     if(name==='Immobilized'&&(!has.escapeBound||has.spellDC!==say.escape))throw Error(who+'cannot Escape');
     if(name==='Sickened'&&has.spellDC!==dc)throw Error(who+'cannot retch against the snare');
    }
    if(now.conditions.some(c=>![...names,'Persistent Damage','Escape-bound Speed Penalty','Flying'].includes(c.name)))throw Error(who+'has '+now.conditions.map(c=>c.name));
   }
   if(dice.length)throw Error('rolled '+dice.length+' dice too many');
  }catch(error){result.failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 if(!result.failures.length)result.gaps=need.filter(n=>!seen.has(n)).map(n=>'not exercised: '+n);
 return result;
}
