import {FOCUSED_STRIKE,HELD_STRIKE,LONG_STRIKE,strikeVariantRequest} from './strikeVariants';
import {terrainConsumableRequest} from './terrainConsumables';
import {creatureFormRequest} from './creatureForms';
import {diversionThenSneakRequest} from './diversionThenSneak';
import {ladderRequest,objectStrikeActivityRequest,strikeWallRequest} from './battlefieldObjectStrike';
import {trailStrideRequest} from './trailStride';
import {authoredChargeRequest} from './suddenCharge';
import {engulfRequest} from './engulf';
import {rushRequest} from './rush';
import {dustFormRequest} from './dustForm';
import {landingRequest} from './landingStrike';
import {creatureCloudRequest} from './creatureCloud';
import {innateSelfSizeRequest} from './reviewedInnateSizeSpell';
import {hideRequest} from './combatHide';
import {npcPocketDraw} from './publishedNpcDoses';
import {RETRIEVE_ITEM} from './retrievalBelt';
import {poisonToothRequest} from './poisonTooth';
import {swimTogetherRequest} from './swimTogether';
import {bloodNourishmentRequest} from './bloodNourishment';
import {wrigglingRushRequest} from './wrigglingRush';
import {animalShieldRequest} from './animalShield';
import {stealShadowRequest} from './stealShadow';
import {drenchRequest} from './areaFireExtinguish';
import {monsterScamperRequest} from './ancestryActions';
import {publishedStrikeSeriesRequest} from './publishedStrikeSeries';
import {radialFollowupRequest} from './radialStrikeFollowup';
import {weaponParryRequest} from './weaponParryAction';
import {wieldedParryWeapon} from '../traits/weaponParry';
import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import {strikeRequest,standRequest,shieldRequest} from './basicCombatActions';
import type {EnemyDecision} from '../combat/enemyAI';
import type {EnemyThirdActionKind} from '../combat/enemyTurnPlanner';
import {equipmentRequest} from './basicCombatActions';
import {enemyReloadRequest,ENEMY_REGRIP,enemyRegripWeapon} from './enemyEquipmentRecovery';
import {enemyEscapeRequest} from './enemyEscape';
import {enemyRetchRequest,enemyRetortRequest} from './enemyRetch';
import {PICKUP_PHYSICAL} from './physicalGroundInventory';
import {dockhandSwigRequest} from './dockhandSwig';
import {dockhandBottleDrawRequest} from './dockhandBottle';
import {burrowRequest} from './burrowMovement';
import {containmentRequest} from './internalContainmentActions';
import {monsterGrabRequest} from './monsterGrab';
import {freeStrikeFollowupRequest} from './freeStrikeFollowup';
import {bloodDrainRequest,wolfWorryRequest} from './monsterConstrict';
import {morayJawsRequest} from './morayJaws';
import {wispFeedRequest,wispGoDarkRequest} from './wispAbilities';
import {astralPounceRequest} from './astralPounce';
import {jetRequest} from './grindylowJet';
import {astralBlinkRequest,innateTeleportRequest} from './astralBlink';
import {clockworkDefenseRequest} from './clockworkSoldier';
import {packSeekRequest} from './packAnimalSeek';
import {heftCrateRequest} from './dockhandHeftCrate';
import {bosunCommandRequest} from './bosunCommand';
import {pairedActivityRequest} from './basicCombatActions';
import {reviewedWolfJaws,wolfKnockdownRequest} from './packAnimals';
import {
  demoralizeRequest,
  feintRequest,
  takeCoverRequest,
  prepareAidRequest,
  recallKnowledgeRequest,
} from './ordinaryTacticalActions';
import {ordinaryAthleticsRequest} from './ordinaryAthleticsActions';
import {battleMedicineRequest} from './nativeBattleMedicine';

export type NativeEnemyThirdActionRequestBuilder = (
  id: string,
  actor: Combatant,
  decision: EnemyDecision,
) => ActionRequest | undefined;

const thirdActionRequestBuilders = new Map<EnemyThirdActionKind, NativeEnemyThirdActionRequestBuilder>([
  ['raise-shield', (id, actor) => shieldRequest(id, actor.id)],
  ['demoralize', (id, actor, d) => (d.targetId ? demoralizeRequest(id, actor.id, d.targetId) : undefined)],
  ['feint', (id, actor, d) => (d.targetId ? feintRequest(id, actor.id, d.targetId) : undefined)],
  ['retort', (id, actor) => enemyRetortRequest(id, actor.id)],
  ['take-cover', (id, actor) => takeCoverRequest(id, actor.id)],
  ['hide', (id, actor) => hideRequest(id, actor.id)],
  ['seek', (id, actor) => packSeekRequest(id, actor.id)],
  ['aid', (id, actor, d) => (d.targetId ? prepareAidRequest(id, actor.id, d.targetId) : undefined)],
  ['trip', (id, actor, d) => (d.targetId ? ordinaryAthleticsRequest(id, actor.id, d.targetId, 'trip') : undefined)],
  ['shove', (id, actor, d) => (d.targetId ? ordinaryAthleticsRequest(id, actor.id, d.targetId, 'shove') : undefined)],
  ['grapple', (id, actor, d) => (d.targetId ? ordinaryAthleticsRequest(id, actor.id, d.targetId, 'grapple') : undefined)],
  ['disarm', (id, actor, d) => (d.targetId ? ordinaryAthleticsRequest(id, actor.id, d.targetId, 'disarm') : undefined)],
  ['recall-knowledge', (id, actor, d) => (d.targetId ? recallKnowledgeRequest(id, actor.id, d.targetId) : undefined)],
  [
    'battle-medicine',
    (id, actor, d) => {
      if (!d.targetId) return undefined;
      const dc = typeof d.thirdAction?.params?.dc === 'number' ? d.thirdAction.params.dc : 15;
      return battleMedicineRequest(id, actor.id, d.targetId, dc, false);
    },
  ],
]);

