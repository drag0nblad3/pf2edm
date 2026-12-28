import type {Combatant,CombatEncounterData,WeaponAttack} from '../../../types/pf2e';
import {standaloneThrownRecord,reviewedStandaloneProfile} from './standaloneThrownProfiles';
import {normalizeTraits} from '../traits/traitRegistry';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock} from './abilityResources';
import type {StateChange} from '../core/contracts';
import type {RuleSnapshot,TransactionReceipt,PendingTransaction} from '../core/transactions';

/** Placement-owned default for authored NPC attacks. Published finite-stock
 * adapters retain their existing source authority; incomplete published
 * carried-item imports must not be mistaken for explicit absence. */
export function npcExpendableAttack(w:WeaponAttack):boolean{
 return w.isRanged&&(w.group==='bomb'||normalizeTraits(w.traits,'weapon').inputs.some(t=>t.id==='bomb'||t.id==='thrown'));
}
const profile=(w:WeaponAttack)=>JSON.stringify([w.id,w.name,w.group,w.attackBonus,w.attackAttribute,w.damageDice,w.damageDie,w.damageBonus,w.damageType,w.isRanged,w.rangeIncrementFt,w.reachFt,w.reload,[...w.traits].sort(),w.damageComponents?.map(p=>[p.formula,p.type,p.category??null]),w.propertyRunes,w.attackEffects??[],w.equipmentSourceId,w.critPersistentDamage]);
export function authoredNpcAttackStock(a:Combatant,w:WeaponAttack,enc:CombatEncounterData):'unlimited'|'finite'|'unverified'{
 if(a.side!=='enemy'||!a.sourceEnemyId||!npcExpendableAttack(w))return 'unverified';
 const placements=enc.enemies.filter(e=>e.id===a.sourceEnemyId);
 if(placements.length!==1||a.id!=='comb-en-'+placements[0].id+'-'+enc.enemies.indexOf(placements[0]))return 'unverified';
 if(placements[0].compendiumId){
  const row=standaloneThrownRecord(placements[0].compendiumId);
  if(!row||row.quantity!==null||row.weaponId!==w.id||reviewedStandaloneProfile(a)?.id!==w.id||a.monsterSaveRoot?.parentId!==row.parentId)return 'unverified';
 }else if(a.monsterSaveRoot)return 'unverified';
 const owned=a.weapons.filter(v=>v.id===w.id),placed=placements[0].weapons.filter(v=>v.id===w.id);
 if(owned.length!==1||placed.length!==1||profile(owned[0])!==profile(w)||profile(placed[0])!==profile(w))return 'unverified';
 const stock=placements[0].attackStock;
 if(stock&&Object.hasOwn(stock,w.id))return Number.isSafeInteger(stock[w.id])&&stock[w.id]>=0?'finite':'unverified';
 return 'unlimited';
}
export function validNpcThrownRange(w:WeaponAttack):boolean{
 const set=normalizeTraits(w.traits,'weapon'),thrown=set.inputs.filter(t=>t.id==='thrown');
 return !set.conflicts.length&&thrown.length>0&&thrown.every(t=>t.status==='recognized'&&t.parameter?.kind==='feet'&&t.parameter.value===w.rangeIncrementFt)&&w.isRanged&&w.reload===0&&Number.isSafeInteger(w.rangeIncrementFt)&&w.rangeIncrementFt!>0;
}

const prefix='authored-npc-attack:';
export const AUTHORED_NPC_STOCK='strike.authored-stock';
const key=(weaponId:string)=>prefix+weaponId;
function finiteBinding(a:Combatant,w:WeaponAttack,enc:CombatEncounterData){
 if(authoredNpcAttackStock(a,w,enc)!=='finite'||!validNpcThrownRange(w)||normalizeTraits(w.traits,'weapon').inputs.some(t=>t.id==='splash'||t.id==='bomb')||w.group==='bomb')return;
 const quantity=enc.enemies.find(e=>e.id===a.sourceEnemyId)!.attackStock![w.id];
 return {key:key(w.id),quantity,policy:{kind:'scope',scope:'encounter',limit:quantity} as const};
}
/** First finite-stock slice: authored ordinary standalone thrown attacks.
 * Published physical item modes retain their separate grip/recovery contract. */
