import {contactsGroundDuringMove} from '../combat/groundContact';
import {enteredHazardTiles} from './movementEntryConsequences';
import type {Combatant,CombatEncounterData,GridTile,SpellEntry} from '../../../types/pf2e';
import {diagonalSteps,getTileElevationFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {detectionFor} from '../combat/stealthDetection';
import {getEnemyKnowledge} from '../combat/enemyDeduction';
import {climbForPath,movementAllowanceFt,reviewedFlySpeed,type ReachableCell} from '../combat/reachability';
import {reactiveStrikeCandidates,movementSuppressesReactions} from './legacyReactiveStrike';
import {picksRecipientWeapon} from '../../compendium/primitiveSpellDisplay';
import {forceBarrageProjectiles,planProjectileAllocation} from './spellAllocation';
import {spellTargetCount,resolveSpellTargetSelection} from './spellTargetSelection';
import type {BoardMoveMode} from './combatTargetingPreview';

export type BoardActionDraft={
 actorId:string;label:string;actionCost:number;ready:boolean;
 kind:'movement'|'spell'|'ability';aim?:{x:number;y:number}|null;targetIds?:readonly string[];
 warnings?:readonly string[];resource?:string;issue?:string;
};
export function visiblePlanningTarget(observer:Combatant,target:Combatant):boolean{
 return !target.defeated&&((observer.side==='enemy')===(target.side==='enemy')||detectionFor(target.conditions,observer.id)!=='undetected');
}
/** Everyone an aimed area reaches that its user can see, allies marked. */
export function reachedText(state:readonly Combatant[],actor:Combatant|null|undefined,ids:readonly string[]):string{
 const names=ids.flatMap(id=>{const c=state.find(x=>x.id===id);return c?[c.name+(c.id===actor?.id?' (yourself)':actor&&(c.side==='enemy')===(actor.side==='enemy')?' (ally)':'')]:[];});
 return names.length?'Reaches '+names.join(', '):'Reaches no one you can see';
}
export type RouteWarning={kind:'hazard'|'reaction';key:string;label:string};
/** Project the already validated route, without spending resources or rolling. */
export function previewMovementRoute(actor:Combatant,mode:BoardMoveMode,cell:ReachableCell,actors:readonly Combatant[],tiles:Map<string,GridTile>,hazardsDisabled=false,knownTrapKeys:ReadonlySet<string>=new Set(),dmMode=false){
 const movementMode=mode==='sudden_charge'||mode==='running_reload_stride'?'stride':mode==='running_reload_step'?'step':mode;
 const budgetFt=movementMode==='none'||movementMode==='leap'||movementMode==='quick_jump'||movementMode==='long_jump'?undefined:movementAllowanceFt(climbForPath(actor,cell.path,movementMode,tiles),actors,movementMode,movementMode==='fly'?reviewedFlySpeed(actor):undefined);
 const airborne=!contactsGroundDuringMove(actor,movementMode),jumping=movementMode==='leap'||movementMode==='quick_jump',runUpJump=movementMode==='long_jump';
 const warnings:RouteWarning[]=[],warned=new Set<string>();
 const knownReactors=actors.filter(a=>a.side==='enemy'&&getEnemyKnowledge(a).knownReactiveStrike&&visiblePlanningTarget(actor,a));
 const points=cell.path.map(key=>{const [x,y]=key.split(',').map(Number);return {...actor,x,y,zFt:getTileElevationFt(x,y,tiles)};});
 let diagonals=diagonalSteps(actor),distanceFt=0;
 for(let i=1;i<points.length;i++){
   const from=points[i-1],to=points[i];
   distanceFt+=from.x!==to.x&&from.y!==to.y&&++diagonals%2===0?10:5;
   if(!hazardsDisabled&&!airborne&&(!jumping||i===points.length-1)&&(!runUpJump||i<=2||i===points.length-1)){
     for(const {key:entered,tile} of enteredHazardTiles(actor,jumping?points[0]:runUpJump&&i>2?points[2]:from,to,tiles)){
       if((tile.hazardKind==='environmental'||tile.hazardKind==='trap'&&(knownTrapKeys.has(entered)||dmMode))&&!warned.has('hazard:'+entered)){
         warned.add('hazard:'+entered);warnings.push({kind:'hazard',key:entered,label:tile.label??'Environmental hazard'});
       }
     }
   }
   if(!movementSuppressesReactions(actor,movementMode,cell.cost)&&(!jumping||i===1)&&(!runUpJump||i<=3)){
     for(const {reactor} of reactiveStrikeCandidates(actor,from,knownReactors,'departure',(r,p)=>!checkCreatureLine(r,{...actor,...p},tiles).blocked)){
       if(warned.has('reaction:'+reactor.id))continue;
       warned.add('reaction:'+reactor.id);warnings.push({kind:'reaction',key:cell.path[i-1],label:'Possible reaction: '+reactor.name});
     }
   }
 }
 return {distanceFt,costFt:cell.cost,budgetFt,extraFt:Math.max(0,cell.cost-distanceFt),remainingFt:budgetFt===undefined?undefined:Math.max(0,budgetFt-cell.cost),warnings,dropFt:cell.dropFt};
}
/** Read-only target selection: allocation is distinct from execution. */
export function previewSpellTargetPick(actor:Combatant,spell:SpellEntry,cost:number,target:Combatant,ids:readonly string[],actors:readonly Combatant[],rangeFt:number,encounter:CombatEncounterData,tiles:Map<string,GridTile>):
 {ok:true;targetIds?:string[];weaponTargetId?:string}|{ok:false;reason:string}{
 if(!visiblePlanningTarget(actor,target))return {ok:false,reason:'Target is not available'};
 if(picksRecipientWeapon(spell))return {ok:true,weaponTargetId:target.id};
 const projectile=forceBarrageProjectiles(spell,actor.level,cost);
 if(projectile){
   const next=[...ids,target.id],p=planProjectileAllocation(projectile,actor,next,actors,rangeFt,encounter,tiles,true);
   return p.ok?{ok:true,targetIds:next}:{ok:false,reason:p.reason};
 }
 if(!spell.manualOnly&&spellTargetCount(spell)){
   const next=ids.includes(target.id)?ids.filter(id=>id!==target.id):[...ids,target.id];
   const p=resolveSpellTargetSelection(actor,spell,next,actors,rangeFt,encounter,tiles,true);
   return p.ok?{ok:true,targetIds:next}:{ok:false,reason:p.reason};
 }
 return {ok:true};
}
