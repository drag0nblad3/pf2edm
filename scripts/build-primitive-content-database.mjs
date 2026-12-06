// Offline materialization of the pinned spell/ability archive into review IR.
// No runtime activation; outputs go to a new, explicitly supplied directory.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive,resolveReference} from './foundry-content-automation.mjs';
import {buildSpellReport,materializeSourceRank} from './foundry-spell-compiler.mjs';
import {lowerContent,selectContent} from './primitive-content-lowering.mjs';
import {createReviewGroups} from './primitive-content-dedup.mjs';
import {makeMechanicalCatalog} from './primitive-mechanical-catalog.mjs';
import {bindRankCandidates} from './primitive-rank-binding.mjs';
import {loadLocalization,makeLocalizationIndex} from './primitive-localization-source.mjs';
import {embeddedSpellLink,strikeSource,lowLevelRecord} from './primitive-source-links.mjs';
import {rankSourceDeclarations,sourceReferences,makeDependencyIndex} from './primitive-source-declarations.mjs';
import {dependencyClosure} from './primitive-dependency-closure.mjs';
import {makePrimitiveReferenceBinding} from './primitive-reference-binding.mjs';
import {makeStructuredReviewer} from './primitive-structured-review.mjs';
import {reviewComposition,makeCompositionCensus} from './primitive-composition-review.mjs';
import {translateProse,proseRequirements,fragmentRequirements,makeClauseInventory} from './primitive-prose-translation.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const hash=x=>createHash('sha256').update(x).digest('hex');
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function makeInventory(registry){
 const concepts=new Map(registry.map(r=>[r.id,r.stage])),rows=new Map(),rootIds=new Set(),lowIds=new Set();
 let records=0,spellRecords=0;
 return {
  record(entry,rootId,low){
   records++;if(entry.type==='spell')spellRecords++;rootIds.add(rootId);if(low)lowIds.add(rootId);
   for(const id of new Set(entry.requirements)){
    if(!concepts.has(id))throw Error('Unregistered primitive '+id);
    if(!rows.has(id))rows.set(id,{id,stage:concepts.get(id),records:0,roots:new Set(),lowRoots:new Set(),reviewGroups:new Set(),lowReviewGroups:new Set(),examples:[]});
    const r=rows.get(id);r.records++;r.roots.add(rootId);if(low)r.lowRoots.add(rootId);
    if(entry.reviewKey){r.reviewGroups.add(entry.reviewKey);if(low)r.lowReviewGroups.add(entry.reviewKey);}
    if(r.examples.length<5)r.examples.push(entry.id);
   }
  },
  finish(){return {records,spellRecords,roots:rootIds.size,lowRoots:lowIds.size,primitives:[...rows.values()].map(r=>({...r,roots:r.roots.size,lowRoots:r.lowRoots.size,reviewGroups:r.reviewGroups.size,lowReviewGroups:r.lowReviewGroups.size})).sort((a,b)=>b.lowRoots-a.lowRoots||b.roots-a.roots||cmp(a.id,b.id))};}
 };
}
export function buildDatabase(archiveRoot,out,registry,options={}){
 const archive=loadArchive(archiveRoot),spellReport=buildSpellReport(archive),spells=new Map(spellReport.spells.map(s=>[s.id,s]));
 const mechanicalCatalog=makeMechanicalCatalog(registry);
 const inventory=makeInventory(registry),counts={},blockers=new Map(),seen=new Set(),groups=createReviewGroups(),clauses=makeClauseInventory();
 const sourceSpells=new Map(archive.spellSources.map(s=>[s.id,s])),profileNeeds=new Map(),embeddedLinks={},embeddedDifferences={},embeddedFieldMatches={},embeddedFieldChanges={},variantFailureReasons={},strikeCounts={records:0,literalPackets:0,unresolvedPackets:0,withAttackEffects:0};
 const context={sourceRevision:archive.manifest.revision,resolveRef:ref=>resolveReference(ref,archive),getDocument:id=>archive.docs.get(id)};
 const compositionCensus=makeCompositionCensus(),registeredPrimitives=new Set(registry.map(x=>x.id));
 const structuredReviewer=makeStructuredReviewer(archive),referenceBinding=makePrimitiveReferenceBinding(archive),directRequirements=new Map(),dependencyIndex=makeDependencyIndex(),rankCounts={records:0,layers:0,describedLayers:0,byKind:{}};
 const localization=makeLocalizationIndex(options.localization?loadLocalization(options.localization,archive.manifest.revision):null,context);
 let rowsWithCandidates=0,rowsWithUnresolved=0,rowsWithAllProseMatched=0,variantTexts=0,variantModes=0,variantFailures=0;
 fs.mkdirSync(out,{recursive:false});
 const fd=fs.openSync(path.join(out,'content.jsonl'),'wx');
 let batch=[];
 const flush=()=>{if(batch.length){fs.writeFileSync(fd,batch.join(''));batch=[];}};
 try{
  for(const p of archive.manifest.packs)for(const f of p.source.files){
   const bytes=fs.readFileSync(path.join(archiveRoot,f.file));
   if(bytes.length!==f.bytes||hash(bytes)!==f.sha256)throw Error('Archive changed '+f.file);
   for(const line of bytes.toString('utf8').trim().split('\n')){
    const visit=(r,rootId,siblings=[])=>{
     if(selectContent(r)){
      if(seen.has(r.id))throw Error('Duplicate content '+r.id);seen.add(r.id);
      const fingerprint=archive.documentFingerprints.get(r.id);
      if(fingerprint!==hash(JSON.stringify(r)))throw Error('Source fingerprint mismatch '+r.id);
      const row=lowerContent(r,spells.get(r.id),ref=>resolveReference(ref,archive));
      const meta=archive.docs.get(r.id);
      row.sourceFingerprint=fingerprint;row.sourceFile=f.file;row.rootId=rootId;
      if(spells.has(r.id))row.profileFingerprint=spells.get(r.id).sourceFingerprint;
      row.priorityLevel=meta.priorityLevel;
      const low=lowLevelRecord(r,meta);
      row.reviewKey=groups.add(r,row);
      const sourceLink=embeddedSpellLink(r,sourceSpells,spells,context.resolveRef);
      if(sourceLink){
       row.profileSource=sourceLink;
       embeddedLinks[sourceLink.status]=(embeddedLinks[sourceLink.status]??0)+1;
       row.blockers.push('embedded-spell:'+sourceLink.status);
       for(const field of sourceLink.differingFields??[])embeddedDifferences[field]=(embeddedDifferences[field]??0)+1;
       for(const field of sourceLink.fieldEvidence?.matched??[])embeddedFieldMatches[field]=(embeddedFieldMatches[field]??0)+1;
       for(const field of sourceLink.fieldEvidence?.changed??[])embeddedFieldChanges[field]=(embeddedFieldChanges[field]??0)+1;
       if(['profile-review-link','rank-profile-review-link'].includes(sourceLink.status)){
        const id=sourceLink.targetId,key=JSON.stringify([id,sourceLink.requestedRank]);
        if(!profileNeeds.has(key)){
         const sourceRow=lowerContent(sourceSpells.get(id),spells.get(id),context.resolveRef);
         const profiles=sourceLink.requestedRank===null?sourceRow.profiles:sourceRow.profiles.filter(p=>p.rank===sourceLink.requestedRank);
         profileNeeds.set(key,[...new Set(profiles.flatMap(p=>p.requirements))].sort());
        }
        row.requirements.push('composition.source-reference',...profileNeeds.get(key));
       }
      }
      const strike=strikeSource(r,siblings);
      if(strike){
       row.strikeSource=strike;row.requirements.push(...strike.requirements);row.blockers.push(...strike.blockers);
       strikeCounts.records++;strikeCounts.literalPackets+=strike.packets.filter(p=>p.status==='literal-candidate').length;
       strikeCounts.unresolvedPackets+=strike.packets.filter(p=>p.status!=='literal-candidate').length;
       if(strike.effects.length)strikeCounts.withAttackEffects++;
      }
      row.structuredRuleReview=structuredReviewer.review(r);
      for(const rule of row.structuredRuleReview){
       if(rule.status==='blocked'||rule.status==='unsupported')row.blockers.push('structured-rule:'+rule.key+':'+rule.status);
       if(rule.supplement){row.requirements.push(...rule.supplement.requirements);row.blockers.push('structured-supplement-binding-review:'+rule.key);}
      }
      const localized=localization.expand(translateProse(r.system.description?.value,context));
      row.prose=localized.base;row.localizationLinks=localized.links;
      if(localized.links.length)row.blockers.push('localized-source-binding-review');
      // Lower complete rank/mode source text, not just the compiler hints.
      // Group repeated materialized descriptions within this exact source.
      const variantProse=new Map(),variantErrors=[];
      for(const p of spells.get(r.id)?.rows??[]){
       try{
        const {system}=materializeSourceRank(r,p.rank,p.overlayId);
        const html=system.description?.value??'';
        if(html===(r.system.description?.value??''))continue;
        if(!variantProse.has(html))variantProse.set(html,{rankModes:[],clauses:translateProse(html,{...context,directSourceScope:{sourceLayer:'rank-mode'}})});
        variantProse.get(html).rankModes.push({rank:p.rank,overlayId:p.overlayId});variantModes++;
       }catch(e){const reason=String(e.message);variantErrors.push({rank:p.rank,overlayId:p.overlayId,reason});variantFailures++;variantFailureReasons[reason]=(variantFailureReasons[reason]??0)+1;}
      }
      row.variantProseReview=[...variantProse.values()];
      row.variantProseErrors=variantErrors;
      variantTexts+=row.variantProseReview.length;
      if(row.variantProseReview.length||variantErrors.length)row.blockers.push('variant-prose-review');
      for(const v of row.variantProseReview){
       // Distinguish variant source spans from original description offsets.
       const tagged=v.clauses.map(c=>({...c,scope:{...c.scope,sourceLayer:'rank-mode',rankModes:v.rankModes}}));
       clauses.add(row,tagged,low);
      }
      row.requirements=[...new Set([...row.requirements,...proseRequirements(row.prose),...proseRequirements(localized.expanded),...row.variantProseReview.flatMap(v=>proseRequirements(v.clauses))])].sort();
      const rankSource=rankSourceDeclarations(r);
      if(rankSource){
       row.rankSource=rankSource;
       rankCounts.records++;rankCounts.layers+=rankSource.layers.length;
       for(const layer of rankSource.layers){
        rankCounts.byKind[layer.kind]=(rankCounts.byKind[layer.kind]??0)+1;
        if(layer.html!==null){
         rankCounts.describedLayers++;
         layer.clauses=translateProse(layer.html,{...context,directSourceScope:{sourceLayer:'rank-source-patch',layerKind:layer.kind,layerKey:layer.key}}).map(c=>({...c,scope:{...c.scope,sourceLayer:'rank-source-patch',layerKind:layer.kind,layerKey:layer.key}}));
         clauses.add(row,layer.clauses,low);
        }
       }
       row.requirements=[...new Set([...row.requirements,...rankSource.requirements,...rankSource.layers.flatMap(l=>proseRequirements(l.clauses??[]))])].sort();
       row.blockers.push(...rankSource.blockers);
      }
      const refs=referenceBinding.bind(r.id,sourceReferences(r,context.resolveRef));
      if(refs.length){
       row.sourceDependencies=refs;
       dependencyIndex.add(row,refs,low);
       if(refs.some(x=>!x.disabled)){row.requirements=[...new Set([...row.requirements,'composition.source-reference'])].sort();row.blockers.push('source-dependency-binding-review');}
      }
      const effectiveProse=[...row.prose,...localized.expanded];
      // Fragment needs are hypotheses, not promoted complete clauses. Keep
      // them separately visible while counting demand in the master inventory.
      row.fragmentRequirements=fragmentRequirements([...effectiveProse,...row.variantProseReview.flatMap(v=>v.clauses),...(rankSource?.layers.flatMap(l=>l.clauses??[])??[])]);
      if(row.fragmentRequirements.length){row.requirements=[...new Set([...row.requirements,...row.fragmentRequirements])].sort();row.blockers.push('partial-clause-context-review');}
      if(effectiveProse.some(p=>p.kind==='list-boundary'||p.scope.list)||row.variantProseReview.some(v=>v.clauses.some(p=>p.kind==='list-boundary'||p.scope.list)))row.blockers.push('list-composition-review');
      const hasCandidates=effectiveProse.some(p=>p.status==='candidate'),hasUnresolved=effectiveProse.some(p=>p.status==='unresolved');
      if(hasCandidates)rowsWithCandidates++;
      if(hasUnresolved)rowsWithUnresolved++;
      if(hasCandidates&&!hasUnresolved)rowsWithAllProseMatched++;
      row.proseCoverage={descriptiveClauses:effectiveProse.filter(p=>p.status==='descriptive').length,candidateClauses:effectiveProse.filter(p=>p.status==='candidate').length,unresolvedClauses:effectiveProse.filter(p=>p.status==='unresolved').length,status:hasUnresolved?'partial-or-unresolved':hasCandidates?'all-base-spans-matched-unreviewed':'no-mechanical-clauses-found'};
      clauses.add(row,effectiveProse,low);
      const allReviewClauses=[...effectiveProse,...row.variantProseReview.flatMap(v=>v.clauses.map(c=>({...c,scope:{...c.scope,sourceLayer:'rank-mode',rankModes:v.rankModes}}))),...(rankSource?.layers.flatMap(l=>l.clauses??[])??[])];
      row.compositionReview=reviewComposition(row,allReviewClauses,registeredPrimitives);
      compositionCensus.add(row,row.compositionReview,low);
      row.requirements=[...new Set([...row.requirements,...row.compositionReview.requirements])].sort();
      directRequirements.set(row.id,row.requirements);
      inventory.record(row,rootId,low);
      mechanicalCatalog.add(row,r.type==='spell'&&!r.parentId?bindRankCandidates(row,r):[]);
      counts[r.type]=(counts[r.type]??0)+1;
      for(const b of row.blockers){
       if(!blockers.has(b))blockers.set(b,new Set());blockers.get(b).add(rootId);
      }
      batch.push(JSON.stringify(row)+'\n');if(batch.length>=200)flush();
     }
     for(const child of r.items??[])visit(child,rootId,r.items);
    };
    const r=JSON.parse(line);visit(r,r.id);
   }
  }
  flush();
 }finally{fs.closeSync(fd);}
 for(const id of spells.keys())if(!seen.has(id))throw Error('Missing spell '+id);
 referenceBinding.finish();
 const structuredRules=structuredReviewer.finish();
 if(structuredRules.occurrences!==archive.manifest.totals.ruleElements)throw Error('Structured rule census mismatch');
 const groupResult=groups.finish(),clauseResult=clauses.finish(),localizationResult=localization.finish(),dependencyResult=dependencyIndex.finish(seen),closure=dependencyClosure(dependencyResult.edges,directRequirements);
 const writeLines=(filename,rows)=>{const fd=fs.openSync(path.join(out,filename),'wx');try{for(let i=0;i<rows.length;i+=200)fs.writeFileSync(fd,rows.slice(i,i+200).map(r=>JSON.stringify(r)+'\n').join(''));}finally{fs.closeSync(fd);}};
 const mechanical=mechanicalCatalog.finish();
 writeLines('mechanical-definitions.jsonl',mechanical.definitions);
 fs.writeFileSync(path.join(out,'mechanical-summary.json'),JSON.stringify(mechanical.summary,null,2)+'\n',{flag:'wx'});
 writeLines('review-groups.jsonl',groupResult.groups);
 writeLines('prose-clause-backlog.jsonl',clauseResult.rows.filter(r=>r.status!=='descriptive'));
 writeLines('descriptive-prose.jsonl',clauseResult.rows.filter(r=>r.status==='descriptive'));
 writeLines('localized-sources.jsonl',localizationResult.rows);
 writeLines('source-dependency-edges.jsonl',dependencyResult.edges);
 writeLines('source-dependency-targets.jsonl',dependencyResult.targets);
 writeLines('source-dependency-closure.jsonl',closure.rows);
 writeLines('source-dependency-cycles.jsonl',closure.cycles);
 const unresolved=clauseResult.rows.filter(r=>r.status==='unresolved');
 // Direct semantic authoring requires the complete original clause, not
 // a truncated example. Keep the high-priority work queue inspectable.
 const sample=({kind,raw,scope,groups,lowGroups,occurrences,examples,triage})=>({kind,sample:raw,scope,groups,lowGroups,occurrences,triage,examples:examples.slice(0,1)});
 const topDescriptive=clauseResult.rows.filter(r=>r.status==='descriptive').slice(0,30).map(sample);
 const topUnresolved=unresolved.slice(0,30).map(sample);
 const topMechanicalUnresolved=unresolved.filter(r=>['partially-translated-rule','explicit-rule-context','mechanical-signal-review'].includes(r.triage)).slice(0,30).map(sample);
 const topOtherUnresolved=unresolved.filter(r=>!['partially-translated-rule','explicit-rule-context','mechanical-signal-review'].includes(r.triage)).slice(0,20).map(sample);
 const parserDisagreements=clauseResult.rows.filter(r=>r.parserComparison?.status==='different-operations-review');
 writeLines('parser-disagreements.jsonl',parserDisagreements);
 const topParserDisagreements=parserDisagreements.slice(0,15).map(({raw,scope,groups,lowGroups,occurrences,examples,parserComparison})=>({raw,scope,groups,lowGroups,occurrences,examples:examples.slice(0,1),parserComparison}));
 const summary={schemaVersion:11,mechanicalCatalog:mechanical.summary,revision:archive.manifest.revision,scope:'review-only; no execution or RAW promotion',...inventory.finish(),counts,deduplication:groupResult.summary,localization:localizationResult.summary,embeddedSpells:embeddedLinks,embeddedDifferences,embeddedFieldMatches,embeddedFieldChanges,strikes:strikeCounts,rankDeclarations:rankCounts,compositionReview:compositionCensus.finish(),structuredRules,dependencies:{...dependencyResult.summary,closure:closure.summary},topDependencyTargets:dependencyResult.targets.slice(0,15),topUnresolved,topMechanicalUnresolved,topOtherUnresolved,topDescriptive,topParserDisagreements,prose:{...clauseResult.summary,rowsWithCandidates,rowsWithUnresolved,rowsWithAllProseMatched,variantTexts,variantModes,variantFailures,variantFailureReasons},
  blockers:[...blockers].map(([reason,ids])=>({reason,roots:ids.size})).sort((a,b)=>b.roots-a.roots||cmp(a.reason,b.reason))};
 fs.writeFileSync(path.join(out,'primitive-inventory.json'),JSON.stringify(summary,null,2)+'\n',{flag:'wx'});
 return summary;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(![2,4].includes(args.length)||args[0]!=='--out'||args.length===4&&args[2]!=='--localization')throw Error('Usage: node scripts/build-primitive-content-database.mjs --out <new-directory> [--localization <pinned-en.json>]');
 const out=path.resolve(args[1]),parent=fs.realpathSync(path.dirname(out));
 for(const d of ['src','data']){const forbidden=path.join(root,d);if(parent===forbidden||parent.startsWith(forbidden+path.sep)||out===forbidden)throw Error('Refusing runtime/source output');}
 const registry=JSON.parse(fs.readFileSync(path.join(root,'src/lib/rules/diagnostics/mechanicalConcepts.json'),'utf8'));
 const summary=buildDatabase(path.join(root,'data/pf2e-source'),out,registry,{localization:args[3]});
 console.log(JSON.stringify({revision:summary.revision,records:summary.records,spellRecords:summary.spellRecords,roots:summary.roots,lowRoots:summary.lowRoots,primitiveCount:summary.primitives.length,counts:summary.counts,deduplication:summary.deduplication,prose:summary.prose,localization:summary.localization,embeddedSpells:summary.embeddedSpells,embeddedDifferences:summary.embeddedDifferences,embeddedFieldMatches:summary.embeddedFieldMatches,embeddedFieldChanges:summary.embeddedFieldChanges,strikes:summary.strikes,rankDeclarations:summary.rankDeclarations,compositionReview:summary.compositionReview,structuredRules:{occurrences:summary.structuredRules.occurrences,lowered:summary.structuredRules.lowered,blocked:summary.structuredRules.blocked,unsupported:summary.structuredRules.unsupported,disabled:summary.structuredRules.disabled,supplemental:summary.structuredRules.supplemental,partialSupplemental:summary.structuredRules.partialSupplemental,presentationSupplemental:summary.structuredRules.presentationSupplemental,topGaps:summary.structuredRules.families.slice(0,12)},dependencies:summary.dependencies,topDependencyTargets:summary.topDependencyTargets,topUnresolved:summary.topUnresolved,topMechanicalUnresolved:summary.topMechanicalUnresolved,topOtherUnresolved:summary.topOtherUnresolved,topDescriptive:summary.topDescriptive,topParserDisagreements:summary.topParserDisagreements,mechanicalCatalog:{...summary.mechanicalCatalog,capabilityDemand:summary.mechanicalCatalog.capabilityDemand.slice(0,15)},topRequirements:summary.primitives.slice(0,15)},null,2));
}
