import {ownedRuleSpeed} from '../imports/ownedSpeedRules';
import {liveGrantedSpeed,liveSpeedEqualsLand} from '../integration/liveCompiledEffects';
import {floodedRiverAttack} from '../../earlyClassFeatures';
import {classFeatSwimSpeed,ownsStudentOfWater} from './classFeatPassives';
import {derivedSpeedFraction} from './derivedSpeeds';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {marineThrownRangeExemption} from '../imports/archetypeWeaponRules';
import {commanderTrainingSpeed,NAVAL_TRAINING} from '../integration/commanderTacticAuthority';
import {timedConsumableSwimSpeed,timedConsumableSwimEqualsLand} from '../integration/timedConsumableEffects';
import {isPrototypeConstruct,isOwnedConstructInnovation,actsOnOwnerTurn} from '../integration/constructCompanion';
import {hasModification} from '../integration/constructModificationChoices';
import {isAirborne} from './groundContact';
import {isDniFeat} from '../../compendium/contentDni';
import links from '../../../data/compendium/feats-source-links.json';
import type {NumericModifier} from '../resolution/modifiers';
import type {Combatant,GridTile,WeaponAttack} from '../../../types/pf2e';
import {occupiedSquareKeys,getTileElevationFt} from './gridGeometry';
import {ownedMonsterSwimSpeed} from '../integration/publishedMonsterSpeeds';
import {ancestryIdentity,ancestrySourceFacts,heritageSourceFacts} from '../../characterSourceFacts';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {versatileHeritageAllowed} from '../../../data/characterBuilder/versatileHeritages';

// Exact unconditional BaseSpeed rows from the pinned ancestry/heritage archive.
// Azarketi's base speed is granted by its mandatory Swim ancestry feature.
const ancestrySwim:Readonly<Record<string,number>>={
 'ancestries:Cg1AMgp3zrGmimWd':25,'ancestries:FUqZRllwn6kmFA8K':25,'ancestries:yFoojz6q3ZjvceFw':30,
};
const heritageSwim:Readonly<Record<string,number>>={
 'heritages:4BiGekRGfBRC7DoI':30,
 'heritages:5pP2ldUGGixVBkCZ':30,
 'heritages:87Eej7uEvTxXeli7':15,
 'heritages:Gmk7oNITvMVBy78Z':10,
 'heritages:Qr1foFh24dkTqe1s':15,
 'heritages:WEzgrxBRFBGdj8Hx':15,
 'heritages:ZW8GX14n3ZGievK1':15,
 'heritages:b3dubt1Hx0ak6GPZ':10,
 'heritages:bPasaOY4Sx8Yr25Q':15,
 'heritages:dJeiekfqGQ8dkwsO':15,
 'heritages:hTl3uc6y1kTuo9ac':20,
 'heritages:ow5YNtdQIzErexl6':10,
 'heritages:wxQwFQGsg6yDiMmN':10
};
const swimFeatGrants=[
 {feat:'Sea Legs',sourceId:'feats:ZYNpncz5wwJmduf2',ancestry:'awakened animal',minimumLevel:1,speed:10},
 {feat:'Finned Ridges',sourceId:'feats:LC2EnXQ4MkhDLViM',ancestry:'fleshwarp',minimumLevel:5,speed:15},
 {feat:'Wavetouched Paragon',sourceId:'feats:AcgxKcA5I3dNTWLr',ancestry:'human',minimumLevel:5,speed:15},
 {feat:'Swift Swimmer',sourceId:'feats:iliy0ONIb8Hw6muA',ancestry:'lizardfolk',minimumLevel:5,speed:15},
 {feat:'Water Nagaji',sourceId:'feats:U09VfgU7alL0acWv',ancestry:'nagaji',minimumLevel:1,speed:10},
 {feat:'Swimming Poppet',sourceId:'feats:SYcTallEKEaJeNGw',ancestry:'poppet',minimumLevel:5,speed:15},
 {feat:'Practiced Paddler',sourceId:'feats:I3EMC4pqkEWrodpq',ancestry:'shoony',minimumLevel:5,speed:15},
 {feat:'Waterweave Tripkee',sourceId:'feats:aaXHUQxSHgnkBZvS',ancestry:'tripkee',minimumLevel:1,speed:0},
] as const;
/** Native speed alternatives, not land-Speed modifiers. The existing move
 * transaction owns budget, terrain legality, reactions and action debit. */
