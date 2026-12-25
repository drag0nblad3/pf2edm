import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {recordWeaponAttempt} from './weaponHistory';

/** Weapon Infusion (Rage of Elements): an Elemental Blast takes the form of a weapon. */
const feat={source:'feats:Gvx8Mdg5mxUtTD5g',name:'Weapon Infusion',className:'kineticist',level:1};
export const ownsWeaponInfusion=(a:Combatant)=>ownsReviewedClassFeat(a,feat,true);
export const infusionShapes={
 melee:{agile:'Agile',backswing:'Backswing',forceful:'Forceful',reach:'Reach',sweep:'Sweep'},
 ranged:{volley:'100 ft., volley 30 ft.',propulsive:'50 ft., propulsive',thrown:'20 ft., thrown'},
} as const;
export const infusionDamageTypes=['bludgeoning','piercing','slashing'] as const;
type MeleeShape=keyof typeof infusionShapes.melee;
type RangedShape=keyof typeof infusionShapes.ranged;
export interface WeaponInfusion {readonly shape?:MeleeShape|RangedShape;readonly damageType?:typeof infusionDamageTypes[number]}
/** What the player set before choosing between a melee and a ranged blast. */
export interface InfusionPick {readonly melee?:MeleeShape;readonly ranged?:RangedShape;readonly damageType?:WeaponInfusion['damageType']}
export function infusionFor(pick:InfusionPick|undefined,mode:'melee'|'ranged'):WeaponInfusion|undefined{
 const shape=pick?.[mode];
 return shape||pick?.damageType?{...(shape?{shape}:{}),...(pick?.damageType?{damageType:pick.damageType}:{})}:undefined;
}
export const validWeaponInfusion=(a:Combatant,mode:'melee'|'ranged',i:WeaponInfusion)=>ownsWeaponInfusion(a)&&(i.shape===undefined||Object.hasOwn(infusionShapes[mode],i.shape))&&(i.damageType===undefined||infusionDamageTypes.includes(i.damageType));

const increments:Readonly<Record<RangedShape,number>>={volley:100,propulsive:50,thrown:20};
const increment=(shape:string|undefined):number|undefined=>increments[shape as RangedShape];
/** Ranged weapons reach six range increments. */
export function blastReachFt(mode:'melee'|'ranged',rangeFt:number,i:WeaponInfusion|undefined):number{
 if(mode==='melee')return i?.shape==='reach'?10:5;
 const step=increment(i?.shape);return step?step*6:rangeFt;
}
const attemptId=(i:WeaponInfusion)=>'elemental-blast:'+i.shape;
/** What the shape does for one blast. Forceful counts damage per die. */
export function infusedBlast(a:Combatant,i:WeaponInfusion|undefined,targetId:string,distanceFt:number,turnId:string|undefined){
 const same=i&&turnId?(a.weaponAttemptsThisTurn??[]).filter(h=>h.turnId===turnId&&h.weaponId===attemptId(i)):[],last=same.at(-1)?.outcome;
 const str=a.playerAttributes?.str??0,range=i&&increment(i.shape);
 return {agile:i?.shape==='agile',
  attack:range?2*(1-Math.max(1,Math.ceil(distanceFt/range)))-(i.shape==='volley'&&distanceFt<=30?2:0):0,
  circumstance:i?.shape==='sweep'&&same.some(h=>h.targetId!==targetId)||i?.shape==='backswing'&&(last==='failure'||last==='criticalFailure')?1:0,
  forceful:i?.shape==='forceful'?Math.min(2,same.length):0,
  strength:i?.shape==='thrown'?str:i?.shape==='propulsive'?(str>0?Math.floor(str/2):str):0};
}
export function recordInfusedBlast(state:Combatant[],a:Combatant,i:WeaponInfusion|undefined,id:string,targetId:string,outcome:DegreeOfSuccess,turnId:string|undefined):Combatant[]{
 return !i?.shape||!turnId?state:state.map(c=>c.id===a.id?{...c,weaponAttemptsThisTurn:recordWeaponAttempt(c,{id:id+':attempt',turnId,weaponId:attemptId(i),targetId,outcome})}:c);
}
