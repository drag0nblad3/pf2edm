import {traitDamageSource} from '../imports/monsterDamageDefenses';
import {projectEnemyTemplate} from '../../pf2eRules';
import {lookupCreature} from '../../bestiary';
import {templateStrike} from '../core/creatureTemplate';
import {samePublishedRangedWeapon} from './strikeTraitAdmission';
import {diseaseInoculationModifiers} from '../effects/diseaseInoculation';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,ActionInstance,RandomSource,StateChange,RuleEvent} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {afflictionStrikeEffects,publishedAffliction,publishedAfflictionByItem,isHomunculusReservoir,playerInjuryPoison} from '../imports/publishedAfflictions';
import {blowgunPoisoner,carriesSimplePoison,poisonSpentChange,POISON_WEAPON,spendAppliedPoison} from './injuryPoison';
import {TENACIOUS_DOSE,doseSaveModifiers,tailoredDose} from '../imports/playerInjuryPoisons';
import {isStudied} from '../exploration/personalizedPoison';
import {PERNICIOUS_POISON_ADDITIVE} from './alchemistActions';
import {weaponReadyEffect} from './weaponReadiness';
import {combatActionRestrictions} from './combatConditionProjection';
import {publishedManeuverWeapon} from './publishedManeuverSources';
import {monsterSaveOwnershipIssue} from '../imports/monsterSaveModifiers';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {resolveRolledEffectSave} from '../combat/statistics';
import {afflictionSaveContext} from './afflictionComposition';
import {ancestryRecallSaveModifiers} from './ancestryRecallRewards';
import {applyIncapacitation,dieRollerFromRandom} from '../resolution/checks';
import {applyCombatDamage} from './combatDamage';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {persistentAfflictionIssue,settlePersistentAfflictionExposure,effectiveAfflictionSource,type AfflictionDamagePort} from './afflictionConditions';

export const STRIKE_AFFLICTION='strike.affliction-exposure';
/** injury: the hit's damage includes piercing or slashing (applied poisons
 * only); critical: the attack roll was a critical success. */
