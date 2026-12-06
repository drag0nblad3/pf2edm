// Review-only source declarations: preserve unsupported patch syntax rather
// than weakening the executable spell compiler or applying Foundry patches.
import {createHash} from 'node:crypto';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const own=(x,k)=>Object.hasOwn(x??{},k);
const sorted=x=>[...new Set(x)].sort(cmp);
const referenceFields=new Set(['uuid','itemUuid','effectUuid']);
const requirementByField={description:['composition.prose-review'],area:['target.area'],range:['target.reach'],target:['composition.target-eligibility'],time:['resource.cost'],duration:['effect.duration'],damage:['damage.combat-application','composition.value-binding'],defense:['check.roll','check.dc','check.degree'],rules:['composition.instance-state'],heightening:['composition.rank-mode'],traits:['composition.predicate'],cost:['resource.cost'],requirements:['composition.predicate']};
export function rankSourceDeclarations(record){
 if(record.type!=='spell')return null;
 const system=record.system??{},h=system.heightening,o=system.overlays;
 if(h==null&&o==null)return null;
 const layers=[],requirements=new Set(['composition.rank-mode']),blockers=new Set();
 const add=(kind,key,raw,patch)=>{
  const fields=obj(patch)?Object.keys(patch).sort(cmp):[];
  for(const field of fields)for(const id of requirementByField[field]??[])requirements.add(id);
  const unknownFields=fields.filter(f=>!own(requirementByField,f));
  if(unknownFields.length)blockers.add('rank-patch-fields-review');
  const html=typeof patch?.description?.value==='string'?patch.description.value:null;
  layers.push({kind,key,raw,fingerprint:hash(raw),fields,unknownFields,html,status:'unapplied-source-declaration'});
 };
 if(h!=null){
  if(h.type==='fixed'&&obj(h.levels)){
   for(const key of Object.keys(h.levels).sort((a,b)=>Number(a)-Number(b)||cmp(a,b)))add('fixed-rank',key,h.levels[key],h.levels[key]);
  }else if(h.type==='interval'){
   add('interval-heightening',String(h.interval??''),h,null);
   if(h.damage!=null){requirements.add('damage.combat-application');requirements.add('composition.value-binding');}
   if(h.area)requirements.add('target.area');
  }else{add('unknown-heightening','raw',h,null);blockers.add('rank-unknown-heightening');}
 }
 if(o!=null){
  if(obj(o))for(const key of Object.keys(o).sort(cmp)){
   const raw=o[key];
   add('overlay',key,raw,raw?.system);
   if(raw?.overlayType!=='override')blockers.add('rank-overlay-type-review');
  }
  else{add('unknown-overlays','raw',o,null);blockers.add('rank-overlay-shape-review');}
 }
 if(!layers.length)return null;
 return {status:'review-required',layers,requirements:sorted(requirements),blockers:sorted([...blockers,'rank-layer-order-and-binding-review']),rawHeightening:h??null,rawOverlays:o??null};
}
// Distinguish actual source references from guessed effect application.
// Preserve disabled rule references as source history, not active dependencies.
export function sourceReferences(record,resolveRef){
 const out=[];
 const add=(reference,path,kind,disabled=false,upstreamNameField=false)=>{
  const resolution=resolveRef(reference);
  out.push({reference,path,kind,disabled,upstreamNameField,...resolution});
 };
 function walk(value,path,disabled){
  if(typeof value==='string'){
   for(const m of value.matchAll(/@UUID\[([^\]]+)\]/g))add(m[1],[...path,m.index],'inline-uuid',disabled,true);
   return;
  }
  if(Array.isArray(value)){value.forEach((v,i)=>walk(v,[...path,i],disabled));return;}
  if(!obj(value))return;
  const off=disabled||value.ignored===true;
  for(const [key,child] of Object.entries(value)){
   if(referenceFields.has(key)&&typeof child==='string'){
    const ruleField=path[0]==='system'&&path[1]==='rules';
    const selfEffect=path.length===2&&path[0]==='system'&&path[1]==='selfEffect'&&['action','feat'].includes(record.type)&&key==='uuid';
    add(child,[...path,key],'structured-reference',off,ruleField||selfEffect);
   }
   else walk(child,[...path,key],off);
  }
 }
 walk(record.system??{},['system'],false);
 if(typeof record.sourceIdReference==='string'&&record.sourceIdReference)add(record.sourceIdReference,['sourceIdReference'],'source-origin');
 return out;
}
export function makeDependencyIndex(){
 const byTarget=new Map(),byStatus={},identityCounts={},kindCounts={},edges=[];
 return {
  add(row,refs,low){
   for(const ref of refs){
    const e={sourceId:row.id,reviewKey:row.reviewKey,low,...ref};
    edges.push(e);
    const status=ref.disabled?'disabled-source-reference':ref.status;
    byStatus[status]=(byStatus[status]??0)+1;
    const identity=ref.disabled?'disabled-source-reference':ref.identity?.disposition??(ref.status==='exact-source'?'exact-id':ref.status==='name-review'?'unique-name-candidate':'unresolved');
    identityCounts[identity]=(identityCounts[identity]??0)+1;kindCounts[ref.kind]=(kindCounts[ref.kind]??0)+1;
    if(ref.disabled||!ref.targetId)continue;
    if(!byTarget.has(ref.targetId))byTarget.set(ref.targetId,{targetId:ref.targetId,exact:new Set(),nameReview:new Set(),lowGroups:new Set(),groups:new Set(),occurrences:0});
    const d=byTarget.get(ref.targetId);d.occurrences++;d.groups.add(row.reviewKey);
    if(low)d.lowGroups.add(row.reviewKey);
    (ref.status==='exact-source'?d.exact:d.nameReview).add(row.id);
   }
  },
  finish(selected){
   const targets=[...byTarget.values()].map(d=>({targetId:d.targetId,selected:selected.has(d.targetId),exactSources:d.exact.size,nameReviewSources:d.nameReview.size,groups:d.groups.size,lowGroups:d.lowGroups.size,occurrences:d.occurrences})).sort((a,b)=>b.lowGroups-a.lowGroups||b.groups-a.groups||cmp(a.targetId,b.targetId));
   return {edges,targets,summary:{occurrences:edges.length,statuses:byStatus,identities:identityCounts,kinds:kindCounts,targets:targets.length,targetsOutsideSelected:targets.filter(t=>!t.selected).length}};
  }
 };
}
