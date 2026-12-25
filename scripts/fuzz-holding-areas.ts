// Headless execution of spells whose area grabs whoever fails its save and
// hurts those it still holds when its caster Sustains it (slice 4.2). Several
// creatures save with different results, save again as their turns end, Escape,
// are taken out of the area, or stay until it ends. Who is held, how, and what
// a Sustain costs them is worked out from the pinned text alone.
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import {compiledAreaSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {escapeChoices,settleEscapeConditions} from '../src/lib/rules/integration/conditionRecoveryActions';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {sustainTerrainRequest} from '../src/lib/rules/integration/terrainSustain';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {Combatant,CombatEncounterData,SpellcasterProfile} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {person,type ReactionResult} from './fuzz-reaction-entries';
import {degreeOf} from './fuzz-spell-saves';

type Hold='Grabbed'|'Restrained';
const words=(html:string)=>html.replace(/@UUID\[[^\]]*\.([^.\]]+)\]/g,'$1').replace(/@Damage\[(\d+d\d+)\[(\w+)\]\]/g,'$1 $2').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
const HURTS=/The first time each round you Sustain this spell, each creature still Grabbed by the \w+ takes (\d+)d(\d+) (\w+) damage, and each creature Restrained by the \w+ takes (\d+)d(\d+) \w+ damage\./;
export const holdsInArea=(doc:SourceDoc):boolean=>HURTS.test(words(doc.system.description.value));
const show=(v:unknown)=>JSON.stringify(v),labels=['criticalFailure','failure','success','criticalSuccess'],health=5000,meId='comb-pc-caster';