export interface StrikeAfflictionPlan {sourceItemId:string;weaponId:string;nowSeconds:number;injury?:boolean;critical?:boolean}
/** A character's applied injury poison, bound to its reviewed affliction. */
function appliedPoisonFor(a:Combatant,w:WeaponAttack){
 const p=a.side==='pc'?w.appliedPoison:undefined;
 if(!p)return;
 const sourceItemId=p.equipmentId+(p.tenacious?TENACIOUS_DOSE:''),b=playerInjuryPoison(sourceItemId);
 return b&&{...b,sourceItemId};
}
/** The poison as this creature meets it: a tailored dose suits only the one it was made for. */
function poisonFor(w:WeaponAttack,b:Bound,t:Combatant):Bound{
 const made=w.appliedPoison?.tailoredTo;
 if(!made)return b;
 const sourceItemId=tailoredDose(b.sourceItemId,isStudied(t.name,made));
 return {...playerInjuryPoison(sourceItemId)!,sourceItemId};
}
function sourceFor(a:Combatant,w:WeaponAttack){
 if(a.side==='pc')return appliedPoisonFor(a,w);
 const root=a.monsterSaveRoot;
 if(!root||monsterSaveOwnershipIssue(a)||a.side!=='enemy')return;
 const b=publishedAffliction(root.parentId);
 const expected=b&&afflictionStrikeEffects(b,w.id);
 if(!b||!expected||w.isRanged&&!('strikes' in b.source)||a.weapons.filter(v=>v.id===w.id).length!==1)return;
 const slug=b.source.slug;
 if(JSON.stringify(w.attackEffects)!==JSON.stringify(expected)||expected.some(effect=>effect!==slug&&(effect!=='grab'||!publishedManeuverWeapon(a,w,'grab'))))return;
 if(isHomunculusReservoir(root.parentId,w.id)&&typeof w.loaded!=='boolean')return;
 return {...b,sourceItemId:b.source.rootId+'/item:'+b.source.itemId};
}
export const REFILL_RESERVOIR='creature:refill-poison-reservoir';
export const RESERVOIR_SPEND='strike.poison-reservoir-spend';
export function reservoirWeapon(a:Combatant){
 const w=a.weapons.find(w=>isHomunculusReservoir(a.monsterSaveRoot?.parentId??'',w.id));
 if(!w||!sourceFor(a,w))return;
 const root=publishedAffliction(a.monsterSaveRoot!.parentId);
 const rows=a.abilities?.filter(v=>v.name==='Homunculus Poison')??[];
 if(!root||rows.length!==1||rows[0].type!=='passive'||rows[0].actions!=='free'||rows[0].ruleSlug!=='homunculus-poison'||rows[0].description!=="Published rule (manual unless separately automated): A homunculus has one dose of poison in a reservoir in its head. It can refill this poison from its reserves with an Interact action\n\nSaving Throw @Check[fortitude|dc:15]\n\n\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d6[poison]] and Enfeebled 1 (1 round)."||JSON.stringify(rows[0].traits)!==JSON.stringify(['poison']))return;
 return w;
}
export const reservoirRefillDefinition:ActionDefinition={id:REFILL_RESERVOIR,source:{id:REFILL_RESERVOIR,kind:'creature',name:'Refill Poison Reservoir'},automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:REFILL_RESERVOIR+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[weaponReadyEffect(REFILL_RESERVOIR+':ready')]};
export function reservoirRefillIssue(a:Combatant){
 if(reservoirWeapon(a)?.loaded!==false||a.defeated||combatActionRestrictions(a,{id:'interact',traits:['manipulate']}).length||a.conditions.some(c=>['Grabbed','Confused','Fleeing','Controlled'].includes(c.name)))return 'Empty owned reservoir and legal Interact required';
}
export function reservoirRefillRequest(id:string,a:Combatant,w:WeaponAttack):ActionRequest|undefined{
 return reservoirWeapon(a)?.id===w.id?{id,actorId:a.id,actionId:REFILL_RESERVOIR,targetIds:[]}:undefined;
}
export function applyReservoirSpend(state:readonly Combatant[],change:StateChange):Combatant[]{
 const a=state.find(c=>c.id===change.entityId),w=a&&reservoirWeapon(a),targetId=change.data.targetId;
 if(change.type!==RESERVOIR_SPEND||!a||!w||w.loaded!==true||change.data.weaponId!==w.id||a.lastStrikeHit?.weaponId!==w.id||a.lastStrikeHit.targetId!==targetId||change.source.id!==a.monsterSaveRoot!.parentId+'/item:WhTbPOtlxlYvCpJ6'||change.source.kind!=='creature')throw Error('Invalid reservoir expenditure');
 return state.map(c=>c.id===a.id?{...c,weapons:c.weapons.map(v=>v.id===w.id?{...v,loaded:false}:v)}:c);
}
export function ownedStrikeAfflictionWeapon(a:Combatant,w:WeaponAttack,encounter:StrikeGeometry['encounter']):boolean{
 if(a.side==='pc')return !!appliedPoisonFor(a,w)||carriesSimplePoison(w);
 const b=sourceFor(a,w);
 if(!b||isHomunculusReservoir(b.source.rootId,w.id)&&!reservoirWeapon(a)||!Array.isArray(encounter.enemies))return false;
 const projection=projectEnemyTemplate(a,encounter,b.sourceLevel);
 const root=lookupCreature(b.source.rootId),source=root?.strikes.filter(v=>v.id===w.id);
 return !!projection&&projection.placed.compendiumId===b.source.rootId&&projection.template===(a.effectiveCreatureTemplate??'none')&&
  source?.length===1&&samePublishedRangedWeapon(templateStrike(source[0],projection.template),w)&&
  projection.placed.weapons.some(v=>samePublishedRangedWeapon(templateStrike(source[0],projection.placed.appliedTemplate??'none'),v));
}
export function planStrikeAffliction(a:Combatant,w:WeaponAttack,t:Combatant,g:StrikeGeometry,mode:string,actionId:string):StrikeAfflictionPlan|undefined{
 if(a.side==='pc'){
  // Any ordinary or reaction Strike with the poisoned weapon carries the poison.
  const p=appliedPoisonFor(a,w)??(carriesSimplePoison(w)?{sourceItemId:POISON_WEAPON}:undefined);
  if(!p||mode!=='ordinary'&&mode!=='reaction'||actionId!=='basic:strike'||t.side!=='enemy'||t.masterCombatantId||t.companionKind||t.mountedOnId||t.mountedRiderId||
   !Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||persistentAfflictionIssue(t.conditions,t.id))return;
  return {sourceItemId:p.sourceItemId,weaponId:w.id,nowSeconds:g.nowSeconds!};
 }
 const b=sourceFor(a,w);
 if(!b||!ownedStrikeAfflictionWeapon(a,w,g.encounter)||
    mode!=='reaction'&&(mode!=='ordinary'||g.turnOwnerId!==a.id)||actionId!=='basic:strike'||
    t.side!=='pc'||t.masterCombatantId||t.companionKind||t.mountedOnId||t.mountedRiderId||
    !Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||persistentAfflictionIssue(t.conditions,t.id))return;
 return {sourceItemId:b.sourceItemId,weaponId:w.id,nowSeconds:g.nowSeconds!};
}
function eligible(t:Combatant,b:NonNullable<ReturnType<typeof sourceFor>>){
 return !t.defeated&&!explicitEffectTraitImmunities(t,b.traits).length&&
 (b.review.definition.kind==='poison'&&b.review.definition.repeatExposure!=='ignored'||!t.conditions.some(c=>c.affliction?.occurrence.lifecycle.definitionId===b.review.definition.id));
}
export function exposureCheck(t:Combatant,a:Combatant,base:NonNullable<ReturnType<typeof publishedAfflictionByItem>>,natural:number,nowSeconds:number){
 const b=effectiveAfflictionSource(base,a.effectiveCreatureTemplate??'none');
 const result=resolveRolledEffectSave(t,b.save,natural,b.dc,b.traits,[...ancestryRecallSaveModifiers(t,a),...doseSaveModifiers(b),...(b.review.definition.kind==='disease'?diseaseInoculationModifiers(t.conditions,b.review.definition.id,nowSeconds):[])],a.traits,{effectClock:{nowSeconds},affliction:{kind:'exposure'},movement:afflictionSaveContext(b.review)});
 return {...result,dc:b.dc,degree:applyIncapacitation({source:{kind:'non-spell',generatingLevel:b.sourceLevel},targetLevel:t.level,checkRole:'target-resisting',traits:b.traits},result.degree).degree};
}
export function settleExposure(state:readonly Combatant[],a:Combatant,t:Combatant,sourceItemId:string,instanceId:string,nowSeconds:number,degree:ReturnType<typeof exposureCheck>['degree'],roll:ReturnType<typeof dieRollerFromRandom>){
 let next=[...state];
 const hits:{amount:number;hpLost:number;damageType?:string}[]=[];
 const damagePort:AfflictionDamagePort=(stage,conditions)=>{
  next=next.map(c=>c.id===t.id?{...c,conditions}:c);
  if(stage.packets.length){
  const type=stage.packets[0].type,damage=applyCombatDamage(next,{targetId:t.id,rawDamage:stage.packets.reduce((n,p)=>n+p.amount,0),damageType:type,extra:{packets:stage.packets,attackerId:a.id,criticalAttack:false,damageSource:traitDamageSource(stage.traits)}},a.id,roll);
  next=damage.state;
  hits.push({amount:damage.damage,hpLost:damage.hpDamage,...(type==='poison'?{}:{damageType:type})});
  }
  if(stage.lasting.length)next=settleCombatConditionGrants(next,t.id,stage.lasting,undefined,false,nowSeconds);
  const recipient=next.find(c=>c.id===t.id)!;
  return {conditions:recipient.conditions,dead:recipient.defeated};
 };
 // A spell's DC already is its caster's own.
 const result=settlePersistentAfflictionExposure(t.conditions,sourceItemId,{kind:'expose',instanceId,ownerId:a.id,recipientId:t.id,nowSeconds},degree,roll,damagePort,sourceItemId.startsWith('spells:')?'none':a.effectiveCreatureTemplate??'none');
 return {state:next.map(c=>c.id===t.id?{...c,conditions:result.conditions}:c),hits,dead:result.dead};
}
/** A reaction hit is never the attacker's last action, so it leaves no
 * lastStrikeHit; its receipt says so instead. */
