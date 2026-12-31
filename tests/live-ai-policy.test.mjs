import assert from 'node:assert/strict';
import test from 'node:test';
import {liveAiProblems} from '../scripts/check-no-live-ai.mjs';

const areas=[{name:'Live DM',buildFlag:'VITE_LIVE_DM',paths:['src/lib/liveDm/','src/components/LiveDm']}];
const count=files=>liveAiProblems(files,areas).length;
test('live AI is allowed in its own area and nowhere else',()=>{
  const call="const s=await claude.use('sample');";
  assert.equal(count({'src/lib/liveDm/connection.ts':call}),0);
  assert.equal(count({'src/lib/combat.ts':call}),1);
  assert.equal(count({'package.json':'{"dependencies":{"@google/genai":"1"}}'}),1);
  assert.equal(count({'src/a.ts':'fetch("https://api.openai.com/v1")'}),1);
  assert.equal(count({'src/a.ts':'hasOpenAirSoundPath(a,b)'}),0);
});
test('the offline game may reach an area only behind its build flag',()=>{
  assert.equal(count({'src/App.tsx':"const X = import.meta.env.VITE_LIVE_DM ? lazy(() => import('./components/LiveDmHome')) : null;"}),0);
  assert.equal(count({'src/App.tsx':"import {X} from './components/LiveDmHome';"}),1);
  assert.equal(count({'src/App.tsx':"const X = lazy(() => import('./components/LiveDmHome'));"}),1);
  assert.equal(count({'src/lib/rules/a.ts':"export * from '../liveDm/referee';"}),1);
  assert.equal(count({'src/lib/liveDm/a.ts':"import {x} from './b';import {y} from '../rules/c';"}),0);
});
test('keys are refused everywhere',()=>{
  assert.equal(count({'src/lib/liveDm/a.ts':'process.env.ANTHROPIC_API_KEY'}),1);
  assert.equal(count({'server.ts':'process.env.GEMINI_API_KEY'}),1);
});

test('native ChatGPT bridge streams cumulative text, returns only after completion, and never exposes credentials',async()=>{
  const {AndroidDmClient}=await import('../src/lib/liveDm/androidConnection.ts');
  const sent=[];const port={postMessage:raw=>sent.push(JSON.parse(raw)),onmessage:null};
  const client=new AndroidDmClient(port);
  const respond=(event,value,code,id=sent.at(-1).id)=>port.onmessage({data:JSON.stringify({id,event,value,code})});
  const status=client.status();respond('done',{active:'account',profiles:[{id:'account',label:'Player',authorized:true}]});
  assert.equal((await status).profiles[0].authorized,true);
  const models=client.models();respond('done',[{slug:'available-model',label:'Available Model'}]);
  assert.equal((await models)[0].slug,'available-model');
  const chunks=[];let finished=false;
  const run=client.connection('available-model').ask([{role:'user',content:'What do I see?'}],{signal:new AbortController().signal,onText:t=>chunks.push(t)}).then(result=>{finished=true;return result;});
  assert.deepEqual(Object.keys(sent.at(-1)).sort(),['id','model','op','turns']);
  respond('delta','Rain.');respond('delta',' A watchtower.');
  await Promise.resolve();assert.equal(finished,false);
  respond('done',null);
  assert.deepEqual(await run,{text:'Rain. A watchtower.',truncated:false});
  assert.deepEqual(chunks,['Rain.','Rain. A watchtower.']);
});
test('native ChatGPT bridge rejects interrupted/empty replies, cancels and ignores late events',async()=>{
  const {AndroidDmClient}=await import('../src/lib/liveDm/androidConnection.ts');
  const {failureMessage}=await import('../src/lib/liveDm/connection.ts');
  const sent=[];const port={postMessage:raw=>sent.push(JSON.parse(raw)),onmessage:null};
  const dm=new AndroidDmClient(port).connection('model');
  const controller=new AbortController();const received=[];
  const ask=signal=>dm.ask([{role:'user',content:'Act'}],{signal,onText:t=>received.push(t)});
  const event=(kind,value,code,id=sent.at(-1).id)=>port.onmessage({data:JSON.stringify({id,event:kind,value,code})});
  const run=ask(controller.signal);const id=sent.at(-1).id;
  event('delta','Partial');controller.abort();
  await assert.rejects(run,e=>e.code==='cancelled');
  assert.deepEqual(sent.at(-1),{op:'cancel',id});
  event('delta','ignored',undefined,id);event('done',null,undefined,id);
  assert.deepEqual(received,['Partial']);
  const failed=ask(new AbortController().signal);event('delta','@@ [{"do":"fight"}]');event('error',null,'incomplete');
  await assert.rejects(failed,e=>e.code==='incomplete');
  const empty=ask(new AbortController().signal);event('done',null);
  await assert.rejects(empty,e=>e.code==='empty_completion');
  assert.match(failureMessage({code:'usage_limit'},'ChatGPT'),/ChatGPT plan or app usage limit/);
  assert.match(failureMessage({code:'rate_limited',reason:'usage_limit'}),/Claude reports/);
});

