// Headless execution of compiled snares (slice 2.2). A crafter sets one on the
// board, a creature walks into it, and everything that follows is compared with
// a second reading of the pinned text that shares nothing with the compiler.
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {compiledSnareStock,snareChoices,compiledSnare} from '../src/lib/rules/effects/compiledSnares';
import {compiledBomb} from '../src/lib/rules/effects/compiledBombs';
import {checkPlainSnare,plainSnare} from './fuzz-snare-forms';
import {disarmSnareRequest,SET_SNARE,SET_SNARE_FAST,snareSetAction,validateSnareHistory} from '../src/lib/rules/integration/snares';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {person,type ReactionResult} from './fuzz-reaction-entries';

const degrees=['Critical Success','Success','Failure','Critical Failure'] as const;
const names=['Sickened','Off-Guard','Clumsy','Dazzled','Blinded','Stunned','Confused','Prone','Deafened','Immobilized','Restrained'];
interface Degree {times:number;conditions:Record<string,string>;persistent:string[];speed?:string;escape?:number;
 /** Later forms: a push, worse attacks, powder, a slower Speed until healed, worse saves, Clumsy while it burns. */
 push?:number;attack?:string;powder?:number;slow?:number;saves?:string;tied?:number;bomb?:true}
export interface PublishedSnare {save:'fortitude'|'reflex'|'will';dc:number;feet:number;next:boolean;small:boolean;dice:[number,number][];type?:string;degrees:Degree[];
 /** A trait it waits for, a 10-foot square, how it is aimed, its two forms, bombs inside, the area behind the creature, and whether it goes on. */
 needs?:string;wide?:true;aim?:'direction'|'corner';forms?:Record<string,string>;bombs?:true;back?:['line'|'cone',number];again?:true;/** Primed by anyone, for two actions. */mine?:true}
