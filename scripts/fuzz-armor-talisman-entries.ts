// Headless execution of compiled talismans on worn armor (slice 2.2). The
// published numbers are read again from the pinned text and effect item here,
// not from the compiled entry.
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {activateAffixedRequest} from '../src/lib/rules/integration/affixedArmorActivation';
import {affixedTalismanStock} from '../src/lib/rules/integration/talismanStock';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {linkedEffects} from './fuzz-dose-grants';
import {person,weapon,type ReactionResult} from './fuzz-reaction-entries';

export interface PinnedSurvival {readonly dice:number;readonly sides:number;readonly bonus:number;readonly enfeebled:number}
const value=(c:Combatant,name:string)=>c.conditions.find(x=>x.name===name)?.value??0;
const board=()=>{
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:8,gridHeight:8,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap:GroundGeometry['tileMap']=new Map();
 return (turnOwnerId:string)=>({encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId,defensiveWindows:true,outcomeWindows:true}} as GroundGeometry);
};
/** `worn` is false for a talisman that is carried but not on the worn armor. */
const wearer=(entry:CompiledEntry,worn:boolean,spent:boolean,over:Partial<Combatant>)=>{
 const stock=affixedTalismanStock(lookupEquipment(entry.sourceId),'talisman',1);
 return stock&&person({id:'owner',side:'pc',x:1,...over,consumables:[{...stock,usedThisSession:spent?1:0}],
  carriedItems:worn?[{id:'link',name:stock.name,hands:1,drawAllowed:false,consumableId:stock.id,affixedToArmor:true,affixedSourceId:entry.sourceId}]:[]});
};
const empty=()=>({trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]});

/** Is the wearer kept up, exactly when the talisman's own trigger happens?
 * `expect` differs from the pinned text only in the harness's own tests. */
