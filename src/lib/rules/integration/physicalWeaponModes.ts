import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock,type AbilityFrequency} from './abilityResources';

/** A reviewed physical item can have several Strike profiles, but a single
 * canonical grip and stock owner. Mode IDs are local to the published root.
 * Callers must supply independently reviewed source/placement facts. */
export interface PhysicalThrowBinding {
 parentId:string;
 revision:string;
 itemId:string;
 thrownId:string;
 meleeId?:string;
 quantity:number;
 /** Historical carried-throw adapters use the loaded flag as their grip
  * authority. New source-owned inventory requires one canonical hand slot. */
 explicitGrip:boolean;
}
export function ownsPhysicalRoot(actor:Combatant,b:Pick<PhysicalThrowBinding,'parentId'|'revision'>):boolean {
 const root=actor.monsterSaveRoot;
 return actor.side==='enemy'&&root?.parentId===b.parentId&&root.revision===b.revision&&root.actorId===actor.id&&
  root.placementId===actor.sourceEnemyId&&!!root.placementId;
}
export const physicalModeKey=(b:PhysicalThrowBinding)=>b.parentId+'/item:'+b.itemId;
export const physicalGripKey=(b:PhysicalThrowBinding)=>b.meleeId??b.thrownId;
const policy=(b:PhysicalThrowBinding):AbilityFrequency=>({kind:'scope',scope:'encounter',limit:b.quantity});
function modes(actor:Combatant,b:PhysicalThrowBinding){
 if(!ownsPhysicalRoot(actor,b)||!b.itemId||!b.thrownId||b.meleeId===b.thrownId||!Number.isSafeInteger(b.quantity)||b.quantity<1||b.quantity>100)return;
 const ranged=actor.weapons.filter(w=>w.id===b.thrownId),melee=b.meleeId?actor.weapons.filter(w=>w.id===b.meleeId):[];
 if(ranged.length!==1||!ranged[0].isRanged||ranged[0].reload!==0||
  b.meleeId&&(melee.length!==1||melee[0].isRanged))return;
 return {thrown:ranged[0],melee:melee[0]};
}
/** Physical hand occupancy is counted once, never by number of mode profiles. */
export function physicalModeGripIssue(actor:Combatant,b:PhysicalThrowBinding):string|undefined {
 const owned=modes(actor,b);
 if(!owned)return 'Exact source-owned physical weapon modes unavailable';
 if(!b.explicitGrip)return;
 const map=actor.heldWeaponHands,canonical=physicalGripKey(b);
 if(!map||typeof actor.shieldHeld!=='boolean'||map[canonical]!==1||
  (b.meleeId&&Object.hasOwn(map,b.thrownId))||
  Object.entries(map).some(([id,h])=>!actor.weapons.some(w=>w.id===id)||![0,1,2].includes(h))||
  Object.values(map).reduce((n,h)=>n+h,0)+Number(actor.shieldHeld)+(actor.combatGrabHands??0)>2)
  return 'Hold the exact physical item in one canonical hand slot';
}
export function physicalModeStockIssue(actor:Combatant,b:PhysicalThrowBinding,clock:AbilityClock):string|undefined {
 if(!modes(actor,b))return 'Exact source-owned physical weapon modes unavailable';
 return abilityResourceIssue(actor.abilityResources,actor.id,physicalModeKey(b),policy(b),clock);
}
export function physicalModeReady(actor:Combatant,b:PhysicalThrowBinding,w:WeaponAttack):boolean {
 const owned=modes(actor,b);
 if(!owned||w.id!==b.thrownId&&w.id!==b.meleeId||physicalModeGripIssue(actor,b))return false;
 const stock=actor.abilityResources?.entries.find(e=>e.key===physicalModeKey(b));
 return owned.thrown.loaded===true&&(!stock||stock.policy.kind==='scope'&&stock.policy.scope==='encounter'&&stock.policy.limit===b.quantity&&stock.uses.length<b.quantity);
}
/** One attempted throw expends the shared physical item, before the check.
 * Existing resource ledger remains the only quantity authority. Releasing a
 * canonical grip makes both melee and thrown profiles unavailable. */
export function spendPhysicalThrow(actor:Combatant,b:PhysicalThrowBinding,clock:AbilityClock):Combatant {
 const owned=modes(actor,b);
 if(!owned||!physicalModeReady(actor,b,owned.thrown)||physicalModeStockIssue(actor,b,clock))
  throw Error('No held source-owned physical weapon or stock');
 const result={...actor,abilityResources:spendAbilityResource(actor.abilityResources,actor.id,physicalModeKey(b),policy(b),clock),
  weapons:actor.weapons.map(w=>w.id===b.thrownId?{...w,loaded:false}:w)};
 if(!b.explicitGrip)return result;
 const held={...actor.heldWeaponHands};delete held[physicalGripKey(b)];
 return {...result,heldWeaponHands:held,freeHands:Math.max(0,2-Object.values(held).reduce((n,h)=>n+h,0)-Number(actor.shieldHeld)-(actor.combatGrabHands??0))};
}
