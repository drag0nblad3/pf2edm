import type {Combatant,CombatEncounterData,WeaponAttack} from '../../../types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction,equipmentRequest,strikeRequest} from './basicCombatActions';
import {ownedPublishedRangedAuthority} from './strikeTraitAdmission';

/** Reload cycle of a player's published reload weapon on one turn, through the
 * shared paths only: a native Strike unloads it, a second Strike is refused
 * while unloaded, the Interact Reload costs the published reload actions and
 * needs a free hand, and the reloaded weapon Strikes again. The probe holds
 * only this weapon so the reload hand is free. */
export function reloadModeIssues(owner:Combatant,w:WeaponAttack,encounter:CombatEncounterData):string[]{
 if(w.reload<1||w.reload>2||!ownedPublishedRangedAuthority(owner,w)||!owner.heldWeaponHands||owner.masterCombatantId)return ['Reload source or physical mode not exact'];
 try{
  const a={...owner,x:0,y:0,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,weaponAttemptsThisTurn:[],heroPoints:0,
   heldWeaponHands:{[w.id]:w.handsRequired===2?2:1},weapons:owner.weapons.map(x=>x.id===w.id?{...x,loaded:true}:x)} as Combatant;
  const foe={id:'reload-probe-target',name:'Reload probe target',side:'enemy',x:3,y:0,zFt:0,level:a.level,ac:w.attackBonus+11,actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,reactionAvailable:false,defeated:false,heroPoints:0,speedFt:25,vision:'normal',initiative:1,
   resistances:[],weaknesses:[],immunities:[]} as unknown as Combatant;
  const arena={...encounter,gridWidth:Math.max(encounter.gridWidth??0,8),gridHeight:Math.max(encounter.gridHeight??0,8),ambientLight:'bright'} as CombatEncounterData;
  const tileMap=new Map(),g={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
  const rng={next:()=>0.5};
  let s=initialCombatantSnapshot([a,foe]);
  const at=()=>s.state.find(c=>c.id===a.id)!,loaded=()=>at().weapons.find(x=>x.id===w.id)?.loaded;
  const strike=(id:string)=>dispatchCombatAction(s,strikeRequest(id,a.id,foe.id,w.id),s.revision,g,rng);
  const first=strike('reload:first');
  if(first.route.route!=='resolver'||first.route.result.status!=='completed')throw Error('Loaded Strike unavailable');
  s=first.snapshot;
  if(loaded()!==false||at().actionsRemaining!==2)throw Error('Strike did not unload the weapon');
  const dry=strike('reload:unloaded');
  if(dry.route.route==='resolver'&&dry.route.result.status==='completed')throw Error('Unloaded Strike was not refused');
  const reload=dispatchCombatAction(s,equipmentRequest('reload:interact',a.id,'basic:reload',{kind:'weapon',weaponId:w.id}),s.revision,g,rng);
  if(reload.route.route!=='resolver'||reload.route.result.status!=='completed')throw Error('Reload unavailable');
  s=reload.snapshot;
  if(w.reload===2){
   if(loaded()!==false||at().actionsRemaining!==1||at().weapons.find(x=>x.id===w.id)?.reloadProgress!==1)throw Error('First reload step did not preserve unloaded progress');
   const stillDry=strike('reload:partially-loaded');
   if(stillDry.route.route==='resolver'&&stillDry.route.result.status==='completed')throw Error('Partially loaded Strike was not refused');
   // Preserve the weapon through a serialized next-turn state. The second
   // Interact can be paid later, without replaying the first.
   s=initialCombatantSnapshot(JSON.parse(JSON.stringify(s.state.map(c=>c.id===a.id?{...c,actionsRemaining:3,attacksThisTurn:0,weaponAttemptsThisTurn:[]}:c))));
   const finish=dispatchCombatAction(s,equipmentRequest('reload:finish',a.id,'basic:reload',{kind:'weapon',weaponId:w.id}),s.revision,g,rng);
   if(finish.route.route!=='resolver'||finish.route.result.status!=='completed')throw Error('Second reload step unavailable');
   s=finish.snapshot;
   if(loaded()!==true||at().actionsRemaining!==2||at().weapons.find(x=>x.id===w.id)?.reloadProgress!==undefined)throw Error('Second reload step did not finish and clear progress');
  }else if(loaded()!==true||at().actionsRemaining!==1)throw Error('Reload did not settle loaded state and action cost');
  const second=strike('reload:second');
  if(second.route.route!=='resolver'||second.route.result.status!=='completed'||second.snapshot.state.find(c=>c.id===a.id)?.weapons.find(x=>x.id===w.id)?.loaded!==false)throw Error('Reloaded Strike unavailable');
  return [];
 }catch(e){return [e instanceof Error?e.message:String(e)];}
}
