import type {Combatant,ConditionInstance,WeaponAttack,GridTile,CombatEncounterData} from '../../../types/pf2e';
import {creatureSizeRank,withinCreatureReach,footprintStepFits,canShareFootprint,occupiedSquareKeys,footprintsOverlap} from '../combat/gridGeometry';
import {publishedManeuverWeapon} from './publishedManeuverSources';
import type {NumericModifier} from '../resolution/modifiers';

const rootId='pathfinder-monster-core:sC4B1pjGrKFXhjOQ';
const text="Published rule (manual unless separately automated): When a grindylow successfully Grabs a creature larger than themself, they attach to that creature. The @UUID[Compendium.pf2e.conditionitems.Item.Grabbed] creature is not @UUID[Compendium.pf2e.conditionitems.Item.Immobilized], but if it moves, the grindylow moves with it.\n\nIf the creature is Medium or smaller, it takes a –5-foot status penalty to its Speeds while the grindylow is attached. The grindylow is @UUID[Compendium.pf2e.conditionitems.Item.Off-Guard] while attached to a creature.\n\n@UUID[Compendium.pf2e.bestiary-effects.Item.Effect: Clinging Suckers]";
export function ownsClingingSuckers(a:Combatant,w:WeaponAttack):boolean{
 const rows=a.abilities?.filter(v=>v.name==='Clinging Suckers'||v.ruleSlug==='clinging-suckers')??[];
 return a.monsterSaveRoot?.parentId===rootId&&w.id==='Pb3h2ToW8cyiBXN7'&&publishedManeuverWeapon(a,w,'grab')&&rows.length===1&&rows[0].name==='Clinging Suckers'&&rows[0].type==='passive'&&rows[0].actions==='free'&&rows[0].traits?.length===0&&rows[0].description===text;
}
/** Only the acquired, ordinary Grabbed result changes the inherited
 * Immobilized implication. Critical Restrained remains independently restrictive. */
export function clingingHoldEligible(a:Combatant,t:Combatant,w:WeaponAttack):boolean{
 return ownsClingingSuckers(a,w)&&creatureSizeRank(t.size)>creatureSizeRank(a.size)&&a.zFt===t.zFt&&!a.mountedOnId&&!a.mountedRiderId&&!t.mountedOnId&&!t.mountedRiderId&&!a.conditions.some(c=>['Flying','Climbing'].includes(c.name))&&!t.conditions.some(c=>['Flying','Climbing'].includes(c.name));
}
export function validClingingHold(a:Combatant|undefined,t:Combatant,c:ConditionInstance):boolean{
 return !!a&&!a.defeated&&a.currentHp>0&&!t.defeated&&t.currentHp>0&&!a.conditions.some(k=>['Unconscious','Dying','Paralyzed','Petrified'].includes(k.name))&&c.attachment==='clinging-suckers'&&c.name==='Grabbed'&&c.sourceId===a.id&&c.expiresOnId===a.id&&c.expiresAt==='end'&&[1,2].includes(c.durationRounds??0)&&c.holdingReachFt===5&&a.weapons.some(w=>clingingHoldEligible(a,t,w))&&withinCreatureReach(a,t,5);
}
export function clingingFollowers(t:Combatant,state:readonly Combatant[]):Combatant[]{
 return state.filter(a=>t.conditions.some(c=>validClingingHold(a,t,c)));
}
export function clingingHolderOffGuard(a:Combatant,state:readonly Combatant[]):boolean{
 return state.some(t=>t.conditions.some(c=>validClingingHold(a,t,c)));
}
export function clingingSpeedModifiers(t:Combatant,state:readonly Combatant[]):NumericModifier[]{
 return creatureSizeRank(t.size)<=creatureSizeRank('Medium')&&clingingFollowers(t,state).length?[{source:rootId+'/clinging-suckers',type:'status',value:-5}]:[];
}
/** Bounded board representation: translate the existing adjacent token
 * offset, without an extra Move action or voluntary movement reaction.
 * Validate the follower's entire footprint against walls and occupants.
 * Ordinary difficult ground is legal for the carried follower: it is not
 * spending its own movement allowance. Hazards, water, elevation changes,
 * object-bearing rough squares and alternative modes remain manual. */
export function clingingStepFits(t:Combatant,from:Pick<Combatant,'x'|'y'|'zFt'>,to:Pick<Combatant,'x'|'y'|'zFt'>,state:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>):boolean{
 const followers=clingingFollowers(t,state);
 if(!followers.length)return true;
 if(to.zFt!==from.zFt||from.zFt!==t.zFt||followers.length!==1)return false;
 const a=followers[0],offsetX=a.x-t.x,offsetY=a.y-t.y;
 const start={...a,x:from.x+offsetX,y:from.y+offsetY},end={...a,x:to.x+offsetX,y:to.y+offsetY};
 const others=state.filter(c=>c.id!==a.id&&c.id!==t.id);
 return footprintStepFits(start,end,encounter,tiles)&&canShareFootprint(end,others)&&!footprintsOverlap(end,{...t,...to})&&
 occupiedSquareKeys(end).every(k=>{const tile=tiles.get(k);return (tile?.elevationFt??0)===to.zFt&&(!tile||tile.terrain==='open'||(!tile.objectKind&&(tile.terrain==='difficult'||tile.terrain==='greater_difficult')));});
}
export function clingingCheckpointIssue(state:readonly Combatant[]):string|undefined{
 for(const t of state)for(const c of t.conditions){
  if(c.attachment===undefined)continue;
  const a=state.find(v=>v.id===c.sourceId);
  if(!validClingingHold(a,t,c)||state.filter(v=>v.conditions.some(k=>k.attachment==='clinging-suckers'&&k.sourceId===c.sourceId)).length!==1)return 'Invalid source-owned clinging attachment';
 }
}