test('native callback recovery sends no authorization data over the WebView bridge',async()=>{
  const {AndroidDmClient}=await import('../src/lib/liveDm/androidConnection.ts');
  const {failureMessage}=await import('../src/lib/liveDm/connection.ts');
  const sent=[];const port={postMessage:raw=>sent.push(JSON.parse(raw)),onmessage:null};
  const client=new AndroidDmClient(port),controller=new AbortController();
  const connect=client.connect(null,controller.signal);const connectId=sent.at(-1).id;
  const recover=client.recoverCallback();const recoverId=sent.at(-1).id;
  assert.deepEqual(Object.keys(sent.at(-1)).sort(),['id','op']);
  assert.equal(sent.at(-1).op,'recoverCallback');
  port.onmessage({data:JSON.stringify({id:recoverId,event:'done',value:null})});
  assert.equal(await recover,null);
  controller.abort();await assert.rejects(connect,e=>e.code==='cancelled');
  assert.deepEqual(sent.at(-1),{id:connectId,op:'cancel'});
  const fresh=client.connect(null);
  port.onmessage({data:JSON.stringify({id:sent.at(-1).id,event:'error',code:'callback_timeout'})});
  await assert.rejects(fresh,e=>e.code==='callback_timeout');
  assert.match(failureMessage({code:'callback_timeout'},'ChatGPT'),/Callback page failed/);
});

test('native authorization diagnostics and health test are isolated from the pending connection',async()=>{
  const {AndroidDmClient}=await import('../src/lib/liveDm/androidConnection.ts');
  const sent=[];const port={postMessage:raw=>sent.push(JSON.parse(raw)),onmessage:null};
  const client=new AndroidDmClient(port),controller=new AbortController();
  const pending=client.connect(null,controller.signal);
  const check=client.authDiagnostics();
  const safe={phase:'waiting for callback',browser:'Custom Tab',error:'',port:1455,listening:true,connections:1,probes:1,callbacks:0,rejected:0,elapsedSeconds:20};
  assert.deepEqual(Object.keys(sent.at(-1)).sort(),['id','op']);
  port.onmessage({data:JSON.stringify({id:sent.at(-1).id,event:'done',value:safe})});
  assert.deepEqual(await check,safe);
  const probe=client.testCallback();
  assert.deepEqual(Object.keys(sent.at(-1)).sort(),['id','op']);
  assert.equal(sent.at(-1).op,'testCallback');
  port.onmessage({data:JSON.stringify({id:sent.at(-1).id,event:'done',value:null})});
  await probe;controller.abort();await assert.rejects(pending,e=>e.code==='cancelled');
});

test('registration recovery requires an explicit issued client ID and starts a fresh connect',async()=>{
  const {AndroidDmClient,isIssuedClientId}=await import('../src/lib/liveDm/androidConnection.ts');
  const sent=[];const port={postMessage:raw=>sent.push(JSON.parse(raw)),onmessage:null};
  const client=new AndroidDmClient(port),controller=new AbortController();
  for(const invalid of ['','dynamic_agent_client','https://example.test/?client_id=oaiapp_test','oaiapp_test?code=old','a.b.c']){
    assert.equal(isIssuedClientId(invalid),false);
    await assert.rejects(client.recoverRegistration(invalid),e=>e.code==='invalid_registration');
  }
  assert.equal(sent.length,0);
  const pending=client.recoverRegistration(' oaiapp_testRegistration123 ',controller.signal);
  const request=sent.at(-1);
  assert.deepEqual(request,{id:request.id,op:'connect',profile:null,issuedClientId:'oaiapp_testRegistration123'});
  controller.abort();
  await assert.rejects(pending,e=>e.code==='cancelled');
  const fresh=client.connect(null);
  const regular=sent.at(-1);
  assert.deepEqual(regular,{id:regular.id,op:'connect',profile:null});
  port.onmessage({data:JSON.stringify({id:regular.id,event:'error',code:'not_granted'})});
  await assert.rejects(fresh,e=>e.code==='not_granted');
});
