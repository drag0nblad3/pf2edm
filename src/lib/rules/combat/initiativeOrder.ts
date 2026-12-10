/** Initiative slots are source-owned entities, not necessarily creatures.
 * Roll/statistic ownership remains with the encounter's native owner. */
export interface InitiativeSlot {id:string;initiative:number}
export interface InitiativeCursor {cursor:number;round:number}
export function validInitiativeOrder(slots:readonly InitiativeSlot[]){
 return slots.length>0&&slots.every(s=>!!s.id&&Number.isSafeInteger(s.initiative))&&new Set(slots.map(s=>s.id)).size===slots.length;
}
/** Stable supplied order breaks ties (the caller supplies the reviewed tie policy). */
export function orderInitiativeSlots(slots:readonly InitiativeSlot[]){
 if(!validInitiativeOrder(slots))return;
 return [...slots].sort((a,b)=>b.initiative-a.initiative);
}
export function validInitiativeCursor(slots:readonly InitiativeSlot[],state:InitiativeCursor){
 return validInitiativeOrder(slots)&&Number.isSafeInteger(state.cursor)&&state.cursor>=0&&state.cursor<slots.length&&Number.isSafeInteger(state.round)&&state.round>=1;
}
export function advanceInitiativeCursor(slots:readonly InitiativeSlot[],state:InitiativeCursor){
 if(!validInitiativeCursor(slots,state))return;
 const roundEnded=state.cursor+1===slots.length;
 const round=state.round+Number(roundEnded);
 if(!Number.isSafeInteger(round))return;
 const cursor=roundEnded?0:state.cursor+1;
 return {cursor,round,roundEnded,ownerId:slots[cursor].id};
}
export function isNextOwnedRound(ownerId:string,lastRound:number,turn:{turnOwnerId:string;round:number}){
 return !!ownerId&&turn.turnOwnerId===ownerId&&Number.isSafeInteger(lastRound)&&lastRound>=0&&Number.isSafeInteger(turn.round)&&turn.round===lastRound+1;
}
