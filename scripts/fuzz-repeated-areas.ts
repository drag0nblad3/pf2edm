// Headless execution of spells whose Sustain asks everyone in the area for a new
// save (slice 4.2). A real caster casts the spell and then, turn by turn,
// Sustains it, tries to again, or lets it go. Who saves, when, and with what
// result is worked out from the pinned text alone.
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
import {checkEach,spanForCaster,spanOf,degreeOf,drawnAlong,isKind,penaltiesOf,published,tallOf} from './fuzz-spell-saves';

const words=(html:string)=>html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
/** "When you Cast the Spell and the first time you Sustain it each turn (on subsequent rounds), each creature in the area…" */
const AGAIN=/When you Cast the Spell and the first time you Sustain it each turn( on subsequent rounds)?, each creature in the area /;
/** "On subsequent rounds, the first time you Sustain the spell each round, the waves crash again with the same effect." */
const CRASHES=/On subsequent rounds, the first time you Sustain the spell each round, the \w+ \w+ again with the same effect\./;
export const repeatsArea=(doc:SourceDoc):boolean=>AGAIN.test(words(doc.system.description.value))||CRASHES.test(words(doc.system.description.value));
const show=(v:unknown)=>JSON.stringify(v),labels=['criticalFailure','failure','success','criticalSuccess'],health=5000,meId='comb-pc-caster';

