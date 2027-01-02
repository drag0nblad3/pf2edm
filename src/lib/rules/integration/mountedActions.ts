export const CHARGE='feats:Vab3XIirjs3KQh3t';
export const VAULT='feats:km8ZBNKIlvnJexgc',PICKUP='feats:nV29YjbLgRfEPXMR';
/** Orders that give a mount Strides and nothing else. `rides`: from the saddle, or to come and fetch you. */
export interface RidingOrder {id:string;feat:string;name:"Cavalier's Charge"|'Vaulting Gallop'|'Dashing Pickup';label:string;cost:1|2|3;strides:1|2|4;rides:boolean}
export const RIDING_ORDERS:readonly RidingOrder[]=[
 {id:CHARGE,feat:CHARGE,name:"Cavalier's Charge",label:'Charge',cost:2,strides:2,rides:true},
 {id:VAULT,feat:VAULT,name:'Vaulting Gallop',label:'Vaulting Gallop',cost:2,strides:2,rides:true},
 {id:PICKUP,feat:PICKUP,name:'Dashing Pickup',label:'Dashing Pickup',cost:1,strides:1,rides:false},
 {id:PICKUP+':2',feat:PICKUP,name:'Dashing Pickup',label:'Dashing Pickup, 2 Strides',cost:2,strides:2,rides:false},
 {id:PICKUP+':3',feat:PICKUP,name:'Dashing Pickup',label:'Dashing Pickup, 4 Strides',cost:3,strides:4,rides:false},
];
export const ridingOrder=(id:string)=>RIDING_ORDERS.find(o=>o.id===id);