export function checkSurvivalTalisman(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=240,expect?:PinnedSurvival):ReactionResult{
 const text=String(doc.system.description.value),heal=/@Damage\[\((\d+)d(\d+)\+(\d+)\)\[healing\]\]/.exec(text),weak=/\{Enfeebled (\d)\} until the end of your next turn/.exec(text);
 if(!heal||!weak||!/would be reduced to 0 Hit Points but not immediately killed/.test(text))return {...empty(),gaps:['no headless harness for this survival shape']};
 const pinned=expect??{dice:Number(heal[1]),sides:Number(heal[2]),bonus:Number(heal[3]),enfeebled:Number(weak[1])};
 if(!wearer(entry,true,false,{}))return {...empty(),gaps:['item has no live stock']};
 const geometry=board(),failures:string[]=[],refused=new Set<string>(),totals=new Set<number>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n);
  const maxHp=roll(4)?40:5,hp=1+roll(Math.min(maxHp,9)),temp=roll(3)?0:1+roll(5),wounds=roll(5)%4,spent=roll(6)===0,worn=roll(6)!==0,raging=roll(6)===0,reaction=roll(2)===0,accept=roll(4)!==0;
  const owner=wearer(entry,worn,spent,{ac:12,maxHp,currentHp:hp,tempHp:temp,reactionAvailable:reaction,conditions:[...(wounds?[{name:'Wounded' as const,value:wounds}]:[]),...(raging?[{name:'Raging' as const}]:[])]})!;
  const foe=person({id:'foe',side:'enemy',weapons:[weapon({id:'maul',damageDie:12,damageBonus:3})]});
  const id='survive-'+trial,label=entry.sourceId+' #'+trial+' '+[hp+'/'+maxHp+' HP',temp&&temp+' temporary',wounds&&'Wounded '+wounds,spent&&'spent',!worn&&'not worn',raging&&'raging',accept?'accept':'decline'].filter(Boolean).join(', ');
  try{
   let run=dispatchCombatAction(initialCombatantSnapshot([foe,owner]),strikeRequest(id,'foe','owner','maul'),0,geometry('foe'),random),offered=false;
   for(let i=0;run.snapshot.pending;i++){
    if(i>20)throw Error('windows never close');
    const prompt=pendingCombatPrompt(run.snapshot)!,mine=prompt.choices.find(c=>c.actionId===entry.sourceId);
    if(mine){
     if(offered)throw Error('offered twice for one hit');
     if(!mine.label.includes(doc.name))throw Error('prompt does not name the talisman');
     offered=true;
    }
    run=resumeCombatAction(JSON.parse(JSON.stringify(run.snapshot)),combatPromptDecision(prompt,mine&&accept?mine.id:null),run.snapshot.revision,geometry('foe'),random);
   }
   if(run.route.route!=='resolver'||run.route.result.status!=='completed')throw Error('did not settle');
   ran++;
   const receipt=run.snapshot.receipts.at(-1)!,after=run.snapshot.state.find(c=>c.id==='owner')!,degree=receipt.changes.find(c=>c.type==='strike.check')?.data.degree;
   const critical=degree==='criticalSuccess',hit=critical||degree==='success',damage=hit?Number(receipt.changes.find(c=>c.type==='strike.damage')?.data.amount):0;
   // Player Core: massive damage and Dying 4 kill at once.
   const toZero=hit&&damage>=hp+temp,killed=damage>=2*maxHp||(critical?2:1)+wounds>=4,triggered=toZero&&!killed,due=triggered&&worn&&!spent&&!raging,took=offered&&accept;
   if(offered!==due)throw Error((due?'was not offered':'was offered without its trigger')+' for '+damage+' damage');
   if(toZero&&killed)refused.add('death');
   if(triggered&&spent)refused.add('spent dose');
   if(triggered&&!worn)refused.add('unworn armor');
   if(triggered&&raging)refused.add('concentrate while raging');
   if(after.consumables![0].usedThisSession!==(spent||took?1:0))throw Error('the wrong number of doses was spent');
   if(took){
    accepted++;totals.add(after.currentHp);
    const low=Math.min(maxHp,pinned.dice+pinned.bonus),high=Math.min(maxHp,pinned.dice*pinned.sides+pinned.bonus);
    if(after.currentHp<low||after.currentHp>high||after.tempHp!==0)throw Error('left at '+after.currentHp+' Hit Points');
    if(value(after,'Wounded')!==wounds)throw Error('Wounded is '+value(after,'Wounded'));
    if(after.defeated||after.conditions.some(c=>c.name==='Dying'||c.name==='Unconscious'))throw Error('knocked out anyway');
    if(after.reactionAvailable!==reaction)throw Error('a free activation used a reaction');
    const mark=after.conditions.find(c=>c.name==='Enfeebled');
    if(mark?.value!==pinned.enfeebled||mark.durationRounds!==1||mark.expiresAt!=='end'||mark.expiresOnId!=='owner')throw Error('Enfeebled is '+JSON.stringify(mark));
   }else{
    if(after.currentHp!==Math.max(0,hp-Math.max(0,damage-temp)))throw Error('Hit Points do not follow the damage');
    if(value(after,'Enfeebled'))throw Error('Enfeebled without the talisman');
   }
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const gaps=[...(accepted?[]:['never used']),...(totals.size<3&&accepted?['healing is never rolled']:[]),...['death','spent dose','unworn armor','concentrate while raging'].filter(k=>!refused.has(k)).map(k=>'refusal not exercised: '+k)];
 return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:gaps,failures};
}

