import {reconcileCreatedShield} from '../effects/createdArmor';
import {reconcileTemporaryPropertyRunes} from './nativePrimitiveWeaponRuneUpgrade';
import {reconcileApproachGrants} from './approachCompulsionLifecycle';
import {syncContainmentPositions} from './internalContainment';
import {reconcileTether} from './eidolonActions';
import {reconcileLinkedCombatants} from './linkedCombatants';
import {settleRivalFalls} from './rivalCreatures';
import {reconcileMounts} from '../combat/mountedPair';
import {reconcileExtractElement} from './kineticistExtractElement';
import {syncFamiliarSpace} from './familiarSpace';
import {ensureAquaticUnconscious} from './aquaticBreath';
import type {Combatant} from '../../../types/pf2e';
import {cannotAct,reconcileReachBoundConditions} from '../combat/conditionState';
import {reconcileClockworkPlates} from './clockworkSoldier';
import {reconcileReviewedMonsterHolds} from './monsterGrab';
import {recordOrdinaryCombatDeaths} from './dyingState';
import {reconcileCombatTemporaryHp,reconcileFullHealthTemporaryHp} from './combatTemporaryHp';
import {reconcileExhaustedHeldItems,reconcilePackedEquipment} from '../../combatCarriedItems';
import {reconcileCombatInventoryBulk} from '../../inventoryEncumbrance';
import {reconcileMutagenWeapons} from './mutagenWeapons';
import {reconcileWeaponParry} from '../traits/weaponParry';
import {reconcileAncestryConditions} from './ancestryActions';
import {releaseLeftAreas} from './areaHolds';
import {settleSustainedTrees} from './timberSentinelStock';
import {grantAuraRecovery} from './creatureSaveAuras';

/** A summoner and their eidolon have one reaction between them: whichever spends it, both have. */
function shareBondedReaction(state:readonly Combatant[],updated:Combatant[]):Combatant[]{
  const spent=new Set<string>();
  for(const c of updated){
    if(c.reactionAvailable||cannotAct(c)||!state.some(p=>p.id===c.id&&p.reactionAvailable))continue;
    const partner=c.companionKind==='eidolon'?c.masterCombatantId:updated.find(e=>e.companionKind==='eidolon'&&e.masterCombatantId===c.id)?.id;
    if(partner)spent.add(partner);
  }
  return spent.size?updated.map(c=>spent.has(c.id)&&c.reactionAvailable?{...c,reactionAvailable:false}:c):updated;
}
export function reconcileCombatMutation(state:readonly Combatant[],updated:Combatant[],nowSeconds?:number):Combatant[]{
  updated=reconcileTether(shareBondedReaction(state,reconcileApproachGrants(updated)));
  updated=settleSustainedTrees(releaseLeftAreas(syncContainmentPositions(syncFamiliarSpace(reconcileMounts(updated,state),state))));
  return grantAuraRecovery(state,reconcileAncestryConditions(state,reconcileReachBoundConditions(reconcileClockworkPlates(reconcileReviewedMonsterHolds(state,reconcileLinkedCombatants(settleRivalFalls(recordOrdinaryCombatDeaths(state,updated,nowSeconds),nowSeconds))))).map(reconcileCombatTemporaryHp).map(reconcileFullHealthTemporaryHp).map(reconcileExhaustedHeldItems).map(reconcilePackedEquipment).map(a=>a.shield?.conditionalHardness?reconcileCreatedShield(a):a).map(reconcileTemporaryPropertyRunes).map(reconcileCombatInventoryBulk).map(reconcileMutagenWeapons).map(reconcileWeaponParry).map(reconcileExtractElement).map(ensureAquaticUnconscious)),nowSeconds);
}
