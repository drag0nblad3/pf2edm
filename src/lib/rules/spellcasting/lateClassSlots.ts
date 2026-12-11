/** Reviewed ordinary spell slots, levels 1–20. Necromancer: Impossible Magic
 * Spells per Day; Animist: War of Immortals, Animist Spells Per Day.
 * Rank 10 is a separate class-feature resource; only its published capacity
 * is represented here, not the special casting restrictions. */
export function necromancerSlotCapacity(level:number):Record<number,number>{
 if(!Number.isSafeInteger(level)||level<1||level>20)return {};
 return Object.fromEntries(Array.from({length:Math.ceil(level/2)},(_,i)=>[i+1,i===9||level===2*i+1?1:2]));
}
export function animistSlotCapacity(level:number,pool:'prepared'|'apparition'):Record<number,number>{
 if(!Number.isSafeInteger(level)||level<1||level>20)return {};
 const top=Math.min(9,Math.ceil(level/2)),capacity:Record<number,number>={};
 for(let rank=1;rank<=top;rank++)capacity[rank]=pool==='prepared'?(level===2*rank-1?1:2):level>=10&&rank<=top-2?2:1;
 if(pool==='apparition'&&level>=19)capacity[10]=1;
 return capacity;
}
export function animistAttunementCapacity(level:number){
 if(!Number.isSafeInteger(level)||level<1||level>20)return 0;
 return level>=15?4:level>=7?3:2;
}
