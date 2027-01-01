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
import {combatActionRestrictions} from '../src/lib/rules/integration/combatConditionProjection';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {persistentRecoveryDC} from '../src/lib/rules/integration/persistentDamage';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {STRIKE_AFFLICTION} from '../src/lib/rules/integration/strikeAffliction';
import type {CompiledEntry,RandomSource,RuleEvent,StateChange} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData,ConditionInstance} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

/** `lasting` conditions recover on their own terms, not with the stage. */
export interface PoisonStage {seconds:number;/** The stage lasts this die of its length. */die?:number;slows?:{feet:number;all:boolean};noReactions?:boolean;/** Added to the DC to end persistent bleed damage. */clots?:number;/** Persistent bleeding, which outlasts the stage. */bleed?:string;dice?:readonly [number,number];type?:string;conditions:Readonly<Record<string,number>>;lasting:Readonly<Record<string,number>>}
export interface PublishedPoison {kind:'poison'|'disease';save:'fortitude'|'will';dc:number;/** Unlimited for a disease without one. */seconds:number;/** Nothing happens before this. */onset?:number;/** A second dose does nothing. */once?:boolean;/** While it bleeds, sickened stays at 1 or more. */bleedHolds?:boolean;stages:readonly PoisonStage[]}
const names=['Clumsy','Enfeebled','Stupefied','Off-Guard','Fatigued','Confused','Slowed','Sickened','Frightened','Drained','Doomed','Paralyzed','Stunned','Blinded','Unconscious'];
const outlasting=['Drained','Frightened','Sickened','Prone','Blinded'];
const lengths:Record<string,number>={round:6,minute:60,hour:3600,day:86400};
const plain=(doc:SourceDoc)=>String(doc.system.description?.value).replace(/@UUID\[Compendium\.pf2e\.bestiary-effects\.[^\]]*\]/g,'').replace(/@UUID\[[^\]]*\.([A-Za-z-]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).replace(/<[^>]*>/g,' ');
/** One stage as printed. */
function publishedStage(said:string):PoisonStage{
  // A bleed that returns every few hours is listed as not played.
  said=said.replace(/,? and you take @Damage\[\d+d\d+\[bleed\]\]\{[^}]*\} every \[\[[^\]]*\]\]\{1d4 hours\}/,'');
  // That drained stays until the cure is listed as not played.
  said=said.replace(/ and can.t recover from the drained condition until the disease is cured/,'');
  const clots=/the DC to recover from persistent bleed is increased by (\d)/.exec(said);
  const bleed=/(\d+d\d+) persistent bleed damage/i.exec(said)?.[1],held=/ and the creature can.t reduce its Sickened value below 1/i.exec(said)?.[0],blind=/Blinded for 1 minute/i.exec(said)?.[0];
  const part=said.replace(/\|traits:[a-z,]+/,'').replace(bleed?bleed+' persistent bleed damage':'','').replace(held??'','').replace(clots?.[0]??'','').replace(blind??'','');
  const damage=/(\d+)(?:d(\d+))?\W+(poison|acid|cold|fire|spirit|electricity|sonic|void)/i.exec(part),lasts=/\((?:\[\[[^\]]*\]\]\{)?(?:(\d+)|1d(\d+)) (round|minute|hour|day)s?\}?\)/.exec(part);
  const slowed=/\W(\d+)-foot status penalty to (all )?Speeds?/i.exec(part),noReactions=/the creature (?:cannot|can.t) use reactions/i.test(part);
  const all=Object.fromEntries(names.flatMap(n=>{const m=new RegExp('\\b'+n+'\\b(?: (\\d))?','i').exec(part);return m?[[n,Number(m[1]??0)]]:[];}));
  const pick=(keep:boolean)=>Object.fromEntries(Object.entries(all).filter(([n])=>(outlasting.includes(n)&&n!=='Blinded'&&!(held&&n==='Sickened'))===keep));
  const left=part.replace(lasts?.[0]??'',' ').replace(slowed?.[0]??'',' ').replace(/the creature (?:cannot|can.t) use reactions|no effect|with no Perception check to wake up|for 1 round/gi,' ').replace(/@Damage/g,' ').replace(/\d+d\d+|\[\d+(?=\[)/g,' ').replace(new RegExp('\\b(?:'+names.join('|')+')\\b(?: \\d)?','gi'),' ').replace(/\b(?:poison|acid|cold|fire|spirit|electricity|sonic|void|damage|plus|and)\b|[\s,.;[\]]/g,'');
  if(left||(part.replace(lasts?.[0]??'','').match(/\d+d\d+/g)??[]).length>1||!lasts)throw Error('Stage says more: '+part.trim());
  return {seconds:Number(lasts[1]??1)*lengths[lasts[3]],...(lasts[2]?{die:Number(lasts[2])}:{}),...(slowed?{slows:{feet:Number(slowed[1]),all:!!slowed[2]}}:{}),...(noReactions?{noReactions}:{}),...(clots?{clots:Number(clots[1])}:{}),...(damage?{dice:[Number(damage[1]),Number(damage[2]??1)] as const,type:damage[3].toLowerCase()}:{}),...(bleed?{bleed}:{}),conditions:pick(false),lasting:{...pick(true),...(blind?{Blinded:0}:{}),...('Unconscious' in all?{Prone:0}:{})}};
}
/** The affliction a spell prints, with the caster's DC; its save is the spell's. */
export function publishedSpellAffliction(doc:SourceDoc,dc:number):(PublishedPoison&{name:string;kind:'poison'|'disease';immuneSeconds?:number;bleedHolds:boolean;/** The first stage after a critical failure and a failure. */starts:readonly number[]})|undefined{
 const text=plain(doc).split(/Heightened|PFS Note/)[0].replace(/\s+/g,' ').replace(/(Stage \d.*?) Critical Success .*/,'$1'),head=/([A-Z][a-z’']+(?: [A-Z][a-z’']+)*)\s*\(([a-z, ]+)\)\s+(?:Level \d+|(?=Stage 1\s))/.exec(text),[,...parts]=text.split(/Stage\s+\d\s/);
 if(!head||!parts.length)return;
 const most=/Maximum Duration\s+(\d+) (round|minute|hour)s/.exec(text),immune=/is immune to [a-z ]+ for (\d+) week/i.exec(text);
 const starts=['Critical Failure','(?<!Critical )Failure'].map(d=>Number(new RegExp(d+' (?:[^.]*\\. )??[^.]*? at stage (\\d)').exec(plain(doc).replace(/\s+/g,' '))?.[1]));
 return {starts,name:head[1],kind:/poison/.test(head[2])?'poison':'disease',save:doc.system.defense.save.statistic,dc,seconds:most?Number(most[1])*lengths[most[2]]:Infinity,stages:parts.map(publishedStage),...(immune?{immuneSeconds:Number(immune[1])*604800}:{}),bleedHolds:/below 1 while it.s taking persistent bleed damage/.test(text)};
}
/** What the document's own markup says, or an error where it says more. */
export function publishedPoison(doc:SourceDoc):PublishedPoison{
 const text=plain(doc);
 const dc=/dc:(\d+)/.exec(text),save=/@Check\[(fortitude|will)\|/.exec(text),disease=!!doc.system.traits?.value?.includes('disease'),onset=/Onset\s+(\d+) (minute|hour|day)/.exec(text),most=/Maximum Duration\s+(\d+) (round|minute|hour)s/.exec(text),[,...parts]=text.split(/Stage\s+\d\s/);
 if(!dc||!save||!most&&!disease||!parts.length)throw Error('No published poison');
 return {kind:disease?'disease':'poison',save:save[1] as PublishedPoison['save'],dc:Number(dc[1]),seconds:most?Number(most[1])*lengths[most[2]]:Infinity,...(onset?{onset:Number(onset[1])*lengths[onset[2]]}:{}),...(/Further exposure to [^.]*(?:doesn.t|does not) require/.test(text)?{once:true}:{}),stages:parts.map(publishedStage)};
}
const show=(v:unknown)=>JSON.stringify(v);
const lastingOf=(conditions:readonly ConditionInstance[])=>Object.fromEntries(outlasting.flatMap(n=>{const c=conditions.find(x=>x.name===n&&!x.afflictionGrant&&!x.conditionFloor);return c?[[n,c.value??0]]:[];}));
const same=(a:object,b:object)=>show(Object.entries(a).sort())===show(Object.entries(b).sort());
const granted=(conditions:readonly ConditionInstance[])=>Object.fromEntries(names.flatMap(n=>{const c=conditions.find(x=>x.name===n&&x.afflictionGrant);return c?[[n,c.value??0]]:[];}));
const person=(over:Partial<Combatant>)=>({side:'pc',level:5,size:'Medium',y:1,zFt:0,currentHp:2000,maxHp:2000,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,actionsRemaining:3,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:10,reflex:10,will:10},...over}) as Combatant;
/** What a stage does besides damage and named conditions: Speeds and reactions, as the engine answers for them. */
function checkLimits(conditions:readonly ConditionInstance[],stage:PoisonStage|undefined){
 const clotting=persistentRecoveryDC(person({id:'victim',conditions:[...conditions]}),'bleed'),burning=persistentRecoveryDC(person({id:'victim',conditions:[...conditions]}),'fire');
 if(clotting!==15+(stage?.clots??0)||burning!==15)throw Error('persistent bleed ends at DC '+clotting+' and fire at '+burning+', published +'+(stage?.clots??0)+' for bleed');
 if(['Paralyzed','Unconscious','Prone','Confused'].some(n=>conditions.some(c=>c.name===n)))return;
 const c=person({id:'victim',x:1,speedFt:60,conditions:[...conditions]}),land=60-movementAllowanceFt(c,[c],'stride'),fly=60-movementAllowanceFt(c,[c],'fly',60),feet=stage?.slows?.feet??0;
 if(land!==feet)throw Error('land Speed lost '+land+' feet, published '+feet);
 if(fly!==(stage?.slows?.all?feet:0))throw Error('fly Speed lost '+fly+' feet, published '+(stage?.slows?.all?feet:0));
 const refused=combatActionRestrictions(c,{id:'reaction',reaction:true,traits:[]}).length>0;
 if(refused!==!!stage?.noReactions)throw Error(refused?'reactions are refused':'reactions are still allowed');
}
/** How long the stage that began at `from` runs, once it is a length the document allows. */
function deadline(conditions:readonly ConditionInstance[],from:number,stage:PoisonStage):number{
 const until=conditions.find(c=>c.affliction)!.affliction!.occurrence.lifecycle.nextSaveAt,lengths=(until-from)/stage.seconds;
 if(stage.die?!Number.isInteger(lengths)||lengths<1||lengths>stage.die:lengths!==1)throw Error('a stage lasts '+(until-from)+' seconds, published '+(stage.die?'1d'+stage.die+' times ':'')+stage.seconds);
 return until;
}
/** The save's degree by the core rules, from the die and the total alone. */
function degreeOf(natural:number,total:number,dc:number):number{
 const base=total>=dc+10?3:total>=dc?2:total<=dc-10?0:1;
 return Math.max(0,Math.min(3,base+(natural===20?1:natural===1?-1:0)));
}
const degrees=['criticalFailure','failure','success','criticalSuccess'];

