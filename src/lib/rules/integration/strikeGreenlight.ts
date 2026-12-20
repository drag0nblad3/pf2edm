import {npcPocketGrip} from './publishedNpcDoses';
import {footprintWidth} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {SeededRandom} from '../core/transactionSupport';
import {isPublishedPhysicalThrowId,publishedPhysicalThrowBinding,physicalGripKey,physicalModeKey} from './physicalWeaponModes';
import {publishedReloadEquipmentOwner,publishedPhysicalWeaponHands,publishedPhysicalWeaponIssue,isPublishedReloadWeaponId} from './publishedReloadStock';
import {reviewedCarriedThrow,reviewedCarriedThrowBinding,dockhandBottleDrawRequest} from './dockhandBottle';
import {weaponHeld} from '../../playerEquipmentRules';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction,equipmentRequest} from './basicCombatActions';
import {strikeWeaponNativeIssues} from './strikeWeaponCapability';

/** Automatic greenlight by execution. A placed Strike is turned on only when
 * it passes every static native gate AND a real native Strike settles through
 * the resolver from the production-projected actor, for several seeds covering
 * different d20 outcomes. No per-item human review. The probe target is a
 * plain, reaction-free hostile target so the result reflects the attacker's Strike only. */
export const GREENLIGHT_SEEDS=[1,7,42,1337] as const;
const probeTarget=(actor:Combatant,x:number):Combatant=>({
 id:'greenlight-probe',name:'Greenlight probe',side:actor.side==='enemy'?'pc':'enemy',x,y:actor.y,zFt:actor.zFt??0,level:actor.level,
 actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:10+actor.level*2,speedFt:25,vision:'normal',initiative:1,
 perception:actor.level+3,saves:{fortitude:actor.level+3,reflex:actor.level+3,will:actor.level+3},skills:{},size:'Medium',
} as unknown as Combatant);

