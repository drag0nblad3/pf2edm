import type {Combatant,ConditionInstance,CombatEncounterData,GridTile,WeaponAttack} from '../../../types/pf2e';
import {containedById,containmentGrant,interiorLine,type InternalContainment} from '../effects/internalContainment';
import {maneuverSizeRank} from '../combat/athleticsManeuvers';
import {footprintWidth,creatureSizeRank,normalizeCreatureSize,nearestLegalAnchor,getTileElevationFt,withinCreatureReach} from '../combat/gridGeometry';
import {reconcileConditionDependencies} from './conditionDependencies';
import type {DamageTransition} from './combatDamage';
import type {DieRoller} from '../resolution/checks';
import {reconcileAquaticBreath} from './aquaticBreath';
import {lookupEquipment} from '../../equipmentCompendium';
import {checkedDie} from '../resolution/checks';

export type ContainmentPolicy={source:string;maxSize:string;rupture:number;/** Printed DC to Escape; otherwise the holder's own. */escape?:number;damage:InternalContainment['damage'];/** As many as fit in its space, and not only one. */fills?:true};
export type ContainmentGeometry={encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>;tileMap:Map<string,GridTile>};

/** Its size in squares; one that is inside occupies none of the map. */
export const spaceSquares=(c:Combatant)=>footprintWidth(c)**2;
/** An engulfer holds "as many creatures as can fit in its space", counted in
 * squares of the map. For Swallow Whole the source gives no number for smaller
 * creatures, so one occupant is the rule and none is made up. */
const hasRoom=(state:readonly Combatant[],holder:Combatant,victim:Combatant,fills:boolean|undefined)=>{
 const inside=state.filter(c=>containedById(c)===holder.id);
 return fills?inside.reduce((n,c)=>n+spaceSquares(c),spaceSquares(victim))<=spaceSquares(holder):!inside.length;
};
export function canContain(state:readonly Combatant[],holder:Combatant,victim:Combatant,hold:ConditionInstance,policy:ContainmentPolicy):boolean{
 return state.some(c=>c.id===holder.id)&&state.some(c=>c.id===victim.id)&&holder.id!==victim.id&&!holder.defeated&&holder.currentHp>0&&!victim.defeated&&victim.currentHp>0&&
  !holder.mountedOnId&&!holder.mountedRiderId&&!victim.mountedOnId&&!victim.mountedRiderId&&!victim.mergedFamiliar&&!victim.companionKind&&!victim.masterCombatantId&&
  !containedById(holder)&&!containedById(victim)&&hasRoom(state,holder,victim,policy.fills)&&!state.some(c=>containedById(c)===victim.id)&&
  !!normalizeCreatureSize(victim.size)&&maneuverSizeRank(victim,'swallow-whole')<=creatureSizeRank(policy.maxSize)&&
  (hold.name==='Grabbed'||hold.name==='Restrained')&&hold.sourceId===holder.id&&victim.conditions.includes(hold)&&
  victim.conditions.filter(c=>c.name==='Grabbed'||c.name==='Restrained').length===1;
}

/** Convert exactly the acquired jaw grip into its untimed interior grant.
 * Slowed follows that grant and cannot be reduced while it is present. */
export function enterContainment(state:readonly Combatant[],holderId:string,victimId:string,hold:ConditionInstance,policy:ContainmentPolicy):Combatant[]|undefined{
 const holder=state.find(c=>c.id===holderId),victim=state.find(c=>c.id===victimId);
 if(!holder||!victim||!canContain(state,holder,victim,hold,policy))return;
 const applicationId=JSON.stringify(['internal',holderId,victimId,policy.source]);
 const grant:ConditionInstance={name:'Grabbed',sourceId:holderId,applicationId,...(policy.escape?{spellDC:policy.escape}:{}),internalContainment:{source:policy.source,rupture:policy.rupture,damage:{...policy.damage},rescueActions:0}};
 if(!containmentGrant({id:victimId,conditions:[grant]}))return;
 const slow:ConditionInstance={name:'Slowed',value:1,sourceId:holderId,applicationId:applicationId+':slowed',conditionFloor:true,expiresWithCondition:{name:'Grabbed',sourceId:holderId,applicationId}};
 return state.map(c=>c.id===victimId?{...c,x:holder.x,y:holder.y,zFt:holder.zFt,conditions:[...c.conditions.filter(k=>k!==hold),grant,slow]}:c);
}

/** Occupants follow the holder but do not consume exterior map space. Death
 * is not release: a corpse remains the physical interior until cut open. */
export function syncContainmentPositions(state:Combatant[]):Combatant[]{
 let changed=false;
 const next=state.map(c=>{
  const id=containedById(c),holder=id&&state.find(h=>h.id===id);
  if(!holder||c.x===holder.x&&c.y===holder.y&&c.zFt===holder.zFt)return c;
  changed=true;return {...c,x:holder.x,y:holder.y,zFt:holder.zFt};
 });
 return changed?next:state;
}

/** Exit onto actual legal terrain, never leave two ordinary combatants
 * occupying the holder's square. No result means the map is not ready
 * to settle the release. */
