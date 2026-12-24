// Headless execution of snares without a save of their own: those that only
// make themselves noticed, those that change the ground, and caltrops, thrown
// by a snare or scattered by hand. What each must do is read again from the
// pinned text here, apart from the compiler.
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {CALTROPS,compiledSnareStock} from '../src/lib/rules/effects/compiledSnares';
import {validateSnareHistory} from '../src/lib/rules/integration/snares';
import {validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {resolveCombatSkillCheck} from '../src/lib/combatEngine';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {person,type ReactionResult} from './fuzz-reaction-entries';

type Plain={kind:'alert';next:boolean;says:RegExp}|{kind:'ground';sides:number}|{kind:'dark'}|{kind:'canister'}|{kind:'scatter';dc:number};
export function plainSnare(doc:SourceDoc):Plain|undefined{
 const text=String(doc.system.description.value).replace(/@UUID\[[^\]]*\.([^\].]+)\](?:\{([^}]*)\})?/g,(_,n,l)=>l??n);
 const check=/@Check\[acrobatics\|dc:(\d+)/.exec(text);
 if(check&&/scatter caltrops in an empty square adjacent/.test(text))return {kind:'scatter',dc:Number(check[1])};
 if(/flings the caltrops/.test(text))return {kind:'canister'};
 const lasts=/become difficult terrain when.*lasts for \[\[\/gmr 1d(\d+)/s.exec(text);
 if(lasts)return {kind:'ground',sides:Number(lasts[1])};
 if(/plunged into an unnatural darkness for 1 minute/.test(text))return {kind:'dark'};
 if(/@Check|@Damage|\[\[\/r/.test(text))return;
 const says=/loud noise|noise loud enough|loud chirping|raising a racket/.test(text)?/loud noise/:/flare shoots into the sky/.test(text)?/flare/:/unobtrusive disruption to the terrain/.test(text)?/mark/:undefined;
 return says&&{kind:'alert',next:/moves adjacent to/.test(text),says};
}
const encounter={id:'fuzz',name:'Fuzz',gridWidth:16,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
export function checkPlainSnare(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials:number):ReactionResult{
 const pinned=plainSnare(doc)!,stock=compiledSnareStock(lookupEquipment(entry.sourceId),'snare',1),result={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 if(!stock)return {...result,gaps:['item has no live stock']};
 const caltrops=pinned.kind==='canister'||pinned.kind==='scatter',seen=new Set<string>(),need=['refused: spent','refused: far','refused: occupied','refused: actions','refused: off turn','tiny',...(pinned.kind==='scatter'?['refused: own square']:['refused: no feat']),...(caltrops?['hurt','safe']:['sprung']),...(pinned.kind==='canister'?['its maker','nobody there']:[])];
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),pick=<T,>(...list:T[])=>list[roll(list.length)],tileMap:GroundGeometry['tileMap']=new Map();
  const geometry=(turnOwnerId:string)=>({encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId,nowSeconds:0},movementConsequences:{turnOwnerId,encounterLevel:4}}) as unknown as GroundGeometry;
  const wrong=roll(4)?'':pick('spent','far','occupied','actions','off turn',...(pinned.kind==='scatter'?['own square']:['no feat'])),fast=pinned.kind==='scatter'||roll(2)===0;
  const at={x:wrong==='own square'?7:8,y:5},skill=pick(-20,-6,0,8,30),size=pick<NonNullable<Combatant['size']>>('Small','Medium','Medium','Tiny');
  const crafter=person({id:'crafter',side:'pc',x:wrong==='far'?6:7,y:5,level:10,skills:{acrobatics:skill},feats:wrong==='no feat'||pinned.kind==='scatter'?[]:[{level:1,name:fast?'Lightning Snares':'Quick Snares'}],actionsRemaining:wrong==='actions'?(fast?0:2):3,consumables:[{...stock,usedThisSession:wrong==='spent'?1:0}]} as unknown as Partial<Combatant>);
  const foe=person({id:'foe',side:'enemy',size,x:12,y:5,speedFt:40,skills:{acrobatics:skill}} as Partial<Combatant>),block=person({id:'block',side:'pc',x:8,y:5});
  const toward=pinned.kind==='ground'?[pick(-1,1),pick(-1,1)]:pinned.kind==='canister'?pick([0,0],[0,0],[-1,0],[0,1],[1,-1]):undefined;
  const label=entry.sourceId+' #'+trial+' '+[wrong,size,toward].filter(Boolean).join(', ');
  try{
   result.trials++;
   const start=[crafter,foe,...(wrong==='occupied'?[block]:[])];
   const actionId=pinned.kind==='scatter'?'basic:scatter-caltrops':fast?'basic:set-snare-fast':'basic:set-snare';
   const set=dispatchCombatAction(initialCombatantSnapshot(start),{id:'set-'+trial,actorId:'crafter',actionId,targetIds:[],choices:{itemId:'snare',...at,...(toward?{dx:toward[0],dy:toward[1]}:{})}},0,geometry(wrong==='off turn'?'foe':'crafter'),random);
   const done=set.route.route==='resolver'&&set.route.result.status==='completed';
   if(done===!!wrong)throw Error(wrong?'was allowed: '+wrong:'was refused: '+JSON.stringify(set.route).slice(0,300));
   if(wrong){if(JSON.stringify(set.snapshot.state)!==JSON.stringify(start))throw Error('a refused attempt changed something');seen.add('refused: '+wrong);continue;}
   const owner=set.snapshot.state.find(c=>c.id==='crafter')!;
   if(owner.snares?.length!==1||owner.actionsRemaining!==(fast?2:0)||owner.consumables![0].usedThisSession!==1)throw Error('was not set for its cost');
   validateSnareHistory(set.snapshot.state,set.snapshot.receipts);
   const stop=pinned.kind==='alert'&&pinned.next?9:8,path=[12,11,10,9,8].filter(x=>x>=stop).map(x=>x+',5');
   const walk=dispatchCombatAction(JSON.parse(JSON.stringify(set.snapshot)) as typeof set.snapshot,moveRequest('walk-'+trial,'foe','stride',stop,5,path),set.snapshot.revision,geometry('foe'),random);
   if(walk.route.route!=='resolver'||walk.route.result.status!=='completed')throw Error('the walk was refused: '+JSON.stringify(walk.route).slice(0,300));
   const state=walk.snapshot.state,receipt=walk.snapshot.receipts.at(-1)!,sprung=receipt.changes.filter(c=>c.type==='snare.sprung'),after=state.find(c=>c.id==='crafter')!,walker=state.find(c=>c.id==='foe')!;
   validateSnareHistory(state,walk.snapshot.receipts);validateCombatTerrainHistory(state,walk.snapshot.receipts,encounter);
   if(size==='Tiny'){if(sprung.length||after.snares?.length!==1)throw Error('sprang on a Tiny creature');seen.add('tiny');continue;}
   if(sprung.length!==1)throw Error('did not spring');
   result.accepted++;seen.add('sprung');
   const dice=(sprung[0].data.dice as unknown as {sides:number;value:number}[]).slice(),told=receipt.events.find(e=>e.id.endsWith(':notice'))?.data.detail;
   if(pinned.kind==='alert'){
    if(after.snares||dice.length||walker.currentHp!==foe.currentHp||walker.conditions.length||!pinned.says.test(String(told)))throw Error('did more or less than make itself noticed: '+told);
    continue;
   }
   if(pinned.kind==='ground'||pinned.kind==='dark'){
    const zone=after.temporaryTerrain?.[0],rounds=pinned.kind==='dark'?10:dice.shift()?.value,cells=pinned.kind==='dark'?['8,5']:[0,1].flatMap(j=>[0,1].map(i=>(8+i*toward![0])+','+(5+j*toward![1])));
    if(pinned.kind==='ground'&&(sprung[0].data.dice as unknown as {sides:number}[])[0]?.sides!==pinned.sides)throw Error('rolled the wrong die');
    if(!zone||after.temporaryTerrain!.length!==1||after.snares||zone.difficult!==(pinned.kind==='ground')||(zone.darkness===true)!==(pinned.kind==='dark')||zone.cells.map(c=>c.x+','+c.y).sort().join()!==cells.sort().join())throw Error('changed the wrong ground: '+JSON.stringify(zone));
    if(zone.duration.kind!=='turns'||zone.duration.actorId!=='crafter'||zone.duration.boundary!=='start'||zone.duration.remaining!==rounds)throw Error('lasts '+JSON.stringify(zone.duration)+', rolled '+rounds);
    continue;
   }
   // Who stands where the caltrops land, and how they fare.
   const land={x:8+(toward?.[0]??0),y:5+(toward?.[1]??0)},victimId=land.x===8&&land.y===5?'foe':land.x===7&&land.y===5?'crafter':undefined,lying=after.snares?.find(s=>s.sourceId===CALTROPS);
   if(!victimId){if(!lying||lying.x!==land.x||lying.y!==land.y||dice.length)throw Error('did not leave caltrops at '+land.x+','+land.y);seen.add('nobody there');continue;}
   if(victimId==='crafter')seen.add('its maker');
   const was=start.find(c=>c.id===victimId)!,now=state.find(c=>c.id===victimId)!,dc=pinned.kind==='scatter'?pinned.dc:14;
   const harm=dice.shift(),d20=dice.shift();
   if(harm?.sides!==4||d20?.sides!==20||dice.length)throw Error('rolled the wrong dice');
   const total=d20.value+resolveCombatSkillCheck(was,'acrobatics',[]).total,step=(total>=dc+10?3:total>=dc?2:total<=dc-10?0:1)+(d20.value===20?1:0)-(d20.value===1?1:0),hurt=step<2;
   const bleed=now.conditions.find(c=>c.name==='Persistent Damage');
   if(was.currentHp-now.currentHp!==(hurt?harm.value:0)||!!bleed!==hurt||!!lying===hurt)throw Error('rolled '+total+' and '+(hurt?'was not hurt':'was hurt')+' as printed');
   if(bleed&&(bleed.damageType!=='bleed'||bleed.damageFormula!=='1'||bleed.conditionSpeedPenaltyFt!==-5||bleed.persistentRecoveryInteract!=='pending'))throw Error('bleeds '+JSON.stringify(bleed));
   seen.add(hurt?'hurt':'safe');
  }catch(error){result.failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 if(!result.failures.length)result.gaps=need.filter(n=>!seen.has(n)).map(n=>'not exercised: '+n);
 return result;
}