export function strikeGreenlightIssues(actor:Combatant,weaponId:string,encounter:CombatEncounterData,drawStowedWeapon=false):string[]{
 const weapon=actor.weapons.find(w=>w.id===weaponId);
 if(!weapon)return ['Weapon not projected'];
 const stock=actor.side==='enemy'?reviewedCarriedThrowBinding(actor):undefined;
 const needsNpcDraw=actor.side==='enemy'&&weapon.loaded===false&&!isPublishedPhysicalThrowId(weaponId)&&reviewedCarriedThrow(actor)?.id===weaponId;
 const physicalPair=actor.side==='enemy'?publishedPhysicalThrowBinding(actor,weaponId):undefined;
 const physicalDrawId=physicalPair?physicalGripKey(physicalPair):weaponId;
 const needsEnemyPhysicalDraw=actor.side==='enemy'&&(npcPocketGrip(actor)&&!weaponHeld(actor,weapon)||publishedReloadEquipmentOwner(actor)&&publishedPhysicalWeaponHands(actor,physicalDrawId)!==undefined&&
  (!!publishedPhysicalWeaponIssue(actor,weapon)||isPublishedReloadWeaponId(weapon.id)&&!(actor.heldWeaponHands?.[weapon.id])));
 const drawWeaponId=needsEnemyPhysicalDraw?physicalDrawId:weaponId;
 const requiresDraw=needsNpcDraw||needsEnemyPhysicalDraw||drawStowedWeapon&&actor.side==='pc'&&!!actor.heldWeaponHands&&!weaponHeld(actor,weapon);
 const staticIssues=requiresDraw?[]:strikeWeaponNativeIssues(actor,weapon,encounter);
 if(staticIssues.length)return staticIssues;
 // Adjacent for melee; one square further for ranged (within first increment).
 const attacker={...actor,x:0,y:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],...(actor.side==='pc'?{heroPoints:0}: {})} as Combatant;
 const target=probeTarget(attacker,weapon.isRanged?Math.max(2,footprintWidth(attacker)):meleeReachFt(attacker,weapon)===0?0:footprintWidth(attacker));
 const arena={...encounter,gridWidth:Math.max(encounter.gridWidth??0,8),gridHeight:Math.max(encounter.gridHeight??0,8),ambientLight:'bright'} as CombatEncounterData;
 const tileMap=new Map();
 const geometry={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:attacker.id,defensiveWindows:true,outcomeWindows:true,nowSeconds:0}};
 const issues=new Set<string>();
 for(const seed of GREENLIGHT_SEEDS){
  try{
   const random=new SeededRandom(seed);
   let initial=initialCombatantSnapshot([attacker,target]);
   let readinessCost=0;
   if(requiresDraw){
    let draw=dispatchCombatAction(initial,needsNpcDraw?dockhandBottleDrawRequest('greenlight:draw:'+seed,attacker.id):equipmentRequest('greenlight:draw:'+seed,attacker.id,'basic:draw',{kind:'weapon',weaponId:drawWeaponId}),initial.revision,geometry as never,random);
    // A bow may be stowed while an ordinary one-handed weapon is held.
    // Try a paid Stow followed by a paid Draw, never reset the owner's hands.
    if(!needsNpcDraw&&(draw.route.route!=='resolver'||draw.route.result.status!=='completed')){
     const held=attacker.weapons.filter(w=>w.id!==drawWeaponId&&(needsEnemyPhysicalDraw?(attacker.heldWeaponHands?.[w.id]??0)>0:weaponHeld(attacker,w)));
     for(const w of held){
      const stow=dispatchCombatAction(initial,equipmentRequest('greenlight:stow:'+seed+':'+w.id,attacker.id,'basic:stow',{kind:'weapon',weaponId:w.id}),initial.revision,geometry as never,random);
      const stowed=stow.snapshot.state.find(c=>c.id===attacker.id);
      if(stow.route.route!=='resolver'||stow.route.result.status!=='completed'||!stowed||stowed.actionsRemaining!==2||(needsEnemyPhysicalDraw?(stowed.heldWeaponHands?.[w.id]??0)>0:weaponHeld(stowed,w)))continue;
      const next=dispatchCombatAction(stow.snapshot,equipmentRequest('greenlight:redraw:'+seed,attacker.id,'basic:draw',{kind:'weapon',weaponId:drawWeaponId}),stow.snapshot.revision,geometry as never,random);
      if(next.route.route==='resolver'&&next.route.result.status==='completed'){draw=next;readinessCost=1;break;}
     }
    }
    const owner=draw.snapshot.state.find(c=>c.id===attacker.id);
    const heldAfter=!!owner&&(needsNpcDraw?owner.weapons.find(w=>w.id===weaponId)?.loaded===true:needsEnemyPhysicalDraw?(owner.heldWeaponHands?.[drawWeaponId]??0)>0:weaponHeld(owner,weapon));
    if(draw.route.route!=='resolver'||draw.route.result.status!=='completed'||!owner||!heldAfter||owner.actionsRemaining!==2-readinessCost||owner.attacksThisTurn!==0){
     issues.add('Native Draw unavailable or did not settle exact hand and action cost');continue;
    }
    const drawnIssues=strikeWeaponNativeIssues(owner,owner.weapons.find(w=>w.id===weaponId)!,encounter);
    if(drawnIssues.length){drawnIssues.forEach(i=>issues.add(i));continue;}
    readinessCost++;
    initial=draw.snapshot;
   }
   let {route,snapshot}=dispatchCombatAction(initial,strikeRequest('greenlight:'+seed,attacker.id,target.id,weapon.id),initial.revision,geometry as never,random);
   // A weapon needing every hand (a bow held in 1+ hands) is readied over
   // several turns: paid Stows of every other held item, a paid Draw, then
   // the Strike on a fresh turn. Each step settles natively with its cost.
   if(requiresDraw&&!needsNpcDraw&&route.route==='resolver'&&route.result.status!=='completed'){
    const ready=readyAllHands(attacker,target,drawWeaponId,geometry,random,seed);
    if(ready){readinessCost=0;({route,snapshot}=dispatchCombatAction(ready,strikeRequest('greenlight:ready:'+seed,attacker.id,target.id,weapon.id),ready.revision,geometry as never,random));}
   }
   if(route.route!=='resolver')issues.add('Strike routed to '+route.route);
   else if(route.result.status!=='completed')issues.add('Native Strike '+route.result.status+((route.result as {issues?:{message?:string}[]}).issues?.[0]?.message?': '+(route.result as {issues?:{message?:string}[]}).issues![0].message:''));
   else if(snapshot.state.find(c=>c.id===attacker.id)?.actionsRemaining!==2-readinessCost)issues.add('Native Strike did not debit one action');
   else if(requiresDraw&&snapshot.state.find(c=>c.id===attacker.id)?.attacksThisTurn!==1)issues.add('Draw-to-Strike did not record one attack');
   else if(stock?.thrownId===weaponId){
    const key=physicalModeKey(stock),prior=initial.state.find(c=>c.id===attacker.id)?.abilityResources?.entries.find(e=>e.key===key)?.uses.length??0;
    const entry=snapshot.state.find(c=>c.id===attacker.id)?.abilityResources?.entries.find(e=>e.key===key);
    if(entry?.policy.kind!=='scope'||entry.policy.scope!=='encounter'||entry.policy.limit!==stock.quantity||entry.uses.length!==prior+1)issues.add('Native throw did not debit its exact physical stock');
   }
  }catch(e){issues.add('Native Strike threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 }
 return [...issues];
}

type Snapshot=ReturnType<typeof initialCombatantSnapshot>;
/** Stow the shield and every other held weapon, then Draw the weapon, all as
 * paid native actions; a new turn starts when the owner runs out of actions.
 * Returns the snapshot at the start of a fresh turn with the weapon ready. */
function readyAllHands(attacker:Combatant,target:Combatant,weaponId:string,geometry:unknown,random:SeededRandom,seed:number):Snapshot|undefined{
 const actor=(snap:Snapshot)=>snap.state.find(c=>c.id===attacker.id)!;
 const freshTurn=(snap:Snapshot)=>initialCombatantSnapshot([{...actor(snap),actionsRemaining:3,attacksThisTurn:0},...snap.state.filter(c=>c.id!==attacker.id)]);
 let snap=initialCombatantSnapshot([attacker,target]);
 for(let i=0;i<6;i++){
  const owner=actor(snap);
  if(owner.weapons.some(w=>w.id===weaponId&&weaponHeld(owner,w)))return freshTurn(snap);
  // A shield carries its attachments (shield boss) with it, so it goes first.
  const other=owner.weapons.find(w=>w.id!==weaponId&&weaponHeld(owner,w));
  const step=owner.shieldHeld&&owner.shield?{action:'basic:stow' as const,selection:{kind:'shield' as const}}:
   other?{action:'basic:stow' as const,selection:{kind:'weapon' as const,weaponId:other.id}}:{action:'basic:draw' as const,selection:{kind:'weapon' as const,weaponId}};
  if(owner.actionsRemaining<1)snap=freshTurn(snap);
  const before=actor(snap).actionsRemaining;
  const run=dispatchCombatAction(snap,equipmentRequest('greenlight:ready:'+seed+':'+i,attacker.id,step.action,step.selection),snap.revision,geometry as never,random);
  if(run.route.route!=='resolver'||run.route.result.status!=='completed'||actor(run.snapshot).actionsRemaining!==before-1)return undefined;
  snap=run.snapshot;
 }
 return undefined;
}
