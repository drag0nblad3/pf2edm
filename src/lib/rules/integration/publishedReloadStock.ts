import type {Combatant,CombatEncounterData,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {lookupCreature} from '../../bestiary';
import {availableHands} from '../../playerEquipmentRules';
import {combatActionRestrictions} from './combatConditionProjection';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock,type AbilityFrequency} from './abilityResources';
import {weaponReadyEffect} from './weaponReadiness';
import {exactPublishedRangedPlacement,samePublishedRangedWeapon} from './strikeTraitAdmission';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
/** Exact candidate cohort reviewed against the pinned archive. The test
 * rederives each carried weapon/stock link and hand count using the census.
 * This is declaration data, not five different action implementations. */
export const publishedReloadSources=[
 ['63gNd2JNUDcAjYzo','2vwlAmF93myITMjw','z8yxU7lZDb999lzO','lAj5MLMgEuc6F4ov',20,1],
 ['PcHQDmPTztw32PhL','38uEEYKxUvG8TDFw','5IzoN6IwHOIwWFf6','kiScwKTHJeIoNHIA',20,2],
 ['s2TkernjfKVEhlJY','GIxGQeMwhYMa5aqt','EM5YrIoWsyM75aDz','69p7AArKc2ZHuBbA',10,1],
 ['2k0JX3RFTVRf0KS2','ib3hNOxGFodAt0fV','QjEyKTWMow56zMo9','WL2UAhD3FFsA1ymO',20,1],
 ['C1gYuDSwTkTIkAcC','4jo5EjR59Kycpzcy','DIGUkGCzMwTzIpZl','7Drv1i3ARfXHxjzO',20,1],
] as const;
const rows=publishedReloadSources.map(([id,weaponId,carriedId,ammoId,quantity,hands])=>{
 const parentId='pathfinder-monster-core:'+id;
 return {parentId,weaponId,carriedId,ammoId,quantity,hands,key:parentId+'/item:'+ammoId,actionId:'reload:'+parentId+'/item:'+weaponId};
});
type Binding=typeof rows[number];
const byAction=new Map(rows.map(row=>[row.actionId,row]));
function ownsRoot(a:Combatant,b:Binding){
 const root=a.monsterSaveRoot;
 return a.side==='enemy'&&root?.revision===revision&&root.parentId===b.parentId&&root.actorId===a.id&&root.placementId===a.sourceEnemyId&&!!root.placementId;
}
export function publishedReloadBinding(a:Combatant,weaponId:string){
 return rows.find(b=>b.weaponId===weaponId&&ownsRoot(a,b));
}
function exactOwnedWeapon(a:Combatant,b:Binding):WeaponAttack|undefined{
 if(!ownsRoot(a,b))return;
 const root=lookupCreature(b.parentId),source=root?.strikes.filter(w=>w.id===b.weaponId),owned=a.weapons.filter(w=>w.id===b.weaponId);
 if(source?.length!==1||owned.length!==1)return;
 const w=owned[0];
 if(!w.isRanged||w.reload!==1||w.propertyRunes.length||w.attackEffects?.length||!samePublishedRangedWeapon(source[0],w))return;
 return w;
}
/** Native NPC hand state is not inferred from the attack list or initial
 * Foundry equipment. Require explicit current grip; unknown means blocked. */
function handIssue(a:Combatant,b:Binding,reloading:boolean){
 const map=a.heldWeaponHands;
 if(!map||typeof a.shieldHeld!=='boolean'||Object.entries(map).some(([id,h])=>!a.weapons.some(w=>w.id===id)||![0,1,2].includes(h))||
    map[b.weaponId]!==b.hands||Object.values(map).reduce((sum,h)=>sum+h,0)+Number(a.shieldHeld)+(a.combatGrabHands??0)>2)return 'Exact current held weapon required';
 if(reloading&&b.hands===1&&availableHands(a)<1)return 'A free hand is required to reload';
}
const policy=(b:Binding):AbilityFrequency=>({kind:'scope',scope:'encounter',limit:b.quantity});
function stockIssue(a:Combatant,b:Binding,clock:AbilityClock){
 if(!exactOwnedWeapon(a,b))return 'Exact published carried weapon unavailable';
 return abilityResourceIssue(a.abilityResources,a.id,b.key,policy(b),clock);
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
 for(const b of rows){
  const e=a.abilityResources?.entries.find(e=>e.key===b.key);
  if(!e)continue;
  const w=exactOwnedWeapon(a,b);
  if(!w||e.policy.kind!=='scope'||e.policy.scope!=='encounter'||e.policy.limit!==b.quantity)return 'Invalid published ammunition owner or stock policy';
  if(e.uses.length===b.quantity&&w.loaded===true)return 'Exhausted published ammunition cannot be loaded';
 }
}
