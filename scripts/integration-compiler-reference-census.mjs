// Independently enumerate the archived reference fields; do not import the compiler's walker.
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
/** The pinned Foundry pack conversion also visits several non-rule fields.
 * These are separate coverage opportunities, not missing declared rule edges.
 * The checker retains paths/IDs only; no prose is emitted. */
export function additionalReferencePaths(record){
 const result=[],s=record.system??{};
 const add=(at,value,kind)=>{if(typeof value==='string'&&value.startsWith('Compendium.'))result.push({sourceId:record.id,path:at,reference:value,kind});};
 if(record.type==='feat'&&Array.isArray(s.subfeatures?.suppressedFeatures))
  s.subfeatures.suppressedFeatures.forEach((value,i)=>add(['system','subfeatures','suppressedFeatures',i],value,'suppressed-feature'));
 if(['feat','action'].includes(record.type)&&s.selfEffect)
  add(['system','selfEffect','uuid'],s.selfEffect.uuid,'self-effect');
 if(['ancestry','background','class','kit'].includes(record.type)&&object(s.items)){
  for(const [k,item] of Object.entries(s.items)){
   // Top-level root class/ancestry/background progression is already audited.
   if(record.type==='kit'||record.parentId)add(['system','items',k,'uuid'],item?.uuid,'additional-progression');
   if(object(item?.items))for(const [j,sub] of Object.entries(item.items))add(['system','items',k,'items',j,'uuid'],sub?.uuid,'nested-progression');
  }
 }
 if(record.type==='deity'&&object(s.spells))
  for(const [k,value] of Object.entries(s.spells))add(['system','spells',k],value,'deity-spell');
 return result;
}

export function ruleReferencePaths(raw,{identityMode=true}={}){
 if(!object(raw)||raw.ignored===true)return [];
 const result=[];
 const add=(path,reference,kind)=>result.push({path,reference,kind});
 function visit(value,path){
  if(Array.isArray(value)){for(const [i,child] of value.entries())visit(child,[...path,i]);return;}
  if(identityMode&&typeof value==='string'&&value.startsWith('Compendium.')){
   add(path,value,raw.key==='ChoiceSet'&&path[0]==='choices'?'choice':'reference');return;
  }
  if(!object(value))return;
  for(const [field,child] of Object.entries(value)){
   const at=[...path,field];
   if(['uuid','itemUuid','itemUUID','effectUuid'].includes(field)){
    let kind='reference';
    if(raw.key==='Aura')kind='aura';
    else if(path.length===0){
     if(field==='uuid'&&raw.key==='GrantItem')kind='grant';
     if(field==='uuid'&&raw.key==='EphemeralEffect')kind='ephemeral-effect';
     if(field==='itemUUID'&&raw.key==='SpecialResource')kind='resource-item';
    }
    add(at,child,kind);
   }else if(raw.key==='ChoiceSet'&&field==='value'&&typeof child==='string'&&child.startsWith('Compendium.'))add(at,child,'choice');
   else visit(child,at);
  }
 }
 visit(raw,[]);
 if(raw.key==='GrantItem'&&!Object.hasOwn(raw,'uuid'))add(['uuid'],undefined,'grant');
 if(!identityMode&&raw.key==='ChoiceSet'&&Array.isArray(raw.choices))
  raw.choices.forEach((x,i)=>{if(typeof x==='string'&&x.startsWith('Compendium.'))add(['choices',i],x,'choice');});
 return result;
}