type SwimOwner=Pick<Combatant,'side'|'level'|'feats'>&Partial<Pick<Combatant,'masterCombatantId'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'speedFt'|'versatileChoices'|'className'>>;
export function ancestrySwimSpeed(actor:SwimOwner):number|undefined{
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerAncestry||!actor.playerHeritage||!Number.isSafeInteger(actor.level)||actor.level<1)return;
 const ancestry=ancestrySourceFacts(actor.playerAncestry);
 if(!ancestry)return;
 const h=heritageSourceFacts(actor.playerAncestry,actor.playerHeritage);
 const heritage=h&&(h.ancestry!==null||versatileHeritageAllowed(actor.playerAncestry,actor.playerHeritage))?h.id:undefined;
 const base=heritage==='heritages:7wdeVadvchdM0aPK'?15:ancestrySwim[ancestry.id]??0;
 const speeds=[base,heritage?heritageSwim[heritage]??0:0];
 for(const row of swimFeatGrants){
  if(ancestryIdentity(actor.playerAncestry)!==row.ancestry||
    (ownedFixedAncestrySource(actor.feats??[],actor.level,row,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)<row.minimumLevel)continue;
  if(row.feat==='Practiced Paddler'&&(!h||h.ancestry===null||ancestryIdentity(h.name)!=='paddler shoony'))continue;
  const speed=row.feat==='Swift Swimmer'&&heritage==='heritages:dJeiekfqGQ8dkwsO'?25:
    row.feat==='Waterweave Tripkee'&&heritage==='heritages:87Eej7uEvTxXeli7'?20:row.speed;
  speeds.push(speed);
 }
 const owns=(feat:string,sourceId:string,min=1)=> (ownedFixedAncestrySource(actor.feats??[],actor.level,{feat,sourceId},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=min;
 if(ancestryIdentity(actor.playerAncestry)==='gremlin'&&owns('Sea Gremlin','feats:Xr4JQO9vPvTcyR1X',5)){
  if(heritage==='heritages:xuKHmsjBfSl5dTee')speeds.push(15);
  if(heritage==='heritages:ow5YNtdQIzErexl6')speeds.push(25);
 }
 if(ancestryIdentity(actor.playerAncestry)==='nymph'&&owns('Swift Waters','feats:nJN7s4uwRuttpp9Y',5)){
  if(heritage==='heritages:kwfp0qcjMoUvGFS5')speeds.push(15);
  if(heritage==='heritages:bPasaOY4Sx8Yr25Q')speeds.push(Math.max(25,actor.speedFt??0));
 }
 if(matchesAncestryFeat(['dragonblood'],actor.playerAncestry,actor.playerHeritage)&&owns('Aqueous Dragonblood','feats:P4qFFAjB4UnecVNH')){
  const intrinsic=Math.max(base,heritage?heritageSwim[heritage]??0:0);
  speeds.push((intrinsic>0?intrinsic+5:15)+(owns('Home in the Deep','feats:pYASxr38SiFDna45',9)?15:0));
 }
 if(matchesAncestryFeat(['nephilim'],actor.playerAncestry,actor.playerHeritage)&&actor.versatileChoices?.sublimeMobility==='swim'&&owns('Sublime Mobility','feats:95DHxSO4TOP8W7qM'))speeds.push(10);
 const speed=Math.max(...speeds);
 return speed>0?speed:undefined;
}

/** Permanent alternate speed, not a land speed bonus. Temporary swimming
 * effects do not establish the permanent baseline for Fast Swimmer. */
export function permanentPcSwimSpeed(actor:SwimOwner):number|undefined{
 const ancestry=Math.max(ancestrySwimSpeed(actor)??0,classFeatSwimSpeed(actor)??0);
 if(actor.side!=='pc'||actor.masterCombatantId)return ancestry||undefined;
 const trained=ownedArchetypeGrant(actor,'trainedSwimmer');
 const fast=ownedArchetypeGrant(actor,'fastSwimmer');
 const fish=ownedArchetypeGrant(actor,'likeFishInWater');
 // Base-speed grants are not additive. Each explicit speed upgrade is
 // applied once, with an earlier permanent speed as its prerequisite.
 let base=ancestry;
 const steps=[
  ...(trained?[{kind:'base' as const,feat:trained.feat}]:[]),
  ...(fish?[{kind:'fish' as const,feat:fish.feat}]:[]),
  ...(fast?[{kind:'fast' as const,feat:fast.feat}]:[]),
 ].sort((a,b)=>a.feat.level-b.feat.level|| (a.kind==='base'?-1:b.kind==='base'?1:a.kind==='fish'?-1:b.kind==='fish'?1:0));
 for(const step of steps){
  if(step.kind==='base')base=Math.max(base,15);
  else if(step.kind==='fish')base=base?base+5:15;
  else if(base&&!(trained?.feat.slot&&trained.feat.slot===step.feat.slot)&&!(fish?.feat.slot&&fish.feat.slot===step.feat.slot))base+=5;
 }
 return base||undefined;
}
/** Native Swim Speed from the acquired published creature root. */
export function reviewedSwimSpeed(actor:Combatant):number|undefined{
 const construct=actor.side==='pc'&&isPrototypeConstruct(actor)&&hasModification(actor,'amphibious-construction')?25:undefined;
 const native=ownedMonsterSwimSpeed(actor);
 const speeds=[actor.alternateSpeeds?.swim,permanentPcSwimSpeed(actor),ownedRuleSpeed(actor,'swim'),timedConsumableSwimSpeed(actor.conditions),liveGrantedSpeed(actor,'swim'),commanderTrainingSpeed(actor,NAVAL_TRAINING)].filter((n):n is number=>n!==undefined);
 const granted=speeds.length?Math.max(...speeds):undefined;
 const intrinsic=construct??native;
 return intrinsic===undefined?granted:Math.max(intrinsic,granted??0);
}
/** At action admission/resume the live owner must authorize the minion.
 * Read-only reachability can use the projected source choice. */
export function reviewedSwimTurn(state:readonly Combatant[],actor:Combatant,turnOwnerId:string|undefined){
 if(reviewedSwimSpeed(actor)===undefined||!actsOnOwnerTurn(actor,turnOwnerId))return false;
 if(actor.side==='enemy')return actor.id===turnOwnerId;
 const owner=state.find(c=>c.id===turnOwnerId);
 return !!owner&&!owner.defeated&&actor.commandedThisTurn===true&&isOwnedConstructInnovation(state,owner,actor);
}
export function waterFootprint(actor:Combatant,tiles:Map<string,GridTile>):boolean{
 const cells=occupiedSquareKeys(actor);
 // A creature inside another has no square of its own, so it is not in the water either.
 return cells.length>0&&cells.every(k=>{const t=tiles.get(k);return t?.terrain==='water'&&(t.elevationFt??0)===(actor.zFt??0);})&&getTileElevationFt(actor.x,actor.y,tiles)===(actor.zFt??0);
}

/** Players can Swim in ordinary water without an acquired swim Speed.
 * Enemy movement remains limited to the reviewed native speed sources. */
export function canUseSwim(actor:Combatant):boolean{
 return actor.side==='pc'&&!isPrototypeConstruct(actor)||reviewedSwimSpeed(actor)!==undefined||(!isPrototypeConstruct(actor)&&(timedConsumableSwimEqualsLand(actor.conditions)||liveSpeedEqualsLand(actor,'swim')));
}

/** The horizontal board treats non-fordable water as its submerged space.
 * Shallow water, partial footprints, airborne and mounted actors do not
 * establish submersion. The tile's elevation remains the terrain reference. */
export function submergedWaterFootprint(actor:Combatant,tiles:Map<string,GridTile>):boolean{
 return !isAirborne(actor)&&!actor.mountedOnId&&!actor.mountedRiderId&&waterFootprint(actor,tiles)&&
  occupiedSquareKeys(actor).every(k=>tiles.get(k)?.shallowWater!==true);
}
export function studentWaterCover(target:Combatant,origin:Combatant|{x:number;y:number},tiles:Map<string,GridTile>):number{
 if(!ownsStudentOfWater(target)||!submergedWaterFootprint(target,tiles))return 0;
 // All occupied origin cells must be outside water; an ambiguous shoreline
 // footprint does not grant an automatic benefit. An airborne origin is dry.
 if('conditions' in origin){
  if(origin.id===target.id)return 0;
  return isAirborne(origin)||occupiedSquareKeys(origin).every(k=>tiles.get(k)?.terrain!=='water')?2:0;
 }
 return tiles.get(origin.x+','+origin.y)?.terrain!=='water'?2:0;
}

const marauderSource='feats:iOY6YfGBaOvMNAor';
/** The skill feat may be acquired directly or as the exact Student of Water
 * child. No class-name fallback or speculative exemption from other rules. */
export function ownsUnderwaterMarauder(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.level>=1&&!isDniFeat('Underwater Marauder',marauderSource)&&
  !!actor.feats?.some(f=>f.level>=1&&f.level<=actor.level&&
   (f.sourceLink?f.sourceLink.documentId===marauderSource&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===marauderSource):f.publishedFeatSourceId===marauderSource));
}
export function aquaticOffGuard(actor:Combatant,tiles:Map<string,GridTile>):boolean{
 return submergedWaterFootprint(actor,tiles)&&!ownsUnderwaterMarauder(actor)&&reviewedSwimSpeed(actor)===undefined&&
  derivedSpeedFraction(actor,'swim')===undefined;
}
/** Endpoint-backed horizontal-board aquatic context. No inferred water
 * volume for dry-to-dry rays, nor submerged state for fordable water. */
export function aquaticAttackModifiers(attacker:Combatant,target:Combatant,weapon:Pick<WeaponAttack,'isRanged'|'damageType'>&Partial<Pick<WeaponAttack,'requiresStance'|'traits'>>,tiles:Map<string,GridTile>,damageType:string=weapon.damageType):NumericModifier[]{
 const inWater=submergedWaterFootprint(attacker,tiles),throughWater=inWater||submergedWaterFootprint(target,tiles);
 if(!throughWater||!['bludgeoning','slashing'].includes(damageType)||inWater&&!weapon.isRanged&&(ownsUnderwaterMarauder(attacker)||floodedRiverAttack(attacker,weapon)||attacker.companionKind==='eidolon'&&attacker.aquaticBreathing==='amphibious'&&weapon.traits?.some(t=>t.trim().toLowerCase()==='unarmed')))return [];
 return [{source:'Aquatic combat',type:'circumstance',value:-2}];
}
export function aquaticRangeIncrement(attacker:Combatant,target:Combatant,increment:number|undefined,tiles:Map<string,GridTile>,weapon?:WeaponAttack):number|undefined{
 if(weapon&&submergedWaterFootprint(attacker,tiles)&&marineThrownRangeExemption(attacker,weapon))return increment;
 return increment!==undefined&&(submergedWaterFootprint(attacker,tiles)||submergedWaterFootprint(target,tiles))?increment/2:increment;
}

/** A submerged origin cannot produce the fire portion of a mixed effect.
 * The other damage components are retained, not the whole effect cancelled. */
export function aquaticNonFireComponents<T extends {type:string}>(actor:Combatant,tiles:Map<string,GridTile>,components:readonly T[]):T[]{
 return submergedWaterFootprint(actor,tiles)?components.filter(p=>p.type.trim().toLowerCase()!=='fire'):[...components];
}
