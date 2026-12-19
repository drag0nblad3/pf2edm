import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {creatureDistanceFt,creatureSizeRank,occupiedSquareKeys} from '../combat/gridGeometry';
import {explicitConditionImmunity} from './creatureImmunity';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {shoveSizeAllowance} from './strikeFeatEligibility';

/**
 * Aggressive Block (PC1 fighter L2, feats:19OLlTrxvEtDAOHc), free action
 * after Shield Block against an adjacent opponent no larger than you: that
 * creature is Shoved 5 feet or becomes off-guard until the start of your next
 * turn. The creature chooses; this engine's policy is that it accepts the
 * Shove whenever it can be moved, so it is off-guard only when the Shove
 * would hit a solid object, enter difficult terrain or another creature's
 * space (where the feat forces off-guard). The fighter's free action rides on
 * the Shield Block; no separate prompt.
 */
export const AGGRESSIVE_BLOCK='strike.aggressive-block';
const source={id:'feats:19OLlTrxvEtDAOHc',kind:'feat' as const,name:'Aggressive Block'};
export function ownsAggressiveBlock(a:Combatant):boolean{
 return a.side==='pc'&&!!a.feats?.some(f=>f.name.trim().toLowerCase()==='aggressive block'&&f.level<=a.level);
}
function plan(state:readonly Combatant[],blocker:Combatant,foe:Combatant,g:StrikeGeometry):{mode:'shove';x:number;y:number}|{mode:'off-guard'}|undefined{
 if(!ownsAggressiveBlock(blocker)||foe.defeated||foe.side===blocker.side||creatureDistanceFt(blocker,foe)>5||creatureSizeRank(foe.size)>creatureSizeRank(blocker.size)+shoveSizeAllowance(blocker))return;
 const r=settleRadialForcedMovement(state,blocker.id,foe.id,{direction:'away',feet:5},g.encounter,g.tileMap,{stopAtGroundConsequence:true});
 const moved=r.state.find(c=>c.id===foe.id);
 const rough=moved&&occupiedSquareKeys(moved).some(k=>{const t=g.tileMap.get(k);return t?.terrain==='difficult'||t?.terrain==='greater_difficult'||t?.terrain==='hazard';});
 if(r.status==='moved'&&r.distanceFt===5&&moved&&!rough)return {mode:'shove',x:moved.x,y:moved.y};
 return {mode:'off-guard'};
}
export function aggressiveBlockChange(state:readonly Combatant[],id:string,blockerId:string,foeId:string,g:StrikeGeometry):StateChange|undefined{
 const blocker=state.find(c=>c.id===blockerId),foe=state.find(c=>c.id===foeId);
 const p=blocker&&foe?plan(state,blocker,foe,g):undefined;
 if(!p)return;
 return {id,type:AGGRESSIVE_BLOCK,entityId:foeId,source,data:{blockerId,...p}};
}
export function applyAggressiveBlock(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):Combatant[]{
 const d=change.data,blocker=state.find(c=>c.id===d.blockerId),foe=state.find(c=>c.id===change.entityId);
 const p=blocker&&foe&&change.source.id===source.id?plan(state,blocker,foe,g):undefined;
 if(!p||p.mode!==d.mode||p.mode==='shove'&&(p.x!==d.x||p.y!==d.y))throw Error('Invalid Aggressive Block receipt');
 if(p.mode==='shove')return settleRadialForcedMovement(state,blocker!.id,foe!.id,{direction:'away',feet:5},g.encounter,g.tileMap,{stopAtGroundConsequence:true}).state;
 const condition:ConditionInstance={name:'Off-Guard',sourceId:blocker!.id,durationRounds:1,expiresOnId:blocker!.id,expiresAt:'start'};
 return explicitConditionImmunity(foe!,condition)?[...state]:settleCombatConditionGrants(state,foe!.id,[condition],undefined,false,g.nowSeconds);
}
