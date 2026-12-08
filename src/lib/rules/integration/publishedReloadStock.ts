import type {Combatant,CombatEncounterData,WeaponAttack,ShieldProfile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import type {RuleSnapshot,TransactionReceipt,PendingTransaction} from '../core/transactions';
import {lookupCreature} from '../../bestiary';
import {availableHands,weaponGripTraits} from '../../playerEquipmentRules';
import {combatActionRestrictions} from './combatConditionProjection';
import {ownsPhysicalRoot,isPublishedPhysicalThrowId,isPublishedPhysicalMeleeId,publishedPhysicalThrowBinding,publishedPhysicalThrowPlacementIssue,physicalModeReady,physicalModeHasStock,standalonePhysicalBinding,projectStandalonePhysicalGrip,physicalGripKey,ownsStandalonePhysicalRoot,standaloneExtraPhysicalItem,standaloneExtraPhysicalId} from './physicalWeaponModes';
import {publishedPhysicalThrowHistoryIssue} from './physicalGroundInventory';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock,type AbilityFrequency} from './abilityResources';
import {WEAPON_READY_EFFECT,weaponReadyEffect} from './weaponReadiness';
import {exactPublishedRangedPlacement,samePublishedRangedWeapon} from './strikeTraitAdmission';

import catalog from '../../../data/compendium/runtime-monster-reload.json';
const revision=catalog.revision;
/** Declaration data shared with the independently derived actor-root owner.
 * The fixture rederives the carried weapon, stock and grip links. */