/** What the pinned text says, in table form. */
export function publishedSnare(doc:SourceDoc):PublishedSnare|undefined{
 const text=String(doc.system.description.value).replace(/@UUID\[[^\]]*\.(?:Effect: )?([^\].]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).replace(/[–−]/g,'-');
 const check=/@Check\[(fortitude|reflex|will)([^\]]*)\]/.exec(text),dc=/dc:(\d+)/.exec(check?.[2]??'');
 if(!check||!dc)return;
 const basic=/\|basic/.test(check[2]),intro=(/priming it to explode/.test(text)?text.replace(/^.*?<hr \/>/s,""):text).split("<strong>")[0],area=/@Template\[(?:type:)?emanation\|distance:(\d+)/.exec(text);
 const rolls=(s:string,persistent:boolean)=>[...s.matchAll(/@Damage\[((?:[^[\]]|\[[^\]]*\])*)\]/g)].flatMap(m=>[...m[1].matchAll(/(\w+)\[([^\]]*)\]/g)]).filter(m=>/persistent|bleed/.test(m[2])===persistent);
 const forms=/If you choose (\w+), .*?\[(\w+)\]\] damage; if you choose (\w+), it deals .*?\[(\w+)\]\]/.exec(intro),every=rolls(intro,false),base=forms?every.slice(0,1):every,lastingBase=rolls(intro,true);
 const back=/@Template\[type:(line|cone)\|distance:(\d+)\]/.exec(intro),needs=/an? (incorporeal) creature enters|with the (spirit) trait/.exec(intro);
 // A trip snare's only damage is in its own critical failure.
 const late=base.length?[]:rolls(text,false),used=base.length?base:late;
 const lasting=(s:string)=>{const m=/^[^.,]*?(?:for (?:(\d+) (round|minute)s?)|until the (start|end) of (?:its|their) next turn|until it (?:successfully )?(?:\[\[|Escapes)|(while) it remains)/.exec(s);
  return !m?'':m[4]?'escape':m[3]?m[3]:m[1]?String(Number(m[1])*(m[2]==='minute'?10:1)):'escape';};
 const list=degrees.map((name,i):Degree=>{
  const each=(n:number):string=>{
   const own=new RegExp('<strong>'+degrees[n]+'</strong>(.*?)</p>','s').exec(text)?.[1]??'';
   return /^ As failure/.test(own)?each(n-1).replace('full damage','double damage')+own:own;
  };
  const block=new RegExp('<strong>'+name+'</strong>(.*?)</p>','s').exec(text)?.[1]?.startsWith(' As failure')?each(i):new RegExp('<strong>'+name+'</strong>(.*?)</p>','s').exec(text)?.[1]??'';
  const either=/or become (Immobilized) for (1 round)/.exec(intro)&&i>1?' the creature is Immobilized for 1 '+(i===2?'round':'minute')+' ':'';
  const failing=either||i===3?/On a critical failure,(.*?)<\/p>/s.exec(text)?.[1]??'':'',said=(block+failing).replace(/@Check\[[^\]]*\]/g,'').replace(/\(such as.*?\)/,'').replace(/(immobilized) for 1 round, then/i,'$1 for 1 round then');
  const conditions=Object.fromEntries(names.flatMap(n=>{const m=new RegExp('\\b'+n+'\\b(?: (\\d))?','i').exec(said);return m?[[n,(m[1]??'')+'/'+(n==='Prone'?'':lasting(said.slice(m.index)))]]:[];}));
  const n=(pattern:RegExp)=>{const m=pattern.exec(said)?.[1];return m===undefined?undefined:Number(m);};
  const slow=n(/-(\d+)-foot status penalty to its Speed until it recovers/),speed=slow?undefined:/-(\d+)[- ]f(?:oo|ee)t/.exec(said)?.[1],attack=/-(\d) (status) penalty to attack rolls for (1 round|1 minute)/.exec(said),tied=n(/clumsy (\d) for as long as it takes this persistent damage/i);
  if(tied)delete conditions.Clumsy;
  // Naming a condition to say how an invisible creature is seen does not grant it.
  const powder=/Powder sticks/.test(said)?1:/Powder clumps/.test(said)?2:undefined,worse=/-(\d) (circumstance) penalty to saving throws against (electricity) effects for 1 minute/.exec(said),push=n(/pushed (\d+) feet in the determined/);
  if(i>0&&/no other effects|all other effects/.test(said))delete conditions['Off-Guard'];
  return {times:basic?[0,.5,1,2][i]:/half damage/.test(said)?.5:/full damage/.test(said)?1:/double damage/.test(said)||false?2:late.length&&rolls(said,false).length?1:0,
   conditions,persistent:(basic&&i?lastingBase.map(m=>{const t=m[2].split(',').at(-1)!;return m[1]+' '+t+(i===1?' x0.5':i===3?' x2':'');}):[]).concat(rolls(said,true).map(m=>m[1]+' '+(m[2].split(',').find(t=>t!=='persistent')??''))),
   ...(speed?{speed:speed+' '+/-foot (status|circumstance) penalty/.exec(text)?.[1]}:{}),...(speed||attack||conditions.Immobilized||conditions.Restrained?{escape:Number(/dc=(\d+)/.exec(text)?.[1])}:{}),
   ...(push?{push}:{}),...(attack?{attack:'-'+attack[1]+' '+attack[2]+' '+(attack[3]==='1 round'?1:10)}:{}),...(powder?{powder}:{}),...(slow?{slow}:{}),...(worse?{saves:'-'+worse[1]+' '+worse[2]+' '+worse[3]}:{}),...(tied?{tied}:{}),...(/all other effects/.test(said)?{bomb:true}:{})};
 });
 return {save:check[1] as PublishedSnare['save'],dc:Number(dc[1]),feet:Number(area?.[1]??0),next:/moves adjacent to it/.test(text),small:/Medium or smaller creature/.test(text),
  dice:used.map(m=>{const d=/^(\d+)d(\d+)$/.exec(m[1])!;return [Number(d[1]),Number(d[2])];}),type:used[0]?.[2],degrees:list,
  ...(needs?{needs:needs[1]??needs[2]}:{}),...(/set this snare up in a @Template\[square\|distance:10\]/.test(intro)?{wide:true,aim:'corner'}:/determine the direction/.test(intro)?{aim:'direction'}:{}),...(forms?{forms:{[forms[1]]:forms[2],[forms[3]]:forms[4]}}:{}),
  ...(/three 3rd-level moderate alchemical bombs/.test(intro)?{bombs:true,feet:5}:{}),...(back?{back:[back[1] as 'line'|'cone',Number(back[2])]}:{}),...(/ends its turn in the space/.test(intro)?{again:true}:{}),...(/priming it to explode/.test(text)?{mine:true}:{})};
}
const feats=['Quick Snares','Snarecrafter Dedication','Snare Genius','Lightning Snares'];
const why=(route:ReturnType<typeof dispatchCombatAction>['route'])=>JSON.stringify(route.route==='resolver'?route.result.status==='rejected'?route.result.issues.map(i=>i.message):route.result.status:route).slice(0,200);
const away=(c:{x:number;y:number},p:{x:number;y:number})=>{const a=Math.abs(c.x-p.x),b=Math.abs(c.y-p.y);return 5*(Math.max(a,b)+Math.floor(Math.min(a,b)/2));};