/**
 * Register a universal native ActionRequest builder for an enemy third-action
 * hook kind (e.g. 'demoralize', 'feint', 'take-cover', 'hide', 'trip').
 * Returns an unregister callback restoring any prior builder.
 */
export function registerNativeEnemyThirdActionRequest(
  kind: EnemyThirdActionKind,
  builder: NativeEnemyThirdActionRequestBuilder,
): () => void {
  const previous = thirdActionRequestBuilders.get(kind);
  thirdActionRequestBuilders.set(kind, builder);
  return () => {
    if (previous) thirdActionRequestBuilders.set(kind, previous);
    else thirdActionRequestBuilders.delete(kind);
  };
}

export function hasNativeEnemyThirdActionRequest(kind: EnemyThirdActionKind): boolean {
  return thirdActionRequestBuilders.has(kind);
}

/** Shared request construction for live enemy turns and executable census.
 * Unsupported decisions remain undefined; the caller owns geometry, native
 * admission, board feedback, and any explicitly permitted legacy fallback. */
export function nativeEnemyDecisionRequest(id:string,actor:Combatant,d:EnemyDecision):ActionRequest|undefined{
 const t=d.targetId;
 switch(d.type){
  case 'strike':{if(!t||!d.weapon)return;const request=strikeRequest(id,actor.id,t,d.weapon.id);return d.groundLanding?{...request,choices:{...request.choices,groundLanding:{...d.groundLanding}}}:request;}
  case 'parry':return d.weapon&&wieldedParryWeapon(actor,d.weapon.id)?weaponParryRequest(id,actor.id,d.weapon.id):undefined;
  case 'raise-shield':return shieldRequest(id,actor.id);
  case 'third-action':return d.thirdAction?thirdActionRequestBuilders.get(d.thirdAction.kind)?.(id,actor,d):undefined;
  case 'scamper':return d.destX!==undefined&&d.destY!==undefined?monsterScamperRequest(id,actor.id,d.destX,d.destY):undefined;
  case 'stand':return standRequest(id,actor.id);
  case 'escape':return enemyEscapeRequest(id,actor.id,d.escapeStride===true);
  case 'retch':return enemyRetchRequest(id,actor.id);
  case 'pickup':return d.weapon&&d.groundItemId?equipmentRequest(id,actor.id,PICKUP_PHYSICAL,{kind:'weapon',weaponId:d.weapon.id,groundItemId:d.groundItemId}):undefined;
  case 'regrip':{const w=enemyRegripWeapon(actor);return w?equipmentRequest(id,actor.id,ENEMY_REGRIP,{kind:'weapon',weaponId:w.id}):undefined;}
  case 'stow':case 'draw':return d.carriedItemId?equipmentRequest(id,actor.id,d.type==='stow'?'basic:stow':npcPocketDraw(actor,d.carriedItemId)?RETRIEVE_ITEM:'basic:draw',{kind:'item',itemId:d.carriedItemId}):d.weapon||d.shield?equipmentRequest(id,actor.id,d.type==='stow'?'basic:stow':'basic:draw',d.shield?{kind:'shield'}:{kind:'weapon',weaponId:d.weapon!.id}):undefined;
  case 'reload':return d.weapon?enemyReloadRequest(id,actor,d.weapon):undefined;
  case 'drench':return drenchRequest(id,actor.id);
  case 'animal-shield':return t?animalShieldRequest(id,actor.id,t):undefined;
  case 'swim-together':return d.swimTogether?swimTogetherRequest(id,actor.id,d.swimTogether):undefined;
  case 'poison-tooth':return t?poisonToothRequest(id,actor.id,t):undefined;
  case 'clockwork-defense':return clockworkDefenseRequest(id,actor.id,t);
  case 'hide':return hideRequest(id,actor.id);
  case 'pack-seek':return packSeekRequest(id,actor.id);
  case 'strike-wall':{if(d.destX===undefined||d.destY===undefined||d.wallSide===undefined||!d.weapon)return;const request=strikeWallRequest(id,actor.id,d.destX,d.destY,d.wallSide,d.weapon.id);return d.groundLanding?{...request,choices:{...request.choices,groundLanding:{...d.groundLanding}}}:request;}
  case 'ladder':return d.ladder&&ladderRequest(id,actor.id,d.ladder);
  case 'object-strike-series':return d.destX!==undefined&&d.destY!==undefined?objectStrikeActivityRequest(id,actor.id,d.destX,d.destY):undefined;
  case 'heft-crate':return d.crateThrow?heftCrateRequest(id,actor.id,d.crateThrow):undefined;
  case 'command':return t&&d.commandMode?bosunCommandRequest(id,actor.id,t,d.commandMode):undefined;
  case 'pike':return t&&d.weapon?pairedActivityRequest(id,'pike-and-strike',actor.id,t,[d.weapon.id,...(d.followupWeaponId?[d.followupWeaponId]:[])]):undefined;
  case 'followup':{
   const w=actor.weapons.find(w=>w.id===actor.lastStrikeHit?.weaponId);
   return t&&d.followup==='knockdown'&&w&&reviewedWolfJaws(actor,w)?wolfKnockdownRequest(id,actor.id,t):undefined;
  }
  case 'swig':return dockhandSwigRequest(id,actor.id,d.groundItemId);
  case 'draw-bottle':return dockhandBottleDrawRequest(id,actor.id);
  case 'diversion-sneak':return d.diversionSneak?diversionThenSneakRequest(id,actor.id,d.diversionSneak):undefined;
  case 'long-strike':return d.targetId&&d.weapon?strikeVariantRequest(id,actor.id,LONG_STRIKE,d.targetId,d.weapon.id):undefined;
  case 'held-strike':return d.targetId&&d.weapon?strikeVariantRequest(id,actor.id,HELD_STRIKE,d.targetId,d.weapon.id):undefined;
  case 'focused-strike':return d.targetId&&d.weapon?strikeVariantRequest(id,actor.id,FOCUSED_STRIKE,d.targetId,d.weapon.id):undefined;
  case 'strike-series':return d.strikeSeries?publishedStrikeSeriesRequest(id,actor.id,d.strikeSeries):undefined;
  case 'radial-followup':return t&&d.radialDirection?radialFollowupRequest(id,actor.id,t,d.radialDirection):undefined;
  case 'steal-shadow':return t?stealShadowRequest(id,actor.id,t):undefined;
  case 'burrow':return d.destX!==undefined&&d.destY!==undefined&&d.burrowSurface!==undefined?burrowRequest(id,actor.id,d.destX,d.destY,d.burrowSurface):undefined;
  case 'swallow-whole':return t?containmentRequest(id,actor.id,t):undefined;
  case 'monster-grab':return t?monsterGrabRequest(id,actor.id,t):undefined;
  case 'improved-grab':case 'improved-knockdown':case 'improved-push':return t?freeStrikeFollowupRequest(id,actor.id,{type:d.type,targetId:t}):undefined;
  case 'blood-drain':return t?bloodDrainRequest(id,actor.id,t):undefined;
  case 'blood-nourishment':return t?bloodNourishmentRequest(id,actor.id,t):undefined;
  case 'wolf-worry':return t?wolfWorryRequest(id,actor.id,t):undefined;
  case 'moray-jaws':return t?morayJawsRequest(id,actor.id,t):undefined;
  case 'feed':return wispFeedRequest(id,actor.id);
  case 'go-dark':return wispGoDarkRequest(id,actor.id);
  case 'astral-pounce':return d.pounce?astralPounceRequest(id,d.pounce):undefined;
  case 'wriggling-rush':return d.rush?wrigglingRushRequest(id,actor.id,d.rush):undefined;
  case 'jet':return d.destX!==undefined&&d.destY!==undefined?jetRequest(id,actor.id,d.destX,d.destY):undefined;
  case 'engulf':return d.engulf?engulfRequest(id,actor.id,d.engulf):undefined;
  case 'landing':return d.landing?landingRequest(id,actor.id,d.landing):undefined;
  case 'dust-form':return dustFormRequest(id,actor.id);
  case 'rush':return d.destX!==undefined&&d.destY!==undefined?rushRequest(id,actor.id,d.destX,d.destY):undefined;
  case 'creature-cloud':return d.destX!==undefined&&d.destY!==undefined?creatureCloudRequest(id,actor.id,d.destX,d.destY):undefined;
  case 'trail-stride':return d.destX!==undefined&&d.destY!==undefined?trailStrideRequest(id,actor.id,d.destX,d.destY):undefined;
  case 'authored-charge':return d.charge?authoredChargeRequest(id,d.charge):undefined;
  case 'terrain-consumable':return d.terrainItemId?terrainConsumableRequest(id,actor.id,d.terrainItemId,actor.x,actor.y):undefined;
  case 'change-creature-form':return creatureFormRequest(id,actor.id,'equine','Large');
  case 'innate-self-size':return innateSelfSizeRequest(id,actor.id);
  case 'innate-teleport':return d.destX!==undefined&&d.destY!==undefined?innateTeleportRequest(id,actor.id,d.destX,d.destY):undefined;
  case 'astral-blink':return d.destX!==undefined&&d.destY!==undefined?astralBlinkRequest(id,actor.id,d.destX,d.destY):undefined;
  default:return undefined;
 }
}