export const publishedReloadSources=catalog.records.map(r=>[r.parentId.split(':')[1],r.weaponId,r.carriedId,r.ammoId,r.quantity,r.hands] as const);
type ShieldBinding=ShieldProfile&{itemId:string;initialHands:0|1};
type StockRecord={parentId:string;weaponId:string;carriedId:string;ammoId:string;quantity:number;hands:number;physicalItems:{itemId:string;strikeId:string|null;hands:number;initialHands:number}[];shield?:ShieldBinding;stowedOnly?:{itemId:string;name:string;quantity:number;hands:number}[]};
const rows=(catalog.records as StockRecord[]).map(r=>({...r,key:r.parentId+'/item:'+r.ammoId,actionId:'reload:'+r.parentId+'/item:'+r.weaponId}));
type Binding=typeof rows[number];
const byAction=new Map(rows.map(row=>[row.actionId,row]));
const byRootStrike=new Map(rows.map(row=>[JSON.stringify([row.parentId,row.weaponId]),row]));
const byRoot=new Map(rows.map(row=>[row.parentId,row]));
// This cohort still admits one stock weapon per actor root. Repeated embedded
// IDs across different roots are not duplicate action or resource identities.
if(byAction.size!==rows.length||byRootStrike.size!==rows.length||byRoot.size!==rows.length)throw Error('Duplicate published reload source owner');
function ownsRoot(a:Combatant,b:Binding){return ownsPhysicalRoot(a,{parentId:b.parentId,revision});}
/** Global ID census remains a fail-closed compatibility fence, not dispatch. */
export function isPublishedReloadWeaponId(weaponId:string){return rows.some(b=>b.weaponId===weaponId);}
function ownerBinding(a:Combatant){
 const b=byRoot.get(a.monsterSaveRoot?.parentId??'');
 return b&&ownsRoot(a,b)?b:undefined;
}
export function publishedReloadEquipmentOwner(a:Combatant){return !!ownerBinding(a)||ownsStandalonePhysicalRoot(a);}
export function publishedPhysicalShield(a:Combatant):boolean{
 const s=ownerBinding(a)?.shield,w=a.shield;
 return !!s&&!!w&&w.name===s.name&&w.acBonus===s.acBonus&&w.hardness===s.hardness&&w.maxHp===s.maxHp&&w.brokenThreshold===s.brokenThreshold&&Number.isInteger(w.currentHp)&&w.currentHp>=0&&w.currentHp<=s.currentHp;
}
export function publishedReloadBinding(a:Combatant,weaponId:string){
 const b=byRootStrike.get(JSON.stringify([a.monsterSaveRoot?.parentId,weaponId]));
 return b&&ownsRoot(a,b)?b:undefined;
}
function exactOwnedWeapon(a:Combatant,b:Binding):WeaponAttack|undefined{
 if(!ownsRoot(a,b))return;
 const root=lookupCreature(b.parentId),source=root?.strikes.filter(w=>w.id===b.weaponId),owned=a.weapons.filter(w=>w.id===b.weaponId);
 if(source?.length!==1||owned.length!==1)return;
 const w=owned[0];
 if(!w.isRanged||w.reload!==1||w.propertyRunes.length||w.attackEffects?.length||!samePublishedRangedWeapon(source[0],w))return;
 return w;
}
/** Physical carried-item mapping, not an inferred weapon from a Strike name. */
export function publishedPhysicalWeaponHands(a:Combatant,weaponId:string):number|undefined{
 const standalone=standalonePhysicalBinding(a);
 if(standalone)return physicalGripKey(standalone)===weaponId?(physicalModeHasStock(a,standalone)?1:undefined):standaloneExtraPhysicalItem(a,weaponId)?.hands;
 const b=ownerBinding(a),item=b?.physicalItems.find(i=>i.strikeId===weaponId);
 if(!b||!item)return;
 if(isPublishedPhysicalMeleeId(weaponId)){
  const pair=publishedPhysicalThrowBinding(a,weaponId);
  if(!pair||!physicalModeHasStock(a,pair))return;
 }
 const source=lookupCreature(b.parentId)?.strikes.filter(w=>w.id===weaponId),owned=a.weapons.filter(w=>w.id===weaponId);
 if(source?.length!==1||owned.length!==1||owned[0].propertyRunes.length||!samePublishedRangedWeapon(source[0],owned[0]))return;
 return item.hands;
}
export function publishedPhysicalWeaponIssue(a:Combatant,w:WeaponAttack):string|undefined{
 const b=ownerBinding(a);
 if(a.side==='enemy'&&(isPublishedPhysicalThrowId(w.id)||isPublishedPhysicalMeleeId(w.id))){
  const pair=publishedPhysicalThrowBinding(a,w.id);
  if((!b&&!standalonePhysicalBinding(a))||!pair||!physicalModeReady(a,pair,w))return 'Draw the exact source-owned physical weapon first';
  return;
 }
 if(!b?.physicalItems.some(i=>i.strikeId===w.id)&&!standaloneExtraPhysicalId(a,w.id))return;
 const hands=publishedPhysicalWeaponHands(a,w.id),owned=a.weapons.find(v=>v.id===w.id),map=a.heldWeaponHands;
 const held=map?.[w.id],traits=owned&&weaponGripTraits(owned);
 const optionalGrip=hands===1&&held===2&&!!traits?.twoHand;
 if(!owned||!map||hands===undefined||held!==hands&&!optionalGrip||
  Object.values(map).some(h=>![0,1,2].includes(h))||
  Object.values(map).reduce((n,h)=>n+h,0)+Number(a.shieldHeld??false)+(a.combatGrabHands??0)>2)return 'Draw the exact source-owned weapon first';
}
/** Spawn acquisition only. Unknown or overfull initial inventory is not
 * silently discarded to create an extra hand. */
