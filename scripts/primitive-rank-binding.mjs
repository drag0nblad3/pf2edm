// Offline evidence bridge. Reuse the Foundry materializer and formula
// scaler; never interpret rank expressions in the live rules engine.
import {createHash} from 'node:crypto';
import {materializeSourceRank,scaleLiteralFormula} from './foundry-spell-compiler.mjs';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const rankSelector=h=>{
 const m=/^Heightened \(\+([1-9]|10)\)$/.exec(h);
 if(m)return {kind:'interval',value:Number(m[1])};
 const fixed=/^Heightened \(([1-9]|10)(?:st|nd|rd|th)\)$/.exec(h);
 if(fixed)return {kind:'fixed',value:Number(fixed[1])};
};
const kindOf=d=>{
 if(!obj(d)||d.applyMod===true||!Array.isArray(d.materials)||d.materials.length||!Array.isArray(d.kinds)||d.kinds.length!==1)return;
 if(d.kinds[0]==='healing'&&d.category==null)return 'healing';
 if(d.kinds[0]==='damage'&&d.category==null)return 'damage';
 if(d.kinds[0]==='damage'&&d.category==='persistent')return 'persistent';
};
const comparableFormula=f=>scaleLiteralFormula(f);
function intervalBinding(source,decl,selector){
 const h=source.system.heightening,base=source.system.level?.value;
 if(selector.kind!=='interval'||h?.type!=='interval'||h.interval!==selector.value||!obj(h.damage)||!obj(source.system.damage)||!Number.isSafeInteger(base)||base<1||base+selector.value>10)return {reason:'interval-source-mismatch'};
 const changes=decl.type==='rank-packet-increments'?decl.data.changes.map(c=>({kind:c.packetBinding==='initial-damage-review'?'damage':'persistent',formula:c.formula})):
 [{kind:decl.data.statistic,formula:decl.data.formula}];
 const bindings=[];
 for(const change of changes){
  const expected=comparableFormula(change.formula);
  // Distinct packet identities, not type/name inference. Ambiguous equal
  // increments stay unbound; no blanket scaling of every damage packet.
  const matches=Object.entries(source.system.damage).filter(([id,d])=>kindOf(d)===change.kind&&Object.hasOwn(h.damage,id)&&expected!==undefined&&comparableFormula(h.damage[id])===expected);
  if(matches.length!==1)return {reason:matches.length?'ambiguous-packet-increment':'increment-not-corroborated'};
  const [id,packet]=matches[0];
  bindings.push({id,kind:change.kind,delta:change.formula,baseFormula:packet.formula});
 }
 if(new Set(bindings.map(b=>b.id)).size!==bindings.length)return {reason:'duplicate-packet-binding'};
 const ranks=[];
 try{
  for(let rank=base;rank<=10;rank++){
   const materialized=materializeSourceRank(source,rank);
   const packets=bindings.map(b=>{
    const p=materialized.damage.find(d=>d.id===b.id);
    const expected=scaleLiteralFormula(b.baseFormula,b.delta,Math.floor((rank-base)/selector.value));
    if(!expected||!p||p.formula!==expected||kindOf(p.source)!==b.kind)throw Error('rank-packet-mismatch');
    return {id:b.id,formula:p.formula,type:p.source.type,category:p.source.category??null};
   });
   ranks.push({rank,overlayId:null,packets});
  }
 }catch(e){return {reason:'materialization:'+e.message};}
 return {bindings,ranks,unboundPacketIds:Object.keys(h.damage).filter(id=>!bindings.some(b=>b.id===id))};
}
function fixedDuration(source,decl,selector){
 const base=source.system.level?.value,h=source.system.heightening;
 if(selector.kind!=='fixed'||h?.type!=='fixed'||!Number.isSafeInteger(base)||selector.value<=base)return {reason:'fixed-duration-source-mismatch'};
 const duration=decl.data.duration,unit=duration.unit.replace(/s$/,'');
 const wanted=duration.value+' '+unit+(duration.value===1?'':'s');
 if(h.levels?.[String(selector.value)]?.duration?.value!==wanted)return {reason:'duration-not-corroborated'};
 const ranks=[];
 try{
  for(let rank=selector.value;rank<=10;rank++){
   const {system}=materializeSourceRank(source,rank);
   if(system.duration?.value!==wanted)break; // later patch owns a different duration
   ranks.push({rank,overlayId:null,duration:system.duration});
  }
 }catch(e){return {reason:'materialization:'+e.message};}
 return ranks.length?{bindings:[{field:'duration',value:wanted}],ranks,unboundPacketIds:[]}:{reason:'duration-not-materialized'};
}
/** Source fingerprint and raw spans are checked against the actual archive
 * record. This is corroboration of a component, not independent approval
 * of a complete rank profile, overlay, or source's other clauses. */
export function bindRankCandidates(row,source){
 if(!row||!source||row.id!==source.id||row.sourceFingerprint!==hash(source)||row.type!=='spell'||row.parentId!==null)return [];
 const html=source.system.description?.value??'';
 const out=[];
 for(const c of row.prose??[]){
  if(c.status!=='candidate'||!c.scope?.heightened||c.scope.degree||c.scope.section||c.scope.list||c.scope.sourceLayer&&c.scope.sourceLayer!=='base'||c.partial||c.parserComparison?.status==='different-operations-review')continue;
  if(!Number.isSafeInteger(c.start)||!Number.isSafeInteger(c.end)||html.slice(c.start,c.end)!==c.raw)continue;
  const plan=compilePrimitiveSteps(c.steps);
  const relevant=(c.steps??[]).some(s=>s.primitive==='composition.rank-mode');
  if(!relevant)continue;
  const entry={id:row.id,name:row.name,sourceFingerprint:row.sourceFingerprint,clauseKey:c.clauseKey,start:c.start,end:c.end,scope:c.scope,raw:c.raw,executable:false,verified:false};
  const reject=reason=>out.push({...entry,status:'unbound',reason});
  if(plan.status!=='compiled-unbound'||plan.operations.length||plan.schedules.length||plan.declarations.length!==1){reject('rank-syntax');continue;}
  const d=plan.declarations[0];
  if(d.data.heading!==c.scope.heightened){reject('rank-heading-conflict');continue;}
  const selector=rankSelector(d.data.heading);
  if(!selector){reject('unsupported-rank-heading');continue;}
  const binding=d.type==='rank-increment'||d.type==='rank-packet-increments'?intervalBinding(source,d,selector):d.type==='rank-duration'?fixedDuration(source,d,selector):{reason:'unsupported-rank-declaration'};
  if(binding.reason){reject(binding.reason);continue;}
  out.push({...entry,status:'source-corroborated',declaration:d,selector,...binding,overlayReviewRequired:!!Object.keys(source.system.overlays??{}).length});
 }
 return out;
}
