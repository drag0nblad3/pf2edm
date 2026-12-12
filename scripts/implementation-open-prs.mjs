/** Explicitly invoked report collection. No new workflow, no branch code execution.
 * gh auth and a git checkout with origin required for catalog-only fallback. */
import {execFileSync} from 'node:child_process';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compareImplementationReports} from './implementation-pr-delta.mjs';
import {readRuntimeCatalogBindings,readDniSourceIds,isExcludedBinding} from './implementation-runtime-catalogs.mjs';
const run=(cmd,args)=>execFileSync(cmd,args,{encoding:'utf8',maxBuffer:64*1024*1024,stdio:['ignore','pipe','pipe']});
const gh=(...args)=>run('gh',args);
const git=(...args)=>run('git',args);
const json=(path)=>JSON.parse(readFileSync(path,'utf8'));
export function collectOpenImplementationReports(base,repo){
 if(!/^[\w.-]+\/[\w.-]+$/.test(repo))throw Error('Expected owner/repository');
 const pulls=JSON.parse(gh('api','--paginate','--slurp','repos/'+repo+'/pulls?state=open&per_page=100')).flat();
 const branches=[],unavailable=[],inventory=[];
 const dir=mkdtempSync(join(tmpdir(),'implementation-pr-'));
 try{
  for(const p of pulls){
   const label='#'+p.number,head=p.head.sha;
   if(!Number.isSafeInteger(p.number)||!/^[a-f0-9]{40}$/.test(head)){unavailable.push({label,reason:'invalid head'});continue;}
   let report,artifactIssue;
   try{
    const runs=JSON.parse(gh('api','repos/'+repo+'/actions/workflows/player-automation-report.yml/runs?head_sha='+head+'&event=pull_request&status=success&per_page=100')).workflow_runs;
    for(const r of runs){
     if(r.head_sha!==head)continue;
     const artifacts=JSON.parse(gh('api','repos/'+repo+'/actions/runs/'+r.id+'/artifacts?per_page=100')).artifacts;
     if(!artifacts.some(a=>a.name==='player-automation-report'&&!a.expired))continue;
     const target=join(dir,String(p.number)+'-'+r.id);
     gh('run','download',String(r.id),'--repo',repo,'--name','player-automation-report','--dir',target);
     const candidate=json(join(target,'player-automation-report.json'));
     if(candidate.archiveRevision===base.archiveRevision&&Array.isArray(candidate.implementation?.bindings)){report=candidate;break;}
    }
   }catch(e){artifactIssue=e.message;}
   if(!report){
    try{
     // Fetch exact PR ref into FETCH_HEAD; reject a moving head rather than
     // count a newer unlabelled revision. Only read pinned JSON, never execute.
     git('fetch','--no-tags','origin','refs/pull/'+p.number+'/head');
     if(git('rev-parse','FETCH_HEAD').trim()!==head)throw Error('PR head changed during collection');
     const read=path=>git('show',head+':'+path);
     const archive=JSON.parse(read('data/pf2e-source/manifest.json')).revision;
     if(archive!==base.archiveRevision)throw Error('Pinned archive differs');
     const catalog=readRuntimeCatalogBindings(read,{allowMissing:true});
     const excluded=readDniSourceIds(read);
     report={archiveRevision:archive,sourceCommit:head,implementation:{bindings:catalog.bindings.filter(b=>!isExcludedBinding(b.sourceId,excluded)),scope:'catalog-only'}};
     inventory.push({label,head,draft:p.draft,scope:'catalog-only',missingCatalogs:catalog.missing,artifactIssue:artifactIssue??'No compatible successful artifact'});
    }catch(e){unavailable.push({label,head,draft:p.draft,reason:e.message,artifactIssue});continue;}
   }else inventory.push({label,head,draft:p.draft,scope:'full-artifact',sourceCommit:report.sourceCommit});
   branches.push({label,report});
  }
  return {...compareImplementationReports(base,branches),openPullRequests:pulls.length,inventory,unavailable};
 }finally{rmSync(dir,{recursive:true,force:true});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [base,repo]=process.argv.slice(2);
 if(!base||!repo)throw Error('Usage: node scripts/implementation-open-prs.mjs BASE_REPORT.json OWNER/REPO');
 console.log(JSON.stringify(collectOpenImplementationReports(json(base),repo),null,2));
}