function applyReceipt(state:readonly Combatant[],change:StateChange){
 const d=change.data,a=state.find(c=>c.id===d.attackerId),t=state.find(c=>c.id===change.entityId),w=a?.weapons.find(w=>w.id===d.weaponId);
 if(a?.side==='pc'&&t&&w&&carriesSimplePoison(w)&&change.type===STRIKE_AFFLICTION&&change.source.id===POISON_WEAPON)return simplePoisonDamage(state,a,t,d.amount).state;
 const b=a&&w&&sourceFor(a,w);
 if(a?.side==='pc'&&t&&w&&b)return applyPoisonReceipt(state,change,a,t,w,b);
 if(!a||!t||!w||!b||change.type!==STRIKE_AFFLICTION||change.source.id!==b.sourceItemId||change.source.kind!=='creature'||!eligible(t,b)||isHomunculusReservoir(b.source.rootId,w.id)&&w.loaded!==true||
   d.reaction!==undefined&&d.reaction!==true||d.reaction!==true&&(a.lastStrikeHit?.targetId!==t.id||a.lastStrikeHit.weaponId!==w.id)||typeof d.nowSeconds!=='number'||!Number.isSafeInteger(d.nowSeconds)||d.nowSeconds<0||
   typeof d.natural!=='number'||!Number.isSafeInteger(d.natural)||d.natural<1||d.natural>20||!Array.isArray(d.intervalDice))throw Error('Invalid disease exposure receipt');
 const check=exposureCheck(t,a,b,d.natural,d.nowSeconds);
 if(check.degree!==d.degree||check.rollTotal!==d.total)throw Error('Disease exposure save differs from live check');
 const dice=[...d.intervalDice];
 const result=settleExposure(state,a,t,b.sourceItemId,change.id,d.nowSeconds,check.degree,sides=>{
   const n=dice.shift();if(typeof n!=='number'||!Number.isSafeInteger(n)||n<1||n>sides)throw Error('Invalid affliction interval die');return n;
 });
 if(dice.length)throw Error('Unexpected exposure settlement');
 return result.state;
}
export const applyStrikeAfflictionChange=applyReceipt;
type Bound=NonNullable<ReturnType<typeof sourceFor>>;
/** The exposure save of an applied poison: Blowgun Poisoner worsens it one
 * degree after a critical blowgun hit (misfortune). */
