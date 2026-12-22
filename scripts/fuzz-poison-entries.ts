// Headless execution of compiled poisons (slice 3.2). A real creature delivers
// the poison with its own Strike, or a character applies the dose and Strikes,
// through native transactions. Expected stages are read again from the source
// document, by a reader that shares nothing with the compiler's grammar.
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {meleeReachFt} from '../src/lib/rules/combat/sizeEffects';
import {advancePersistentAfflictions,type AfflictionDamagePort} from '../src/lib/rules/integration/afflictionConditions';
import {applyPoisonRequest} from '../src/lib/rules/integration/injuryPoison';
import {strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import {STRIKE_AFFLICTION} from '../src/lib/rules/integration/strikeAffliction';
import type {CompiledEntry,RandomSource,StateChange} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData,ConditionInstance} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

export interface PoisonStage {dice?:readonly [number,number];conditions:Readonly<Record<string,number>>}
export interface PublishedPoison {dc:number;rounds:number;stages:readonly PoisonStage[]}
const names=['Clumsy','Enfeebled','Stupefied','Off-Guard','Fatigued','Confused','Slowed','Sickened','Frightened','Drained','Doomed','Paralyzed','Stunned','Blinded','Unconscious'];
/** What the document's own markup says, or an error where it says more. */
export function publishedPoison(doc:SourceDoc):PublishedPoison{
 const text=String(doc.system.description?.value).replace(/@UUID\[[^\]]*\.([A-Za-z-]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).replace(/<[^>]*>/g,' ');
 const dc=/dc:(\d+)/.exec(text),rounds=/Maximum Duration\s+(\d+) rounds/.exec(text),[,...parts]=text.split(/Stage\s+\d\s/);
 if(!dc||!rounds||!parts.length)throw Error('No published poison');
 return {dc:Number(dc[1]),rounds:Number(rounds[1]),stages:parts.map(part=>{
  const dice=part.match(/\d+d\d+/g)??[],conditions=Object.fromEntries(names.flatMap(n=>{const m=new RegExp('\\b'+n+'\\b(?: (\\d))?','i').exec(part);return m?[[n,Number(m[1]??0)]]:[];}));
  const left=part.replace(/@Damage\[|\[poison\]|\]/g,' ').replace(/\d+d\d+/g,' ').replace(/\(1 round\)/,' ').replace(new RegExp('\\b(?:'+names.join('|')+')\\b(?: \\d)?','gi'),' ').replace(/\b(?:poison|damage|plus|and)\b|[\s,.;]/g,'');
  if(left||dice.length>1||!/\(1 round\)/.test(part))throw Error('Stage says more: '+part.trim());
  return {...(dice[0]?{dice:dice[0].split('d').map(Number) as unknown as [number,number]}:{}),conditions};
 })};
}
const show=(v:unknown)=>JSON.stringify(v);
const granted=(conditions:readonly ConditionInstance[])=>Object.fromEntries(names.flatMap(n=>{const c=conditions.find(x=>x.name===n&&x.afflictionGrant);return c?[[n,c.value??0]]:[];}));
const person=(over:Partial<Combatant>)=>({side:'pc',level:5,size:'Medium',y:1,zFt:0,currentHp:2000,maxHp:2000,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,actionsRemaining:3,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:10,reflex:10,will:10},...over}) as Combatant;
/** The save's degree by the core rules, from the die and the total alone. */
function degreeOf(natural:number,total:number,dc:number):number{
 const base=total>=dc+10?3:total>=dc?2:total<=dc-10?0:1;
 return Math.max(0,Math.min(3,base+(natural===20?1:natural===1?-1:0)));
}
const degrees=['criticalFailure','failure','success','criticalSuccess'];

