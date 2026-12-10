import {standaloneThrownRecords} from './standaloneThrownProfiles';
import type {Combatant} from '../../../types/pf2e';
import {abilityResourceCheckpointIssue,spendAbilityResource,validateAbilityResourceState,type AbilityClock,type AbilityFrequency} from './abilityResources';

/** Starting quantities from the pinned source archive. Only combat-relevant
 * expendables are represented. No NPC sheets, campaign inventory, price,
 * equipment transfers or automatic loot drops are generated here. */
export const npcCombatStock={
 bottle:{parentId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',itemId:'lh7skf3SdSowZIzD',name:'Empty bottles',quantity:3,weaponId:'NQR9pSqVCQqJO0b7'},
 whiskey:{parentId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',itemId:'z1TGYF24OzHmgdjp',name:'Whiskey',quantity:1},
 dagger:{parentId:'pathfinder-npc-core:8IVbWVMYUhBE4Yyc',itemId:'tdpHGnPlmLYZnUN4',name:'Daggers',quantity:2,weaponId:'txTtbFycogYKRvZ5'},
 javelin:{parentId:'pathfinder-monster-core:YReM6QbqwUz3UTP7',itemId:'4efOifXa4TffTvDf',name:'Javelins',quantity:3,weaponId:'TS7iVUZNmP0Szdfh'},
 dart:{parentId:'pathfinder-monster-core:kkAllKGsVCZVGFpf',itemId:'6NikyAbgOET6bEOx',name:'Darts',quantity:10,weaponId:'Fa3Nn9PdJzbO1Fwg'},
 bolt:{parentId:'pathfinder-npc-core:Aktz95gNNzfAiTzk',itemId:'IHyqTYfxD95yGZQe',name:'Crossbow bolts',quantity:10,weaponId:'G5iBcxxzOecJApLi'},
} as const;
type StockId=keyof typeof npcCombatStock;
const ids=Object.keys(npcCombatStock) as StockId[];
export function npcStockKey(id:StockId){const s=npcCombatStock[id];return s.parentId+'/item:'+s.itemId;}
export function npcStockPolicy(id:StockId):AbilityFrequency{return {kind:'scope',scope:'encounter',limit:npcCombatStock[id].quantity};}
/** Enemy ammunition is unlimited. Retain bounded legacy accounting solely
 * for compatibility with existing encounter receipts and saves. Exhaustion is
 * never an admission condition; real consumables still use finite policies. */
export function enemyAmmoHistoryIssue(actor:Combatant,key:string,quantity:number,clock:AbilityClock):string|undefined{
 const state=actor.abilityResources,issue=abilityResourceCheckpointIssue(state,actor.id,clock.round,clock.encounterId);
 if(issue)return issue;
 const row=state?.entries.find(e=>e.key===key);
 if(row&&(row.policy.kind!=='scope'||row.policy.scope!=='encounter'||row.policy.limit!==quantity))return 'Invalid legacy ammunition history';
}
export function recordEnemyAmmoHistory(actor:Combatant,key:string,quantity:number,clock:AbilityClock){
 const issue=enemyAmmoHistoryIssue(actor,key,quantity,clock);
 if(issue)throw Error(issue);
 if((actor.abilityResources?.entries.find(e=>e.key===key)?.uses.length??0)>=quantity)return actor.abilityResources;
 return spendAbilityResource(actor.abilityResources,actor.id,key,{kind:'scope',scope:'encounter',limit:quantity},clock);
}
function ownsStock(actor:Combatant,id:StockId){
 const root=actor.monsterSaveRoot,s=npcCombatStock[id];
 return actor.side==='enemy'&&root?.parentId===s.parentId&&root.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&root.actorId===actor.id&&root.placementId===actor.sourceEnemyId&&!!root.placementId;
}
/** A checkpoint is scoped to the current fight. Cross-encounter reuse is
 * rejected instead of silently giving a depleted actor fresh stock. Normal
 * initialization creates new combatants without any resource history. */
export function npcCombatStockIssue(actor:Combatant,encounterId?:string,round?:number):string|undefined{
 const resources=actor.abilityResources;
 if(resources){
  const issue=validateAbilityResourceState(resources,actor.id);
  if(issue)return issue;
  if(actor.side==='enemy'&&encounterId!==undefined&&resources.encounterId!==encounterId)return 'Enemy resource history belongs to another fight';
  if(actor.side==='enemy'&&round!==undefined&&resources.entries.some(e=>e.lastRound>round))return 'Enemy resource history is from a future round';
 }
 for(const id of ids){
  const s=npcCombatStock[id],row=resources?.entries.find(e=>e.key===npcStockKey(id));
  if(row&&(!ownsStock(actor,id)||row.policy.kind!=='scope'||row.policy.scope!=='encounter'||row.policy.limit!==s.quantity))return 'Invalid source-owned enemy stock policy';
  if(!ownsStock(actor,id)||!('weaponId' in s))continue;
  const w=actor.weapons.find(w=>w.id===s.weaponId);
  // Older saves may lack a newly reviewed weapon. Do not invent it.
  if(id!=='bolt'&&w&&row?.uses.length===s.quantity&&w.loaded===true)return 'Exhausted enemy stock cannot be loaded';
 }
 for(const s of standaloneThrownRecords){
  if(s.quantity===null||s.itemId===null)continue;
  const key=s.parentId+'/item:'+s.itemId,row=resources?.entries.find(e=>e.key===key);
  const owned=actor.side==='enemy'&&actor.monsterSaveRoot?.parentId===s.parentId&&actor.monsterSaveRoot.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&actor.monsterSaveRoot.actorId===actor.id&&actor.monsterSaveRoot.placementId===actor.sourceEnemyId&&!!actor.sourceEnemyId;
  if(row&&(!owned||row.policy.kind!=='scope'||row.policy.scope!=='encounter'||row.policy.limit!==s.quantity))return 'Invalid generated thrown stock policy';
  if(owned&&row?.uses.length===s.quantity&&actor.weapons.some(w=>w.id===s.weaponId&&w.loaded===true))return 'Exhausted enemy stock cannot be loaded';
 }

}
/** Read-only DM view of finite consumables. Enemy ammunition is not inventory. */
export function npcCombatInventory(actor:Combatant,encounterId:string){
 if(npcCombatStockIssue(actor,encounterId))return [];
 const legacy=ids.filter(id=>id!=='bolt'&&ownsStock(actor,id)).flatMap(id=>{
  const s=npcCombatStock[id],weapon='weaponId' in s?actor.weapons.find(w=>w.id===s.weaponId):undefined;
  if('weaponId' in s&&!weapon)return [];
  const remaining=s.quantity-(actor.abilityResources?.entries.find(e=>e.key===npcStockKey(id))?.uses.length??0);
  return [{id,name:s.name,remaining,quantity:s.quantity,...(weapon?{ready:weapon.loaded===true}:{})}];
 });
 const generated=standaloneThrownRecords.filter(s=>s.parentId===actor.monsterSaveRoot?.parentId&&actor.side==='enemy'&&actor.monsterSaveRoot?.actorId===actor.id&&actor.monsterSaveRoot?.placementId===actor.sourceEnemyId&&!!actor.sourceEnemyId&&!legacy.some(l=>npcCombatStock[l.id].itemId===s.itemId)).flatMap(s=>{
  const weapon=actor.weapons.find(w=>w.id===s.weaponId);
  if(!weapon||s.quantity===null||s.itemId===null)return [];
  const remaining=s.quantity-(actor.abilityResources?.entries.find(e=>e.key===s.parentId+'/item:'+s.itemId)?.uses.length??0);
  return [{id:s.weaponId,name:s.name,remaining,quantity:s.quantity,ready:weapon.loaded===true}];
 });
 return [...legacy,...generated];
}