function poisonCheck(t:Combatant,a:Combatant,w:WeaponAttack,b:Bound,natural:number,nowSeconds:number,critical:boolean){
 const check=exposureCheck(t,a,b,natural,nowSeconds);
 const worse={criticalSuccess:'success',success:'failure',failure:'criticalFailure',criticalFailure:'criticalFailure'} as const;
 return critical&&blowgunPoisoner(a,w)?{...check,degree:worse[check.degree]}:check;
}
/** Settle an applied poison's exposure, then Pernicious Poison's splash:
 * damage equal to the poison's level when the target succeeds. */
function settlePoisonExposure(state:readonly Combatant[],a:Combatant,t:Combatant,w:WeaponAttack,b:Bound,id:string,nowSeconds:number,degree:ReturnType<typeof exposureCheck>['degree'],roll:ReturnType<typeof dieRollerFromRandom>){
 const outcome=settleExposure(state,a,t,b.sourceItemId,id,nowSeconds,degree,roll);
 if(degree!=='success'||w.appliedPoison?.additive!==PERNICIOUS_POISON_ADDITIVE||b.sourceLevel<1)return outcome;
 const level=b.sourceLevel;
 const damage=applyCombatDamage(outcome.state,{targetId:t.id,rawDamage:level,damageType:'poison',extra:{packets:[{type:'poison',amount:level}],attackerId:a.id,criticalAttack:false,damageSource:{directEffectTraits:['poison']}}},a.id,roll);
 return {...outcome,state:damage.state,hits:[...outcome.hits,{amount:damage.damage,hpLost:damage.hpDamage}]};
}
function applyPoisonReceipt(state:readonly Combatant[],change:StateChange,a:Combatant,t:Combatant,w:WeaponAttack,dose:Bound){
 const d=change.data,b=poisonFor(w,dose,t);
 if(change.type!==STRIKE_AFFLICTION||change.source.id!==b.sourceItemId||change.source.kind!=='item'||!eligible(t,b)||typeof d.nowSeconds!=='number'||!Number.isSafeInteger(d.nowSeconds)||d.nowSeconds<0||
   typeof d.natural!=='number'||!Number.isSafeInteger(d.natural)||d.natural<1||d.natural>20||typeof d.critical!=='boolean'||!Array.isArray(d.intervalDice))throw Error('Invalid poison exposure receipt');
 const check=poisonCheck(t,a,w,b,d.natural,d.nowSeconds,d.critical);
 if(check.degree!==d.degree||check.rollTotal!==d.total)throw Error('Poison exposure save differs from live check');
 const dice=[...d.intervalDice];
 const result=settlePoisonExposure(state,a,t,w,b,change.id,d.nowSeconds,check.degree,sides=>{
   const n=dice.shift();if(typeof n!=='number'||!Number.isSafeInteger(n)||n<1||n>sides)throw Error('Invalid affliction interval die');return n;
 });
 if(dice.length)throw Error('Unexpected exposure settlement');
 return result.state;
}
/** Poison Weapon's simple injury poison: 1d4 poison damage, no save. */
function simplePoisonDamage(state:readonly Combatant[],a:Combatant,t:Combatant,amount:unknown){
 if(typeof amount!=='number'||!Number.isSafeInteger(amount)||amount<1||amount>4)throw Error('Invalid simple injury poison');
 return applyCombatDamage([...state],{targetId:t.id,rawDamage:amount,damageType:'poison',extra:{packets:[{type:'poison',amount}],attackerId:a.id,criticalAttack:false,damageSource:{directEffectTraits:['poison']}}},a.id,()=>1);
}
function settleSimplePoison(state:readonly Combatant[],instance:ActionInstance,a:Combatant,t:Combatant,w:WeaponAttack,plan:StrikeAfflictionPlan,random:RandomSource,injuryDamage?:number){
 const spend=poisonSpentChange(instance.id+':poison-spent',a.id,w.id,POISON_WEAPON);
 if(plan.injury!==true||!(injuryDamage!>0)||t.defeated)return {state:spendAppliedPoison(state,spend),changes:[spend],events:[]};
 const amount=dieRollerFromRandom(random)(4),id=instance.id+':affliction:'+t.id,hit=simplePoisonDamage(state,a,t,amount);
 const change:StateChange={id,type:STRIKE_AFFLICTION,source:{id:POISON_WEAPON,kind:'feat',name:'Poison Weapon'},entityId:t.id,data:{attackerId:a.id,weaponId:w.id,amount}};
 return {state:spendAppliedPoison(hit.state,spend),changes:[change,spend],events:[{id:id+':damage:0',type:'damage.after' as const,transactionId:instance.rootId,actorId:a.id,actionId:POISON_WEAPON,targetIds:[t.id],data:{damageType:'poison',amount:hit.damage,hpLost:hit.hpDamage}}]};
}
/** A hit with a poisoned weapon: the poison is spent either way; it exposes
 * the target only when the hit dealt piercing or slashing damage (Blowgun
 * Poisoner: a blowgun hit stopped by resistance still delivers it). */
