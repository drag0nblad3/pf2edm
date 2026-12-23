// Headless execution of weapon talismans whose effect stays on the weapon for a
// minute (slice 2.2). The published numbers are read again from the pinned
// Foundry effect item here, not from the compiled entry. Each trial activates
// or declines, then makes a later Strike to see what really stayed.
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {activateAffixedOptions,activateAffixedRequest} from '../src/lib/rules/integration/affixedArmorActivation';
import {affixedTalismanStock} from '../src/lib/rules/integration/talismanStock';
import type {ActionRequest,CompiledEntry,RandomSource,StateChange} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {linkedEffects} from './fuzz-dose-grants';
import {person,weapon,type ReactionResult} from './fuzz-reaction-entries';

type Rule={key?:string;property?:string;mode?:string;value?:unknown;selector?:string;type?:string;predicate?:readonly unknown[];choices?:unknown;rollOption?:string};
export type PinnedLasting={kind:'rune'}|{kind:'bonus';value:number}|{kind:'material';materials:readonly string[];maxLevel?:number};
/** What the pinned effect item gives the affixed weapon. */
export function pinnedLasting(doc:SourceDoc,effects:readonly SourceDoc[]):PinnedLasting|undefined{
 const items=linkedEffects(doc,effects),rules=items.flatMap(e=>(e.system.rules??[]) as Rule[]);
 if(!items.length||items.some(e=>JSON.stringify([e.system.duration?.value,e.system.duration?.unit])!=='[1,"minutes"]'))return;
 const strike=rules.find(r=>r.key==='AdjustStrike'&&r.mode==='add');
 if(strike?.property==='property-runes'&&strike.value==='ghost-touch'&&strike.predicate?.includes('target:trait:incorporeal'))return {kind:'rune'};
 if(strike?.property==='materials'){
  const lists=rules.filter(r=>r.key==='ChoiceSet'),weapons=lists[0]?.choices as {predicate?:{lte?:unknown[]}[]}|undefined,limit=weapons?.predicate?.[0]?.lte?.[1];
  const materials=(lists.find(r=>Array.isArray(r.choices))?.choices as {value:string}[]).map(c=>c.value).sort();
  return {kind:'material',materials,...(limit===undefined?{}:{maxLevel:Number(limit)})};
 }
 const greater=/\(greater\)/i.test(doc.name),bonus=rules.find(r=>greater?r.key==='AdjustModifier'&&r.mode==='upgrade':r.key==='FlatModifier'&&r.type==='status'&&r.predicate?.includes('target:mark:grudgestone'));
 return bonus?{kind:'bonus',value:Number(bonus.value)}:undefined;
}
const geometry=(turnOwnerId:string,round=1)=>{
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:8,gridHeight:8,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap:GroundGeometry['tileMap']=new Map();
 return {encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId,defensiveWindows:true,outcomeWindows:true}} as GroundGeometry;
};
/** `expect` differs from the pinned effect only in the harness's own tests. */
export function checkLastingTalisman(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,effects:readonly SourceDoc[]=[],expect?:PinnedLasting):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},pinned=expect??pinnedLasting(doc,effects),text=String(doc.system.description.value),stock=affixedTalismanStock(lookupEquipment(entry.sourceId),'talisman',1);
 if(!pinned||!/for 1 minute/.test(text))return {...none,gaps:['no headless harness for this lasting effect']};
 if(!stock)return {...none,gaps:['item has no live stock']};
 const failures:string[]=[],refused=new Set<string>(),chosen=new Set<string>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),pick=<T,>(...list:T[])=>list[roll(list.length)];
  const spent=roll(8)===0,held=roll(8)!==0,raging=roll(8)===0,ghost=roll(4)!==0,accept=roll(5)!==0,level=pick(0,4,8,9,15,16),group=roll(6)?'sword':'club',ac=pick(5,18,24);
  const blade=weapon({id:'blade',name:'Blade',group,weaponCategory:'martial',damageType:'slashing',attackBonus:12,sourceItemLevel:level,damageSourceInventory:{materials:[],propertyRunesKnown:true}});
  const owner=person({id:'owner',name:'Owner',side:'pc',x:1,ac:10,reactionAvailable:false,weapons:[blade],heldWeaponHands:held?{blade:1}:{},freeHands:held?1:2,conditions:raging?[{name:'Raging'}]:[],
   consumables:[{...stock,usedThisSession:spent?1:0}],carriedItems:[{id:'link',name:stock.name,hands:1,drawAllowed:false,consumableId:stock.id,affixedToWeaponId:'blade',affixedSourceId:entry.sourceId}]});
  const other={weaknesses:pinned.kind==='material'?[{type:'cold-iron',value:7}]:[],weapons:[weapon({id:'maul',name:'Maul',attackBonus:pick(6,30)})],traits:ghost?['incorporeal']:[]};
  const foe=person({id:'foe',name:'Foe',side:'enemy',x:2,ac,...other}),second=person({id:'second',name:'Second',side:'enemy',x:1,y:1,ac,...other});
  const id=entry.sourceId+' #'+trial,label=id+[spent&&' spent',!held&&' not held',raging&&' raging',ghost&&' incorporeal',' level '+level,' '+group,accept?' accept':' decline'].filter(Boolean).join('');
  let offered=0;
  const play=(snapshot:ReturnType<typeof initialCombatantSnapshot>,request:ActionRequest,turn:string,round=1,answer=accept)=>{
   let run=dispatchCombatAction(snapshot,request,snapshot.revision,geometry(turn,round),random);
   for(let i=0;run.snapshot.pending;i++){
    if(i>9)throw Error('windows never close');
    const prompt=pendingCombatPrompt(run.snapshot)!,mine=prompt.choices.find(c=>c.actionId===entry.sourceId);
    if(mine){offered++;if(!mine.label.includes(doc.name))throw Error('prompt does not name the talisman');}
    run=resumeCombatAction(JSON.parse(JSON.stringify(run.snapshot)),combatPromptDecision(prompt,mine&&answer?mine.id:prompt.requiredChoice?prompt.choices[0].id:null),run.snapshot.revision,geometry(turn,round),random);
   }
   const receipt=run.snapshot.receipts.at(-1),changes=(receipt?.request.id===request.id?receipt.changes:[]) as readonly StateChange[];
   return {snapshot:run.snapshot,completed:(run.route as {result?:{status?:string}}).result?.status==='completed',degree:changes.find(c=>c.type==='strike.check')?.data.degree,
    damage:changes.find(c=>c.type==='strike.damage')?.data as {packets?:{type:string;amount:number}[];nonlethal?:boolean;damageSource?:{ghostTouch?:boolean;materials?:string[]}}|undefined,at:(who:string)=>run.snapshot.state.find(c=>c.id===who)!};
  };
  const strikeAt=(snapshot:ReturnType<typeof initialCombatantSnapshot>,name:string,target:string)=>{
   const ready={...snapshot,state:snapshot.state.map(c=>c.id==='owner'?{...c,actionsRemaining:3,attacksThisTurn:0,weapons:c.weapons.map(w=>({...w,attackBonus:99}))}:c)},request=strikeRequest(id+name,'owner',target,'blade');
   return play(ready,request,'owner',2,false);
  };
  const hit=(d:unknown)=>d==='success'||d==='criticalSuccess',lost=(before:Combatant,after:Combatant)=>before.currentHp-after.currentHp;
  try{
   ran++;
   const start=initialCombatantSnapshot([owner,foe,second]),usable=!spent&&!raging&&held;
   if(pinned.kind==='material'){
    const metal=group==='sword',allowed=usable&&metal&&(pinned.maxLevel===undefined||level<=pinned.maxLevel),options=activateAffixedOptions(start.state,'owner','talisman','owner').flatMap(o=>o.material??[]);
    if(!allowed){
     if(options.length)throw Error('offered '+options.join());
     const tried=play(start,activateAffixedRequest(id,'owner','talisman','cold-iron'),'owner');
     if(tried.completed||tried.at('owner').consumables![0].usedThisSession!==(spent?1:0))throw Error('a refused talisman was spent');
     refused.add(spent?'spent dose':raging?'concentrate while raging':!held?'unheld weapon':!metal?'nonmetal weapon':'weapon level');continue;
    }
    if([...options].sort().join()!==pinned.materials.join())throw Error('offers '+options.join()+', published '+pinned.materials.join());
    const material=pick(...options),used=play(start,activateAffixedRequest(id,'owner','talisman',material),'owner'),mark=used.at('owner').conditions[0];
    chosen.add(material);
    if(!used.completed||used.at('owner').actionsRemaining!==2||used.at('owner').consumables![0].usedThisSession!==1)throw Error('activation did not cost one action and one dose');
    if(mark?.durationRounds!==10||mark.expiresAt!=='start'||mark.expiresOnId!=='owner'||mark.weaponId!=='blade')throw Error('does not last 1 minute on this weapon');
    const after=strikeAt(used.snapshot,':later','foe'),seen=after.damage?.damageSource?.materials??[];
    if(hit(after.degree)&&(!seen.includes(material)||seen.some(m=>m!==material&&!(material==='dawnsilver'&&m==='silver'))))throw Error('Strike counts as '+seen.join());
    accepted++;continue;
   }
   const defensive=pinned.kind==='bonus',first=defensive?play(start,strikeRequest(id,'foe','owner','maul'),'foe'):play(start,strikeRequest(id,'owner','foe','blade'),'owner');
   if(!defensive&&!held){if(first.completed)throw Error('an unheld weapon made a Strike');refused.add('unheld weapon');continue;}
   if(!first.completed)throw Error('did not settle');
   const triggered=defensive?first.degree==='criticalSuccess':hit(first.degree)&&ghost,due=triggered&&usable;
   if((offered===1)!==due)throw Error(due?'was not offered':'was offered without its trigger');
   if(triggered&&!due)refused.add(spent?'spent dose':raging?'concentrate while raging':'unheld weapon');
   const took=due&&accept,ownerNow=first.at('owner'),mark=ownerNow.conditions.find(c=>c.sourceId===entry.sourceId);
   if(ownerNow.consumables![0].usedThisSession!==(spent||took?1:0))throw Error('the wrong number of doses was spent');
   if(!!mark!==took)throw Error(took?'left no effect':'left an effect unused');
   if(took&&(mark!.durationRounds!==10||mark!.expiresAt!=='start'||mark!.expiresOnId!=='owner'||mark!.weaponId!=='blade'))throw Error('does not last 1 minute on this weapon');
   if(took&&ownerNow.actionsRemaining!==(defensive?3:2))throw Error('a free activation cost an action');
   if(held){
    const now=strikeAt(first.snapshot,':now','foe'),elsewhere=strikeAt(first.snapshot,':second','second');
    if(!now.completed||!elsewhere.completed)throw Error('the later Strike did not settle');
    if(pinned.kind==='rune'){
     const touch=(r:typeof now)=>r.damage?.damageSource?.ghostTouch===true;
     if(hit(first.degree)&&touch(first)!==took)throw Error('the triggering hit is '+(took?'not ':'')+'ghost touch');
     if(touch(now)!==took||touch(elsewhere))throw Error('ghost touch does not follow the triggering creature');
    }else{
     // 1d6+2 plus the bonus, doubled on the critical hit the roll of 99 gives.
     const range=(r:typeof now,target:string,bonus:number)=>{const total=lost(first.at(target),r.at(target)),twice=r.degree==='criticalSuccess'?2:1,rage=raging?2:0,low=(3+rage+bonus)*twice,high=(8+rage+bonus)*twice;if(total<low||total>high)throw Error('dealt '+total+' to '+target+', expected '+low+' to '+high);};
     range(now,'foe',took?pinned.value:0);range(elsewhere,'second',0);
    }
   }
   if(took)accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const wanted=['spent dose','concentrate while raging','unheld weapon',...(pinned.kind==='material'?['nonmetal weapon',...(pinned.maxLevel===undefined?[]:['weapon level'])]:[])];
 const gaps=[...(accepted?[]:['never used']),...wanted.filter(k=>!refused.has(k)).map(k=>'refusal not exercised: '+k),...(pinned.kind==='material'?pinned.materials.filter(m=>!chosen.has(m)).map(m=>'never chosen: '+m):[])];
 return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:gaps,failures};
}
