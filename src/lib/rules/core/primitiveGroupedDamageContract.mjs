// Bounded grouped damage contract.
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,required,optional=[])=>record(x)&&required.every(k=>Object.hasOwn(x,k))&&Object.keys(x).every(k=>required.includes(k)||optional.includes(k));
const formula=x=>typeof x==='string'&&/^(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)(?:[+-][0-9]{1,4})?|[0-9]{1,4})$/.test(x);
const damageTypes=['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','positive','negative'];
const text=x=>typeof x==='string'&&x.trim().length>0;
const problem=(code,message)=>({code,message});
export const groupedDamage=i=>{
 const packet=p=>exact(p,['formula','type'])&&formula(p.formula)&&damageTypes.includes(p.type);
 const immediate=p=>packet(p)||exact(p,['formula','type','recipientTrait'])&&formula(p.formula)&&damageTypes.includes(p.type)&&['holy','unholy','plant','wood','undead','living'].includes(p.recipientTrait);
 const speed=v=>Number.isSafeInteger(v)&&v<0&&v>=-30&&v%5===0;
 const persistent=p=>packet(p)||exact(p,['formula','type','persistentMultiplier'])&&formula(p.formula)&&damageTypes.includes(p.type)&&[.5,2].includes(p.persistentMultiplier)||exact(p,['formula','type','speedPenaltyFt'])&&formula(p.formula)&&damageTypes.includes(p.type)&&speed(p.speedPenaltyFt)||exact(p,['formula','type','when'])&&formula(p.formula)&&damageTypes.includes(p.type)&&p.when==='already-dealt-damage';
 if(!exact(i,['recipient','packets','multiplier','rounding'],['persistent','repeat','lifetimeBinding','materials','unscaled','bypass'])||i.recipient!=='recipient'||!Array.isArray(i.packets)||(!i.packets.length&&(!Array.isArray(i.persistent)||!i.persistent.length||i.multiplier!==1))||i.packets.length>8||!i.packets.every(immediate)||i.packets.some(p=>p.recipientTrait!==undefined)&&(!i.packets.some(packet)||i.repeat!==undefined)||![0.5,1,2].includes(i.multiplier)||!['whole-roll','per-type'].includes(i.rounding)||
  i.repeat!==undefined&&(i.repeat!=='allocated-units'||i.packets.length!==1||i.multiplier!==1||i.persistent?.length)||
  i.persistent!==undefined&&(!Array.isArray(i.persistent)||i.persistent.length>8||!i.persistent.every(persistent)||new Set(i.persistent.map(p=>p.type)).size!==i.persistent.length))return problem('unsupported-input','Expected explicit grouped damage and independently scaled persistent packets');
 if(i.materials!==undefined&&(!Array.isArray(i.materials)||i.materials.length!==1||i.materials[0]!=='silver'||i.packets.length!==1||!packet(i.packets[0])||i.persistent?.length||i.repeat!==undefined))return problem('unsupported-input','Expected one homogeneous reviewed silver damage packet');
 // Damage of the same hit that a critical hit does not double, such as splash.
 if(i.unscaled!==undefined&&(!Array.isArray(i.unscaled)||i.unscaled.length!==1||!exact(i.unscaled[0],['amount','type'])||!Number.isSafeInteger(i.unscaled[0].amount)||i.unscaled[0].amount<1||!i.packets.some(p=>p.type===i.unscaled[0].type)||i.repeat!==undefined))return problem('unsupported-input','Expected one undoubled amount of a dealt type');
 if(i.bypass!==undefined&&(!exact(i.bypass,['type','value'])||!damageTypes.includes(i.bypass.type)||!Number.isSafeInteger(i.bypass.value)||i.bypass.value<1||i.bypass.value>20))return problem('unsupported-input','Expected a bounded amount of ignored resistance');
 const link=i.lifetimeBinding;
 if(link!==undefined&&(!exact(link,['kind','conditionId','name'])||link.kind!=='prior-condition'||!text(link.conditionId)||!text(link.name)||!i.persistent?.length||i.repeat!==undefined))return problem('unsupported-input','Expected exact prior condition grant');
 return {scope:'target',operation:'damage.apply',data:{recipient:i.recipient,packets:i.packets,multiplier:i.multiplier,rounding:i.rounding,persistent:i.persistent??[],...(i.materials?{materials:i.materials}:{}),...(i.repeat?{repeat:i.repeat}:{}),...(i.unscaled?{unscaled:i.unscaled}:{}),...(i.bypass?{bypass:i.bypass}:{}),...(link?{lifetimeBinding:link}:{})},requires:['damage-policy','roll-identity','grouped-packet-policy','owning-application',...(link?['prior-condition-ownership']:[])],...(link?{input:{kind:'condition-grant',explicit:true}}:{}),output:{kind:'damage-amount',aliases:[]}};
};
