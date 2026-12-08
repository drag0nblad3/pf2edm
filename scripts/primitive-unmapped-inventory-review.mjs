// Independent source projections for inventory without a Strike profile.
// These facts describe hand occupancy, not new actions or item effects.
const own=(root,item)=>item.parentId===root.id&&item.id===root.id+'/item:'+item.sourceId;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function ordinaryShieldReview(root,item,physical,declared){
 const v=item.system??{},initialHands=v.equipped?.handsHeld,carryType=v.equipped?.carryType;
 const shield={itemId:item.sourceId,name:item.name,acBonus:v.acBonus,hardness:v.hardness,maxHp:v.hp?.max,currentHp:v.hp?.value,brokenThreshold:Math.floor(v.hp?.max/2),initialHands};
 const valid=own(root,item)&&v.quantity===1&&v.containerId===null&&!v.rules?.length&&!v.traits?.value?.length&&!v.traits?.integrated&&!v.material?.type&&!v.runes?.reinforcing&&!v.speedPenalty&&[v.acBonus,v.hardness,v.hp?.max,v.hp?.value].every(n=>Number.isSafeInteger(n)&&n>0)&&v.hp.value<=v.hp.max&&((carryType==='held'&&initialHands===1)||(carryType==='worn'&&initialHands===0))&&physical.filter(i=>i.type==='shield').length===1;
 const approved=valid&&same(shield,declared?.shield)&&declared?.physicalItems.some(i=>i.itemId===item.sourceId&&i.strikeId===null&&i.hands===1&&i.initialHands===initialHands);
 return {shield,approvedShield:!!approved};
}
export function stowedOnlyReview(root,item,matches,hands,declared){
 const v=item.system??{};
 const source={itemId:item.sourceId,name:item.name,quantity:v.quantity,hands};
 const valid=own(root,item)&&item.type==='weapon'&&matches.length===0&&[1,2].includes(hands)&&Number.isSafeInteger(v.quantity)&&v.quantity>0&&v.quantity<=100&&v.containerId===null&&v.equipped?.carryType==='worn'&&v.equipped.handsHeld===0;
 const approved=valid&&declared?.stowedOnly?.filter(s=>same(s,source)).length===1&&declared?.physicalItems.filter(s=>s.itemId===item.sourceId&&s.strikeId===null&&s.hands===hands&&s.initialHands===0).length===1;
 return approved?source:undefined;
}
/** This census is a handoff, never a grant of a runtime action. */
export function thrownInventoryReview(root,row,pairs,matchModes){
 const items=root.items??[],strike=items.find(i=>i.id===row.strikeId);
 if(!strike||!own(root,strike))throw Error('Missing recovered Strike source '+row.strikeId);
 const x=strike.system??{},physical=items.filter(i=>i.type==='weapon'||i.type==='shield'||i.system?.equipped?.carryType==='held');
 const matches=physical.filter(i=>i.type==='weapon'&&i.name===strike.name),item=matches[0],v=item?.system;
 const peers=items.filter(i=>i.type==='melee'&&i.name===strike.name),pair=pairs.find(p=>p.parentId===root.id&&p.thrown.id===strike.sourceId);
 const modes=item&&matchModes(root,item,peers,[],{allowStack:!!pair&&pair.quantity===v?.quantity&&pair.quantity>1});
 let reason;
 if(pair&&modes&&pair.itemId===item.sourceId&&same(pair.thrown,row.strike))reason=pair.quantity>1?'declared-stack':'declared-pair';
 else if(x.rules?.length||x.attackEffects?.value?.length||x.attackEffects?.custom||x.description?.value!==''||Object.keys(x.damageRolls??{}).length!==1)reason='compound-strike';
 else if(!matches.length)reason='no-exact-physical-item';
 else if(matches.length!==1)reason='ambiguous-physical-item';
 else if(v.quantity!==1)reason='stack';
 else if(v.containerId!==null||v.usage?.value!=='held-in-one-hand'||!((v.equipped?.carryType==='worn'&&v.equipped.handsHeld===0)||(v.equipped?.carryType==='held'&&v.equipped.handsHeld===1)))reason='grip-or-container';
 else if(peers.length===1)reason='single-thrown-mode';
 else if(peers.length!==2)reason='multiple-modes';
 else if(modes)reason='paired-single-item';
 else reason='mode-mechanics-mismatch';
 return {reason,itemIds:matches.map(i=>i.id),modeIds:peers.map(i=>i.id),physical:physical.map(i=>({itemId:i.id,name:i.name,type:i.type,quantity:i.system?.quantity,carryType:i.system?.equipped?.carryType,hands:i.system?.equipped?.handsHeld}))};
}
