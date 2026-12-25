import type {CharacterSheet,CombatEncounterData,Combatant,ConsumableItem,ExplorationHotspot} from '../../types/pf2e';
import type {ExplorationCheck} from '../campaignExploration';
import {getEffectiveAttackBonus,initializeCombatants} from '../combatEngine';
import {ownsReviewedClassFeat} from '../rules/imports/reviewedClassFeatOwnership';
import {ammunitionStack,weaponAmmunitionDemand} from '../rules/integration/playerAmmunition';
import {isFirearm} from '../rules/integration/weaponMisfire';
import {combatActionRestrictions} from '../rules/integration/combatConditionProjection';
import {canParticipate} from './challengeChecks';

/** Shooting a lock open instead of picking it (Blast Lock): an attack roll
 * against the lock's own DC, with no tools and no Thievery. */
const BLAST_LOCK={source:'feats:XLoRtMn48f2KKvsu',name:'Blast Lock',className:'gunslinger',level:1};
export interface LockShot extends ExplorationCheck {weaponId:string;/** Pieces of ammunition it spends, when the campaign counts them. */shots?:{item:ConsumableItem;quantity:number}}
const range={id:'lock-shot',title:'',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:4,gridHeight:4,enemies:[],terrainTiles:[],pcSpawns:[{x:0,y:0}],ambientLight:'bright'} as unknown as CombatEncounterData;
const shooters=new WeakMap<CharacterSheet,Combatant|undefined>();
function shooterFor(pc:CharacterSheet):Combatant|undefined{
 if(!shooters.has(pc))shooters.set(pc,initializeCombatants([pc],range,[]).find(c=>c.side==='pc'&&c.sourceCharacterId===pc.id));
 return shooters.get(pc);
}
/** One choice for each firearm of each character who can shoot this lock. */
export function lockShots(hotspot:ExplorationHotspot,party:readonly CharacterSheet[],selectedPcId:string,tracking:boolean,stock:(pc:CharacterSheet)=>readonly ConsumableItem[]):LockShot[]{
 const dc=hotspot.dc;
 if(hotspot.checkAction!=='pick-a-lock'||hotspot.isSecret||typeof dc!=='number'||!Number.isSafeInteger(dc)||dc<1)return [];
 return party.filter(pc=>(selectedPcId==='auto'||pc.id===selectedPcId)&&canParticipate(pc)&&ownsReviewedClassFeat({...pc,side:'pc'},BLAST_LOCK,true)).flatMap(pc=>{
  const shooter=shooterFor(pc);
  if(!shooter||combatActionRestrictions(shooter,{id:BLAST_LOCK.source,traits:['attack','gunslinger']}).length)return [];
  // Outside battle there is time to draw and load any firearm they carry.
  return shooter.weapons.filter(isFirearm).flatMap((w):LockShot[]=>{
   const demand=tracking?weaponAmmunitionDemand(w):undefined,item=demand&&ammunitionStack({consumables:[...stock(pc)]},demand);
   if(demand&&!item)return [];
   return [{actor:pc,label:'Blast Lock · '+w.name,modifier:getEffectiveAttackBonus(shooter,w,null,0).bonus,dc,weaponId:w.id,...(item?{shots:{item,quantity:demand!.expend}}:{})}];
  });
 });
}
