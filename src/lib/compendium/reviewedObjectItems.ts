import {lookupEquipment} from '../equipmentCompendium';

/** Generic primitive: a one-use item whose activation permanently becomes a
 * battlefield object in an adjacent square. Each reviewed row binds an exact
 * published source to the object it becomes; content stays data. */
export interface ObjectItemReview {sourceId:string;name:string;becomes:string;objectKind:'ladder';label:string;heightFt:number}
export const REVIEWED_OBJECT_ITEMS:readonly ObjectItemReview[]=[
 // Marvelous Miniature (Ladder), GM Core.
 {sourceId:'equipment:3cWko20JPnjeoofV',name:'Marvelous Miniature (Ladder)',becomes:'transforms permanently into a 20-foot-long wooden ladder.',objectKind:'ladder',label:'Wooden ladder (20 ft)',heightFt:20},
];
/** Bound only to the exact published record: one use, a one-action
 * manipulate activation, the reviewed transformation text and no other link. */
export function objectItemReview(sourceId:string|undefined){
 const r=REVIEWED_OBJECT_ITEMS.find(x=>x.sourceId===sourceId),s=r&&lookupEquipment(r.sourceId),uses=(s?.stats as {uses?:{max?:unknown}}|undefined)?.uses;
 return r&&s&&s.n===r.name&&s.type==='consumable'&&uses?.max===1&&['consumable','magical'].every(t=>s.t.includes(t))&&
  /^Activate (?:A|◆|1) \(manipulate\)\n/.test(s.d)&&s.d.includes(r.becomes)&&!/@(?:UUID|Check|Damage|Template)\[/.test(s.d)?r:undefined;
}