function settlePoisonedHit(state:readonly Combatant[],instance:ActionInstance,a:Combatant,t:Combatant,w:WeaponAttack,dose:Bound,plan:StrikeAfflictionPlan,random:RandomSource,injuryDamage?:number){
 const b=poisonFor(w,dose,t);
 const spend=poisonSpentChange(instance.id+':poison-spent',a.id,w.id,b.sourceItemId);
 const delivers=plan.injury===true&&(injuryDamage!>0||blowgunPoisoner(a,w));
 if(!delivers||!eligible(t,b))return {state:spendAppliedPoison(state,spend),changes:[spend],events:[]};
 const roll=dieRollerFromRandom(random),natural=roll(20),critical=plan.critical===true,check=poisonCheck(t,a,w,b,natural,plan.nowSeconds,critical);
 const intervalDice:number[]=[],id=instance.id+':affliction:'+t.id;
 const outcome=settlePoisonExposure(state,a,t,w,b,id,plan.nowSeconds,check.degree,sides=>{const n=roll(sides);intervalDice.push(n);return n;});
 const change:StateChange={id,type:STRIKE_AFFLICTION,source:{id:b.sourceItemId,kind:'item',name:'Poison exposure'},entityId:t.id,data:{attackerId:a.id,weaponId:w.id,nowSeconds:plan.nowSeconds,natural,total:check.rollTotal,degree:check.degree,critical,intervalDice}};
 const event:RuleEvent={id:id+':save',type:'check.degree',transactionId:instance.rootId,actorId:t.id,actionId:b.sourceItemId,targetIds:[t.id],data:{natural,dc:check.dc,total:check.rollTotal,degree:check.degree,saveType:b.save}};
 return {state:spendAppliedPoison(outcome.state,spend),changes:[change,spend],events:[event,...outcome.hits.map((hit,i):RuleEvent=>({id:id+':damage:'+i,type:'damage.after',transactionId:instance.rootId,actorId:a.id,actionId:b.sourceItemId,targetIds:[t.id],data:{damageType:'poison',...hit}}))]};
}