/** The harness's own tests change the document, never the entry. */
export const checkRepeatedAreaEntry=(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48):ReactionResult=>checkEach(entry,doc,(d,choice)=>checkRepeated(entry,d,random,trials,!CRASHES.test(words(doc.system.description.value))&&!AGAIN.exec(words(doc.system.description.value))?.[1],choice));
function checkRepeated(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials:number,atOnce:boolean,choice?:string):ReactionResult{
 const {system}=doc,base=Number(system.level.value),traits:string[]=system.traits.value,focus=traits.includes('focus'),tradition=(focus?'focus':system.traits.traditions[0]) as 'occult',cost=Number(system.time.value) as 1|2|3,save=system.defense.save.statistic as 'fortitude'|'reflex'|'will';
 const range=parseInt(system.range.value,10)/5,size=Number(system.area.value)/5,rounds=Number(/^(\d+) minute/.exec(system.duration.value)![1])*10,dc=30,kind=published(doc,base).more?.who,draws=published(doc,base).degrees.some(d=>d.drawn),rough=/All squares in the \w+ are difficult terrain/.test(words(system.description.value)),tall=tallOf(doc);
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:range+Number(system.area.value)/5+20,gridHeight:41,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
 const failures:string[]=[],seen=new Set<string>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),span=(focus?11:10)-base,rank=base+trial%span,level=rank*2-1,wanted=(trial+Math.floor(trial/span))%4,face=roll(20),natural=face+1,bonus=dc-10+[-15,-5,5,15][wanted]-roll(3);
  const fixed:RandomSource={next:()=>(face+.5)/20},rolled=(sides:number)=>Math.floor((face+.5)/20*sides)+1;
  const label=entry.sourceId+(choice?' '+choice:'')+' repeated #'+trial+' rank '+rank+', '+natural+'+'+bonus;
  try{
   ran++;
   const spell=resolveSpellEntry(doc.name,focus?base:rank,tradition,level,focus);
   if(!spell||spell.manualOnly)throw Error('the game has no live spell');
   const saves={fortitude:-50,reflex:-50,will:-50,[save]:bonus} as Combatant['saves'],body=(id:string,x:number,over:Partial<Combatant>)=>person({id,level:rank*2,currentHp:health,maxHp:health,traits:['humanoid'],saves,x,y:20,actionsRemaining:3,...over} as Partial<Combatant>);
   // The burst runs from `aim - size` to `aim + size - 1` along the row; now and then its caster is in it.
   const near=!roll(3),aim=near?7:7+size+roll(range-size-2),inside=(c:{x:number})=>c.x>=aim-size&&c.x<aim+size;
   const me=body(meId,5,{sourceCharacterId:'caster',side:'pc',level,freeHands:2,spellcasters:[{name:'Fuzz',tradition:focus?'arcane':tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:dc,slotsMax:{[rank]:2},slotsUsed:{},spells:focus?[]:[spell]} as unknown as SpellcasterProfile],focusPointsCurrent:focus?2:0,focusPointsMax:focus?2:0,focusSpells:focus?[spell]:[]});
   const people=[me,body('foe',aim+size-1,{side:'enemy'}),body('chosen',aim,{side:'enemy',...(kind?{traits:['humanoid',kind]}:{})}),body('ally',aim+1,{side:'pc'}),body('outside',aim+size,{side:'enemy'})],option=buildCastOptions(me).find(o=>o.spell.name===doc.name);
   if(!option)throw Error('the spell cannot be chosen');
   const strike=(owner:string,round:number)=>({encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId:owner,defensiveWindows:true,outcomeWindows:true,nowSeconds:600+6*(round-1)});
   const start=initialCombatantSnapshot(people),request=compiledAreaSpellRequest('cast-'+trial,{actorId:meId,optionKey:option.key,rank:focus?option.defaultRank??option.spell.rank:rank,actionCost:cost,...(choice?{programChoice:choice}:{})},{x:aim,y:20},people,option.spell,strike(meId,1) as never);
   // Without the actions, out of range or with nothing left to cast it with, nothing happens.
   const wrong=(what:string,over:Partial<Combatant>,x=aim)=>{
    const at=initialCombatantSnapshot(people.map(c=>c.id===meId?{...c,...over}:c)),asked=compiledAreaSpellRequest('wrong-'+trial,{actorId:meId,optionKey:option.key,rank:focus?option.defaultRank??option.spell.rank:rank,actionCost:cost,...(choice?{programChoice:choice}:{})},{x,y:20},at.state as Combatant[],option.spell,strike(meId,1) as never),result=asked&&executeCompiledEffectSpell(at,asked,at.revision,strike(meId,1) as never,fixed,option.spell);
    if(result&&(result.status==='completed'||show(result.snapshot.state)!==show(at.state)))throw Error('it was cast '+what);
   };
   wrong('without the actions',{actionsRemaining:cost-1});wrong('out of range',{},5+range+size+2);
   wrong('with nothing left',focus?{focusPointsCurrent:0}:{spellcasters:me.spellcasters!.map(s=>({...s,slotsUsed:{[rank]:2}}))});
   const cast=request&&executeCompiledEffectSpell(start,request,start.revision,strike(meId,1) as never,fixed,option.spell);
   if(cast?.status!=='completed')throw Error('a legal cast was refused: '+show(!cast?'no area':'issues' in cast?cast.issues:cast.status));
   accepted++;
   const table=published(doc,rank,level),degree=degreeOf(natural,natural+bonus,dc),outcome=table.degrees[degree],sum=(formula:string)=>formula.split('+').reduce((m,t)=>{const [a,b]=t.split('d').map(Number);return m+(b?a*rolled(b):a);},0);
   const costs=(c:Combatant)=>{const total=[...table.damage,...(table.more&&isKind(c,table.more.who)?[table.more.packet]:[])].reduce((n,[f])=>n+sum(f),0);return !total||!outcome.half?0:outcome.half===1?Math.max(1,Math.floor(total/2)):total*outcome.half/2;};
   let state=cast.snapshot.state as Combatant[],round=1,used=!atOnce;
   const paid=state.find(c=>c.id===meId)!;
   if(paid.actionsRemaining!==3-cost||(focus?paid.focusPointsCurrent!==1:paid.spellcasters![0].slotsUsed[rank]!==1))throw Error('the spell was not paid for');
   const who=(id:string)=>state.find(c=>c.id===id)!,healed=(all:boolean)=>{state=state.map(c=>({...c,currentHp:health,actionsRemaining:3,...(all?{conditions:[],compiledEffects:undefined}:{})}));};
   let at=new Map(people.map(c=>[c.id,c.x]));
   const verify=(asked:boolean,when:string)=>{
    const from=at;
    if(asked&&draws){at=drawnAlong(at,aim,id=>inside({x:from.get(id)!})?outcome.drawn:0);if([...at].some(([id,x])=>x!==from.get(id)))seen.add('drawn');}
    for(const c of state){
     if(c.x!==at.get(c.id)||c.y!==20)throw Error(when+': '+labels[degree]+' left '+c.id+' at '+c.x+','+c.y+', published '+at.get(c.id));
     const met=asked&&inside({x:from.get(c.id)!}),lost=met?costs(c):0;
     if(health-c.currentHp!==lost)throw Error(when+': '+labels[degree]+' cost '+c.id+' '+(health-c.currentHp)+' HP, published '+lost);
     const has=c.conditions.map(x=>x.name+(x.value??'')+'/'+spanOf(c,x,meId)+(x.escapeBound?' or an Escape at '+x.spellDC:'')).sort(),want=met?Object.entries(outcome.conditions).map(([n,v])=>n+(c.id===meId?spanForCaster(v):v)+(outcome.held?.includes(n)?' or an Escape at '+dc:'')).sort():[];
     if(show(has)!==show(want))throw Error(when+': '+labels[degree]+' gave '+c.id+' '+show(has)+', published '+show(want));
     // Two weaknesses of one type are the greater of them, so a second like the first adds nothing.
     const held=[...new Set(penaltiesOf(c,meId))],due=met?outcome.penalties:[];
     if(show(held)!==show(due))throw Error(when+': '+labels[degree]+' left '+c.id+' with '+show(held)+', published '+show(due));
     if(met){seen.add(labels[degree]);if(c.id===meId)seen.add('its own caster');}
    }
   };
   verify(true,'the cast');
   if(!!who(meId).temporaryTerrain![0].difficult!==rough)throw Error(rough?'the ground is not difficult':'the ground is difficult');
   for(;round<5;round++){
    // What the cast did still stands under a Sustain in the same round: it doubles nothing.
    healed(round>1);
    const skips=round>1&&!roll(6);
    for(let tries=0;tries<2&&!skips;tries++){
     // One just over the top of a cylinder comes and goes with the Sustain.
     const over=tall?[body('over',aim,{side:'enemy',y:18,zFt:tall})]:[],all=[...state,...over],before=show(all),zone=who(meId).temporaryTerrain![0],r=dispatchCombatAction(initialCombatantSnapshot(all),sustainTerrainRequest('sustain-'+trial+'-'+round+'-'+tries,meId,zone.id),0,{encounter,tileMap,nowSeconds:600+6*(round-1),strike:strike(meId,round)} as unknown as GroundGeometry,fixed),done=r.route.route==='resolver'&&r.route.result.status==='completed',what='round '+round+', Sustain '+(tries+1);
     if(done===used)throw Error(what+': '+(used?'it asked again in one round':'a legal Sustain was refused '+show(r.route.route==='resolver'&&'issues' in r.route.result?r.route.result.issues:'')));
     if(!done){if(show(r.snapshot.state)!==before)throw Error(what+': a refused Sustain changed something');seen.add(tries?'once a round':'not in the round it is cast');continue;}
     state=(r.snapshot.state as Combatant[]).filter(c=>c.id!=='over');used=true;
     if(over.length){if((r.snapshot.state as Combatant[]).find(c=>c.id==='over')!.currentHp!==health)throw Error(what+': it reached a creature above it');seen.add('over its top');}
     // One Escape frees whom the save caught, and it is the spell's DC they roll against.
     if(outcome.held?.length){
      const foe=who('foe'),options=escapeChoices(foe,state,()=>0);
      if(options.length!==1||options[0].dc!==dc)throw Error(what+': the foe has '+options.length+' things to Escape');
      const free=settleEscapeConditions(foe,options[0].condition,'success');
      if(free.conditions.some(k=>outcome.held!.includes(k.name)))throw Error(what+': an Escape left it held');
      seen.add('an Escape');
     }
     if(who(meId).actionsRemaining!==2)throw Error(what+': it did not cost one action');
     verify(true,what);seen.add(round>1?'asked again':'asked again at once');
    }
    healed(true);
    const kept=round===1||used;
    for(const c of people){
     const ended=executeEndTurn(initialCombatantSnapshot(state),endTurnRequest('end-'+trial+'-'+round+'-'+c.id,c.id),{turnOwnerId:c.id,round,encounterId:encounter.id,encounterStartSeconds:600,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources:[],darknessZones:[]}} as never,0,fixed);
     if(ended.status!=='completed')throw Error('round '+round+': the turn did not end '+show('issues' in ended?ended.issues.map(i=>i.message):ended.status));
     state=ended.snapshot.state as Combatant[];
     if(c.id===meId&&!!who(meId).temporaryTerrain?.length!==kept)throw Error('round '+round+': the area '+(kept?'ended early':'did not end'));
     // Standing in it asks nothing.
     verify(false,'round '+round+', '+c.id+' ends its turn');
    }
    used=false;
    if(!kept){seen.add('lapsed');break;}
   }
   if(who(meId).temporaryTerrain?.some(z=>z.duration.remaining>rounds))throw Error('it lasts too long');
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const must=[...labels,...(draws?['drawn']:[]),...(tall?['over its top']:[]),'its own caster','asked again','once a round','lapsed',...(published(doc,base).degrees.some(d=>d.held?.length)?['an Escape']:[]),atOnce?'asked again at once':'not in the round it is cast'];
 return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:must.filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k),failures:failures.slice(0,4)};
}
