// Diagnostic normalization of two pinned Foundry packet layouts. Reuse native
// damage formulas, type aliases, critical scaling, IWR and persistent tick.
// No new damage executor; no inferred recipient, outcome or lifecycle authority.
import {isReviewedAmountFormula,rollReviewedFormula} from '../src/lib/rules/integration/reviewedPrimitiveValues.ts';
import {canonicalDamageType} from '../src/lib/damagePackets.ts';
import {mitigateDamage,scaleStrikeComponents} from '../src/lib/rules/resolution/damage.ts';
import {mergePersistentCondition,planPersistentDamageBatch} from '../src/lib/rules/integration/persistentDamage.ts';
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const types=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','untyped']);
const fail=(code,message)=>({ok:false,code,message});
export function normalizeDamagePacket(raw,sourceType){
 if(!object(raw))return fail('packet-not-object','Expected a structured damage packet');
 const legacy=Object.hasOwn(raw,'damage')||Object.hasOwn(raw,'damageType');
 const allowed=legacy?['damage','damageType','category']:['formula','type','category','applyMod','kinds','materials'];
 if(legacy&&sourceType!=='melee')return fail('legacy-packet-owner','Legacy damageRolls layout requires a melee source');
 const unknown=Object.keys(raw).filter(k=>!allowed.includes(k)).sort();
 if(unknown.length)return fail('packet-fields:'+unknown.join(','),'Additional packet fields require explicit semantics');
 const formula=legacy?raw.damage:raw.formula;
 const sourceDamageType=legacy?raw.damageType:raw.type;
 if(!isReviewedAmountFormula(formula))return fail('packet-formula','Native bounded additive amount parser rejected formula');
 if(typeof sourceDamageType!=='string'||!types.has(canonicalDamageType(sourceDamageType)))return fail('packet-type','Unknown or conditional damage type');
 const type=canonicalDamageType(sourceDamageType),category=raw.category??'normal';
 if(!['normal','precision','persistent','splash'].includes(category))return fail('packet-category','Unknown damage category');
 if(!legacy){
  if(raw.applyMod!==false)return fail('packet-attribute-binding','Attribute contribution needs authoritative origin statistic');
  if(!Array.isArray(raw.kinds)||raw.kinds.length!==1||raw.kinds[0]!=='damage')return fail('packet-role-binding','Mixed, implicit or non-damage role requires owner policy');
  if(!Array.isArray(raw.materials)||raw.materials.length)return fail('packet-material-binding','Material source facts need exact ownership');
 }
 return {ok:true,packet:{formula,type,category,sourceDamageType,layout:legacy?'melee-damageRolls':'spell-damage'},requires:[
  'actual-source-and-recipient','outcome-and-shared-roll-policy',
  ...(category==='persistent'?['persistent-application-and-clock','critical-persistence-policy']:[]),
  ...(category==='splash'?['splash-neighbor-geometry','splash-effect-group']:[]),
  ...(['vitality','void'].includes(type)?['vitality-recipient-policy']:[])
 ]};
}
export function probeNormalizedPacket(raw,sourceType){
 const normalized=normalizeDamagePacket(raw,sourceType);
 if(!normalized.ok)return normalized;
 const p=normalized.packet,source='fixture:packet',roll=sides=>Math.min(2,sides);
 const amount=rollReviewedFormula(p.formula,roll);
 if(!Number.isSafeInteger(amount)||amount<0)return fail('packet-roll','Native amount was invalid');
 if(p.category==='persistent'){
  const condition={name:'Persistent Damage',sourceId:source,applicationId:'fixture:application',damageFormula:p.formula,damageType:p.type};
  const merged=mergePersistentCondition([],condition);
  const ticks=planPersistentDamageBatch(merged,roll);
  if(ticks.length!==1||ticks[0].rawDamage!==amount||ticks[0].type!==p.type||ticks[0].condition.sourceId!==source)
   return fail('packet-persistent-fixture','Native persistent registration or tick mismatch');
  return {...normalized,owner:'mergePersistentCondition/planPersistentDamageBatch',fixture:{amount,ticks:ticks.map(t=>({type:t.type,rawDamage:t.rawDamage}))}};
 }
 const component={source,type:p.type,category:p.category,amount};
 const base=mitigateDamage({components:[component]},{});
 const critical=scaleStrikeComponents([component],true)[0].amount;
 const immune=mitigateDamage({components:[component]},{immunities:[{id:'type',require:[p.type]}]});
 const resisted=mitigateDamage({components:[component]},{resistances:[{id:'type',require:[p.type],value:1}]});
 const precisionImmune=p.category==='precision'?mitigateDamage({components:[component]},{immunities:[{id:'precision',require:['precision']}]}).total:null;
 if(base.total!==amount||immune.total!==0||resisted.total!==Math.max(0,amount-1)||critical!==amount*(p.category==='splash'?1:2)||precisionImmune!==null&&precisionImmune!==0)
  return fail('packet-iwr-fixture','Native category scaling or mitigation mismatch');
 return {...normalized,owner:'rollReviewedFormula/scaleStrikeComponents/mitigateDamage',fixture:{amount,critical,immune:immune.total,resisted:resisted.total,precisionImmune}};
}
