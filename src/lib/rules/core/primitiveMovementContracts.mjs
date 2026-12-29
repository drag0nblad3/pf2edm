const exact=(i,keys)=>i!==null&&typeof i==='object'&&!Array.isArray(i)&&Object.keys(i).length===keys.length&&keys.every(k=>Object.hasOwn(i,k));
const unitVector=v=>Array.isArray(v)&&v.length===2&&v.every(x=>[-1,0,1].includes(x))&&(v[0]!==0||v[1]!==0);
const fail=()=>({code:'unsupported-input',message:'Expected bounded radial displacement or reviewed source-owned route'});
export const movementContracts={
 'movement.teleport':i=>exact(i,['recipient','rangeFt','visibility'])&&i.recipient==='recipient'&&Number.isSafeInteger(i.rangeFt)&&i.rangeFt>0&&i.rangeFt<=500&&i.visibility==='visible'?{scope:'target',operation:'movement.teleport',data:i,requires:['geometry','visible-destination','owning-application']}:fail(),
 'movement.forced':i=>{
  // Farther while the creature is moved through water.
  if(i&&typeof i==='object'&&Object.hasOwn(i,'waterFeet')){
   const {waterFeet,...land}=i,base=['away','chosen'].includes(land.direction)&&Number.isSafeInteger(waterFeet)&&waterFeet<=60&&waterFeet%5===0&&waterFeet>land.feet?movementContracts['movement.forced'](land):fail();
   return base.data?{...base,data:{...base.data,waterFeet}}:fail();
  }
  const feet=Number.isSafeInteger(i?.feet)&&i.feet>=5&&i.feet<=60&&i.feet%5===0;
  if(exact(i,['recipient','direction','feet'])&&i.recipient==='recipient'&&['away','toward'].includes(i.direction)&&feet)
   return {scope:'target',operation:'movement.forced',data:{recipient:i.recipient,direction:i.direction,feet:i.feet},requires:['forced-movement-authority','geometry','owning-application']};
  // Toward the center of the area the cast placed.
  if(exact(i,['recipient','direction','feet','center'])&&i.recipient==='recipient'&&i.direction==='toward'&&i.center===true&&feet)
   return {scope:'target',operation:'movement.forced',data:{recipient:i.recipient,direction:i.direction,feet:i.feet,center:true},requires:['forced-movement-authority','geometry','owning-application']};
  // A caster-chosen grid direction: one of the eight unit steps, pushed away along it.
  if(exact(i,['recipient','direction','feet','vector'])&&i.recipient==='recipient'&&i.direction==='away'&&feet&&unitVector(i.vector))
   return {scope:'target',operation:'movement.forced',data:{recipient:i.recipient,direction:i.direction,feet:i.feet,vector:[i.vector[0],i.vector[1]]},requires:['forced-movement-authority','geometry','owning-application']};
  // Unlowered caster choice: compiles for review, but the runtime binds only a lowered direction.
  if(exact(i,['recipient','direction','feet'])&&i.recipient==='recipient'&&i.direction==='chosen'&&feet)
   return {scope:'target',operation:'movement.forced',data:{recipient:i.recipient,direction:i.direction,feet:i.feet},requires:['forced-movement-authority','geometry','owning-application','cast-direction-choice']};
  if(exact(i,['recipient','pathBinding','endpoint'])&&i.recipient==='recipient'&&i.pathBinding==='source-reviewed-route'&&typeof i.endpoint==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(i.endpoint))
   return {scope:'target',operation:'movement.forced',data:i,requires:['forced-movement-authority','geometry','owning-application','source-route-authority','ground-consequence-authority']};
  return fail();
 },
};