/** `expect` differs from the document only in the harness's own tests. */
export function checkPoisonEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,expect:PublishedPoison=publishedPoison(doc)):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 const root=entry.sourceId.split('/item:')[0],embedded=root!==entry.sourceId,row=embedded?undefined:lookupEquipment(entry.sourceId);
 const encounter={id:'poison',title:'Poison',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[] as unknown[],terrainTiles:[],pcSpawns:[],subtitle:'',description:'',severity:'Low',xpReward:10} as unknown as CombatEncounterData;
 let attacker:Combatant,weaponIds:string[];
 if(embedded){
  const slugs=(w:Combatant['weapons'][number])=>w.attackEffects??[];
  let placed;
  try{placed=instantiateCreature({compendiumId:root,id:'poisoner',spawnX:1,spawnY:1});}catch{return {...none,gaps:['creature cannot be placed']};}
  encounter.enemies=[placed];
  attacker=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
  // The document's own Strikes say which of them carry it.
  const slug=lookupCreature(root)!.abilities.find(a=>a.name===doc.name)?.slug??doc.name.toLowerCase().replaceAll(' ','-');
  weaponIds=attacker.weapons.filter(w=>slugs(w).includes(slug)).map(w=>w.id);
  if(!weaponIds.length)return {...none,gaps:['no poisoned Strike']};
  // A Strike the engine refuses for its weapon traits is not made at all, so it cannot carry anything.
  weaponIds=weaponIds.filter(id=>!strikeWeaponTraitIssue(attacker,attacker.weapons.find(w=>w.id===id)!,encounter));
  if(!weaponIds.length)return {...none,gaps:['no poisoned Strike is native']};
 }else{
  if(!row)return {...none,gaps:['item has no live stock']};
  weaponIds=['blade'];
  attacker=person({id:'poisoner',name:'Poisoner',x:1,weapons:[{id:'blade',name:'Dagger',damageDice:1,damageDie:4,damageBonus:0,attackBonus:15,damageType:'piercing',isRanged:false,reachFt:5,reload:0,propertyRunes:[],traits:['agile','finesse'],weaponCategory:'simple',attackEffects:[]} as unknown as Combatant['weapons'][number]]});
 }
 const tileMap=buildTileMap([]);
 const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:attacker.id,nowSeconds:600,defensiveWindows:true,outcomeWindows:true}} as unknown as Parameters<typeof dispatchCombatAction>[3];
 const settled=(r:{route:unknown})=>(r.route as {result?:{status?:string}}).result?.status==='completed';
 const failures:string[]=[],sourceId=entry.sourceId;
 let ran=0,accepted=0,delivered:readonly ConditionInstance[]|undefined;
 for(let trial=0;trial<trials;trial++){
  const immune=random.next()<0.15,bonus=expect.dc-10+Math.floor(random.next()*17)-8,held=random.next()<0.85,actions=Math.floor(random.next()*4);
  const weaponId=weaponIds[trial%weaponIds.length],weapon=attacker.weapons.find(w=>w.id===weaponId)!;
  const label=sourceId+' #'+trial+(weaponIds.length>1?' '+weapon.name:'')+(immune?' immune':'')+' save '+bonus;
  const victim=person({id:'victim',name:'Victim',side:embedded?'pc':'enemy',x:weapon.isRanged?5:embedded&&meleeReachFt(attacker,weapon)===0?1:2,ac:12+Math.floor(random.next()*18),saves:{fortitude:bonus,reflex:0,will:0},...(immune?{immunities:['poison']}:{})});
  try{
   ran++;
   let poisoner={...attacker,actionsRemaining:3,attacksThisTurn:0};
   if(!embedded){
    const stock={id:'dose',name:doc.name,equipmentSourceId:sourceId,quantity:2,usedThisSession:0} as unknown as NonNullable<Combatant['consumables']>[number];
    const ready={...attacker,actionsRemaining:actions,heldWeaponHands:{[weaponId]:1},consumables:[stock],heldItemHands:held?{carry:1}:{},carriedItems:[{id:'carry',name:doc.name,hands:1,drawAllowed:true,consumableId:'dose'}]} as unknown as Combatant;
    const run=dispatchCombatAction(initialCombatantSnapshot([ready,victim]),applyPoisonRequest('apply-'+trial,ready.id,'dose',weaponId),0,geometry,random),cost=entry.actions[0].costs.find(c=>c.resource==='actions')!.amount;
    if(settled(run)!==(held&&actions>=cost))throw Error(settled(run)?'illegal use was allowed':'legal use was refused');
    if(!settled(run))continue;
    const after=run.snapshot.state.find(c=>c.id===ready.id)!;
    if(after.actionsRemaining!==actions-cost)throw Error('action cost is wrong');
    if(after.consumables![0].usedThisSession!==1||after.heldItemHands?.carry!==undefined)throw Error('exactly one dose was not spent');
    if(after.weapons[0].appliedPoison?.equipmentId!==sourceId)throw Error('the weapon is not poisoned');
    poisoner={...after,actionsRemaining:3};
   }
   const run=dispatchCombatAction(initialCombatantSnapshot([poisoner,victim]),strikeRequest('strike-'+trial,poisoner.id,victim.id,weaponId),0,geometry,random);
   if(!settled(run))throw Error('Strike did not settle: '+show((run.route as {result?:{issues?:unknown};reason?:unknown}).result?.issues??(run.route as {reason?:unknown}).reason));
   const receipt=run.snapshot.receipts.at(-1)!,events=receipt.events,change=(receipt.changes as readonly StateChange[]).find(c=>c.type===STRIKE_AFFLICTION),after=run.snapshot.state.find(c=>c.id===victim.id)!;
   const attack=events.find(e=>e.type==='check.after'&&e.data.kind==='attack'&&e.actorId===poisoner.id)?.data.degree,hit=attack==='success'||attack==='criticalSuccess',carrier=after.conditions.find(c=>c.affliction);
   if(!embedded&&!!run.snapshot.state.find(c=>c.id===poisoner.id)!.weapons[0].appliedPoison!==(attack==='failure'))throw Error('a '+attack+' left the wrong poison on the weapon');
   if(!!change!==(hit&&!immune))throw Error(change?'exposed on '+attack+(immune?' though immune':''):'a hit did not expose the target');
   if(!change){if(carrier)throw Error('poisoned without an exposure');continue;}
   const natural=Number(change.data.natural),total=Number(change.data.total),degree=degreeOf(natural,total,expect.dc);
   if(total!==natural+bonus)throw Error('save total '+total+' is not '+natural+'+'+bonus);
   if(change.data.degree!==degrees[degree])throw Error('save degree '+change.data.degree+', by the rules '+degrees[degree]);
   const stage=degree===1?1:degree===0?Math.min(2,expect.stages.length):0;
   if((carrier?.affliction?.occurrence.lifecycle.stage??0)!==stage)throw Error('degree '+degrees[degree]+' gave stage '+carrier?.affliction?.occurrence.lifecycle.stage);
   const poisoned=events.filter(e=>e.type==='damage.after'&&e.actionId===sourceId),dice=stage?expect.stages[stage-1].dice:undefined;
   if(poisoned.length!==(dice?1:0))throw Error('poison damage was dealt '+poisoned.length+' times');
   if(dice&&!(Number(poisoned[0].data.amount)>=dice[0]&&Number(poisoned[0].data.amount)<=dice[0]*dice[1]))throw Error('dealt '+poisoned[0].data.amount+', published '+dice.join('d'));
   const now=granted(after.conditions),wanted=stage?expect.stages[stage-1].conditions:{};
   if(show(Object.entries(now).sort())!==show(Object.entries(wanted).sort()))throw Error('conditions are '+show(now)+', published '+show(wanted));
   if(stage===1)delivered??=after.conditions;
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 // Every later stage, by failing each save until the poison runs its course.
 if(!delivered)return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:['never reached stage 1'],failures};
 let conditions=delivered,dealt:number[]=[];
 const port:AfflictionDamagePort=(due,next)=>{dealt.push(...due.packets.map(p=>p.amount));return {conditions:next,dead:false};};
 try{
  for(let round=1;round<=expect.rounds;round++){
   dealt=[];
   conditions=advancePersistentAfflictions(conditions,'victim',600+round*6,()=>'failure',sides=>1+Math.floor(random.next()*sides),'poison',port).conditions;
   const stage=expect.stages[Math.min(round,expect.stages.length-1)],over=round===expect.rounds,dice=over?undefined:stage.dice,wanted=over?{}:stage.conditions;
   if(dealt.length!==(dice?1:0)||dice&&!(dealt[0]>=dice[0]&&dealt[0]<=dice[0]*dice[1]))throw Error('round '+round+' dealt '+show(dealt)+', published '+(dice?.join('d')??'nothing'));
   if(show(Object.entries(granted(conditions)).sort())!==show(Object.entries(wanted).sort()))throw Error('round '+round+' has '+show(granted(conditions))+', published '+show(wanted));
   if(conditions.some(c=>c.affliction)===over)throw Error(over?'the poison outlasts its maximum duration':'the poison ended early');
  }
 }catch(error){failures.push(sourceId+' course: '+(error instanceof Error?error.message:String(error)));}
 return {trials:ran,accepted,disrupted:0,gaps:[],failures};
}