/** `expect` differs from the pinned text only in the harness's own tests. */
export function checkSnareEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,expect?:PublishedSnare):ReactionResult{
 if(plainSnare(doc))return checkPlainSnare(entry,doc,random,trials);
 const pinned=expect??publishedSnare(doc),stock=compiledSnareStock(lookupEquipment(entry.sourceId),'snare',1);
 const result={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 if(!pinned)return {...result,gaps:['no headless harness for this snare shape']};
 if(!stock)return {...result,gaps:['item has no live stock']};
 const seen=new Set<string>(),need=[...(pinned.mine?[]:['refused: no feat','disarmed','higher DC']),'refused: spent','refused: far','refused: occupied','refused: actions','refused: off turn','tiny',...degrees,...(pinned.feet?['bystander','out of area']:[]),...(pinned.small?['too large']:[]),...(pinned.needs?['other trait']:[]),...(pinned.back?['behind']:[]),...(pinned.aim?['refused: unaimed']:[]),...(pinned.forms||pinned.bombs?['refused: no form']:[]),...(pinned.needs==='incorporeal'?[]:['flying'])].filter(n=>n!=='bystander'&&n!=='out of area'||!pinned.back&&pinned.feet);
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),pick=<T,>(...list:T[])=>list[roll(list.length)];
  const encounter={id:'fuzz',name:'Fuzz',gridWidth:16,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap:GroundGeometry['tileMap']=new Map();
  const geometry=(turnOwnerId:string)=>({encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId,nowSeconds:0},movementConsequences:{turnOwnerId,encounterLevel:4}}) as unknown as GroundGeometry;
  // Mostly a legal attempt; each refusal is tried on its own.
  const wrong=roll(4)?'':pick(...(pinned.mine?[]:['no feat']),'spent','far','occupied','actions','off turn',...(pinned.aim?['unaimed']:[]),...(pinned.forms||pinned.bombs?['no form']:[])),feat=pick(...feats),fast=feat==='Lightning Snares'&&!pinned.mine,cost=pinned.mine?2:fast?1:3,classDC=pick(10,60);
  const at={x:8,y:5},crafter=person({id:'crafter',side:'pc',x:2,y:5,level:10,classDC,feats:wrong==='no feat'?[]:[{level:1,name:feat}],actionsRemaining:wrong==='actions'?cost-1:3,consumables:[{...stock,usedThisSession:wrong==='spent'?1:0}]} as unknown as Partial<Combatant>);
  crafter.x=wrong==='far'?6:7;
  const shape=compiledSnare(entry.sourceId)!,choice=pick(...snareChoices(shape),{id:'',name:''}),made=choice.id||snareChoices(shape)[0]?.id,bomb=pinned.bombs?compiledBomb(made):undefined;
  const toward:[number,number]=pinned.aim==='corner'?[pick(-1,1),pick(-1,1)]:pick([1,0],[1,1],[0,1],[-1,1],[-1,-1],[0,-1],[1,-1]);
  const form={...(made&&wrong!=='no form'?{choice:made}:{}),...(pinned.aim&&wrong!=='unaimed'?{dx:toward[0],dy:toward[1]}:{})},trait=!pinned.needs||roll(5)>0;
  const size=pick<NonNullable<Combatant['size']>>('Small','Medium','Medium','Large','Tiny'),flies=roll(8)===0,bonus=pick(pinned.dc-30,pinned.dc-20,pinned.dc-11,pinned.dc-2,pinned.dc+5);
  const saves={fortitude:bonus,reflex:bonus,will:bonus};
  const foe=person({id:'foe',side:'enemy',size,x:12,y:5,saves,speedFt:40,traits:pinned.needs&&trait?[pinned.needs]:['humanoid'],...(flies?{alternateSpeeds:{fly:40}}:{})});
  // One creature close by and one farther off show who an area reaches.
  const near=person({id:'near',side:'enemy',...(pinned.back?{x:10,y:5}:pinned.bombs||pinned.mine&&pinned.feet===5?{x:9,y:4}:{x:9,y:7}),saves}),far=person({id:'distant',side:'pc',x:8,y:11,saves}),block=person({id:'block',side:'pc',x:8,y:5});
  const label=entry.sourceId+' #'+trial+' '+[wrong,feat,size,flies&&'flying','save '+bonus].filter(Boolean).join(', ');
  try{
   result.trials++;
   const start=[crafter,foe,near,far,...(wrong==='occupied'?[block]:[])];
   const request={id:'set-'+trial,actorId:'crafter',actionId:pinned.mine?'basic:prime-mine':snareSetAction(crafter)??SET_SNARE,targetIds:[],choices:{itemId:'snare',...at,...form}};
   if(wrong!=='no feat'&&(request.actionId===SET_SNARE_FAST)!==fast)throw Error('sets with the wrong action');
   const set=dispatchCombatAction(initialCombatantSnapshot(start),request,0,geometry(wrong==='off turn'?'foe':'crafter'),random);
   const done=set.route.route==='resolver'&&set.route.result.status==='completed';
   if(done===!!wrong)throw Error(wrong?'was allowed: '+wrong:'was refused: '+why(set.route));
   if(wrong){if(JSON.stringify(set.snapshot.state)!==JSON.stringify(start))throw Error('a refused attempt changed something');seen.add('refused: '+wrong);continue;}
   let snapshot=JSON.parse(JSON.stringify(set.snapshot)) as typeof set.snapshot;
   const owner=snapshot.state.find(c=>c.id==='crafter')!,placed=owner.snares?.[0];
   if(!placed||owner.snares!.length!==1||placed.x!==at.x||placed.y!==at.y||owner.actionsRemaining!==3-cost||owner.consumables![0].usedThisSession!==1)throw Error('was not set for its published cost');
   const dc=feat==='Snarecrafter Dedication'&&!pinned.mine?Math.max(pinned.dc,classDC):pinned.dc;
   if(placed.dc!==dc)throw Error('has DC '+placed.dc+', published '+dc);
   if(dc!==pinned.dc)seen.add('higher DC');
   validateSnareHistory(snapshot.state,snapshot.receipts);
   if(pinned.mine&&JSON.stringify(dispatchCombatAction(snapshot,disarmSnareRequest('off-'+trial,'crafter',placed.id),snapshot.revision,geometry('crafter'),random).snapshot.state)!==JSON.stringify(snapshot.state))throw Error('a primed mine was taken back');
   if(fast&&roll(4)===0){
    const off=dispatchCombatAction(snapshot,disarmSnareRequest('off-'+trial,'crafter',placed.id),snapshot.revision,geometry('crafter'),random);
    if(off.route.route!=='resolver'||off.route.result.status!=='completed'||off.snapshot.state.some(c=>c.snares)||off.snapshot.state[0].actionsRemaining!==1)throw Error('its maker could not disarm it');
    seen.add('disarmed');continue;
   }
   const rank=['Tiny','Small','Medium','Large'].indexOf(size),springs=rank>0&&(!flies||pinned.needs==='incorporeal')&&!(pinned.small&&rank>2)&&trait,stop=pinned.next?9:8;
   const path=[12,11,10,9,8].filter(x=>x>=stop).map(x=>x+',5');
   const before=snapshot.state,walk=dispatchCombatAction(snapshot,moveRequest('walk-'+trial,'foe',flies?'fly':'stride',stop,5,path),snapshot.revision,geometry('foe'),random);
   // A creature that falls, is stunned or is held where it sprang the snare stops there.
   const ended=walk.route.route==='resolver'?walk.route.result.status:'',stopped=walk.snapshot.state.find(c=>c.id==='foe')!,halted=stopped.actionsRemaining<2||stopped.conditions.some(c=>['Prone','Stunned','Immobilized','Restrained'].includes(c.name))||(stopped.x!==stop||stopped.y!==5);
   if(ended!=='completed'&&!(ended==='disrupted'&&springs&&halted))throw Error('the walk was refused: '+why(walk.route));
   snapshot=walk.snapshot;
   const receipt=snapshot.receipts.at(-1)!,sprung=receipt.changes.filter(c=>c.type==='snare.sprung');
   if(sprung.length!==(springs?1:0)||!!snapshot.state.find(c=>c.id==='crafter')!.snares!==(!springs||!!pinned.again))throw Error(springs?'did not spring':'sprang on a creature it cannot catch');
   if(!springs){seen.add(rank===0?'tiny':!trait?'other trait':flies?'flying':'too large');continue;}
   validateSnareHistory(snapshot.state,snapshot.receipts);
   result.accepted++;
   const dice=(sprung[0].data.dice as unknown as {sides:number;value:number}[]).slice(),thrown=bomb?[[3*Number(/^\d+/.exec(bomb.formula!)![0]),Number(/d(\d+)/.exec(bomb.formula!)?.[1]??1)] as [number,number]]:pinned.dice,fixed=bomb&&!/d/.test(bomb.formula!)?thrown[0][0]:undefined,damage=fixed??thrown.flatMap(([n,sides])=>Array.from({length:n},()=>{const d=dice.shift();if(d?.sides!==sides)throw Error('rolled the wrong damage dice');return d.value;})).reduce((a,b)=>a+b,0);
   const moved=snapshot.state.find(c=>c.id==='foe')!;
   for(const was of before){
    const now=snapshot.state.find(c=>c.id===was.id)!,inside=was.id==='foe'||(pinned.back?was.id==='near':!!pinned.feet&&away(was,at)<=pinned.feet);
    if(pinned.back&&was.id==='near')seen.add('behind');
    if(was.id==='near')seen.add(inside?'bystander':'out of area');if(was.id==='distant'&&!inside)seen.add('out of area');
    if(!inside){if(now.currentHp!==was.currentHp||now.conditions.length!==was.conditions.length)throw Error('reached '+was.id);continue;}
    const d20=dice.shift();
    if(d20?.sides!==20)throw Error(was.id+' did not save');
    const total=d20.value+was.saves[pinned.save],step=total>=dc+10?0:total>=dc?1:total<=dc-10?3:2,degree=Math.max(0,Math.min(3,step-(d20.value===20?1:0)+(d20.value===1?1:0))),say=pinned.degrees[degree];
    if(was.id==='foe')seen.add(degrees[degree]);
    const lost=say.times?Math.max(1,Math.floor(damage*say.times)):0,who=was.id+' ('+degrees[degree]+') ';
    if(was.currentHp-now.currentHp!==lost)throw Error(who+'lost '+(was.currentHp-now.currentHp)+' Hit Points, published '+lost);
    const persistent=now.conditions.filter(c=>c.name==='Persistent Damage').map(c=>c.damageFormula+' '+c.damageType+(c.persistentMultiplier?' x'+c.persistentMultiplier:'')).sort().join();
    const hit=say.bomb?bomb:undefined;
    if(persistent!==[...say.persistent,...(hit?.persistent?[hit.persistent.formula+' '+hit.persistent.type]:[])].sort().join())throw Error(who+'has persistent damage '+persistent);
    const slow=now.conditions.find(c=>c.name==='Escape-bound Speed Penalty');
    if((slow?-slow.conditionSpeedPenaltyFt!+' '+(slow.speedPenaltyType??'circumstance'):undefined)!==say.speed||slow&&(slow.durationRounds!==(say.conditions.Immobilized?11:10)||slow.spellDC!==say.escape))throw Error(who+'has Speed penalty '+JSON.stringify(slow));
    if(hit?.rider){
     const r=hit.rider,name=r.name==='Speed penalty'?'Frost Vial':r.name,got=now.conditions.find(c=>c.name===name);
     if(!got||got.value!==r.value)throw Error(who+'lacks the bomb’s '+name);
    }
    const effects=now.conditions.filter(c=>c.name==='Item Effect'),told=effects.map(c=>c.conditionSpeedPenaltyFt?'slow '+-c.conditionSpeedPenaltyFt+(c.endsWhenHealed?'':' forever'):[...new Set(c.checkModifiers!.map(m=>(m.selector==='attack'?'attack':'saves')+' '+m.value+' '+m.type+' '+(m.anyEffectTraits?.join()??'')))].join('+')+' '+c.durationRounds+(c.escapeBound?' DC '+c.spellDC:'')).sort().join();
    const wanted=[say.slow&&'slow '+say.slow,say.attack&&'attack '+say.attack.replace(/ (\d+)$/,'  $1')+' DC '+say.escape,say.saves&&'saves '+say.saves+' 10'].filter(Boolean).sort().join();
    if(told!==wanted)throw Error(who+'has '+told+', published '+wanted);
    if((now.conditions.find(c=>c.name==='Clinging Powder')?.value)!==say.powder)throw Error(who+'is powdered wrongly');
    if(say.tied!==undefined){const c=now.conditions.find(c=>c.name==='Clumsy');if(c?.value!==say.tied||c.expiresWithCondition?.name!=='Persistent Damage')throw Error(who+'is not Clumsy while it burns');}
    if(was.id==='foe'&&pinned.aim==='direction'){
     let [x,y]=[at.x,at.y],spent=0,diagonal=0;
     for(;;){
      const cost=toward[0]&&toward[1]?diagonal++%2?10:5:5,to={x:x+toward[0],y:y+toward[1]};
      if(spent+cost>(say.push??0)||before.some(c=>c.id!=='foe'&&c.x<=to.x+(size==='Large'?1:0)&&c.x>=to.x&&c.y<=to.y+(size==='Large'?1:0)&&c.y>=to.y))break;
      spent+=cost;[x,y]=[to.x,to.y];
     }
     if(now.x!==x||now.y!==y)throw Error(who+'was pushed to '+now.x+','+now.y+', published '+x+','+y);
    }
    for(const name of names){
     if(hit?.rider?.name===name||name==='Clumsy'&&say.tied!==undefined)continue;
     const has=now.conditions.find(c=>c.name===name),[value,lasts]=(say.conditions[name]??'').split('/');
     // Stunned on its own turn takes the two actions it has left first.
     if(name==='Stunned'&&was.id==='foe'){if((has?.value??0)+2-now.actionsRemaining!==Number(value||0))throw Error(who+'is Stunned '+(has?.value??0)+' with '+now.actionsRemaining+' actions');continue;}
     if(!!has!==(say.conditions[name]!==undefined))throw Error(who+(has?'has ':'lacks ')+name);
     if(!has)continue;
     if(value&&has.value!==Number(value))throw Error(who+name+' is '+has.value);
     // On its own turn, "its next turn" is a turn later. Dazzled follows Blinded.
     const own=was.id==='foe',rounds=lasts==='end'?(own?2:1):lasts==='start'?1:lasts==='escape'||!lasts?undefined:Number(lasts)+(name==='Dazzled'&&say.conditions.Blinded?1:0);
     if((has.durationRounds!==rounds||(lasts==='end'||lasts==='start'?has.expiresOnId!==was.id||has.expiresAt!==lasts:rounds!==undefined&&(has.expiresOnId!=='crafter'||has.expiresAt!=='start'))))throw Error(who+name+' lasts '+JSON.stringify(has));
     if((name==='Immobilized'||name==='Restrained')&&(!has.escapeBound||has.spellDC!==say.escape)&&!(pinned.wide&&degree===2))throw Error(who+'cannot Escape');
     if(name==='Sickened'&&has.spellDC!==dc)throw Error(who+'cannot retch against the snare');
    }
    if(now.conditions.some(c=>![...names,'Persistent Damage','Escape-bound Speed Penalty','Flying','Item Effect','Clinging Powder','Frost Vial','Frightened'].includes(c.name)))throw Error(who+'has '+now.conditions.map(c=>c.name));
   }
   if(dice.length)throw Error('rolled '+dice.length+' dice too many');
  }catch(error){result.failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 if(!result.failures.length)result.gaps=need.filter(n=>!seen.has(n)).map(n=>'not exercised: '+n);
 return result;
}
