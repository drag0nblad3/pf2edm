// Compact working catalog, NOT a second translator or a runtime authority.
// Use exact existing review keys and fingerprint-pinned canonical spell links.
// Source evidence remains in content.jsonl. Aliases retain instance ownership;
// even exact textual equivalence does not imply identical actor context.
import {consolidateBasicPacket} from './primitive-basic-packet-consolidation.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sorted=v=>[...new Set(v)].sort(cmp);
const isLow=row=>Number.isSafeInteger(row.priorityLevel)?row.priorityLevel<=(row.type==='spell'&&!row.parentId?3:6):Number.isSafeInteger(row.level)&&row.level<=(row.type==='spell'&&!row.parentId?3:6);
const canonicalLink=row=>{
 const l=row.profileSource;
 return row.parentId&&row.type==='spell'&&l&&['profile-review-link','rank-profile-review-link'].includes(l.status)&&
  l.fieldEvidence?.sourceFingerprint===l.sourceFingerprint&&Array.isArray(l.differingFields)&&!l.differingFields.length&&l.targetId&&l.sourceFingerprint&&/^[a-f0-9]{64}$/.test(l.documentFingerprint??'')?l:null;
};
const presentation=r=>r.supplement?.coverage==='presentation-source-declaration';
const member=row=>({id:row.id,parentId:row.parentId??null,rootId:row.rootId??row.id,sourceFingerprint:row.sourceFingerprint,reviewKey:row.reviewKey??row.id,priorityLevel:row.priorityLevel??row.level??null,low:isLow(row)});
const clausesOf=s=>[...(s.clauses??[]),...Object.values(s.branches??{}).flat()];
function compactLayer(l){
 const segments=l.segments.map(s=>{
  const clause=c=>({clauseKey:c.clauseKey,index:c.index,start:c.start,end:c.end,family:c.family,sourceLayer:c.sourceLayer,steps:c.steps,...(c.parserComparison?{parserComparison:c.parserComparison}:{})});
  return {kind:s.kind,section:s.section,heightened:s.heightened,list:s.list,...(s.separatorBefore?{separatorBefore:true}:{}),
   clauses:(s.clauses??[]).map(clause),branches:Object.fromEntries(Object.entries(s.branches??{}).map(([d,cs])=>[d,cs.map(clause)])),
   unresolved:(s.unresolved??[]).map(u=>({clauseKey:u.clauseKey,index:u.index,start:u.start,end:u.end,degree:u.degree,kind:u.kind,fragmentCount:u.fragmentCount})),
   ...(s.kind==='outcomes'?{explicitDegrees:s.explicitDegrees,coveredDegrees:s.coveredDegrees,missingDegrees:s.missingDegrees,checkBinding:s.checkBinding}:{})};
 });
 return {sourceLayer:l.sourceLayer,localizationKey:l.localizationKey,layerKey:l.key,segments};
}
function definition(row,rankComponents){
 const cr=row.compositionReview??{},rules=row.structuredRuleReview??[],ops=row.operations??[];
 // Rank profiles are derivation checks, never another sequence of effects.
 // Retain exact raw patch semantics (including unknowns) and the existing
 // materializer's source-corroborated scaling relationships.
 const rank=row.rankSource?{baseRank:row.level,heightening:row.rankSource.rawHeightening,overlays:row.rankSource.rawOverlays,
  layers:row.rankSource.layers.map(({kind,key,fingerprint,fields,unknownFields})=>({kind,key,fingerprint,fields,unknownFields})),
  corroborated:rankComponents.filter(c=>c.status==='source-corroborated').map(({clauseKey,start,end,selector,bindings,ranks,unboundPacketIds,overlayReviewRequired})=>({clauseKey,start,end,selector,bindings,verifiedRanks:ranks.map(r=>r.rank),unboundPacketIds,overlayReviewRequired})),
  unresolved:rankComponents.filter(c=>c.status!=='source-corroborated').map(({clauseKey,reason})=>({clauseKey,reason}))}:null;
 // Structured rule occurrence and its raw declaration are the same evidence;
 // references, source fields and profile snapshots do not become effects.
 // Unresolved prose remains scoped work. No semantic equality from names
 // or identical-looking steps in different branches/sections.
 let fields=ops.filter(o=>o.status!=='hypothesis'&&!/^system\.rules\.\d+$/.test(o.evidence??'')&&!String(o.evidence??'').startsWith('description.')&&!['system.heightening','system.overlays'].includes(o.evidence));
 const structured=rules.filter(r=>r.status!=='disabled'&&!presentation(r)).map(r=>({id:r.id,index:r.index,key:r.key,rawFingerprint:r.sourceFingerprint,status:r.status,review:r.review,supplement:r.supplement}));
 const layers=(cr.layers??[]).map(compactLayer);
 // The rank binder has already compared exact source spans and packet
 // identities against the original archive, then materialized all ranks.
 // A corroborated standalone base heightening clause is supporting evidence
 // for the scaling declaration, not a separate effect or review task.
 const spanKey=c=>JSON.stringify([c.clauseKey,c.start,c.end]);
 const rankSupport=new Set(rank?.corroborated.filter(c=>Number.isSafeInteger(c.start)&&Number.isSafeInteger(c.end)).map(spanKey)??[]);
 const rankCorroboration=[];
 for(const l of layers)if(l.sourceLayer==='base')for(const s of l.segments)if(s.heightened&&s.kind==='ordinary'&&!s.section&&!s.list){
  s.clauses=s.clauses.filter(c=>{
   if(!rankSupport.has(spanKey(c)))return true;
   rankCorroboration.push({clauseKey:c.clauseKey,start:c.start,end:c.end});return false;
  });
 }
 const basicPacket=consolidateBasicPacket(row,fields,layers);
 if(basicPacket)fields=fields.filter(f=>f!==basicPacket.save&&f!==basicPacket.packet);
 const dependencies=(row.sourceDependencies??[]).filter(r=>!r.disabled&&r.kind!=='source-origin').map(r=>({reference:r.reference,path:r.path,status:r.status,targetId:r.targetId,identity:r.identity}));
 const actionType=ops.find(o=>o.evidence==='system.actionType/actions/time')?.input?.actionType??null;
 const candidates=layers.flatMap(l=>l.segments).reduce((n,s)=>n+clausesOf(s).length,0),unresolved=layers.flatMap(l=>l.segments).reduce((n,s)=>n+s.unresolved.length,0);
 const profiles=row.profiles??[];
 const nontrivialFields=fields.filter(o=>!(o.evidence==='system.actionType/actions/time'&&o.input?.actionType==='passive'&&!o.input?.cost));
 const mechanical=!!(nontrivialFields.length||structured.length||candidates||unresolved||dependencies.length||row.strikeSource||rank||profiles.length||basicPacket);
 return {type:row.type,name:row.name,actionType,mechanical,fields,structured,layers,dependencies,rank,...(basicPacket?{basicPacket}:{}),
  ...(row.strikeSource?{strike:{...row.strikeSource,effects:[]}}:{}),
  rankCorroboration,
  profileChecks:{total:profiles.length,materialized:profiles.filter(p=>p.status==='structured-candidate').length,blocked:profiles.filter(p=>p.status==='blocked').map(p=>({rank:p.rank,overlayId:p.overlayId,blockers:p.blockers}))},
  candidateClauses:candidates,unresolvedSpans:unresolved,requirements:sorted(row.requirements??[]),
  // These are review blockers, not executable missing algorithms.
  blockers:sorted((row.blockers??[]).filter(b=>!['complete-prose-review','source-and-runtime-review-required','no-translated-mechanics'].includes(b)&&!(b==='source-dependency-binding-review'&&!dependencies.length))),
  gaps:sorted((cr.gaps??[]).filter(b=>b!=='source-and-runtime-authority-review')),
  arbitrationRequired:(cr.gaps??[]).includes('cross-source-effect-arbitration'),executable:false,verified:false};
}
export function makeMechanicalCatalog(registry=[]){
 const capabilities=new Map(registry.map(c=>[c.id,c]));
 const groups=new Map(),records=new Map(),links=[],stats={records:0,evidenceRows:0,descriptiveOrStructural:0,disabledOrPresentation:0,materializedProfileRows:0,rankScalingBindings:0,basicPacketDefinitions:0,corroboratedBasicPacketProse:0,exactAliasRecords:0,canonicalSpellAliases:0,contextualStrikeRecords:0};
 function add(row,rankComponents=[]){
  if(records.has(row.id))throw Error('Duplicate mechanical catalog record '+row.id);
  const a=member(row);stats.records++;
  const evidence=row.compositionReview?.entryEvidence?.evidence??[];
  stats.evidenceRows+=evidence.length;
  stats.descriptiveOrStructural+=evidence.filter(e=>e.lane==='prose'&&['descriptive','structural'].includes(e.status)).length;
  stats.disabledOrPresentation+=evidence.filter(e=>e.status==='disabled').length+(row.structuredRuleReview??[]).filter(r=>r.status!=='disabled'&&presentation(r)).length;
  stats.materializedProfileRows+=(row.profiles??[]).length;
  // A Strike's exact source text can match another NPC's, while the sibling
  // attack-effect links differ. Keep those instance-specific edges in alias.
  if(row.strikeSource?.effects?.length){a.strikeEffects=row.strikeSource.effects;stats.contextualStrikeRecords++;}
  const link=canonicalLink(row);
  // Differing instances remain their own definitions but expose exact
  // field-sharing evidence and delta boundaries for focused review.
  if(!link&&row.profileSource?.targetId&&row.profileSource.documentFingerprint){
   const l=row.profileSource;
   a.sourceComparison={id:l.targetId,documentFingerprint:l.documentFingerprint,profileFingerprint:l.sourceFingerprint,status:l.status,
    matchedFields:l.fieldEvidence?.matched??[],changedFields:l.differingFields??[],requestedRank:l.requestedRank??null,instanceFields:l.instanceFields??{}};
  }
  if(link){a.canonical={id:link.targetId,documentFingerprint:link.documentFingerprint,profileFingerprint:link.sourceFingerprint,rank:link.requestedRank??null,instanceFields:link.instanceFields??{}};links.push(a);}
  const key=row.reviewKey??row.id;
  records.set(row.id,{key,alias:a,profileFingerprint:row.profileFingerprint??null});
  let g=groups.get(key);
  const preferred=!g||Boolean(g.representative.parentId)>Boolean(a.parentId)||
    Boolean(g.representative.parentId)===Boolean(a.parentId)&&cmp(a.id,g.representative.id)<0;
  if(!g){g={key,representative:a,aliases:[],definition:null};groups.set(key,g);}
  g.aliases.push(a);
  if(preferred) {g.representative=a;g.definition=definition(row,rankComponents);}
 }
 function finish(){
  // Resolve exact canonical source only after all records are seen. If a
  // canonical source is absent/stale, retain the original definition.
  const originalGroups=groups.size;
  let rejectedCanonicalLinks=0,alreadySharedCanonicalLinks=0;
  for(const a of links){
   const own=records.get(a.id),target=records.get(a.canonical.id);
   if(!target||target.alias.parentId||target.alias.sourceFingerprint!==a.canonical.documentFingerprint||target.profileFingerprint!==a.canonical.profileFingerprint){
    a.unresolvedCanonical={...a.canonical,reason:'missing-or-stale-canonical-source'};delete a.canonical;rejectedCanonicalLinks++;continue;
   }
   if(target.key===own.key){alreadySharedCanonicalLinks++;continue;}
   const from=groups.get(own.key),to=groups.get(target.key);
   // Only move this independently checked alias, not its entire review group.
   from.aliases=from.aliases.filter(x=>x.id!==a.id);to.aliases.push(a);stats.canonicalSpellAliases++;
  }
  const rows=[],seenAliases=new Set();const capabilityDemand=new Map();let lowDefinitions=0,mechanicalDefinitions=0,lowMechanicalDefinitions=0,unresolvedDefinitions=0,arbitrationDefinitions=0,proseFreeStructuredDefinitions=0;
  for(const g of groups.values()){
   if(!g.aliases.length)continue;
   g.aliases.sort((a,b)=>cmp(a.id,b.id));
   for(const a of g.aliases){if(seenAliases.has(a.id)||!records.has(a.id))throw Error('Invalid mechanical alias partition '+a.id);seenAliases.add(a.id);}
   if(records.get(g.representative.id)?.key!==g.key)throw Error('Invalid mechanical representative '+g.representative.id);
   // A removed representative remains a valid exact review-key source of
   // definition text; do not make a different alias's fingerprint its own.
   const low=g.aliases.some(a=>a.low),d=g.definition;
   if(low)lowDefinitions++;
   if(d.mechanical){mechanicalDefinitions++;if(low)lowMechanicalDefinitions++;}
   if(d.unresolvedSpans)unresolvedDefinitions++;
   if(d.arbitrationRequired)arbitrationDefinitions++;
   if(!d.candidateClauses&&!d.unresolvedSpans&&d.structured.length)proseFreeStructuredDefinitions++;
   stats.rankScalingBindings+=d.rank?.corroborated.length??0;
   if(d.basicPacket){stats.basicPacketDefinitions++;stats.corroboratedBasicPacketProse+=d.basicPacket.provenance.corroboratingProse.length;}
   if(d.mechanical)for(const id of d.requirements){
    // Prose/identity review and source binding are not missing algorithms.
    // Use the existing capability inventory, never infer implementation
    // status from translator demand or whether a source has prose.
    if(id==='composition.prose-review'&&!d.unresolvedSpans&&!d.rank?.unresolved.length)continue;
    const stage=capabilities.get(id)?.stage??'unknown';
    const count=capabilityDemand.get(id)??{id,stage,definitions:0,lowDefinitions:0};
    count.definitions++;if(low)count.lowDefinitions++;capabilityDemand.set(id,count);
   }
   rows.push({...g,low});
  }
  if(seenAliases.size!==records.size)throw Error('Mechanical catalog lost source aliases');
  rows.sort((a,b)=>cmp(a.key,b.key));
  stats.exactAliasRecords=stats.records-originalGroups;
  stats.canonicalGroupsEliminated=originalGroups-rows.length;
  stats.totalAliasRecords=stats.records-rows.length;
  const demand=[...capabilityDemand.values()].sort((a,b)=>b.lowDefinitions-a.lowDefinitions||b.definitions-a.definitions||cmp(a.id,b.id));
  const capabilityStages={};for(const c of demand)capabilityStages[c.stage]=(capabilityStages[c.stage]??0)+1;
  return {definitions:rows,summary:{schemaVersion:1,scope:'Canonical review definitions; provenance retained, no executable certification or automatic cross-lane ownership',...stats,rejectedCanonicalLinks,alreadySharedCanonicalLinks,uniqueDefinitions:rows.length,lowDefinitions,mechanicalDefinitions,lowMechanicalDefinitions,unresolvedDefinitions,arbitrationDefinitions,proseFreeStructuredDefinitions,capabilityStages,capabilityDemand:demand}};
 }
 return {add,finish};
}
