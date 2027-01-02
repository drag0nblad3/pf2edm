import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
// Headless execution of the abilities that are made of a creature's own Strikes
// (slice 4.3): several in one activity, and what a critical hit recharges. The
// text is read again here by counting words, not with entry-creature-strikes.ts.
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {getLineCells} from '../src/lib/rules/combat/areaGeometry';
import {creatureDistanceFt,footprintsOverlap,footprintWidth} from '../src/lib/rules/combat/gridGeometry';
import {projectLinkedCombatantEncounter} from '../src/lib/rules/integration/linkedCombatants';
import {reviewedSaveAbilityRequest} from '../src/lib/rules/integration/reviewedSaveAbility';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {dispatchCombatAction,immediateNativeFollowupHit,initialCombatantSnapshot,moveRequest,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {strikeWeaponEffectIssue,strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import {strikePilotIssues,STRIKE} from '../src/lib/rules/integration/atomicStrike';
import {FOCUSED_STRIKE,HELD_STRIKE,LONG_STRIKE,strikeVariantRequest} from '../src/lib/rules/integration/strikeVariants';
import {bindPublishedStrikeSeries,chooseFocusedStrike,chooseHeldStrike,chooseLongStrike,choosePublishedStrikeSeries,focusedStrikeOf,publishedStrikeSeriesRequest,type StrikeSeriesSelection} from '../src/lib/rules/integration/publishedStrikeSeries';
import {escapeChoices,settleEscapeState} from '../src/lib/rules/integration/conditionRecoveryActions';
import {settlePersistentRecovery} from '../src/lib/rules/integration/persistentDamage';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import {chooseTrailStride,trailStrideRequest} from '../src/lib/rules/integration/trailStride';
import {advanceCombatTerrain,planTemporaryTerrainDamage,validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {authoredChargeRequest,chooseAuthoredCharge} from '../src/lib/rules/integration/suddenCharge';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
import {chooseEnemyModifier} from '../src/lib/rules/integration/enemyModifierActivity';
import {liveCompiledModifiers,tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {reconcileConditionDependencies} from '../src/lib/rules/integration/conditionDependencies';
import {INTERPOSE} from '../src/lib/rules/integration/interpose';
import {empowerAfterHolyCast} from '../src/lib/rules/integration/afterHolyCast';
import {STRIKE_CRITICAL_RECHARGE} from '../src/lib/rules/integration/publishedCriticalRecharge';
import {enemySaveSpellId} from '../src/lib/rules/integration/publishedEnemySaveSpells';
import {bindPublishedMonsterSave,publishedMonsterSaveCandidates} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {abilityResourceIssue,spendAbilityResource} from '../src/lib/rules/integration/abilityResources';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {chooseEngulf,engulfRequest} from '../src/lib/rules/integration/engulf';
import {encounterOutcome} from '../src/lib/rules/combat/encounterOutcome';
import {grantTurnReactions} from '../src/lib/rules/integration/extraReactions';
import {ALLY_CHECK_BONUS} from '../src/lib/rules/integration/attackAid';
import {MOVE_TRIP} from '../src/lib/rules/integration/movementDepartureReactions';
import {followupBleedRequest} from '../src/lib/rules/integration/followupBleed';
import {ignoresMonsterTerrain} from '../src/lib/rules/integration/monsterTerrain';
import {person,placementGap,type ReactionResult} from './fuzz-reaction-entries';

export const none=()=>({trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]});
export const textOf=(d:SourceDoc)=>String(d.system.description?.value).replace(/<[^>]*>/g,' ').replace(/[–—−]/g,'-').replace(/\s+/g,' ').trim();
const words=['','one','two','three','four'],show=(v:unknown)=>JSON.stringify(v);
export interface PublishedSeries {/** Once per turn, for one action. */quick?:true;names:string[];upTo:boolean;penalty:number;apart:boolean;later:boolean;asOne:boolean}
export function publishedSeries(d:SourceDoc):PublishedSeries{
 const text=textOf(d).replace(/^Frequency once per turn Effect /,''),first=text.split('.')[0],names=[...first.matchAll(/\b(one|two|three|four) ([a-z ]+?) strikes?\b/gi)].flatMap(m=>Array<string>(words.indexOf(m[1].toLowerCase())).fill(m[2].toLowerCase()));
 const listed=/Strike with (?:its|their) ([a-z, ]+?), each/.exec(first)?.[1].split(/,(?: and)? | and /);
 return {names:names.length?names:listed??[],upTo:/\bup to\b/.test(first),penalty:-Number(/at a -(\d) penalty/.exec(first)?.[1]??0),apart:/\bdiff?erent (?:target|creature)/.test(first),later:/penalty doesn['’]t increase until/.test(text),...(/once per turn/i.test(textOf(d))&&d.system.actions?.value===1?{quick:true as const}:{}),asOne:/as (?:only )?one attack/.test(text)};
}
/** The creature alone on a board, and four people in reach around it. */
export function board(root:string){
 const encounter={id:'strikes',title:'Strikes',gridWidth:40,gridHeight:40,ambientLight:'bright',enemies:[instantiateCreature({compendiumId:root,id:'brute',spawnX:15,spawnY:15})],terrainTiles:[],pcSpawns:[]} as unknown as CombatEncounterData;
 const made=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,brute={...made,x:15,y:15,zFt:0} as Combatant,tileMap=buildTileMap([]),edge=footprintWidth(brute);
 const geometry=(round=1,owner=brute.id)=>({encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId:owner,nowSeconds:600+6*round,defensiveWindows:true,outcomeWindows:true}});
 const at=[{x:15+edge,y:15},{x:14,y:15},{x:15,y:14},{x:15,y:15+edge}];
 const foe=(i:number,ac:number)=>person({id:'foe-'+i,name:'Foe '+i,side:'pc',...at[i],level:brute.level,ac,currentHp:5000,maxHp:5000,immunities:['poison','bleed'],saves:{fortitude:90,reflex:90,will:90}} as Partial<Combatant>);
 return {brute,geometry,foe,encounter};
}
type Run=ReturnType<typeof dispatchCombatAction>;
export const settled=(r:Run)=>r.route.route==='resolver'&&r.route.result.status==='completed';
export const refusal=(r:Run)=>r.route.route==='resolver'&&r.route.result.status==='rejected'?show(r.route.result.issues.map(i=>i.message)):r.route.route;

export function checkSeriesEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=32,expect:PublishedSeries=publishedSeries(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],published=lookupCreature(root),gap=placementGap(root);
 if(!published||gap)return {...none(),gaps:[gap??'creature is not in the runtime bestiary']};
 const {brute,geometry,foe,encounter}=board(root),bare=(s:string)=>s.toLowerCase().replace(/s$/,'');
 const strikes=expect.names.map(n=>published.strikes.filter(s=>n==='melee'?!s.isRanged&&!s.traits.some(t=>/^thrown/i.test(t)):bare(s.name)===bare(n))),cost=expect.quick?1:2;
 if(strikes.some(s=>s.length!==1))return {...none(),gaps:['a named Strike is not in the stat block']};
 const rows=strikes.map(s=>s[0]),weapons=rows.map(s=>brute.weapons.find(w=>w.id===s.id)!);
 if(weapons.some(w=>strikeWeaponTraitIssue(brute,w,encounter)||strikeWeaponEffectIssue(brute,w))||weapons.some(w=>strikePilotIssues([brute,foe(0,1)],brute.id,'foe-0',w.id,geometry().strike,'subordinate',0,false,STRIKE,true).length))return {...none(),gaps:['a Strike it makes is not native']};
 if(!bindPublishedStrikeSeries(brute,geometry().strike))return {...none(),gaps:['no live action plays these mechanics']};
 const failures:string[]=[],ids=weapons.map(w=>w.id);
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),before=roll(3),count=expect.upTo?2+roll(ids.length-1):ids.length,foes=[0,1,2,3].map(i=>foe(i,brute.level+12+roll(16)));
  const start=(over:Partial<Combatant>={})=>initialCombatantSnapshot([{...brute,actionsRemaining:3,attacksThisTurn:before,...over} as Combatant,...foes]);
  const order=expect.apart?ids.slice(0,count):[...ids].sort(()=>random.next()-.5),shared=!expect.apart&&roll(2)===0;
  const steps=order.map((_,i)=>expect.apart?'foe-'+i:shared?'foe-0':'foe-'+roll(4)),targets=[...new Set(steps)];
  const pick:StrikeSeriesSelection={targetIds:targets,weaponIds:order,...(expect.quick?{quick:true as const}:{}),...(expect.apart||targets.length===1?{}:{stepTargetIds:steps})};
  const label=entry.sourceId+' #'+trial+' '+order.length+' Strikes after '+before,go=(s:StrikeSeriesSelection,from=start(),g=geometry())=>dispatchCombatAction(from,publishedStrikeSeriesRequest('series-'+trial,brute.id,s),0,g,random);
  try{
   ran++;
   const run=go(pick);
   if(!settled(run))throw Error('was refused: '+refusal(run));
   const events=run.snapshot.receipts.at(-1)!.events,attacks=events.filter(e=>e.type==='check.after'&&e.data.kind==='attack'),after=run.snapshot.state.find(c=>c.id===brute.id)!;
   if(show(attacks.map(e=>e.data.weaponId))!==show(order)||show(attacks.map(e=>e.targetIds[0]))!==show(steps))throw Error('struck '+show(attacks.map(e=>[e.data.weaponId,e.targetIds[0]])));
   attacks.forEach((e,i)=>{
    const row=rows.find(r=>r.id===order[i])!,made=Math.min(2,expect.later?before:before+i),map=-made*(row.traits.some(t=>/^agile$/i.test(t))?4:5),sweep=Number(row.traits.some(t=>/^sweep$/i.test(t))&&order.slice(0,i).some((w,k)=>w===order[i]&&steps[k]!==steps[i])),want=Number(e.data.natural)+row.attackBonus+expect.penalty+map+sweep;
    if(e.data.total!==want)throw Error('Strike '+(i+1)+' totals '+e.data.total+', by the rules '+want);
   });
   for(const f of foes){
    const hit=attacks.some(e=>e.targetIds[0]===f.id&&/success/i.test(String(e.data.degree))),lost=f.currentHp-run.snapshot.state.find(c=>c.id===f.id)!.currentHp;
    if(!hit&&lost)throw Error(f.id+' lost '+lost+' HP to a miss');
    if(hit&&!lost)throw Error(f.id+' was hit for nothing');
   }
   if(after.actionsRemaining!==3-cost||after.attacksThisTurn!==before+(expect.asOne?1:order.length))throw Error('left '+after.actionsRemaining+' actions and '+after.attacksThisTurn+' attacks');
   // Each of these breaks one stated limit.
   const wrong:Record<string,Run>={'too few actions':go(pick,start({actionsRemaining:cost-1})),'the other cost':go({...pick,quick:expect.quick?undefined:true}),'another turn':go(pick,start(),geometry(1,'foe-0')),'a Strike too many':go({...pick,weaponIds:[...order,ids[0]]})};
   if(expect.quick){
    wrong['a second use this turn']=dispatchCombatAction(run.snapshot,publishedStrikeSeriesRequest('again-'+trial,brute.id,pick),run.snapshot.revision,geometry(),random);
    if(/if it['’]s flying/.test(textOf(doc)))wrong['its feet off the ground']=go(pick,start({zFt:5}));
   }
   if(expect.apart)wrong['the same target twice']=go({targetIds:steps.map(()=>'foe-0'),weaponIds:order});
   if(!expect.upTo&&order.length>1)wrong['a Strike too few']=go({targetIds:targets.slice(0,order.length-1),weaponIds:order.slice(1)});
   for(const [name,r] of Object.entries(wrong))if(settled(r))throw Error('was allowed with '+name);
   if(trial===0){
    const chosen=choosePublishedStrikeSeries({...brute,actionsRemaining:3,attacksThisTurn:0},start().state,geometry().strike);
    if(!chosen||!settled(go(chosen)))throw Error('the creature never chooses it');
   }
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials:ran,accepted,failures};
}

/** Oozes: which damage cuts them in two, and from how many Hit Points. */
export const publishedSplit=(d:SourceDoc)=>{const s=textOf(d);return {types:(/would (?:take|deal) ([a-z]+(?: or [a-z]+)?) damage/.exec(s)?.[1]??'').split(' or '),minHp:Number(/(?:at least|has) (\d+)(?: or more)? (?:HP|Hit Points)/.exec(s)?.[1])};};
export function checkSplitEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=40,expect=publishedSplit(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe,encounter}=board(root),failures:string[]=[],seen=new Set<string>();
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=['cut','other damage','too few Hit Points','no room','cut'][trial%5],type=way==='other damage'?'fire':expect.types[trial%expect.types.length],hp=way==='too few Hit Points'?expect.minHp-1:expect.minHp+Math.floor(random.next()*60);
  try{
   const blade={id:'blade',name:'Blade',attackBonus:60,damageDice:1,damageDie:4,damageBonus:0,damageType:type,propertyRunes:[],isRanged:false,reachFt:5,reload:0,loaded:true,traits:['unarmed']} as unknown as Combatant['weapons'][number];
   const attacker={...foe(0,30),weapons:[blade],actionsRemaining:3} as Combatant,actor={...brute,currentHp:hp,weaknesses:[],resistances:[],reactionAvailable:false} as Combatant,wide=footprintWidth(brute);
   const g=geometry(1,attacker.id),walls=new Map(g.tileMap);
   // Walls all around leave the other half nowhere to stand.
   if(way==='no room')for(let x=15-wide-1;x<=15+2*wide+1;x++)for(let y=15-wide-1;y<=15+2*wide+1;y++)if(!(x>=15&&x<15+wide&&y>=15&&y<15+wide)&&!(x===attacker.x&&y===attacker.y))walls.set(x+','+y,{x,y,terrain:'wall'} as never);
   const geo={...g,tileMap:walls,strike:{...g.strike,tileMap:walls}};
   const run=dispatchCombatAction(initialCombatantSnapshot([actor,attacker]),strikeRequest('cut-'+trial,attacker.id,actor.id,blade.id),0,geo,{next:()=>.6});
   if(!settled(run))throw Error('the Strike did not settle: '+refusal(run));
   const halves=run.snapshot.state.filter(c=>c.side==='enemy'),own=halves.find(c=>c.id===actor.id)!,other=halves.find(c=>c.id!==actor.id),splits=way==='cut';
   if(halves.length!==(splits?2:1))throw Error('left '+halves.length+' creatures');
   const immune=brute.immunities?.includes(type),left=immune||way==='no room'&&immune?hp:own.currentHp;
   if(splits&&(own.currentHp!==Math.floor(left===hp?hp/2:own.currentHp)||other!.currentHp!==own.currentHp))throw Error('halved '+hp+' to '+own.currentHp+' and '+other!.currentHp);
   if(own.conditions.some(c=>c.name==='Splitting'))throw Error('is still splitting');
   if(other){
    if(footprintsOverlap(own,other)||creatureDistanceFt(own,other)>5)throw Error('the other half stands at '+other.x+','+other.y);
    if(other.maxHp!==brute.maxHp||other.ac!==brute.ac||show(other.weapons.map(w=>w.id))!==show(brute.weapons.map(w=>w.id)))throw Error('is not identical');
    if(projectLinkedCombatantEncounter(encounter,run.snapshot.state).enemies.length!==2)throw Error('has no placement');
   }
   seen.add(way);accepted++;
  }catch(error){failures.push(entry.sourceId+' #'+trial+' '+way+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===4?[]:['not every case was exercised'],failures};
}
/** Tag Team: a line that ends at another of its kind. The ordinary save check
 * has nobody to aim at, so the geometry is checked here. */
export const publishedKinLine=(d:SourceDoc)=>{const s=textOf(d);return {feet:Number(/is within (\d+) feet/.exec(s)?.[1]),dc:Number(/@Check\[reflex\|dc:(\d+)\|basic/.exec(s)?.[1]),dice:Number(/@Damage\[(\d)d/.exec(s)?.[1]),sides:Number(/@Damage\[\dd(\d+)/.exec(s)?.[1]),prone:/fails its save is also knocked .*Prone/.test(s)};};
export function checkKinLineEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,expect=publishedKinLine(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const encounter={id:'line',title:'Line',gridWidth:40,gridHeight:40,ambientLight:'bright',terrainTiles:[],pcSpawns:[],enemies:['one','two'].map((id,i)=>instantiateCreature({compendiumId:root,id,spawnX:10+4*i,spawnY:10}))} as unknown as CombatEncounterData;
 const [one,two]=initializeCombatants([],encounter,[]).filter(c=>c.side==='enemy'),wide=footprintWidth(one),tileMap=buildTileMap([]),failures:string[]=[],seen=new Set<string>();
 const g=(turnOwnerId=one.id)=>({encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId,nowSeconds:0,defensiveWindows:true,outcomeWindows:true});
 const key='monster-save:'+root+'/'+doc.name.toLowerCase().replace(/ /g,'-');
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=(['in line','at the end','too far','alone'] as const)[trial%4],degree=trial%8<4?'failure':'success',share=.5,natural=11;
  try{
   const far=way==='too far'?wide+expect.feet/5+1:wide+2+Math.floor(random.next()*(expect.feet/5-3)),actor={...one,x:10,y:10,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]} as Combatant,kin={...two,x:10+far,y:10,zFt:0,defeated:way==='alone',currentHp:way==='alone'?0:two.maxHp} as Combatant;
   // A wide creature's line runs along one of its own rows.
   const row=Number([...getLineCells(10,10,10+far,10,expect.feet,encounter,tileMap,actor.size,actor.spaceSquares)][0].split(',')[1]);
   const save=expect.dc-natural-(degree==='failure'?1:0),at=(id:string,x:number)=>person({id,name:id,side:'pc',x,y:row,level:one.level,currentHp:500,maxHp:500,saves:{fortitude:save,reflex:save,will:save}} as Partial<Combatant>);
   const between=at('between',10+wide),behind=at('behind',10+far+wide),start=initialCombatantSnapshot([actor,kin,between,behind]);
   const request=reviewedSaveAbilityRequest('line-'+trial,actor.id,key,{kind:'area',aim:way==='at the end'?{x:behind.x,y:row}:{x:kin.x,y:10}}),route=routeNativeDamageRequest(start,request,g() as never,{next:()=>share})?.route;
   const done=route?.kind==='native'&&route.result.status==='completed'?route.result.snapshot:undefined;
   if((way==='in line')!==!!done)throw Error(done?'was allowed':'was refused: '+(route?.kind==='native'?route.result.status:route?.reason));
   if(done){
    const [mid,back]=['between','behind'].map(id=>done.state.find(c=>c.id===id)!),rolled=expect.dice*(Math.floor(share*expect.sides)+1),want=degree==='failure'?rolled:Math.floor(rolled/2);
    if(500-mid.currentHp!==want)throw Error('dealt '+(500-mid.currentHp)+', by the rules '+want);
    if(mid.conditions.some(c=>c.name==='Prone')!==(degree==='failure'&&expect.prone))throw Error('Prone is wrong after a '+degree);
    if(back.currentHp!==500||done.state.find(c=>c.id===kin.id)!.currentHp!==kin.currentHp)throw Error('reached past the line');
    if(done.state.find(c=>c.id===actor.id)!.actionsRemaining!==1)throw Error('cost another number of actions');
    if(trial===0&&![...publishedMonsterSaveCandidates(start,actor.id,'choose',g() as never)].some(r=>r.actionId===key))throw Error('the creature never chooses it');
   }
   seen.add(way+(done?degree:''));accepted++;
  }catch(error){failures.push(entry.sourceId+' #'+trial+' '+way+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===5?[]:['not every case was exercised'],failures};
}
/** Focused Assault: limbs, the extra damage on a hit, and one Strike's damage on a failure. */
export const publishedFocus=(d:SourceDoc)=>{const s=textOf(d),limbs=/\bboth its two\b/.test(s)?2:/\ball four of its\b/.test(s)?4:0,m=/additional (\d)d(\d+)(?: (piercing|slashing|bludgeoning|acid))? damage for every/.exec(s);return {limbs,dice:Number(m?.[1])*(limbs-1),sides:Number(m?.[2]),onFailure:/On a failure, .+ deals the damage from one/.test(s)};};
export function checkFocusedEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,expect=publishedFocus(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),own=focusedStrikeOf(brute),failures:string[]=[],seen=new Set<string>();
 if(!own)return {...none(),gaps:['no live action plays these mechanics']};
 let accepted=0;
 const share=.5,natural=Math.floor(share*20)+1,bonus=own.weapon.attackBonus;
 for(let trial=0;trial<trials;trial++){
  // The die is fixed, so the target's AC picks the degree.
  const degree=(['criticalSuccess','success','failure','criticalFailure'] as const)[trial%4],total=natural+bonus,ac=degree==='criticalSuccess'?total-10:degree==='success'?total:degree==='failure'?total+1:total+10;
  try{
   const target=foe(0,ac),actor={...brute,actionsRemaining:3,attacksThisTurn:0} as Combatant,run=(action:string,a=actor,g=geometry())=>dispatchCombatAction(initialCombatantSnapshot([a,action==='plain'?{...target,ac:total}:target]),action==='plain'?strikeRequest('plain-'+trial,brute.id,'foe-0',own.weapon.id):strikeVariantRequest('focus-'+trial,brute.id,FOCUSED_STRIKE,'foe-0',own.weapon.id),0,g,{next:()=>share});
   const r=run('focus'),plain=run('plain');
   if(!settled(r)||!settled(plain))throw Error('was refused: '+refusal(r));
   const lost=(x:Run)=>5000-x.snapshot.state.find(c=>c.id==='foe-0')!.currentHp,one=lost(plain),extra=expect.dice*(Math.floor(share*expect.sides)+1),rolled=r.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.degree;
   if(rolled!==degree)throw Error('was a '+rolled+', set up as '+degree);
   const want=degree==='criticalSuccess'?2*(one+extra):degree==='success'?one+extra:degree==='failure'&&expect.onFailure?one:0;
   if(lost(r)!==want)throw Error('dealt '+lost(r)+', by the rules '+want+' on a '+degree);
   const after=r.snapshot.state.find(c=>c.id===brute.id)!;
   if(after.actionsRemaining!==1||Math.min(2,after.attacksThisTurn)!==Math.min(2,expect.limbs))throw Error('left '+after.actionsRemaining+' actions and '+after.attacksThisTurn+' attacks');
   const hit=degree==='success'||degree==='criticalSuccess',grab=immediateNativeFollowupHit(r.snapshot);
   if(!!grab!==hit)throw Error((grab?'offers':'does not offer')+' a free grab on a '+degree);
   if(settled(run('focus',{...actor,actionsRemaining:1})))throw Error('was allowed with one action');
   if(settled(run('focus',{...actor,abilities:[]})))throw Error('was allowed without the ability');
   if(settled(run('focus',actor,geometry(1,'foe-0'))))throw Error('was allowed on another turn');
   if(trial===0&&!chooseFocusedStrike(actor,[actor,target],geometry().strike as never))throw Error('the creature never chooses it');
   seen.add(degree);accepted++;
  }catch(error){failures.push(entry.sourceId+' #'+trial+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===4?[]:['not every degree was exercised'],failures};
}
/** Death Roll: a Strike at a creature it holds; what a hit adds and what a miss costs. */
export const publishedHeldStrike=(d:SourceDoc)=>{const s=textOf(d);return {strike:/makes an? ([a-z ]+?) Strike/.exec(s)?.[1],bonus:Number(/\+(\d+) circumstance bonus to the attack roll/.exec(s)?.[1]),restrained:/a creature .*?Grabbed.*? or .*?Restrained/.test(s.split('Effect')[0]),prone:/If it hits, .*knocks? the creature .*Prone/.test(s),releases:/If it fails, .*releases? the creature/.test(s)};};
export function checkHeldStrikeEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=60,expect=publishedHeldStrike(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),weapon=brute.weapons.find(w=>!w.isRanged&&w.name.toLowerCase()===expect.strike),failures:string[]=[],seen=new Set<string>();
 if(!weapon)return {...none(),gaps:['a named Strike is not in the stat block']};
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=['criticalSuccess','success','failure','criticalFailure','only the bonus hits','restrained','free','held by another','no action','another turn'][trial%10],share=(8+Math.floor(random.next()*5)+.5)/20,natural=Math.floor(share*20)+1;
  try{
   // A held creature is off-guard, so its AC is 2 lower than it says.
   const total=natural+weapon.attackBonus+expect.bonus,ac=2+(way==='criticalSuccess'?total-10:way==='failure'?total+1:way==='criticalFailure'?total+10:total);
   const hold={name:way==='restrained'?'Restrained':'Grabbed',sourceId:way==='held by another'?'foe-1':brute.id,holdingReachFt:weapon.reachFt??5,durationRounds:2,expiresOnId:brute.id,expiresAt:'end'} as unknown as Combatant['conditions'][number];
   const target={...foe(0,ac),conditions:way==='free'?[]:[hold]} as Combatant,actor={...brute,actionsRemaining:way==='no action'?0:3,attacksThisTurn:0} as Combatant,people=[actor,target,foe(1,30)],g=geometry(1,way==='another turn'?'foe-0':brute.id);
   const run=dispatchCombatAction(initialCombatantSnapshot(people),strikeVariantRequest('held-'+trial,brute.id,HELD_STRIKE,target.id,weapon.id),0,g,{next:()=>share}),legal=!['free','held by another','no action','another turn'].includes(way)&&(way!=='restrained'||expect.restrained);
   if(settled(run)!==legal)throw Error(legal?'was refused: '+refusal(run):'was allowed');
   if(!!chooseHeldStrike(actor,people,g.strike as never)!==legal)throw Error('the creature '+(legal?'never chooses it':'chooses it'));
   if(legal){
    const after=run.snapshot.state.find(c=>c.id===brute.id)!,struck=run.snapshot.state.find(c=>c.id===target.id)!,degree=String(run.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.degree),want=['only the bonus hits','restrained'].includes(way)?'success':way,hit=/success/i.test(want);
    if(degree!==want)throw Error('was a '+degree+', set up as '+want);
    if((struck.currentHp<5000)!==hit)throw Error('dealt '+(5000-struck.currentHp)+' on a '+degree);
    if(struck.conditions.some(c=>c.name==='Prone')!==(hit&&expect.prone))throw Error('Prone is wrong on a '+degree);
    if(struck.conditions.some(c=>c.name===hold.name&&c.sourceId===brute.id)===(!hit&&expect.releases))throw Error((hit?'let go':'kept hold')+' on a '+degree);
    if(after.actionsRemaining!==2||after.attacksThisTurn!==1)throw Error('left '+after.actionsRemaining+' actions and '+after.attacksThisTurn+' attacks');
    if(way==='only the bonus hits'){
     const plain=dispatchCombatAction(initialCombatantSnapshot(people),strikeRequest('plain-'+trial,brute.id,target.id,weapon.id),0,g,{next:()=>share});
     if(!settled(plain)||plain.snapshot.state.find(c=>c.id===target.id)!.currentHp!==5000)throw Error('an ordinary Strike hits as well');
    }
    if(settled(dispatchCombatAction(initialCombatantSnapshot([{...actor,abilities:[]} as Combatant,...people.slice(1)]),strikeVariantRequest('bare-'+trial,brute.id,HELD_STRIKE,target.id,weapon.id),0,g,{next:()=>share})))throw Error('was allowed without the ability');
   }
   seen.add(way);accepted++;
  }catch(error){failures.push(entry.sourceId+' #'+trial+' '+way+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===10?[]:['not every case was exercised'],failures};
}
/** Quick Capture: a Strike back at whoever hit it, and the grip that leaves. */
export const publishedRetaliation=(d:SourceDoc)=>{const s=textOf(d);return {strike:/makes an? ([a-z ]+?) Strike against the triggering/.exec(s)?.[1],grabs:/If it hits, the creature is .*Grabbed/.test(s)};};
export function checkRetaliationEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,expect=publishedRetaliation(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),own=brute.weapons.find(w=>w.name.toLowerCase()===expect.strike),failures:string[]=[],seen=new Set<string>();
 if(!own)return {...none(),gaps:['a named Strike is not in the stat block']};
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=['hit','miss','out of reach','reaction spent','declined'][trial%5],share=way==='miss'?.01:.6+random.next()*.3,far=way==='out of reach';
  try{
   const sword={id:'blade',name:'Blade',attackBonus:way==='miss'?-60:60,damageDice:1,damageDie:4,damageBonus:0,damageType:'slashing',propertyRunes:[],isRanged:far,...(far?{rangeIncrementFt:200}:{}),reachFt:5,reload:0,loaded:true,traits:far?[]:['unarmed']} as unknown as Combatant['weapons'][number];
   const near=foe(0,1),attacker={...near,...(far?{x:near.x+8}:{}),weapons:[sword]} as Combatant,actor={...brute,currentHp:900,maxHp:900,reactionAvailable:way!=='reaction spent',actionsRemaining:0} as Combatant,g=geometry(1,attacker.id);
   let r=dispatchCombatAction(initialCombatantSnapshot([actor,{...attacker,actionsRemaining:3}]),strikeRequest('blow-'+trial,attacker.id,actor.id,sword.id),0,g,{next:()=>share}),offered=false;
   for(let i=0;i<8&&r.snapshot.pending;i++){
    const p=r.snapshot.pending,choice=p.choices.find(c=>c.reactorId===actor.id);
    offered||=!!choice;
    r=resumeCombatAction(r.snapshot,{id:'answer-'+trial+'-'+i,transactionId:p.request.id,windowId:p.windowId,choiceId:choice&&way!=='declined'?choice.id:null},r.snapshot.revision,g,{next:()=>share});
   }
   if(!settled(r))throw Error('the Strike did not settle: '+refusal(r));
   if(offered!==(way==='hit'||way==='declined'))throw Error(offered?'was offered':'was not offered');
   const after=r.snapshot.state.find(c=>c.id===actor.id)!,struck=r.snapshot.state.find(c=>c.id===attacker.id)!,back=way==='hit',held=struck.conditions.filter(c=>c.name==='Grabbed'&&c.sourceId===actor.id);
   if((struck.currentHp<attacker.currentHp)!==back)throw Error('the attacker lost '+(attacker.currentHp-struck.currentHp));
   if(held.length!==(back&&expect.grabs?1:0))throw Error('left '+held.length+' grips');
   if(back&&after.reactionAvailable)throw Error('kept its reaction');
   seen.add(way);accepted++;
  }catch(error){failures.push(entry.sourceId+' #'+trial+' '+way+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===5?[]:['not every case was exercised'],failures};
}
/** Larvae: how drained their host is, and the DC to pull one off. */
export const publishedYoung=(d:SourceDoc)=>{const s=textOf(d);return {drained:Number(/Drained\]?\{?(?:Drained )?(\d)/.exec(s)?.[1]),dc:Number(/act escape dc=(\d+)/.exec(s)?.[1]),area:/any area damage dealt to the target destroys all/.test(s),bleeds:/cannot recover from persistent bleed/.test(s)};};
export function checkAttachedYoungEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedYoung(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe,encounter}=board(root),told=entry.actions[0].effects[0].data as {weapon:{id:string};bleed:string},spit=brute.weapons.find(w=>w.id===told.weapon.id),failures:string[]=[],seen=new Set<string>();
 if(!spit)return {...none(),gaps:['the Strike is not in the stat block']};
 const [dice,sides]=told.bleed.split('d').map(Number),larvae=(c:Combatant)=>c.conditions.filter(k=>k.name==='Attached Larva'),bleeding=(c:Combatant)=>c.conditions.filter(k=>k.name==='Persistent Damage');
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=['criticalSuccess','success','failure'][trial%3],far=2+Math.floor(random.next()*4),share=.5;
  const prey={...foe(0,way==='failure'?60:way==='success'?brute.level+14:-20),immunities:[],x:15+far,y:15} as Combatant;
  try{
   const go=(from:readonly Combatant[],n:string,g=geometry())=>dispatchCombatAction(initialCombatantSnapshot([...from]),strikeRequest(n,brute.id,prey.id,spit.id),0,g,{next:()=>share});
   const one=go([{...brute,actionsRemaining:3,attacksThisTurn:0},prey],'spit-'+trial);
   if(!settled(one))throw Error('was refused: '+refusal(one));
   const hurt=one.snapshot.state.find(c=>c.id===prey.id)!,shooter=one.snapshot.state.find(c=>c.id===brute.id)!,degree=String(one.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.degree),hit=way!=='failure';
   if((hit?degree!==way:!/ailure$/.test(degree))||shooter.attacksThisTurn!==1||shooter.actionsRemaining!==2)throw Error('was a '+degree+' and left '+shooter.actionsRemaining+' actions');
   if(hurt.currentHp!==prey.currentHp-(hit?expect.drained*prey.level:0))throw Error('cost '+(prey.currentHp-hurt.currentHp)+' Hit Points at once');
   const blood=bleeding(hurt).map(c=>c.damageFormula+' '+c.damageType),want=hit?[(way==='criticalSuccess'?2*dice:dice)+'d'+sides+' bleed']:[];
   if(show(blood)!==show(want)||larvae(hurt).length!==want.length||(hurt.conditions.find(c=>c.name==='Drained')?.value??0)!==(hit?expect.drained:0))throw Error('left '+show(hurt.conditions.map(c=>c.name+(c.value??'')+(c.damageFormula??''))));
   seen.add(way);
   if(hit){
    const two=go([{...shooter,attacksThisTurn:0},hurt],'again-'+trial).snapshot.state.find(c=>c.id===prey.id)!;
    if(larvae(two).length!==2||two.conditions.find(c=>c.name==='Drained')?.value!==expect.drained)throw Error('a second hit left '+larvae(two).length+' larvae');
    const recover=(c:Combatant)=>settlePersistentRecovery(c,bleeding(c).slice(0,1),()=>20).actor;
    if(expect.bleeds&&!bleeding(recover(two)).length)throw Error('the bleeding ended under a larva');
    let freed:Combatant[]=[brute,two];
    for(const left of [1,0]){
     const me=freed[1],choice=escapeChoices(me,freed,()=>99)[0];
     if(choice?.dc!==expect.dc||choice.condition.name!=='Attached Larva')throw Error('the Escape is against '+choice?.condition.name+' DC '+choice?.dc);
     if(larvae(settleEscapeState(freed,me.id,choice.condition,'failure',{encounter,tileMap:buildTileMap([])} as never)[1]).length!==left+1)throw Error('a failed Escape removed a larva');
     freed=settleEscapeState(freed,me.id,choice.condition,'success',{encounter,tileMap:buildTileMap([])} as never);
     if(larvae(freed[1]).length!==left||!freed[1].conditions.some(c=>c.name==='Drained'))throw Error('an Escape left '+larvae(freed[1]).length+' larvae');
    }
    if(bleeding(recover(freed[1])).length)throw Error('the bleeding cannot end without larvae');
    for(const area of [true,false]){
     const burnt=settleSaveOutcome([brute,two],{packets:[{type:'fire',amount:9}],conditions:[],persistent:[]},{originId:brute.id,targetId:two.id,turnOwnerId:brute.id,fallbackDamageType:'fire',criticalDamage:false,magical:false,area},()=>1).state[1];
     if(larvae(burnt).length!==(area&&expect.area?0:2))throw Error((area?'an area':'an ordinary effect')+' left '+larvae(burnt).length+' larvae');
    }
   }
   if(settled(go([{...brute,actionsRemaining:0},prey],'tired-'+trial)))throw Error('was allowed without actions');
   accepted++;
  }catch(error){failures.push(entry.sourceId+' #'+trial+' '+way+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===3?[]:['not every result was reached'],failures};
}
/** A trail left behind a Stride: what it deals, of which type, for how many rounds. */
export const publishedTrail=(d:SourceDoc)=>{const s=String(d.system.description?.value),hurt=/@Damage\[(\d+)d(\d+)\[(\w+)\]\]/.exec(s),time=/burn for (\d+) (round|minute)/.exec(s);
 return {dice:Number(hurt?.[1]),sides:Number(hurt?.[2]),type:hurt?.[3],rounds:Number(time?.[1])*(time?.[2]==='minute'?10:1),starts:/begins its turn in one/.test(s),grounded:/creature on the ground/.test(s),cost:Number(d.system.actions?.value)};};
export function checkTrailEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedTrail(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe,encounter}=board(root),failures:string[]=[],width=footprintWidth(brute);
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const far=2+Math.floor(random.next()*3),down=Math.floor(random.next()*3)-1,share=random.next()*.99,dealt=expect.dice*(Math.floor(share*expect.sides)+1);
  const prey={...foe(0,20),x:15+width+far,y:15+down,immunities:[]} as Combatant,actor={...brute,actionsRemaining:3,attacksThisTurn:0} as Combatant;
  try{
   const g=geometry(),to=chooseTrailStride(actor,[actor,prey],[prey],g as never);
   if(!to)throw Error('the creature never chooses it');
   const start=initialCombatantSnapshot([actor,prey]),go=(s=start,geo=g)=>dispatchCombatAction(s,trailStrideRequest('trail-'+trial,actor.id,to.x,to.y),s.revision,geo,{next:()=>share}),run=go();
   if(!settled(run))throw Error('was refused: '+refusal(run));
   const state=run.snapshot.state,after=state.find(c=>c.id===actor.id)!;
   if(after.actionsRemaining!==3-expect.cost||after.x!==to.x||after.y!==to.y||after.currentHp!==actor.currentHp)throw Error('ended at '+after.x+','+after.y+' with '+after.actionsRemaining+' actions');
   // Walk the receipt again: each square under it before a step and not after it.
   const burnt=new Set<string>(),under=(x:number,y:number)=>Array.from({length:width*width},(_,i)=>(x+i%width)+','+(y+Math.floor(i/width)));
   for(const c of run.snapshot.receipts.at(-1)!.changes)if(c.type==='ground.move'){const next=under(Number(c.data.x),Number(c.data.y));for(const k of under(Number(c.data.fromX),Number(c.data.fromY)))if(!next.includes(k))burnt.add(k);}
   const ground=after.temporaryTerrain??[],cells=ground.flatMap(t=>t.cells.map(c=>c.x+','+c.y));
   if(ground.length!==1||!burnt.size||show([...burnt].sort())!==show([...cells].sort()))throw Error('burns '+show(cells)+', it left '+show([...burnt]));
   validateCombatTerrainHistory(state,run.snapshot.receipts,encounter);
   const [bx,by]=cells[0].split(',').map(Number),tiles=buildTileMap([]);
   // Somebody else walks into one such square from a clear one beside the trail.
   const from=[[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,-1],[1,-1],[-1,1]].map(([x,y])=>({x:bx+x,y:by+y})).find(p=>!burnt.has(p.x+','+p.y)&&!under(after.x,after.y).includes(p.x+','+p.y)&&!(p.x===prey.x&&p.y===prey.y));
   if(from){
    const walker={...prey,...from,actionsRemaining:3} as Combatant,geo={...geometry(1,walker.id),movementConsequences:{encounterLevel:5,hazardsDisabled:false,turnOwnerId:walker.id}};
    const walk=dispatchCombatAction(initialCombatantSnapshot(state.map(c=>c.id===prey.id?walker:c)),moveRequest('step-'+trial,walker.id,'step',bx,by),0,geo as never,{next:()=>share});
    if(!settled(walk))throw Error('nobody could step in: '+refusal(walk));
    const lost=walker.currentHp-walk.snapshot.state.find(c=>c.id===walker.id)!.currentHp;
    if(lost!==dealt)throw Error('stepping in cost '+lost+', published '+dealt);
   }
   const begins=(zFt:number)=>planTemporaryTerrainDamage(ground,encounter,tiles,{kind:'turn-start',actor:{...prey,x:bx,y:by,zFt}});
   if(begins(0).length!==(expect.starts?1:0)||begins(0)[0]?.damageType!==expect.type||begins(0)[0]?.formula!==expect.dice+'d'+expect.sides||expect.grounded&&begins(10).length)throw Error('starting a turn there meets '+show([begins(0),begins(10)]));
   let later=[...state];
   for(let n=0;n<expect.rounds;n++){
    if(!later.some(c=>c.temporaryTerrain?.length))throw Error('burnt out after '+n+' rounds');
    later=advanceCombatTerrain(later,encounter,[{kind:'turn',actorId:actor.id,boundary:'end'},{kind:'turn',actorId:actor.id,boundary:'start'}]);
   }
   if(later.some(c=>c.temporaryTerrain?.length))throw Error('still burns after '+expect.rounds+' rounds');
   if(settled(go(initialCombatantSnapshot([{...actor,actionsRemaining:expect.cost-1},prey]))))throw Error('was allowed with too few actions');
   if(settled(go(start,geometry(1,prey.id) as never)))throw Error('was allowed on another turn');
   if(settled(go(initialCombatantSnapshot([{...actor,abilities:[]},prey]))))throw Error('was allowed without the ability');
   accepted++;
  }catch(error){failures.push(entry.sourceId+' #'+trial+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:[],failures};
}
/** "Strides and then makes a … Strike", what it adds to the damage, and the push. */
export const publishedStrideStrike=(d:SourceDoc)=>{const s=textOf(d);return {strike:/makes? an? ([a-z ]+?) Strike/i.exec(s)?.[1].toLowerCase(),bonus:Number(/\+(\d) circumstance bonus to damage/.exec(s)?.[1]??0),push:Number(/push(?:ed|es the target) (\d+) feet/.exec(s)?.[1]??0),cost:Number((d.system.actions as {value?:number}|undefined)?.value??2),once:/^Frequency once per (?:round|turn)/i.test(s)||!!d.system.frequency};};
export function checkStrideStrikeEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedStrideStrike(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],published=lookupCreature(root),gap=placementGap(root);
 if(!published||gap)return {...none(),gaps:[gap??'creature is not in the runtime bestiary']};
 const mean=(f:string)=>[...f.replace(/\s/g,'').matchAll(/([+-]?)(\d+)(?:d(\d+))?/g)].reduce((n,[,sign,a,b])=>n+(sign==='-'?-1:1)*Number(a)*(b?(Number(b)+1)/2:1),0);
 // An open "makes a Strike" is its strongest one in melee.
 const strength=(s:typeof published.strikes[number])=>(s.damageComponents??[]).reduce((n,c)=>n+mean(c.formula),0),open=expect.strike?undefined:published.strikes.filter(s=>!s.isRanged&&!s.traits.some(t=>/^(thrown|range)/.test(t))).sort((a,b)=>strength(b)-strength(a))[0];
 const {brute,geometry,foe}=board(root),rows=open?[open]:published.strikes.filter(s=>!s.isRanged&&s.name.toLowerCase().replace(/s$/,'')===expect.strike?.replace(/s$/,'')),weapon=brute.weapons.find(w=>w.id===rows[0]?.id);
 if(rows.length!==1||!weapon)return {...none(),gaps:['a named Strike is not in the stat block']};
 if(strikeWeaponEffectIssue(brute,weapon))return {...none(),gaps:['a Strike it makes is not native']};
 const failures:string[]=[],seen=new Set<string>(),share=.5;
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const far=Math.max(3,1+Math.max(...brute.weapons.filter(w=>!w.isRanged).map(w=>w.reachFt??5))/5)+Math.floor(random.next()*3),hits=trial%2===0,from=footprintWidth(brute),target={...foe(0,hits?1:brute.level+60),x:15+from+far-1,y:15} as Combatant,actor={...brute,actionsRemaining:3,attacksThisTurn:0} as Combatant;
  try{
   const g=geometry(),chosen=chooseAuthoredCharge(actor,[actor,target],target,g as never);
   if(!chosen?.strike)throw Error('the creature never chooses it');
   const start=initialCombatantSnapshot([actor,target]),go=(s=start,geo=g)=>dispatchCombatAction(s,authoredChargeRequest('charge-'+trial,chosen),s.revision,geo,{next:()=>share});
   const run=go();
   if(!settled(run))throw Error('was refused: '+refusal(run));
   const [after,struck]=['brute','foe-0'].map((id,i)=>run.snapshot.state.find(c=>c.id===(i?id:actor.id))!),receipt=run.snapshot.receipts.at(-1)!,attack=receipt.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack');
   if(attack.length!==1||attack[0].data.weaponId!==weapon.id)throw Error('did not make its one '+expect.strike+' Strike');
   if(after.x===actor.x&&after.y===actor.y||after.actionsRemaining!==3-expect.cost||after.attacksThisTurn!==1)throw Error('moved to '+after.x+','+after.y+' with '+after.actionsRemaining+' actions and '+after.attacksThisTurn+' attacks');
   const again=chooseAuthoredCharge({...after,x:actor.x,y:actor.y,actionsRemaining:3},[{...after,x:actor.x,y:actor.y,actionsRemaining:3},target],target,g as never);
   if(!again!==expect.once)throw Error(again?'can be used twice in a turn':'cannot be used again');
   if(expect.once&&settled(dispatchCombatAction(initialCombatantSnapshot([{...after,x:actor.x,y:actor.y},struck]),authoredChargeRequest('again-'+trial,chosen),0,g,{next:()=>share})))throw Error('a second use in one turn was allowed');
   const hit=/success/i.test(String(attack[0].data.degree)),lost=target.currentHp-struck.currentHp,pushed=struck.x-target.x;
   if(hit!==hits)throw Error('the Strike was a '+attack[0].data.degree);
   if(hit){
    // The same Strike without the movement deals the ordinary damage.
    const near={...actor,x:after.x,y:after.y},plain=dispatchCombatAction(initialCombatantSnapshot([near,target]),strikeRequest('plain-'+trial,actor.id,target.id,weapon.id),0,g,{next:()=>share});
    const ordinary=target.currentHp-plain.snapshot.state.find(c=>c.id===target.id)!.currentHp,by=attack[0].data.degree==='criticalSuccess'?2:1;
    if(!settled(plain)||lost-ordinary!==expect.bonus*by)throw Error('dealt '+lost+', an ordinary Strike '+ordinary);
   }else if(lost)throw Error('a miss dealt '+lost);
   const want=hit?expect.push:0,moved=Math.max(Math.abs(pushed),Math.abs(struck.y-target.y))*5;
   if(moved!==want||pushed<0)throw Error('pushed '+moved+' feet, published '+want);
   if(settled(go(initialCombatantSnapshot([{...actor,actionsRemaining:expect.cost-1},target]))))throw Error('was allowed with too few actions');
   if(settled(go(start,geometry(1,target.id) as never)))throw Error('was allowed on another turn');
   if(settled(go(initialCombatantSnapshot([{...actor,abilities:[]},target]))))throw Error('was allowed without the ability');
   seen.add(String(hit));accepted++;
  }catch(error){failures.push(entry.sourceId+' #'+trial+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===2?[]:['a hit and a miss were not both reached'],failures};
}
/** "Gains a +2 circumstance bonus to AC and Reflex until the start of its next turn." */
export const publishedGuard=(d:SourceDoc)=>{const s=textOf(d);return {ac:Number(/\+(\d) circumstance bonus to AC/.exec(s)?.[1]),reflex:/bonus to AC and Reflex/.test(s),shot:Number(/increases to \+(\d) against physical ranged attacks/.exec(s)?.[1]??0)};};
export function checkGuardEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedGuard(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[],seen=new Set<string>();
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=['last action','more actions left','another turn','already up','without the ability','no action'][trial%6],covered=random.next()<.3,label=entry.sourceId+' #'+trial+' '+way+': ';
  try{
   const actor={...brute,actionsRemaining:way==='no action'?0:way==='more actions left'?2:1,attacksThisTurn:1,...(covered?{conditions:[{name:'Shield Raised',durationRounds:1,expiresOnId:brute.id,expiresAt:'start'}]}:{}),...(way==='without the ability'?{abilities:[]}:{})} as unknown as Combatant;
   const target=foe(0,20),g=geometry(1,way==='another turn'?target.id:brute.id).strike as never,start=initialCombatantSnapshot([actor,target]);
   const chosen=chooseEnemyModifier(start,actor.id,'guard-'+trial,g,true);
   if(!!chosen!==['last action','already up'].includes(way))throw Error(chosen?'was chosen':'was not chosen');
   if(!chosen){seen.add(way);accepted++;continue;}
   const run=routeNativeDamageRequest(start,chosen,g,random)?.route;
   if(run?.kind!=='native'||run.result.status!=='completed')throw Error('did not settle');
   const up=run.result.snapshot.state.find(c=>c.id===actor.id)!,clock={effectClock:{nowSeconds:606,encounterId:'strikes'}} as never;
   if(up.actionsRemaining!==0)throw Error('left '+up.actionsRemaining+' actions');
   if(way==='already up'){
    if(chooseEnemyModifier(initialCombatantSnapshot([{...up,actionsRemaining:1},target]),actor.id,'again-'+trial,g,true))throw Error('was chosen twice');
    seen.add(way);accepted++;continue;
   }
   // The bonus is a circumstance bonus: it does not add to another one.
   const armor=(c:Combatant)=>getEffectiveAC(c,target,[c,target],new Map(),clock).ac,bare={...actor,conditions:[]} as Combatant,ac=(c:Combatant)=>armor(c)-armor(bare),plain=ac(actor),later=tickLiveCompiledEffects(up,[actor.id],'start');
   if(ac(up)!==Math.max(plain,expect.ac)||ac(tickLiveCompiledEffects(up,[target.id],'start'))!==Math.max(plain,expect.ac))throw Error('AC rose by '+ac(up)+', published '+expect.ac);
   const shot=(c:Combatant,spell=false)=>getEffectiveAC(c,target,[c,target],new Map(),{...clock as object,ranged:true,spell} as never).ac-getEffectiveAC(bare,target,[bare,target],new Map(),{...clock as object,ranged:true,spell} as never).ac;
   if(shot(up)!==Math.max(plain,expect.ac,expect.shot)||shot(up,true)!==Math.max(plain,expect.ac)||shot(later)!==plain)throw Error('AC against a shot rose by '+shot(up)+', and by '+shot(up,true)+' against a spell');
   if(ac(later)!==plain)throw Error('the bonus outlasts its next turn');
   const total=(selector:string,c:Combatant)=>liveCompiledModifiers(c,selector,undefined,{nowSeconds:606}).reduce((n,m)=>n+m.value,0);
   for(const save of ['fortitude','reflex','will'])if(total(save,up)!==(save==='reflex'&&expect.reflex?expect.ac:0)||total(save,later))throw Error(save+' changed by '+total(save,up));
   seen.add(way);accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===6?[]:['not every case was exercised'],failures};
}
/** Stygian Guardian, Hammer Block: AC bonus for an ally against one attack. */
export const publishedInterpose=(d:SourceDoc)=>{const n=[...textOf(d).matchAll(/(?:\(|a )\+(\d) circumstance bonus to AC/g)].map(m=>Number(m[1]));return {plain:n[0],greater:n[1]??n[0]};};
export function checkInterposeEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=36,expect=publishedInterpose(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[],seen=new Set<string>(),edge=footprintWidth(brute);
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=['beside','in the way','out of reach','no reaction','itself hit','declined'][trial%6],over=Math.floor(random.next()*6),label=entry.sourceId+' #'+trial+' '+way+' by '+over+': ';
  try{
   // The guardian stands at 15,15; the ally is beside it, or behind it from the archer.
   const spot=way==='out of reach'?{x:35,y:35}:way==='in the way'?{x:15+edge,y:15}:{x:15,y:15+edge},from=way==='in the way'?{x:5,y:15}:{x:spot.x-8,y:spot.y};
   const ally={...foe(1,20),id:'ally',side:'enemy',...spot} as Combatant,hit=way==='itself hit'?{...brute}:ally,guard={...brute,conditions:[],reactionAvailable:way!=='no reaction'} as Combatant;
   const cover=way==='in the way'?1:0,ac=hit.ac+cover,bow={...brute.weapons[0],id:'bow',name:'Bow',isRanged:true,rangeIncrementFt:100,reachFt:undefined,attackEffects:[],traits:[],propertyRunes:[],damageComponents:undefined,damageType:'piercing',attackBonus:ac+over-11} as unknown as Combatant['weapons'][number];
   const archer={...foe(0,20),...from,weapons:[bow],actionsRemaining:3} as Combatant,g=geometry(1,archer.id);
   let r=dispatchCombatAction(initialCombatantSnapshot([guard,ally,archer]),strikeRequest('shot-'+trial,archer.id,hit.id,'bow'),0,g,{next:()=>.5}),offered=false;
   for(let i=0;i<4&&r.snapshot.pending;i++){
    const p=r.snapshot.pending as unknown as {request:{id:string};windowId:string;choices:{id:string;actionId:string}[]},choice=p.choices.find(c=>c.actionId===INTERPOSE);offered||=!!choice;
    r=resumeCombatAction(r.snapshot,{id:'answer-'+trial+'-'+i,transactionId:p.request.id,windowId:p.windowId,choiceId:choice&&way!=='declined'?choice.id:null},r.snapshot.revision,g,{next:()=>.5});
   }
   if(!settled(r))throw Error('the shot did not settle: '+refusal(r));
   const more=way==='in the way'?expect.greater-cover:expect.plain,able=!['out of reach','no reaction','itself hit'].includes(way),turns=able&&over<more;
   if(offered!==turns)throw Error(offered?'was offered':'was not offered');
   const degree=r.snapshot.receipts.at(-1)!.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack').at(-1)?.data.degree,used=turns&&way!=='declined';
   if(degree!==(used?'failure':'success'))throw Error('the shot was a '+degree);
   if(r.snapshot.state.find(c=>c.id===guard.id)!.reactionAvailable!==(way!=='no reaction'&&!used))throw Error('its reaction was '+(used?'kept':'spent'));
   seen.add(way+turns);accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||['besidetrue','in the waytrue','declinedtrue'].every(x=>seen.has(x))?[]:['not every case was exercised'],failures};
}
/** Call to Action, Battle Cry: who hears the call, and what it gives them. */
export const publishedRally=(d:SourceDoc)=>{const s=textOf(d);return {value:Number(/a \+(\d) status bonus to attack/.exec(s)?.[1]),feet:Number(/allies within (?:@Template\[emanation\|distance:)?(\d+)/.exec(s)?.[1]),kin:/all ([a-z]+)(?:-member)? allies/.exec(s)?.[1]};};
export function checkRallyEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedRally(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe,encounter}=board(root),failures:string[]=[],seen=new Set<string>(),guild=expect.kin==='guild';
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=['kin','stranger','too far','alone','second call','attacked already'][trial%6],label=entry.sourceId+' #'+trial+' '+way+': ';
  try{
   const helper={...instantiateCreature({compendiumId:root,id:'helper',spawnX:20,spawnY:15}),...(guild&&way!=='stranger'?{guild:'trial'}:{})},fight={...encounter,enemies:[{...encounter.enemies[0],...(guild?{guild:'trial'}:{})},helper]} as CombatEncounterData;
   const leader={...brute,actionsRemaining:3,attacksThisTurn:way==='attacked already'?1:0,conditions:[]} as Combatant,friend={...initializeCombatants([],fight,[]).find(c=>c.sourceEnemyId==='helper')!,x:15+(way==='too far'?expect.feet/5+footprintWidth(brute):4),y:15,zFt:0,...(way==='stranger'?{traits:['human']}:{})} as Combatant;
   const g={...(geometry().strike as object),encounter:fight} as never,people=way==='alone'?[leader,foe(0,20)]:[leader,friend,foe(0,20)],start=initialCombatantSnapshot(people),chosen=chooseEnemyModifier(start,leader.id,'call-'+trial,g),on=way==='kin'||way==='second call';
   if(!!chosen!==on)throw Error(chosen?'was chosen':'was not chosen');
   if(!chosen){seen.add(way);accepted++;continue;}
   const run=routeNativeDamageRequest(start,chosen,g,random)?.route;
   if(run?.kind!=='native'||run.result.status!=='completed')throw Error('did not settle');
   const state=run.result.snapshot.state,at=(id:string)=>state.find(c=>c.id===id)!,gives=(c:Combatant,what:string,from=606)=>liveCompiledModifiers(c,what,undefined,{nowSeconds:from}).filter(m=>m.type==='status').reduce((n,m)=>n+m.value,0);
   for(const id of [leader.id,friend.id])for(const what of ['attack','damage'])if(gives(at(id),what)!==expect.value)throw Error(id+' has '+gives(at(id),what)+' to '+what);
   if(gives(at('foe-0'),'attack')||at(leader.id).actionsRemaining!==2)throw Error('helped a foe or cost '+(3-at(leader.id).actionsRemaining));
   for(const id of [leader.id,friend.id])if(gives(tickLiveCompiledEffects(at(id),[leader.id],'start'),'attack')||gives(tickLiveCompiledEffects(at(id),[friend.id],'start'),'attack')!==expect.value)throw Error('it does not end as the leader’s next turn starts');
   if(way==='second call'&&chooseEnemyModifier(initialCombatantSnapshot(state),leader.id,'again',g))throw Error('was chosen again while it lasts');
   seen.add(way);accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===6?[]:['not every case was exercised'],failures};
}
/** Sworn Duty: a bonus to weapon attacks and damage on its guild's business. */
export const publishedDuty=(d:SourceDoc)=>{const s=textOf(d),m=/additional (\d)d(\d+) damage/.exec(s);return {bonus:Number(/\+(\d) circumstance bonus to weapon attack/.exec(s)?.[1]),count:Number(m?.[1]),sides:Number(m?.[2])};};
export function checkDutyEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedDuty(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe,encounter}=board(root),failures:string[]=[],seen=new Set<string>(),armed=brute.weapons.find(w=>!w.isRanged&&!w.traits.includes('unarmed')),fist=brute.weapons.find(w=>w.traits.includes('unarmed'));
 if(!armed||!fist)return {...none(),gaps:['no weapon and fist to compare']};
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=['on duty','off duty','fist'][trial%3],share=[.5,.6,.7][Math.floor(random.next()*3)],weapon=way==='fist'?fist:armed,label=entry.sourceId+' #'+trial+' '+way+': ';
  try{
   const strike=(duty:boolean)=>{const fight={...encounter,enemies:[{...encounter.enemies[0],...(duty?{guildBusiness:true}:{})}]},g=geometry() as unknown as {strike:object};
    return dispatchCombatAction(initialCombatantSnapshot([{...brute,actionsRemaining:3,attacksThisTurn:0},foe(0,24)]),strikeRequest('duty-'+duty,brute.id,'foe-0',weapon.id),0,{...g,encounter:fight,strike:{...g.strike,encounter:fight}} as never,{next:()=>share});};
   const run=strike(way!=='off duty'),plain=strike(false);
   if(!settled(run)||!settled(plain))throw Error('was refused: '+refusal(run));
   const roll=(r:Run)=>r.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.before'&&e.data.kind==='attack')!.data.bonus as number,lost=(r:Run)=>5000-r.snapshot.state.find(c=>c.id==='foe-0')!.currentHp,degree=(r:Run)=>r.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.after'&&e.data.kind==='attack')!.data.degree;
   const on=way==='on duty';
   if(roll(run)-roll(plain)!==(on?expect.bonus:0))throw Error('attack rose by '+(roll(run)-roll(plain)));
   if(degree(run)!==degree(plain))throw Error('the comparison changed degree');
   const want=on?expect.count*(Math.floor(share*expect.sides)+1)*(degree(run)==='criticalSuccess'?2:/ailure/.test(String(degree(run)))?0:1):0;
   if(lost(run)-lost(plain)!==want)throw Error('dealt '+(lost(run)-lost(plain))+' more, published '+want);
   seen.add(way);accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===3?[]:['not every case was exercised'],failures};
}
/** Biomineralize: a basic save for whoever lands a critical hit with a short weapon. */
export const publishedRecoil=(d:SourceDoc)=>{const s=textOf(d),m=/deal(?:ing|s) @Damage\[(\d+)d(\d+)\[(\w+)\]\]/.exec(s),c=/@Check\[(\w+)\|dc:(\d+)\|basic/.exec(s),p=/@Damage\[([\dd]+)\[persistent,(\w+)\]\] damage on a critical failure/.exec(s);return {count:Number(m?.[1]),sides:Number(m?.[2]),type:m?.[3],save:String(c?.[1]),dc:Number(c?.[2]),bleed:p?p[1]+' '+p[2]:undefined,types:/deals (\w+) or (\w+) damage/.exec(s)?.slice(1),always:/^Each time an adjacent creature/.test(s)};};
export function checkRecoilEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,expect=publishedRecoil(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[],seen=new Set<string>();
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=expect.always?['answers','ordinary hit','no reaction','bludgeoning','stands off','kills'][trial%6]:['answers','answers','answers','reach weapon','long unarmed','bludgeoning','ordinary hit','no reaction'][trial%8],label=entry.sourceId+' #'+trial+' '+way+': ',degree=Math.floor(trial/(expect.always?6:8))%4;
  try{
   // Every d20 shows 11 and every other die its middle; the bonuses decide the rest.
   const share=.5,natural=11,traits=way==='reach weapon'||way==='stands off'?['reach']:way==='long unarmed'?['unarmed','reach']:trial%2?['unarmed']:[],blade={...brute.weapons.find(w=>!w.isRanged)!,id:'blade',name:'Blade',damageType:way==='bludgeoning'?'bludgeoning':expect.types![trial%2],damageComponents:undefined,attackEffects:[],traits,propertyRunes:[],reachFt:traits.includes('reach')?10:5,attackBonus:brute.ac-natural+(way==='ordinary hit'?2:12)};
   const near=foe(0,20),save=expect.dc-natural+[-12,-3,3,12][degree],slayer={...near,...(way==='stands off'?{x:near.x+Math.sign(near.x-brute.x),y:near.y+Math.sign(near.y-brute.y)}:{}),weapons:[blade],actionsRemaining:3,immunities:[],saves:{fortitude:0,reflex:0,will:0,[expect.save]:save}} as unknown as Combatant,dragon={...brute,currentHp:way==='kills'?1:4000,maxHp:4000,reactionAvailable:way!=='no reaction',conditions:[]} as Combatant;
   const run=dispatchCombatAction(initialCombatantSnapshot([dragon,slayer]),strikeRequest('cut-'+trial,slayer.id,dragon.id,'blade'),0,geometry(1,slayer.id),{next:()=>share});
   if(!settled(run))throw Error('the attack did not settle: '+refusal(run));
   const after=(id:string)=>run.snapshot.state.find(c=>c.id===id)!,lost=5000-after(slayer.id).currentHp,on=expect.always?!['bludgeoning','stands off'].includes(way):way==='answers'||way==='long unarmed',attack=run.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.degree;
   if(attack!==(way==='ordinary hit'?'success':'criticalSuccess'))throw Error('the attack was a '+attack);
   const total=expect.count*(Math.floor(share*expect.sides)+1),want=on?[total*2,total,Math.floor(total/2),0][degree]:0;
   if(lost!==want)throw Error('dealt '+lost+', published '+want);
   if(way!=='kills'&&after(dragon.id).reactionAvailable!==(way!=='no reaction'&&(expect.always||!on)))throw Error(on?'cost no reaction':'spent its reaction');
   const bleeds=after(slayer.id).conditions.filter(c=>c.name==='Persistent Damage').map(c=>c.damageFormula+' '+c.damageType).join();
   if(bleeds!==(on&&degree===0?expect.bleed??'':''))throw Error('left '+(bleeds||'no persistent damage'));
   seen.add(way+(on?degree:''));accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size>=12?[]:['only '+seen.size+' cases were exercised'],failures};
}
/** Blood Contract: what damage from its own weakness does to it. */
export const publishedWeaknessAnswer=(d:SourceDoc)=>{const s=textOf(d);return {weakness:/from their (\w+) weakness/.exec(s)?.[1],bleed:/@Damage\[([\dd]+)\[persistent,bleed/.exec(s)?.[1],ability:/but their ([A-Z][\w ]+?) recharges/.exec(s)?.[1]};};
export function checkWeaknessAnswerEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedWeaknessAnswer(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute}=board(root),failures:string[]=[],seen=new Set<string>(),key='monster-save:'+root+'/'+expect.ability!.toLowerCase().replace(/ /g,'-');
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=['holy','plain','other creature'][trial%3],label=entry.sourceId+' #'+trial+' '+way+': ';
  try{
   const cooling=spendAbilityResource(undefined,brute.id,key,{kind:'recharge',clock:'round',delay:{kind:'fixed',rounds:4}},{encounterId:'strikes',round:1},4);
   const hurt={...brute,currentHp:400,maxHp:400,conditions:[],abilityResources:cooling,...(way==='other creature'?{monsterSaveRoot:{...brute.monsterSaveRoot!,parentId:'none'}}:{})} as unknown as Combatant,on=way==='holy';
   const hit=(c:Combatant)=>applyCombatDamage([c],{targetId:c.id,rawDamage:10,damageType:'spirit',extra:{magical:true,damageSource:{magical:true,...(way==='plain'?{}:{sanctification:expect.weakness})}}} as never,undefined,()=>1).state[0],after=hit(hurt),twice=hit(after);
   const has=(c:Combatant,n:string)=>c.conditions.filter(k=>k.name===n);
   if(has(after,'Persistent Damage').map(c=>''+c.damageFormula+c.damageType).join()!==(on?expect.bleed+'bleed':'')||has(after,'Dazzled').length!==(on?1:0))throw Error('left '+show(after.conditions.map(c=>c.name)));
   if(on&&has(twice,'Persistent Damage').length!==1)throw Error('bleeds twice');
   if(on&&reconcileConditionDependencies(after.conditions.filter(c=>c.name!=='Persistent Damage')).length)throw Error('it stays dazzled once the bleeding stops');
   if(!after.abilityResources!.entries.some(e=>e.key===key)!==on)throw Error(on?'did not recharge '+expect.ability:'recharged '+expect.ability);
   seen.add(way);accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===3?[]:['not every case was exercised'],failures};
}
/** Trident of Dis: one Strike at a longer reach, stronger through an ally with a trait. */
export const publishedLongStrike=(d:SourceDoc)=>{const s=textOf(d),m=/additional (\d)d(\d+) (\w+) damage/.exec(s);return {strike:/makes an? ([a-z ]+?) Strike/.exec(s)?.[1],reach:Number(/reach to (\d+) feet/.exec(s)?.[1]),trait:/an? (\w+) ally between/.exec(s)?.[1],count:Number(m?.[1]),sides:Number(m?.[2])};};
export function checkLongStrikeEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedLongStrike(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),weapon=brute.weapons.find(w=>!w.isRanged&&w.name.toLowerCase()===expect.strike)!,failures:string[]=[],seen=new Set<string>(),edge=footprintWidth(brute);
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=['alone','kin between','other kin between','kin beside','too far','no action'][trial%6],share=[.5,.6,.7][Math.floor(random.next()*3)],label=entry.sourceId+' #'+trial+' '+way+': ';
  try{
   const target={...foe(0,1),x:15+edge-1+expect.reach/5+(way==='too far'?1:0),y:15} as Combatant,actor={...brute,actionsRemaining:way==='no action'?0:2,attacksThisTurn:0} as Combatant;
   const ally={...foe(1,30),id:'ally',side:'enemy',x:15+edge,y:way==='kin beside'?18:15,traits:way==='other kin between'?[]:[expect.trait!]} as Combatant,people=['alone','too far','no action'].includes(way)?[actor,target]:[actor,target,ally];
   const run=dispatchCombatAction(initialCombatantSnapshot(people),strikeVariantRequest('long-'+trial,actor.id,LONG_STRIKE,target.id,weapon.id),0,geometry(),{next:()=>share}),legal=!['too far','no action'].includes(way);
   if(settled(run)!==legal)throw Error(legal?'was refused: '+refusal(run):'was allowed');
   if(!!chooseLongStrike(actor,people,geometry().strike as never)!==legal)throw Error('the creature '+(legal?'never chooses it':'chooses it'));
   if(!legal){seen.add(way);accepted++;continue;}
   const after=run.snapshot.state.find(c=>c.id===actor.id)!;
   if(after.actionsRemaining!==1||after.attacksThisTurn!==1)throw Error('left '+after.actionsRemaining+' actions and '+after.attacksThisTurn+' attacks');
   const close={...target,x:15+edge} as Combatant,plain=dispatchCombatAction(initialCombatantSnapshot([actor,close]),strikeRequest('plain-'+trial,actor.id,target.id,weapon.id),0,geometry(),{next:()=>share});
   const lost=(r:Run)=>5000-r.snapshot.state.find(c=>c.id===target.id)!.currentHp,degree=String(run.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.degree);
   const more=lost(run)-lost(plain),want=way==='kin between'?expect.count*(Math.floor(share*expect.sides)+1)*(degree==='criticalSuccess'?2:1):0;
   if(!settled(plain)||more!==want)throw Error('dealt '+more+' more, published '+want+' ('+degree+')');
   seen.add(way);accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===6?[]:['not every case was exercised'],failures};
}
/** Addling Strike: extra damage on a Strike made right after a spell. */
export const publishedAfterCast=(d:SourceDoc)=>{const m=/additional (\d)d(\d+) (\w+) damage/.exec(textOf(d));return {count:Number(m?.[1]),sides:Number(m?.[2]),type:m?.[3]};};
export function checkAfterCastEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,expect=publishedAfterCast(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),weapon=brute.weapons.find(w=>!w.isRanged)!,failures:string[]=[],seen=new Set<string>();
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const pick=<T,>(...all:T[])=>all[Math.floor(random.next()*all.length)],way=pick('cast','cast','nothing','walked','twice'),label=entry.sourceId+' #'+trial+' '+way+': ';
  try{
   const foes=[foe(0,1),foe(1,1)],cast={kind:'spell-cast' as const,spellRank:0,casterIndex:-1,cantrip:true,grantedSelfBloodMagic:false};
   const actor={...brute,actionsRemaining:3,attacksThisTurn:0,...(way==='cast'||way==='twice'?{mostRecentAction:cast}:way==='walked'?{castBeforeThisAction:cast}:{})} as Combatant;
   const strike=(from:ReturnType<typeof initialCombatantSnapshot>,id:string,share:number)=>dispatchCombatAction(from,strikeRequest(id,brute.id,'foe-0',weapon.id),from.revision,geometry(),{next:()=>share});
   const share=pick(.5,.6,.7),plain=strike(initialCombatantSnapshot([{...actor,mostRecentAction:undefined,castBeforeThisAction:undefined} as Combatant,...foes]),'plain',share);
   let start=initialCombatantSnapshot([actor,...foes]);
   if(way==='twice'){const first=strike(start,'first',share);if(!settled(first))throw Error('the first Strike was refused');start=initialCombatantSnapshot([{...first.snapshot.state.find(c=>c.id===brute.id)!,mostRecentAction:cast,attacksThisTurn:0,actionsRemaining:3} as Combatant,...foes]);}
   const run=strike(start,'strike',share);
   if(!settled(run)||!settled(plain))throw Error('was refused: '+refusal(run));
   const lost=(r:Run)=>5000-r.snapshot.state.find(c=>c.id==='foe-0')!.currentHp,degree=String(run.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.degree);
   const more=lost(run)-lost(plain),by=degree==='criticalSuccess'?2:1,want=way==='cast'?expect.count*(Math.floor(share*expect.sides)+1)*by:0;
   if(more!==want)throw Error('dealt '+more+' more, published '+want+' ('+degree+')');
   seen.add(way);accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length?[]:['cast','nothing','walked','twice'].filter(w=>!seen.has(w)).map(w=>'not exercised: '+w),failures};
}
/** Consecrated Fists: extra damage on every Strike after a holy spell, through the next turn. */
export function checkAfterHolyCastEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,expect=publishedAfterCast(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),weapon=brute.weapons.find(w=>!w.isRanged)!,failures:string[]=[],seen=new Set<string>();
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const pick=<T,>(...all:T[])=>all[Math.floor(random.next()*all.length)],way=pick('holy','sanctified','unholy caster','ordinary','another creature'),share=pick(.5,.6,.7),label=entry.sourceId+' #'+trial+' '+way+': ';
  try{
   const caster={...brute,actionsRemaining:3,attacksThisTurn:0,traits:way==='unholy caster'?['unholy']:['holy'],...(way==='another creature'?{monsterSaveRoot:{...brute.monsterSaveRoot!,parentId:'none'}}:{})} as Combatant;
   const after=empowerAfterHolyCast(caster,{traits:way==='holy'?['holy']:way==='ordinary'?['fire']:['sanctified','spirit']}),on=way==='holy'||way==='sanctified';
   const held=after.conditions.filter(c=>c.name==='Empowered Strikes');
   if(held.length!==(on?1:0))throw Error('left '+held.length+' benefits');
   if(on&&(held[0].durationRounds!==2||held[0].expiresOnId!==brute.id||held[0].expiresAt!=='end'))throw Error('does not end with its next turn');
   if(way==='another creature'){seen.add(way);accepted++;continue;}
   const strike=(actor:Combatant,id:string)=>dispatchCombatAction(initialCombatantSnapshot([actor,foe(0,1)]),strikeRequest(id,brute.id,'foe-0',weapon.id),0,geometry(),{next:()=>share});
   const run=strike(after,'strike'),plain=strike(caster,'plain');
   if(!settled(run)||!settled(plain))throw Error('was refused: '+refusal(run));
   const lost=(r:Run)=>5000-r.snapshot.state.find(c=>c.id==='foe-0')!.currentHp,degree=String(run.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.degree);
   const more=lost(run)-lost(plain),want=on?expect.count*(Math.floor(share*expect.sides)+1)*(degree==='criticalSuccess'?2:1):0;
   if(more!==want)throw Error('dealt '+more+' more, published '+want+' ('+degree+')');
   // The Strikes are holy as long as the benefit lasts: a holy weakness answers them.
   const holy=(actor:Combatant,id:string)=>{const r=dispatchCombatAction(initialCombatantSnapshot([actor,{...foe(0,1),weaknesses:[{type:'holy',value:7}]}]),strikeRequest(id,brute.id,'foe-0',weapon.id),0,geometry(),{next:()=>share});return lost(r);};
   if(/gain the divine and holy traits/.test(textOf(doc))&&holy(after,'weak')-lost(run)!==(on?7:0))throw Error('a holy weakness added '+(holy(after,'weak')-lost(run)));
   seen.add(way);accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===5?[]:['not every case was exercised'],failures};
}
/** The ability a critical hit makes ready, as the text names it. */
export const publishedRecharge=(d:SourceDoc)=>/recharges? (?:their )?((?:[A-Z][\w']* ?)+)/.exec(textOf(d))?.[1].trim();
export function checkRechargeEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=32,expect=publishedRecharge(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],published=lookupCreature(root),gap=placementGap(root);
 if(!published||gap)return {...none(),gaps:[gap??'creature is not in the runtime bestiary']};
 const {brute,geometry,foe,encounter}=board(root),ability=published.abilities.find(a=>a.name===expect),slug=ability&&('slug' in ability&&ability.slug||ability.name.toLowerCase().replace(/ /g,'-')),key='monster-save:'+root+'/'+slug;
 const breath=ability&&bindPublishedMonsterSave(brute,key,geometry().strike);
 if(!breath)return {...none(),gaps:['the ability it recharges has no live action']};
 const weapons=brute.weapons.filter(w=>!w.isRanged&&!strikeWeaponTraitIssue(brute,w,encounter)&&!strikeWeaponEffectIssue(brute,w));
 if(!weapons.length)return {...none(),gaps:['no melee Strike is native']};
 // "Or regain one expended spontaneous spell slot": the spell it casts from them.
 const choice=/\bchooses to either\b.*\bor regain one expended spontaneous spell slot\b/.test(textOf(doc)),cast=choice?brute.abilities?.find(a=>a.type==='spell'&&a.spell?.id.startsWith('prepared-')):undefined;
 if(choice&&!cast)return {...none(),gaps:['no spell is cast from the slots it regains']};
 const slot=cast&&enemySaveSpellId(brute.sourceEnemyId!,cast),cases=choice?8:4;
 const failures:string[]=[],seen=new Set<string>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials||trial<trials*(choice?16:8)&&seen.size<cases;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),weapon=weapons[roll(weapons.length)],round=2+roll(3),cools=roll(4)>0,clock=(r:number)=>({encounterId:encounter.id,round:r,nowSeconds:600+6*r});
  const used=slot?roll(3)>0:false,left=choice?1+roll(3):3,delay=choice&&roll(2)?2:3;
  const cooled=cools?spendAbilityResource(undefined,brute.id,key,breath.frequency,clock(round-1),delay):undefined;
  const resources=used?spendAbilityResource(cooled,brute.id,slot!,cast!.frequency!,clock(round-1)):cooled;
  const actor={...brute,actionsRemaining:left,...(resources?{abilityResources:resources}:{})} as Combatant,ac=weapon.attackBonus+[2,10,30][roll(3)];
  const label=entry.sourceId+' #'+trial+' '+weapon.name+(cools?'':' ready');
  try{
   const run=dispatchCombatAction(initialCombatantSnapshot([actor,foe(0,ac)]),strikeRequest('strike-'+trial,brute.id,'foe-0',weapon.id),0,geometry(round),random);
   if(!settled(run))throw Error('the Strike was refused: '+refusal(run));
   ran++;
   const receipt=run.snapshot.receipts.at(-1)!,critical=receipt.events.some(e=>e.type==='check.after'&&e.data.kind==='attack'&&e.data.degree==='criticalSuccess'),after=run.snapshot.state.find(c=>c.id===brute.id)!;
   const waits=!!after.abilityResources&&!!abilityResourceIssue(after.abilityResources,brute.id,key,breath.frequency,clock(round));
   const spent=!!after.abilityResources?.entries.some(e=>e.key===slot);
   // The breath, unless it is ready already, or there is no action left for it now and it is ready next turn.
   const takesSlot=critical&&used&&(!cools||left-1<2&&delay===2),takesBreath=critical&&cools&&!takesSlot;
   if(waits!==(cools&&!takesBreath))throw Error((critical?'a critical hit':'no critical hit')+' left it '+(waits?'recharging':'ready'));
   if(spent!==(used&&!takesSlot))throw Error('its spell slot is '+(spent?'still spent':'back'));
   if(receipt.changes.some(c=>c.type===STRIKE_CRITICAL_RECHARGE)!==(takesSlot||takesBreath))throw Error('the receipt does not say so');
   seen.add(critical+' '+cools+(choice?' '+used:''));accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials:ran,accepted,gaps:failures.length||seen.size===cases?[]:['critical hits were not reached'],failures};
}

/** "Gains 2 extra reactions each round that it can use only to make Reactive Strikes." */
export const publishedExtraReactions=(d:SourceDoc)=>{const s=textOf(d);return {extra:Number(/gains (\d) extra reactions/.exec(s)?.[1]??(/gains an extra reaction/.test(s)?1:NaN))};};
export function checkExtraReactionsEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=12,expect=publishedExtraReactions(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[],seen=new Set<string>(),edge=footprintWidth(brute);
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=['one after another','one long walk','without the ability'][trial%3],label=entry.sourceId+' #'+trial+' '+way+': ';
  try{
   const owner={...brute,abilities:way==='without the ability'?brute.abilities!.filter(a=>a.name!==doc.name):brute.abilities,currentHp:4000,maxHp:4000,reactionAvailable:true,sourceScopedEffects:[]} as Combatant,ready=()=>grantTurnReactions(owner,geometry().encounter.id);
   const heads:string[]=[],step=(state:Combatant[],id:string,path:readonly [number,number][])=>{
    const walker=state.find(c=>c.id===id)!,g=geometry(1,id),to=path.at(-1)!;
    let r=dispatchCombatAction(initialCombatantSnapshot(state),moveRequest('walk-'+id,id,'stride',to[0],to[1],[walker.x+','+walker.y,...path.map(p=>p.join())]),0,g as never,{next:()=>.6}),used=0;
    for(let n=0;r.snapshot.pending&&n<12;n++){const p=r.snapshot.pending;r=resumeCombatAction(r.snapshot,{id:'d'+n,transactionId:p.request.id,windowId:p.windowId,choiceId:p.choices[0].id},r.snapshot.revision,g as never,{next:()=>.6});}
    for(const e of r.snapshot.receipts.at(-1)?.events??[])if(e.type==='check.after'&&e.data.kind==='attack'&&e.actorId===brute.id){used++;heads.push(brute.weapons.find(w=>w.id===e.data.weaponId)!.name);}
    if(!settled(r))throw Error('the walk did not settle: '+refusal(r));
    return {state:r.snapshot.state,used};
   };
   const x=15+edge,rows=[13,14,15,16,17,18].map((y,i)=>({...foe(0,1),id:'w'+i,name:'W'+i,x,y,actionsRemaining:3,speedFt:60} as Combatant));
   if(way==='one long walk'){
    const w={...rows[0],y:14} as Combatant,{used}=step([ready(),w],w.id,[[x,15],[x,16],[x,17],[x,18]]);
    if(used!==1)throw Error('one Stride drew '+used+' Reactive Strikes');
   }else{
    let state:Combatant[]=[ready(),...rows],total=0;
    // Each leaves the space beside it, one Stride at a time.
    for(const w of rows){const s=step(state,w.id,[[x+1,w.y]]);state=[...s.state];total+=s.used;}
    const want=way==='without the ability'?1:1+expect.extra;
    if(total!==want)throw Error('made '+total+' Reactive Strikes in a round, published '+want);
    const named=brute.weapons.filter(w=>/jaws|horns/i.test(w.name)).length>1;
    if(named&&new Set(heads).size!==heads.length)throw Error('used a head twice: '+heads.join());
    const next=grantTurnReactions({...state.find(c=>c.id===brute.id)!,reactionAvailable:true,sourceScopedEffects:[]},geometry().encounter.id);
    if(!step([next,{...rows[2]}],rows[2].id,[[x+1,rows[2].y]]).used)throw Error('it does not get them back');
   }
   seen.add(way);accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 void random;
 return {...none(),trials,accepted,gaps:failures.length||seen.size===3?[]:['not every case was exercised'],failures};
}

/** "Attempts a DC 17 flat check. On a success, the triggering attack becomes a normal hit." */
export const publishedCriticalWard=(d:SourceDoc)=>({dc:Number(/@Check\[flat\|dc:(\d+)\]/.exec(textOf(d))?.[1])});
export function checkCriticalWardEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedCriticalWard(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[],seen=new Set<string>();
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=['critical','critical','no reaction','ordinary hit','without the ability'][trial%5],face=expect.dc-1+(trial%2)+Math.floor(random.next()*2)*(trial%2?1:-1),label=entry.sourceId+' #'+trial+' '+way+' flat '+face+': ';
  try{
   const near=foe(0,20),blade={...brute.weapons.find(w=>!w.isRanged)!,id:'blade',name:'Blade',damageDice:1,damageDie:20,damageBonus:0,damageType:'spirit',damageComponents:undefined,attackEffects:[],traits:[],propertyRunes:[],reachFt:5,attackBonus:brute.ac-10+(way==='ordinary hit'?0:12)};
   // The attack shows 10, the flat check and every later die the wanted face.
   let first=true;const dice:RandomSource={next:()=>{if(first){first=false;return 9.5/20;}return (face-.5)/20;}};
   const dragon={...brute,currentHp:4000,maxHp:4000,resistances:[],immunities:[],conditions:[],reactionAvailable:way!=='no reaction',abilities:way==='without the ability'?[]:brute.abilities} as Combatant,slayer={...near,weapons:[blade],actionsRemaining:3} as unknown as Combatant;
   const run=dispatchCombatAction(initialCombatantSnapshot([dragon,slayer]),strikeRequest('cut-'+trial,slayer.id,dragon.id,'blade'),0,geometry(1,slayer.id),dice);
   if(!settled(run))throw Error('the attack did not settle: '+refusal(run));
   const after=run.snapshot.state.find(c=>c.id===dragon.id)!,degree=run.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.degree,asked=way==='critical',want=way==='ordinary hit'||asked&&face>=expect.dc?'success':'criticalSuccess';
   if(degree!==want)throw Error('the attack was a '+degree+', by its text a '+want);
   // Without the flat check the damage die is the second one, with the same face.
   if(4000-after.currentHp!==face*(want==='success'?1:2))throw Error('it lost '+(4000-after.currentHp));
   if(after.reactionAvailable!==(way!=='no reaction'&&!asked))throw Error(asked?'it cost no reaction':'it spent its reaction');
   seen.add(way+(asked?want:''));accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===5?[]:['only '+seen.size+' cases were exercised'],failures};
}

/** The printed line of Engulf; the rest is the glossary's: Grabbed, Slowed 1, no air, and three ways to be rid of it. */
export const publishedEngulfText=(d:SourceDoc)=>{const s=String(d.system.description?.value),m=/@Damage\[\(?(\d+)d(\d+)\)?\[(\w+)\]/.exec(s);return {dc:Number(/@Check\[reflex\|dc:(\d+)/.exec(s)?.[1]),count:Number(m?.[1]),sides:Number(m?.[2]),type:String(m?.[3]),escape:Number(/escape dc=(\d+)/.exec(s)?.[1]),rupture:Number(/Rupture (\d+)/.exec(s)?.[1])};};
export function checkEngulfEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedEngulfText(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[],seen=new Set<string>(),edge=footprintWidth(brute),speed=Math.floor(brute.speedFt/5);
 let accepted=0;
 trials=Math.max(trials,32);
 for(let trial=0;trial<trials;trial++){
  const way=['beside it','one Stride','two Strides','too far','too big','already full','two at once','room for one'][trial%8],face=[1,7,13,19][Math.floor(trial/8)%4],bonus=expect.dc-10,label=entry.sourceId+' #'+trial+' '+way+' '+face+': ';
  try{
   const away=way==='one Stride'?speed:way==='two Strides'?2*speed:way==='too far'?2*speed+1:0;
   const prey={...foe(0,20),x:15+edge+away,y:15,size:way==='too big'?'Gargantuan':'Medium',saves:{fortitude:0,reflex:bonus,will:0},aquaticBreathing:'air',currentHp:5000,maxHp:5000,immunities:[],actionsRemaining:3} as unknown as Combatant;
   const tar={...brute,size:way==='too big'?'Huge':brute.size,actionsRemaining:3,attacksThisTurn:0,currentHp:4000,maxHp:4000,conditions:[]} as Combatant;
   // Its space holds a Medium creature in each square of the map.
   const inside=Array.from({length:way==='already full'?edge*edge:way==='room for one'?edge*edge-1:0},(_,n)=>({...foe(1,20),id:'inside-'+n,x:tar.x,y:tar.y,zFt:tar.zFt,conditions:[{name:'Grabbed',sourceId:tar.id,applicationId:'x',spellDC:expect.escape,internalContainment:{source:entry.sourceId,rupture:expect.rupture,damage:{dice:expect.count,die:expect.sides,bonus:0,type:expect.type},rescueActions:0}}]}) as unknown as Combatant),second=way==='two at once'||way==='room for one'?[{...prey,id:'second',y:prey.y+1}]:[];
   const people=[tar,prey,...second,...inside],g=geometry(),dice:RandomSource={next:()=>(face-.5)/20};
   const choice=chooseEngulf(tar,people,[prey],g as never),legal=!['too far','too big','already full'].includes(way);
   if(!!choice!==legal)throw Error(choice?'was chosen':'was not chosen');
   if(!choice){
    if(settled(dispatchCombatAction(initialCombatantSnapshot(people),engulfRequest('try-'+trial,tar.id,{targetId:prey.id,stops:[]}),0,g as never,dice)))throw Error('was allowed');
    seen.add(way);accepted++;continue;
   }
   if(choice.stops.length!==(way==='one Stride'?1:way==='two Strides'?2:0))throw Error('takes '+choice.stops.length+' Strides');
   const run=dispatchCombatAction(initialCombatantSnapshot(people),engulfRequest('engulf-'+trial,tar.id,choice),0,g as never,dice);
   if(!settled(run))throw Error('was refused: '+refusal(run));
   const after=(id:string)=>run.snapshot.state.find(c=>c.id===id)!,victim=after(prey.id),caught=face+bonus<expect.dc||face===1,rolled=expect.count*(Math.floor((face-.5)/20*expect.sides)+1);
   if(after(tar.id).actionsRemaining!==1)throw Error('it cost '+(3-after(tar.id).actionsRemaining)+' actions');
   if(5000-victim.currentHp!==(caught?rolled:0))throw Error('dealt '+(5000-victim.currentHp)+', published '+(caught?rolled:0));
   const names=victim.conditions.map(c=>c.name+(c.value??'')).sort().join();
   if(names!==(caught?'Grabbed,Slowed1':''))throw Error('left '+(names||'nothing'));
   for(const other of second){
    const now=after(other.id),taken=caught&&way==='two at once';
    if(now.conditions.some(c=>c.name==='Grabbed')!==taken||other.currentHp-now.currentHp!==(taken?rolled:0))throw Error(way+': the second '+(taken?'is not taken':'is taken')+' and loses '+(other.currentHp-now.currentHp));
   }
   if(!caught){if(victim.x!==prey.x||victim.y!==prey.y)throw Error('moved who it missed');seen.add(way+'-');accepted++;continue;}
   const [hold]=escapeChoices(victim,run.snapshot.state,()=>0);
   if(hold?.dc!==expect.escape)throw Error('Escape DC '+hold?.dc+', published '+expect.escape);
   if(encounterOutcome([{...after(tar.id),defeated:true},victim],{objectives:[]},[])!=='active')throw Error('nobody has to be cut out of it');
   // The end of its turn inside, then a blow from inside just short of the Rupture value and one that meets it.
   const end=executeEndTurn(run.snapshot,endTurnRequest('end-'+trial,prey.id),{turnOwnerId:prey.id,round:1,encounterId:'strikes',encounterStartSeconds:0,sizeGeometry:{encounter:g.encounter,tileMap:g.tileMap},auraGeometry:{encounter:g.encounter,lightSources:[],darknessZones:[]}} as never,run.snapshot.revision,dice);
   if(end.status!=='completed'||victim.currentHp-end.snapshot.state.find(c=>c.id===prey.id)!.currentHp!==rolled)throw Error('a turn inside costs '+(end.status==='completed'?victim.currentHp-end.snapshot.state.find(c=>c.id===prey.id)!.currentHp:end.status)+', published '+rolled);
   for(const [amount,free] of [[expect.rupture-1,false],[expect.rupture,true]] as const){
    const fist={...brute.weapons.find(w=>!w.isRanged)!,id:'fist',name:'Fist',damageDice:0,damageDie:4,damageBonus:amount,damageType:'slashing',damageComponents:[{formula:String(amount),type:'slashing'}],attackEffects:[],traits:['unarmed'],propertyRunes:[],reachFt:5,attackBonus:brute.ac-9};
    const cut=dispatchCombatAction(initialCombatantSnapshot([{...after(tar.id),immunities:[],resistances:[],weaknesses:[],reactionAvailable:false},{...victim,actionsRemaining:3,weapons:[fist]}] as unknown as Combatant[]),strikeRequest('cut-'+trial+amount,prey.id,tar.id,'fist'),0,geometry(1,prey.id) as never,{next:()=>.5});
    if(!settled(cut))throw Error('it cannot be cut from inside: '+refusal(cut));
    const out=!cut.snapshot.state.find(c=>c.id===prey.id)!.conditions.some(c=>c.name==='Grabbed'),lost=4000-cut.snapshot.state.find(c=>c.id===tar.id)!.currentHp;
    if(lost!==amount)continue;
    if(out!==free)throw Error(amount+' damage from inside '+(out?'frees it':'does not free it'));
   }
   seen.add(way+'+');accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 void random;
 return {...none(),trials,accepted,gaps:failures.length||seen.size>=8?[]:['only '+seen.size+' cases were exercised'],failures};
}
/** Critical Vulnerability: critical hits stack a condition up to a printed cap. */
export const publishedCriticalVulnerability=(d:SourceDoc)=>{const s=textOf(d).replace(/@UUID\[[^\]]+\]\{([^}]+)\}/g,'$1'),m=/making it (Clumsy|Enfeebled|Stupefied|Drained) (\d) until repaired\. Additional critical hits increase this value, up to \1 (\d)/.exec(s);return {condition:m?.[1]??'',value:Number(m?.[2]),max:Number(m?.[3])};};
export function checkCriticalVulnerabilityEntry(entry:CompiledEntry,doc:SourceDoc,expect=publishedCriticalVulnerability(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[];
 const sword={...brute.weapons[0],id:'sword',name:'Sword',isRanged:false,reachFt:5,damageDice:1,damageDie:4,damageBonus:1,damageType:'slashing',damageComponents:[{formula:'1d4+1',type:'slashing'}],attackEffects:[],traits:[],propertyRunes:[]} as unknown as Combatant['weapons'][number];
 const hit=(defender:Combatant,bonus:number,id:string)=>{
  const attacker={...foe(0,20),weapons:[{...sword,attackBonus:bonus}],actionsRemaining:3} as Combatant;
  return dispatchCombatAction(initialCombatantSnapshot([defender,attacker]),strikeRequest(id,attacker.id,defender.id,'sword'),0,geometry(1,attacker.id),{next:()=>.5});
 };
 let trials=0,accepted=0;
 try{
  // Normal hit does not apply the condition.
  trials++;
  const base={...brute,currentHp:4000,maxHp:4000,conditions:[],reactionAvailable:false} as Combatant;
  const normal=hit(base,base.ac-10,'vuln-normal');
  if(!settled(normal))throw Error('normal hit refused: '+refusal(normal));
  const afterNormal=normal.snapshot.state.find(c=>c.id===base.id)!;
  if(afterNormal.conditions.some(c=>c.name===expect.condition))throw Error('normal hit applied '+expect.condition);
  accepted++;
  // Repeated critical hits increment up to max and cap there.
  let cur=base;
  const steps=Math.ceil(expect.max/expect.value)+1;
  for(let i=1;i<=steps;i++){
   trials++;
   const want=Math.min(expect.max,i*expect.value);
   const crit=hit({...cur,ac:10},20,'vuln-crit-'+i);
   if(!settled(crit))throw Error('crit '+i+' refused: '+refusal(crit));
   cur=crit.snapshot.state.find(c=>c.id===base.id)!;
   const got=cur.conditions.find(c=>c.name===expect.condition)?.value??0;
   if(got!==want)throw Error('after crit '+i+' got '+expect.condition+' '+got+', expected '+want);
   accepted++;
  }
  // Without the passive ability, a critical hit does not apply it.
  trials++;
  const stripped=hit({...base,abilities:[],ac:10},20,'vuln-stripped');
  if(!settled(stripped))throw Error('stripped crit refused: '+refusal(stripped));
  if(stripped.snapshot.state.find(c=>c.id===base.id)!.conditions.some(c=>c.name===expect.condition))throw Error('applied without ability');
  accepted++;
 }catch(error){failures.push(entry.sourceId+': '+(error instanceof Error?error.message:String(error)));}
 return {...none(),trials,accepted,failures};
}
/** Contact save on unarmed melee Strike (So Many Lice). */
export const publishedContactSave=(d:SourceDoc)=>{const s=textOf(d).replace(/@UUID\[[^\]]+\]\{([^}]+)\}/g,'$1'),m=/@Check\[(fortitude|reflex|will)\|dc:(\d+)\]/.exec(s),c=/is (Stupefied|Sickened|Clumsy|Enfeebled|Dazzled) (\d)/.exec(s);return {save:m?.[1]??'',dc:Number(m?.[2]),condition:c?.[1]??'',value:Number(c?.[2])};};
export function checkContactSaveEntry(entry:CompiledEntry,doc:SourceDoc,expect=publishedContactSave(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[];
 const fist={id:'fist',name:'Fist',isRanged:false,reachFt:5,attackBonus:brute.ac+10,damageDice:1,damageDie:4,damageBonus:1,damageType:'bludgeoning',damageComponents:[{formula:'1d4+1',type:'bludgeoning'}],attackEffects:[],traits:['unarmed'],propertyRunes:[]} as unknown as Combatant['weapons'][number];
 const sword={...fist,id:'sword',name:'Sword',traits:[]};
 let trials=0,accepted=0;
 try{
  const runHit=(attacker:Combatant,defender:Combatant,weaponId:string,id:string,die:number)=>{
   const r=dispatchCombatAction(initialCombatantSnapshot([defender,attacker]),strikeRequest(id,attacker.id,defender.id,weaponId),0,geometry(1,attacker.id),{next:()=>die});
   if(!settled(r))throw Error(id+' refused: '+refusal(r));
   return r.snapshot.state;
  };
  const base={...brute,currentHp:4000,maxHp:4000,conditions:[],reactionAvailable:false} as Combatant;
  // Living unarmed attacker fails save -> gets condition.
  trials++;
  const failAtt={...foe(0,20),traits:['human'],saves:{fortitude:0,reflex:0,will:0},weapons:[fist],actionsRemaining:3} as Combatant;
  const afterFail=runHit(failAtt,base,'fist','contact-fail',0.01).find(c=>c.id===failAtt.id)!;
  if(afterFail.conditions.find(c=>c.name===expect.condition)?.value!==expect.value)throw Error('failed save did not apply '+expect.condition+' '+expect.value);
  accepted++;
  // Living unarmed attacker succeeds save -> no condition.
  trials++;
  const passAtt={...foe(0,20),traits:['human'],saves:{fortitude:30,reflex:30,will:30},weapons:[fist],actionsRemaining:3} as Combatant;
  if(runHit(passAtt,base,'fist','contact-pass',0.95).find(c=>c.id===passAtt.id)!.conditions.some(c=>c.name===expect.condition))throw Error('passed save applied condition');
  accepted++;
  // Armed weapon Strike does not trigger contact save.
  trials++;
  const armed={...failAtt,weapons:[sword]};
  if(runHit(armed,base,'sword','contact-armed',0.01).find(c=>c.id===armed.id)!.conditions.some(c=>c.name===expect.condition))throw Error('armed strike triggered contact save');
  accepted++;
  // Construct attacker (non-living) does not trigger contact save.
  trials++;
  const construct={...failAtt,traits:['construct']};
  if(runHit(construct,base,'fist','contact-construct',0.01).find(c=>c.id===construct.id)!.conditions.some(c=>c.name===expect.condition))throw Error('construct triggered living-only contact save');
  accepted++;
 }catch(error){failures.push(entry.sourceId+': '+(error instanceof Error?error.message:String(error)));}
 return {...none(),trials,accepted,failures};
}
/** Ally check bonus reaction on an ally's attack roll (Quick Lesson). */
export const publishedAllyCheckBonus=(d:SourceDoc)=>{const m=/grants the ally a \+(\d) (circumstance|status) bonus/.exec(textOf(d));return {bonus:Number(m?.[1]),type:m?.[2]??''};};
export function checkAllyCheckBonusEntry(entry:CompiledEntry,doc:SourceDoc,expect=publishedAllyCheckBonus(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[];
 const sword={id:'sword',name:'Sword',isRanged:false,reachFt:5,attackBonus:10,damageDice:1,damageDie:4,damageBonus:1,damageType:'slashing',damageComponents:[{formula:'1d4+1',type:'slashing'}],attackEffects:[],traits:[],propertyRunes:[]} as unknown as Combatant['weapons'][number];
 let trials=0,accepted=0;
 try{
  const runAid=(deaf:boolean,hasReaction:boolean,accept:boolean,id:string)=>{
   const teacher={...brute,x:15,y:15,conditions:[],reactionAvailable:hasReaction} as Combatant;
   const ally={...foe(1,20),id:'ally',side:'enemy',x:16,y:15,conditions:deaf?[{name:'Deafened'}]:[],weapons:[sword],actionsRemaining:3} as Combatant;
   const target={...foe(0,22),id:'target',side:'pc',x:17,y:15,reactionAvailable:false} as Combatant;
   const g=geometry(1,ally.id);
   let r=dispatchCombatAction(initialCombatantSnapshot([teacher,ally,target]),strikeRequest(id,ally.id,target.id,'sword'),0,g,{next:()=>.5}),offered=false;
   for(let i=0;i<4&&r.snapshot.pending;i++){
    const p=r.snapshot.pending as unknown as {request:{id:string};windowId:string;choices:{id:string;actionId:string}[]},choice=p.choices.find(c=>c.actionId===ALLY_CHECK_BONUS);
    offered||=!!choice;
    r=resumeCombatAction(r.snapshot,{id:id+'-'+i,transactionId:p.request.id,windowId:p.windowId,choiceId:choice&&accept?choice.id:null},r.snapshot.revision,g,{next:()=>.5});
   }
   if(!settled(r))throw Error(id+' did not settle: '+refusal(r));
   return {offered,total:Number(r.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.total),reactionLeft:r.snapshot.state.find(c=>c.id===teacher.id)!.reactionAvailable};
  };
  trials++;
  const plain=runAid(false,true,false,'aid-decline');
  if(!plain.offered||!plain.reactionLeft)throw Error('decline case failed: '+show(plain));
  accepted++;
  trials++;
  const boosted=runAid(false,true,true,'aid-accept');
  if(!boosted.offered||boosted.reactionLeft||boosted.total!==plain.total+expect.bonus)throw Error('accept case failed: '+show(boosted)+' vs '+show(plain));
  accepted++;
  trials++;
  const deaf=runAid(true,true,true,'aid-deaf');
  if(deaf.offered)throw Error('offered to deafened ally');
  accepted++;
  trials++;
  const spent=runAid(false,false,true,'aid-spent');
  if(spent.offered)throw Error('offered without reaction');
  accepted++;
 }catch(error){failures.push(entry.sourceId+': '+(error instanceof Error?error.message:String(error)));}
 return {...none(),trials,accepted,failures};
}
/** Movement departure trip reaction (Kneecapper). */
export const publishedMoveTrip=(d:SourceDoc)=>{const s=textOf(d),m=/Trigger An? (Tiny|Small|Medium|Large|Huge|Gargantuan) creature/.exec(s),k=/@Check\[([a-z]+)\|defense:(reflex|fortitude|will)\]/.exec(s);return {size:m?.[1]??'',skill:k?.[1]??'',defense:k?.[2]??''};};
export function checkMoveTripEntry(entry:CompiledEntry,doc:SourceDoc,expect=publishedMoveTrip(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[];
 let trials=0,accepted=0;
 try{
  const runMove=(size:Combatant['size'],reflex:number,hasReaction:boolean,id:string)=>{
   const reactor={...brute,x:15,y:15,conditions:[],reactionAvailable:hasReaction} as Combatant;
   const mover={...foe(0,20),id:'mover',side:'pc',size,x:16,y:15,speedFt:25,actionsRemaining:3,saves:{fortitude:10,reflex,will:10}} as Combatant;
   const g=geometry(1,mover.id);
   let r=dispatchCombatAction(initialCombatantSnapshot([reactor,mover]),moveRequest(id,mover.id,'stride',18,15),0,g,{next:()=>.5}),offered=false;
   for(let i=0;i<4&&r.snapshot.pending;i++){
    const p=r.snapshot.pending as unknown as {request:{id:string};windowId:string;choices:{id:string;actionId:string}[]},choice=p.choices.find(c=>c.actionId===MOVE_TRIP);
    offered||=!!choice;
    r=resumeCombatAction(r.snapshot,{id:id+'-'+i,transactionId:p.request.id,windowId:p.windowId,choiceId:choice?choice.id:null},r.snapshot.revision,g,{next:()=>.5});
   }
   if(r.route.route!=='resolver'||r.route.result.status!=='completed'&&r.route.result.status!=='disrupted')throw Error(id+' did not settle: '+refusal(r));
   const after=r.snapshot.state;
   return {offered,status:r.route.result.status,prone:after.find(c=>c.id===mover.id)!.conditions.some(c=>c.name==='Prone'),reactionLeft:after.find(c=>c.id===reactor.id)!.reactionAvailable};
  };
  trials++;
  const tripped=runMove(expect.size as Combatant['size'],0,true,'trip-hit');
  if(!tripped.offered||!tripped.prone||tripped.reactionLeft)throw Error('hit case failed: '+show(tripped));
  accepted++;
  trials++;
  const missed=runMove(expect.size as Combatant['size'],40,true,'trip-miss');
  if(!missed.offered||missed.prone||missed.reactionLeft||missed.status!=='completed')throw Error('miss case failed: '+show(missed));
  accepted++;
  trials++;
  const wrongSize=runMove(expect.size==='Large'?'Medium':'Large',0,true,'trip-size');
  if(wrongSize.offered||wrongSize.status!=='completed')throw Error('offered against wrong size');
  accepted++;
  trials++;
  const spent=runMove(expect.size as Combatant['size'],0,false,'trip-spent');
  if(spent.offered||spent.status!=='completed')throw Error('offered without reaction');
  accepted++;
 }catch(error){failures.push(entry.sourceId+': '+(error instanceof Error?error.message:String(error)));}
 return {...none(),trials,accepted,failures};
}
/** One-action bleed followup after a successful named Strike (Blood Draw). */
export const publishedFollowupBleed=(d:SourceDoc)=>{const s=textOf(d),m=/successful ([\w ]+?) Strike[^.]+\. The target takes @Damage\[(\d+d\d+)\[bleed\]\](?: \(or @Damage\[(\d+d\d+)\[bleed\]\] if the target is an? ([a-z]+)\))?/.exec(s);return {weapon:m?.[1]??'',formula:m?.[2]??'',traitFormula:m?.[3],trait:m?.[4]};};
export function checkFollowupBleedEntry(entry:CompiledEntry,doc:SourceDoc,expect=publishedFollowupBleed(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[];
 const weapon=brute.weapons.find(w=>w.name.toLowerCase().replace(/s$/,'')===expect.weapon.toLowerCase().replace(/s$/,''));
 if(!weapon)return {...none(),gaps:['creature has no ready melee Strike']};
 let trials=0,accepted=0;
 try{
  const runBleed=(traits:string[],id:string)=>{
   const fly={...brute,x:15,y:15,actionsRemaining:3,conditions:[],weapons:brute.weapons.map(w=>w.id===weapon.id?{...w,attackBonus:40,attackEffects:[]}:w)} as Combatant;
   const target={...foe(0,10),id:'prey',side:'pc',x:16,y:15,traits,immunities:[]} as Combatant;
   const g=geometry(1,fly.id);
   const hit=dispatchCombatAction(initialCombatantSnapshot([fly,target]),strikeRequest(id+'-hit',fly.id,target.id,weapon.id),0,g,{next:()=>.5});
   if(!settled(hit))throw Error(id+' strike refused: '+refusal(hit));
   const draw=dispatchCombatAction(hit.snapshot,followupBleedRequest(id+'-draw',fly.id,target.id),hit.snapshot.revision,g,{next:()=>.5});
   if(!settled(draw))throw Error(id+' bleed refused: '+refusal(draw));
   const prey=draw.snapshot.state.find(c=>c.id===target.id)!;
   return {bleed:prey.conditions.find(c=>c.name==='Persistent Damage'&&c.damageType==='bleed')?.damageFormula,actionsLeft:draw.snapshot.state.find(c=>c.id===fly.id)!.actionsRemaining};
  };
  trials++;
  const normal=runBleed(['human'],'bleed-human');
  if(normal.bleed!==expect.formula||normal.actionsLeft!==1)throw Error('human bleed failed: '+show(normal));
  accepted++;
  if(expect.trait&&expect.traitFormula){
   trials++;
   const animal=runBleed([expect.trait],'bleed-trait');
   if(animal.bleed!==expect.traitFormula||animal.actionsLeft!==1)throw Error('trait bleed failed: '+show(animal));
   accepted++;
  }
  trials++;
  const unprimed=dispatchCombatAction(initialCombatantSnapshot([{...brute,actionsRemaining:3} as Combatant,foe(0,10)]),followupBleedRequest('bleed-unprimed',brute.id,'foe-0'),0,geometry(1,brute.id),{next:()=>.5});
  if(settled(unprimed))throw Error('allowed without prior successful Strike');
  accepted++;
 }catch(error){failures.push(entry.sourceId+': '+(error instanceof Error?error.message:String(error)));}
 return {...none(),trials,accepted,failures};
}
/** Rubble Stride: ignores difficult terrain caused by rocks or rubble. */
export function checkRubbleStrideEntry(entry:CompiledEntry,doc:SourceDoc):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute}=board(root),failures:string[]=[];
 const stone={x:1,y:1,terrain:'difficult' as const,ancestryTerrainCause:'stone' as const};
 const foliage={x:1,y:1,terrain:'difficult' as const,ancestryTerrainCause:'foliage' as const};
 const cases:[string,boolean,boolean][]=[
  ['stone difficult',ignoresMonsterTerrain(brute,stone),true],
  ['foliage difficult',ignoresMonsterTerrain(brute,foliage),false],
  ['without ability',ignoresMonsterTerrain({...brute,abilities:[]},stone),false],
 ];
 for(const [label,got,want] of cases)if(got!==want)failures.push(entry.sourceId+' '+label+': got '+got+', expected '+want);
 void doc;
 return {...none(),trials:cases.length,accepted:cases.length-failures.length,failures};
}
