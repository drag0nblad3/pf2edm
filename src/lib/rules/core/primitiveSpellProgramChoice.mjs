// Use only source-owned, rank-specific alternatives. Never default to a choice.
// The caller reconstructs the reviewed row from the owned published source.
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function primitiveProgramChoices(row,rank){
 if(!object(row)||!Number.isSafeInteger(rank)||rank<1||rank>10||!object(row.profiles)||!object(row.castChoice)||!Object.hasOwn(row.profiles,String(rank)))return;
 const {alternatives}=row.castChoice,profile=row.profiles[String(rank)];
 if(!Array.isArray(alternatives)||alternatives.length<2||alternatives.length>32||
    !alternatives.every(x=>object(x)&&Object.keys(x).length===2&&typeof x.key==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(x.key)&&typeof x.sourceLabel==='string'&&x.sourceLabel.length>0)||
    new Set(alternatives.map(x=>x.key)).size!==alternatives.length||!object(profile)||Object.keys(profile).length!==1||
    !object(profile.alternatives)||Object.keys(profile.alternatives).length<2||
    !Object.entries(profile.alternatives).every(([key,steps])=>alternatives.some(x=>x.key===key)&&Array.isArray(steps)&&steps.length>0))return;
 // A higher rank can add choices the lower ones lack.
 return alternatives.filter(x=>Object.hasOwn(profile.alternatives,x.key)).map(x=>({...x}));
}
export function selectPrimitiveSpellProgram(row,rank,choice){
 if(!object(row)||!object(row.profiles)||!Number.isSafeInteger(rank)||rank<1||rank>10||!Object.hasOwn(row.profiles,String(rank)))return;
 const profile=row.profiles[String(rank)];
 if(row.castChoice===undefined)return choice===undefined&&Array.isArray(profile)&&profile.length?profile:undefined;
 const options=primitiveProgramChoices(row,rank);
 if(!options||typeof choice!=='string'||!options.some(x=>x.key===choice))return;
 return profile.alternatives[choice];
}
export function primitiveRankTargetMaximum(row,rank){
 if(!object(row)||!Number.isSafeInteger(rank)||rank<1||rank>10||row.targetRanks===undefined)return;
 const base=row.cantrip===true&&row.baseRank===0?1:row.baseRank;
 if(!object(row.targetRanks)||!Number.isSafeInteger(base)||base<1||base>10||
    Object.keys(row.targetRanks).length!==11-base)return;
 let prior=0;
 for(let r=base;r<=10;r++){
  if(!Object.hasOwn(row.targetRanks,String(r)))return;
  const max=row.targetRanks[String(r)];
  if(!Number.isSafeInteger(max)||max<1||max>10||max<prior)return;
  prior=max;
 }
 return rank>=base?row.targetRanks[String(rank)]:undefined;
}
/** @param {{rangeFt:number;farther?:{rank:number;rangeFt:number}}} row @param {number} rank */
export const deliveryRangeFt=(row,rank)=>row.farther&&rank>=row.farther.rank?row.farther.rangeFt:row.rangeFt;