export function projectPublishedReloadGrip(a:Combatant,encounter:CombatEncounterData):Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'freeHands'|'shield'>|undefined{
 const b=ownerBinding(a),w=b&&exactOwnedWeapon(a,b);
 if(!b)return projectStandalonePhysicalGrip(a,encounter);
 if(!w||a.heldWeaponHands!==undefined||a.shield||!exactPublishedRangedPlacement(a,w,encounter))return;
 const pair=publishedPhysicalThrowBinding(a);
 if(b.physicalItems.some(i=>i.strikeId&&isPublishedPhysicalMeleeId(i.strikeId))&&(!pair||publishedPhysicalThrowPlacementIssue(a,pair,encounter)))return;
 const held:Record<string,number>={};
 const s=b.shield;
 if(s&&(![0,1].includes(s.initialHands)||b.physicalItems.filter(i=>i.itemId===s.itemId&&i.strikeId===null&&i.hands===1&&i.initialHands===s.initialHands).length!==1))return;
 for(const item of b.physicalItems){
  if(s&&item.itemId===s.itemId)continue;
  const inactive=b.stowedOnly?.filter(i=>i.itemId===item.itemId);
  if(inactive?.length===1){
   if(item.strikeId!==null||item.initialHands!==0||inactive[0].hands!==item.hands||a.weapons.some(w=>w.name===inactive[0].name))return;
   continue;
  }
  if(!item.strikeId||publishedPhysicalWeaponHands(a,item.strikeId)!==item.hands||![0,item.hands].includes(item.initialHands))return;
  const placed=encounter.enemies.find(e=>e.id===a.sourceEnemyId)?.weapons.filter(v=>v.id===item.strikeId);
  const source=lookupCreature(b.parentId)?.strikes.find(v=>v.id===item.strikeId);
  if(placed?.length!==1||!source||!samePublishedRangedWeapon(source,placed[0]))return;
  if(item.initialHands){if(Object.hasOwn(held,item.strikeId))return;held[item.strikeId]=item.initialHands;}
 }
 const used=Object.values(held).reduce((n,h)=>n+h,0)+(s?.initialHands??0);
 if(used>2)return;
 const shield=s?{name:s.name,acBonus:s.acBonus,hardness:s.hardness,maxHp:s.maxHp,currentHp:s.currentHp,brokenThreshold:s.brokenThreshold}:undefined;
 return {heldWeaponHands:held,shieldHeld:s?.initialHands===1,freeHands:2-used,...(shield?{shield}:{})};
}
/** Require explicit acquired or paid current grip. */
function handIssue(a:Combatant,b:Binding,reloading:boolean){
 const map=a.heldWeaponHands;
 if(!map||typeof a.shieldHeld!=='boolean'||Object.entries(map).some(([id,h])=>!a.weapons.some(w=>w.id===id)||![0,1,2].includes(h))||
    map[b.weaponId]!==b.hands||Object.values(map).reduce((sum,h)=>sum+h,0)+Number(a.shieldHeld)+(a.combatGrabHands??0)>2)return 'Exact current held weapon required';
 if(reloading&&b.hands===1&&availableHands(a)<1)return 'A free hand is required to reload';
}
export function publishedCarriedStrikeIssue(a:Combatant,w:WeaponAttack,mode:string,actionId:string,g:{encounter:CombatEncounterData;round:number;legacyDynamicStrike?:boolean}):string|undefined{
 if(standaloneExtraPhysicalId(a,w.id)){
  const pair=standalonePhysicalBinding(a);
  if(!pair||publishedPhysicalThrowPlacementIssue(a,pair,g.encounter))return 'Unbound additional physical weapon';
 }
 if(isPublishedPhysicalMeleeId(w.id)){
  const pair=publishedPhysicalThrowBinding(a,w.id);
  if(!pair||publishedPhysicalThrowPlacementIssue(a,pair,g.encounter))return 'Unbound physical melee Strike';
 }
 if(isPublishedPhysicalThrowId(w.id)){
  const pair=publishedPhysicalThrowBinding(a,w.id);
  if(!pair||mode!=='ordinary'||actionId!=='basic:strike'||g.legacyDynamicStrike||publishedPhysicalThrowPlacementIssue(a,pair,g.encounter))return 'Unbound physical thrown Strike';
 }
 if(a.side==='enemy'&&isPublishedReloadWeaponId(w.id)&&(!publishedReloadBinding(a,w.id)||mode!=='ordinary'||actionId!=='basic:strike'||g.legacyDynamicStrike||
  publishedReloadStrikeIssue(a,w,{encounterId:g.encounter.id,round:g.round},g.encounter)))return 'Published ammunition or grip unavailable';
}
const policy=(b:Binding):AbilityFrequency=>({kind:'scope',scope:'encounter',limit:b.quantity});
function stockIssue(a:Combatant,b:Binding,clock:AbilityClock){
 if(!exactOwnedWeapon(a,b))return 'Exact published carried weapon unavailable';
 return abilityResourceIssue(a.abilityResources,a.id,b.key,policy(b),clock);
}
export function publishedReloadStockIssue(a:Combatant,weaponId:string,clock:AbilityClock){
 const b=publishedReloadBinding(a,weaponId);return b?stockIssue(a,b,clock):'Unbound carried stock';
}
export function publishedReloadWeapon(a:Combatant,actionId:string){
 const b=byAction.get(actionId);return b?exactOwnedWeapon(a,b):undefined;
}
export function publishedReloadIssue(a:Combatant,actionId:string,clock:AbilityClock,encounter?:CombatEncounterData){
 const b=byAction.get(actionId),w=b&&exactOwnedWeapon(a,b);
 if(!b||!w||w.loaded!==false||encounter&&!exactPublishedRangedPlacement(a,w,encounter))return 'Exact unloaded carried weapon required';
 if(combatActionRestrictions(a,{id:'interact',traits:['manipulate']}).length||a.conditions.some(c=>['Grabbed','Confused','Fleeing','Controlled','Disarmed'].includes(c.name)))return 'Cannot safely reload';
 return handIssue(a,b,true)??stockIssue(a,b,clock);
}
export function publishedReloadStrikeIssue(a:Combatant,w:WeaponAttack,clock:AbilityClock,encounter?:CombatEncounterData){
 const b=publishedReloadBinding(a,w.id),owned=b&&exactOwnedWeapon(a,b);
 if(!b||!owned||owned.loaded!==true||w.loaded!==true||encounter&&!exactPublishedRangedPlacement(a,w,encounter))return 'Exact loaded carried weapon required';
 return handIssue(a,b,false)??stockIssue(a,b,clock);
}
/** An attempted Strike spends one round including misses/flat-check failures.
 * Loading does not consume a second round. No new per-creature state. */
