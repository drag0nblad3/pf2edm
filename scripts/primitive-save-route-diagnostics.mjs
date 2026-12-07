// Diagnostic evidence only: do not treat field shape or a compiled clause
// as whole-source authority. Preserve independent source and runtime gaps.
const list=x=>Array.isArray(x)?x:[];
const text=x=>typeof x==='string'?x.trim():'';
const unique=xs=>[...new Set(xs)].sort();
export function saveRouteEvidence(raw,row,spell,plans,reviewedDirectRoute){
 if(raw?.id!==row.id||raw?.type!=='spell'||raw.parentId!==null)throw Error('Save route source identity mismatch');
 const s=raw.system??{},save=s.defense?.save,area=s.area,traits=list(s.traits?.value);
 const packets=Object.entries(s.damage??{}).map(([id,p])=>({id,formula:p.formula,type:p.type,category:p.category??null,applyMod:p.applyMod??null,kinds:list(p.kinds),materials:list(p.materials)}));
 const sourceFlags=[];
 if(!['1','2','3'].includes(text(s.time?.value)))sourceFlags.push('variable-or-noncombat-cost');
 if(s.duration?.sustained)sourceFlags.push('sustained-lifecycle');
 if(text(s.duration?.value))sourceFlags.push('explicit-duration');
 if(s.counteraction)sourceFlags.push('counteract');
 if(text(s.cost?.value))sourceFlags.push('material-cost');
 if(text(s.requirements))sourceFlags.push('requirements');
 if(list(s.rules).length)sourceFlags.push('structured-rule-elements');
 if(Object.keys(s.overlays??{}).length)sourceFlags.push('overlays');
 if(traits.includes('incapacitation'))sourceFlags.push('incapacitation');
 if(traits.includes('attack'))sourceFlags.push('attack-trait');
 if(save?.basic===false)sourceFlags.push('explicit-degree-table');
 if(packets.length===0)sourceFlags.push('no-structured-damage');
 if(packets.length>1)sourceFlags.push('multiple-packets');
 if(packets.some(p=>p.category||p.applyMod||p.materials.length||p.kinds.some(k=>k!=='damage')))sourceFlags.push('nonordinary-packet');
 if(area?.details)sourceFlags.push('area-details');
 if(area&&text(s.target?.value))sourceFlags.push('area-with-target-declaration');
 if(s.heightening?.area)sourceFlags.push('scaling-area');
 if(s.heightening?.type==='fixed')sourceFlags.push('fixed-rank-overrides');
 const runtimeFlags=[];
 if(spell.manualOnly)runtimeFlags.push('manual-only');
 if(!spell.saveType)runtimeFlags.push('missing-save-statistic');
 if(spell.isSpellAttack)runtimeFlags.push('attack-roll');
 if(!spell.saveOutcomes)runtimeFlags.push('missing-outcome-profile');
 if(![1,2,3].includes(spell.actions))runtimeFlags.push('variable-or-noncombat-cost');
 if(!['singleEnemy','multiEnemy','aoeBurst','aoeCone','aoeLine','emanation'].includes(spell.targetType))runtimeFlags.push('unsupported-target-kind:'+String(spell.targetType));
 if(spell.targetType==='multiEnemy'&&!spell.targetCount)runtimeFlags.push('missing-target-count');
 if(!(spell.rangeFt>0))runtimeFlags.push('missing-positive-range');
 if(spell.lightEffect||spell.summonSubtype||spell.healFormula)runtimeFlags.push('separate-effect-owner');
 if(!reviewedDirectRoute&&(spell.ruleStatus==='resolved'||['multiEnemy','aoeBurst','aoeCone','aoeLine','emanation'].includes(spell.targetType)))runtimeFlags.push('missing-exact-reviewed-admission');
 const operations=unique(plans.flatMap(p=>list(p.operations).map(o=>o.type)));
 const declarations=unique(plans.flatMap(p=>list(p.declarations).map(o=>o.type)));
 const compilerIssues=unique(plans.flatMap(p=>list(p.issues).map(i=>String(i.primitive??'unknown')+'/'+String(i.code))));
 return {sourceFlags:unique(sourceFlags),runtimeFlags:unique(runtimeFlags),operations,declarations,compilerIssues,
  source:{save:save??null,area:area??null,range:text(s.range?.value),target:text(s.target?.value),time:text(s.time?.value),duration:s.duration??null,packets,traits,heightening:s.heightening??null},
  unresolvedClauses:row.proseCoverage?.unresolvedClauses??null,
  productionActivated:false};
}
// Independent, overlapping demand buckets count each failed source once,
// not the number of clauses or repeated operation occurrences.
export function summarizeSaveRouteEvidence(rows){
 const buckets=new Map(),seen=new Set();
 let blocked=0,withEvidence=0;
 for(const row of rows){
  if(seen.has(row.id))throw Error('Duplicate gameplay sweep source '+row.id);
  seen.add(row.id);
  if(row.stage==='gateway-executed')continue;
  blocked++;
  if(!row.mechanicalEvidence)continue;
  withEvidence++;
  const e=row.mechanicalEvidence;
  const keys=unique([...e.sourceFlags.map(x=>'source:'+x),...e.runtimeFlags.map(x=>'runtime:'+x),...e.operations.map(x=>'operation:'+x),...e.declarations.map(x=>'declaration:'+x),...e.compilerIssues.map(x=>'compiler:'+x),...(e.unresolvedClauses>0?['source:unresolved-prose']:[])]);
  for(const key of keys){
   const b=buckets.get(key)??{key,sources:0,byStage:{},examples:[]};
   b.sources++;b.byStage[row.stage]=(b.byStage[row.stage]??0)+1;
   if(b.examples.length<8)b.examples.push({id:row.id,name:row.name,rank:row.rank});
   buckets.set(key,b);
  }
 }
 return {blocked,withEvidence,withoutEvidence:blocked-withEvidence,buckets:[...buckets.values()].sort((a,b)=>b.sources-a.sources||a.key.localeCompare(b.key))};
}
