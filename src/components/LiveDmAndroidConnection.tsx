import {useEffect,useRef,useState} from 'react';
import type {DmConnection} from '../lib/liveDm/connection';
import {failureMessage} from '../lib/liveDm/connection';
import type {AndroidAuthDiagnostics,AndroidDmClient,AndroidDmModel,AndroidDmStatus} from '../lib/liveDm/androidConnection';
import {isIssuedClientId} from '../lib/liveDm/androidConnection';

const BUTTON='min-h-[44px] rounded-lg border border-white/20 px-3 disabled:opacity-40';
export function LiveDmAndroidConnection({client,connection,onChange,disabled}:{client:AndroidDmClient;connection:DmConnection|null|undefined;onChange:(c:DmConnection|null)=>void;disabled:boolean}) {
  const [status,setStatus]=useState<AndroidDmStatus|null>(null);
  const [models,setModels]=useState<AndroidDmModel[]>([]);
  const [working,setWorking]=useState(false);
  const [error,setError]=useState('');
  const [model,setModel]=useState('');
  const [expanded,setExpanded]=useState(false);
  const [authorizing,setAuthorizing]=useState(false);
  const [issuedClientId,setIssuedClientId]=useState('');
  const [diagnostics,setDiagnostics]=useState<AndroidAuthDiagnostics|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    const refresh=()=>void client.authDiagnostics(controller.signal).then(d=>{if(!controller.signal.aborted)setDiagnostics(d);}).catch(()=>{});
    refresh();
    const timer=authorizing?setInterval(refresh,2000):undefined;
    return()=>{controller.abort();if(timer!==undefined)clearInterval(timer);};
  },[client,authorizing]);
  const auth=useRef<AbortController|null>(null);
  useEffect(()=>()=>auth.current?.abort(),[]);
  const loadModels=async(s:AndroidDmStatus)=>{
    setStatus(s);setModels([]);
    if(!s.profiles.some(p=>p.id===s.active&&p.authorized))return;
    const list=await client.models();setModels(list);
    let preferred='';try{preferred=localStorage.getItem('live-dm-chatgpt-model')??'';}catch{}
    if(list.some(m=>m.slug===preferred)){setModel(preferred);onChange(client.connection(preferred));}
    else if(!list.length)setError('No models are available to this ChatGPT account.');
  };
  useEffect(()=>{let active=true;setWorking(true);void client.status().then(async s=>{if(active)await loadModels(s);}).catch(e=>active&&setError(failureMessage(e,'ChatGPT'))).finally(()=>active&&setWorking(false));return()=>{active=false;};},[client]);
  const run=async(fn:()=>Promise<void>)=>{setWorking(true);setError('');try{await fn();}catch(e){setError(failureMessage(e,'ChatGPT'));}finally{setWorking(false);}};
  const connect=(profile:string|null,recoveryId?:string)=>void run(async()=>{const controller=auth.current=new AbortController();setAuthorizing(true);onChange(null);setModel('');try{await loadModels(await (recoveryId?client.recoverRegistration(recoveryId,controller.signal):client.connect(profile,controller.signal)));setIssuedClientId('');}finally{auth.current=null;setAuthorizing(false);}});
  const select=(slug:string)=>{setModel(slug);try{localStorage.setItem('live-dm-chatgpt-model',slug);}catch{}onChange(slug?client.connection(slug):null);};
  const active=status?.profiles.find(p=>p.id===status.active);
  if(connection&&!expanded)return <button className="text-xs text-[#9CA3AF] min-h-[32px] text-left" disabled={disabled} onClick={()=>setExpanded(true)}>ChatGPT · {active?.label??'Connected'} · {models.find(m=>m.slug===model)?.label??model} · Settings</button>;
  return <div className="text-sm space-y-2">
    <div className="flex items-center justify-between"><b>ChatGPT AI DM</b>{connection&&<button onClick={()=>setExpanded(false)} className={BUTTON}>Close</button>}</div>
    <p className="text-xs text-[#9CA3AF]">Use your ChatGPT plan for live campaign prompts. The game sends scene context and player actions to OpenAI; your campaign saves stay on this device. No separate API key.</p>
    {active&&<p>Account: {active.label}{!active.authorized&&' (authorization required)'}</p>}
    {diagnostics&&diagnostics.phase!=='idle'&&<details open={authorizing} className="text-xs border border-white/20 rounded-lg p-2 space-y-1">
      <summary>Connection diagnostics</summary>
      <p>Stage: {diagnostics.phase} · {diagnostics.browser}</p>
      {diagnostics.mode&&<p>Authorization: {diagnostics.mode}</p>}
      <p>Local server: {diagnostics.listening?'Listening':'Not listening'}{diagnostics.port?(' · port '+diagnostics.port):''}</p>
      <p>Connections: {diagnostics.connections} · Browser tests: {diagnostics.probes}</p>
      <p>OAuth callbacks: {diagnostics.callbacks} · Rejected: {diagnostics.rejected}</p>
      {diagnostics.error&&<p>Last error: {diagnostics.error}</p>}
      {authorizing&&diagnostics.listening&&<button className={BUTTON} onClick={()=>void client.testCallback().catch(e=>setError(failureMessage(e,'ChatGPT')))}>Test local server in browser</button>}
      <p className="text-[#9CA3AF]">Safe to screenshot; no credentials are included.</p>
    </details>}
    {error&&<p role="alert" className="text-[#F09A97]">{error}</p>}
    {working?<div><p role="status">Connecting to ChatGPT…</p>{authorizing&&<><p className="text-xs text-[#9CA3AF]">Finish authorization in your browser, then return here. If the local callback page fails to load, copy its address and use the recovery button.</p><div className="flex flex-wrap gap-2"><button className={BUTTON} onClick={()=>void client.recoverCallback().catch(e=>setError(failureMessage(e,'ChatGPT')))}>Callback page failed</button><button className={BUTTON} onClick={()=>auth.current?.abort()}>Cancel sign-in</button></div></>}</div>:<>
      {models.length>0&&<label className="block">DM model<select className="block w-full bg-[#11141B] rounded-lg border border-white/20 p-2" disabled={disabled} value={model} onChange={e=>select(e.target.value)}><option value="">Choose a model</option>{models.map(m=><option key={m.slug} value={m.slug}>{m.label}</option>)}</select></label>}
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
