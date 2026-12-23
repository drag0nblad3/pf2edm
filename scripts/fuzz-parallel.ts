// Plays executable entries on every core. Each entry has its own seed, so the
// report is identical to a single-threaded `fuzz`. Each worker takes the next
// entry when it is free, and any worker error fails the run.
import {availableParallelism} from 'node:os';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import {runtimeEntries,type SourceDoc} from './compile-entries';
import {effectDocs,fuzz,isExecutable,playEntry,sourceParts,type EntryPlay,type FuzzReport} from './fuzz-compiled-content';

interface Job{readonly entry:CompiledEntry;readonly doc:SourceDoc}
interface Shared{readonly fuzzWorker:true;readonly seed:number;readonly trials:number;readonly runtime:readonly CompiledEntry[];readonly effects:readonly SourceDoc[]}
type Reply={readonly id?:string;readonly play?:EntryPlay;readonly error?:string};

function playJobs(jobs:readonly Job[],shared:Shared,count:number):Promise<Map<string,EntryPlay>>{
 return new Promise((resolve,reject)=>{
  const played=new Map<string,EntryPlay>(),workers:Worker[]=[];
  let next=0,settled=false;
  const finish=(error?:unknown)=>{
   if(settled)return;
   settled=true;
   for(const w of workers)void w.terminate();
   if(error)reject(error);else resolve(played);
  };
  for(let i=0;i<count;i++){
   const worker=new Worker(new URL(import.meta.url),{workerData:shared});
   workers.push(worker);
   worker.on('message',(reply:Reply)=>{
    if(reply.error)return finish(Error(reply.error));
    if(reply.id)played.set(reply.id,reply.play!);
    if(played.size===jobs.length)return finish();
    if(next<jobs.length)worker.postMessage(jobs[next++]);
   });
   worker.on('error',finish);
   worker.on('exit',code=>finish(Error('A fuzz worker stopped early with code '+code)));
  }
 });
}
/** What the live engine did with every executable entry, or undefined where one core plays them all. */
export async function playAcrossCores(docs:readonly SourceDoc[],entries:readonly CompiledEntry[],seed=1,trials=96,cores=Math.min(4,availableParallelism())):Promise<Map<string,EntryPlay>|undefined>{
 const byId=new Map(entries.map(e=>[e.sourceId,e]));
 const jobs=docs.flatMap(sourceParts).flatMap(doc=>{const entry=byId.get(doc.id);return entry&&isExecutable(entry)?[{entry,doc}]:[];});
 const count=Math.min(cores,jobs.length);
 return count<2?undefined:playJobs(jobs,{fuzzWorker:true,seed,trials,runtime:runtimeEntries(entries),effects:effectDocs(docs)},count);
}
export async function fuzzAcrossCores(docs:readonly SourceDoc[],entries:readonly CompiledEntry[],seed=1,trials=96,cores=Math.min(4,availableParallelism())):Promise<FuzzReport>{
 return fuzz(docs,entries,seed,trials,undefined,await playAcrossCores(docs,entries,seed,trials,cores));
}

const shared=workerData as Shared|null;
if(!isMainThread&&shared?.fuzzWorker){
 const port=parentPort!;
 port.on('message',({entry,doc}:Job)=>{
  let reply:Reply;
  try{reply={id:entry.sourceId,play:playEntry(entry,doc,shared.seed,shared.trials,shared.runtime,shared.effects)};}
  catch(error){reply={error:entry.sourceId+': '+(error instanceof Error?error.stack??error.message:String(error))};}
  port.postMessage(reply);
 });
 port.postMessage({} satisfies Reply); // ready for the first entry
}