/** The harness's own tests change the document, never the entry. */
export function checkHoldingAreaEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48):ReactionResult{
 const {system}=doc,text=words(system.description.value),[,few,die,,many]=HURTS.exec(text)!,grows=/Heightened \(\+(\d+)\) The \w+ damage dealt when you Sustain this spell increases by (\d+)d\d+ for grabbed creatures and (\d+)d\d+ for restrained creatures/.exec(text);
 const result=(label:string)=>new RegExp(' '+label+' The creature is (\\w+)').exec(text.replace(/Critical (Success|Failure)/g,'Critical-$1'))?.[1],named=(said?:string):Hold|undefined=>said==='grabbed'?'Grabbed':said==='restrained'?'Restrained':undefined;
 const outcomes=['Critical-Failure','Failure','Success','Critical-Success'].map(l=>named(result(l)));
 const base=Number(system.level.value),tradition=system.traits.traditions[0] as 'arcane',cost=Number(system.time.value) as 1|2|3,save=system.defense.save.statistic as 'fortitude'|'reflex'|'will',range=parseInt(system.range.value,10)/5,size=Number(system.area.value)/5,rounds=Number(/^(\d+) minute/.exec(system.duration.value)![1])*10,dc=30;
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:60,gridHeight:41,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
 const failures:string[]=[],seen=new Set<string>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),rank=base+trial%(10-base),level=rank*2-1,face=1+roll(18),natural=face+1;
  const fixed:RandomSource={next:()=>(face+.5)/20},sum=(n:number)=>n*(Math.floor((face+.5)/20*Number(die))+1),times=grows?Math.floor((rank-base)/Number(grows[1])):0;
  const hurt:Record<Hold,number>={Grabbed:sum(Number(few)+times*Number(grows?.[2]??0)),Restrained:sum(Number(many)+times*Number(grows?.[3]??0))};
  // A bonus that makes this one roll give the result that is wanted.
  const bonusFor=(degree:number)=>dc-natural+[-12,-5,3,12][degree],saves=(degree:number)=>({fortitude:-50,reflex:-50,will:-50,[save]:bonusFor(degree)}) as Combatant['saves'];
  const label=entry.sourceId+' holding #'+trial+' rank '+rank+', '+natural;
  try{
   ran++;
   const spell=resolveSpellEntry(doc.name,rank,tradition,level,false);
   if(!spell||spell.manualOnly)throw Error('the game has no live spell');
   const near=!roll(4),aim=near?6:7+size+roll(range-size-2),body=(id:string,x:number,y:number,over:Partial<Combatant>)=>person({id,level:rank*2,currentHp:health,maxHp:health,traits:['humanoid'],saves:saves(roll(4)),x,y,actionsRemaining:3,...over} as Partial<Combatant>);
   const me=body(meId,5,20,{sourceCharacterId:'caster',side:'pc',level,freeHands:2,spellcasters:[{name:'Fuzz',tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:dc,slotsMax:{[rank]:2},slotsUsed:{},spells:[spell]} as unknown as SpellcasterProfile]});
   const people=[me,body('foe',aim,20,{side:'enemy'}),body('other',aim,19,{side:'enemy'}),body('ally',aim+1,20,{side:'pc'}),body('outside',aim+size,20,{side:'enemy'})],option=buildCastOptions(me).find(o=>o.spell.name===doc.name);
   if(!option)throw Error('the spell cannot be chosen');
   const inside=(c:{x:number})=>c.x>=aim-size&&c.x<aim+size,strike=(owner:string,round:number)=>({encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId:owner,defensiveWindows:true,outcomeWindows:true,nowSeconds:600+6*(round-1)});
   const cast=(over:Partial<Combatant>,x=aim)=>{
    const at=initialCombatantSnapshot(people.map(c=>c.id===meId?{...c,...over}:c)),request=compiledAreaSpellRequest('cast-'+trial,{actorId:meId,optionKey:option.key,rank,actionCost:cost},{x,y:20},at.state as Combatant[],option.spell,strike(meId,1) as never),done=request&&executeCompiledEffectSpell(at,request,at.revision,strike(meId,1) as never,fixed,option.spell);
    if(done&&done.status!=='completed'&&show(done.snapshot.state)!==show(at.state))throw Error('a refused cast changed something');
    return done;
   };
   for(const [what,over,x] of [['without the actions',{actionsRemaining:cost-1},aim],['out of range',{},5+range+size+2],['with nothing left',{spellcasters:me.spellcasters!.map(s=>({...s,slotsUsed:{[rank]:2}}))},aim]] as const)if(cast(over,x)?.status==='completed')throw Error('it was cast '+what);
   const first=cast({});
   if(first?.status!=='completed')throw Error('a legal cast was refused: '+show(!first?'no area':'issues' in first?first.issues:first.status));
   accepted++;
   let state=first.snapshot.state as Combatant[];
   const who=(id:string)=>state.find(c=>c.id===id)!,zone=()=>who(meId).temporaryTerrain?.[0],held=new Map<string,Hold>();
   if(who(meId).actionsRemaining!==3-cost||who(meId).spellcasters![0].slotsUsed[rank]!==1)throw Error('the spell was not paid for');
   const saved=(id:string)=>{
    const degree=degreeOf(natural,natural+who(id).saves![save]!,dc),now=outcomes[degree],before=held.get(id);
    // The stronger hold stays; a success frees nobody who is already held.
    if(before==='Restrained'&&now==='Grabbed')seen.add('stays restrained');
    if(before==='Grabbed'&&now==='Restrained')seen.add('held tighter');
    if(now&&before!=='Restrained')held.set(id,now);
    seen.add(labels[degree]);
   };
   const verify=(when:string,costs:ReadonlyMap<string,number>=new Map())=>{
    for(const c of state){
     const lost=health-c.currentHp,due=costs.get(c.id)??0;
     if(lost!==due)throw Error(when+' cost '+c.id+' '+lost+' HP, published '+due);
     const has=c.conditions.map(k=>k.name+(k.durationRounds!==undefined?'/'+k.durationRounds:'')+(k.escapeBound?' or an Escape at '+k.spellDC:'')),want=held.has(c.id)?[held.get(c.id)+' or an Escape at '+dc]:[];
     if(show(has)!==show(want))throw Error(when+' left '+c.id+' '+show(has)+', published '+show(want));
    }
   };
   for(const c of people)if(inside(c))saved(c.id);
   verify('the cast');
   const lasts=roll(3)?2+roll(4):rounds;
   for(let round=1;;round++){
    state=state.map(c=>({...c,currentHp:health,actionsRemaining:3}));
    const lets=round>lasts;
    for(let tries=0;tries<2&&!lets&&round<=rounds;tries++){
     const before=show(state),r=dispatchCombatAction(initialCombatantSnapshot(state),sustainTerrainRequest('sustain-'+trial+'-'+round+'-'+tries,meId,zone()!.id),0,{encounter,tileMap,nowSeconds:600+6*(round-1),strike:strike(meId,round)} as unknown as GroundGeometry,fixed),done=r.route.route==='resolver'&&r.route.result.status==='completed',when='round '+round+', Sustain '+(tries+1);
     if(done!==!tries)throw Error(when+(done?': it hurt twice in one round':': a legal Sustain was refused '+show(r.route.route==='resolver'&&'issues' in r.route.result?r.route.result.issues:'')));
     if(!done){if(show(r.snapshot.state)!==before)throw Error(when+': a refused Sustain changed something');seen.add('once a round');continue;}
     state=r.snapshot.state as Combatant[];
     if(who(meId).actionsRemaining!==2)throw Error(when+': it did not cost one action');
     verify(when,new Map([...held].map(([id,h])=>[id,hurt[h]])));
     for(const h of held.values())seen.add('hurt while '+h);
     if(state.some(c=>c.id!==meId&&inside(c)&&!held.has(c.id)))seen.add('spared while free');
     state=state.map(c=>({...c,currentHp:health}));
    }
    // One gets free, one is taken out of the area, and everyone's luck changes.
    const [free]=[...held.keys()].filter(()=>!roll(3));
    if(free){
     const c=who(free),options=escapeChoices(c,state,()=>0);
     if(options.length!==1||options[0].dc!==dc)throw Error('round '+round+': '+free+' has '+options.length+' things to Escape');
     state=state.map(x=>x.id===free?settleEscapeConditions(c,options[0].condition,'success'):x);held.delete(free);verify('round '+round+', an Escape');seen.add('an Escape');
    }
    const taken=!roll(4)&&[...held.keys()].find(id=>id!==meId);
    if(taken){state=state.map(c=>c.id===taken?{...c,x:50,y:taken==='foe'?5:taken==='other'?8:11}:c);held.delete(taken);seen.add('taken out');}
    state=state.map(c=>({...c,saves:saves(roll(4))}));
    for(const c of people){
     const ended=executeEndTurn(initialCombatantSnapshot(state),endTurnRequest('end-'+trial+'-'+round+'-'+c.id,c.id),{turnOwnerId:c.id,round,encounterId:encounter.id,encounterStartSeconds:600,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources:[],darknessZones:[]}} as never,0,fixed);
     if(ended.status!=='completed')throw Error('round '+round+': the turn did not end '+show('issues' in ended?ended.issues.map(i=>i.message):ended.status));
     // An area its caster let go is over as their turn ends; the last one as their next turn would begin.
     if(!lets&&inside(who(c.id))){saved(c.id);seen.add('asked as its turn ends');}
     state=ended.snapshot.state as Combatant[];
     if(lets||round===rounds&&c.id==='outside'){
      if(zone())throw Error('round '+round+': the area did not end');
      if(held.size)seen.add('freed with the area');
      held.clear();
     }else if(!zone())throw Error('round '+round+': the area ended early');
     verify('round '+round+', '+c.id+' ends its turn');
     if(!zone())break;
    }
    if(!zone()){seen.add(lets?'lapsed':'ran out');break;}
   }
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const must=[...labels,'once a round','hurt while Grabbed','hurt while Restrained','spared while free','an Escape','taken out','asked as its turn ends','held tighter','stays restrained','freed with the area','lapsed','ran out'];
 return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:must.filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k),failures:failures.slice(0,4)};
}
