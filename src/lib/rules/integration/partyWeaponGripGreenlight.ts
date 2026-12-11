import type {Combatant,CombatEncounterData,WeaponAttack} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {normalizeTraits} from '../traits/traitRegistry';
import {weaponHands,weaponHeld} from '../../playerEquipmentRules';
import {initialCombatantSnapshot,dispatchCombatAction,equipmentRequest,strikeRequest} from './basicCombatActions';

/** Only exact source-owned optional Two-Hand damage modes. Compare the two
 * real native Strike receipts with the same normal hit and fixed random tape,
 * and prove that changing/releasing grip obeys physical hand and action costs.
 * Keep all other traits, source mechanics, and runes independently blocked. */
export function optionalGripIssues(owner:Combatant,w:WeaponAttack,encounter:CombatEncounterData):string[]{
 const source=w.equipmentSourceId?lookupEquipment(w.equipmentSourceId):undefined;
 const traitSet=normalizeTraits(w.traits,'weapon'),published=normalizeTraits(source?.t??[],'weapon');
 const modes=traitSet.inputs.filter(t=>t.id==='two-hand'),publishedModes=published.inputs.filter(t=>t.id==='two-hand');
 const parameter=modes[0]?.parameter;
 const keys=(set:typeof traitSet)=>set.inputs.map(t=>JSON.stringify([t.id,t.status,t.parameter??null])).sort();
 const base=(source?.stats?.damage as {die?:string;damageType?:string}|undefined);
 if(!source||source.type!=='weapon'||source.n.trim().toLowerCase()!==w.name.trim().toLowerCase()||source.usage!=='held-in-one-hand'||
    modes.length!==1||publishedModes.length!==1||modes[0].status!=='recognized'||parameter?.kind!=='dice'||
    JSON.stringify(keys(traitSet))!==JSON.stringify(keys(published))||traitSet.conflicts.length||
    base?.die!=='d'+w.damageDie||base.damageType!==w.damageType||parameter.sides<=w.damageDie||
    w.isRanged||weaponHands(w)!==1||w.propertyRunes.length||!owner.heldWeaponHands||owner.masterCombatantId)
  return ['Two-Hand source or physical mode not exact'];
 try{
  const a={...owner,x:0,y:0,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,weaponAttemptsThisTurn:[],heroPoints:0};
  const foe={id:'grip-probe-target',name:'Grip probe target',side:'enemy',x:1,y:0,zFt:0,level:a.level,ac:w.attackBonus+11,actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,reactionAvailable:false,defeated:false,heroPoints:0,sneakAttackDice:0,speedFt:25,vision:'normal',initiative:1} as unknown as Combatant;
  const arena={...encounter,gridWidth:Math.max(encounter.gridWidth??0,8),gridHeight:Math.max(encounter.gridHeight??0,8),ambientLight:'bright'} as CombatEncounterData;
  const tileMap=new Map(),g={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
  const rng={next:()=>0.5};
  let initial=initialCombatantSnapshot([a,foe]);
  type Snapshot=typeof initial;
  const at=(s:Snapshot)=>s.state.find(c=>c.id===a.id)!;
  const equip=(s:Snapshot,action:'basic:draw'|'basic:grip-two'|'basic:release-grip',id:string,hands:1|2,cost:number)=>{
   const before=at(s),run=dispatchCombatAction(s,equipmentRequest(id,a.id,action,{kind:'weapon',weaponId:w.id}),s.revision,g,rng),after=at(run.snapshot);
   if(run.route.route!=='resolver'||run.route.result.status!=='completed'||after.heldWeaponHands?.[w.id]!==hands||after.actionsRemaining!==before.actionsRemaining-cost||after.attacksThisTurn!==before.attacksThisTurn)throw Error(action+' did not settle exact grip and action cost');
   return run.snapshot;
  };
  if(!weaponHeld(a,w))initial=equip(initial,'basic:draw','grip:draw',1,1);
  if(at(initial).heldWeaponHands?.[w.id]===2)initial=equip(initial,'basic:release-grip','grip:initial-release',1,0);
  if(at(initial).heldWeaponHands?.[w.id]!==1)throw Error('One-hand grip unavailable');
  const two=equip(initial,'basic:grip-two','grip:two',2,1);
  const released=equip(two,'basic:release-grip','grip:release',1,0);
  const hit=(s:Snapshot,id:string)=>{
   const run=dispatchCombatAction(s,strikeRequest(id,a.id,foe.id,w.id),s.revision,g,rng);
   const receipt=run.snapshot.receipts.at(-1);
   const check=receipt?.changes.find(e=>e.type==='strike.check'&&e.entityId===a.id&&e.data.weaponId===w.id),damage=receipt?.changes.find(e=>e.type==='strike.damage'&&e.entityId===foe.id);
   if(run.route.route!=='resolver'||run.route.result.status!=='completed'||check?.data.degree!=='success'||!damage||typeof damage.data.amount!=='number'||at(run.snapshot).actionsRemaining!==at(s).actionsRemaining-1||at(run.snapshot).attacksThisTurn!==1)throw Error('Comparable native normal hit unavailable');
   return {amount:damage.data.amount,nat:check.data.nat,lost:foe.currentHp-run.snapshot.state.find(c=>c.id===foe.id)!.currentHp};
  };
  const oneHit=hit(initial,'grip:one-hit'),twoHit=hit(two,'grip:two-hit'),releasedHit=hit(released,'grip:released-hit');
  // RNG 0.5 rolls floor(sides/2)+1. No credit when another grip-dependent
  // source changes the damage comparison or a hit is capped/mitigated.
  const delta=w.damageDice*(Math.floor(parameter.sides/2)-Math.floor(w.damageDie/2));
  if(oneHit.nat!==twoHit.nat||oneHit.nat!==releasedHit.nat||twoHit.amount-oneHit.amount!==delta||
     releasedHit.amount!==oneHit.amount||oneHit.lost!==oneHit.amount||twoHit.lost!==twoHit.amount||releasedHit.lost!==releasedHit.amount)
   return ['Native Two-Hand damage or release mismatch'];
  return [];
 }catch(e){return [e instanceof Error?e.message:String(e)];}
}

/** Versatile damage type: one native Strike against a target resisting the
 * base type must deal the published alternate type, and one against a plain
 * target must keep the base type. Same fixed tape and normal hit. */
export function versatileModeIssues(owner:Combatant,w:WeaponAttack,encounter:CombatEncounterData):string[]{
 const versatile=normalizeTraits(w.traits,'weapon').inputs.filter(t=>t.id==='versatile');
 if(versatile.length!==1||versatile[0].status!=='recognized'||w.isRanged||w.propertyRunes.length||!owner.heldWeaponHands||owner.masterCombatantId)return ['Versatile source or physical mode not exact'];
 try{
  const a={...owner,x:0,y:0,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,weaponAttemptsThisTurn:[],heroPoints:0};
  const arena={...encounter,gridWidth:Math.max(encounter.gridWidth??0,8),gridHeight:Math.max(encounter.gridHeight??0,8),ambientLight:'bright'} as CombatEncounterData;
  const tileMap=new Map(),g={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
  const rng={next:()=>0.5};
  const strike=(resist:boolean)=>{
   const foe={id:'versatile-probe-target',name:'Versatile probe target',side:'enemy',x:1,y:0,zFt:0,level:a.level,ac:w.attackBonus+11,actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,reactionAvailable:false,defeated:false,heroPoints:0,speedFt:25,vision:'normal',initiative:1,
    resistances:resist?[{type:w.damageType,value:5}]:[],weaknesses:[],immunities:[]} as unknown as Combatant;
   let s=initialCombatantSnapshot([a,foe]);
   if(!weaponHeld(a,w)){
    const draw=dispatchCombatAction(s,equipmentRequest('versatile:draw',a.id,'basic:draw',{kind:'weapon',weaponId:w.id}),s.revision,g,rng);
    if(draw.route.route!=='resolver'||draw.route.result.status!=='completed')throw Error('Draw unavailable');
    s=draw.snapshot;
   }
   const run=dispatchCombatAction(s,strikeRequest('versatile:strike:'+resist,a.id,foe.id,w.id),s.revision,g,rng);
   const receipt=run.snapshot.receipts.at(-1);
   const before=receipt?.events.find(e=>e.type==='damage.before'&&e.targetIds.includes(foe.id));
   const packets=before?.data.packets;
   if(run.route.route!=='resolver'||run.route.result.status!=='completed'||!Array.isArray(packets)||!packets.length)throw Error('Strike did not settle a hit');
   return String((packets[0] as {type?:unknown}).type);
  };
  const plain=strike(false),resisted=strike(true);
  if(plain!==w.damageType)return ['Versatile Strike changed the base type without cause'];
  if(resisted===w.damageType)return ['Versatile Strike did not use the alternate type against resistance'];
  return [];
 }catch(e){return [(e instanceof Error?e.message:String(e)).slice(0,120)];}
}

/** Forceful and sweep (Player Core weapon traits) read the same-turn weapon
 * history. Two real native Strikes on a fixed tape, both ordinary hits:
 * forceful adds one damage per weapon die to the second Strike; sweep adds a
 * +1 circumstance bonus only when the second Strike has a different target. */
export function historyModeIssues(owner:Combatant,w:WeaponAttack,encounter:CombatEncounterData):{issues:string[];verified:string[]}{
 const ids=normalizeTraits(w.traits,'weapon').inputs.filter(t=>t.status==='recognized').map(t=>t.id);
 const wanted=(['forceful','sweep'] as const).filter(t=>ids.includes(t));
 if(!wanted.length||w.isRanged||w.propertyRunes.length||!owner.heldWeaponHands||owner.masterCombatantId)return {issues:['Forceful/sweep source or physical mode not exact'],verified:[]};
 try{
  const a={...owner,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,weaponAttemptsThisTurn:[],heroPoints:0};
  const arena={...encounter,gridWidth:Math.max(encounter.gridWidth??0,8),gridHeight:Math.max(encounter.gridHeight??0,8),ambientLight:'bright'} as CombatEncounterData;
  const tileMap=new Map(),g={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
  const rng={next:()=>0.5};
  // d20 11: first total = bonus+11, second = bonus+6 (MAP): both ordinary hits.
  const foe=(id:string,x:number)=>({id,name:id,side:'enemy',x,y:1,zFt:0,level:a.level,ac:w.attackBonus+3,actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,reactionAvailable:false,defeated:false,heroPoints:0,speedFt:25,vision:'normal',initiative:1,resistances:[],weaknesses:[],immunities:[]}) as unknown as Combatant;
  const first=foe('history-probe-a',2),second=foe('history-probe-b',0);
  const pair=(secondTarget:Combatant)=>{
   let s=initialCombatantSnapshot([a,first,second]);
   if(!weaponHeld(a,w)){
    const draw=dispatchCombatAction(s,equipmentRequest('history:draw',a.id,'basic:draw',{kind:'weapon',weaponId:w.id}),s.revision,g,rng);
    if(draw.route.route!=='resolver'||draw.route.result.status!=='completed')throw Error('Draw unavailable');
    s=draw.snapshot;
   }
   const hit=(target:Combatant,id:string)=>{
    const run=dispatchCombatAction(s,strikeRequest(id,a.id,target.id,w.id),s.revision,g,rng);
    const receipt=run.snapshot.receipts.at(-1);
    const check=receipt?.changes.find(e=>e.type==='strike.check'&&e.entityId===a.id),damage=receipt?.changes.find(e=>e.type==='strike.damage'&&e.entityId===target.id);
    if(run.route.route!=='resolver'||run.route.result.status!=='completed'||check?.data.degree!=='success'||typeof check.data.total!=='number'||typeof damage?.data.amount!=='number')throw Error('Strike did not settle an ordinary hit');
    s=run.snapshot;return {total:check.data.total,amount:damage.data.amount};
   };
   const one=hit(first,'history:first:'+secondTarget.id),two=hit(secondTarget,'history:second:'+secondTarget.id);
   return {attack:two.total-one.total,damage:two.amount-one.amount};
  };
  const same=pair(first),other=pair(second);
  const issues:string[]=[],verified:string[]=[];
  const forceful=wanted.includes('forceful')?w.damageDice:0;
  if(wanted.includes('forceful')){if(same.damage===forceful&&other.damage===forceful)verified.push('forceful');else issues.push('Forceful damage did not apply to the second Strike');}
  if(wanted.includes('sweep')){if(other.attack===same.attack+1)verified.push('sweep');else issues.push('Sweep bonus did not apply only to a different target');}
  if(!wanted.includes('forceful')&&(same.damage!==0||other.damage!==0))issues.push('Unexpected second-Strike damage change');
  return {issues,verified};
 }catch(e){return {issues:[(e instanceof Error?e.message:String(e)).slice(0,120)],verified:[]};}
}