/** Every later stage, by failing each save until the affliction runs its course.
 * `delivered` is what stage 1 left at second 600. */
export function checkCourse(delivered:readonly ConditionInstance[],expect:PublishedPoison,random:RandomSource,victim='victim'):void{
 // A poison that never bleeds can come with a Strike whose own persistent damage goes on beside it.
 const others=new Set(expect.stages.some(s=>s.bleed)?[]:delivered.filter(c=>c.name==='Persistent Damage').map(c=>c.damageFormula+' '+c.damageType));
 let conditions=delivered,bleeds=expect.onset?undefined:expect.stages[0].bleed,dealt:string[]=[],owed:Record<string,number>=expect.onset?{}:{...expect.stages[0].lasting};
 const onset=expect.onset??0,first:PoisonStage=onset?{seconds:onset,conditions:{},lasting:{}}:expect.stages[0],ends=600+onset+expect.seconds;
 const port:AfflictionDamagePort=(due,next)=>{
  dealt.push(...due.packets.map(p=>p.amount+' '+p.type));
  // Stands in for the combat owner, which keeps the higher value.
  for(const c of due.lasting)next=c.applicationId?[...next.filter(x=>x.applicationId!==c.applicationId),c]:[...next.filter(x=>x.name!==c.name||x.afflictionGrant||x.conditionFloor),...[next.find(x=>x.name===c.name&&!x.afflictionGrant&&!x.conditionFloor),c].filter(x=>!!x).sort((a,b)=>(b!.value??0)-(a!.value??0)).slice(0,1) as ConditionInstance[]];
  return {conditions:next,dead:false};
 };
 // A disease with no end is followed until its last stage has come round again.
 for(let at=onset?0:1,over=false,from=600,until=deadline(conditions,600,first);!over&&(ends<Infinity||at<=expect.stages.length);at++){
  dealt=[];
  over=until>=ends;
  const now=Math.min(until,ends),round=(now-600)/6,stage=expect.stages[Math.min(at,expect.stages.length-1)];
  const advance=(time:number)=>advancePersistentAfflictions(conditions,victim,time,()=>'failure',sides=>1+Math.floor(random.next()*sides),expect.kind,port);
  if(advance(now-1).settled)throw Error('the stage ended early');
  conditions=advance(now).conditions;
  const dice=over?undefined:stage.dice,wanted=over?{}:stage.conditions,[amount,type]=(dealt[0]??'').split(' ');
  if(!over)for(const [n,v] of Object.entries(stage.lasting))owed={...owed,[n]:Math.max(owed[n]??0,v)};
  if(dealt.length!==(dice?1:0)||dice&&!(type===stage.type&&Number(amount)>=dice[0]&&Number(amount)<=dice[0]*dice[1]))throw Error('round '+round+' dealt '+show(dealt)+', published '+(dice?dice.join('d')+' '+stage.type:'nothing'));
  if(!same(granted(conditions),wanted))throw Error('round '+round+' has '+show(granted(conditions))+', published '+show(wanted));
  if(!same(lastingOf(conditions),owed))throw Error('round '+round+' leaves '+show(lastingOf(conditions))+', published '+show(owed));
  if(conditions.some(c=>c.affliction)===over)throw Error(over?'the poison outlasts its maximum duration':'the poison ended early');
  if(!over&&stage.bleed)bleeds=stage.bleed;
  const bleeding=conditions.filter(c=>c.name==='Persistent Damage'&&!others.has(c.damageFormula+' '+c.damageType)),floor=conditions.filter(c=>c.conditionFloor);
  if(show(bleeding.map(c=>c.damageFormula))!==show(bleeds?[bleeds]:[])||floor.length!==(bleeds&&expect.bleedHolds?1:0))throw Error('round '+round+' bleeds '+show(bleeding.map(c=>c.damageFormula))+', published '+bleeds);
  checkLimits(conditions,over?undefined:stage);
  if(over)break;
  from=now;until=deadline(conditions,from,stage);
  // Damage wakes a sleeper; the poison runs on, and its next stage can put them back to sleep.
  if('Unconscious' in stage.conditions){
   const hurt=applyCombatDamage([person({id:'victim',name:'Victim',x:1,conditions:[...conditions]})],{targetId:'victim',rawDamage:1,damageType:'slashing'},undefined,sides=>1+Math.floor(random.next()*sides)).state[0].conditions;
   if(hurt.some(c=>c.name==='Unconscious'))throw Error('damage does not wake the sleeper');
   if(!hurt.some(c=>c.name==='Prone')||deadline(hurt,from,stage)!==until)throw Error('waking changed more than the sleep');
   conditions=hurt;
  }
 }
}
/** `expect` differs from the document only in the harness's own tests. */
export function checkPoisonEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,expect:PublishedPoison=publishedPoison(doc)):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 const root=entry.sourceId.split('/item:')[0],embedded=root!==entry.sourceId,row=embedded?undefined:lookupEquipment(entry.sourceId);
 const encounter={id:'poison',title:'Poison',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[] as unknown[],terrainTiles:[],pcSpawns:[],subtitle:'',description:'',severity:'Low',xpReward:10} as unknown as CombatEncounterData;
 // A swarm carries its venom in an activity that asks for its own save first.
 let attacker:Combatant,weaponIds:string[],carry:string|undefined,everyResult=false;
 if(embedded){
  const slugs=(w:Combatant['weapons'][number])=>w.attackEffects??[];
  let placed;
  try{placed=instantiateCreature({compendiumId:root,id:'poisoner',spawnX:1,spawnY:1});}catch{return {...none,gaps:['creature cannot be placed']};}
  encounter.enemies=[placed];
  attacker=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
  // The document's own Strikes say which of them carry it.
  const slug=lookupCreature(root)!.abilities.find(a=>a.name===doc.name)?.slug??doc.name.toLowerCase().replaceAll(' ','-');
  weaponIds=attacker.weapons.filter(w=>slugs(w).includes(slug)).map(w=>w.id);
  // Where Strikes carry it too, they are the plain way to meet it.
  const carrier=weaponIds.length?undefined:compiledSaveActivities.find(a=>a.parentId===root&&a.mechanics.exposure?.sourceItemId===entry.sourceId);
  carry=carrier&&PUBLISHED_MONSTER_SAVE_PREFIX+root+'/'+(carrier.slug??carrier.name.toLowerCase().replaceAll(' ','-'));
  // The save checker reads the same sentence from the activity's own document.
  everyResult=!!carrier?.mechanics.exposure?.anyResult;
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
 const incapacitates=(doc.system.traits?.value??[]).includes('incapacitation'),sourceLevel=embedded?attacker.level:Number((doc.system.level as {value?:number}|undefined)?.value??0);
 const settled=(r:{route:unknown})=>(r.route as {result?:{status?:string}}).result?.status==='completed';
 const failures:string[]=[],sourceId=entry.sourceId;
 let ran=0,accepted=0,delivered:readonly ConditionInstance[]|undefined,poisonedState:Combatant|undefined,again=0;
 for(let trial=0;trial<trials;trial++){
  // Every fourth trial is one that most likely starts the poison at stage 1.
  const plain=trial%4===0,immune=random.next()<0.15&&!plain,bonus=expect.dc-(plain?12:10+8-Math.floor(random.next()*17)),held=random.next()<0.85||plain,actions=plain?3:Math.floor(random.next()*4),higher=random.next()<0.3&&!plain;
  const weaponId=weaponIds[trial%weaponIds.length],weapon=attacker.weapons.find(w=>w.id===weaponId)!,resists=!!carry&&random.next()<0.3;
  const label=sourceId+' #'+trial+(weaponIds.length>1&&!carry?' '+weapon.name:'')+(immune?' immune':'')+(higher?' higher':'')+' save '+bonus;
  const victim=person({id:'victim',name:'Victim',side:embedded?'pc':'enemy',level:higher?sourceLevel+1:Math.max(1,sourceLevel),x:carry?1:weapon.isRanged?5:embedded&&meleeReachFt(attacker,weapon)===0?1:2,ac:12+Math.floor(random.next()*18),saves:{fortitude:0,reflex:carry?(resists?60:-60):0,will:0,[expect.save]:bonus},...(immune?{immunities:[expect.kind]}:{})});
  /** What the poison did, once the hit or the failed save exposed the victim. */
  const judge=(state:readonly Combatant[],events:readonly RuleEvent[],hit:boolean,save:{natural:number;total:number;degree:string}|undefined)=>{
   const after=state.find(c=>c.id===victim.id)!,carrier=after.conditions.find(c=>c.affliction);
   if(!!save!==(hit&&!immune))throw Error(save?'exposed'+(immune?' though immune':' without a hit or a failed save'):'it did not expose the target');
   if(!save){if(carrier)throw Error('poisoned without an exposure');return;}
   const {natural,total}=save,degree=Math.min(3,degreeOf(natural,total,expect.dc)+(incapacitates&&higher&&victim.level>sourceLevel?1:0));
   if(total!==natural+bonus)throw Error('save total '+total+' is not '+natural+'+'+bonus);
   if(save.degree!==degrees[degree])throw Error('save degree '+save.degree+', by the rules '+degrees[degree]);
   const stage=degree===1?1:degree===0?Math.min(2,expect.stages.length):0;
   if((carrier?.affliction?.occurrence.lifecycle.stage??0)!==stage)throw Error('degree '+degrees[degree]+' gave stage '+carrier?.affliction?.occurrence.lifecycle.stage);
   const begun=expect.onset?undefined:stage||undefined;
   const poisoned=events.filter(e=>e.type==='damage.after'&&e.actionId===sourceId),dice=begun?expect.stages[stage-1].dice:undefined;
   if(poisoned.length!==(dice?1:0))throw Error('poison damage was dealt '+poisoned.length+' times');
   if(dice&&poisoned[0].data.damageType!==expect.stages[stage-1].type)throw Error('dealt '+String(poisoned[0].data.damageType)+' damage, published '+expect.stages[stage-1].type);
   if(dice&&!(Number(poisoned[0].data.amount)>=dice[0]&&Number(poisoned[0].data.amount)<=dice[0]*dice[1]))throw Error('dealt '+poisoned[0].data.amount+', published '+dice.join('d'));
   const now=granted(after.conditions),wanted=begun?expect.stages[stage-1].conditions:{};
   if(show(Object.entries(now).sort())!==show(Object.entries(wanted).sort()))throw Error('conditions are '+show(now)+', published '+show(wanted));
   const kept=lastingOf(after.conditions),owed=begun?expect.stages[stage-1].lasting:{};
   if(!same(kept,owed))throw Error('lasting conditions are '+show(kept)+', published '+show(owed));
   if(after.maxHp!==2000&&after.maxHp!==undefined&&!owed.Drained)throw Error('maximum Hit Points changed');
   checkLimits(after.conditions,begun?expect.stages[stage-1]:undefined);
   if(stage)deadline(after.conditions,600,expect.onset?{seconds:expect.onset,conditions:{},lasting:{}}:expect.stages[stage-1]);
   if(stage===1)delivered??=after.conditions;
   if(stage)poisonedState=after;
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
    judge(run.result.snapshot.state,events,!!first&&(everyResult||first==='failure'||first==='criticalFailure'),save&&{natural:Number(save.natural),total:Number(save.natural)+bonus,degree:String(save.degree)});
    continue;
   }
   const run=dispatchCombatAction(initialCombatantSnapshot([poisoner,victim]),strikeRequest('strike-'+trial,poisoner.id,victim.id,weaponId),0,geometry,random);
   if(!settled(run))throw Error('Strike did not settle: '+show((run.route as {result?:{issues?:unknown};reason?:unknown}).result?.issues??(run.route as {reason?:unknown}).reason));
   const receipt=run.snapshot.receipts.at(-1)!,events=receipt.events,change=(receipt.changes as readonly StateChange[]).find(c=>c.type===STRIKE_AFFLICTION);
   const attack=events.find(e=>e.type==='check.after'&&e.data.kind==='attack'&&e.actorId===poisoner.id)?.data.degree,hit=attack==='success'||attack==='criticalSuccess';
   if(!embedded&&!!run.snapshot.state.find(c=>c.id===poisoner.id)!.weapons[0].appliedPoison!==(attack==='failure'))throw Error('a '+attack+' left the wrong poison on the weapon');
   judge(run.snapshot.state,events,hit,change&&{natural:Number(change.data.natural),total:Number(change.data.total),degree:String(change.data.degree)});
   if(expect.once&&poisonedState){
    const sick=poisonedState,before=show(sick.conditions.find(c=>c.affliction)!.affliction!.occurrence);poisonedState=undefined;
    const second=dispatchCombatAction(initialCombatantSnapshot([poisoner,{...sick,ac:-20}]),strikeRequest('again-'+trial,poisoner.id,victim.id,weaponId),0,geometry,random);
    if(!settled(second))throw Error('the second Strike did not settle');
    if((second.snapshot.receipts.at(-1)!.changes as readonly StateChange[]).some(c=>c.type===STRIKE_AFFLICTION)||show(second.snapshot.state.find(c=>c.id===victim.id)!.conditions.find(c=>c.affliction)?.affliction?.occurrence)!==before)throw Error('a second dose changed the poison');
    again++;
   }
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 if(!delivered)return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:['never reached stage 1'],failures};
 if(expect.once&&!again&&!failures.length)failures.push(sourceId+': no second dose was tried');
 try{checkCourse(delivered,expect,random);}catch(error){failures.push(sourceId+' course: '+(error instanceof Error?error.message:String(error)));}
 return {trials:ran,accepted,disrupted:0,gaps:[],failures};
}
