// Shared damage lowering contracts: grouped packets and a prior action-wide roll.
// The runtime settles both through the same native damage handler.
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,required,optional=[])=>record(x)&&required.every(k=>Object.hasOwn(x,k))&&Object.keys(x).every(k=>required.includes(k)||optional.includes(k));
const text=x=>typeof x==='string'&&x.trim().length>0;
const problem=(code,message)=>({code,message});
const formula=x=>typeof x==='string'&&/^(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)(?:[+-][0-9]{1,4})?|[0-9]{1,4})$/.test(x);
const damageTypes=['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','positive','negative'];
export const groupedDamage=i=>{
 const packet=p=>exact(p,['formula','type'])&&formula(p.formula)&&damageTypes.includes(p.type);
 const persistent=p=>packet(p)||exact(p,['formula','type','persistentMultiplier'])&&formula(p.formula)&&damageTypes.includes(p.type)&&p.persistentMultiplier===.5;
 if(!exact(i,['recipient','packets','multiplier','rounding'],['persistent','repeat','lifetimeBinding'])||i.recipient!=='recipient'||!Array.isArray(i.packets)||(!i.packets.length&&(!Array.isArray(i.persistent)||!i.persistent.length||i.multiplier!==1))||i.packets.length>8||!i.packets.every(packet)||![0.5,1,2].includes(i.multiplier)||!['whole-roll','per-type'].includes(i.rounding)||
  i.repeat!==undefined&&(i.repeat!=='allocated-units'||i.packets.length!==1||i.multiplier!==1||i.persistent?.length)||
  i.persistent!==undefined&&(!Array.isArray(i.persistent)||i.persistent.length>8||!i.persistent.every(persistent)||new Set(i.persistent.map(p=>p.type)).size!==i.persistent.length))return problem('unsupported-input','Expected explicit grouped damage and independently scaled persistent packets');
 const link=i.lifetimeBinding;
 if(link!==undefined&&(!exact(link,['kind','conditionId','name'])||link.kind!=='prior-condition'||!text(link.conditionId)||!text(link.name)||!i.persistent?.length||i.repeat!==undefined))return problem('unsupported-input','Expected exact prior condition grant');
 return {scope:'target',operation:'damage.apply',data:{recipient:i.recipient,packets:i.packets,multiplier:i.multiplier,rounding:i.rounding,persistent:i.persistent??[],...(i.repeat?{repeat:i.repeat}:{}),...(link?{lifetimeBinding:link}:{})},requires:['damage-policy','roll-identity','grouped-packet-policy','owning-application',...(link?['prior-condition-ownership']:[])],...(link?{input:{kind:'condition-grant',explicit:true}}:{}),output:{kind:'damage-amount',aliases:[]}};
};

export function sharedDamage(i){
 const packet=p=>exact(p,['formula','type'])&&formula(p.formula)&&damageTypes.includes(p.type);
 if(!exact(i,['recipient','type','multiplier','valueBinding'],['persistent'])||i.recipient!=='recipient'||!damageTypes.includes(i.type)||![.5,1,2].includes(i.multiplier)||i.valueBinding!=='prior-shared-roll'||i.persistent!==undefined&&(!Array.isArray(i.persistent)||!i.persistent.length||i.persistent.length>8||!i.persistent.every(packet)||new Set(i.persistent.map(p=>p.type)).size!==i.persistent.length))return problem('unsupported-input','Expected shared amount and explicit persistent packets');
 return {scope:'target',operation:'damage.apply',data:{recipient:i.recipient,type:i.type,multiplier:i.multiplier,valueOutput:'rolled-amount',...(i.persistent?{persistent:i.persistent}:{})},requires:['damage-policy','shared-roll-policy'],input:{kind:'shared-amount',explicit:true}};
}