/** Called only from a completed hit's damage settlement, after all defense
 * windows. Immunity and existing disease skip the save, not the Strike. */
export function settleStrikeAffliction(state:readonly Combatant[],instance:ActionInstance,targetId:string,plan:StrikeAfflictionPlan,random:RandomSource,injuryDamage?:number){
 const a=state.find(c=>c.id===instance.actorId),t=state.find(c=>c.id===targetId),w=a?.weapons.find(w=>w.id===plan.weaponId),b=a&&w&&sourceFor(a,w);
 if(a?.side==='pc'&&t&&w&&carriesSimplePoison(w)&&plan.sourceItemId===POISON_WEAPON&&(instance.mode==='ordinary'||instance.mode==='reaction')&&instance.actionId==='basic:strike')return settleSimplePoison(state,instance,a,t,w,plan,random,injuryDamage);
 if(a?.side==='pc'&&t&&w&&b&&b.sourceItemId===plan.sourceItemId&&(instance.mode==='ordinary'||instance.mode==='reaction')&&instance.actionId==='basic:strike')return settlePoisonedHit(state,instance,a,t,w,b,plan,random,injuryDamage);
 if(!a||!t||!b||b.sourceItemId!==plan.sourceItemId||instance.mode!=='ordinary'&&instance.mode!=='reaction'||instance.actionId!=='basic:strike')throw Error('Unbound disease Strike plan');
 const reservoir=isHomunculusReservoir(b.source.rootId,plan.weaponId);
 if(reservoir&&(!reservoirWeapon(a)||w?.loaded!==true||!(injuryDamage!>0)))return {state:[...state],changes:[],events:[]};
 const spend:StateChange|undefined=reservoir?{id:instance.id+':reservoir',type:RESERVOIR_SPEND,source:{id:b.sourceItemId,kind:'creature',name:'Poison reservoir'},entityId:a.id,data:{weaponId:plan.weaponId,targetId}}:undefined;
 const withSpend=(next:Combatant[])=>spend?applyReservoirSpend(next,spend):next;
 if(!eligible(t,b))return {state:withSpend([...state]),changes:spend?[spend]:[],events:[]};
 const roll=dieRollerFromRandom(random),natural=roll(20),check=exposureCheck(t,a,b,natural,plan.nowSeconds);
 const intervalDice:number[]=[];
 const id=instance.id+':affliction:'+targetId;
 const outcome=settleExposure(state,a,t,b.sourceItemId,id,plan.nowSeconds,check.degree,sides=>{const n=roll(sides);intervalDice.push(n);return n;});
 const change:StateChange={id,type:STRIKE_AFFLICTION,source:{id:b.sourceItemId,kind:'creature',name:b.review.definition.kind==='poison'?'Poison exposure':'Disease exposure'},entityId:t.id,data:{attackerId:a.id,weaponId:plan.weaponId,nowSeconds:plan.nowSeconds,natural,total:check.rollTotal,degree:check.degree,intervalDice,...(instance.mode==='reaction'?{reaction:true}:{})}};
 const event:RuleEvent={id:id+':save',type:'check.degree',transactionId:instance.rootId,actorId:t.id,actionId:b.sourceItemId,targetIds:[t.id],data:{natural,dc:check.dc,total:check.rollTotal,degree:check.degree,saveType:b.save}};
 return {state:withSpend(applyReceipt(state,change)),changes:spend?[change,spend]:[change],events:[event,...outcome.hits.map((hit,i):RuleEvent=>({id:id+':damage:'+i,type:'damage.after',transactionId:instance.rootId,actorId:a.id,actionId:b.sourceItemId,targetIds:[t.id],data:{damageType:'poison',...hit}}))]};
}
