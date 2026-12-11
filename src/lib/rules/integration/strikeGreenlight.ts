import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {SeededRandom} from '../core/transactionSupport';
import {reviewedStandaloneThrow} from './standaloneThrownProfiles';
import {dockhandBottleDrawRequest} from './dockhandBottle';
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
} as unknown as Combatant);

export function strikeGreenlightIssues(actor:Combatant,weaponId:string,encounter:CombatEncounterData,drawStowedWeapon=false):string[]{
 const weapon=actor.weapons.find(w=>w.id===weaponId);
 if(!weapon)return ['Weapon not projected'];
 const needsNpcDraw=actor.side==='enemy'&&weapon.loaded===false&&reviewedStandaloneThrow(actor)?.id===weaponId;
 const requiresDraw=needsNpcDraw||drawStowedWeapon&&actor.side==='pc'&&!!actor.heldWeaponHands&&!weaponHeld(actor,weapon);
 const staticIssues=requiresDraw?[]:strikeWeaponNativeIssues(actor,weapon,encounter);
 if(staticIssues.length)return staticIssues;
 // Adjacent for melee; one square further for ranged (within first increment).
 const attacker={...actor,x:0,y:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],...(actor.side==='pc'?{heroPoints:0}: {})} as Combatant;
 const target=probeTarget(attacker,weapon.isRanged?2:1);
 const arena={...encounter,gridWidth:Math.max(encounter.gridWidth??0,8),gridHeight:Math.max(encounter.gridHeight??0,8),ambientLight:'bright'} as CombatEncounterData;
 const tileMap=new Map();
 const geometry={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:attacker.id,defensiveWindows:true,outcomeWindows:true}};
 const issues=new Set<string>();
 for(const seed of GREENLIGHT_SEEDS){
  try{
   const random=new SeededRandom(seed);
   let initial=initialCombatantSnapshot([attacker,target]);
   let readinessCost=0;
   if(requiresDraw){
    let draw=dispatchCombatAction(initial,needsNpcDraw?dockhandBottleDrawRequest('greenlight:draw:'+seed,attacker.id):equipmentRequest('greenlight:draw:'+seed,attacker.id,'basic:draw',{kind:'weapon',weaponId}),initial.revision,geometry as never,random);
    // A bow may be stowed while an ordinary one-handed weapon is held.
    // Try a paid Stow followed by a paid Draw, never reset the owner's hands.
    if(!needsNpcDraw&&draw.route.route==='resolver'&&draw.route.result.status!=='completed'||!needsNpcDraw&&draw.route.route!=='resolver'){
     const held=attacker.weapons.filter(w=>w.id!==weaponId&&weaponHeld(attacker,w));
     for(const w of held){
      const stow=dispatchCombatAction(initial,equipmentRequest('greenlight:stow:'+seed+':'+w.id,attacker.id,'basic:stow',{kind:'weapon',weaponId:w.id}),initial.revision,geometry as never,random);
      const stowed=stow.snapshot.state.find(c=>c.id===attacker.id);
      if(stow.route.route!=='resolver'||stow.route.result.status!=='completed'||!stowed||stowed.actionsRemaining!==2||weaponHeld(stowed,w))continue;
      const next=dispatchCombatAction(stow.snapshot,equipmentRequest('greenlight:redraw:'+seed,attacker.id,'basic:draw',{kind:'weapon',weaponId}),stow.snapshot.revision,geometry as never,random);
      if(next.route.route==='resolver'&&next.route.result.status==='completed'){draw=next;readinessCost=1;break;}
     }
    }
    const owner=draw.snapshot.state.find(c=>c.id===attacker.id);
    if(draw.route.route!=='resolver'||draw.route.result.status!=='completed'||!owner||(needsNpcDraw?owner.weapons.find(w=>w.id===weaponId)?.loaded!==true:!weaponHeld(owner,weapon))||owner.actionsRemaining!==2-readinessCost||owner.attacksThisTurn!==0){
     issues.add('Native Draw unavailable or did not settle exact hand and action cost');continue;
    }
    const drawnIssues=strikeWeaponNativeIssues(owner,owner.weapons.find(w=>w.id===weaponId)!,encounter);
    if(drawnIssues.length){drawnIssues.forEach(i=>issues.add(i));continue;}
    readinessCost++;
    initial=draw.snapshot;
   }
   const {route,snapshot}=dispatchCombatAction(initial,strikeRequest('greenlight:'+seed,attacker.id,target.id,weapon.id),initial.revision,geometry as never,random);
   if(route.route!=='resolver')issues.add('Strike routed to '+route.route);
   else if(route.result.status!=='completed')issues.add('Native Strike '+route.result.status+((route.result as {issues?:{message?:string}[]}).issues?.[0]?.message?': '+(route.result as {issues?:{message?:string}[]}).issues![0].message:''));
   else if(snapshot.state.find(c=>c.id===attacker.id)?.actionsRemaining!==2-readinessCost)issues.add('Native Strike did not debit one action');
   else if(requiresDraw&&snapshot.state.find(c=>c.id===attacker.id)?.attacksThisTurn!==1)issues.add('Draw-to-Strike did not record one attack');
  }catch(e){issues.add('Native Strike threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 }
 return [...issues];
}
