import type {Combatant,CombatEncounterData,WeaponAttack} from '../../../types/pf2e';
import {projectCombatReadState} from './combatReadProjection';

/** Probe combatants and arena: fixed, sheet-independent stand-ins. */
export const probe=(id:string,side:'pc'|'enemy',x:number,level:number):Combatant=>({
 id,name:id,side,x,y:0,zFt:0,level,actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],
 attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:10+level*2,
 saves:{fortitude:level+4,reflex:level+4,will:level+4},skills:{},speedFt:25,vision:'normal',initiative:1,
} as unknown as Combatant);

export function arena(encounter?:Partial<CombatEncounterData>):CombatEncounterData{
 return {...encounter,id:encounter?.id??'greenlight-arena',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
}

/** The probe ally's wielded weapon, the cast choice of temporary-rune programs. */
export const PROBE_WEAPON={id:'greenlight-ally-longsword',name:'Longsword',group:'sword',attackBonus:5,damageDice:1,damageDie:8,damageBonus:0,damageType:'slashing',
 isRanged:false,reachFt:5,reload:0,traits:['versatile-p'],damageSourceInventory:{materials:['steel']},propertyRunes:[],potency:0,striking:0} as unknown as WeaponAttack;
/** Temporary runes must land on the chosen weapon and be what a Strike with it
 * reads: the shared read projection gives at least +1 and two damage dice. */
export function runeUpgradeIssue(steps:readonly unknown[]|undefined,state:readonly Combatant[],allyId:string){
 if(!(steps as {primitive?:unknown}[]|undefined)?.some(s=>s?.primitive==='effect.weapon-rune-upgrade'))return;
 const ally=state.find(c=>c.id===allyId);
 if(!ally?.conditions.some(c=>c.name==='Runic Weapon'&&c.weaponId===PROBE_WEAPON.id))return 'probe:weapon-runes-not-applied';
 const read=projectCombatReadState(state,new Map()).find(c=>c.id===allyId)?.weapons.find(w=>w.id===PROBE_WEAPON.id);
 return read&&(read.potency??0)>=1&&read.attackBonus>PROBE_WEAPON.attackBonus&&read.damageDice>=2?'':'probe:weapon-runes-not-read-by-strike';
}