export function spendPublishedReloadRound(a:Combatant,weaponId:string,clock:AbilityClock):Combatant{
 const b=publishedReloadBinding(a,weaponId),w=b&&exactOwnedWeapon(a,b);
 if(!b||!w||publishedReloadStrikeIssue(a,w,clock))throw Error('Unbound carried ammunition expenditure');
 return {...a,abilityResources:spendAbilityResource(a.abilityResources,a.id,b.key,policy(b),clock),weapons:a.weapons.map(v=>v.id===weaponId?{...v,loaded:false}:v)};
}
export const publishedReloadDefinitions:ActionDefinition[]=rows.map(b=>({id:b.actionId,source:{id:b.actionId,kind:'creature',name:'Reload'},automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:b.actionId+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[weaponReadyEffect(b.actionId+':ready')]}));
export function publishedReloadRequest(id:string,a:Combatant,weaponId:string):ActionRequest|undefined{
 const b=publishedReloadBinding(a,weaponId);return b?{id,actorId:a.id,actionId:b.actionId,targetIds:[]}:undefined;
}
/** Same source/quantity guard used at checkpoint admission. Historical
 * completeness still belongs to the independent encounter replay owner. */
export function publishedReloadCheckpointIssue(a:Combatant):string|undefined{
 const owner=ownerBinding(a);
 if(owner?.shield&&(!publishedPhysicalShield(a)||typeof a.shieldHeld!=='boolean'||!a.heldWeaponHands||Object.values(a.heldWeaponHands).reduce((n,h)=>n+h,0)+Number(a.shieldHeld)+(a.combatGrabHands??0)>2))return 'Invalid published shield ownership or grip';
 for(const b of rows){
  const e=a.abilityResources?.entries.find(e=>e.key===b.key);
  if(!e)continue;
  const w=exactOwnedWeapon(a,b);
  if(!w||e.policy.kind!=='scope'||e.policy.scope!=='encounter'||e.policy.limit!==b.quantity)return 'Invalid published ammunition owner or stock policy';
  if(e.uses.length===b.quantity&&w.loaded===true)return 'Exhausted published ammunition cannot be loaded';
 }
}

/** Reconcile the retained receipt history with the independent encounter
 * placement and the existing resource ledger. This is a consistency check,
 * not an independent replay of every check, roll, or action payment. */
