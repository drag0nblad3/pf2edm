/**
 * Read-only, offline player automation census. Run with Bun from repo root.
 * Runtime metadata is a signal, never proof of whole-source RAW coverage.
 */
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {listCompendiumFeats,listCompendiumSpells,listFamiliarAbilities,normalizeRulesName,reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium';
import {classifyImportedFeat} from '../src/lib/compendium/characterRules';
import {resolveSpellEntry} from '../src/lib/compendium/spellRules';
import {featKind} from '../src/lib/compendium/featFiltering';
import {DEDICATIONS} from '../src/data/archetypes/dedications';
import {BUILDER_CLASSES} from '../src/data/characterBuilder/classes';
import {classStanceDefinitions} from '../src/lib/rules/integration/classStanceActions';
import {classify, summarize, summarizeMechanicalDependencies, exactPlayerSourceFingerprint, type Status, type Evidence, type Row, type ArchivedRoot} from './player-automation-summary';
import type {ImportedFeat,SpellEntry} from '../src/types/pf2e';
import {ownedRuleReadinessReport} from './owned-rule-readiness';
import {buildImplementationCoverage} from './implementation-coverage';

const root=process.cwd();
const read=(path:string)=>readFileSync(join(root,path),'utf8');
const norm=normalizeRulesName;
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const reviewed=JSON.parse(read('scripts/player-automation-evidence.json')) as Evidence[];
const evidenceByKey=new Map<string,Evidence>();
for(const e of reviewed){
  const key=e.kind+'|'+norm(e.name)+'|'+(e.source??'');
  if(evidenceByKey.has(key)) throw Error('Duplicate review '+key);
  if(!read(e.path).includes(e.marker)) throw Error('Stale runtime evidence '+key);
  if(e.test && !read(e.test).includes(e.testMarker??e.name)) throw Error('Stale test reference '+key);
  evidenceByKey.set(key,e);
}
const usedReviews=new Set<string>();
const rows:Row[]=[];
const seen=new Set<string>();
const classNames=new Set(BUILDER_CLASSES.map(c=>norm(c.name)));
const ancestryNames=new Set<string>();
const archive='data/pf2e-source';
const archiveManifest=JSON.parse(read(archive+'/manifest.json'));
const archivedRoots=readSourcePacks(join(root,archive),archiveManifest,
 ['feats','spells','ancestries','heritages','classes','class-features','ancestry-features']);
const archiveById=new Map<string,ArchivedRoot>();
for(const d of archivedRoots){
 if(archiveById.has(d.id))throw Error('Duplicate archived player source '+d.id);
 archiveById.set(d.id,d);
 if(d.pack==='classes'){classNames.add(norm(d.name));continue;}
 if(d.pack==='ancestries'||(d.pack==='heritages'&&!d.system?.ancestry)){
  ancestryNames.add(norm(d.name));const slug=String(d.file??'').split('/').pop()?.replace(/\.json$/,'');if(slug)ancestryNames.add(norm(slug));
 }
}
const dedications=new Map(DEDICATIONS.map(d=>[norm(d.name),d]));
const stanceNames=new Set(classStanceDefinitions.map(d=>norm(d.source.name??'')));
const categories:Record<string,ImportedFeat['category']>={class:'Class',ancestry:'Ancestry',skill:'Skill',general:'General',archetype:'Archetype',bonus:'General'};
function add(row:Omit<Row,'status'|'review'|'verification'>,suggested?:Status){
  if(seen.has(row.id))throw Error('Duplicate player source '+row.id);
  seen.add(row.id);
  const key=row.kind+'|'+norm(row.name)+'|'+row.source;
  const review=evidenceByKey.get(key);
  if(review)usedReviews.add(key);
  const status=classify(row.signals,review,suggested);
  rows.push({...row,status,review,verification:review?.test?'test-reference-present':'unverified'});
}
function groupsFor(kind:string,traits:string[]){
  if(kind==='class')return traits.filter(t=>classNames.has(norm(t)));
  if(kind==='ancestry')return traits.filter(t=>ancestryNames.has(norm(t)));
  return [];
}
for(const f of listCompendiumFeats()){
  if(!Number.isInteger(f.l)||f.l<0||f.l>5)continue;
  const kind=featKind(f);
  const feat=classifyImportedFeat(f.n,categories[kind],f.l);
  const d=dedications.get(norm(f.n));
  const signals=[
    'import:'+String(feat.ruleStatus??'unknown'),
    ...(feat.combatActionKey?['action:'+feat.combatActionKey]:[]),
    ...(feat.combatActionKey==='custom_active'?['manual-fallback']:[]),
    ...(d?['structured-dedication',...(d.manual?.length?['dedication-reminder']:[])]:[]),
    ...(stanceNames.has(norm(f.n))?['registered-stance']:[]),
  ];
  add({id:'feat:'+norm(f.n),kind:'feat',name:f.n,source:f.src,...exactPlayerSourceFingerprint(f,'feats',archiveById,archiveManifest.revision),level:f.l,category:kind,groups:groupsFor(kind,f.t),signals},
    d?'partial':stanceNames.has(norm(f.n))?'partial':undefined);
}
for(const s of listCompendiumSpells()){
  if(!Number.isInteger(s.r)||s.r<0||s.r>3)continue;
  // Inspect every reachable effective rank 1–3; do not count ranks as separate spells.
  // Class-specific/innate/amp/variant routes are not established by these probes.
  const tradition=(s.tr.find(t=>['arcane','divine','occult','primal'].includes(t))??'arcane') as SpellEntry['tradition'];
  const probes=[];
  for(let rank=Math.max(1,s.r);rank<=3;rank++){
    const effectiveLevel=rank*2-1;
    const entry=resolveSpellEntry(s.n,s.r===0?0:rank,tradition,effectiveLevel,Boolean(s.fo));
    probes.push({rank,manual:entry.manualOnly===true,metadata:entry.ruleStatus??'unknown',atomic:!!reviewedAtomicDirectSaveSource(entry),save:!!entry.saveOutcomes});
  }
  const signals=[...new Set(probes.flatMap(p=>['rank-'+p.rank+':'+p.metadata,...(p.manual?['rank-'+p.rank+':manual-fallback']:[]),...(p.atomic?['rank-'+p.rank+':reviewed-atomic-direct-save']:[]),...(p.save?['rank-'+p.rank+':save-outcomes']:[])]))];
  if(probes.every(p=>p.manual))signals.push('manual-fallback');
  else if(probes.some(p=>p.manual))signals.push('mixed-manual-fallback');
  if(probes.some(p=>p.atomic||p.save))signals.push('scoped-spell-evidence');
  add({id:'spell:'+norm(s.n),kind:'spell',name:s.n,source:s.src,...exactPlayerSourceFingerprint(s,'spells',archiveById,archiveManifest.revision),level:s.r,category:s.fo?'focus':s.r===0?'cantrip':'ranked',groups:s.tr,signals},
    probes.some(p=>p.atomic||p.save)?'partial':undefined);
}
for(const f of listFamiliarAbilities())add({id:'familiar:'+norm(f.n),kind:'familiar',name:f.n,source:f.src,sourceDigest:digest(f),category:f.m?'master':'familiar',groups:[],signals:[]});
for(const d of archivedRoots){
 const kind=d.pack;
 if(!['class-features','ancestry-features','ancestries','heritages'].includes(kind))continue;
 const level=d.system?.level?.value;
 if(Number.isInteger(level)&&level>5)continue;
 const traits=Array.isArray(d.system?.traits?.value)?d.system.traits.value:[];
 const sourceDigest=digest(d);
 add({id:'archive:'+d.id,kind:'archive',name:d.name,source:d.publication?.title??'Unknown',sourceDigest,
  archiveSource:{id:d.id,revision:archiveManifest.revision,digest:sourceDigest},level:Number.isInteger(level)?level:undefined,category:kind,
  groups:kind==='class-features'?groupsFor('class',traits):d.system?.ancestry?.name?[d.system.ancestry.name]:groupsFor('ancestry',traits),
  signals:['archive-root',...(d.publication?.remaster?['remaster']:['legacy'])]});
}
const unmatched=reviewed.filter(e=>!usedReviews.has(e.kind+'|'+norm(e.name)+'|'+e.source)).map(e=>e.kind+':'+e.name+' ('+e.source+')');
rows.sort((a,b)=>a.id.localeCompare(b.id,'en'));
const summary=summarize(rows);
const mechanicalDependencies=summarizeMechanicalDependencies(rows);
const implementation=buildImplementationCoverage(rows,read);
const sourceCommit=execFileSync('git',['log','-1','--format=%H','--','src','data/pf2e-source','scripts/player-automation-report.ts','scripts/player-automation-summary.ts','scripts/implementation-coverage.ts','scripts/implementation-character-bindings.ts','scripts/implementation-combat-bindings.ts','scripts/implementation-runtime-catalogs.mjs','scripts/owned-rule-readiness.ts','scripts/player-automation-evidence.json','scripts/player-verification-queue.ts','scripts/player-verification-policy.ts','scripts/player-verification-probes.ts','scripts/player-verification-cases.json','scripts/audit-content-fidelity.mjs','tests'],{encoding:'utf8'}).trim();
const readiness=ownedRuleReadinessReport(sourceCommit,archiveManifest.revision);
const registryReadiness={rootCount:readiness.rootCount,activeRuleCount:readiness.activeRuleCount,ignoredRuleCount:readiness.ignoredRuleCount,
 byStatus:readiness.byStatus,byHandler:readiness.byHandler,priorities:readiness.priorities.map(({rootIds,...p})=>p)};
const result={schemaVersion:1,sourceCommit,archiveRevision:archiveManifest.revision,registryReadiness,scope:'Feats through level 5, spells through rank 3, familiar abilities, and low/unlevelled archived class and ancestry roots. Archive and playable catalog denominators are separate.',summary,implementation,mechanicalDependencies,unmatchedReviews:unmatched,rows};
const esc=(s:string)=>s.replace(/\|/g,'\\|').replace(/\r?\n/g,' ');
const table=(items:typeof summary.byCategory)=>['| Group | Total | Engine | Legacy | Partial | Manual | Unimplemented | Unverified |','|---|---:|---:|---:|---:|---:|---:|---:|',...items.map(x=>'| '+esc(x.group)+' | '+x.total+' | '+['engine','legacy','partial','manual','unimplemented','unverified'].map(k=>x.counts[k as Status]).join(' | ')+' |')].join('\n');
const md=[
 '# Player automation coverage',
 '',
 'Generated from input revision [`'+sourceCommit.slice(0,10)+'`](https://github.com/drag0nblad3/pf2edm/commit/'+sourceCommit+'). Do not edit this report; update the evidence ledger or runtime code.',
 '',
 'Scope: playable feat catalog through level 5, spell catalog through rank 3, familiar abilities, and separate archived class/ancestry roots. Includes legacy and expansion sources; availability is not proof of legal acquisition. Archive printings are not added to the playable total.',
 '',
 'Engine/legacy require reviewed whole-entry evidence, partial means a reviewed or detected mechanical slice (including structured acquisition), manual means a reviewed mechanical adjudication requirement, unimplemented means an explicit reviewed missing implementation. Unverified includes generic manual-fallback metadata where alternate native routes may exist. A player target/choice prompt is not GM adjudication. Test references are not a claim of full RAW verification.',
 '',
 '## Playable catalog by category',
 table(summary.byCategory),
 '',
 '## Production implementation discovery (independent of verification)',
 '',
 implementation.note,
 '',
 'DNI excluded from implementation groups: '+implementation.dni.excludedSourceIds+' exact source IDs, '+implementation.dni.excludedRows+' additional rows and '+implementation.dni.excludedBindings+' source/route bindings. Runtime catalog inventory below is raw.',
 '',
 '| Group | Total | Integrated slice | Code-linked only | Catalogued only | Undiscovered | Whole reviewed | Prior credited | Any evidence | Newly discovered | Source/route bindings |',
 '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
 ...implementation.groups.map(g=>'| '+esc(g.group)+' | '+[g.total,g.integrated,g.codeLinked,g.catalogued,g.undiscovered,g.wholeReviewed,g.previouslyCredited,g.anyEvidence,g.newlyDiscovered,g.bindings].join(' | ')+' |'),
 '',
 'Mechanical concept ledger (exclusive stages; not content counts): '+Object.entries(implementation.primitiveStages).map(([stage,count])=>stage+' '+count).join(', ')+'.',
 '',
 '### Generated runtime catalogs (overlapping; do not sum)',
 '| Catalog | Records | Exact source IDs | Parent sources | Rank profiles |',
 '|---|---:|---:|---:|---:|',
 ...implementation.runtimeCatalogs.map(g=>'| '+esc(g.name)+' | '+[g.records,g.sourceIds,g.parentSources,g.rankProfiles].join(' | ')+' |'),
 '',
 '## Per-class and ancestry/heritage groups (non-additive)',
 table(summary.byGroup),
 '',
 '## Ancestry choice depth — goal: three distinct options at each printed feat tier',
 '',
 'Levels 1 and 5 first. Exact eligible source IDs only; whole reviewed is the strict target, scoped implementation is a planning signal, not proof of full playability. Prerequisites, prior picks and heritage-specific restrictions still require character-level validation. Lower-level options are intentionally not counted as new tier options. Source shortages are separate from implementation gaps.',
 '',
 '| Ancestry / versatile heritage | Feat level | Eligible sources | Whole reviewed | Scoped options | Missing whole | Missing scoped | Source shortfall |',
 '|---|---:|---:|---:|---:|---:|---:|---:|',
 ...implementation.ancestryChoiceDepth.map(g=>'| '+esc(g.group)+' | '+[g.level,g.total,g.wholeReviewed,g.scopedOptions,g.remainingWhole,g.remainingScoped,g.sourceShortfall].join(' | ')+' |'),
 '',
 'The JSON includes candidate source IDs for each tier; start with low scoped depth and finish partial choices before expanding groups with adequate depth.',
 '',
 '## Archive roots (separate denominator, not playable coverage)',
 table(summary.archive),
 '',
 '## Runtime metadata signals (not coverage)',
 ...Object.entries(summary.signals).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>'- '+k+': '+v),
 '',
 '## Catalog-wide rule registry structural readiness (not coverage)',
 '',
 'Pinned rule-bearing roots: '+readiness.rootCount+'; shape-admissible '+readiness.byStatus.admissible+'; shape-blocked '+readiness.byStatus.blocked+'. '+readiness.activeRuleCount+' active declarative elements. Runtime ownership and actual execution evidence remain separate.',
 '',
 '| Rule key | Registered | Roots | Shape-admissible roots | Sole blocking key roots |',
 '|---|---|---:|---:|---:|',
 ...readiness.byHandler.map(h=>'| '+esc(h.key)+' | '+(h.registered?'yes':'no')+' | '+h.roots+' | '+h.admissibleRoots+' | '+h.soleBlockingRoots+' |'),
 '',
 'The CI artifact owned-rule-readiness.json includes exact source IDs and preflight issues. A sole blocking key is a prioritization hint, not a guaranteed whole-entry unlock.',
 '',
 '## Mechanical dependency priorities (independent of coverage status)',
 '',
 'Explicit requirements: '+mechanicalDependencies.declaredSourceCount+' / '+mechanicalDependencies.sourceCount+' source rows. Requirements not declared are review gaps, not proof of absent mechanics. Provisional declarations are incomplete. Counts rank low-level dependency opportunities; do not sum them into coverage totals.',
 '',
 '| Concept | Stage | Reviewed sources | Provisional sources | Low-level sources |',
 '|---|---|---:|---:|---:|',
 ...mechanicalDependencies.unresolved.slice(0,50).map(d=>'| '+esc(d.id)+' | '+d.stage+' | '+d.reviewedSources.length+' | '+d.provisionalSources.length+' | '+d.lowLevelSources.length+' |'),
 '',
 'The JSON report includes every declared dependency and source identity. No mechanical inventory entry overrides player automation classifications.',
 '',
 '## Reviewed options and remaining work',
 '| Option | Category | Status | Evidence / limitation | Verification |',
 '|---|---|---|---|---|',
 ...rows.filter(r=>r.review).map(r=>'| '+esc(r.name)+' | '+r.category+' | '+r.status+' | '+esc(r.review!.note)+' ([code](../'+r.review!.path+')) | '+(r.review!.test?'[test reference](../'+r.review!.test+')':'Unverified')+' |'),
 '',
 '## Unmatched evidence entries',
 ...(unmatched.length?unmatched.map(s=>'- '+s):['None.']),
 '',
 'See [machine-readable source rows](player-automation-report.json) and [methodology](PLAYER_AUTOMATION.md).'
].join('\n')+'\n';
const out=process.argv[2]??'docs';
mkdirSync(out,{recursive:true});
writeFileSync(join(out,'PLAYER_AUTOMATION_REPORT.md'),md);
writeFileSync(join(out,'player-automation-report.json'),JSON.stringify(result,null,2)+'\n');
writeFileSync(join(out,'owned-rule-readiness.json'),JSON.stringify(readiness,null,2)+'\n');
console.log(md);