export function authoredNpcStockIssue(a:Combatant,w:WeaponAttack,g:{encounter:CombatEncounterData;round:number;turnOwnerId:string},mode:string,actionId:string):string|undefined{
 if(authoredNpcAttackStock(a,w,g.encounter)!=='finite')return;
 const b=finiteBinding(a,w,g.encounter);
 if(!b||mode!=='ordinary'||actionId!=='basic:strike'||g.turnOwnerId!==a.id||a.heldWeaponHands!==undefined)return 'Explicit NPC stock requires supported ordinary thrown attack';
 if(!b.quantity)return 'Explicit NPC attack stock exhausted';
 return abilityResourceIssue(a.abilityResources,a.id,b.key,b.policy,{encounterId:g.encounter.id,round:g.round});
}
export function authoredNpcStockReceipt(a:Combatant,w:WeaponAttack,g:{encounter:CombatEncounterData;round:number;turnOwnerId:string}):StateChange['data']|undefined{
 if(!finiteBinding(a,w,g.encounter))return;
 return {weaponId:w.id,encounterId:g.encounter.id,round:g.round};
}
export function applyAuthoredNpcStockChange(state:readonly Combatant[],change:StateChange,g:{encounter:CombatEncounterData;round:number;turnOwnerId:string}):Combatant[]{
 const a=state.find(v=>v.id===change.entityId),d=change.data,w=a?.weapons.find(v=>v.id===d.weaponId);
 if(!a||!w||change.source.id!=='basic:strike'||change.type!==AUTHORED_NPC_STOCK||Object.keys(d).length!==3||d.encounterId!==g.encounter.id||d.round!==g.round||authoredNpcStockIssue(a,w,g,'ordinary','basic:strike'))throw Error('Invalid authored NPC stock debit');
 const b=finiteBinding(a,w,g.encounter);if(!b)throw Error('Missing explicit NPC stock authority');
 const clock:AbilityClock={encounterId:g.encounter.id,round:g.round};
 const abilityResources=spendAbilityResource(a.abilityResources,a.id,b.key,b.policy,clock);
 return state.map(v=>v.id===a.id?{...v,abilityResources}:v);
}
/** Reconcile exact attempts and independent placement quantities, including
 * pending working state. Do not grant stock from a save's claimed limit. */
export function authoredNpcStockHistoryIssue(snapshot:RuleSnapshot<Combatant[]>,enc:CombatEncounterData|undefined,round:number):string|undefined{
 type Tx=TransactionReceipt|PendingTransaction<Combatant[]>;
 function reconcile(state:readonly Combatant[],txs:readonly Tx[]):string|undefined{
  const expected=new Map<string,{count:number;last:number;quantity:number}>();
  for(const tx of txs){
   const r=tx.request,a=state.find(v=>v.id===r.actorId),w=a?.weapons.find(v=>v.id===r.choices?.weaponId);
   const atWall=r.actionId==='basic:strike-wall',b=a&&w&&enc&&(r.actionId==='basic:strike'||atWall)?finiteBinding(a,w,enc):undefined;
   const marks=tx.changes.filter(v=>v.type===AUTHORED_NPC_STOCK);
   const attempts=tx.changes.filter(v=>v.type===(atWall?'battlefield.strike-wall':'strike.consume')&&v.entityId===r.actorId&&v.data.weaponId===w?.id);
   if(!b){if(marks.length)return 'Foreign authored NPC stock debit';continue;}
   if(!marks.length&&!attempts.length){if(tx.changes.some(v=>v.type==='strike.check'&&v.entityId===r.actorId))return 'Missing authored NPC stock attempt';continue;}
   const m=marks[0],d=m?.data;
   if(!a||!w||!enc||marks.length!==1||attempts.length!==1||!d||m.entityId!==a.id||m.source.id!=='basic:strike'||m.id!==r.id+':'+AUTHORED_NPC_STOCK||Object.keys(d).length!==3||d.weaponId!==w.id||d.encounterId!==enc.id||typeof d.round!=='number'||!Number.isSafeInteger(d.round)||d.round<1||d.round>round||attempts[0].data.targetId!==r.targetIds[0]||!atWall&&tx.changes.indexOf(m)>=tx.changes.indexOf(attempts[0]))return 'Invalid authored NPC stock history';
   const k=JSON.stringify([a.id,b.key]),v=expected.get(k)??{count:0,last:0,quantity:b.quantity};
   if(d.round<v.last||++v.count>b.quantity)return 'Authored NPC stock history exhausted or reversed';
   v.last=d.round;expected.set(k,v);
  }
  for(const a of state)for(const e of a.abilityResources?.entries??[]){
   if(!e.key.startsWith(prefix))continue;
   const k=JSON.stringify([a.id,e.key]),v=expected.get(k);
   if(!v||e.policy.kind!=='scope'||e.policy.scope!=='encounter'||e.policy.limit!==v.quantity||e.uses.length!==v.count||e.lastRound!==v.last||a.abilityResources?.encounterId!==enc?.id)return 'Authored NPC stock ledger differs from history';
   expected.delete(k);
  }
  if(expected.size)return 'Missing authored NPC stock ledger';
 }
 return reconcile(snapshot.state,snapshot.receipts)??(snapshot.pending?reconcile(snapshot.pending.workingState,[...snapshot.receipts,snapshot.pending]):undefined);
}
