import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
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
  // Counts are passed on when the app gives them, and nonsense is not.
  for(const [value,tokens] of [[{input:6000,cached:3600,output:90,marks:'sent'},{input:6000,cached:3600,output:90,marks:'sent'}],[{marks:'refused'},undefined],[{input:10,cached:99,output:'x',marks:'odd'},{input:10,cached:10,output:0,marks:'none'}]]){
    const again=client.connection('available-model').ask([{role:'user',content:'Rules',fixed:true}],{signal:new AbortController().signal,onText:()=>{}});
    assert.equal(sent.at(-1).turns[0].fixed,true);
    respond('delta','Rain.');respond('done',value);
    assert.deepEqual((await again).tokens,tokens);
  }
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

test('public HTTPS diagnostic can target only the same-device loopback health route',async()=>{
  const {probeUrl,pageOptions,modes}=await import('../public/diagnostics/loopback.js');
  for(const mode of modes)assert.equal(probeUrl('45477',mode),'http://127.0.0.1:45477/wayfinder-health?test='+mode);
  for(const port of ['0','65536','1.5','localhost','1455@example.invalid','1455/auth/callback',' 1455','01455','1455?code=example'])assert.equal(probeUrl(port,'https-link'),null);
  assert.equal(probeUrl('1455','auth/callback'),null);
  assert.deepEqual(pageOptions('#port=1455&auto=1'),{port:'1455',auto:true});
  assert.equal(pageOptions('#port=1455&port=9999&auto=1').auto,false);
  assert.deepEqual(pageOptions('#port=invalid&auto=1'),{port:'',auto:false});
});
test('expanded diagnostics use separate probe controls and a campaign-free model test',async()=>{
  const {AndroidDmClient}=await import('../src/lib/liveDm/androidConnection.ts');
  const sent=[];const port={postMessage:raw=>sent.push(JSON.parse(raw)),onmessage:null};
  const client=new AndroidDmClient(port);
  const done=(value)=>port.onmessage({data:JSON.stringify({id:sent.at(-1).id,event:'done',value})});
  for(const kind of ['redirect','https','https-auto','callback-path']){
    const pending=client.testCallback(kind);
    assert.deepEqual(Object.keys(sent.at(-1)).sort(),['id','kind','op']);
    assert.equal(sent.at(-1).kind,kind);done(null);await pending;
  }
  const controller=new AbortController();const session=client.diagnosticSession(controller.signal);assert.equal(sent.at(-1).op,'diagnosticSession');const sessionId=sent.at(-1).id;controller.abort();await assert.rejects(session,e=>e.code==='cancelled');assert.deepEqual(sent.at(-1),{id:sessionId,op:'cancel'});
  const provider=client.providerSelfTest();assert.deepEqual(Object.keys(sent.at(-1)).sort(),['id','op']);assert.equal(sent.at(-1).op,'providerSelfTest');done({discoveryStatus:200,jwksStatus:200,endpointsMatch:true,keyCount:2,error:''});assert.equal((await provider).endpointsMatch,true);
  const tests=client.callbackSelfTests();assert.equal(sent.at(-1).op,'callbackSelfTests');done([{name:'wrong port',passed:true}]);assert.deepEqual(await tests,[{name:'wrong port',passed:true}]);
  const model=client.testModel('test-model',new AbortController().signal);
  assert.deepEqual(sent.at(-1).turns,[{role:'user',content:'Connection test. Reply with OK only.'}]);
  port.onmessage({data:JSON.stringify({id:sent.at(-1).id,event:'delta',value:'OK'})});done(null);await model;
});

// Source-level layout contract: browser/device verification is still required.
test('live DM controls stay bounded and scrollable with diagnostics actions before reports',()=>{
  const scene=readFileSync(new URL('../src/components/LiveDmTable.tsx',import.meta.url),'utf8');
  const controls=scene.match(/aria-label="Scene controls"[^>]*className="([^"]+)"/)?.[1].split(' ')??[];
  for(const utility of ['min-h-0','max-h-[75%]','overflow-y-auto','overscroll-y-contain'])assert.ok(controls.includes(utility),utility);
  const settings=readFileSync(new URL('../src/components/LiveDmAndroidConnection.tsx',import.meta.url),'utf8');
  const report=settings.indexOf('<p>Stage:');
  assert.ok(report>0);
  for(const action of ['Cancel sign-in','Stop diagnostic session','HTTPS automatic redirect test','Synthetic callback URL test (no login)','Run callback validation tests']){
    const index=settings.indexOf(action);
    assert.ok(index>=0&&index<report,action);
  }
});

