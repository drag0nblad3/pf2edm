import {projectEnemyTemplate} from '../../pf2eRules';
import {lookupCreature} from '../../bestiary';
import {templateStrike} from '../core/creatureTemplate';
import {samePublishedRangedWeapon} from './strikeTraitAdmission';
import {diseaseInoculationModifiers} from '../effects/diseaseInoculation';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,ActionInstance,RandomSource,StateChange,RuleEvent} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {publishedAffliction,isHomunculusReservoir} from '../imports/publishedAfflictions';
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
import {persistentAfflictionIssue,settlePersistentAfflictionExposure,effectiveAfflictionSource,type AfflictionDamagePort} from './afflictionConditions';

export const STRIKE_AFFLICTION='strike.affliction-exposure';
export interface StrikeAfflictionPlan {sourceItemId:string;weaponId:string;nowSeconds:number}
function sourceFor(a:Combatant,w:WeaponAttack){
 const root=a.monsterSaveRoot;
 if(!root||monsterSaveOwnershipIssue(a)||a.side!=='enemy')return;
 const b=publishedAffliction(root.parentId);
 if(!b||!('strikeId' in b.source)||b.source.strikeId!==w.id||w.isRanged||
  a.weapons.filter(v=>v.id===w.id).length!==1)return;
 const slug=b.source.slug;
 const expected='attackEffects' in b.source?b.source.attackEffects??[slug]:[slug];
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
 const b=sourceFor(a,w);
 if(!b||isHomunculusReservoir(b.source.rootId,w.id)&&!reservoirWeapon(a)||!Array.isArray(encounter.enemies))return false;
 const projection=projectEnemyTemplate(a,encounter,b.sourceLevel);
 const root=lookupCreature(b.source.rootId),source=root?.strikes.filter(v=>v.id===w.id);
 return !!projection&&projection.placed.compendiumId===b.source.rootId&&projection.template===(a.effectiveCreatureTemplate??'none')&&
  source?.length===1&&samePublishedRangedWeapon(templateStrike(source[0],projection.template),w)&&
  projection.placed.weapons.some(v=>samePublishedRangedWeapon(templateStrike(source[0],projection.placed.appliedTemplate??'none'),v));
}
export function planStrikeAffliction(a:Combatant,w:WeaponAttack,t:Combatant,g:StrikeGeometry,mode:string,actionId:string):StrikeAfflictionPlan|undefined{
 const b=sourceFor(a,w);
 if(!b||!ownedStrikeAfflictionWeapon(a,w,g.encounter)||
    mode!=='ordinary'||actionId!=='basic:strike'||g.turnOwnerId!==a.id||g.legacyDynamicStrike||
    t.side!=='pc'||t.masterCombatantId||t.companionKind||t.mountedOnId||t.mountedRiderId||
    !Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||persistentAfflictionIssue(t.conditions,t.id))return;
 return {sourceItemId:b.sourceItemId,weaponId:w.id,nowSeconds:g.nowSeconds!};
}
function eligible(t:Combatant,b:NonNullable<ReturnType<typeof sourceFor>>){
 return !t.defeated&&!explicitEffectTraitImmunities(t,b.traits).length&&
 (b.review.definition.kind==='poison'||!t.conditions.some(c=>c.affliction?.occurrence.lifecycle.definitionId===b.review.definition.id));
}
export function exposureCheck(t:Combatant,a:Combatant,base:NonNullable<ReturnType<typeof publishedAffliction>>,natural:number,nowSeconds:number){
 const b=effectiveAfflictionSource(base,a.effectiveCreatureTemplate??'none');
 const result=resolveRolledEffectSave(t,b.save,natural,b.dc,b.traits,[...ancestryRecallSaveModifiers(t,a),...(b.review.definition.kind==='disease'?diseaseInoculationModifiers(t.conditions,b.review.definition.id,nowSeconds):[])],a.traits,{effectClock:{nowSeconds},affliction:{kind:'exposure'},movement:afflictionSaveContext(b.review)});
 return {...result,dc:b.dc,degree:applyIncapacitation({source:{kind:'non-spell',generatingLevel:b.sourceLevel},targetLevel:t.level,checkRole:'target-resisting',traits:b.traits},result.degree).degree};
}
export function settleExposure(state:readonly Combatant[],a:Combatant,t:Combatant,sourceItemId:string,instanceId:string,nowSeconds:number,degree:ReturnType<typeof exposureCheck>['degree'],roll:ReturnType<typeof dieRollerFromRandom>){
 let next=[...state];
 const hits:{amount:number;hpLost:number}[]=[];
 const damagePort:AfflictionDamagePort=(stage,conditions)=>{
  next=next.map(c=>c.id===t.id?{...c,conditions}:c);
  const damage=applyCombatDamage(next,{targetId:t.id,rawDamage:stage.packets.reduce((n,p)=>n+p.amount,0),damageType:'poison',extra:{packets:stage.packets,attackerId:a.id,criticalAttack:false,damageSource:{directEffectTraits:stage.traits}}},a.id,roll);
  next=damage.state;
  hits.push({amount:damage.damage,hpLost:damage.hpDamage});
  const recipient=next.find(c=>c.id===t.id)!;
  return {conditions:recipient.conditions,dead:recipient.defeated};
 };
 const result=settlePersistentAfflictionExposure(t.conditions,sourceItemId,{kind:'expose',instanceId,ownerId:a.id,recipientId:t.id,nowSeconds},degree,roll,damagePort,a.effectiveCreatureTemplate??'none');
 return {state:next.map(c=>c.id===t.id?{...c,conditions:result.conditions}:c),hits,dead:result.dead};
}
function applyReceipt(state:readonly Combatant[],change:StateChange){
 const d=change.data,a=state.find(c=>c.id===d.attackerId),t=state.find(c=>c.id===change.entityId),w=a?.weapons.find(w=>w.id===d.weaponId);
 const b=a&&w&&sourceFor(a,w);
 if(!a||!t||!w||!b||change.type!==STRIKE_AFFLICTION||change.source.id!==b.sourceItemId||change.source.kind!=='creature'||!eligible(t,b)||isHomunculusReservoir(b.source.rootId,w.id)&&w.loaded!==true||
   a.lastStrikeHit?.targetId!==t.id||a.lastStrikeHit.weaponId!==w.id||typeof d.nowSeconds!=='number'||!Number.isSafeInteger(d.nowSeconds)||d.nowSeconds<0||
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
/** Called only from a completed hit's damage settlement, after all defense
 * windows. Immunity and existing disease skip the save, not the Strike. */
export function settleStrikeAffliction(state:readonly Combatant[],instance:ActionInstance,targetId:string,plan:StrikeAfflictionPlan,random:RandomSource,injuryDamage?:number){
 const a=state.find(c=>c.id===instance.actorId),t=state.find(c=>c.id===targetId),w=a?.weapons.find(w=>w.id===plan.weaponId),b=a&&w&&sourceFor(a,w);
 if(!a||!t||!b||b.sourceItemId!==plan.sourceItemId||instance.mode!=='ordinary'||instance.actionId!=='basic:strike')throw Error('Unbound disease Strike plan');
 const reservoir=isHomunculusReservoir(b.source.rootId,plan.weaponId);
 if(reservoir&&(!reservoirWeapon(a)||w?.loaded!==true||!(injuryDamage!>0)))return {state:[...state],changes:[],events:[]};
 const spend:StateChange|undefined=reservoir?{id:instance.id+':reservoir',type:RESERVOIR_SPEND,source:{id:b.sourceItemId,kind:'creature',name:'Poison reservoir'},entityId:a.id,data:{weaponId:plan.weaponId,targetId}}:undefined;
 const withSpend=(next:Combatant[])=>spend?applyReservoirSpend(next,spend):next;
 if(!eligible(t,b))return {state:withSpend([...state]),changes:spend?[spend]:[],events:[]};
 const roll=dieRollerFromRandom(random),natural=roll(20),check=exposureCheck(t,a,b,natural,plan.nowSeconds);
 const intervalDice:number[]=[];
 const id=instance.id+':affliction:'+targetId;
 const outcome=settleExposure(state,a,t,b.sourceItemId,id,plan.nowSeconds,check.degree,sides=>{const n=roll(sides);intervalDice.push(n);return n;});
 const change:StateChange={id,type:STRIKE_AFFLICTION,source:{id:b.sourceItemId,kind:'creature',name:b.review.definition.kind==='poison'?'Poison exposure':'Disease exposure'},entityId:t.id,data:{attackerId:a.id,weaponId:plan.weaponId,nowSeconds:plan.nowSeconds,natural,total:check.rollTotal,degree:check.degree,intervalDice}};
 const event:RuleEvent={id:id+':save',type:'check.degree',transactionId:instance.rootId,actorId:t.id,actionId:b.sourceItemId,targetIds:[t.id],data:{natural,dc:check.dc,total:check.rollTotal,degree:check.degree,saveType:b.save}};
 return {state:withSpend(applyReceipt(state,change)),changes:spend?[change,spend]:[change],events:[event,...outcome.hits.map((hit,i):RuleEvent=>({id:id+':damage:'+i,type:'damage.after',transactionId:instance.rootId,actorId:a.id,actionId:b.sourceItemId,targetIds:[t.id],data:{...hit,damageType:'poison'}}))]};
}
