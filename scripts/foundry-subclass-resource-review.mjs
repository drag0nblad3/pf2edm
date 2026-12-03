// Review-only subclass and restricted resource source handoff.
// Exact core curriculum mappings are manually reviewed, not prose lowering.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const cf=x=>'class-features:'+x;
const sp=x=>'spells:'+x;
const cleric='classes:EizrWvUPMS67Pahd',wizard='classes:RwjIZzIxzPpUglnK';
const allowed=new Set(['exact-id','upstream-compiled-name','reviewed-name']);
const schoolPins={
 E4GZDMn4DYk6qSEV:[['TVKNbcgTee19PXZR','60sgbuMWN0268dB7'],['y6rAdMK6EFlV6U0t','gKKqvLohtrSJj3BM','aAbfKn8maGjJjk2W'],['9XHmC2JgTUIQ1CCm','Fr58LDSrbndgld9n'],['gPvtmKMRpg9I9D7H','sxQZ6yqTn0czJxVd']],
 L5FiuXsfW6Sa31gO:[['4gBIw4IDrSfFHik4','0zU8CPejjQFnhZFI'],['UKsIOWmMx4hSpafl','o4lRVTwSxnOOn5vl','Gb7SeieEvd0pL2Eh'],['f8SBoXiXQjlCKqly','CQb8HtQ1BPeZmu9h'],['yM3KTTSAIHhyuP14','KHnhPHL4x1AQHfbC']],
 YZ2XPmx1WHyWtM0g:[['Qw3fnUlaUbnn7ipC','OhD2Z6rIGGD5ocZA'],['jfVCuOpzC6mUrf6f','Rn2LkoSq1XhLsODV','lKcsmeOrgHtK4xQa'],['0qaqksrGGDj74HXE','Seaah9amXg70RKw2'],['mwPfoYfVGSMAaUec','IFuEzfmmWyNwVbhY']],
 ZBFICTkzUjE4BDGJ:[['MPxbKoR54gkYkqLO','uZK2BYzPnxUBnDjr'],['Q7QQ91vQtyi1Ux36','gfPjmG6Fe6D3MFjl','DYdvMZ8G2LiSLVWw'],['wzctak6BxOW8xvFV','2qGqa33E4GPUCbMV'],['RvBlSIJmxiqfCpR9','N1Z1oLPdBxaSgrEE']],
 ZpFCZnVzIfZLfNii:[['pwzdSlJgYqN7bs2w','mAMEt4FFbdqoRnkN'],['k34hDOfIIMAxNL4a','xqmHD8JIjak15lRk','9WGeBwIIbbUuWKq0'],['4GE2ZdODgIQtg51c','jwK43yKsHTkJQvQ9'],['GUeRTriJkMlMlVrk','AMEu5zzLN7uCX645']],
 wObrT6PytPdS5aUi:[['vLzFcIaSXs7YTIqJ','AUctDF2fqPZN2w4W'],['aIHY2DArKFweIrpf','PRrZ7anETWPm90YY','EE7Q5BHIrfWNCPtT','TFitdEOpQC4SzKQQ'],['9HpwDN4MYQJnW0LG','vTQvfYu2llKQedmY'],['IihxWhRfpsBgQ5jS','EoKBlgf6Smt8opaU']]
};
const unified=cf('xYYhJtGhFSWNifcO');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sorted=x=>[...x].sort();
function requireShape(ok,message){if(!ok)throw Error(message);}
export function readPack(root,archive,pack){
 const p=archive.manifest.packs.find(x=>x.pack===pack);
 requireShape(p,'Missing pack '+pack);
 const records=[];
 for(const f of p.source.files){
  requireShape(path.basename(f.file)===f.file,'Invalid source path');
  const bytes=fs.readFileSync(path.join(root,f.file));
  requireShape(createHash('sha256').update(bytes).digest('hex')===f.sha256&&bytes.length===f.bytes,'Stale source file '+f.file);
  const rows=bytes.toString('utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
  requireShape(rows.length===f.records,'Source count mismatch '+f.file);
  for(const r of rows){
   requireShape(r.pack===pack&&!r.parentId&&archive.documentFingerprints.get(r.id)===digest(r),'Stale source '+r.id);
   records.push(r);
  }
 }
 requireShape(records.length===p.source.count&&new Set(records.map(r=>r.id)).size===records.length,'Pack census mismatch '+pack);
 return records;
}
export function buildSubclassResourceReview(root,archive,report){
 requireShape(archive.integrityVerified&&archive.manifest.revision===revision&&report.revision===revision,'Pinned subclass review revision mismatch');
 const features=readPack(root,archive,'class-features'),spells=readPack(root,archive,'spells'),deities=readPack(root,archive,'deities');
 const raw=new Map([...features,...spells,...deities].map(r=>[r.id,r]));
 const docs=new Map(report.documents.map(d=>[d.id,d])),edges=new Map(report.dependencies.map(e=>[e.id,e])),rows=new Map(report.occurrences.map(r=>[r.id,r]));
 const stamp=id=>{
  const d=docs.get(id),m=archive.docs.get(id);
  requireShape(d&&m&&!d.parentId&&d.revision===revision&&d.archiveFingerprint===archive.documentFingerprints.get(id),'Missing or stale document '+id);
  return {id,fingerprint:d.sourceFingerprint,archiveFingerprint:d.archiveFingerprint};
 };
 const edge=(id,sourceId,targetId)=>{
  const e=edges.get(id),s=stamp(sourceId),t=stamp(targetId);
  requireShape(e?.sourceId===sourceId&&e.targetId===targetId&&allowed.has(e.identity?.disposition)&&e.identity.evidence?.sourceFingerprint===s.archiveFingerprint&&e.identity.evidence?.targetFingerprint===t.archiveFingerprint,'Unresolved pinned edge '+id);
  return {id,identity:e.identity.disposition,source:s,target:t,path:e.path};
 };
 const occurrence=(id,index,key)=>{
  const oid=id+'/rule:'+index,r=rows.get(oid),record=raw.get(id);
  requireShape(r?.sourceId===id&&r.key===key&&same(r.raw,record?.system.rules[index]),'Stale rule '+oid);
  return {id:oid,rawFingerprint:r.rawFingerprint,raw:r.raw};
 };
 const progress=(classId,key,target,minLevel)=>{
  const x=edge(classId+'/progression:'+key,classId,target);
  requireShape(edges.get(x.id).level===minLevel&&same(x.path,['system','items',key]),'Wrong progression level '+x.id);
  return {...x,minLevel};
 };
 const grant=(id,index,target)=>edge(id+'/rule:'+index+'/ref:'+JSON.stringify(['uuid']),id,target);
 const doctrine=cf('tyrBwBTzo5t9Zho7'),first=cf('Qejo7FUWQtPTpgWH'),second=cf('OnfrrwCfDFCFw0tc');
 const doctrineChoice=occurrence(doctrine,0,'ChoiceSet'),doctrineGrant=occurrence(doctrine,1,'GrantItem');
 requireShape(same(doctrineChoice.raw.choices,{filter:['item:tag:cleric-doctrine']})&&doctrineChoice.raw.flag==='doctrine'&&doctrineGrant.raw.uuid==='{item|flags.system.rulesSelections.doctrine}','Doctrine choice contract changed');
 const shieldFeature=cf('eZNCckLzbH3GyncH');
 const shieldRule=occurrence(shieldFeature,0,'GrantItem');
 const shieldEdgeId=shieldRule.id+'/ref:'+JSON.stringify(['uuid']);
 const shieldTarget=edges.get(shieldEdgeId)?.targetId;
 requireShape(shieldTarget&&docs.get(shieldTarget)?.name==='Shield Block'&&docs.get(shieldTarget)?.type==='feat'&&docs.get(shieldTarget)?.pack==='feats','Shield Block feat target missing');
 const shieldGrant=grant(shieldFeature,0,shieldTarget);
 const shieldRoutes=report.dependencies.filter(e=>e.kind==='progression'&&e.targetId===shieldFeature&&e.level===1&&docs.get(e.sourceId)?.type==='class').map(e=>({classProgression:edge(e.id,e.sourceId,shieldFeature),featureGrant:shieldGrant,minLevel:1,requires:['authoritative-class-acquisition','exclusive-native-shield-block-provider']})).sort((a,b)=>a.classProgression.id.localeCompare(b.classProgression.id));
 const doctrineBranches=[
  {id:cf('ZZzLMOUAtBVgV1DF'),first:cf('aiwxBj5MjnafCMyn'),second:cf('sa7BWfnyCswAvBVa')},
  {id:cf('0Aocw3igLwna9cjp'),first:cf('xxkszluN9icAiTO4'),second:cf('D34mPo29r1J3DPaX')}
 ].map(b=>{
  const provider=occurrence(b.id,0,'ActiveEffectLike');
  requireShape(provider.raw.mode==='override'&&provider.raw.path==='flags.system.cleric'&&raw.get(b.id).system.traits.otherTags.includes('cleric-doctrine'),'Doctrine provider mismatch');
  const stages=[['firstDoctrine',first,'6j8f7',b.first,1],['secondDoctrine',second,'Awo2e',b.second,3]].map(([flag,wrapper,key,target,level])=>{
   const consumer=occurrence(wrapper,0,'GrantItem');
   requireShape(consumer.raw.uuid==='{actor|flags.system.cleric.'+flag+'}','Doctrine consumer mismatch');
   const targetEdge=edge(provider.id+'/ref:'+JSON.stringify(['value',flag]),b.id,target);
   requireShape(edges.get(targetEdge.id).reference===provider.raw.value[flag],'Doctrine source mapping mismatch');
   const r=raw.get(target),proficiencies=r.system.subfeatures?.proficiencies??{};
   requireShape(Object.entries(proficiencies).every(([k,v])=>['fortitude','light','medium','martial'].includes(k)&&Object.keys(v).length===1&&Number.isInteger(v.rank)&&v.rank>=0&&v.rank<=4),'Unreviewed doctrine proficiency shape');
   return {minLevel:level,classProgression:progress(cleric,key,wrapper,level),provider:targetEdge,consumer,target:stamp(target),proficiencyFloors:proficiencies,
    targetRuleIds:[...docs.get(target).occurrenceIds],dependencyIds:[...docs.get(target).dependencyIds]};
  });
  return {selection:stamp(b.id),provider,stages,...(b.id===cf('0Aocw3igLwna9cjp')?{shieldGrant:grant(b.first,0,shieldTarget),blockedSibling:'Deadly Simplicity deity-favored-weapon eligibility'}:{}),requires:['persisted-doctrine-selection','class-acquisition','reviewed-native-overlap']};
 });
 const arcane=cf('7nbKDBGvwSx9T27G'),schoolChoice=occurrence(arcane,0,'ChoiceSet'),schoolGrant=occurrence(arcane,1,'GrantItem');
 requireShape(same(schoolChoice.raw.choices,{filter:['item:tag:wizard-arcane-school']})&&schoolChoice.raw.flag==='arcaneSchool'&&schoolGrant.raw.uuid==='{item|flags.system.rulesSelections.arcaneSchool}','Arcane school choice changed');
 const schools=features.filter(r=>r.system.traits?.otherTags?.includes('wizard-arcane-school')).map(r=>{
  const pin=schoolPins[r.sourceId];
  const base={school:stamp(r.id),rarity:r.system.traits.rarity,requires:['authoritative-school-choice','access-and-prerequisite-review']};
  if(r.id===unified){
   requireShape(r.system.description.value.includes('<strong>No Curriculum</strong>'),'Unified school text changed');
   return {...base,status:'explicit-no-curriculum',rankLists:[]};
  }
  if(!pin)return {...base,status:'unreviewed-school',rankLists:[]};
  requireShape(r.publication.remaster===true&&r.publication.title==='Pathfinder Player Core','School edition changed');
  // Check explicitly reviewed IDs against the exact source rank list. No
  // arbitrary text parser supplies a mechanic or populates a new school.
  const description=r.system.description.value;
  const lists=pin.map((ids,rank)=>{
   const label=['cantrips','1st','2nd','3rd'][rank];
   const segments=description.split('<strong>'+label+':</strong>');
   requireShape(segments.length===2,'Missing curriculum rank '+r.id+':'+label);
   const line=segments[1].split('</li>')[0];
   const refs=[...line.matchAll(/@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([^\]]+)\]/g)].map(x=>x[1]);
   const targets=ids.map(id=>{
    const spell=raw.get(sp(id));
    requireShape(spell?.type==='spell'&&spell.publication.remaster===true&&spell.system.level.value===(rank||1)&&spell.system.traits.value.includes('cantrip')===(rank===0)&&!spell.system.traits.value.includes('focus'),'Invalid reviewed spell '+id);
    return {...stamp(sp(id)),name:spell.name};
   });
   requireShape(same(refs,targets.map(t=>t.name)),'Curriculum references changed '+r.id+':'+label);
   return {rank,sourceLabel:label,sourceField:['system','description','value'],spells:targets};
  });
  return {...base,status:'pinned-curriculum-review',rankLists:lists,requires:[...base.requires,'available-slot-rank','prepared-spell-and-heightening-review']};
 }).sort((a,b)=>a.school.id.localeCompare(b.school.id));
 const font=cf('gblTFUOgolqFS9v4'),fontChoice=occurrence(font,0,'ChoiceSet'),deityFeature=cf('DutW12WMFPHBoLTH'),deityChoice=occurrence(deityFeature,0,'ChoiceSet');
 requireShape(fontChoice.raw.flag==='divineFont'&&same(fontChoice.raw.choices.map(x=>[x.value,x.predicate]),[['heal',['deity:primary:font:heal']],['harm',['deity:primary:font:harm']]]),'Divine font choices changed');
 requireShape(deityChoice.raw.flag==='deity'&&deityChoice.raw.choices.itemType==='deity'&&same(deityChoice.raw.choices.filter,[{or:['item:category:deity','item:category:pantheon','item:category:covenant']}]),'Deity provider changed');
 const fontSpells={heal:sp('rfZpqmj0AIIdkVIs'),harm:sp('wdA52JJnsuQWeyqz')};
 for(const [name,id] of Object.entries(fontSpells)){
  const r=raw.get(id);requireShape(r?.name.toLowerCase()===name&&r.system.level.value===1&&r.system.traits.traditions.includes('divine'),'Font spell mismatch '+id);
 }
 const eligibleCategories=new Set(['deity','pantheon','covenant']);
 const deityOptions=deities.map(r=>{
  const values=r.system.font,category=r.system.category;
  requireShape(Array.isArray(values)&&new Set(values).size===values.length&&values.every(v=>Object.hasOwn(fontSpells,v)),'Unknown font value '+r.id);
  const eligible=eligibleCategories.has(category)&&values.length>0;
  return {deity:stamp(r.id),category,status:eligible?'structured-font-review':'excluded-provider',choices:eligible?sorted(values).map(value=>({value,spell:stamp(fontSpells[value])})):[]};
 }).sort((a,b)=>a.deity.id.localeCompare(b.deity.id));
 return {schemaVersion:1,revision,inventoryComplete:false,scope:'Review-only source requirements, never selection or activation authority.',
  doctrine:{progression:progress(cleric,'5lsvf',doctrine,1),choice:doctrineChoice,grant:doctrineGrant,branches:doctrineBranches},
  shieldBlock:{feature:stamp(shieldFeature),feat:stamp(shieldTarget),directRoutes:shieldRoutes,conditionalRoute:doctrineBranches[1].shieldGrant,requires:['native-reaction-ownership','deduplicate-direct-and-conditional-grants']},
  wizard:{progression:progress(wizard,'3XT0E',arcane,1),choice:schoolChoice,grant:schoolGrant,schools},
  divineFont:{progression:progress(cleric,'7gkd0',font,1),deityProgression:progress(cleric,'365ut',deityFeature,1),deityChoice,choice:fontChoice,options:deityOptions,rankPolicy:'highest-cleric-slot-rank',capacity:[{minLevel:1,count:4},{minLevel:5,count:5}],requires:['authoritative-primary-deity','persisted-font-choice','daily-preparation','resource-owner','highest-rank','loss-of-divine-grace-review']},
  summary:{doctrineBranches:doctrineBranches.length,shieldRoutes:shieldRoutes.length,reviewedCurricula:schools.filter(s=>s.status==='pinned-curriculum-review').length,schoolCandidates:schools.length,fontProviders:deityOptions.filter(d=>d.status==='structured-font-review').length,runtimeBound:0,executable:0,verified:0}};
}
