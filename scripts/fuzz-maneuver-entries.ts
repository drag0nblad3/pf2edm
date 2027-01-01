// Headless execution of a creature's compiled Grab, Knockdown and Push (slice
// 3.2). The published creature makes the Strike that lists the ability, then
// uses it. Every expectation comes from the ability's printed name, the stat
// block and the Player Core rules for Grapple, Trip and Shove.
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {creatureSourceFacts} from '../src/data/compendium/creature-facts';
import {initializeCombatants} from '../src/lib/combatEngine';
import {creatureDistanceFt,normalizeCreatureSize,footprintWidth} from '../src/lib/rules/combat/gridGeometry';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest,equipmentRequest} from '../src/lib/rules/integration/basicCombatActions';
import {freeStrikeFollowupRequest} from '../src/lib/rules/integration/freeStrikeFollowup';
import {monsterGrabRequest} from '../src/lib/rules/integration/monsterGrab';
import {wolfKnockdownRequest} from '../src/lib/rules/integration/packAnimals';
import {radialFollowupRequest} from '../src/lib/rules/integration/radialStrikeFollowup';
import {strikeWeaponEffectIssue,strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import {publishedPhysicalWeaponIssue} from '../src/lib/rules/integration/publishedReloadStock';
import {publishedAffliction,afflictionStrikeEffects} from '../src/lib/rules/imports/publishedAfflictions';
import type {ActionRequest,CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {degreeOf} from './fuzz-defense-entries';
import {person,placementGap,type ReactionResult} from './fuzz-reaction-entries';
import {strikeFixtureTargetPosition} from './primitive-strike-gameplay-sweep';

export interface PublishedManeuver {kind:'grab'|'knockdown'|'push';free:boolean;feet:number}
/** Read from the document alone: its name, its cost and any listed distance. */
export function publishedManeuver(doc:SourceDoc):PublishedManeuver{
 const m=/^(Improved )?(Grab|Knockdown|Push)(?: (\d+) feet)?$/i.exec(doc.name),type=doc.system.actionType?.value;
 if(!m||(type==='free')!==!!m[1]||type!=='free'&&doc.system.actions?.value!==1)throw Error('No published maneuver');
 if(doc.system.attackEffects&&!doc.system.attackEffects.value?.includes((m[1]?'improved-':'')+m[2].toLowerCase()))throw Error('Strike does not list the compiled maneuver');
 return {kind:m[2].toLowerCase() as PublishedManeuver['kind'],free:!!m[1],feet:Number(m[3]??5)};
}
/** `expect` differs from the document only in the harness's own tests. */
export function checkManeuverEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,expect:PublishedManeuver=publishedManeuver(doc)):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},root=entry.sourceId.split('/item:')[0];
 const published=lookupCreature(root),gap=placementGap(root);
 if(!published||gap)return {...none,gaps:[gap??'creature is not in the runtime bestiary']};
 const encounter={id:'maneuver',title:'Maneuver',gridWidth:40,gridHeight:40,ambientLight:'bright',enemies:[instantiateCreature({compendiumId:root,id:'brute',spawnX:15,spawnY:15})],terrainTiles:[],pcSpawns:[]} as unknown as CombatEncounterData;
 const brute=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,slug=(expect.free?'improved-':'')+expect.kind;
 const listed=published.strikes.filter(s=>(!s.isRanged||expect.kind==='push')&&(s.attackEffects as readonly string[]).includes(slug)).map(s=>brute.weapons.find(w=>w.id===s.id)!);
 if(!listed.length)return {...none,gaps:['no eligible Strike lists it']};
 const venom=publishedAffliction(root),weapons=listed.filter(w=>!strikeWeaponTraitIssue(brute,w,encounter)&&!strikeWeaponEffectIssue(brute,w,!!venom&&!!afflictionStrikeEffects(venom,w.id)));
 if(weapons.length!==listed.length)return {...none,gaps:['a Strike that lists it is not native']};
 const athletics=(published.skills as Record<string,number|undefined>).athletics??creatureSourceFacts[root]?.attributes.str;
 if(athletics===undefined)return {...none,gaps:['creature has no Athletics']};
 const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:brute.id,nowSeconds:600,defensiveWindows:true,outcomeWindows:true}} as unknown as Parameters<typeof dispatchCombatAction>[3];
 type Run=ReturnType<typeof dispatchCombatAction>;
 const settled=(r:Run)=>r.route.route==='resolver'&&r.route.result.status==='completed';
 const request=(id:string,again=false):ActionRequest=>expect.kind==='grab'?expect.free&&!again?freeStrikeFollowupRequest(id,brute.id,{type:'improved-grab',targetId:'victim'}):monsterGrabRequest(id,brute.id,'victim'):
  expect.free?freeStrikeFollowupRequest(id,brute.id,{type:expect.kind==='push'?'improved-push':'improved-knockdown',targetId:'victim'}):
  expect.kind==='push'?radialFollowupRequest(id,brute.id,'victim','away'):wolfKnockdownRequest(id,brute.id,'victim');
 const failures:string[]=[],seen=new Set<string>(),tiny=normalizeCreatureSize(brute.size)==='Tiny';
 let ran=0,accepted=0;
 const covered=()=>['criticalSuccess','success','failure','criticalFailure','miss'].every(k=>seen.has(k));
 for(let trial=0;trial<trials||trial<trials*6&&!covered()&&!failures.length;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),weapon=weapons[trial%weapons.length],before=roll(3),broke=!expect.free&&roll(5)===0;
  const save=athletics-10+roll(22),misses=roll(6)===0,actions=broke?1:2+roll(2);
  const label=entry.sourceId+' #'+trial+' '+weapon.name+' save '+save+' after '+before+' attacks';
  // Poison would change the target's saves, and only the maneuver is measured here.
  const victim=person({id:'victim',side:'pc',...strikeFixtureTargetPosition({...brute,x:15,y:15} as Combatant,weapon),...(weapon.isRanged?{x:15+footprintWidth(brute)+2,y:15}:{}),...(tiny?{size:'Small'}:{}),level:brute.level,ac:misses?200:1,immunities:['poison'],
   saves:{fortitude:expect.kind==='knockdown'?90:save,reflex:expect.kind==='knockdown'?save:90,will:0}} as Partial<Combatant>);
  let actor={...brute,x:15,y:15,zFt:0,actionsRemaining:actions,attacksThisTurn:before} as Combatant;const at=(r:Run,id:string)=>r.snapshot.state.find(c=>c.id===id)!;
  try{
   // Prepare a stowed source-owned physical Strike with a real paid Draw
   // on the preceding turn. The fuzzed turn then starts with its chosen budget.
   if(publishedPhysicalWeaponIssue(actor,weapon)){
    const ready=initialCombatantSnapshot([{...actor,actionsRemaining:3,attacksThisTurn:0},victim]);
    const drawn=dispatchCombatAction(ready,equipmentRequest('draw-'+trial,actor.id,'basic:draw',{kind:'weapon',weaponId:weapon.id}),ready.revision,geometry,random);
    if(!settled(drawn)||at(drawn,actor.id).actionsRemaining!==2||publishedPhysicalWeaponIssue(at(drawn,actor.id),weapon))throw Error('source-owned physical Draw did not settle');
    actor={...at(drawn,actor.id),actionsRemaining:actions,attacksThisTurn:before};
   }
   const start=initialCombatantSnapshot([actor,victim]);
   if(settled(dispatchCombatAction(start,request('early-'+trial),0,geometry,random)))throw Error('used without a hit');
   const hit=dispatchCombatAction(start,strikeRequest('strike-'+trial,brute.id,'victim',weapon.id),0,geometry,random);
   if(!settled(hit))throw Error('Strike did not settle: '+JSON.stringify('result' in hit.route&&'issues' in hit.route.result?hit.route.result.issues:hit.route.route));
   ran++;
   const landed=/success/i.test(String(hit.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='strike.check')?.data.degree)),struck=at(hit,'victim'),ready=at(hit,brute.id);
   const run=dispatchCombatAction(hit.snapshot,request('use-'+trial),hit.snapshot.revision,geometry,random),due=landed&&(expect.free||ready.actionsRemaining>0);
   if(settled(run)!==due)throw Error(due?'was refused after a hit':landed?'was used without an action':'was used after a miss');
   if(!landed)seen.add('miss');
   if(!due)continue;
   accepted++;
   const after=at(run,brute.id),target=at(run,'victim'),check=run.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.degree'&&e.actorId===brute.id)!.data;
   const natural=Number(check.natural),degree=degreeOf(natural,natural+athletics,10+save),won=degree==='success'||degree==='criticalSuccess';
   if(Number(check.total)!==natural+athletics||Number(check.dc)!==10+save)throw Error('rolled '+String(check.total)+' against '+String(check.dc)+', by the stat block '+(natural+athletics)+' against '+(10+save));
   if(check.degree!==degree)throw Error('degree is '+String(check.degree)+', by the rules '+degree);
   seen.add(degree);
   if(after.actionsRemaining!==ready.actionsRemaining-(expect.free?0:1))throw Error('action cost is wrong');
   if(after.attacksThisTurn!==ready.attacksThisTurn)throw Error('counted toward the multiple attack penalty');
   const has=(c:Combatant,name:string)=>c.conditions.some(x=>x.name===name),hold=target.conditions.find(c=>(c.name==='Grabbed'||c.name==='Restrained')&&c.sourceId===brute.id);
   const held=expect.kind==='grab'&&won?degree==='success'?'Grabbed':'Restrained':undefined;
   if(hold?.name!==held)throw Error(degree+' left the target '+(hold?.name??'free'));
   if(has(target,'Prone')!==(expect.kind==='knockdown'&&won))throw Error(degree+' left the target '+(has(target,'Prone')?'prone':'standing'));
   if(has(after,'Prone')!==(expect.kind!=='grab'&&degree==='criticalFailure'))throw Error(degree+' left the creature '+(has(after,'Prone')?'prone':'standing'));
   const lost=struck.currentHp-target.currentHp,hurts=expect.kind==='knockdown'&&degree==='criticalSuccess';
   if(hurts?lost<1||lost>6:lost!==0)throw Error(degree+' dealt '+lost+' damage');
   const feet=expect.kind!=='push'||!won?0:degree==='criticalSuccess'?Math.max(10,expect.feet):expect.feet,dx=Math.abs(target.x-struck.x),dy=Math.abs(target.y-struck.y);
   // Every second diagonal square costs 10 feet, so a slanted push may fall one square short.
   const moved=5*(Math.max(dx,dy)+Math.floor(Math.min(dx,dy)/2));
   if(moved>feet||(dy?moved<=feet-10:moved!==feet)||feet&&creatureDistanceFt(actor,target)<=creatureDistanceFt(actor,struck)&&!tiny)throw Error(degree+' pushed '+moved+' feet, published '+feet);
   if(settled(dispatchCombatAction(run.snapshot,request('again-'+trial),run.snapshot.revision,geometry,random))&&!(hold&&!expect.free))throw Error('one hit was used twice');
   if(hold){
    if(hold.durationRounds!==2||hold.expiresOnId!==brute.id||hold.expiresAt!=='end')throw Error('the hold does not last to the end of the next turn');
    // A turn later the same ability, always for an action, extends the hold with no roll.
    const later={...run.snapshot,state:run.snapshot.state.map(c=>c.id==='victim'?{...c,conditions:c.conditions.map(k=>k===hold?{...k,durationRounds:1}:k)}:c.id===brute.id?{...c,actionsRemaining:1}:c)};
    const more=dispatchCombatAction(later,request('extend-'+trial,true),later.revision,geometry,{next(){throw Error('extending a hold rolled dice');}});
    if(!settled(more)||at(more,brute.id).actionsRemaining!==0||!at(more,'victim').conditions.some(c=>c.name===hold.name&&c.sourceId===brute.id&&c.durationRounds===2))throw Error('the hold was not extended for one action');
   }
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:failures.length||covered()?[]:['case not exercised'],failures};
}
