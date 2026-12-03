// Independent shape-only assessment. Never execute or apply these candidates.
function isRecord(x){return x!==null&&typeof x==="object"&&!Array.isArray(x)}

function literalOption(x){return typeof x==="string"&&/^[a-z0-9][a-z0-9:_-]*$/.test(x)}

function predicateShape(value){
  if(value===undefined)return true;
  if(!Array.isArray(value))return false;
  function term(x,depth){
    if(depth>32)return false;
    if(literalOption(x))return true;
    if(!isRecord(x)||Object.keys(x).length!==1)return false;
    const [op,v]=Object.entries(x)[0];
    if(op==="not")return term(v,depth+1);
    return ["and","or","nor","nand"].includes(op)&&Array.isArray(v)&&v.length>0&&v.every(y=>term(y,depth+1));
  }
  return value.every(x=>term(x,0));
}

function classify(rule){
  if(!isRecord(rule)||typeof rule.key!=="string"||!rule.key)return {status:"malformed",reason:"invalid-rule"};
  if(rule.key!=="FlatModifier")return {status:"blocked",reason:"unsupported-key"};
  const allowed=new Set(["key","selector","type","value","predicate","label","slug"]);
  const unknown=Object.keys(rule).filter(x=>!allowed.has(x)).sort();
  if(unknown.length)return {status:"blocked",reason:"unreviewed-fields",fields:unknown};
  const selectors=Array.isArray(rule.selector)?rule.selector:[rule.selector];
  if(!selectors.length||!selectors.every(literalOption)||new Set(selectors).size!==selectors.length)return {status:"blocked",reason:"dynamic-or-invalid-selector"};
  if(!Number.isSafeInteger(rule.value))return {status:"blocked",reason:"dynamic-or-invalid-value"};
  const type=rule.type===undefined?"untyped":rule.type;
  if(!["untyped","circumstance","status","item"].includes(type))return {status:"blocked",reason:"unreviewed-modifier-type"};
  if(!predicateShape(rule.predicate))return {status:"blocked",reason:"unreviewed-predicate"};
  if(["label","slug"].some(x=>rule[x]!==undefined&&typeof rule[x]!=="string"))return {status:"blocked",reason:"invalid-metadata"};
  return {status:"candidate",modifier:{selectors:[...selectors],type,value:rule.value,predicate:JSON.parse(JSON.stringify(rule.predicate??[])),...(rule.label!==undefined?{label:rule.label}:{}),...(rule.slug!==undefined?{slug:rule.slug}:{})}};
}

function audit(snapshot){
  if(!isRecord(snapshot)||snapshot.upstream!=="foundryvtt/pf2e"||!Array.isArray(snapshot.records))throw Error("Invalid Foundry snapshot");
  const revision=snapshot.revision??snapshot.expectedRevision;
  if(typeof revision!=="string"||!/^[0-9a-f]{40}$/.test(revision))throw Error("Missing pinned revision");
  const counts={documents:0,rules:0,candidates:0,blocked:0,malformed:0,noRules:0,allCandidateDocuments:0,partialCandidateDocuments:0,blockedDocuments:0};
  const rows=[],ids=new Set(),keys=new Map(),reasons=new Map(),selectors=new Map();
  const inc=(map,k)=>map.set(k,(map.get(k)??0)+1);
  function visit(r){
    if(!isRecord(r)||typeof r.id!=="string"||!r.id||ids.has(r.id)||!isRecord(r.system))throw Error("Invalid or duplicate document: "+r?.id);
    ids.add(r.id);counts.documents++;
    const raw=r.system.rules;
    const list=raw===undefined?[]:Array.isArray(raw)?raw:[null];
    const elements=list.map((rule,index)=>{
      const result=classify(rule);counts.rules++;
      if(result.status==="candidate"){counts.candidates++;result.modifier.selectors.forEach(s=>inc(selectors,s));}
      else {counts[result.status]++;inc(reasons,result.reason);}
      inc(keys,isRecord(rule)&&typeof rule.key==="string"?rule.key:"(malformed)");
      return {index,key:isRecord(rule)?rule.key??null:null,...result};
    });
    const candidates=elements.filter(x=>x.status==="candidate").length;
    const status=!elements.length?"no-rules":candidates===elements.length?"all-candidate":candidates?"partial-candidate":"blocked";
    counts[{"no-rules":"noRules","all-candidate":"allCandidateDocuments","partial-candidate":"partialCandidateDocuments","blocked":"blockedDocuments"}[status]]++;
    const actionType=r.system.actionType?.value??null;
    rows.push({id:r.id,name:r.name??"",file:r.file??null,level:Number.isFinite(r.system.level?.value)?r.system.level.value:null,actionType,license:r.license??r.publication?.license??null,status,activationReview:actionType!=="passive"||r.type!=="feat",elements});
    if(r.items!==undefined){if(!Array.isArray(r.items))throw Error("Invalid items: "+r.id);r.items.forEach(visit);}
  }
  snapshot.records.forEach(visit);
  const sorted=m=>Object.fromEntries([...m].sort(([a],[b])=>a<b?-1:a>b?1:0));
  rows.sort((a,b)=>(a.level??Infinity)-(b.level??Infinity)|| (a.id<b.id?-1:a.id>b.id?1:0));
  return {schemaVersion:1,upstream:snapshot.upstream,revision,sourceRevisionVerified:false,scope:"shape-only; no runtime or RAW coverage claim",counts,keyCounts:sorted(keys),blockerCounts:sorted(reasons),candidateSelectorCounts:sorted(selectors),documents:rows};
}

export { predicateShape, classify, audit };
