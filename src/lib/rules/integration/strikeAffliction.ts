import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,StateChange,RuleEvent} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {publishedAffliction} from '../imports/publishedAfflictions';
import {publishedManeuverWeapon} from './publishedManeuverSources';
import {monsterSaveOwnershipIssue} from '../imports/monsterSaveModifiers';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {resolveRolledEffectSave} from '../combat/statistics';
import {applyIncapacitation,dieRollerFromRandom} from '../resolution/checks';
import {applyCombatDamage} from './combatDamage';
import {persistentAfflictionIssue,settlePersistentAfflictionExposure,type AfflictionDamagePort} from './afflictionConditions';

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
 return {...b,sourceItemId:b.source.rootId+'/item:'+b.source.itemId};
}
export function planStrikeAffliction(a:Combatant,w:WeaponAttack,t:Combatant,g:StrikeGeometry,mode:string,actionId:string):StrikeAfflictionPlan|undefined{
 const b=sourceFor(a,w);
 if(!b||!Array.isArray(g.encounter.enemies))return;
 const placed=g.encounter.enemies.filter(e=>e.id===a.sourceEnemyId);
 if(placed.length!==1||placed[0].compendiumId!==b.source.rootId||placed[0].appliedTemplate||
    a.id!=='comb-en-'+placed[0].id+'-'+g.encounter.enemies.indexOf(placed[0])||placed[0].level!==a.level||
    !placed[0].weapons.some(v=>v.id===w.id&&v.attackBonus===w.attackBonus&&v.damageDice===w.damageDice&&v.damageDie===w.damageDie&&v.damageBonus===w.damageBonus&&v.damageType===w.damageType&&JSON.stringify(v.attackEffects)===JSON.stringify(w.attackEffects))||
    mode!=='ordinary'||actionId!=='basic:strike'||g.turnOwnerId!==a.id||g.legacyDynamicStrike||
    t.side!=='pc'||t.masterCombatantId||t.companionKind||t.mountedOnId||t.mountedRiderId||
    !Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||persistentAfflictionIssue(t.conditions,t.id))return;
 return {sourceItemId:b.sourceItemId,weaponId:w.id,nowSeconds:g.nowSeconds!};
}
function eligible(t:Combatant,b:NonNullable<ReturnType<typeof sourceFor>>){
 return !t.defeated&&!explicitEffectTraitImmunities(t,b.traits).length&&
 (b.review.definition.kind==='poison'||!t.conditions.some(c=>c.affliction?.occurrence.lifecycle.definitionId===b.review.definition.id));
}
export function exposureCheck(t:Combatant,a:Combatant,b:NonNullable<ReturnType<typeof publishedAffliction>>,natural:number,nowSeconds:number){
 const result=resolveRolledEffectSave(t,b.save,natural,b.dc,b.traits,[],a.traits,{effectClock:{nowSeconds},affliction:{kind:'exposure'}});
 return {...result,degree:applyIncapacitation({source:{kind:'non-spell',generatingLevel:b.sourceLevel},targetLevel:t.level,checkRole:'target-resisting',traits:b.traits},result.degree).degree};
}
export function settleExposure(state:readonly Combatant[],a:Combatant,t:Combatant,sourceItemId:string,instanceId:string,nowSeconds:number,degree:ReturnType<typeof exposureCheck>['degree'],roll:ReturnType<typeof dieRollerFromRandom>){
 let next=[...state];
 const hits:{amount:number;hpLost:number}[]=[];
 const damagePort:AfflictionDamagePort=(stage,conditions)=>{
  next=next.map(c=>c.id===t.id?{...c,conditions}:c);
  const damage=applyCombatDamage(next,{targetId:t.id,rawDamage:stage.packets.reduce((n,p)=>n+p.amount,0),damageType:'poison',extra:{packets:stage.packets,attackerId:a.id,criticalAttack:false}},a.id,roll);
  next=damage.state;
  hits.push({amount:damage.damage,hpLost:damage.hpDamage});
  const recipient=next.find(c=>c.id===t.id)!;
  return {conditions:recipient.conditions,dead:recipient.defeated};
 };
 const result=settlePersistentAfflictionExposure(t.conditions,sourceItemId,{kind:'expose',instanceId,ownerId:a.id,recipientId:t.id,nowSeconds},degree,roll,damagePort);
 return {state:next.map(c=>c.id===t.id?{...c,conditions:result.conditions}:c),hits,dead:result.dead};
}
function applyReceipt(state:readonly Combatant[],change:StateChange){
 const d=change.data,a=state.find(c=>c.id===d.attackerId),t=state.find(c=>c.id===change.entityId),w=a?.weapons.find(w=>w.id===d.weaponId);
 const b=a&&w&&sourceFor(a,w);
 if(!a||!t||!w||!b||change.type!==STRIKE_AFFLICTION||change.source.id!==b.sourceItemId||change.source.kind!=='creature'||!eligible(t,b)||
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
export function settleStrikeAffliction(state:readonly Combatant[],instance:ActionInstance,targetId:string,plan:StrikeAfflictionPlan,random:RandomSource){
 const a=state.find(c=>c.id===instance.actorId),t=state.find(c=>c.id===targetId),w=a?.weapons.find(w=>w.id===plan.weaponId),b=a&&w&&sourceFor(a,w);
 if(!a||!t||!b||b.sourceItemId!==plan.sourceItemId||instance.mode!=='ordinary'||instance.actionId!=='basic:strike')throw Error('Unbound disease Strike plan');
 if(!eligible(t,b))return {state:[...state],changes:[],events:[]};
 const roll=dieRollerFromRandom(random),natural=roll(20),check=exposureCheck(t,a,b,natural,plan.nowSeconds);
 const intervalDice:number[]=[];
 const id=instance.id+':affliction:'+targetId;
 const outcome=settleExposure(state,a,t,b.sourceItemId,id,plan.nowSeconds,check.degree,sides=>{const n=roll(sides);intervalDice.push(n);return n;});
 const change:StateChange={id,type:STRIKE_AFFLICTION,source:{id:b.sourceItemId,kind:'creature',name:b.review.definition.kind==='poison'?'Poison exposure':'Disease exposure'},entityId:t.id,data:{attackerId:a.id,weaponId:plan.weaponId,nowSeconds:plan.nowSeconds,natural,total:check.rollTotal,degree:check.degree,intervalDice}};
 const event:RuleEvent={id:id+':save',type:'check.degree',transactionId:instance.rootId,actorId:t.id,actionId:b.sourceItemId,targetIds:[t.id],data:{natural,dc:b.dc,total:check.rollTotal,degree:check.degree,saveType:b.save}};
 return {state:applyReceipt(state,change),changes:[change],events:[event,...outcome.hits.map((hit,i):RuleEvent=>({id:id+':damage:'+i,type:'damage.after',transactionId:instance.rootId,actorId:a.id,actionId:b.sourceItemId,targetIds:[t.id],data:{...hit,damageType:'poison'}}))]};
}
