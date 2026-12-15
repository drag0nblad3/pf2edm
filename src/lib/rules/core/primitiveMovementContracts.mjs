const exact=(i,keys)=>i!==null&&typeof i==='object'&&!Array.isArray(i)&&Object.keys(i).length===keys.length&&keys.every(k=>Object.hasOwn(i,k));
const fail=()=>({code:'unsupported-input',message:'Expected bounded radial displacement or reviewed source-owned route'});
export const movementContracts={
 'movement.forced':i=>{
  if(exact(i,['recipient','direction','feet'])&&i.recipient==='recipient'&&['away','toward'].includes(i.direction)&&Number.isSafeInteger(i.feet)&&i.feet>=5&&i.feet<=60&&i.feet%5===0)
   return {scope:'target',operation:'movement.forced',data:{recipient:i.recipient,direction:i.direction,feet:i.feet},requires:['forced-movement-authority','geometry','owning-application']};
  if(exact(i,['recipient','direction','feet','vector'])&&i.recipient==='recipient'&&i.direction==='away'&&Number.isSafeInteger(i.feet)&&i.feet>=5&&i.feet<=60&&i.feet%5===0&&Array.isArray(i.vector)&&i.vector.length===2&&i.vector.every(n=>[-1,0,1].includes(n))&&i.vector.some(n=>n!==0))
   return {scope:'target',operation:'movement.forced',data:i,requires:['forced-movement-authority','geometry','owning-application','direction-authority']};
  if(exact(i,['recipient','pathBinding','endpoint'])&&i.recipient==='recipient'&&i.pathBinding==='source-reviewed-route'&&typeof i.endpoint==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(i.endpoint))
   return {scope:'target',operation:'movement.forced',data:i,requires:['forced-movement-authority','geometry','owning-application','source-route-authority','ground-consequence-authority']};
  return fail();
 },
};
