// Headless execution of the compiled spells that are an aura around their
// caster. The live cast, Sustain and turn boundary play up to a full minute
// with a friend and a foe at chosen distances. Who is inside, what they gain,
// when it grows and when it ends are read again from the printed text by
// patterns that share nothing with scripts/entry-spell-aura.ts.
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {paidAuraReview} from '../src/lib/rules/integration/compiledSpellAuras';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {reviewedAuraCheckClock,settleReviewedAuraBoundary,withAuraTurnEnds} from '../src/lib/rules/integration/reviewedAuraBoundary';
import {executeReviewedPaidAuraCast} from '../src/lib/rules/integration/reviewedAuraCast';
import {executeReviewedAuraLifecycle,type ReviewedAuraEncounter} from '../src/lib/rules/integration/reviewedAuraTransactions';
import {opposingPolicyForReview} from '../src/lib/rules/integration/reviewedOpposingAura';
import type {Combatant,CombatEncounterData,SpellEntry,SpellcasterProfile} from '../src/types/pf2e';
import {plain,type SourceDoc} from './compile-entries';
import {body as fighter} from './fuzz-published-rules';
import {person,type ReactionResult} from './fuzz-reaction-entries';
import {measured,same} from './fuzz-spell-entries';

const encounter={id:'fuzz-aura',name:'Fuzz',gridWidth:20,gridHeight:5,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
export interface PublishedSpellAura {feet:number;cost:number;helps:boolean;save?:string;about:'attack'|'ac'|'damage';value:(rank:number)=>number;sustained:boolean;/** Feet for each Sustain. */grows:number;largest:number;everySustain:boolean;opposes?:string}
/** What the page says, sentence by sentence. */
export function publishedSpellAura(doc:SourceDoc):PublishedSpellAura{
 const {system}=doc,text=plain(String(system.description.value)),base=Number(system.level.value);
 const amount=/([+–−-]\d+) status (?:bonus|penalty) to (attack|AC)/.exec(text),shield=/resistance (\d+) to all damage/.exec(text),step=/\(\+(\d+)\)[^.]*resistance increases by (\d+)/.exec(text),grows=/radius (?:by|increases by) (\d+) feet/.exec(text);
 if(!amount&&!shield)throw Error('No oracle for the text');
 const flat=amount?Number(amount[1].replace(/[–−]/,'-')):Number(shield![1]);
 return {feet:Number(system.area.value),cost:Number(system.time.value),helps:!/\bEnemies in the area must\b/.test(text),save:/(Fortitude|Reflex|Will) save/.exec(text)?.[1].toLowerCase(),about:shield?'damage':amount![2]==='AC'?'ac':'attack',
  value:rank=>flat+(step?Math.trunc((rank-base)/Number(step[1]))*Number(step[2]):0),sustained:/sustained/.test(JSON.stringify(system.duration))&&system.duration.sustained===true,
  grows:grows?Number(grows[1]):0,largest:Number(/maximum of (\d+) feet/.exec(text)?.[1]??Infinity),everySustain:/Each time you Sustain/.test(text),opposes:/can counteract (\w+)/.exec(text)?.[1]};
}
export function checkSpellAuraEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=32,stopAtFirst=false):ReactionResult{
 const failures:string[]=[],seen=new Set<string>(),{system}=doc,base=Number(system.level.value),focus=system.traits.value.includes('focus'),tradition=(system.traits.traditions?.[0]??'divine') as 'divine';
 let said:PublishedSpellAura;
 try{said=publishedSpellAura(doc);}catch(e){return {trials:0,accepted:0,disrupted:0,gaps:[],failures:[entry.sourceId+': '+(e as Error).message]};}
 const roll=(n:number)=>Math.floor(random.next()*n);
 let ran=0,accepted=0;
 for(let trial=0;trial<trials&&!(stopAtFirst&&failures.length);trial++){
  const rank=base+trial%(11-base),level=rank*2-1,actions=roll(6)?3:roll(said.cost),spent=!roll(8),top=rank===10&&!focus,squares={friend:1+roll(8),foe:1+roll(8)},label=entry.sourceId+' #'+trial+' rank '+rank+', friend '+squares.friend*5+' ft, foe '+squares.foe*5+' ft';
  try{
   ran++;
   const spell=resolveSpellEntry(doc.name,focus?base:rank,focus?'focus':tradition,level,focus);
   if(spell.manualOnly||spell.actions!==said.cost)throw Error('the game has no live spell with this cost');
   const book={name:'Fuzz',tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax:focus?{}:{[rank]:2},slotsUsed:spent&&!focus?{[rank]:2}:{},spells:focus?[]:[spell]} as unknown as SpellcasterProfile;
   const me=person({...fighter(level),id:'comb-pc-caster',sourceCharacterId:'caster',side:'pc',level,x:0,y:2,actionsRemaining:actions,freeHands:2,attacksThisTurn:0,spellcasters:[book],focusPointsCurrent:focus&&!spent?2:0,focusPointsMax:focus?2:0,focusSpells:focus?[spell]:[]});
   const friend=person({...fighter(level),id:'friend',side:'pc',level,x:squares.friend,y:2}),foe=person({...fighter(level),id:'foe',side:'enemy',level,x:squares.foe,y:1,saves:{fortitude:9,reflex:9,will:9}});
   const start=[me,friend,foe];
   let value:ReviewedAuraEncounter={snapshot:initialCombatantSnapshot(start),authority:{groups:[],applications:[],nowSeconds:6}},turn=1,step=0;
   const who=(id:string)=>value.snapshot.state.find(c=>c.id===id) as Combatant;
   const geometry=()=>({encounter,tileMap,movementConsequences:{encounterLevel:level,hazardsDisabled:false,turnOwnerId:me.id},strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:turn,nowSeconds:turn*6,turnOwnerId:me.id,defensiveWindows:false,outcomeWindows:false}}) as unknown as GroundGeometry;
   const settle=()=>{const now=turn*6,next=settleReviewedAuraBoundary(value.snapshot.state,encounter,tileMap,withAuraTurnEnds(value.authority,value.snapshot.receipts),now>value.authority.nowSeconds!?{kind:'time',nowSeconds:now}:undefined);value={snapshot:{...value.snapshot,state:next.actors},authority:next.authority};};
   // The model: how far it reaches, and whether the foe has failed a save.
   let feet=said.feet,up=true,caught=false,grew=false,endsSince=0;
   const mod=9,dice={rolled:0,next(){this.rolled++;const natural=1+roll(20),total=natural+mod,by=(total>=30?3:total>=20?2:total<=10?0:1)+(natural===20?1:natural===1?-1:0);if(by<2)caught=true;seen.add(by<2?'failed save':'made save');return (natural-0.5)/20;}};
   const inside=(id:'friend'|'foe')=>squares[id]*5<=feet;
   const saves=(act:()=>void)=>{const due=up&&!said.helps&&inside('foe')&&!caught?1:0;dice.rolled=0;act();if(dice.rolled!==due)throw Error(dice.rolled+' saves rolled, not '+due);};
   const check=(when:string)=>{
    const clock=reviewedAuraCheckClock(value.snapshot.state,encounter,tileMap,value.authority);
    if((value.authority.groups.length>0)!==up)throw Error(when+': it '+(up?'ended early':'did not end'));
    for(const was of start){
     const has=up&&(said.helps?was===me||was===friend&&inside('friend'):was===foe&&caught&&inside('foe')),now=measured(who(was.id),was,clock,['attack','ac']),gain=said.value(rank);
     const want=Object.fromEntries(Object.keys(now).filter(()=>has).filter(k=>said.about==='damage'?k.startsWith('damage '):k.startsWith(said.about+' ')).map(k=>[k,gain])),off=same(now,want);
     if(off.length||has&&!Object.keys(want).length)throw Error(when+', '+was.id+' at '+feet+' ft: '+off.slice(0,3).join('; '));
     seen.add(has?'reached':'left out');
    }
   };
   const option=buildCastOptions({...me,focusPointsCurrent:focus?2:0}).find(o=>o.spell.name===doc.name);
   if(!option)throw Error('the spell cannot be chosen');
   const chosen:SpellEntry=focus?option.spell:{...option.spell,rank},review=paidAuraReview(chosen);
   if(!review)throw Error('the spell has no live aura');
   if((said.opposes?resolveSpellEntry(said.opposes,1,tradition,level,false).publishedSpellSourceId:undefined)!==opposingPolicyForReview(review)?.targetSpell.id)throw Error('it counteracts something else');
   const legal=actions>=said.cost&&!spent&&!top,before=JSON.stringify(value.snapshot.state);
   let done:ReturnType<typeof executeReviewedPaidAuraCast>|undefined;
   up=legal;
   saves(()=>{done=executeReviewedPaidAuraCast(value,0,'cast',{actorId:me.id,optionKey:option.key,rank,actionCost:said.cost as 1|2|3},review,geometry(),dice);});
   if((done!.status==='completed')!==legal)throw Error(legal?'a legal cast was refused: '+('reason' in done!?done.reason:''):'an illegal cast went through');
   for(const [is,name] of [[actions<said.cost,'too few actions'],[spent,'nothing left'],[top,'rank 10 slot']] as const)if(is)seen.add(name);
   if(done!.status!=='completed'){if(JSON.stringify(value.snapshot.state)!==before)throw Error('a refused cast changed something');continue;}
   accepted++;value=done!.value;settle();
   const paid=who(me.id);
   if(paid.actionsRemaining!==actions-said.cost||(focus?paid.focusPointsCurrent!==1:paid.spellcasters![0].slotsUsed[rank]!==1))throw Error('the spell was not paid for');
   check('when cast');
   const lazy=roll(3);
   for(;turn<=12;){
    // Some casters Sustain it all they can, some now and then, some never.
    for(let n=lazy===0?4:lazy===1?roll(3):0;n>0;n--){
     const left=who(me.id).actionsRemaining,larger=up&&said.grows>0&&feet<said.largest&&(said.everySustain||turn>1&&!grew),helps=up&&left>0&&(larger||said.sustained&&endsSince>0);
     if(helps&&larger){feet=Math.min(said.largest,feet+said.grows);grew=true;seen.add('grew');}
     let result:ReturnType<typeof executeReviewedAuraLifecycle>|undefined;
     if(!up)break;
     const tried=()=>{result=executeReviewedAuraLifecycle(value,value.snapshot.revision,'sustain-'+(++step),me.id,value.authority.groups[0].id,'sustain',geometry(),dice);};
     if(helps&&larger)saves(tried);else tried();
     if((result!.status==='completed')!==helps)throw Error('turn '+turn+': a Sustain '+(helps?'was refused':'went through'));
     if(!helps){seen.add('no more Sustains');break;}
     value=result!.value;endsSince=0;settle();
     if(who(me.id).actionsRemaining!==left-1)throw Error('a Sustain costs one action');
     check('turn '+turn+', Sustained');
    }
    const ended=executeEndTurn(value.snapshot,endTurnRequest('end-'+(++step),me.id),{turnOwnerId:me.id,round:turn,encounterId:encounter.id,sizeGeometry:{encounter,tileMap}} as never,value.snapshot.revision,random);
    if(ended.status!=='completed')throw Error('the turn did not end');
    endsSince++;grew=false;
    if(said.sustained&&endsSince>1&&up){up=false;seen.add('lapsed');}
    value={...value,snapshot:ended.snapshot as typeof value.snapshot};settle();check('after turn '+turn);
    turn++;
    if(turn>10&&up){up=false;seen.add('a minute passed');}
    value={...value,snapshot:{...value.snapshot,state:value.snapshot.state.map(c=>({...c,actionsRemaining:3}))}};settle();check('turn '+turn);
    if(!up)break;
   }
  }catch(e){failures.push(label+': '+(e as Error).message);}
 }
 const need=['too few actions','nothing left',...(focus?[]:['rank 10 slot']),'reached','left out','no more Sustains','a minute passed',...(said.grows?['grew']:[]),...(said.sustained?['lapsed']:[]),...(said.helps?[]:['failed save','made save'])];
 return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:need.filter(n=>!seen.has(n)).map(n=>'harness: never met '+n),failures:failures.slice(0,3)};
}
