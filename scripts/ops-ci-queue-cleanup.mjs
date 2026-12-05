// One-off, explicitly authorized maintenance; never cancels the latest PR head.
import assert from 'node:assert/strict';
import {appendFileSync} from 'node:fs';
const repo='drag0nblad3/pf2edm';
const branches=new Map([[280,'foundry-compat/d-alterations'],[281,'foundry-compat/e-combat'],[282,'foundry-compat/g-verification'],[283,'foundry-compat/director'],[284,'foundry-compat/c-acquisition'],[285,'foundry-compat/f-lifecycle'],[287,'foundry-compat/a-context'],[288,'foundry-compat/b-compiler']]);
const active=new Set(['queued','in_progress']);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const samePr=(p,n)=>branches.has(n)&&p?.number===n&&p.state==='open'&&p.base?.ref==='main'&&p.head?.repo?.full_name===repo&&p.head.ref===branches.get(n)&&sha(p.head.sha);
function eligible(r,p,n){
 return samePr(p,n)&&r?.event==='pull_request'&&r.head_repository?.full_name===repo&&r.head_branch===p.head.ref&&active.has(r.status)&&Number.isSafeInteger(r.id)&&r.id>0&&sha(r.head_sha)&&r.head_sha!==p.head.sha;
}
function selfTest(){
 const p={number:287,state:'open',base:{ref:'main'},head:{repo:{full_name:repo},ref:branches.get(287),sha:'a'.repeat(40)}};
 const r={id:123,event:'pull_request',head_repository:{full_name:repo},head_branch:p.head.ref,head_sha:'b'.repeat(40),status:'queued'};
 assert.equal(eligible(r,p,287),true);
 assert.equal(eligible({...r,status:'in_progress'},p,287),true);
 for(const c of [{head_sha:p.head.sha},{head_branch:'main'},{event:'push'},{event:'schedule'},{event:'workflow_dispatch'},{status:'completed'},{head_repository:{full_name:'other/repo'}},{head_sha:'bad'},{id:0}])assert.equal(eligible({...r,...c},p,287),false);
 assert.equal(eligible(r,{...p,state:'closed'},287),false);
 assert.equal(eligible(r,{...p,base:{ref:'other'}},287),false);
 assert.equal(eligible(r,{...p,head:{...p.head,sha:r.head_sha}},287),false);
 assert.equal(eligible(r,p,999),false);
 console.log('PASS: current head, PR identity, repository, event and status safety checks');
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const cache=new Map();
let remaining=Infinity;
async function api(endpoint,{method='GET',etag=false,allowConflict=false}={}){
 if(remaining<=30)throw Error('Stopping before API rate-limit exhaustion');
 const token=process.env.GITHUB_TOKEN;
 if(!token)throw Error('Missing GitHub Actions token');
 const key=endpoint,prior=cache.get(key);
 const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
 if(etag&&prior?.tag)headers['If-None-Match']=prior.tag;
 const response=await fetch('https://api.github.com/repos/'+repo+'/'+endpoint,{method,headers,redirect:'error',signal:AbortSignal.timeout(20000)});
 const value=response.headers.get('x-ratelimit-remaining');
 if(value!==null)remaining=Number(value);
 if(response.status===304&&etag&&prior)return prior.body;
 if(allowConflict&&response.status===409)return null;
 if(!response.ok)throw Error(method+' '+endpoint+' failed: HTTP '+response.status);
 if(method==='POST')return {accepted:true};
 const body=await response.json();
 if(etag)cache.set(key,{tag:response.headers.get('etag'),body});
 return body;
}
async function inventory(){
 const candidates=new Map();
 for(const [n,branch] of branches){
  const pr=await api('pulls/'+n,{etag:true});
  if(!samePr(pr,n))continue;
  for(const status of active){
   for(let page=1;page<=10;page++){
    const data=await api('actions/runs?branch='+encodeURIComponent(branch)+'&event=pull_request&status='+status+'&per_page=100&page='+page);
    if(!Array.isArray(data.workflow_runs))throw Error('Unexpected run list');
    for(const run of data.workflow_runs)if(eligible(run,pr,n))candidates.set(run.id,{run,n});
    if(data.workflow_runs.length<100)break;
   }
  }
 }
 // Free occupied runners before pruning the queued jobs; then oldest first.
 return [...candidates.values()].sort((a,b)=>Number(b.run.status==='in_progress')-Number(a.run.status==='in_progress')||a.run.id-b.run.id);
}
async function main(){
 selfTest();
 if(process.argv.includes('--self-test'))return;
 if(process.argv.length!==3||process.argv[2]!=='--apply')throw Error('Explicit --apply required');
 if(process.env.GITHUB_REPOSITORY!==repo||process.env.GITHUB_REF!=='refs/heads/ops/ci-queue-cleanup')throw Error('Wrong repository or maintenance ref');
 const candidates=await inventory();
 let accepted=0,skipped=0,attempted=0,stop='';
 console.log('Superseded candidates in initial snapshot: '+candidates.length);
 try{
  for(const {run,n} of candidates.slice(0,750)){
   // Refresh the exact PR for EVERY cancellation, using authenticated ETag
   // validation to avoid consuming unnecessary primary API quota.
   const current=await api('pulls/'+n,{etag:true});
   if(!eligible(run,current,n)){skipped++;continue;}
   // Run ID, triggering event, repo, branch and commit SHA are immutable.
   // GitHub checks cancelability at POST; a concurrently completed run is a 409.
   const result=await api('actions/runs/'+run.id+'/cancel',{method:'POST',allowConflict:true});
   attempted++;
   if(result?.accepted){accepted++;console.log('Accepted cancellation: PR #'+n+' run '+run.id+' '+run.head_sha.slice(0,8));}
   else {skipped++;console.log('Already no longer cancelable: '+run.id);}
   await wait(1250);
  }
 }catch(e){stop=String(e.message);console.error(stop);}
 const summary='Initial obsolete candidates: '+candidates.length+'\nCancellation requests accepted: '+accepted+'\nSkipped: '+skipped+'\nAttempted: '+attempted+'\nStop reason: '+(stop||'bounded pass complete')+'\n';
 console.log(summary);
 if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## CI cleanup\n\n'+summary.split('\n').filter(Boolean).map(s=>'- '+s).join('\n')+'\n');
 if(stop)process.exitCode=1;
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