test('Android connection modes are forwarded independently to diagnostics and authorization',async()=>{
  const {AndroidDmClient}=await import('../src/lib/liveDm/androidConnection.ts');
  const sent=[];const port={postMessage:raw=>sent.push(JSON.parse(raw)),onmessage:null};
  const client=new AndroidDmClient(port);
  for(const options of [
    {foreground:true,fixedPort:true,fullBrowser:true},
    {foreground:false,fixedPort:true,fullBrowser:true},
    {foreground:true,fixedPort:false,fullBrowser:true},
    {foreground:true,fixedPort:true,fullBrowser:false},
  ]){
    const controller=new AbortController();
    const pending=client.diagnosticSession(controller.signal,options),req=sent.at(-1);
    assert.deepEqual(req,{id:req.id,op:'diagnosticSession',options});
    controller.abort();await assert.rejects(pending,e=>e.code==='cancelled');
    const connect=client.connect(null,undefined,options),auth=sent.at(-1);
    assert.deepEqual(auth,{id:auth.id,op:'connect',profile:null,options});
    port.onmessage({data:JSON.stringify({id:auth.id,event:'error',code:'callback_port_busy'})});
    await assert.rejects(connect,e=>e.code==='callback_port_busy');
    const retry=client.recoverRegistration('oaiapp_test',undefined,options),recovery=sent.at(-1);
    assert.deepEqual(recovery,{id:recovery.id,op:'connect',profile:null,issuedClientId:'oaiapp_test',options});
    port.onmessage({data:JSON.stringify({id:recovery.id,event:'error',code:'foreground_unavailable'})});
    await assert.rejects(retry,e=>e.code==='foreground_unavailable');
  }
});
test('native foreground callback service stays private and loopback-only',()=>{
  const root=new URL('../tools/android-live-dm/app/src/main/',import.meta.url);
  const manifest=readFileSync(new URL('AndroidManifest.xml',root),'utf8');
  const session=readFileSync(new URL('java/com/wayfinder/chronicle/live/ChatGptSession.java',root),'utf8');
  const service=readFileSync(new URL('java/com/wayfinder/chronicle/live/AuthForegroundService.java',root),'utf8');
  assert.match(manifest,/<service android:name="\.AuthForegroundService" android:exported="false" android:stopWithTask="true" android:foregroundServiceType="specialUse"/);
  assert.match(manifest,/FOREGROUND_SERVICE_SPECIAL_USE/);
  assert.match(session,/FIXED_CALLBACK_PORT=1455/);
  assert.match(session,/InetAddress\.getByName\("127\.0\.0\.1"\),options\.fixedPort\?FIXED_CALLBACK_PORT:0/);
  assert.match(session,/finally\s*\{stopForeground\(lease,d\);callbackAttempt=null;listener=null;\}/);
  assert.match(service,/START_NOT_STICKY/);
  assert.match(service,/putExtra\("lease",lease\.id\)/);
  assert.doesNotMatch(service,/access_token|refresh_token|code_verifier|auth\/callback/);
});

test('model catalog retries are independent of sign-in and preserve safe error information',async()=>{
  const {AndroidDmClient}=await import('../src/lib/liveDm/androidConnection.ts');
  const sent=[],port={postMessage:raw=>sent.push(JSON.parse(raw)),onmessage:null};
  const client=new AndroidDmClient(port);
  const first=client.models(),request=sent.at(-1);
  assert.deepEqual(request,{id:request.id,op:'models'});
  port.onmessage({data:JSON.stringify({id:request.id,event:'error',code:'model_catalog_failed'})});
  await assert.rejects(first,e=>e.code==='model_catalog_failed');
  const retry=client.models(),second=sent.at(-1);
  assert.deepEqual(second,{id:second.id,op:'models'});
  port.onmessage({data:JSON.stringify({id:second.id,event:'done',value:[{slug:'example-model',label:'Example'}]})});
  assert.deepEqual(await retry,[{slug:'example-model',label:'Example'}]);
  assert.ok(sent.every(r=>r.op==='models'));
  const diagnostic=client.authDiagnostics(),status=sent.at(-1);
  const safe={modelStage:'requesting model catalog',modelError:'dns_failed',modelStatus:0,modelAttempts:1};
  port.onmessage({data:JSON.stringify({id:status.id,event:'done',value:safe})});
  assert.deepEqual(await diagnostic,safe);
});
test('model catalog stays on the documented eligible-account endpoint without guessed model fallback',()=>{
  const native=readFileSync(new URL('../tools/android-live-dm/app/src/main/java/com/wayfinder/chronicle/live/ChatGptSession.java',import.meta.url),'utf8');
  assert.match(native,/new URL\(API\+"\/models"\)/);
  assert.match(native,/setRequestMethod\("GET"\)/);
  assert.match(native,/modelConnection\(null\)/);
  assert.match(native,/payload.optJSONArray\("models"\)/);
  assert.match(native,/model_catalog_wrong_envelope/);
  assert.match(native,/"list".equals\(m.optString\("visibility"\)\)/);
  assert.match(native,/modelAttempts\+\+/);
  assert.doesNotMatch(native,/d.modelError\s*=\s*e.getMessage/);
});
