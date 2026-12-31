import {useEffect,useRef,useState} from 'react';
import type {DmConnection} from '../lib/liveDm/connection';
import {failureMessage} from '../lib/liveDm/connection';
import type {AndroidAuthDiagnostics,AndroidAuthOptions,AndroidDmClient,AndroidDmModel,AndroidDmStatus,AndroidProviderDiagnostics} from '../lib/liveDm/androidConnection';
import {isIssuedClientId} from '../lib/liveDm/androidConnection';

const BUTTON='min-h-[44px] rounded-lg border border-white/20 px-3 disabled:opacity-40';
export function LiveDmAndroidConnection({client,connection,onChange,disabled}:{client:AndroidDmClient;connection:DmConnection|null|undefined;onChange:(c:DmConnection|null)=>void;disabled:boolean}) {
  const [status,setStatus]=useState<AndroidDmStatus|null>(null);
  const [models,setModels]=useState<AndroidDmModel[]>([]);
  const [working,setWorking]=useState(false);
  const [loadingModels,setLoadingModels]=useState(false);
  const [error,setError]=useState('');
  const [model,setModel]=useState('');
  const [expanded,setExpanded]=useState(false);
  const [authorizing,setAuthorizing]=useState(false);
  const [diagnosticOnly,setDiagnosticOnly]=useState(false);
  const [issuedClientId,setIssuedClientId]=useState('');
  const [authOptions,setAuthOptions]=useState<AndroidAuthOptions>({fixedPort:true,fullBrowser:true,foreground:true});
  const [selfTests,setSelfTests]=useState<{name:string;passed:boolean}[]|null>(null);
  const [modelTest,setModelTest]=useState('');
  const [providerTest,setProviderTest]=useState<AndroidProviderDiagnostics|null>(null);
  const [providerTesting,setProviderTesting]=useState(false);
  const [diagnostics,setDiagnostics]=useState<AndroidAuthDiagnostics|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    const refresh=()=>void client.authDiagnostics(controller.signal).then(d=>{if(!controller.signal.aborted)setDiagnostics(d);}).catch(()=>{});
    refresh();
    const timer=authorizing||working?setInterval(refresh,2000):undefined;
    return()=>{controller.abort();if(timer!==undefined)clearInterval(timer);};
  },[client,authorizing,working]);
  const auth=useRef<AbortController|null>(null),modelProbe=useRef<AbortController|null>(null);
  useEffect(()=>()=>{auth.current?.abort();modelProbe.current?.abort();},[]);
  const loadModels=async(s:AndroidDmStatus)=>{
    setStatus(s);setModels([]);
    if(!s.profiles.some(p=>p.id===s.active&&p.authorized))return;
    setLoadingModels(true);
    try{
      const list=await client.models();setModels(list);
      let preferred='';try{preferred=localStorage.getItem('live-dm-chatgpt-model')??'';}catch{}
      if(list.some(m=>m.slug===preferred)){setModel(preferred);onChange(client.connection(preferred));}
      else if(!list.length)setError('No models are available to this ChatGPT account.');
    }finally{setLoadingModels(false);}
  };
  useEffect(()=>{let active=true;setWorking(true);void client.status().then(async s=>{if(active)await loadModels(s);}).catch(e=>active&&setError(failureMessage(e,'ChatGPT'))).finally(()=>active&&setWorking(false));return()=>{active=false;};},[client]);
  const run=async(fn:()=>Promise<void>)=>{setWorking(true);setError('');try{await fn();}catch(e){setError(failureMessage(e,'ChatGPT'));}finally{setWorking(false);}};
  const connect=(profile:string|null,recoveryId?:string)=>void run(async()=>{const controller=auth.current=new AbortController();setAuthorizing(true);onChange(null);setModelTest('');setModel('');try{await loadModels(await (recoveryId?client.recoverRegistration(recoveryId,controller.signal,authOptions):client.connect(profile,controller.signal,authOptions)));setIssuedClientId('');}finally{auth.current=null;setAuthorizing(false);}});
  const retryModels=()=>void run(async()=>{onChange(null);setModel('');setModelTest('');await loadModels(await client.status());});
  const startDiagnostics=()=>void run(async()=>{const controller=auth.current=new AbortController();setDiagnosticOnly(true);try{await client.diagnosticSession(controller.signal,authOptions);}catch(e){if(!controller.signal.aborted)throw e;}finally{auth.current=null;setDiagnosticOnly(false);}});
  const testModel=()=>void run(async()=>{const controller=modelProbe.current=new AbortController();setModelTest('Testing…');try{await client.testModel(model,controller.signal);setModelTest('Passed: model returned a complete response.');}catch(e){setModelTest('Model test failed.');throw e;}finally{modelProbe.current=null;}});
  const select=(slug:string)=>{setModelTest('');setModel(slug);try{localStorage.setItem('live-dm-chatgpt-model',slug);}catch{}onChange(slug?client.connection(slug):null);};
  const active=status?.profiles.find(p=>p.id===status.active);
  if(connection&&!expanded)return <button className="text-xs text-[#9CA3AF] min-h-[32px] text-left" disabled={disabled} onClick={()=>setExpanded(true)}>ChatGPT · {active?.label??'Connected'} · {models.find(m=>m.slug===model)?.label??model} · Settings</button>;
  return <div className="text-sm space-y-2">
    <div className="flex items-center justify-between"><b>ChatGPT AI DM</b>{connection&&<button onClick={()=>setExpanded(false)} className={BUTTON}>Close</button>}</div>
    <p className="text-xs text-[#9CA3AF]">Use your ChatGPT plan for live campaign prompts. The game sends scene context and player actions to OpenAI; your campaign saves stay on this device. No separate API key.</p>
    {active&&<p>Account: {active.label}{!active.authorized&&' (authorization required)'}</p>}
    {error&&<p role="alert" className="text-[#F09A97]">{error}</p>}
    {modelTest&&<p role="status">{modelTest}</p>}
    {!working&&active?.authorized&&<button className={BUTTON} disabled={disabled} onClick={retryModels}>Retry model list (no sign-in)</button>}
    {working&&<div><p role="status">{diagnosticOnly?'Local diagnostic session active':loadingModels?'Loading available ChatGPT models…':modelProbe.current?'Testing selected model…':'Connecting to ChatGPT…'}</p>{modelProbe.current&&<button className={BUTTON} onClick={()=>modelProbe.current?.abort()}>Cancel model test</button>}{diagnosticOnly&&<button className={BUTTON} onClick={()=>auth.current?.abort()}>Stop diagnostic session</button>}{authorizing&&!loadingModels&&<><p className="text-xs text-[#9CA3AF]">Finish authorization in your browser, then return here. If the local callback page fails to load, copy its address and use the recovery button.</p><div className="flex flex-wrap gap-2"><button className={BUTTON} onClick={()=>void client.recoverCallback().catch(e=>setError(failureMessage(e,'ChatGPT')))}>Callback page failed</button><button className={BUTTON} onClick={()=>auth.current?.abort()}>Cancel sign-in</button></div></>}</div>}
    {diagnostics&&<details open={authorizing||diagnosticOnly} className="text-xs border border-white/20 rounded-lg p-2 space-y-1">
      <summary>Connection diagnostics</summary>
      {!working&&<fieldset className="space-y-1 border border-white/15 rounded-lg p-2">
        <legend>Connection method for next attempt</legend>
        {([['foreground','Foreground listener (temporary notification)'],['fixedPort','Fixed port 1455'],['fullBrowser','Full external browser (not Custom Tab)']] as const).map(([key,label])=><label key={key} className="flex min-h-[44px] items-center gap-2"><input type="checkbox" className="w-5 h-5" checked={authOptions[key]} disabled={disabled} onChange={e=>setAuthOptions(previous=>({...previous,[key]:e.target.checked}))}/>{label}</label>)}
      </fieldset>}
      {(authorizing||diagnosticOnly)&&diagnostics.listening&&<div className="flex flex-wrap gap-2">
        {([['direct','Direct local browser test'],['redirect','Local HTTP redirect test'],['https','HTTPS page navigation tests'],['https-auto','HTTPS automatic redirect test']] as const).map(([kind,label])=><button key={kind} className={BUTTON} onClick={()=>void client.testCallback(kind).catch(e=>setError(failureMessage(e,'ChatGPT')))}>{label}</button>)}
        {diagnosticOnly&&<button className={BUTTON} onClick={()=>void client.testCallback("callback-path").catch(e=>setError(failureMessage(e,"ChatGPT")))}>Synthetic callback URL test (no login)</button>}
      </div>}
      {(authorizing||diagnosticOnly)&&diagnostics.listening&&<p className="text-[#9CA3AF]">HTTPS tests require the diagnostic page to be deployed on the project website. Return to this panel after each test to see the counts.</p>}
      {!working&&<button className={BUTTON} disabled={disabled} onClick={startDiagnostics}>Start local diagnostic session (no login)</button>}
      <button className={BUTTON} disabled={providerTesting} onClick={()=>{setProviderTesting(true);void client.providerSelfTest().then(setProviderTest).catch(e=>setError(failureMessage(e,'ChatGPT'))).finally(()=>setProviderTesting(false));}}>{providerTesting?'Testing OpenAI HTTPS…':'Test OpenAI HTTPS (no login)'}</button>
      <button className={BUTTON} onClick={()=>void client.callbackSelfTests().then(setSelfTests).catch(e=>setError(failureMessage(e,'ChatGPT')))}>Run callback validation tests</button>
      {selfTests&&<div><p>{selfTests.filter(t=>t.passed).length}/{selfTests.length} synthetic callback checks passed</p>{selfTests.filter(t=>!t.passed).map(t=><p key={t.name}>Failed: {t.name}</p>)}</div>}
      {providerTest&&<><p>Discovery HTTP {providerTest.discoveryStatus||'no response'} · Endpoints {providerTest.endpointsMatch?'match':'not verified'} · Public keys HTTP {providerTest.jwksStatus||'no response'} ({providerTest.keyCount}){providerTest.error?' · '+providerTest.error:''}</p><p>API host (no credentials): HTTP {providerTest.apiStatus||'no response'}{providerTest.apiError?' · '+providerTest.apiError:''}{providerTest.apiStatus===401||providerTest.apiStatus===403?' · host reachable':''}</p></>}
      <p>Stage: {diagnostics.phase} · {diagnostics.browser}</p>
      {diagnostics.mode&&<p>Authorization: {diagnostics.mode}</p>}
      <p>Local server: {diagnostics.listening?'Listening':'Not listening'}{diagnostics.port?(' · '+(diagnostics.bindAddress??'127.0.0.1')+':'+diagnostics.port):''}</p>
      {!!diagnostics.port&&<p className="break-all">Redirect target: http://127.0.0.1:{diagnostics.port}/auth/callback</p>}
      {diagnostics.foregroundStatus&&<p>Foreground listener: {diagnostics.foregroundStatus} · Port: {diagnostics.fixedPort?'fixed 1455':'dynamic'} · Browser: {diagnostics.fullBrowser?'external':'Custom Tab preference'}</p>}
      {diagnostics.waitTicks!==undefined&&<p>Listener checks: {diagnostics.waitTicks} · Longest gap: {((diagnostics.maxWaitGapMs??0)/1000).toFixed(1)}s</p>}
      {diagnostics.nativeProbe&&<p>Native TCP/HTTP round trip: {diagnostics.nativeProbe}</p>}
      <p>Connections: {diagnostics.connections} · Browser tests: {diagnostics.probes}</p>
      {diagnostics.probeCounts&&Object.entries(diagnostics.probeCounts).map(([name,count])=><p key={name}>{name}: {count}</p>)}
      <p>Token exchange HTTP: {diagnostics.tokenStatus||'not reached'} · Identity keys HTTP: {diagnostics.jwksStatus||'not reached'}</p>
      <p>Model catalog HTTP: {diagnostics.modelStatus||'not reached'}{(diagnostics.modelCount??-1)>=0?' · '+diagnostics.modelCount+' available':''} · Refresh HTTP: {diagnostics.refreshStatus||'not reached'}</p>
      {diagnostics.modelStage&&<p>Catalog stage: {diagnostics.modelStage} · Attempts: {diagnostics.modelAttempts??0}{diagnostics.modelElapsedMs?' · '+(diagnostics.modelElapsedMs/1000).toFixed(1)+'s':''}{(diagnostics.modelRawCount??-1)>=0?' · '+diagnostics.modelRawCount+' total entries':''}</p>}
      {diagnostics.modelError&&<p>Catalog error: {diagnostics.modelError}</p>}
      <p>OAuth callbacks: {diagnostics.callbacks} · Rejected: {diagnostics.rejected}</p>
      {diagnostics.error&&<p>Last error: {diagnostics.error}</p>}
      <p className="text-[#9CA3AF]">Safe to screenshot; no credentials are included.</p>
    </details>}
    {!working&&<>
      {models.length>0&&<label className="block">DM model<select className="block w-full bg-[#11141B] rounded-lg border border-white/20 p-2" disabled={disabled} value={model} onChange={e=>select(e.target.value)}><option value="">Choose a model</option>{models.map(m=><option key={m.slug} value={m.slug}>{m.label}</option>)}</select></label>}
      {active?.authorized&&model&&<button className={BUTTON} disabled={disabled} onClick={testModel}>Test model (uses ChatGPT plan)</button>}
      <div className="flex flex-wrap gap-2">{!active?.authorized&&<button disabled={disabled} className={BUTTON} data-oai-siwc-button="" onClick={()=>connect(active?.id??null)}>Continue with ChatGPT</button>}
      {active?.authorized&&<><button disabled={disabled} className={BUTTON} onClick={()=>connect(active.id)}>Reconnect</button><button disabled={disabled} className={BUTTON} onClick={()=>void run(async()=>{onChange(null);setModels([]);setModel('');const result=await client.signOut();setStatus(result.status);if(!result.revoked)setError('Signed out locally. Remote revocation could not be confirmed; disconnect Wayfinder Chronicle in ChatGPT settings.');})}>Sign out</button></>}
      {status?.profiles.filter(p=>p.id!==active?.id).map(p=><button key={p.id} disabled={disabled} className={BUTTON} onClick={()=>connect(p.id)}>{p.label}</button>)}
      {!!status?.profiles.length&&<button disabled={disabled} className={BUTTON} onClick={()=>connect(null)}>Add account</button>}
      <a className={BUTTON+' inline-flex items-center'} href="https://chatgpt.com/#settings/usage" target="_blank" rel="noreferrer">Manage usage</a></div>
      {!active?.authorized&&<details className="text-xs border border-white/20 rounded-lg p-3 space-y-2">
        <summary>Recover an earlier registration</summary>
        <p>If ChatGPT already granted access but the first callback failed, enter the issued client ID from that earlier redirect (the value beginning with oaiapp_). Do not paste a URL, authorization code, access token or password. Use the same app installation.</p>
        <label className="block">Issued client ID<input type="text" autoComplete="off" spellCheck={false} maxLength={263} value={issuedClientId} onChange={e=>setIssuedClientId(e.target.value)} className="block w-full bg-[#11141B] rounded-lg border border-white/20 p-2 mt-1" placeholder="oaiapp_…" /></label>
        <button className={BUTTON} disabled={disabled||!isIssuedClientId(issuedClientId)} onClick={()=>connect(null,issuedClientId.trim())}>Reconnect existing registration</button>
      </details>}
    </>}
  </div>;
}
