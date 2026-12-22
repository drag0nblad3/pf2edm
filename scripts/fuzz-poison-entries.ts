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
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {PUBLISHED_MONSTER_SAVE_PREFIX} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {reviewedSaveAbilityRequest} from '../src/lib/rules/integration/reviewedSaveAbility';
import {compiledSaveActivities} from '../src/lib/rules/imports/compiledSaveActivities';
import {STRIKE_AFFLICTION} from '../src/lib/rules/integration/strikeAffliction';
import type {CompiledEntry,RandomSource,RuleEvent,StateChange} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData,ConditionInstance} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

/** `lasting` conditions recover on their own terms, not with the stage. */
export interface PoisonStage {rounds:number;dice?:readonly [number,number];type?:string;conditions:Readonly<Record<string,number>>;lasting:Readonly<Record<string,number>>}
export interface PublishedPoison {dc:number;rounds:number;stages:readonly PoisonStage[]}
const names=['Clumsy','Enfeebled','Stupefied','Off-Guard','Fatigued','Confused','Slowed','Sickened','Frightened','Drained','Doomed','Paralyzed','Stunned','Blinded','Unconscious'];
const outlasting=['Drained','Frightened','Sickened'];
/** What the document's own markup says, or an error where it says more. */
export function publishedPoison(doc:SourceDoc):PublishedPoison{
 const text=String(doc.system.description?.value).replace(/@UUID\[[^\]]*\.([A-Za-z-]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).replace(/<[^>]*>/g,' ');
 const dc=/dc:(\d+)/.exec(text),rounds=/Maximum Duration\s+(\d+) rounds/.exec(text),[,...parts]=text.split(/Stage\s+\d\s/);
 if(!dc||!rounds||!parts.length)throw Error('No published poison');
 return {dc:Number(dc[1]),rounds:Number(rounds[1]),stages:parts.map(part=>{
  const damage=/(\d+)d(\d+)\W+(poison|acid|cold|fire|spirit|electricity|sonic|void)/i.exec(part),rounds=/\((\d) rounds?\)/.exec(part);
  const all=Object.fromEntries(names.flatMap(n=>{const m=new RegExp('\\b'+n+'\\b(?: (\\d))?','i').exec(part);return m?[[n,Number(m[1]??0)]]:[];}));
  const pick=(keep:boolean)=>Object.fromEntries(Object.entries(all).filter(([n])=>outlasting.includes(n)===keep));
  const left=part.replace(/@Damage/g,' ').replace(/\d+d\d+/g,' ').replace(/(?:for 1 round )?\(\d rounds?\)/,' ').replace(new RegExp('\\b(?:'+names.join('|')+')\\b(?: \\d)?','gi'),' ').replace(/\b(?:poison|acid|cold|fire|spirit|electricity|sonic|void|damage|plus|and)\b|[\s,.;[\]]/g,'');
  if(left||(part.match(/\d+d\d+/g)??[]).length>1||!rounds)throw Error('Stage says more: '+part.trim());
  return {rounds:Number(rounds[1]),...(damage?{dice:[Number(damage[1]),Number(damage[2])] as const,type:damage[3].toLowerCase()}:{}),conditions:pick(false),lasting:pick(true)};
 })};
}
const show=(v:unknown)=>JSON.stringify(v);
const lastingOf=(conditions:readonly ConditionInstance[])=>Object.fromEntries(outlasting.flatMap(n=>{const c=conditions.find(x=>x.name===n);return c?[[n,c.value??0]]:[];}));
const same=(a:object,b:object)=>show(Object.entries(a).sort())===show(Object.entries(b).sort());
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
 // A swarm carries its venom in an activity that asks for its own save first.
 let attacker:Combatant,weaponIds:string[],carry:string|undefined;
 if(embedded){
  const slugs=(w:Combatant['weapons'][number])=>w.attackEffects??[];
  let placed;
  try{placed=instantiateCreature({compendiumId:root,id:'poisoner',spawnX:1,spawnY:1});}catch{return {...none,gaps:['creature cannot be placed']};}
  encounter.enemies=[placed];
  attacker=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
  // The document's own Strikes say which of them carry it.
  const slug=lookupCreature(root)!.abilities.find(a=>a.name===doc.name)?.slug??doc.name.toLowerCase().replaceAll(' ','-');
  weaponIds=attacker.weapons.filter(w=>slugs(w).includes(slug)).map(w=>w.id);
  const carrier=compiledSaveActivities.find(a=>a.parentId===root&&a.mechanics.exposure?.sourceItemId===entry.sourceId);
  carry=carrier&&PUBLISHED_MONSTER_SAVE_PREFIX+root+'/'+(carrier.slug??carrier.name.toLowerCase().replaceAll(' ','-'));
  if(carry)weaponIds=[''];
  if(!weaponIds.length)return {...none,gaps:['no poisoned Strike']};
  // A Strike the engine refuses for its weapon traits is not made at all, so it cannot carry anything.
  if(!carry)weaponIds=weaponIds.filter(id=>!strikeWeaponTraitIssue(attacker,attacker.weapons.find(w=>w.id===id)!,encounter));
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
  const weaponId=weaponIds[trial%weaponIds.length],weapon=attacker.weapons.find(w=>w.id===weaponId)!,resists=!!carry&&random.next()<0.3;
  const label=sourceId+' #'+trial+(weaponIds.length>1&&!carry?' '+weapon.name:'')+(immune?' immune':'')+' save '+bonus;
  const victim=person({id:'victim',name:'Victim',side:embedded?'pc':'enemy',x:carry?1:weapon.isRanged?5:embedded&&meleeReachFt(attacker,weapon)===0?1:2,ac:12+Math.floor(random.next()*18),saves:{fortitude:bonus,reflex:carry?(resists?60:-60):0,will:0},...(immune?{immunities:['poison']}:{})});
  /** What the poison did, once the hit or the failed save exposed the victim. */
  const judge=(state:readonly Combatant[],events:readonly RuleEvent[],hit:boolean,save:{natural:number;total:number;degree:string}|undefined)=>{
   const after=state.find(c=>c.id===victim.id)!,carrier=after.conditions.find(c=>c.affliction);
   if(!!save!==(hit&&!immune))throw Error(save?'exposed'+(immune?' though immune':' without a hit or a failed save'):'it did not expose the target');
   if(!save){if(carrier)throw Error('poisoned without an exposure');return;}
   const {natural,total}=save,degree=degreeOf(natural,total,expect.dc);
   if(total!==natural+bonus)throw Error('save total '+total+' is not '+natural+'+'+bonus);
   if(save.degree!==degrees[degree])throw Error('save degree '+save.degree+', by the rules '+degrees[degree]);
   const stage=degree===1?1:degree===0?Math.min(2,expect.stages.length):0;
   if((carrier?.affliction?.occurrence.lifecycle.stage??0)!==stage)throw Error('degree '+degrees[degree]+' gave stage '+carrier?.affliction?.occurrence.lifecycle.stage);
   const poisoned=events.filter(e=>e.type==='damage.after'&&e.actionId===sourceId),dice=stage?expect.stages[stage-1].dice:undefined;
   if(poisoned.length!==(dice?1:0))throw Error('poison damage was dealt '+poisoned.length+' times');
   if(dice&&poisoned[0].data.damageType!==expect.stages[stage-1].type)throw Error('dealt '+String(poisoned[0].data.damageType)+' damage, published '+expect.stages[stage-1].type);
   if(dice&&!(Number(poisoned[0].data.amount)>=dice[0]&&Number(poisoned[0].data.amount)<=dice[0]*dice[1]))throw Error('dealt '+poisoned[0].data.amount+', published '+dice.join('d'));
   const now=granted(after.conditions),wanted=stage?expect.stages[stage-1].conditions:{};
   if(show(Object.entries(now).sort())!==show(Object.entries(wanted).sort()))throw Error('conditions are '+show(now)+', published '+show(wanted));
   const kept=lastingOf(after.conditions),owed=stage?expect.stages[stage-1].lasting:{};
   if(!same(kept,owed))throw Error('lasting conditions are '+show(kept)+', published '+show(owed));
   if(after.maxHp!==2000&&after.maxHp!==undefined&&!owed.Drained)throw Error('maximum Hit Points changed');
   if(stage===1)delivered??=after.conditions;
   accepted++;
  };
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
   if(carry){
    const run=routeNativeDamageRequest(initialCombatantSnapshot([poisoner,victim]),reviewedSaveAbilityRequest('use-'+trial,poisoner.id,carry,{kind:'area'}),geometry.strike!,random)?.route;
    if(run?.kind!=='native'||run.result.status!=='completed')throw Error('the activity did not settle');
    const events=run.result.receipt.events,first=events.find(e=>e.type==='check.degree'&&e.actionId===carry)?.data.degree,save=events.find(e=>e.type==='check.degree'&&e.actionId===sourceId)?.data;
    judge(run.result.snapshot.state,events,first==='failure'||first==='criticalFailure',save&&{natural:Number(save.natural),total:Number(save.natural)+bonus,degree:String(save.degree)});
    continue;
   }
   const run=dispatchCombatAction(initialCombatantSnapshot([poisoner,victim]),strikeRequest('strike-'+trial,poisoner.id,victim.id,weaponId),0,geometry,random);
   if(!settled(run))throw Error('Strike did not settle: '+show((run.route as {result?:{issues?:unknown};reason?:unknown}).result?.issues??(run.route as {reason?:unknown}).reason));
   const receipt=run.snapshot.receipts.at(-1)!,events=receipt.events,change=(receipt.changes as readonly StateChange[]).find(c=>c.type===STRIKE_AFFLICTION);
   const attack=events.find(e=>e.type==='check.after'&&e.data.kind==='attack'&&e.actorId===poisoner.id)?.data.degree,hit=attack==='success'||attack==='criticalSuccess';
   if(!embedded&&!!run.snapshot.state.find(c=>c.id===poisoner.id)!.weapons[0].appliedPoison!==(attack==='failure'))throw Error('a '+attack+' left the wrong poison on the weapon');
   judge(run.snapshot.state,events,hit,change&&{natural:Number(change.data.natural),total:Number(change.data.total),degree:String(change.data.degree)});
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 // Every later stage, by failing each save until the poison runs its course.
 if(!delivered)return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:['never reached stage 1'],failures};
 let conditions=delivered,dealt:string[]=[],owed:Record<string,number>={...expect.stages[0].lasting};
 const port:AfflictionDamagePort=(due,next)=>{
  dealt.push(...due.packets.map(p=>p.amount+' '+p.type));
  // Stands in for the combat owner, which keeps the higher value.
  for(const c of due.lasting)next=[...next.filter(x=>x.name!==c.name),...[next.find(x=>x.name===c.name),c].filter(x=>!!x).sort((a,b)=>(b!.value??0)-(a!.value??0)).slice(0,1) as ConditionInstance[]];
  return {conditions:next,dead:false};
 };
 try{
  for(let elapsed=expect.stages[0].rounds,at=1,over=false;!over;at++){
   dealt=[];
   over=elapsed>=expect.rounds;
   const round=Math.min(elapsed,expect.rounds),stage=expect.stages[Math.min(at,expect.stages.length-1)];
   conditions=advancePersistentAfflictions(conditions,'victim',600+round*6,()=>'failure',sides=>1+Math.floor(random.next()*sides),'poison',port).conditions;
   const dice=over?undefined:stage.dice,wanted=over?{}:stage.conditions,[amount,type]=(dealt[0]??'').split(' ');
   if(!over)for(const [n,v] of Object.entries(stage.lasting))owed={...owed,[n]:Math.max(owed[n]??0,v)};
   if(dealt.length!==(dice?1:0)||dice&&!(type===stage.type&&Number(amount)>=dice[0]&&Number(amount)<=dice[0]*dice[1]))throw Error('round '+round+' dealt '+show(dealt)+', published '+(dice?dice.join('d')+' '+stage.type:'nothing'));
   if(!same(granted(conditions),wanted))throw Error('round '+round+' has '+show(granted(conditions))+', published '+show(wanted));
   if(!same(lastingOf(conditions),owed))throw Error('round '+round+' leaves '+show(lastingOf(conditions))+', published '+show(owed));
   if(conditions.some(c=>c.affliction)===over)throw Error(over?'the poison outlasts its maximum duration':'the poison ended early');
   elapsed+=stage.rounds;
  }
 }catch(error){failures.push(sourceId+' course: '+(error instanceof Error?error.message:String(error)));}
 return {trials:ran,accepted,disrupted:0,gaps:[],failures};
}
