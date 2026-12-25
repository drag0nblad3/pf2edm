import {reconcileApproachGrants} from './approachCompulsionLifecycle';
import {syncContainmentPositions} from './internalContainment';
import {reconcileLinkedCombatants} from './linkedCombatants';
import {reconcileMounts} from '../combat/mountedPair';
import {reconcileExtractElement} from './kineticistExtractElement';
import {syncFamiliarSpace} from './familiarSpace';
import {ensureAquaticUnconscious} from './aquaticBreath';
import type {Combatant} from '../../../types/pf2e';
import {reconcileReachBoundConditions} from '../combat/conditionState';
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

export function reconcileCombatMutation(state:readonly Combatant[],updated:Combatant[],nowSeconds?:number):Combatant[]{
  updated=reconcileApproachGrants(updated);
  updated=settleSustainedTrees(releaseLeftAreas(syncContainmentPositions(syncFamiliarSpace(reconcileMounts(updated,state),state))));
  return grantAuraRecovery(state,reconcileAncestryConditions(state,reconcileReachBoundConditions(reconcileClockworkPlates(reconcileReviewedMonsterHolds(state,reconcileLinkedCombatants(recordOrdinaryCombatDeaths(state,updated,nowSeconds))))).map(reconcileCombatTemporaryHp).map(reconcileFullHealthTemporaryHp).map(reconcileExhaustedHeldItems).map(reconcilePackedEquipment).map(reconcileCombatInventoryBulk).map(reconcileMutagenWeapons).map(reconcileWeaponParry).map(reconcileExtractElement).map(ensureAquaticUnconscious)),nowSeconds);
}
