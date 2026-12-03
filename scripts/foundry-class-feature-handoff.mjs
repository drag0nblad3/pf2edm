// Agent B: exact pinned class progression review packets. Not a runtime engine.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadArchive} from './foundry-content-automation.mjs';
import {buildGeneralFeatSourceReview} from './foundry-general-feat-source-review.mjs';
import {buildFleetSourceReview} from './foundry-fleet-source-review.mjs';
import {buildStructuredClassReview} from './foundry-structured-class-review.mjs';
import {buildSubclassResourceReview} from './foundry-subclass-resource-review.mjs';
import {compileArchive} from './foundry-unified-compiler.mjs';
const pins=JSON.parse(fs.readFileSync(new URL('./foundry-class-feature-review-pins.json',import.meta.url),'utf8'));
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const allowedIdentity=new Set(['exact-id','upstream-compiled-name','reviewed-name']);
const rankSlots=new Set(['fortitude','reflex','will','perception']);
const weaponSlots=new Set(['simple','martial','unarmed','advanced']);
const reviewRequired=['authoritative-acquisition','native-base-provenance','exclusive-provider','independent-mechanical-verification'];
function operation(row){
 switch(row.kind){
  case 'rank': case 'conditional-rank':
   if(!row.slots.length||!row.slots.every(s=>rankSlots.has(s)))throw Error('Invalid rank pin');
   return {kind:'proficiency-floor',rankEncoding:'foundry-0-to-4',rank:2,slots:row.slots,requires:row.kind==='conditional-rank'?['eidolon-acquisition-and-eligibility']:[]};
  case 'weapon':
   if(!row.slots.length||!row.slots.every(s=>weaponSlots.has(s)))throw Error('Invalid weapon pin');
   return {kind:'weapon-category-floor',rankEncoding:'foundry-0-to-4',rank:2,categories:row.slots};
  case 'fighter-choice':
   return {kind:'weapon-group-choice-floor',rankEncoding:'foundry-0-to-4',choice:{flag:'fighterWeaponMastery',provider:'weaponGroups',count:1},floors:[{categories:['simple','martial','unarmed'],rank:3},{categories:['advanced'],rank:2}],requires:['reviewed-native-weapon-group-provider','persisted-single-selection'],notCovered:['critical-specialization']};
  case 'divine-font':
   return {kind:'restricted-spell-pool',pool:'divine-font',rankPolicy:'highest-cleric-slot-rank',dailyCapacity:[{minLevel:1,count:4},{minLevel:5,count:5}],choice:{flag:'divineFont',alternatives:[{value:'heal',requires:'deity:primary:font:heal'},{value:'harm',requires:'deity:primary:font:harm'}]},requires:['authoritative-deity-and-immutable-font-choice','exact-eligible-spell-identities','cleric-slot-rank','daily-preparation'],notCovered:['level-15-capacity']};
  case 'wizard-curriculum':
   return {kind:'restricted-spell-pool',pool:'wizard-curriculum',countPerAvailableRank:1,additionalPreparedCantrips:1,requires:['selected-non-unified-school','exact-curriculum-spell-identities','available-slot-ranks','daily-preparation'],notCovered:['unified-magical-theory','journal-slot-table']};
  case 'school-choice':
   return {kind:'choice-dependency',flag:'arcaneSchool',provider:{filter:['item:tag:wizard-arcane-school']},requires:['reviewed-school-query-results','persisted-choice','exact-granted-school-identity']};
  default: throw Error('Unknown review operation '+row.kind);
 }
}
export function buildClassFeatureHandoff(archive,report){
 if(!archive.integrityVerified||archive.manifest.revision!==pins.revision||report.revision!==pins.revision)throw Error('Pinned class review revision mismatch');
 const docs=new Map(report.documents.map(d=>[d.id,d]));
 const progression=new Map(report.progressionReview.map(d=>[d.id,d]));
 const dependencies=new Map(report.dependencies.map(d=>[d.id,d]));
 const occurrences=new Map(report.occurrences.map(d=>[d.id,d]));
 const stamps=new Map();
 for(const [id,fingerprint] of Object.entries(pins.pins)){
  const d=docs.get(id),meta=archive.docs.get(id);
  if(!d||!meta||meta.parentId||d.revision!==pins.revision||d.archiveFingerprint!==fingerprint||archive.documentFingerprints.get(id)!==fingerprint)throw Error('Stale pinned class review source '+id);
  stamps.set(id,d);
 }
 const out=[];
 for(const cls of pins.classes){
  const d=docs.get(cls.id),p=progression.get(cls.id);
  if(!d||!p||d.name!==cls.name||p.kind!=='class'||d.revision!==pins.revision||p.fingerprint!==d.sourceFingerprint||p.classBase?.status!=='structured-base-review')throw Error('Invalid class baseline '+cls.id);
  const low=p.progression.filter(e=>e.level===null||e.level<=5);
  const drafts=[];
  for(const row of pins.rows.filter(r=>r.classId===cls.id)){
   const id=cls.id+'/progression:'+row.key;
   const matches=low.filter(e=>e.referenceId===id);
   const e=matches[0],dep=dependencies.get(id),target=stamps.get(row.featureId);
   if(matches.length!==1||!target||!stamps.has(cls.id)||e.status!=='progression-shape-review'||e.level!==row.level||
      e.target?.documentId!==row.featureId||e.target?.fingerprint!==target.sourceFingerprint||
      !allowedIdentity.has(e.target?.identity)||dep?.sourceId!==cls.id||dep?.targetId!==row.featureId||
      dep?.level!==row.level||dep?.identity?.disposition!==e.target.identity||
      dep?.identity?.evidence?.sourceFingerprint!==d.archiveFingerprint||dep?.identity?.evidence?.targetFingerprint!==target.archiveFingerprint||
      JSON.stringify(e.sourcePath)!==JSON.stringify(['system','items',row.key]))throw Error('Stale or unresolved reviewed progression edge '+id);
   const sourceRules=target.occurrenceIds.map(oid=>{
    const r=occurrences.get(oid);
    if(!r||r.sourceId!==target.id)throw Error('Missing reviewed target rule '+oid);
    return {id:oid,key:r.key,rawFingerprint:r.rawFingerprint};
   });
   drafts.push({id,sourcePath:e.sourcePath,minLevel:row.level,classId:cls.id,classFingerprint:d.sourceFingerprint,
    featureId:target.id,featureFingerprint:target.sourceFingerprint,featureArchiveFingerprint:target.archiveFingerprint,
    identity:e.target.identity,operation:operation(row),sourceRules,featureDependencyIds:[...target.dependencyIds],
    status:'pinned-mechanic-draft',inventoryComplete:false,reviewRequired:[...reviewRequired,'remaining-feature-mechanics']});
  }
  const draftIds=new Set(drafts.map(x=>x.id));
  out.push({id:cls.id,name:cls.name,fingerprint:d.sourceFingerprint,
   startingRanks:p.classBase.ranks,startingWeaponRanks:p.classBase.weaponRanks,startingArmorRanks:p.classBase.armorRanks,
   hpPerLevel:p.classBase.hpPerLevel,otherAttack:p.classBase.otherAttack??null,
   levels:[1,2,3,4,5].map(level=>({level,scheduledFeatureIds:low.filter(e=>e.level!==null&&e.level<=level).map(e=>e.referenceId).sort(cmp),draftIds:drafts.filter(x=>x.minLevel<=level).map(x=>x.id).sort(cmp)})),
   drafts,unreviewedProgression:low.filter(e=>!draftIds.has(e.referenceId)).map(e=>({id:e.referenceId,level:e.level,targetId:e.target?.documentId??null,status:e.status,issues:e.issues})),
   otherDependencyIds:p.otherDependencyIds,inventoryComplete:false});
 }
 return {schemaVersion:1,revision:pins.revision,scope:'Pinned, partial level 1–5 class source handoff; no acquisition, runtime binding, execution or verification authority.',classes:out,
  summary:{classes:out.length,levelViews:out.length*5,drafts:out.reduce((n,c)=>n+c.drafts.length,0),unreviewedEdges:out.reduce((n,c)=>n+c.unreviewedProgression.length,0),runtimeBound:0,executable:0,verified:0}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
 const archive=loadArchive(root),report=compileArchive(archive);
 const handoff=buildClassFeatureHandoff(archive,report);
 handoff.subclassResources=buildSubclassResourceReview(root,archive,report);
 handoff.structuredClassReview=buildStructuredClassReview(root,archive,report);
 const compact=JSON.parse(fs.readFileSync(new URL('../src/data/compendium/feats.json',import.meta.url),'utf8'));
 handoff.generalFeatSources=buildGeneralFeatSourceReview(root,archive,report,compact);
 handoff.fleetSourceReview=buildFleetSourceReview(root,archive,report,compact);
 const args=process.argv.slice(2);
 if(args.length){
  if(args.length!==2||args[0]!=='--out')throw Error('Usage: node scripts/foundry-class-feature-handoff.mjs [--out /tmp/report.json]');
  const output=path.resolve(args[1]),parent=fs.realpathSync(path.dirname(output)),repo=fs.realpathSync(fileURLToPath(new URL('../',import.meta.url)));
  if(parent===repo||parent.startsWith(repo+path.sep))throw Error('Review output must be outside repository');
  fs.writeFileSync(output,JSON.stringify(handoff,null,2)+'\n',{flag:'wx'});
 }
 console.log(JSON.stringify({...handoff.summary,subclassResources:handoff.subclassResources.summary,generalFeatSources:handoff.generalFeatSources.summary,structuredClassReview:handoff.structuredClassReview.summary,fleetSourceReview:{source:handoff.fleetSourceReview.source,printing:handoff.fleetSourceReview.printing,occurrences:handoff.fleetSourceReview.occurrences,readiness:handoff.fleetSourceReview.readiness}}));
}