export function releaseContainment(state:readonly Combatant[],victimId:string,g:ContainmentGeometry,reason:'escape'|'rupture'|'rescue'):Combatant[]|undefined{
 const victim=state.find(c=>c.id===victimId),hold=victim&&containmentGrant(victim);
 const holder=hold&&state.find(c=>c.id===hold.sourceId);
 if(!victim||!hold||!holder||reason==='rescue'&&!holder.defeated)return;
 const conditions=reconcileConditionDependencies(victim.conditions.filter(c=>c!==hold));
 const exterior={...victim,conditions,x:holder.x,y:holder.y,zFt:holder.zFt};
 const anchor=nearestLegalAnchor(exterior,g.encounter,g.tileMap,state,undefined,false);
 if(!anchor)return;
 return state.map(c=>{
  if(c.id===victim.id)return reconcileAquaticBreath({...exterior,...anchor,zFt:getTileElevationFt(anchor.x,anchor.y,g.tileMap)},g.tileMap);
  // Escaping via the mouth also frees a separate jaw-grabbed creature.
  // Interior, unrelated, environmental and source-less holds are untouched.
  if(reason==='escape')return {...c,conditions:c.conditions.filter(k=>!(k.sourceId===holder.id&&!k.internalContainment&&(k.name==='Grabbed'||k.name==='Restrained')&&k.holdingReachFt!==undefined&&k.expiresOnId===holder.id))};
  return c;
 });
}

export function containmentDamage(victim:Combatant,roll:DieRoller){
 const p=containmentGrant(victim)?.internalContainment?.damage;
 if(!p)return;
 const dice=(n:number,die:number)=>Array.from({length:n},()=>checkedDie(roll,die)).reduce((a,b)=>a+b,0);
 const amount=Math.max(0,p.bonus+dice(p.dice,p.die));
 if(!p.also)return {type:p.type,amount};
 const also=dice(p.also.dice,p.also.die);
 return {type:p.type,amount:amount+also,packets:[{type:p.type,amount},{type:p.also.type,amount:also}]};
}

/** Only a single inside-to-holder attack/spell's settled piercing/slashing
 * damage counts. Separate attacks or exterior allies cannot pool rupture. */
export function qualifiesContainmentRupture(state:readonly Combatant[],attackerId:string,targetId:string,settledPackets:readonly {type:string;amount:number}[]):boolean{
 const victim=state.find(c=>c.id===attackerId),hold=victim&&containmentGrant(victim);
 return !!hold&&hold.sourceId===targetId&&settledPackets.every(p=>Number.isSafeInteger(p.amount)&&p.amount>=0)&&
  settledPackets.filter(p=>p.type==='piercing'||p.type==='slashing').reduce((n,p)=>n+p.amount,0)>=hold.internalContainment!.rupture;
}

/** One adjacent cutting action. The action economy and weapon permission
 * belong to the caller; no automatic release on holder death. */
export function progressContainmentRescue(state:readonly Combatant[],victimId:string,rescuerId:string,g:ContainmentGeometry):Combatant[]|undefined{
 const victim=state.find(c=>c.id===victimId),hold=victim&&containmentGrant(victim);
 const holder=hold&&state.find(c=>c.id===hold.sourceId),rescuer=state.find(c=>c.id===rescuerId);
 if(!victim||!hold||!holder?.defeated||!rescuer||rescuer.defeated||rescuer.currentHp<=0||containedById(rescuer)||!withinCreatureReach(rescuer,holder,5))return;
 const count=hold.internalContainment!.rescueActions+1;
 if(count===3)return releaseContainment(state,victimId,g,'rescue');
 return state.map(c=>c.id===victimId?{...c,conditions:c.conditions.map(k=>k===hold?{...k,internalContainment:{...hold.internalContainment!,rescueActions:count}}:k)}:c);
}


/** Interior Strikes cannot target anything outside except the holder and
 * require an unarmed attack or an exact published light-Bulk weapon. */
export function internalStrikeIssue(actor:Combatant,target:Combatant,weapon:WeaponAttack):string|undefined{
 const line=interiorLine(actor,target);
 if(line===undefined)return;
 if(!line)return 'Creature inside a separate physical interior';
 if(weapon.weaponCategory==='unarmed'||weapon.traits.some(t=>t.toLowerCase()==='unarmed'))return;
 const item=weapon.equipmentSourceId&&lookupEquipment(weapon.equipmentSourceId);
 const bulk=item&&item.type==='weapon'?item.bulk:undefined;
 if(typeof bulk==='number'&&bulk>=0&&bulk<=0.1||typeof bulk==='string'&&['l','light','-','0'].includes(bulk.toLowerCase()))return;
 return 'Swallowed creature needs an unarmed attack or a light-Bulk weapon';
}


/** The native attack or spell owner supplies a single post-IWR damage transition.
 * Conservatively subtract any additional prevention before testing rupture;
 * never sum separate attacks or count damage from an exterior attacker. */
export function settleContainmentDamageRupture(before:readonly Combatant[],after:Combatant[],attackerId:string,targetId:string,damage:DamageTransition,g:ContainmentGeometry|undefined):Combatant[]{
 const victim=before.find(c=>c.id===attackerId),grant=victim&&containmentGrant(victim);
 if(!g||!grant||grant.sourceId!==targetId||!damage.mitigation)return after;
 const eligible=damage.mitigation.mitigatedPackets.filter(p=>p.type==='piercing'||p.type==='slashing').reduce((n,p)=>n+p.amount,0);
 const prevention=Math.max(0,damage.mitigation.total-damage.damage);
 if(Math.max(0,eligible-prevention)<grant.internalContainment!.rupture)return after;
 return releaseContainment(after,attackerId,g,'rupture')??after;
}