export function publishedReloadHistoryIssue(snapshot:RuleSnapshot<Combatant[]>,encounter:CombatEncounterData|undefined,round:number):string|undefined{
 type Txn=TransactionReceipt|PendingTransaction<Combatant[]>;
 const marker=(c:Txn['changes'][number])=>c.type==='strike.carried-ammo'||c.type===WEAPON_READY_EFFECT&&(byAction.has(c.source.id)||typeof c.data.actionId==='string'&&byAction.has(c.data.actionId));
 const history:readonly Txn[]=snapshot.receipts;
 const hasEvidence=(state:readonly Combatant[],txns:readonly Txn[])=>state.some(a=>a.abilityResources?.entries.some(e=>rows.some(b=>b.key===e.key)))||txns.some(t=>t.changes.some(marker));
 if(!encounter){
  if(hasEvidence(snapshot.state,history)||snapshot.pending&&hasEvidence(snapshot.pending.workingState,[snapshot.pending]))return 'Published ammunition history requires encounter authority';
  return publishedPhysicalThrowHistoryIssue(snapshot,encounter,round);
 }
 const authorized=new Map<string,Binding>();
 encounter.enemies.forEach((e,index)=>{
  const b=byRoot.get(e.compendiumId??'');
  if(b)authorized.set('comb-en-'+e.id+'-'+index,b);
 });
 function reconcile(state:readonly Combatant[],txns:readonly Txn[]):string|undefined{
  const ledger=new Map<string,{used:number;loaded:boolean;lastRound:number;lastBoundary:number}>();
  for(const t of txns){
   const r=t.request,b=authorized.get(r.actorId),marks=t.changes.filter(marker);
   const strike=!!b&&r.actionId==='basic:strike'&&r.choices?.weaponId===b.weaponId;
   const reload=!!b&&r.actionId===b.actionId;
   if(!strike&&!reload){if(marks.length)return 'Foreign ammunition transaction marker';continue;}
   const complete='status' in t&&t.status==='completed';
   if(!marks.length){if(complete)return 'Missing completed ammunition transaction marker';continue;}
   if(marks.length!==1||!b)return 'Duplicate or unbound ammunition transaction marker';
   const c=marks[0],d=c.data,actor=state.find(a=>a.id===r.actorId),w=actor&&exactOwnedWeapon(actor,b);
   if(!actor||!w||!encounter||!exactPublishedRangedPlacement(actor,w,encounter)||c.entityId!==r.actorId||
    d.encounterId!==encounter.id||typeof d.round!=='number'||!Number.isSafeInteger(d.round)||d.round<1||d.round>round)return 'Ammunition transaction differs from authoritative owner or clock';
   const value=ledger.get(actor.id)??{used:0,loaded:true,lastRound:0,lastBoundary:0};
   if(d.round<value.lastBoundary)return 'Reversed ammunition transaction clock';
   if(strike){
    if(c.type!=='strike.carried-ammo'||c.source.id!=='basic:strike'||c.id!==r.id+':strike.carried-ammo'||Object.keys(d).length!==3||
      d.weaponId!==b.weaponId||!value.loaded||value.used>=b.quantity||
      t.changes.filter(x=>x.type==='strike.consume'&&x.entityId===actor.id&&x.data.weaponId===b.weaponId&&x.data.reload===true&&x.data.targetId===r.targetIds[0]).length!==1)
      return 'Invalid or unpaired ammunition expenditure';
    value.used++;value.loaded=false;value.lastRound=d.round;
   }else{
    const effectId=b.actionId+':ready';
    if(c.type!==WEAPON_READY_EFFECT||c.source.id!==b.actionId||d.actionId!==b.actionId||d.effectId!==effectId||
      d.instanceId!==r.id||c.id!==JSON.stringify([r.id,effectId])||d.weaponId!==b.weaponId||Object.keys(d).length!==6||
      value.loaded||value.used>=b.quantity)return 'Invalid ammunition readiness history';
    value.loaded=true;
   }
   value.lastBoundary=d.round;ledger.set(actor.id,value);
  }
  for(const actor of state){
   const b=authorized.get(actor.id),value=ledger.get(actor.id);
   // Unknown/foreign ledger rows are independently rejected by the stock
   // checkpoint guard; here reject erased, inflated, or unreceipted stock.
   const entries=actor.abilityResources?.entries.filter(e=>rows.some(row=>row.key===e.key))??[];
   if(!entries.length&&!value)continue;
   if(!b||!value||entries.length!==1||entries[0].key!==b.key||entries[0].uses.length!==value.used||
    entries[0].lastRound!==value.lastRound||actor.abilityResources?.encounterId!==encounter?.id||
    exactOwnedWeapon(actor,b)?.loaded!==value.loaded)return 'Published ammunition ledger differs from retained transaction history';
  }
 }
 const issue=reconcile(snapshot.state,history)??(snapshot.pending?reconcile(snapshot.pending.workingState,[...history,snapshot.pending]):undefined);
 return issue??publishedPhysicalThrowHistoryIssue(snapshot,encounter,round);
}