/** The Speed a pinned effect item gives this very talisman, at a land Speed. */
export function pinnedSwim(doc:SourceDoc,effects:readonly SourceDoc[]):((land:number)=>number)|undefined{
 const slug=doc.name.toLowerCase().replace(/[()]/g,'').replace(/[^a-z0-9]+/g,'-');
 const rules=linkedEffects(doc,effects).flatMap(e=>(e.system.rules??[]) as {key?:string;selector?:string;value?:unknown;predicate?:unknown[]}[]).filter(r=>r.key==='BaseSpeed'&&r.predicate?.length===1&&String(r.predicate[0]).endsWith(':'+slug));
 if(rules.length!==1||rules[0].selector!=='swim')return;
 const land='@actor.system.movement.speeds.land.value',formula=String(rules[0].value).replace(/\s/g,'');
 return formula===land?n=>n:formula==='floor('+land+'*0.5)'?n=>Math.floor(n/2):undefined;
}
/** Does the action give exactly the pinned swim Speed, for 1 minute? */
export function checkMovementTalisman(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,effects:readonly SourceDoc[]=[],expect?:(land:number)=>number):ReactionResult{
 const swim=expect??pinnedSwim(doc,effects),text=String(doc.system.description.value);
 if(!swim||!/for 1 minute you gain a swim Speed/.test(text)||!/You're trained in Athletics/.test(text))return {...empty(),gaps:['no headless harness for this movement shape']};
 if(!wearer(entry,true,false,{}))return {...empty(),gaps:['item has no live stock']};
 const geometry=board(),failures:string[]=[],refused=new Set<string>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),pick=<T,>(...list:T[])=>list[roll(list.length)];
  const land=pick(20,25,30,35),rank=pick(0,2,2,4),spent=roll(6)===0,worn=roll(6)!==0,raging=roll(6)===0,actions=roll(6)?3:0,turn=roll(6)!==0;
  const owner=wearer(entry,worn,spent,{speedFt:land,actionsRemaining:actions,skillRanks:{athletics:rank},conditions:raging?[{name:'Raging'}]:[]} as Partial<Combatant>)!;
  const label=entry.sourceId+' #'+trial+' land '+land+' rank '+rank+(spent?' spent':'')+(worn?'':' not worn')+(raging?' raging':'')+' '+actions+' actions'+(turn?'':' off turn');
  try{
   ran++;
   const run=dispatchCombatAction(initialCombatantSnapshot([owner,person({id:'foe',side:'enemy',x:3})]),activateAffixedRequest('swim-'+trial,'owner','talisman'),0,geometry(turn?'owner':'foe'),random),after=run.snapshot.state.find(c=>c.id==='owner')!;
   const done=run.route.route==='resolver'&&run.route.result.status==='completed',due=worn&&!spent&&!raging&&actions>0&&turn&&rank>=2;
   if(done!==due)throw Error(due?'was refused: '+JSON.stringify(run.route):'was allowed');
   for(const [name,blocked] of Object.entries({'untrained':rank<2,'spent dose':spent,'unworn armor':!worn,'concentrate while raging':raging,'no actions':!actions}))if(blocked)refused.add(name);
   if(!done){if(JSON.stringify(after)!==JSON.stringify(owner))throw Error('a refused activation changed its owner');continue;}
   if(after.actionsRemaining!==actions-1||after.consumables![0].usedThisSession!==1)throw Error('costs are wrong');
   const speed=(c:Combatant)=>movementAllowanceFt(c,[c],'swim');
   if(speed(after)!==swim(land))throw Error('swims '+speed(after)+' ft, published '+swim(land));
   if(movementAllowanceFt(after,[after],'stride')!==land||movementAllowanceFt(after,[after],'climb')!==movementAllowanceFt(owner,[owner],'climb'))throw Error('changed another Speed');
   const [mark]=after.conditions;
   if(after.conditions.length!==1||mark.durationRounds!==10||mark.expiresAt!=='start'||mark.expiresOnId!=='owner')throw Error('does not last 1 minute');
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const gaps=[...(accepted?[]:['never used']),...['untrained','spent dose','unworn armor','concentrate while raging','no actions'].filter(k=>!refused.has(k)).map(k=>'refusal not exercised: '+k)];
 return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:gaps,failures};
}
